//    HipparchiaGoServer
//    Copyright: E Gunderson 2022-26
//    License: GNU GENERAL PUBLIC LICENSE 3
//        (see LICENSE in the top level directory of the distribution)

/**
 * documentready.js
 * ================
 * Top-level initialisation and handlers that depend on the DOM being fully loaded.
 *
 * Responsibilities:
 *   - jQuery ready block: keyboard shortcuts, clear-session buttons, help panel,
 *     extended-search toggle buttons, search execution.
 *   - Search workflow: building query strings, calling the server, rendering results.
 *   - WebSocket progress indicator for long-running searches (checkactivityviawebsocket).
 *   - Authentication state check and login/logout UI.
 *   - Indexing, vocabulary list generation, and text export actions.
 *   - Session save/load via cookie-like server slots (5 numbered slots).
 *   - Spinner initialisation for date ranges, context lines, hit limits, etc.
 *   - Modal box behaviour: dictionary (left) and morphology chart (right) modals.
 */

/**
 * jQuery document-ready callback.
 *
 * Sets up everything that requires the DOM to be present before binding events.
 */
$(document).ready( function () {

    // ------------------------------------------------------------------
    // Global keyboard shortcuts
    // ------------------------------------------------------------------
    $(document).keydown(function(e) {
        // 27 - escape: close any open modal
        // 38 & 40 - up and down arrow
        // 37 & 39 - left/right arrow; browse back/forward (only active after opening a passage)
        switch(e.which) {
            case 27: $('#lexmodal').hide(); $('#morphmodal').hide(); break;
            case 37: $('#browseback').click(); break;
            case 39: $('#browseforward').click(); break;
            }
        });

    // ------------------------------------------------------------------
    // Clear-session buttons (three layout variants)
    // ------------------------------------------------------------------
    $('#clear_button').click( function() { window.location.href = '/reset/session'; });
    $('#alt_clear_button').click( function() { window.location.href = '/reset/session'; });
    $('#vectoralt_clear_button').click( function() { window.location.href = '/reset/session'; });

    // ------------------------------------------------------------------
    // Help panel
    // ------------------------------------------------------------------
    $('#helptabs').tabs();
    $('#helpbutton').click( function() {
        // Lazy-load help content only once (placeholder check prevents repeated fetches)
        if (document.getElementById('Interface').innerHTML === '<!-- placeholder -->') {
            $.getJSON('/get/json/helpdata', function (data) {
                let l = data.helpcategories.length;
                let hc = data.helpcategories;
                for (let i = 0; i < l; i++) {
                    if (data["HT"][hc[i]].length > 0) {
                        document.getElementById(hc[i]).innerHTML = data["HT"][hc[i]];
                        }
                    }
                });
            }
        $('#helptabs').toggle();
        $('#executesearch').toggle();
        $('#extendsearchbutton').toggle();
    });

    // ------------------------------------------------------------------
    // Extended search area: open / close buttons
    // ------------------------------------------------------------------
    $('#extendsearchbutton-ispresentlyopen').click( function() {
        closeextendedsearcharea();
    });

    $('#extendsearchbutton-ispresentlyclosed').click( function() {
        openextendedsearcharea();
        });

// =====================================================================
// SEARCHING
// =====================================================================

    /** Wire Enter-key handlers on all four search input forms. */
    document.getElementById('wordsearchform').addEventListener('keydown', searchifenterkeypressed);
    document.getElementById('proximatesearchform').addEventListener('keydown', searchifenterkeypressed);
    document.getElementById('lemmatasearchform').addEventListener('keydown', searchifenterkeypressed);
    document.getElementById('proximatelemmatasearchform').addEventListener('keydown', searchifenterkeypressed);

    /** If Enter is pressed in any search field, trigger srch(). */
    function searchifenterkeypressed(e) {
        if (e.code === "Enter") {
            srch();
        }
    }

    /** "#executesearch" button click handler. */
    $('#executesearch').click( function() {
        srch();
    });

    /**
     * srch() – The main search execution function.
     *
     * 1. Clears the old summary, results, and vector-graph areas.
     * 2. Collects up to four search terms from the input forms:
     *      skg = word search, prx = proximate search,
     *      lem = lemma search, plm = proximate lemma search.
     * 3. Builds a query string and POSTs to /srch/exec/{searchid}?{qstring}.
     * 4. Starts a WebSocket progress indicator for long-running queries.
     * 5. Renders the returned HTML/JS into the display areas.
     *
     * Trailing spaces are encoded as %20 (browsers strip them otherwise).
     */
    function srch() {
        $('#searchsummary').html('');
        $('#displayresults').html('');
        $('#vectorgraphing').html('');

        // the script additions can pile up: so first kill off any scripts we have already added
        let bcsh = document.getElementById("browserclickscriptholder");
        if (bcsh.hasChildNodes()) { bcsh.removeChild(bcsh.firstChild); }

        const terms = {
            'skg': $('#wordsearchform').val(),
            'prx': $('#proximatesearchform').val(),
            'lem': $('#lemmatasearchform').val(),
            'plm': $('#proximatelemmatasearchform').val()
        };
        // disgustingly, if you send 'STRING ' to window.location it strips the whitespace and turns it into 'STRING'
        if (terms['skg'].slice(-1) === ' ') { terms['skg'] = terms['skg'].slice(0,-1) + '%20'; }
        if (terms['prx'].slice(-1) === ' ') { terms['prx'] = terms['prx'].slice(0,-1) + '%20'; }

        let qstringarray = [];
        for (let t in terms) {
            if (terms[t] !== '') {qstringarray.push(t+'='+terms[t]); }
        }
        let qstring = qstringarray.join('&');

        let searchid = generateId(8);
        let serverroot = '';
        let url = '';

        serverroot = '/srch/exec/';
        url = serverroot + searchid + '?' + qstring;

        checkactivityviawebsocket(searchid);
        $.getJSON(url, function (returnedresults) { loadsearchresultsintodisplayresults(returnedresults); });
    }

    /**
     * loadsearchresultsintodisplayresults() – Renders a JSON search response into the UI.
     *
     * @param {Object} output - JSON from /srch/exec/{id} containing:
     *   title, searchsummary, found (HTML), image (HTML), js (script string)
     */
    function loadsearchresultsintodisplayresults(output) {
        document.title = output['title'];
        $('#searchsummary').html(output['searchsummary']);
        $('#displayresults').html(output['found']);
        $('#vectorgraphing').html(output['image']);
        let browserclickscript = document.createElement('script');
        browserclickscript.innerHTML = output['js'];
        document.getElementById('browserclickscriptholder').appendChild(browserclickscript);
    }

    // ------------------------------------------------------------------
    // Utility: generate a random hex ID for search / background-task tracking.
    // ------------------------------------------------------------------
    // https://stackoverflow.com/questions/1349404/generate-random-string-characters-in-javascript

    /** Convert a decimal byte (0-255) to a 2-character lowercase hex string. */
    function dec2hex (dec) {
      return ('0' + dec.toString(16)).substr(-2);
    }

    /** Generate a random hex string of the given length (default 40 chars / 20 bytes). */
    function generateId (len) {
      let arr = new Uint8Array((len || 40) / 2);
      window.crypto.getRandomValues(arr);
      return Array.from(arr, dec2hex).join('');
    }

    // ------------------------------------------------------------------
    // Search scope and proximity radio buttons
    // ------------------------------------------------------------------
    // setoptions() defined in coreinterfaceclicks.js
    $('#searchlines').click( function(){ setoptions('searchscope', 'lines'); });
    $('#searchwords').click( function(){ setoptions('searchscope', 'words'); });

    $('#wordisnear').click( function(){ setoptions('nearornot', 'near'); });
    $('#wordisnotnear').click( function(){ setoptions('nearornot', 'notnear'); });

    /** Proximity spinner: how many words apart may proximate terms be. */
    setupSpinner('#proximityspinner', 'proximity', { min: 1, max: 10, value: 1, step: 1 });

    // ------------------------------------------------------------------
    // Browser dialog close button
    // ------------------------------------------------------------------
    $('#browserclose').on("click", function(){
    		$('#browserdialog').hide();
    		$('#browseback').off('click');
    		$('#browseforward').off('click');
    		}
		);
	});

// =====================================================================
// Session options: load them once on page ready
// =====================================================================
loadoptions();

// =====================================================================
// COOKIE CHECK
// =====================================================================

/** checkCookie() – Verifies the browser accepts cookies.  Shows a warning if not. */
function checkCookie(){
    let c = navigator.cookieEnabled;
    if (!c){
        document.cookie = "testcookie";
        c = document.cookie.indexOf("testcookie")!=-1;
        document.cookie = "testcookie=1; expires=Thu, 01-Jan-1970 00:00:01 GMT";
    }

    if (c) {
        $('#cookiemessage').hide();
    } else {
        $('#cookiemessage').show();
    }
}

checkCookie();

// =====================================================================
// INITIAL UI STATE: hide elements that should not be visible on first load
// =====================================================================
hidemany(tohideonfirstload);
// togglemany(vectorcheckboxspans);
closeextendedsearcharea();

if ($('#termoneisalemma').is(":checked")) {
    $('#termonecheckbox').show();
    $('#vectorsearchcheckbox').show();
}

if ($('#vectorsearch').is(":checked")) {
    $('#termonecheckbox').show();
}

// =====================================================================
// PROGRESS INDICATOR (WebSocket)
// =====================================================================

/**
 * checkactivityviawebsocket() – Connects to a per-search WebSocket so the client
 * can display progress updates for long-running operations (searches, indexing).
 *
 * The server returns the WebSocket port via /srch/ws/{searchid}.  Once connected,
 * the client sends the search ID as a JSON message and receives periodic progress
 * payloads.  The connection closes when the server sends { close: "close" }.
 *
 * @param {string} searchid - hex ID generated by generateId()
 */
function checkactivityviawebsocket(searchid) {
    $.getJSON('/srch/ws/'+searchid, function(portnumber) {
        let pd = $('#pollingdata');
        pd.html('');
        pd.show();
        let ip = location.hostname;
        let s = new WebSocket('ws://'+ip+':'+portnumber+'/ws');
        s.onclose = function(e){ s = null; }
        s.onerror = function(e){ s.close(); s = null; }
        s.onopen = function(e){ s.send(JSON.stringify(searchid)); }
        s.onmessage = function(e){
            let progress = JSON.parse(e.data);
            // console.log(progress);
            if (progress['ID'] === searchid) {
                $('#pollingdata').html(progress['value']);
                if  (progress['close'] === 'close') { s.close(); s = null; }
            }
        }
    });
}

// =====================================================================
// AUTHENTICATION
// =====================================================================

/** Check auth state on page load and show/hide login or logout button accordingly. */
$.getJSON('/auth/check', function(data){
    var u = data['userid'];
    var a = Boolean(data['authorized']);
    $('#userid').html(u);
    if (a !== true) {
        $('#executelogin').show();
        $('#executelogout').hide();
    } else {
        $('#executelogin').hide();
        $('#executelogout').show();
        }
    });

/** Initialise the login validation dialog (opened lazily on button click). */
$('#validateusers').dialog({ autoOpen: false });

/** "#executelogin": open the user-validation dialog. */
$('#executelogin').click( function() {
    $('#validateusers').dialog( 'open' );
});

/** "#executelogout": call the server to end the session and swap the UI buttons. */
$('#executelogout').click( function() {
    $.getJSON('/auth/logout', function(data){
        $('#userid').html(data);
    });
    $('#executelogout').hide();
    $('#executelogin').show();
});


// =====================================================================
// INDEXING, VOCAB LISTS, TEXT GENERATION
// =====================================================================

/** dec2hex: duplicate of the one inside $(document).ready — used here for indexing actions. */
function dec2hex (dec) {
    return ('0' + dec.toString(16)).substr(-2);
}

/** generateId: duplicate of the one inside $(document).ready — used here for indexing actions. */
function generateId (len) {
    let arr = new Uint8Array((len || 40) / 2);
    window.crypto.getRandomValues(arr);
    return Array.from(arr, dec2hex).join('');
}

/**
 * "#makeanindex": build an index over the current selection.
 *
 * Sends a request to /text/index/{searchid}, starts a WebSocket progress indicator,
 * and renders the returned HTML into the results area.
 */
$('#makeanindex').click( function() {
    $('#searchsummary').html('');
    $('#displayresults').html('');
    $('#vectorgraphing').html('');
    let searchid = generateId(8);
    let url = '/text/index/' + searchid;
    checkactivityviawebsocket(searchid);
    $.getJSON(url, function (indexdata) {
        loadintodisplayresults(indexdata);
    });
});

// =====================================================================
// VOCAB LISTS
// =====================================================================

/**
 * "#makevocablist": generate a vocabulary list for the current selection.
 *
 * Sends to /text/vocab/{searchid} with WebSocket progress tracking.
 */
$('#makevocablist').click( function() {
    $('#searchsummary').html('');
    $('#displayresults').html('');
    $('#vectorgraphing').html('');
    let searchid = generateId(8);
    let url = '/text/vocab/' + searchid;
    checkactivityviawebsocket(searchid);
    $.getJSON(url, function (returnedtext) {
        loadintodisplayresults(returnedtext);
    });

});


// =====================================================================
// TEXTMAKER (export selected text as plain/TEI/XML …)
// =====================================================================

/**
 * "#textofthis": generate and display the full text of the current selection.
 */
$('#textofthis').click( function() {
    $('#searchsummary').html('');
    $('#displayresults').html('');
    $('#vectorgraphing').html('');
    let url = '/text/make/_';
    $.getJSON(url, function (returnedtext) {
        loadintodisplayresults(returnedtext);
    });
});

/**
 * loadintodisplayresults() – Renders index / vocab / text-generation results.
 *
 * @param {Object} indexdata - JSON containing searchsummary, thehtml, newjs, title
 */
function loadintodisplayresults(indexdata) {
    $('#searchsummary').html(indexdata['searchsummary']);
    $('#displayresults').html(indexdata['thehtml']);
    let bcsh = document.getElementById("indexclickscriptholder");
    if (bcsh.hasChildNodes()) { bcsh.removeChild(bcsh.firstChild); }
    $('#indexclickscriptholder').html(indexdata['newjs']);
    document.title = indexdata['title'];
}

// =====================================================================
// COOKIES (session save / load slots)
// =====================================================================

/** Toggle the save-slots panel. */
$('#togglesaveslots').click( function(){ $('#saveslots').toggle()});

/** Toggle the load-slots panel. */
$('#toggleloadslots').click( function(){ $('#loadslots').toggle()});

/**
 * javascriptsessionintocookie() – Save the current session state into a numbered
 * server-side slot (behaves like a named cookie / bookmark).
 *
 * @param {string} cookienumberstr - "01" through "05"
 */
function javascriptsessionintocookie(cookienumberstr){
    $.getJSON('/sc/set/'+cookienumberstr, function () {});
}

/** Save-slot click handlers (5 slots). Each saves then closes the panels. */
$('#save01').click( function(){ javascriptsessionintocookie('01'); $('#setoptions').hide(); $('#saveslots').hide(); });
$('#save02').click( function(){ javascriptsessionintocookie('02'); $('#setoptions').hide(); $('#saveslots').hide(); });
$('#save03').click( function(){ javascriptsessionintocookie('03'); $('#setoptions').hide(); $('#saveslots').hide(); });
$('#save04').click( function(){ javascriptsessionintocookie('04'); $('#setoptions').hide(); $('#saveslots').hide(); });
$('#save05').click( function(){ javascriptsessionintocookie('05'); $('#setoptions').hide(); $('#saveslots').hide(); });

// timing issues: you will get the cookie properly, but the selections will not show up right unless you use the misleadingly named .always()
//  'the .always() method replaces the deprecated .complete() method.'

/** Load-slot click handlers (5 slots). Each restores a saved session then reloads. */
$('#load01').click( function(){ $.getJSON('/sc/get/01').always( function() { $.getJSON('/selection/fetch', function(selectiondata) { reloadselections(selectiondata); }); location.reload(); }); });
$('#load02').click( function(){ $.getJSON('/sc/get/02').always( function() { $.getJSON('/selection/fetch', function(selectiondata) { reloadselections(selectiondata); }); location.reload(); }); });
$('#load03').click( function(){ $.getJSON('/sc/get/03').always( function() { $.getJSON('/selection/fetch', function(selectiondata) { reloadselections(selectiondata); }); location.reload(); }); });
$('#load04').click( function(){ $.getJSON('/sc/get/04').always( function() { $.getJSON('/selection/fetch', function(selectiondata) { reloadselections(selectiondata); }); location.reload(); }); });
$('#load05').click( function(){ $.getJSON('/sc/get/05').always( function() { $.getJSON('/selection/fetch', function(selectiondata) { reloadselections(selectiondata); }); location.reload(); }); });


// =====================================================================
// NON-VECTOR SPINNERS
// =====================================================================

// any number of spinner elements.  `refresh` (boolean) controls whether
// refreshselections() is chained after setoptions resolves.

/**
 * setupSpinner() – Initialise a jQuery UI spinner and wire its change event to
 * setoptions().  Optionally chains refreshselections() afterward.
 *
 * @param {string}   sel       - CSS selector for the input element.
 * @param {string}   sessionvar - server-side variable name to update.
 * @param {Object}   opts      - jQuery spinner options (min, max, value, step).
 * @param {boolean?} refresh   - if true, call refreshselections() after setoptions resolves.
 */
function setupSpinner(sel, sessionvar, opts, refresh) {
    var $el = $(sel);

    var handler = function(event, ui) {
        var result = $el.spinner('value');
        var p = setoptions(sessionvar, String(result));
        if (refresh) { p.then(function(){ refreshselections(); }); }
    };

    opts.stop = handler;
    opts.spin = handler;
    $el.spinner(opts);
}

/** Initialise all non-vector spinners with their server variable bindings. */
setupSpinner('#earliestdate',        'earliestdate',   { min: -850, max: 1500, value: -850, step: 50 }, true);
setupSpinner('#latestdate',          'latestdate',     { min: -850, max: 1500, value: 1500, step: 50 }, true);
setupSpinner('#linesofcontextspinner', 'linesofcontext', { min: 0, max: 20, value: 2, step: 2 });
setupSpinner('#browserspinner',       'browsercontext', { min: 5, max: 50, value: 1 });
setupSpinner('#hitlimitspinner',      'maxresults',     { min: 1, value: 1000, step: 50 });
setupSpinner('#neighborcount',        'neighborcount',  { min: 4, value: 20, step: 1 });
setupSpinner('#ldatopiccount',        'ldatopiccount',  { min: 4, value: 20, step: 1 });


// 'width' property not working when you define the spinners
for (let i = 0; i < nonvectorspinners.length; i++) {
    const mywidth = 90;
    $(nonvectorspinners[i]).width(mywidth);
}

// =====================================================================
// LEFT AND RIGHT MODAL BOXES: DICTIONARIES AND MORPHOLOGY CHARTS
// =====================================================================

/** Left modal (dictionary / lexical lookup). */
let lexmodal = document.getElementById("lexmodal");
let leftmodalclose = document.getElementById("leftmodalclose");

/** Close the left modal and clear its body content. */
leftmodalclose.onclick = function() {
    document.getElementById('lexmodalbody').innerHTML = ""
    lexmodal.style.display = "none";
}

/** Right modal (morphology / grammatical-parse chart). */
let morphmodal = document.getElementById("morphmodal");
let rightmodalclose = document.getElementById("rightmodalclose");

/** Close the right modal and clear its body content. */
rightmodalclose.onclick = function() {
    document.getElementById('morphmodalbody').innerHTML = ""
    morphmodal.style.display = "none";
}

/** Double-click the left modal header to toggle a "hide" class on its content area. */
let leftmodalheader = document.getElementById("lexmodalheader");
leftmodalheader.ondblclick = function() {
    let lmb = document.getElementById("lexmodalcontent");
    if (lmb.classList.contains("hide")) {
        lmb.classList.remove("hide");
    } else {
        lmb.classList.add("hide");
    }
}

/** Double-click the right modal header to toggle a "hide" class on its content area. */
let righttmodalheader = document.getElementById("morphmodalheader");
righttmodalheader.ondblclick = function() {
    let rmb = document.getElementById("morphmodalcontent");
    if (rmb.classList.contains("hide")) {
        rmb.classList.remove("hide");
    } else {
        rmb.classList.add("hide");
    }
}

// =====================================================================
// SPINNER WIDTH NORMALISATION
// =====================================================================

// make spinners all the same width as the pulldowns
// pulldown is 120; spinner has arrow icons on side that add width
// so we set them to 116 to visually match

for (let i = 0; i < nonvectorspinners.length; i++) {
    $(nonvectorspinners[i]).width(116);
}
