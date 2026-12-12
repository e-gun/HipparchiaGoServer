The first six files implement the search pipeline: `buildsearchstruct.go` constructs and configures the SearchStruct from HTTP input; `buildsearchlist.go` resolves UI filters into concrete work/author/passage lists; `optimizestrategy.go` may rewrite the search for speed; `buildquery.go` assembles one or more PostgreSQL queries per target table (with phrase-windowing, index bounds, and temp tables as needed); `fanoutsearcher.go` executes those queries in parallel across a worker pool using Go channels with cancellation support; `resultformatting.go` renders the collected hits into HTML with context lines, term highlighting, editorial bracket styling, and search summary metadata. They depend on `gen`, `str`, `db`, `mps`, `lnch`, `vlt`, `vv`, plus `echo` and `uuid`.

The last four files handle the post-query phase and search plumbing: `resultsorting.go` orders the collected hits by any of six criteria (author, date, provenance, ID, etc.) using a multi-key sort chain. `sessionselections.go` resolves raw UID lists into human-readable labels for display in the UI. `textutils.go` is the workhorse: it normalizes and sanitizes user input, converts lemmata into regex form bundles (chunked to stay within PostgreSQL limits), validates phrase hits that span line boundaries after windowing produces false positives, builds the regex pattern highlighters, composes the live search summary shown during execution, and resolves inclusion scope into a readable overview. `worklinelookups.go` provides the two struct-cross-reference functions (DbWlnMyWk, DbWlnMyAu) needed throughout formatting but extracted here to avoid circular imports with str. Together with the first half, they form a complete search pipeline from HTTP params → sanitized SearchStruct → optimized SQL queries → parallel execution → sorted/formatted results.

`searchforanearb.go` was too much for qwen to summarize. But this is the code for proximity searches: A near B...

```
internal/search/ 
├── buildquery.go                  — SQL query construction engine:
                                        SSBuildQueries()              — main entry point; takes a
                                                                    populated SearchStruct and produces
                                                                    its []PrerolledQuery slice by
                                                                    combining search terms, inclusion/exclusion
                                                                    bounds, phrase detection, and temp table needs
                                        acquiretails()                — pre-compiles 6 HTML-template variants
                                                                    ("basic", "basic_and_indices", "basic_window",
                                                                    "window_with_indices", "simple_tt", 
                                                                    "window_with_tt") for query tail assembly
                                        basicprq/basicidxprq/          — build queries for single-word searches
                                          basicwindowprq()              against whole-author tables, with optional
                                        windandidxprq()                 index-range WHERE clauses; window variants
                                        simplettprq()/                  use PostgreSQL LEAD() OVER to concatenate
                                          windowandttprq()            adjacent lines for phrase matching
                                        requiresindextemptable()      — when inclusion/exclusion bounds exceed a
                                                                    threshold, generates a CREATE TEMP TABLE
                                                                    with an explicit index array instead of
                                                                    a long OR chain of BETWEEN clauses
                                        testqueryregex()              — validates that all search terms compile
                                                                    as valid Go regex before query building
├── buildsearchlist.go             — Search scope resolution: converts UI selections
                                        into concrete author/work/passage lists.
                                        SessionIntoSearchlist()         — the core function; takes a ServerSession's
                                                                    inclusion/exclusion filters and walks through
                                                                    active corpora → author genres → work genres
                                                                    → locations → date range → individual authors
                                                                    → individual works → passages, then subtracts
                                                                    exclusions and collapses whole-author searches
                                        prunebydate()                   — trims the work list to the user's selected
                                                                    date range; handles varia/incerta special dates
                                        calculatewholeauthorsearches()  — detects when all works of an author are in
                                                                    the search list so they can be collapsed into
                                                                    a single table scan instead of per-work queries
├── buildsearchstruct.go           — SearchStruct lifecycle management:
                                        BuildDefaultSearch()            — primary constructor; reads echo context,
                                                                    session cookie, query params (skg, prx, lem);
                                                                    calls CleanInput → SetType → optimizesearch
                                                                    → WhiteSpacer → SessionIntoSearchlist
                                                                    → SSBuildQueries; registers with websocket
                                        BuildHollowSearch()             — creates an empty/searchless SearchStruct
                                                                    for synthetic line collection (e.g. browsing)
                                        CloneSearch()                   — duplicates a SearchStruct for multi-phase
                                                                    proximity searches (phase 2, 3…), ripping out
                                                                    results and queries; generates a new UUID
                                                + context/cancel pair
                                        SessionIntoBulkSearch()         — builds a "grab everything" search over the
                                                                    selected scope with no search term; used by
                                                                    the text maker and vocabulary generator
                                        GenerateSrchInfo()              — packages SearchStruct fields into a
                                                                    vlt.WSSrchInfo for WebSocket progress reporting
├── fanoutsearcher.go              — Parallel search execution using Go channels:
                                        ExecuteSearchAndInsertResults()  — orchestrates the entire pipeline:
                                            [1] searchqueryfeeder()     — emits PrerolledQuery items from the
                                                    SearchStruct's Queries slice onto a channel,
                                                    reporting remaining table count to WebSocket
                                            [2] prqsearcher()           (× WorkerCount) — each goroutine consumes
                                                    queries off the channel and executes them via
                                                    db.GetWorklineBundle(), emitting results back
                                            [3] resultchannelaggregator() — fan-in: merges all worker channels into
                                                    a single result channel; closes when all workers done
                                            [4] finalresultcollation()  — pulls results, appends to one 
                                                    WorkLineBundle, enforces the hit cap (× 3 for phrases),
                                                    reports running hit count to WebSocket
                                        Cancellation is wired through ss.Context.Done() at every stage
├── optimizestrategy.go            — Automatic search rewrites for performance:
                                        optimizesearch()                — dispatches to one of four strategies based
                                        swapphraseandlemma()          — on search struct flags: swaps lemma in BoxA
                                        swapwordandlemma()            — with phrase/word in BoxB (phrase first is 
                                            typically faster, e.g. 4.5s → 1.3s)
                                        pickfastestlemma()            — when both boxes have lemmata, queries the
                                                headword_wordcounts table and compares form counts;
                                                searches the rarer word first to minimize the hit set
                                                the second phase must scan (e.g. 80s → 20s)
                                        searchquickestfirst()         — swaps seeking/proximate so the longer
                                                single word is searched first (fewer initial hits),
                                                but avoids putting a phrase in the first position
├── resultformatting.go            — Converts WorkLineBundle results into browser HTML:
                                        FormatNoContextResults()        — zero-context view: one row per hit with
                                                author, work, locus, highlighted text line; skips
                                                title/header lines
                                        FormatWithContextResults()      — N-line context view: clones the search to
                                                grab all surrounding lines in one bulk query, maps
                                                them by hyperlink key, then renders each hit as a 
                                                <locus> block with N lines of context, highlights both
                                                the primary and proximate/lemma terms
                                        formatfinalsearchsummary()      — composes the "Searched X works and found Y 
                                                passages (Zs)" summary with date range, sort criterion,
                                                hit-cap status, and skipped-title notes
                                        gethighlighter()/               — builds a compiled regex to highlight the
                                          lemmahighlighter()          search term in results; guards against matching
                                          HTML attributes like "class" or "span"
                                        TextBlockCleaner/               — post-processing suite for multi-line result
                                          unbalancedspancleaner()     blocks: fixes unclosed spans, formats editorial
                                          formateditorialbrackets()   brackets ([ ], ( ), ⟨ ⟩, { }) as styled spans,
                                          formatmultilinespans()      and repairs spans that run across line breaks
├── resultsorting.go               — Post-execution result ordering:
                                        SortResults()                 — applies multi-key sorting to the 
                                                                    collected WorkLineBundle based on the user's
                                                                    session sort preference; delegates to a chain
                                                                    of comparison closures 
├── sessionselections.go           — Human-readable label resolution for inclusion/exclusion lists:
                                        BuildSelectionOverview()        — orchestrator; calls each builder for both
                                                                        the session's Inclusions and Exclusions
                                        BuildAuByName()                 — walks i.Authors UID list, looks up 
                                                                        mps.AllAuthors[a].Cleaname, populates the
                                                                        MappedAuthByName dict and sorted ListedABN slice
                                        BuildWkByName()                 — same for works; formats each as 
                                                                        "AuthorName, <i>WorkTitle</i>", populates
                                                                        MappedWkByName and sorted ListedWBN (note: 
                                                                        passages use str.SearchIncExl.BuildPsgByName())
├── textutils.go                   — Search-term normalization, regex building, and phrase matching:
                                        LemmaIntoRegexSlice()           — converts a lemma headword into one or more
                                                                        compiled regex strings covering all its known
                                                                        inflected forms; handles acute/grave accent 
                                                                        pairs via gen.FindAcuteOrGrave(); chunks results 
                                                                        at vv.MAXLEMMACHUNKSIZE so the OR-chain doesn't 
                                                                        overflow PostgreSQL's limit (some words have 100+ 
                                                                        forms)
                                        FindPhrasesAcrossLines()        — post-search validator for phrase hits: the
                                                                        LEAD()-OVER windowing strategy produces ~55% false 
                                                                        positives, so this walks the result set and verifies
                                                                        that each phrase actually matches either entirely on 
                                                                        one line, or split across adjacent lines ("one two$" + 
                                                                        "^three four"); handles OneHit edge case by checking 
                                                                        the next physical line via db.GrabOneLine()
                                        WhiteSpacer()                   — wraps leading/trailing spaces in search terms
                                                                        with (^|\s) / (\s|$) regex anchors so " ἐν Ὀρέστῃ " 
                                                                        also matches at the start/end of a line where there's 
                                                                        no literal whitespace
                                        RestoreWhiteSpace()             — undoes WhiteSpacer()'s wrappers before re-
                                                                        combining terms inside FindPhrasesAcrossLines()
                                        ColumnPicker()                  — maps the SearchStruct's SrchColumn field 
                                                                        ("stripped_line" / "accented_line") to the correct 
                                                                        DbWorkline struct attribute for matching
                                        SrchTermFinder()                — converts a search term into its universal 
                                                                        regex equivalent by running it through 
                                                                        gen.UniversalPatternMaker(), which expands each 
                                                                        character into an accent/case-insensitive bracket set
                                        CleanInput()                    — sanitizes submitted search params: lowercases,
                                                                        strips bad chars, normalizes u↔v and σ↔ϲ sigma forms,
                                                                        caps input length at vv.MAXINPUTLEN, auto-selects 
                                                                        "accented_line" column when accents are present, 
                                                                        and prevents BoxA from being blank if BoxB is filled
                                        FormatInitialSummary()          — composes the live HTML summary ("Sought »X« 
                                                                        within N lines of all 79 forms of »Y«") shown to 
                                                                        the user while the search runs; includes form-count 
                                                                        lookups for lemmatized terms and "not" modifier for 
                                                                        not-near searches
                                        InclusionOverview()             — builds a compact text summary of what's in 
                                                                        scope ("all 1823 of the Greek author tables" or 
                                                                        an enumerated list up to MAXITEMS with "and N others")
└── worklinelookups.go             — Lightweight struct-cross-reference helpers that avoid 
                                        import cycles (can't be methods on DbWorkline in str):
                                        DbWlnMyWk()                   — given a *DbWorkline, looks up and returns its
                                                                        *DbWork from mps.AllWorks using the line's WkUID
                                        DbWlnMyAu()                   — same; returns *DbAuthor from mps.AllAuthors 
                                                                        using the line's AuID() (author prefix of work UID)
```