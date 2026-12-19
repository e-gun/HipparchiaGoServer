//    HipparchiaGoServer
//    Copyright: E Gunderson 2022-26
//    License: GNU GENERAL PUBLIC LICENSE 3
//        (see LICENSE in the top level directory of the distribution)

package lnch

import (
	"runtime"
	"time"

	"github.com/e-gun/HipparchiaGoServer/internal/base/mm"
	"github.com/e-gun/HipparchiaGoServer/internal/vv"
)

func NewMessageMakerConfigured() *mm.MessageMaker {
	w := false
	if runtime.GOOS == "windows" {
		w = true
	}
	return &mm.MessageMaker{
		Lnc:    time.Now(),
		BW:     Config.BlackAndWhite,
		Clr:    "",
		GC:     Config.ManualGC,
		LLvl:   Config.LogLevel,
		LNm:    vv.PROJNAME,
		SNm:    vv.SHORTNAME,
		Tick:   Config.TickerActive,
		Ver:    vv.VERSION,
		Win:    w,
		ToFile: Config.LogToFile,
	}
}

func NewMessageMakerWithDefaults() *mm.MessageMaker {
	w := false
	if runtime.GOOS == "windows" {
		w = true
	}
	return &mm.MessageMaker{
		Lnc:    time.Now(),
		BW:     false,
		Clr:    "",
		GC:     false,
		LLvl:   0,
		LNm:    vv.PROJNAME,
		SNm:    vv.SHORTNAME,
		Tick:   false,
		Ver:    vv.VERSION,
		Win:    w,
		ToFile: false,
	}
}

func UpdateMessageMakerWithConfig(m *mm.MessageMaker) {
	m.BW = Config.BlackAndWhite
	m.GC = Config.ManualGC
	m.LLvl = Config.LogLevel
	m.Tick = Config.TickerActive
	m.ToFile = Config.LogToFile
	m.RegenerateReplacers()
}
