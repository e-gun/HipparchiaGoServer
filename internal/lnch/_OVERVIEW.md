`lnch` (short for launch) is the application bootstrap package. It handles everything that happens before the HTTP server starts: locating/generating the configuration file, parsing CLI flags, loading color/font settings, initializing or restoring the PostgreSQL database (via platform-specific binary discovery), printing version/build info, and extracting embedded PDF documentation on first run. It exports a global `Config *str.CurrentConfiguration` consumed by the rest of the codebase. Depends on `gen`, `mm`, `str`, `clr`, and `vv`.

```
internal/lnch/
├── checkdb.go                  — Database lifecycle management via OS-level psql/pg_dump/
│                                    pg_restore commands:
│                                    PGFSConfig()              — first-run wizard: prompts for
│                                                            passwords, generates options.json,
│                                                            checks DB existence/data, triggers
│                                                            init or restore as needed
│                                    HipparchiaDBexists()      — queries pg_database to check if
│                                                            hipparchiaDB has been created
│                                    HipparchiaDBHasData()     — checks whether the authors table
│                                                            has rows (i.e. data was loaded)
│                                    InitializeHDB()           — creates DB role, database, and
│                                                            pg_trgm extension via psql -c
│                                    LoadhDBfolder()           — locates a .hgsDataDump folder
│                                                            and runs pg_restore into the DB
│                                    ReLoadDBfolder()          — DROPs then re-creates the DB;
│                                                            calls LoadhDBfolder (requires "YES")
│                                    ArchiveDB()               — runs pg_dump -F d to create a
│                                                            directory-format backup folder
│                                    DBSelfDestruct()          — DROP DATABASE, DROP ROLE,
│                                                            removes config files (requires "YES")
│                                    GetPGBinaryPath()         — locates psql/pg_dump/pg_restore
│                                                            binary across macOS (Postgres.app,
│                                                            Homebrew), Linux (/usr/bin, snap),
│                                                            and Windows (Program Files)
├── configatlaunch.go           — Configuration loading at startup:
│                                    LookForConfigFile()       — checks for options.json; if absent
│                                                            delegates to PGFSConfig first-run wizard
│                                    ConfigAtLaunch()          — main entry point: reads JSON config
│                                                            from ~/.config/hipparchiaGoServer/,
│                                                            parses all CLI flags (-vv, -h, -sp,
│                                                            -wc, -ft, -cm, -pg, -ex, -00, etc.),
│                                                            validates font/color scheme choices,
│                                                            caps WorkerCount to NumCPU
│                                    builddefaultconfig()      — returns a CurrentConfiguration with
│                                                            all compile-time defaults from vv package
│                                    setconfigpass()           — ensures PGLogin.Pass is populated,
│                                                            reading hgs-vv.json as fallback
│                                    loadcolors/writedefaultcolors — persists color scheme overrides
│                                    modifycolorscheme/reportcolorschemes — CLI -cd / -cr handlers
│                                    copyinstructions()        — extracts embedded PDF docs (efs) to
│                                                            the current working directory on first run
│                                    help()                    — renders vv.HELPTEXTTEMPLATE with all
│                                                            config values, known fonts, color schemes
├── msgwithcfg.go               — MessageMaker factory functions:
│                                    NewMessageMakerConfigured()  — builds a *mm.MessageMaker wired to
│                                                            the live Config (log level, ticker, etc)
│                                    NewMessageMakerWithDefaults() — builds one with all-default settings
│                                    UpdateMessageMakerWithConfig() — syncs an existing MessageMaker's
│                                                            fields after config has been reloaded
├── version.go                  — Build-time metadata display:
│                                    GitCommit, VersSuppl, BuildDate, PGOInfo — injected at compile
│                                    via -ldflags; populated by main.go at runtime
│                                    PrintVersion()            — colored banner with version, git hash,
│                                                            PGO info, log level settings
│                                    PrintBuildInfo()          — prints build date, Go version, OS/arch,
│                                                            worker count vs available CPUs
└── efs/                        — Embedded filesystem: installation & usage PDFs for
                                    macOS, Windows, Linux, plus customization and vector docs.
                                    Accessed via the `//go:embed efs` directive in configatlaunch.go
```