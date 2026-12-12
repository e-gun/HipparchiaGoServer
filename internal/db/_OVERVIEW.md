`db` is the PostgreSQL query layer. Every file either manages connections (`connectionpool.go`, `getconnection.go`) or executes specific queries against the Hipparchia DB tables: dictionary lookups, morphology analysis, text line retrieval for search results, word counts, citation hierarchies, vector embeddings, and server/build metadata. All functions acquire from a shared `pgxpool` and release after use.

```
internal/db/
├── connectionpool.go        — Database connection pool management
├── getbuildmetadata.go      — Retrieving build metadata from the DB
├── getconnection.go         — Getting individual DB connections
├── getlex.go                — Lexicon/dictionary lookups
├── getlvlvals.go            — Level/value retrieval 
├── getmorph.go              — Morphology table queries
├── getserverinfo.go         — Server info/status queries
├── getwklines.go            — Line retrieval 
├── getwordcounts.go         — Word count queries
└── nnvectors.go             — Nearest-neighbor vector operations
```
