//    HipparchiaGoServer
//    Copyright: E Gunderson 2022-26
//    License: GNU GENERAL PUBLIC LICENSE 3
//        (see LICENSE in the top level directory of the distribution)

package web

import (
	"net/http"
	"time"

	"github.com/e-gun/HipparchiaGoServer/internal/vlt"
	"github.com/e-gun/HipparchiaGoServer/internal/vv"
	"github.com/gorilla/websocket"
	"github.com/labstack/echo/v5"
)

//
// THE ROUTE
//

// RtWebsocket - progress info for a search (multiple clients client at a time)
func RtWebsocket(c *echo.Context) error {
	const (
		FAILCON = "RtWebsocket(): ws connection failed"
	)

	user := vlt.ReadUUIDCookie(c)
	if !vlt.AllAuthorized.Check(user) {
		return nil
	}

	wsug := websocket.Upgrader{
		ReadBufferSize:  vv.WSCONNREADBUFFER,
		WriteBufferSize: vv.WSCONNWRITEBUFFER,
		CheckOrigin: func(r *http.Request) bool {
			return true // allow all origins; HGS does not serve cross-origin JS
		},
	}

	ws, err := wsug.Upgrade(c.Response(), c.Request(), nil)
	if err != nil {
		Msg.NOTE(FAILCON)
		return nil
	}

	// Set the initial read deadline; the pong handler resets it each time a
	// pong frame is received in response to our periodic pings.  Without this
	// an idle or dropped connection would block ReadMessage forever.
	ws.SetReadDeadline(time.Now().Add(vv.WSREADDEADLINE))
	ws.SetPongHandler(func(appData string) error {
		ws.SetReadDeadline(time.Now().Add(vv.WSREADDEADLINE))
		return nil
	})

	progresspoll := &vlt.WSClient{
		Conn: ws,
		Pool: vlt.WebsocketPool,
		Done: make(chan struct{}),
	}

	vlt.WebsocketPool.Add <- progresspoll
	go vlt.WSPinger(progresspoll)

	progresspoll.ReceiveID()
	progresspoll.WSMessageLoop()

	close(progresspoll.Done) // stop the pinger goroutine
	vlt.WebsocketPool.Remove <- progresspoll
	return nil
}
