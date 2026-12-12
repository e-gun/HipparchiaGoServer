`format` is the presentation layer that converts raw DB structs into HTML fragments for the browser. It handles dictionary entries (lexical data, sense hierarchies, frequency distributions), morphology paradigms (verb conjugation and noun declension tables), text browsing (line-by-line HTML with clickable words, citations, annotations), and line-level annotation formatting. It depends on `gen`, `str`, `db`, `mps`, `search`, and `vv`.

```
internal/format/
├── annotations.go            — FmtAnnotations(): formats line-level metadata notes
│                                    (date, provenance, corrections) filtered by corpus
│                                    (TLG, LAT, INSCRIPTIONS, papyri, Christian) and joins
│                                    them with simple annotations into a readable string
├── browsertable.go           — BuildBrowserTable(): the main HTML generator for text
│                                    browsing; wraps each word in clickable <observed> tags,
│                                    highlights the focus line, handles terminal hyphens &
│                                    elision, injects citations and annotations side-by-side,
│                                    and stabilizes table width. ProlixBrowswerCitations()
│                                    produces bibliographic header info (author, work, dates)
├── citations.go              — BasicCitation(): converts a DbWorkline's level values into
│                                    a human-readable citation ("book 5, chapter 37")
│                                    SelectivelyDisplayCitations(): suppresses repetitive
│                                    citations, showing them only every N lines or at level
│                                    changes and the focus line
├── lexical.go                — Dictionary entry HTML generation & word-count analytics:
│                                    FmtLexicalOutput()       — full dictionary entry with
│                                                            headword, metrical marks, frequency,
│                                                            corpus/era/genre distribution charts,
│                                                            sense-by-sense body, prev/next nav
│                                    FmtLexPrevalenceData()   — raw word-count spans per corpus
│                                    FmtLexParsingData()      — morphology analysis table for
│                                                            a search hit (headword, POS, links)
│                                    headwordprevalencebycorp/distribby* — weighted distribution
│                                                            calculations that normalize counts
│                                                            across corpora, eras, and genres
│                                    lexhierchyholder          — parses Latin dictionary sense
│                                                            hierarchy (I → A → 1 → a/b/c)
├── morphology.go             — Greek/Latin verb & declension table generation:
│                                    GenerateVerbTable()       — builds HTML paradigms grouped by
│                                                            dialect → voice → mood, with tense ×
│                                                            number/person grids; handles vanilla
│                                                            verbs, participles, infinitives,
│                                                            gerundives, supines
│                                    GenerateDeclinedTable()   — builds noun adjective declension
│                                                            tables: gender columns × case/number rows
│                                    getgkvbmap()/getltvbmap() — maps of which tense/mood/voice
│                                                            combinations actually exist (to avoid
│                                                            blank cells for impossible forms)
├── z_testfmt_test.go         — Tests for the format package
```