//    HipparchiaGoServer
//    Copyright: E Gunderson 2022-26
//    License: GNU GENERAL PUBLIC LICENSE 3
//        (see LICENSE in the top level directory of the distribution)

package web

import (
	"bytes"
	"fmt"
	"net/http"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"text/template"

	"github.com/e-gun/HipparchiaGoServer/internal/base/gen"
	"github.com/e-gun/HipparchiaGoServer/internal/base/str"
	"github.com/e-gun/HipparchiaGoServer/internal/db"
	"github.com/e-gun/HipparchiaGoServer/internal/lnch"
	"github.com/e-gun/HipparchiaGoServer/internal/mps"
	"github.com/e-gun/HipparchiaGoServer/internal/search"
	"github.com/e-gun/HipparchiaGoServer/internal/vlt"
	"github.com/e-gun/HipparchiaGoServer/internal/vv"
	"github.com/labstack/echo/v5"
	"golang.org/x/exp/slices"
	"golang.org/x/text/language"
	"golang.org/x/text/message"
)

const (
	authrMtpl = `
		<span class="emph"><span class="emph">{{.Name}}</span></span>&nbsp;
		[id: {{.ID}}]<br>&nbsp;
		{{.Gen}}
		{{.DateCalc}} {{.DateRec}}
		<br>
		Total words: {{.TotalWd}}
		<br><br><span class="italic">work numbers:</span><br>`

	authrWtpl = `
		({{.ID}})&nbsp;
		<span class="title">{{.Title}}</span>
		[{{.Genre}}]&nbsp;
		[{{.WdCount}} wds]
		{{.PubInfo}}<br>`
)

var (
	authrMTmpl = template.Must(template.New("mt").Parse(authrMtpl))
	authrWTmpl = template.Must(template.New("wt").Parse(authrWtpl))
)

// jsstruct - this is for generating a specific ultra-boring brand of JSON that jQuery loves
type jsstruct struct {
	V string `json:"value"`
}

// RtGetJSSession - return the JSON for the session values for parsing by client JS
func RtGetJSSession(c *echo.Context) error {
	// see hipparchiajs/coreinterfaceclicks.js

	user := vlt.ReadUUIDCookie(c)
	s := vlt.AllSessions.GetSess(user)

	type JSO struct {
		// what the JS is looking for; note that vector stuff, etc is being skipped vs the python session dump
		Browsercontext    string `json:"browsercontext"`
		Christiancorpus   string `json:"christiancorpus"`
		CssColors         string `json:"csscolors"`
		Earliestdate      string `json:"earliestdate"`
		FontSelected      string `json:"fontsel"`
		Greekcorpus       string `json:"greekcorpus"`
		Headwordindexing  string `json:"headwordindexing"`
		Incerta           string `json:"incerta"`
		Indexbyfrequency  string `json:"indexbyfrequency"`
		Inscriptioncorpus string `json:"inscriptioncorpus"`
		Latestdate        string `json:"latestdate"`
		LdaGraph          string `json:"ldagraph"`
		LdaTopicCt        string `json:"ldatopiccount"`
		LdaSearch         string `json:"isldasearch"`
		Lda2D             string `json:"ldagraph2dimensions"`
		Latincorpus       string `json:"latincorpus"`
		Linesofcontext    string `json:"linesofcontext"`
		Maxresults        string `json:"maxresults"`
		Nearornot         string `json:"nearornot"`
		Onehit            string `json:"onehit"`
		Papyruscorpus     string `json:"papyruscorpus"`
		Proximity         string `json:"proximity"`
		Rawinputstyle     string `json:"rawinputstyle"`
		Searchscope       string `json:"searchscope"`
		Sortorder         string `json:"sortorder"`
		Spuria            string `json:"spuria"`
		Varia             string `json:"varia"`
		VocByCount        string `json:"vocbycount"`
		VocScansion       string `json:"vocscansion"`
		VecSearch         string `json:"isvectorsearch"`
		VecGraphExt       string `json:"extendedgraph"`
		VecModeler        string `json:"vecmodeler"`
		VecTextPrep       string `json:"vtextprep"`
		VecNeighbCt       string `json:"neighborcount"`
	}

	t2y := func(b bool) string {
		if b {
			return "yes"
		}
		return "no"
	}

	i2s := func(i int) string { return fmt.Sprintf("%d", i) }

	var jso JSO
	jso.Browsercontext = i2s(s.BrowseCtx)
	jso.Christiancorpus = t2y(s.ActiveCorp[vv.CHRABBREV])
	jso.CssColors = s.CssColors
	jso.Earliestdate = s.Earliest
	jso.FontSelected = s.FontSel
	jso.Greekcorpus = t2y(s.ActiveCorp[vv.TLGABBREV])
	jso.Headwordindexing = t2y(s.HeadwordIdx)
	jso.Incerta = t2y(s.IncertaOK)
	jso.Indexbyfrequency = t2y(s.FrqIdx)
	jso.Inscriptioncorpus = t2y(s.ActiveCorp[vv.INSABBREV])
	jso.Latestdate = s.Latest
	jso.Latincorpus = t2y(s.ActiveCorp[vv.LATABBREV])
	jso.Linesofcontext = i2s(s.HitContext)
	jso.Lda2D = t2y(s.LDA2D)
	jso.LdaGraph = t2y(s.LDAgraph)
	jso.LdaTopicCt = i2s(s.LDAtopics)
	jso.LdaSearch = t2y(s.VecLDASearch)
	jso.Maxresults = i2s(s.HitLimit)
	jso.Nearornot = s.NearOrNot
	jso.Papyruscorpus = t2y(s.ActiveCorp[vv.DDPABREV])
	jso.Proximity = i2s(s.Proximity)
	jso.Rawinputstyle = t2y(s.RawInput)
	jso.Searchscope = s.SearchScope
	jso.Sortorder = s.SortHitsBy
	jso.Spuria = t2y(s.SpuriaOK)
	jso.Varia = t2y(s.VariaOK)
	jso.VecGraphExt = t2y(s.VecGraphExt)
	jso.VecModeler = s.VecModeler
	jso.VecNeighbCt = i2s(s.VecNeighbCt)
	jso.VecSearch = t2y(s.VecNNSearch)
	jso.VecTextPrep = s.VecTextPrep
	jso.VocByCount = t2y(s.VocByCount)
	jso.VocScansion = t2y(s.VocScansion)

	return c.JSONPretty(http.StatusOK, jso, vv.JSONINDENT)
}

// RtGetJSWorksOf - /get/json/worksof/lt0972 --> [{"value": "Satyrica (w001)"}, {"value": "Satyrica, fragmenta (w002)"}]
func RtGetJSWorksOf(c *echo.Context) error {
	const (
		TEMPL = "%s (%s)"
	)

	id := c.Param("id")

	var wl []string
	if _, ok := mps.AllAuthors[id]; ok {
		wl = mps.AllAuthors[id].WorkList
		//fmt.Println("RtGetJSWorksOf", id)
		//fmt.Println("WorkList", wl)
	}

	wks := make([]string, len(wl))
	for i := 0; i < len(wl); i++ {
		w := wl[i]
		wks[i] = fmt.Sprintf(TEMPL, mps.AllWorks[w].Title, w[vv.AUIDLEN:vv.AUIDLEN+vv.WKIDLEN+1])
	}

	slices.Sort(wks)
	out := tojsstructslice(wks)

	return c.JSONPretty(http.StatusOK, out, vv.JSONINDENT)
}

// RtGetJSWorksStruct - workstructure/lt0474/058 --> {"totallevels": 4, "level": 3, "label": "book", "low": "1", "high": "3", "range": ["1", "2", "3"]}
func RtGetJSWorksStruct(c *echo.Context) error {
	// that is a top: interiors look like "1|3" for "book one", "subheading_val 3"

	locus := c.Param("locus")
	parsed := strings.Split(locus, "/")

	if len(parsed) < 2 || len(parsed) > 3 {
		return emptyjsreturn(c)
	}
	wkid := parsed[0] + "w" + parsed[1]

	if len(parsed) == 2 {
		parsed = append(parsed, "")
	}

	if w, ok := mps.AllWorks[wkid]; !ok {
		return emptyjsreturn(c)
	} else {
		locc := strings.Split(parsed[2], "|")
		lvls := db.FindValidLevelValues(*w, locc, false)
		return c.JSONPretty(http.StatusOK, lvls, vv.JSONINDENT)
	}
}

// RtGetJSHelpdata - populate <div id="helptabs"> on frontpage.html via $('#helpbutton').click in documentready.js
func RtGetJSHelpdata(c *echo.Context) error {
	const (
		REIN  = `<!-- swap_in_values -->`
		REOUT = `<code>%s</code>`
	)
	cat := []string{"Interface", "Browsing", "Dictionaries", "MakingSearchLists", "BasicSyntax", "RegexSearching",
		"LemmaSearching", "Oddities", "Extending", "IncludedMaterials", "PDFFiles"}

	fm := make(map[string]string)
	fm["Browsing"] = "helpbrowsing.html"
	fm["Dictionaries"] = "helpdictionaries.html"
	fm["MakingSearchLists"] = "helpsearchlists.html"
	fm["BasicSyntax"] = "helpbasicsyntax.html"
	fm["RegexSearching"] = "helpregex.html"
	// fm["SpeedSearching"] = "helpspeed.html"
	fm["LemmaSearching"] = "helplemmata.html"
	// fm["VectorSearching"] = "helpvectors.html"
	fm["Oddities"] = "helpoddities.html"
	fm["Extending"] = "helpextending.html"
	fm["IncludedMaterials"] = "includedmaterials.html"
	// fm["Openness"] = "helpopenness.html"
	fm["Interface"] = "helpinterface.html"
	fm["PDFFiles"] = "helppdf.html"

	type JSOut struct {
		HC []string `json:"helpcategories"`
		HT map[string]string
	}

	hc := make(map[string]string)

	for k, v := range fm {
		b, e := efs.ReadFile("emb/h/" + v)
		Msg.EC(e)
		hc[k] = string(b)
	}

	banned := fmt.Sprintf(REOUT, lnch.Config.BadChars)
	hc["RegexSearching"] = strings.Replace(hc["RegexSearching"], REIN, banned, -1)

	var j JSOut
	j.HC = cat
	j.HT = hc

	return c.JSONPretty(http.StatusOK, j, vv.JSONINDENT)

}

func RtGetJSAuthorinfo(c *echo.Context) error {
	type AUTempl struct {
		Name     string
		ID       string
		Gen      string
		DateRec  string
		DateCalc string
		TotalWd  string
	}

	type WKTempl struct {
		ID      string
		Title   string
		Genre   string
		WdCount string
		PubInfo string
	}

	id := c.Param("id")
	au := mps.AllAuthors[id]
	if au == nil {
		nf := fmt.Sprintf("No author found with an id of '%s'", id)
		return c.JSONPretty(http.StatusOK, jsstruct{nf}, vv.JSONINDENT)
	}

	var at AUTempl
	at.Name = au.Name
	at.ID = au.UID
	at.Gen = au.Genres

	if len(at.Gen) != 0 {
		at.Gen = fmt.Sprintf("classified among: %s;", at.Gen)
	}

	if au.ConvDate != 2500 {
		at.DateCalc = fmt.Sprintf("assigned to approx date: %s ", gen.IntToBCE(au.ConvDate))
	} else {
		at.DateCalc = "(date is unavalable)"
	}

	if au.RecDate == "Unavailable" {
		at.DateRec = ""
	} else {
		at.DateRec = fmt.Sprintf(`(derived from "%s")`, au.RecDate)
	}

	var ww []WKTempl
	var twc int
	p := message.NewPrinter(language.English)

	for _, w := range au.WorkList {
		ws := mps.AllWorks[w]
		var wt WKTempl
		wt.ID = ws.UID[7:]
		wt.Title = ws.Title
		wt.Genre = ws.Genre
		wt.WdCount = p.Sprintf("%d", ws.WdCount)
		wt.PubInfo = ws.Pub
		ww = append(ww, wt)
		twc += ws.WdCount
	}

	at.TotalWd = p.Sprintf("%d", twc)

	sort.Slice(ww, func(i, j int) bool { return ww[i].ID < ww[j].ID })

	var b bytes.Buffer
	err := authrMTmpl.Execute(&b, at)
	Msg.EC(err)
	for _, w := range ww {
		err = authrWTmpl.Execute(&b, w)
		Msg.EC(err)
	}

	out := jsstruct{b.String()}

	return c.JSONPretty(http.StatusOK, out, vv.JSONINDENT)
}

func RtGetJSSampCit(c *echo.Context) error {
	// in: http://localhost:5000/get/json/samplecitation/lt0474/001
	// out: {"firstline": "1.1", "lastline": "99.9"}
	locus := c.Param("locus")
	parsed := strings.Split(locus, "/")

	if len(parsed) < 2 || len(parsed) > 3 {
		return emptyjsreturn(c)
	}
	wkid := parsed[0] + "w" + parsed[1]

	if _, ok := mps.AllWorks[wkid]; !ok {
		return emptyjsreturn(c)
	}

	w := mps.AllWorks[wkid]
	// because "t" is going to be the first line's citation you have to hunt for the real place where the text starts
	wlb := db.SimpleContextGrabber(w.AuID(), w.FirstLine, 2)
	ff := wlb.Lines

	var actualfirst str.DbWorkline
	for i := wlb.Len() - 1; i > 0; i-- {
		loc := strings.Join(ff[i].FindLocus(), ".")
		if loc[0] != 't' && ff[i].TbIndex >= w.FirstLine {
			actualfirst = ff[i]
		}
	}
	l := db.GrabOneLine(w.AuID(), w.LastLine)

	cf := strings.Join(actualfirst.FindLocus(), ".")
	cl := strings.Join(l.FindLocus(), ".")

	type JSO struct {
		F string `json:"firstline"`
		L string `json:"lastline"`
	}

	j := JSO{cf, cl}

	return c.JSONPretty(http.StatusOK, j, vv.JSONINDENT)
}

// RtGetJSSearchlist - report the search list contents to the browser
func RtGetJSSearchlist(c *echo.Context) error {
	const (
		WORKTMPL  = `%s, <span class="italic">%s</span> [%d line%s - %d word%s]`
		SPILLOVER = `<br>(and <span class="emph">%d</span> additional works)`
		SUMMARY   = `<br><span class="emph">%d</span> total line%s and <span class="emph">%d</span> total word%s`
		REG       = `(?P<auth>.......)_FROM_(?P<start>\d+)_TO_(?P<stop>\d+)`
	)

	user := vlt.ReadUUIDCookie(c)
	sess := vlt.AllSessions.GetSess(user)

	m := message.NewPrinter(language.English)
	sl := search.SessionIntoSearchlist(sess)

	totalwords := 0
	totallines := 0

	var wkk []string
	for _, a := range sl.Inc.Authors {
		for _, w := range mps.AllAuthors[a].WorkList {
			ct := WORKTMPL
			pll := "s"
			if mps.AllWorks[w].Length() == 1 {
				pll = ""
			}
			plw := "s"
			if mps.AllWorks[w].WdCount == 1 {
				plw = ""
			}
			cf := m.Sprintf(ct, mps.AllAuthors[a].Cleaname, mps.AllWorks[w].Title,
				mps.AllWorks[w].Length(), pll, mps.AllWorks[w].WdCount, plw)
			wkk = append(wkk, cf)
			totalwords += mps.AllWorks[w].WdCount
			totallines += mps.AllWorks[w].Length()
		}
	}

	for _, w := range sl.Inc.Works {
		thiswk := mps.AllWorks[w]
		ct := WORKTMPL
		pll := "s"
		if thiswk.Length() == 1 {
			pll = ""
		}
		plw := "s"
		if thiswk.WdCount == 1 {
			plw = ""
		}
		cf := m.Sprintf(ct, mps.DbWkMyAu(thiswk).Cleaname, thiswk.Title,
			thiswk.Length(), pll, thiswk.WdCount, plw)
		wkk = append(wkk, cf)
		totalwords += thiswk.WdCount
		totallines += thiswk.Length()
	}

	pattern := regexp.MustCompile(REG)
	for _, p := range sl.Inc.Passages {
		cit, wordcount, linecount := searchlistpassages(pattern, p, user)
		wkk = append(wkk, cit)
		totalwords += wordcount
		totallines += linecount
	}

	for _, p := range sl.Excl.Passages {
		cit, wordcount, linecount := searchlistpassages(pattern, p, user)
		wkk = append(wkk, cit+"[EXCLUDED]")
		totalwords -= wordcount
		totallines -= linecount
	}

	slices.Sort(wkk)

	if len(wkk) > vv.MAXSEARCHINFOLISTLEN {
		diff := len(wkk) - vv.MAXSEARCHINFOLISTLEN
		wkk = wkk[0:vv.MAXSEARCHINFOLISTLEN]
		wkk = append(wkk, m.Sprintf(SPILLOVER, diff))
	}

	pll := "s"
	if totallines == 1 {
		pll = ""
	}
	plw := "s"
	if totalwords == 1 {
		plw = ""
	}
	wkk = append(wkk, m.Sprintf(SUMMARY, totallines, pll, totalwords, plw))

	ht := strings.Join(wkk, "<br>\n")
	var j jsstruct
	j.V = ht

	return c.JSONPretty(http.StatusOK, j, vv.JSONINDENT)
}

// RtGetEmptyGet - to stave off 404s
func RtGetEmptyGet(c *echo.Context) error {
	var j jsstruct
	j.V = "[the request was empty; no data returned]"

	return c.JSONPretty(http.StatusOK, j, vv.JSONINDENT)
}

func searchlistpassages(pattern *regexp.Regexp, p string, user string) (string, int, int) {
	const (
		PSGTEMPL = `%s, <span class="italic">%s</span> %s - %s [%d words]`
	)
	// "gr0032_FROM_11313_TO_11843"
	m := message.NewPrinter(language.English)
	subs := pattern.FindStringSubmatch(p)
	au := subs[pattern.SubexpIndex("auth")]
	st, _ := strconv.Atoi(subs[pattern.SubexpIndex("start")])
	sp, _ := strconv.Atoi(subs[pattern.SubexpIndex("stop")])
	f := db.GrabOneLine(au, st)
	l := db.GrabOneLine(au, sp)
	s := search.BuildHollowSearch()
	s.User = user // if not set: `[HGS-SEA] SSBuildQueries() aborting: the ID '' is not in the sessionvault`

	s.SearchIn.Passages = []string{p}
	search.SSBuildQueries(&s)
	search.ExecuteSearchAndInsertResults(&s)
	wordcount := 0
	ll := s.Results.Yield()
	for ln := range ll {
		wordcount += len(strings.Split(ln.Stripped, " "))
	}

	ct := m.Sprintf(PSGTEMPL, mps.AllAuthors[au].Cleaname, mps.AllWorks[f.WkUID].Title, f.Citation(), l.Citation(), wordcount)
	return ct, wordcount, s.Results.Len()
}
