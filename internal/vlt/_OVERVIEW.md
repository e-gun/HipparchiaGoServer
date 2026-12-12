The first three files implement vlt's core infrastructure: authentication, observability, and session state. `authorization.go` loads user credentials at startup and provides a thread-safe vault that tracks which sessions have been authenticated. `pathinfo.go` powers the optional terminal ticker (`-tk` flag): an infinite ANSI-coded dashboard showing uptime, memory, per-route call counts (via a channel-based hub to avoid locks), and live log tails. `sessionvault.go` manages per-user ServerSession structs in a mutex-guarded map, seeded with comprehensive defaults from `config/vv` constants, and handles UUID cookie read/write for client identification — extracted here to keep import cycles out of str. Depends on `gen`, `str`, `lnch`, `vv`, plus `echo`, `uuid`, and `lastnlines`.

The next three files complete the vlt package. `vaultvars.go` is a one-liner hub that instantiates all four package-level singletons (sessions, auth, WebSocket pool, and search-info hub). `wsmessage.go` manages the full WebSocket lifecycle: each upgraded connection becomes a `WSClient`, receives its search ID from the JavaScript frontend, then enters a polling loop that fetches live progress from the `WSInfo` hub, formats it as HTML via f`ormatpoll()`, and pushes it through the shared `wspool` dispatcher. `wssrchinfo.go` is the bridge: a single eternal goroutine (`WSSearchInfoHub`) listens on 10 typed channels — search routines write field updates (hits, remaining, iteration, summary), and `WebSocket` consumers read snapshots via `RequestInfo`. Buffering at `2×NumCPU()` prevents slow clients from blocking searches. Cleanup is staggered: deletions go through a Finished map with a 10-second grace period to prevent stale writes during edge-case test scenarios. Depends on `lnch`, `vv`, and `gorilla/websocket`; no external imports in `wssrchinfo.go`.

```
internal/vlt/  (first three files)
├── authorization.go               — Authentication infrastructure: user/password loading 
                                        and thread-safe session authorization tracking.
                                        UserPassPairs                         — global map[string]string 
                                                                        loaded once at startup from CONFIGAUTH JSON file 
                                                                        (~/.config/.../hgs-auth.json); each entry is a 
                                                                        username + its corresponding password
                                        BuildUserPassPairs()                  — reads the config/auth JSON, deserializes 
                                                                        into []UserPass structs, populates UserPassPairs; 
                                                                        aborts fatally if Authenticate is enabled but the 
                                                                        file is missing or contains zero entries
                                        authvault / AllAuthorized               — singleton struct wrapping a 
                                                                        map[string]bool (session ID → authorized) behind 
                                                                        a sync.RWMutex for thread safety
                                            .Check()                — returns true if authentication is disabled, 
                                                    or if this session ID has been explicitly registered 
                                                    as authorized; lazily registers unknown IDs as false
                                            .Register()             — marks a session ID as authorized/unauthorized
├── pathinfo.go                    — Terminal ticker dashboard and path-calling statistics:
                                        TerminalTicker()                — runs an infinite loop when launched with -tk; 
                                                                        uses ANSI escape codes to paint a live console 
                                                                        display with three sections (disabled on Windows):
                                                    • Line 1: timestamp + uptime (d/h/m/s) + heap allocation in MB
                                                    • Lines 2–3: per-routine call counts ("BrowseLine: 51 * Search: 7")
                                                                          fetched via a channel request to PathInfoHub
                                                    • Remaining lines: tails of the echo-log and main-log files,
                                                                          streamed by the lastnlines library
                                        LogPaths()                        — called from each route handler; increments 
                                                                        this path's counter in PathInfoHub via piupdate 
                                                                        channel, then optionally runs runtime.GC() and 
                                                                        reports heap before/after to the log
                                        PathInfoHub()                     — background goroutine with an infinite select 
                                                                        loop listening on two channels:
                                                    • piupdate  ← string route names; increments internal counter
                                                    • PIRequest ← response channel; sends back a copy of all counters
                                            This decouples the ticker from the request handlers, avoiding locks
├── sessionvault.go                — Per-user session state management and cookie handling:
                                        MakeDefaultSession()              — factory function that populates a 
                                                                        ServerSession with compile-time and runtime defaults 
                                                                        (hit limit, context lines, proximity, sort order, 
                                                                        date range, vector settings, CSS/colors/fonts); 
                                                                        registers the session ID with AllAuthorized vault
                                        ReadUUIDCookie()/                   — cookie read/write helpers extracted here to 
                                          WriteUUIDCookie()             avoid circular imports (echo → vlt → str): 
                                            • ReadUUIDCookie: reads "ID" cookie; if absent or unknown, 
                                                    creates a new UUID and inserts a default session 
                                                    into AllSessions vault
                                            • WriteUUIDCookie: generates a UUID, sets an 800-day expiry 
                                                    HTTP-only cookie, returns the string ID
                                        sessionvault / AllSessions            — singleton struct wrapping 
                                                                        map[string]ServerSession behind a sync.RWMutex; all 
                                                                        methods lock for writes and reads to prevent data races 
                                                                        across concurrent HTTP requests:
                                            .InsertSess()           — upserts a full ServerSession by ID
                                            .Delete()               — removes a session entirely (logout/reset)
                                            .IsInVault()            — checks if an ID is tracked
                                            .GetSess()              — returns the stored session or creates a 
                                                    fresh default one on-the-fly for unknown IDs
├── vaultvars.go                   — Package-level singleton initialization:
                                        AllSessions                             — global instance of *sessionvault 
                                                (map[string]ServerSession + RWMutex), initialized via 
                                                makesessionvault() from sessionvault.go
                                        AllAuthorized                         — global instance of *authvault 
                                                (map[string]bool + RWMutex), initialized via 
                                                makeauthorizedvault() from authorization.go
                                        WebsocketPool                         — global *wspool, one-at-startup, 
                                                initialized via wsfillnewpool() from wsmessage.go; coordinates 
                                                all connected WebSocket clients through channels
                                        WSInfo                                  — global *WSInfoHubInterface, 
                                                initialized via buildwsinfohubif() from wssrchinfo.go; the single 
                                                struct of typed channels that routes search-progress updates between 
                                                search routines and the WebSocket polling loop

├── wsmessage.go                   — WebSocket client lifecycle and progress reporting:
                                        Msg                                       — global MessageMaker (lnch) shared across 
                                                the vlt package for structured log output
                                        WSClient                                  — struct binding a session ID, *websocket.Conn, 
                                                and a reference back to the wspool; each HTTP→WS upgrade creates one
                                            .ReceiveID()               — blocking read loop that waits up to 1 second 
                                                    for the client to send its search ID as plain text; 
                                                    strips quotes, stores in c.ID, forwards to pool.ReadID, 
                                                    then returns
                                            .WSMessageLoop()           — polls WSSrchInfo (via WSInfo.RequestInfo) until 
                                                    a live search appears (50ms max wait), then enters an 
                                                    infinite loop fetching progress at vv.WSPOLLINGPAUSE 
                                                    intervals; serializes each snapshot through formatpoll() 
                                                    into HTML and sends it via pool.JSO channel; self-removes 
                                                    from the pool when the search disappears
                                        wspool                                      — hub struct with five channels (Add, Remove, ClientMap, 
                                                JSO, ReadID) coordinating multiple simultaneous clients
                                            .WSPoolStartListening()   — infinite select loop on the five channels: 
                                                    registers/unregisters clients, logs incoming IDs, and 
                                                    dispatches JSON output to the matching client by ID; 
                                                    deletes broken connections on WriteMessage errors
                                        wsfillnewpool()                     — factory: wires up all five channels and an 
                                                empty ClientMap; called once at startup via vaultvars.go
                                        formatpoll()                        — assembles a polldata struct into HTML for 
                                                the JavaScript frontend. Three display paths: 
                                                    • In-progress: shows percentage complete + elapsed time, 
                                                    plus iteration-specific messages (Iteration 2 = "Searching 
                                                    for matches", Iteration 3 = "Formatting results")
                                                    • Finished (Remain==0): appends "Finishing up..." for 
                                                    regular searches
                                                    • No work count: elapsed-only (vocab/index runs)
                                                Always appends hit count when hits > 0 and no vector type; 
                                                appends pd.Extra for vector-specific notes

└── wssrchinfo.go                  — Channel-based search-state hub: the bridge between 
                                        running searches and WebSocket consumers. Search routines 
                                        write updates through typed channels; WebSocket polls read them:
                                        WSSrchInfo                                  — rich snapshot of a single in-progress search: 
                                                ID, user, existence flag, hit count, remaining rows, total 
                                                table count, vector progress string, summary text, iteration, 
                                                search type, launch time, real IP, and context.CancelFunc
                                        WSSIKVi / WSSIKVs                     — small Key/Val helpers for setting an int or 
                                                string field respectively on the entry at Allinfo[Key]
                                        WSSIReply                                   — Key + response channel: client sends a Key, 
                                                hub replies with the full WSSrchInfo on the channel
                                        WSSICount                                   — Key + int channel: counts active searches 
                                                originating from a given IP address
                                        WSInfoHubInterface                        — the public-facing struct of 10 typed channels 
                                                (UpdateHits, UpdateRemain, UpdateVProgMsg, UpdateSummMsg, 
                                                UpdateIteration, UpdateTW, RequestInfo, InsertInfo, IPSrchCount, 
                                                Del, Reset). Most are buffered at 2×runtime.NumCPU() to prevent 
                                                slow WebSocket consumers from blocking search routines
                                        buildwsinfohubif()                — factory: creates the interface with all channels; 
                                                called once at startup
                                        WSSearchInfoHub()                   — the single eternal goroutine driving the hub. 
                                                Maintains two maps (Allinfo and Finished) and an infinite 
                                                select over 10 channel cases. Helpers: 
                                                    • reporter()      — replies to RequestInfo with a copy of 
                                                    Allinfo[Key] or an Exists:false sentinel
                                                    • fetchifexists() — gets current entry or creates a minimal stub
                                                    • ipcount()       — iterates Allinfo counting matching IPs
                                                    • cancelall()     — calls CancelFnc on every search belonging 
                                                    to a given user (used on session reset)
                                                    • storeunlessfinished() — guards against stale writes after 
                                                    deletion (a race workaround for self-test NN vector respawn)
                                                Deletion uses a delayed cleanup: Finished map records the time, 
                                                entries older than FINWAIT (10s) are purged each time Del fires
                                        WSFetchSrchInfo()                   — convenience wrapper around RequestInfo channel; 
                                                creates a WSSIReply, sends Key, blocks on response channel; 
                                                used by non-WebSocket callers that need search state
```