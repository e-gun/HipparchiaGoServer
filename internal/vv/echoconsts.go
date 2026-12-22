//    HipparchiaGoServer
//    Copyright: E Gunderson 2022-26
//    License: GNU GENERAL PUBLIC LICENSE 3
//        (see LICENSE in the top level directory of the distribution)

package vv

import "time"

const (
	DEFAULTECHOLOGLEVEL = 0
	DEFAULTGOLOGLEVEL   = 0
	POLLEVERYNTABLES    = 34 // 3455 is the max number of tables in a search...
	TICKERISACTIVE      = false
	TICKERDELAY         = 3 * time.Second
	TICKERLINES         = 25
	TIMEOUTRD           = 15 * time.Second  // only set if Config.Authenticate is true (and so in a "serve the net" situation)
	TIMEOUTWR           = 120 * time.Second // this is *very* generous, but some searches are slow/long
	USEGZIP             = false
	WSPOLLINGPAUSE      = 10000000 * 10 // 10000000 * 10 = every .1s

	POLICINGREDIRRESPSTR  = "https://127.0.0.1/i_was_blacklisted_because_of_too_many_404s"
	POLICINGREDIRRESPCODE = 418 // but if pr.BlacklistAndRedirect is set in echoserver.go this is meaningless

	// WebSocket ping/pong and deadlines: keep dead connections from hanging goroutines
	WSPINGINTERVAL    = 30 * time.Second // how often we send a ping
	WSPONGWAIT        = 5 * time.Second  // max time to wait for a pong (read deadline)
	WSREADDEADLINE    = 60 * time.Second // initial read deadline; also set by the pong handler
	WSWRITEDEADLINE   = 10 * time.Second // max time for a single WriteMessage in the pool listener
	WSCONNREADBUFFER  = 4096             // bytes for the read buffer (text progress messages are small)
	WSCONNWRITEBUFFER = 4096             // bytes for the write buffer
)
