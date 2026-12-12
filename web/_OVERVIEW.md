Summary: `web` is the HTTP presentation layer — a complete Echo v5 application. `echoserver.go` bootstraps the framework: configures middleware (rate limiting, recovery, gzip, IP policing for authenticated deployments), launches the route table, then blocks on an HTTP or TLS listener. Routes are all GET (except POST `/auth/login`) and organized by concern in 20 `rt-*.go` files. The four infrastructure files handle cross-cutting concerns: echoroutes.go is the central registry of 50+ path registrations; `echoresponse.go` is a single JSON dispatch function; `echologging.go` provides three Zerolog verbosity levels for request logging.

Route handlers follow a consistent pattern: read UUID cookie → check authorization → fetch session from vault → defer LogPaths() → do work → apply DeLunate if needed → return JSON via `jsonresponse()`. The heavy operations — search (`rt-search.go`), index/vocab/text generation (`rt-index.go`, `rt-vocab.go`, `rt-textmaker.go`), and vector searches (`rt-vecsearch.go`) — all report progress through the `WSInfo` channel hub in `vlt`, which feeds the WebSocket polling loop. 

Selection management (`rt-selection.go`) is the largest single file at 1034 lines: it implements a full inclusion/exclusion system across seven categories (author genre, work genre, author location, work provenance, authors, works, passages) with MD5-fingerprinted click-to-remove entries and an extensive rationalization engine that prevents contradictory selections. 

The vectorbot (`rt-vectorbot.go`) is an internal-only background process that auto-generates nearest-neighbor models per author at startup when `-av` is passed, throttling its own HTTP requests to avoid tripping the rate limiter. 

Embedded assets are served through `rt-embedding.go` from a Go `embed.FS`, and CSS is dynamically assembled by `rt-embhcss.go` from 13 component files with font `@font-face` directives templated per-session. Depends on every internal package (`base/gen`, `base/str`, `db`, `format`, `lnch`, `mps`, `search`, `vec`, `vlt`, `vv`, `debug`, `clr`, `mm`) plus external: `echo/v5`, `gorilla/websocket`, `nlp`, `gonum/mat`, `zerolog`, `pgxpool`, `google/uuid`, and `golang.org/x/text`.

```
web/  (23 files, excluding emb/)
├── echologging.go                    — Zerolog-based request logging at three verbosity levels:
                                        GetZLogger()                        — creates a zerolog.Logger writing to the 
                                                provided *os.File with time.DateTime format
                                        GetMyLvlLogger()                    — returns one of three anonymous logging 
                                                functions as middleware.RequestLoggerValues handlers:
                                            • Level 1: status code + URI only
                                            • Level 2: adds client IP (split on ":")
                                            • Level 3: adds response size and last-UA-token
                                                Status ≥ 400 logs as Warn, < 400 as Info; default is level 3

├── echoresponse.go                  — Single JSON serialization strategy:
                                        jsonresponse()                      — dispatches any struct via c.JSON(200, jsr); 
                                                the file documents four abandoned alternatives (JSONPretty for 
                                                debug, streaming encoder, jsoniter) with notes on why vanilla 
                                                Echo won — cheapest on RAM and cycles for large payloads

├── echoroutes.go                    — Central route table: 50+ routes registered across 17 groups:
                                        buildroutes()                       — called once from StartEchoServer(); every 
                                                single route is a GET except /auth/login (POST). Groups:
                                            • [a] Auth:       /auth/login, /auth/logout, /auth/check
                                            • [b] Browser:    /browse/index/:locus, /browse/locus/, /browse/perseus/, 
                                                              /browse/rawlocus/ + two catch-alls for bad input
                                            • [c] CSS:        /emb/css/hipparchiastyles.css, /cs (color samples)
                                            • [e] Frontpage:  /
                                            • [f] Getters:    /get/json/sessionvariables, worksof, workstructure, 
                                                              samplecitation, authorinfo, searchlistcontents, helpdata
                                                              + four empty-string catch-alls
                                            • [g] Hinters:    /hints/author/, authgenre, workgenre, authlocation, 
                                                              worklocation, lemmata — all autocomplete endpoints
                                            • [h] Lexical:    /lex/lookup/, findbyform/, reverselookup/, idlookup/, 
                                                              chart/
                                            • [i] Session:    /reset/session
                                            • [j] Search:     /srch/ws/:id (confirm), /srch/exec/:id (execute)
                                            • [k] Selection:  /selection/make, /clear, /fetch
                                            • [l] Options:    /setoption/:opt — single route handles all UI toggles
                                            • [m] Text/Index/Vocab: /text/make/, /text/index/:id, /text/vocab/:id
                                            • [n] WebSocket:  /ws
                                            • [o] Embedded FS:/emb/echarts, /jq, /js, /fnt/otf,ttf,wof, /pdf + favicon/touch-icon
                                            • [p] Cookies:    /sc/set/:num, /sc/get/:num — session serialization
                                            • [q] VectorBot:  /vbot/:typeandselection (internal-only)

├── echoserver.go                    — Echo initialization, middleware stack, and HTTP/HTTPS launch:
                                        Msg                                       — global lnch.MessageMaker for web-package logging
                                        StartEchoServer()                   — the single entry point: creates echo.New(), 
                                                configures middleware, sets up file/stderr logging (if LogToFile), 
                                                builds all routes, launches self-test suite and vector bot in 
                                                background goroutines, then blocks on ListenAndServe or TLS
                                        configureecho()                       — applies middleware conditionally: IP policing 
                                                (only if Authenticate), rate limiter at MAXECHOREQPERSECONDPERIP, 
                                                Recover, optional gzip (level 5), IP extractor strategy (0/1/2)
                                        policing()                            — wires up policeresponses library: redirects 
                                                repeat 404/500 offenders to a blacklist URL; spawns the response 
                                                stats keeper and IP blacklist keeper goroutines; hooks emission 
                                                into Msg.EmitToFile or AlwaysEmit
                                        candossl() / starthttpserver() / starttlsserver() — SSL cert detection (both 
                                                cert.pem + privkey.pem must exist), HTTP vs HTTPS launch, 
                                                timeouts only on authenticated (internet-facing) deployments
                                        serverlaunchmessage()                   — styled console announcement of the bind address
                                        failuretolaunch()                       — special-cases "address already in use" 

├── rt-authentication.go             — Three login/logout/check handlers:
                                        RtAuthLogin()                       — reads user/pw from form, validates against 
                                                vlt.UserPassPairs; registers session as authorized or not; 
                                                sets LoginName field; redirects to "/"
                                        RtAuthLogout()                      — resets LoginName to "Anonymous", unregisters 
                                                session from AllAuthorized, returns JSON
                                        RtAuthChkuser()                       — returns {userid, authorized} JSON for the 
                                                current session

├── rt-browser.go                    — Passage browsing: four route variants + shared generation:
                                        browsedpassage                      — JSON output struct with 8 fields: forward/back 
                                                locus strings, author/work IDs, box contents, HTML body, title
                                        RtBrowseLine()                      — "/browse/index/lt0550/001/1855": direct line 
                                                number; calls generatebrowsedpassage() with parsed au/wk/ln/ctx
                                        RtBrowseLocus(), RtBrowsePerseus(), RtBrowseRaw — all delegate to browse(sep) which 
                                                parses the locus string with separator "|" ":" or ".", converts 
                                                to a line number via findendpointsfromlocus(), then calls 
                                                generatebrowsedpassage()
                                        browse()                                — shared parser: splits 3-part locus, handles 
                                                "_firstwork" → first work in author's WorkList, detects 
                                                monospace font to decide regularizewidth flag
                                        generatebrowsedpassage()          — core engine: validates work ID via 
                                                validateworkselection(), grabs context lines via 
                                                db.SimpleContextGrabber(), trims out-of-work lines (DIPYLA/IN/CH), 
                                                builds citation header + browser table via format package, 
                                                computes forward/back browse links

├── rt-embedding.go                  — Embedded filesystem serving for JS, CSS, fonts, PDFs, icons:
                                        efs                                     — //go:embed embed.FS holding all of emb/
                                        Path constants (EEC, EJQ, EJS, ETT, EOT, EWF, EPD, EICO, EITC) — directory prefixes
                                        RtEmbJQuery, RtEmbEcharts, etc.   — each calls pathembedder(prefix) which reads 
                                                emb/{prefix}{file} from the embedded FS and returns it with 
                                                the correct Content-Type header
                                        RtEbmFavicon / RtEbmTouchIcon       — serve fixed files via fileembedder()
                                        RtEmbPDFHelp                       — falls back to oops.pdf if doc was not built in
                                        pathembedder() / fileembedder()   — shared helpers; addresponsehead() maps 8 extensions 
                                                (.css, .ico, .js, .otf, .png, .ttf, .woff2, .pdf) to MIME types

├── rt-embhcss.go                    — Dynamic CSS assembly: font @font-face injection and color-mode templating:
                                        cssswaps                            — 12 hipparchia* font-family names mapped to 
                                                generic family/weight/style/stretch fallbacks for fonts lacking 
                                                certain static variants
                                        RtEmbHCSS()                       — the main CSS route: concatenates 13 numbered .css 
                                                files from emb/css/, templates in @font-face directives for the 
                                                session's chosen font + color-mode CSS variables, adjusts body 
                                                font size (100–115%), applies fleshoutcss() patches for fonts 
                                                with NeedsManualStyle entries; falls through to CustomCSS() if 
                                                lnch.Config.CustomCSS is set
                                        CustomCSS()                             — reads custom-hipparchiastyles.css from 
                                                ~/.config/...; disables itself on failure and re-invokes RtEmbHCSS
                                        PrintColorSamples()                 — /cs route: renders a color-samples HTML page 
                                                from emb/htm/colorsamples.html with all clr.CssSamples injected
                                        cssfontfacedirectives()             — templates 12 @font-face blocks (sans, light, bold, 
                                                oblique, bold-italic, semi-condensed, condensed, etc.) + mono; 
                                                chooses Iosevka as generic mono fallback when UseGenericMono is true
                                        fleshoutcss()                             — for fonts lacking static variants: injects 
                                                font-weight/style/stretch declarations into CSS class rules
                                        CheckFontsAvailable()               — at launch, scans the embedded FS font subfolders 
                                                (ttf/, otf/) and filters ServableFonts to only those whose 
                                                SubFolder directory contains ≥ 3 files

├── rt-frontpage.go                  — The "/" route: HTML assembly with session state, fonts, colors, ticker stats:
                                        emptyjsreturn                         — global func returning an empty pretty-printed JSON; 
                                                used by many handlers as a no-op fallback
                                        RtFrontpage()                       — reads session, builds template substitutions map 
                                                (version, auth HTML, vector checkboxes, environment, uptime 
                                                ticker with route-call stats via PIRequest channel, font/color 
                                                dropdowns), parses and executes emb/htm/frontpage.html
                                        colorschemedropdownhtml()           — generates <a> links for every key in clr.CssColorModes
                                        fontdropdownhtml()                  — same for vv.ServableFonts
                                        getcssopts()                        — returns "LightNoto" or similar: color+font string 
                                                appended to CSS URL as ?v= to bust browser cache

├── rt-getters.go                    — JSON data endpoints for the JavaScript frontend (7 routes):
                                        jsstruct                                — {value string} wrapper for jQuery-compatible JSON
                                        RtGetJSSession()                   — dumps ~30 session fields as yes/no or numeric strings 
                                                for the JS to restore UI state on page load
                                        RtGetJSWorksOf()                  — returns an author's works as "Title (wNNN)" entries
                                        RtGetJSWorksStruct()              — work citation hierarchy: given locus, returns 
                                                totalLevels, current level label, min/max values, and range
                                        RtGetJSSampCit()                  — first and last line citations for a work (hunts for 
                                                real first text line vs. metadata preamble)
                                        RtGetJSHelpdata()                 — reads 10 help HTML files from emb/h/, injects 
                                                banned-characters string into regex help, returns category list
                                                + full HTML map
                                        RtGetJSAuthorinfo()               — templates author bio (name, ID, genres, dates, word 
                                                counts) + per-work metadata (title, genre, words, publication)
                                        RtGetJSSearchlist()               — formats current selection as "Author, Work [lines - words]" 
                                                entries; supports authors, works, passages (incl. excluded); 
                                                truncates after MAXSEARCHINFOLISTLEN with spillover message; 
                                                appends totals and per-passage word counts
                                        searchlistpassages()                — internal helper for passage entries: parses the 
                                                gr0032_FROM_11313_TO_11843 format, grabs first/last lines, 
                                                runs a hollow search to count actual words

├── rt-hinters.go                    — Autocomplete hint generators (6 routes):
                                        RtAuthorHints()                       — accepts 2+ chars; detects UID vs. name format via 
                                                isidhint() regex; calls auidhint() or aunamehint(); trims 
                                                results by session's ActiveCorp flags; returns sorted 
                                                "Name [ID]" entries
                                        RtLemmaHints()                      — accepts 2+ runes, strips accents, looks up first 
                                                2 chars in mps.NestedLemm; matches prefix against EntryRune(); 
                                                caps at MAXLEMMARETURN (33); applies DeLunate if session flag set
                                        RtAuGenreHints / WkGenreHints / AuLocHints / WkLocHints — all delegate to basichinter() 
                                                which iterates a master map for substring matches; normalizes 
                                                via HipparchiaUppercaser before comparison
                                        tojsstructslice()                   — []string → []jsstruct{value} converter

├── rt-index.go                      — Full index (headword → forms → passages) generation:
                                        RtIndexMaker()                      — 4-phase process (grab, parse, sift, build): 
                                            1. Grab lines via SessionIntoBulkSearch(MAXTEXTLINEGENERATION), slice into WordInfo
                                            2. Find distinct words, look up morph objects in bulk, handle apostrophes/hiatus/caps
                                            3. Detect homonyms (same form → multiple headwords), flag them; sort by polytonic key
                                            4. Convert to HTML rows with headword column, form cells, count, clickable passages
                                                Supports multi-work indices (adds ⒜⒝⒞ keys); flags words 
                                                unique to this selection vs. entire DB; reports elapsed time; 
                                                applies DeLunate if session flag set
                                        addkeystowordinfo()                 — assigns circled-letter keys (U+249C+) per work in multi-work indices
                                        multiworkkeymaker()                 — formats the key legend: "⒜: Work Title"
                                        convertwordinfototablerow()         — maps a []WordInfo to HTML <tr> rows; sorts passages 
                                                by locus, deduplicates, wraps homonyms in .homonym span

├── rt-lexica.go                     — Dictionary lookup routes (4) + search/format helpers:
                                        jsb                                     — {newhtml, newjs, entryname} JSON output struct
                                        RtLexLookup()                       — substring search: purges chars, swaps accents, 
                                                detects Greek/Latin via IsGreek regex, normalizes u/v/sigma, 
                                                wraps in UniversalPatternMaker, strips parens, anchors on 
                                                whitespace boundaries, calls dictsearch(), applies DeLunate
                                        RtLexFindByForm()                   — exact morphology lookup: parses optional author ID, 
                                                calls findbyform() → GetMorphMatch → MorphPossibIntoLexPossib; 
                                                returns parsed forms + lexical entries + prevalence data
                                        RtLexId()                             — grabs single entry by idval equality query
                                        RtLexReverse()                      — English/Latin translation reverse lookup: searches 
                                                "translations" column across active corpora's dicts, formats 
                                                with counts and anchors
                                        findbyform() / dictsearch() / reversefind() — internal search engines; all use 
                                                paralleldictformatter() for concurrent HTML generation
                                        dbmorphintomorphpossib()            — converts []DbMorphology raw JSON to []MorphPossib
                                        extractmorphpossibilities()         — unmarshals nested morphology JSON, cleans 
                                                hyphens and macrons from headwords
                                        paralleldictformatter()             — fan-out/fan-in: splits lexical finds across 
                                                WorkerCount goroutines, each producing a map[id]html via 
                                                multipleentriesashtml(); merges into single map
                                        insertlexicaljs()                   — wraps CLICKTOBROWSE + DICTIDJS JS templates in <script>

├── rt-morphtables.go                — Full morphological paradigm charts (verb conjugation / noun declension):
                                        RtMorphchart()                      — given language/id/xref/headword: 
                                            1. Gets all forms via GetAllFormsOf(), fetches word counts for each
                                            2. Extracts parsing info per form, builds mpp[form] → [analyses] map
                                            3. Flips to pdm[analysis] → form(s), expanding "nom/voc/acc" into separate keys 
                                               via getparsercombinations()
                                            4. Second pass adds dialect tags (Greek) or blank dialect (Latin)
                                            5. Associates word counts with each analysis key, wraps in <verbform> markup
                                            6. Heuristic: if tense count > 1.5 × case count → verb table, else declined table
                                                Applies DeLunate and injects MORPHJS script
                                        getparsercombinations()             — combinatorial expansion: splits "pres part masc/fem/neut nom/voc sg" 
                                                into ["pres", "part", "masc/fem/neut", "nom/voc", "sg"], then 
                                                recursively generates all index combinations via rcombinator()
                                        rcombinator()                         — recursive integer-combination generator with explicit 
                                                copy() to avoid slice aliasing (documented trap)
                                        arraystringcounter() / multistringseeker() — count how many map keys contain any of a set of strings

├── rt-search.go                     — Core text search execution + WebSocket coordination:
                                        RtSearchConfirm()                   — returns the port number as a string for client-side polling
                                        RtSearch()                          — main search handler: 
                                            1. Validates auth, checks per-IP and global concurrent-search limits via WSInfo
                                            2. Builds SearchStruct; diverts to RtNeighborsSearch or RtLDASearch if vector flags set
                                            3. For normal searches: ExecuteSearchAndInsertResults(); if two-box, runs 
                                               WithinXLinesSearch or WithinXWordsSearch
                                            4. Deduplicates multi-term results, trims to hit limit, sorts by session preference
                                            5. Formats with or without context; applies DeLunate to title/HTML/summary
                                            6. Deletes WS search-info entry before returning

├── rt-selection.go                  — Selection management: make, clear, and report inclusions/exclusions (1034 lines):
                                        selectionvalues                     — parsed query struct with Clean(), WUID(), AWPR(), AWP(), 
                                                AW(), A() methods to detect which combination of author/work/
                                                passage/genre/location was supplied
                                        RtSelectionMake()                   — parses auth/work/locus/endpoint/genre/auloc/wkprov/exclude 
                                                from query params; calls registerselection() → rationalizeselections(); 
                                                returns reportcurrentselections() JSON
                                        RtSelectionClear()                  — given category (agnselections, wkselections, etc.) + 
                                                MD5 hash: uses kvpairmdkey/kvpairmdval/removemd helpers to find 
                                                and remove the selection from session's Inclusions or Exclusions; 
                                                re-inserts session and returns refreshed selection report
                                        RtSelectionFetch()                   — returns current selections as JSON
                                        registerselection()                       — routes each input type (A, AW, AWP, AWPR, genre, location) 
                                                to the appropriate slice in session's Inclusions/Exclusions; 
                                                computes passage line endpoints via findendpointsfromlocus()
                                        rationalizeselections()               — prevents contradictory selections: selecting whole author 
                                                after a work removes the narrower work selection; excluding an 
                                                author cleans all its works and passages from both columns; ~300 lines 
                                                of explicit if/else branches for each combination
                                        findendpointsfromlocus()            — robust locus parser with retry logic for Perseus citation 
                                                quirks: appends missing ":" separators, handles Plutarch case 
                                                (lowercase → uppercase letters), joins extra levels for Cicero's epistles
                                        reportcurrentselections()               — walks 7 categories (agn, wgn, aloc, wloc, au, wk, psg) 
                                                via reflection, MD5-fingerprints each entry for JS click-to-remove, 
                                                generates both HTML spans and jQuery dblclick handlers

├── rt-session.go                    — Session reset and cookie-based serialization:
                                        RtSessionSetsCookie()             — marshals the full ServerSession to JSON, URL-encodes 
                                                quotes/commas/spaces/underscores, sets a sessionN cookie with 
                                                4800-hour (200-day) expiry at path "/"
                                        RtSessionGetCookie()              — reads sessionN cookie, reverses encoding, unmarshals 
                                                into ServerSession; sanitizes via cleancookie(); checks auth; 
                                                preserves current user's ID; redirects to "/"
                                        RtResetSession()                  — deletes session from vault, sends WSInfo.Reset to cancel 
                                                all in-progress searches for this user (context.CancelFnc cascade); 
                                                generates new UUID cookie; retains FontSel, ZapLunates, CssColors; 
                                                inserts fresh default session; redirects
                                        cleancookie()                         — strips USELESSINPUT + shell/metacharacters to mitigate 
                                                SQL injection from forged cookies

├── rt-setoption.go                  — Single route handling all UI option changes (30+ option categories):
                                        RtSetOption()                       — parses "setoption/optionname/value" into two parts; 
                                                dispatches through five validated option lists:
                                            • ynoptionlist (20 toggles): corpus enable/disable, raw input, one-hit, 
                                              headword indexing, frequency sort, spuria/incerta/varia, vocab 
                                              options, vector search/graph/LDA flags, dark mode
                                                → corpus toggles trigger modifyglobalmapsifneeded() goroutine 
                                                to lazy-load authors/works into mps maps (~laggy but async)
                                            • valoptionlist (5): nearornot (near/notnear), searchscope (lines/words), 
                                              sortorder (4 choices), modeler (w2v/glove/lexvec), vtextprep 
                                              (winner/unparsed/yoked/montecarlo)
                                            • spinoptionlist (6): maxresults, linesofcontext, browsercontext, proximity, 
                                              neighborcount, ldatopiccount — all clamped to vv min/max constants
                                            • dateoptionlist (2): earliest/latest — parsed as int, clamped to MINDATE/MAXDATE, 
                                              ensures earliest ≤ latest
                                            • fontsel: validates against ServableFonts; auto-enables ZapLunates if font lacks lunate
                                            • colorsel: validates against CssColorModes; recalculates vec.InjectedDot/Line/Font hues

├── rt-textmaker.go                  — Plain-text generation from selection:
                                        RtTextMaker()                       — runs a "search for everything" across the selected texts 
                                                (capped at MAXTEXTLINEGENERATION), cleans marked-up HTML blocks, 
                                                assembles three-column table rows (annotations | text | citation), 
                                                displays selective citations on work/section boundaries; reports 
                                                hit-cap warning if truncated; applies DeLunate

├── rt-vecsearch.go                  — Two "pseudo-routes" called conditionally by RtSearch():
                                        RtLDASearch()                       — LDA topic-modeling: prepares text via vec.LDAPrepText, 
                                                runs nlp.NewCountVectoriser + vec.LDAModel(), builds topic-summary 
                                                table and topic-sentences table, optionally generates 2D/3D graph 
                                                SVG; reports progress through WSInfo channels at each phase
                                        RtNeighborsSearch()                 — nearest-neighbor vector search: calls vec.GenerateNeighborsData, 
                                                builds blank graph then formats with actual neighbor nodes/edges, 
                                                assembles two-column HTML table of ranked neighbors with distances 
                                                and clickable <vectorheadword> elements; injects VECTORJS

├── rt-vectorbot.go                  — Automated background model building (only invoked at startup or via -av):
                                        RtVectorBot()                       — internal route on /vbot/:typeandselection: validates 
                                                caller is localhost, parses type (nn/lda) + author/corpus ID; 
                                                for nn: checks VectorDBCheckNN fingerprint — skips if stored, 
                                                otherwise builds embeddings and persists via VectorDBAddNN; 
                                                for lda: delegates to ldamodelbot()
                                        ldamodelbot() / nnmodelbot()       — internal helpers: construct a search struct, execute bulk 
                                                query, train model; nn skips authors with < MINSIZE (10 000) lines
                                        activatevectorbot()                   — the startup goroutine: sleeps 2s, iterates all loaded 
                                                corpus abbreviations + all authors in sorted order, fires an HTTP 
                                                GET to /vbot/nn/:id for each, throttling at 25ms to avoid hitting 
                                                rate limiter; reports progress every 10 items and disk size every 
                                                500; self-disables after completion

├── rt-vocab.go                      — Vocabulary list generation from selection:
                                        RtVocabMaker()                      — 4-phase pipeline (grab, parse, sift, build): 
                                            1. Grabs lines (up to MaxText × MAXVOCABLINEGENERATION), slices into WordInfo
                                            2. Finds distinct words, bulk-looks up morphology + headword counts in DB; 
                                               extracts morph possibilities, patches definitions via lexical DB
                                            3. Consolidates into VocInfo map: word, count, translation, stripped sort key, scansion
                                            4. Sorts alphabetically or by frequency (if VocByCount); formats as HTML table with 
                                               index, word (clickable for dict lookup), scansion column (optional), 
                                               count, and definitions
                                                Flags words unique to selection; reports elapsed time; injects 
                                                INDEXANDVOCLISTCLICKTOLOOKUP JS targeting vocabobserved elements
                                        patchparsedwords()                    — bulk-translates headwords via db.BulkEntryTranslations, 
                                                replaces morphology's thin translations with richer lexical defs 
                                                (up to MAXDFNS = 20)

└── rt-websocket.go                  — WebSocket upgrade handler: the bridge from HTTP to the WS infrastructure in vlt:
                                        RtWebsocket()                       — validates auth, upgrades via gorilla/websocket.Upgrader, 
                                                creates a vlt.WSClient pointing to the global WebsocketPool, 
                                                adds it to pool.Add channel, then blocks sequentially on 
                                                ReceiveID() (wait for search ID from JS) and WSMessageLoop() 
                                                (poll-and-push progress), finally self-removing from pool
```