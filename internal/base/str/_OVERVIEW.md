`str` is the central **data model** package. It defines every struct that flows between the server, DB layer, and browser: search sessions, query terms, DB rows (works, authors, lemmas, morphology, word counts, text lines), vocabulary data, configuration, JSON responses, and font metadata. It depends only on `gen` and `mm`, keeping it isolated from the rest of the codebase.

```
internal/base/str/
├── constants.go                  — Package-level regexps (HasAccent, IsGreek), injected
│                                    length constants for author/corpus IDs
├── currconf.go                   — CurrentConfiguration: global server config struct
│                                    (DB login, CSS, vectors, rate limits, profiling…)
├── dbauth.go                     — DbAuthor: author metadata struct with WorkList
├── dblex.go                      — Dictionary/lexicon lookup helpers (Greek dict table)
├── dblemma.go                    — DbLemma: dictionary lemma entry, xref, derivatives
├── dbmorph.go                    — DbMorphology, MorphPossib: morphology analysis results
│                                    (observed form, xrefs, possible dictionary forms)
├── dbwork.go                     — DbWork: work metadata struct (title, language, date,
│                                    genre, word count) + UID helpers (WkID, AuID, Corpus)
├── dbworklines.go                — DbWorkline: a single line of text from a work DB table
│                                    (marked-up, accented, stripped variants + levels)
├── dbwordcountsparsed.go         — Parsed headword word counts with frequency classification
├── dbwordcountsunparsed.go       — Raw unparsed word counts by corpus (TLG, LAT, DDP…)
├── fieldvaluepairs.go            — FieldValuePair, WeightedFieldValuePair: sorted count pairs
├── fonts.go                      — FontTempl: embedded font metadata (weights, styles, lunate)
├── jsonoutput.go                 — SearchOutputJSON, CommonJSONOutput: API response envelopes
├── pglogin.go                    — PostgresLogin: host/port/user/pass/dbname credentials
├── queries.go                    — PrerolledQuery, QueryBounds, PRQTemplate: SQL query
│                                    building blocks passed to the DB layer
├── searchinclexl.go              — SearchIncExl: inclusion/exclusion lists for authors,
│                                    works, genres, locations, and passages
├── searchstruct.go               — SearchStruct: full representation of a live search
│                                    (query terms, phases, queries, results, cancellation)
├── serversession.go              — ServerSession struct: per-user session state
│                                    (search scope, CSS/fonts, proximity, date range)
├── vocab.go                      — WordInfo, VocInfo, VIMultiSorter: vocabulary list types
│                                    and multi-key sort infrastructure
├── worklinebndl.go               — WorkLineBundle: result set of DbWorklines with
│                                    channel-based streaming (Yield) and resize/clear helpers
└── z_str_test.go                 — Tests for the str package
```