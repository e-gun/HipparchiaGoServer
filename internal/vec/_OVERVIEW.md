The first four files handle vectorization configuration and visualization. `stopwords.go` defines and persists per-language stopword lists (minus semantic keep-words), controlling which tokens are fed to the model. `vectorfingerprints.go` generates a deterministic MD5 fingerprint from scope + stop words + text prep strategy + model hyperparameters, enabling caching of expensive embedding results in PostgreSQL so identical searches reuse prior computations. `vectorfscalls.go` manages persistent JSON config files for Word2Vec, LexVec, GloVe, and LDA models — auto-generating them with sensible defaults on first run while allowing user tuning between launches. `vectorgraphing.go` converts vector search results into interactive browser charts: 2D force-directed nearest-neighbor graphs (with optional second-degree expansion) and 2D/3D t-SNE scatter plots of LDA topic assignments, all styled consistently with HSL color injection and rendered as embeddable HTML/JS fragments.

```
internal/vec/  (first four files)
├── stopwords.go                  — Stopword list management for vectorization:
                                        GetStopSet()                    — merges the Greek and Latin stopword 
                                                                        lists into a single map[string]struct{} for 
                                                                        fast O(1) lookups during text preparation
                                        readstopconfig()                — loads per-language stopword JSON from 
                                                                        ~/.config/hipparchiaGoServer/ (CONFIGVECTORSTOPSGRK,
                                                                        CONFIGVECTORSTOPSLAT); auto-generates the file 
                                                                        from built-in defaults if it doesn't exist
                                        Latin100 / LatExtra / LatStop       — 100 most common Latin headwords + ~45 
                                          / Greek150 / GreekExtra / GreekStop  extras (function indices, numerals, fragments); 
                                          combined into 237+ / 239+ raw stop candidates
                                        LatinKeep / GreekKeep               — "whitelist" of semantically meaningful words 
                                                                        that are common but should NOT be dropped from 
                                                                        vectors (e.g. deus, πόλις, λόγος, ἀγαθός)
                                        getlatinstops()/getgreekstops()     — subtract Keep from Stop to produce the 
                                                                        final stopword sets used by the vectorizer
├── vectorfingerprints.go         — Deterministic fingerprint generation for model caching:
                                        FingerprintNNVectorSearch()           — computes an MD5 hash that uniquely 
                                                                        identifies any given nearest-neighbor search so 
                                                                        its embedding results can be cached/retrieved 
                                                                        from db.nnvectors instead of recomputed. The 
                                                                        fingerprint digests:
                                                    [1] Search inclusions & exclusions (authors, works, 
                                                        genres, locations, passages) — sorted for determinism
                                                    [2] Both language stopword lists (affects which tokens are kept)
                                                    [3] VecTextPrep strategy ("simple" vs "expanded")
                                                    [4] Model-specific options struct (w2v/lexvec/glove params: 
                                                        dimensions, window size, iterations, etc.)
                                                                        Any change to scope, stop words, prep strategy, 
                                                                        or model settings yields a different fingerprint, 
                                                                        forcing a fresh vectorization
├── vectorfscalls.go              — Persistent model configuration I/O and built-in defaults. 
                                        Manages per-model JSON config files in ~/.config/...; auto-creates them 
                                        on first run with embedded defaults that the user can tweak later:
                                        
                                        DefaultW2VVectors / w2vvectorconfig()    — Word2Vec (Skip-gram, 125-dim, window=8, 
                                                                        iter=15, min_count=10, subsample=0.001)
                                        DefaultLexVecVectors/ lexvecvectorconfig() — LexVec (PPMI co-occurrence, 125-dim, 
                                                                        smooth=0.75, window=8, iter=15)
                                        DefaultGloveVectors / glovevectorconfig()  — GloVe (Adagrad solver, 75-dim, xmax=90, 
                                                                        alpha=0.55, iter=25, window=8)
                                        DefaultLDAVectors / ldavecconfig()         — LDA topic model (sentences-per-bag, 
                                                                        iterations, xform/burn-in passes, perplexity 
                                                                        eval frequency & tolerance, max graph size)
                                        
                                        Each *vectorconfig() function follows the same pattern: start with 
                                        compile-time defaults → check for JSON config file → if absent, write 
                                        defaults to disk → if present, decode and merge (Goroutines always 
                                        overridden from lnch.Config.WorkerCount). This lets users tune hyperparameters 
                                        between runs without recompiling
└── vectorgraphing.go             — Interactive chart generation using go-echarts. Produces two kinds 
                                        of visualizations that are rendered as HTML/JS fragments and injected 
                                        into the browser's #vectorgraphing div:

                                        NEAREST-NEIGHBOR FORCE GRAPHS (2D):
                                            BuildBlankNNGraph()           — scaffolds an empty go-echarts Graph 
                                                                        with title ("Nearest neighbors of »X«"), dimensions 
                                                                        from VectorChtWd/ChtHt, and a "Save as PNG" toolbox
                                            FormatNNGraph()                 — populates the graph with force-directed 
                                                                        layout: core word at center (largest bubble), its N 
                                                                        nearest neighbors sized by cosine similarity, plus 
                                                                        inter-neighbor edges. Two modes:
                                                        • simpleweb    — only core terms and edges between them
                                                        • expandedweb  — adds "neighbors of neighbors" as smaller 
                                                                    peripheral bubbles (controlled by session VecGraphExt)
                                            CustomNNGraphHTMLandJS()        — overrides go-echarts' default full-page 
                                                                        renderer to extract just the <script>/<canvas> HTML+JS 
                                                                        needed for inline embedding

                                        LDA TOPIC SCATTER GRAPHS (2D & 3D):
                                            lda2dscatter()                  — t-SNE-reduced topic assignments plotted 
                                                                        as a 2D scatter; each point is a text segment colored 
                                                                        by its dominant LDA topic; tooltips show locus + text sample
                                            lda3dscatter()                  — same but 3D (X/Y/Z axes); currently 
                                                                        rendered via buffer kludge (pagerendertojscriptblock) 
                                                                        because Scatter3D custom rendering panics in go-echarts

                                        SHARED CHART UTILITIES:
                                            getcharttitleopts()/toolbox/tooltip — consistent HSL-colored styling, 
                                                Hipparchia font injection, zoom/roam, save-as-image
                                            fmthsl()                        — converts hue/sat/lum ints to "hsla(...)" strings
                                            delunateneighbors()             — recursive lunate-sigma normalization of all 
                                                graph node names when ZapLunates is enabled
                                            getvecchrtwdht()                — reads VectorChtWd/ChrtHt from config 
                                                (defaults to vv.DEFAULTCHRTWIDTH/HEIGHT)
```