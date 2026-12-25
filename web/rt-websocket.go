//    HipparchiaGoServer
//    Copyright: E Gunderson 2022-26
//    License: GNU GENERAL PUBLIC LICENSE 3
//        (see LICENSE in the top level directory of the distribution)

package web

import (
	"context"

	"github.com/coder/websocket"
	"github.com/e-gun/HipparchiaGoServer/internal/vlt"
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

	ws, err := websocket.Accept(c.Response(), c.Request(), &websocket.AcceptOptions{
		InsecureSkipVerify: true, // allow all origins; HGS does not serve cross-origin JS
	})
	if err != nil {
		Msg.NOTE(FAILCON)
		return nil
	}

	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()

	// coder/websocket handles pings/pongs automatically.
	// Connection lifecycle is managed through context cancellation:
	// when the JS side drops or Read/Write returns an error, we clean up.
	progresspoll := &vlt.WSClient{
		Conn: ws,
		Pool: vlt.WebsocketPool,
		Done: make(chan struct{}),
	}

	vlt.WebsocketPool.Add <- progresspoll

	progresspoll.ReceiveID(ctx)
	progresspoll.WSMessageLoop(ctx)

	cancel()
	ws.Close(websocket.StatusNormalClosure, "")
	close(progresspoll.Done) // stop any lingering goroutine
	vlt.WebsocketPool.Remove <- progresspoll
	return nil
}
