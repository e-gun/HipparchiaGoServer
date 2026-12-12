`mps` is the in-memory data cache. At startup it loads all authors, works, and lemmata from PostgreSQL into global maps (AllWorks, AllAuthors, AllLemm, NestedLemm). It also builds auxiliary indices by corpus, genre, and location used by the search hinter and routing layer. When a user toggles a corpus on at runtime, it extends these maps rather than rebuilding them (memory only grows). Word-frequency weights are loaded once from sentinel DB rows to support prevalence/distribution calculations in dictionary entries. Font subsetting utilities are included but disabled by default. Depends on `gen`, `str`, `db`, `lnch`, and `vv`.

```
internal/mps/
├── authors.go                  — Author metadata loading & index building:
                                    ActiveAuthorMapper()          — builds map[string]*DbAuthor
                                                            for all authors in currently active
                                                            corpora (driven by Config.DefCorp)
                                    MapNewAuthorCorpus()          — adds a single corpus's authors
                                                            to an existing author map; used when
                                                            runtime options toggle a new corpus on
                                    sliceauthorcorpus()           — queries the authors table via
                                                            SQLPool, attaches work lists from
                                                            AllWorks, returns []DbAuthor
                                    buildaucorpusmap()            — groups author UIDs by corpus
                                                            (e.g. "gr", "lt", "inz")
                                    buildaugenresmap()            — extracts all unique author genres
                                                            into a set for the search hinter
                                    Buildaulocationmap()          — extracts all unique author
                                                            geographic locations into a set
├── extrafnc.go                 — Standalone struct method (avoids import cycles):
                                    DbWkMyAu()                    — given a *DbWork, look up and
                                                            return its *DbAuthor from AllAuthors
├── fontsubsettingcheck.go      — Development-only tool for font subsetting (disabled by default).
                                    SubsetChars()                 — scans all DB text lines, dictionary
                                                            entries, and the frontpage HTML to
                                                            produce a set of distinct Unicode
                                                            runes actually in use; writes result
                                                            to `inuse.txt` for glyphhanger/ftsubset
├── lemm.go                     — Lemma data loading for morphology lookups:
                                    LemmaMapper()                 — reads all rows from the greek_ and
                                                            latin_lemmata tables, returns a flat
                                                            map[string]*DbLemma (~152k entries)
                                    NestedLemmaMapper()           — groups the flat lemma map by the
                                                            first 2 unaccented/runes of each
                                                            entry for fast autocompletion in the
                                                            search hinter (nested map lookup)
├── repopulate.go               — Global mutable state and re-indexing:
                                    AllWorks, AllAuthors, AllLemm, NestedLemm — package-level maps
                                                            populated at startup; serve as the
                                                            in-memory cache the entire app queries
                                    WkCorpusMap, AuCorpusMap      — work/author UIDs indexed by corpus
                                    AuGenres, WkGenres, AuLocs, WkLocs — sets of genres and locations
                                    LoadedCorp                    — tracks which corpora have been loaded
                                    RePopulateGlobalMaps()        — rebuilds all index maps when the
                                                            active corpus list changes at runtime
└── wordweights.go              — Word-frequency weight loading for distribution analytics. Loads
                                    special sentinel rows (__wordcounttotals, __greek..., __latin...)
                                    from the headword_wordcounts table to populate global weight maps
                                    used by format.lexical.go to calculate normalized "prevalence" and
                                    "distribution" scores:
                                    UnparsedWeights               — corpus weights for raw word counts
                                    Parsed(Greek|Latin)Weights(Corpora|Eras|Genres) — per-language
                                                            weights for parsed headword counts
                                    LoadUnparsedWordCountWeights() / LoadParsedWordCountWeights()
                                                            — called at startup to populate the maps
```