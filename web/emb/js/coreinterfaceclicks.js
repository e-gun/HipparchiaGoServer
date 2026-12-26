//    HipparchiaGoServer
//    Copyright: E Gunderson 2022-26
//    License: GNU GENERAL PUBLIC LICENSE 3
//        (see LICENSE in the top level directory of the distribution)

/**
 * coreinterfaceclicks.js
 * ======================
 * Central hub for UI click handlers and option management.
 *
 * Responsibilities:
 *   - Loading and applying session options from the server on every panel open.
 *   - Opening/closing the left-side options slider (standard, vector, and alt variants).
 *   - Browser navigation clicks ("Browse to passage", "Add to list").
 *   - Showing/hiding advanced search criteria ("fewer/more choices").
 *   - Lexical dictionary searches (forward and reverse lookup).
 *   - Dropdown button management (text-prep, font, CSS theme, NN model, sort order).
 *   - Info panel toggles (author holdings, search list contents, genre list).
 *   - Endpoint UI: expanding/collapsing the destination-selection area.
 *   - Extended/complex search area open/close logic.
 */

/**
 * refreshselections() – Fetches current selections from the server and re-renders them.
 */
function refreshselections() {
    $.getJSON('/selection/fetch', function (selectiondata) { reloadselections(selectiondata); });
}

/**
 * loadoptions() – Fetches all session variables from /get/json/sessionvariables
 * and synchronises every checkbox, radio pair, spinner, dropdown, and icon toggle
 * to match the server state.  Called whenever the options panel is opened.
 *
 * The function handles three categories of option:
 *   1. Simple boolean toggles (on/off → checkbox checked/unchecked).
 *   2. Sidebar-icon toggles (show/hide paired icon elements).
 *   3. XOR radio pairs (one-on / one-off with matching indicator icons).
 * Plus spinners, dropdowns, and decoder lookup maps at the bottom.
 */
function loadoptions() {
    $.getJSON('/get/json/sessionvariables', function (data) {
        // console.log(data);

        /** Simple on/off checkboxes: key → jQuery element mapping. */
        const simpletoggles = {
            'authorssummary': $('#authorssummary'),
            'authorflagging': $('#authorflagging'),
            'christiancorpus': $('#christiancorpus'),
            'collapseattic': $('#collapseattic'),
            'debughtml': $('#debughtml'),
            'debugdb': $('#debugdb'),
            'debuglex': $('#debuglex'),
            'debugparse': $('#debugparse'),
            'greekcorpus': $('#greekcorpus'),
            'incerta': $('#includeincerta'),
            'indexskipsknownwords': $('#indexskipsknownwords'),
            'inscriptioncorpus': $('#inscriptioncorpus'),
            'isldasearch': $('#isldasearch'),
            'isvectorsearch': $('#isvectorsearch'),
            'latincorpus': $('#latincorpus'),
            'nearestneighborsquery': $('#nearestneighborsquery'),
            'papyruscorpus': $('#papyruscorpus'),
            'phrasesummary': $('#phrasesummary'),
            'principleparts': $('#principleparts'),
            'quotesummary': $('#quotesummary'),
            'searchinsidemarkup': $('#searchinsidemarkup'),
            'semanticvectorquery': $('#semanticvectorquery'),
            'sensesummary': $('#sensesummary'),
            'sentencesimilarity': $('#sentencesimilarity'),
            'showwordcounts': $('#showwordcounts'),
            'simpletextoutput': $('#simpletextoutput'),
            'spuria': $('#includespuria'),
            'suppresscolors': $('#suppresscolors'),
            'topicmodel': $('#topicmodel'),
            'varia': $('#includevaria'),
            'vocbycount': $('#vocbycount'),
            'vocscansion': $('#vocscansion'),
            'zaplunates': $('#zaplunates'),
            'zapvees': $('#zapvees'),
        };

        Object.keys(simpletoggles).forEach(function(key) {
            if (data[key] === 'yes') {
                simpletoggles[key].prop('checked', true);
            } else {
                simpletoggles[key].prop('checked', false);
            }
        });

        /** Sidebar icon pairs: each key maps to {true-element, false-element}. */
        const sidebaricontoggles = {
            'greekcorpus': {'t': $('#grkisactive'), 'f': $('#grkisnotactive')},
            'latincorpus': {'t': $('#latisactive'), 'f': $('#latisnotactive')},
            'inscriptioncorpus': {'t': $('#insisactive'), 'f': $('#insnotisactive')},
            'papyruscorpus': {'t': $('#ddpisactive'), 'f': $('#ddpnotisactive')},
            'christiancorpus': {'t': $('#chrisactive'), 'f': $('#chrnotisactive')},
            'spuria': {'t': $('#spuriaistrue'), 'f': $('#spuriaisfalse')},
            'varia': {'t': $('#variaistrue'), 'f': $('#variaisfalse')},
            'incerta': {'t': $('#undatedistrue'), 'f': $('#undatedisfalse')}
        };

        Object.keys(sidebaricontoggles).forEach(function(key) {
            if (data[key] === 'yes') {
                sidebaricontoggles[key]['t'].show();
                sidebaricontoggles[key]['f'].hide();
            } else {
                sidebaricontoggles[key]['t'].hide();
                sidebaricontoggles[key]['f'].show();
            }
        });

        /** XOR radio pairs: mutually exclusive on/off options with indicator icons. */
        const zeroaction = $('#ldagraph_isoff');

        const xoredtoggles = {
            'onehit': {'y': $('#onehit_y'), 'n': $('#onehit_n'), 'f': $('#onehitisfalse'), 't': $('#onehitistrue')},
            'headwordindexing': {'y': $('#headwordindexing_y'), 'n': $('#headwordindexing_n'), 'f': $('#headwordindexinginactive'), 't': $('#headwordindexingactive')},
            'indexbyfrequency': {'y': $('#frequencyindexing_y'), 'n': $('#frequencyindexing_n'), 'f': $('#frequencyindexinginactive'), 't': $('#frequencyindexingactive')},
            'rawinputstyle': {'y': $('#manualinput'), 'n': $('#autofillinput'), 'f': $('#usingautoinput'), 't': $('#usingrawinput')},
            'ldagraph': {'y': $('#ldagraph_y'), 'n': $('#ldagraph_n'), 'f': zeroaction, 't': zeroaction},
            'ldagraph2dimensions': {'y': $('#ldagraph_2d'), 'n': $('#ldagraph_3d'), 'f': zeroaction, 't': zeroaction},
            'extendedgraph': {'y': $('#extendedgraph_y'), 'n': $('#extendedgraph_n'), 'f':zeroaction, 't': zeroaction},
            'darkmode': {'y': $('#darkmode_on'), 'n': $('#darkmode_off'), 'f': zeroaction, 't': zeroaction},
        };

        Object.keys(xoredtoggles).forEach(function(key) {
            if (data[key] === 'yes') {
                xoredtoggles[key]['y'].prop('checked', true);
                xoredtoggles[key]['n'].prop('checked', false);
                xoredtoggles[key]['t'].show();
                xoredtoggles[key]['f'].hide();
            } else {
                xoredtoggles[key]['n'].prop('checked', true);
                xoredtoggles[key]['y'].prop('checked', false);
                xoredtoggles[key]['f'].show();
                xoredtoggles[key]['t'].hide();
            }
        });

        /** Spinner controls: sync spinner widget values from server data. */
        let setspinnervalues = {
            'earliestdate': $('#earliestdate'),
            'latestdate': $('#latestdate'),
            'linesofcontext': $('#linesofcontextspinner'),
            'maxresults': $('#hitlimitspinner'),
            'browsercontext': $('#browserspinner'),
            'neighborcount': $('#neighborcount'),
            'ldatopiccount': $('#ldatopiccount'),
        };

        Object.keys(setspinnervalues).forEach(function(key) {
            setspinnervalues[key].spinner('value', data[key]);
        });

        /** Dropdown buttons: update display text using decoder maps below. */
        dropdownbuttonsetter('vecddbutton', '⇣ '+vtpdecoder[data.vtextprep]);
        dropdownbuttonsetter('fontddbutton', '⇣ '+data.fontsel);
        dropdownbuttonsetter('cssmodebutton', '⇣ '+data.csscolors);
        dropdownbuttonsetter('nnmodelbutton', '⇣ '+nnsdecoder[data.vecmodeler]);
        dropdownbuttonsetter('sortbutton', '⇣ '+sortsdecoder[data.sortorder]);
    });
}

/** Decoder maps for human-readable dropdown labels. */
const vtpdecoder = {'winner': 'Winner takes all', 'montecarlo': 'Weighted chance', 'yoked' : 'Yoked headwords', 'unparsed': 'Unparsed'};
const nnsdecoder = {'w2v': 'Word2Vec', 'lexvec': 'LexVec', 'glove' : 'GloVe'};
const sortsdecoder = {'shortname': 'Name', 'converted_date': 'Date', 'provenance' : 'Work Provenance', 'universalid': 'ID Number'};

// ===================================================================
// UPPER LEFT OPTIONS PANEL CLICKS
// ===================================================================

/**
 * openoptionsslider() – Slides the options panel open (max 30% width, capped at 250px)
 * and shows the alternate top-left button set.
 */
function openoptionsslider() {
    let windowWidth = $(window).width();
    let w = Math.min(windowWidth*.30, 250);
    document.getElementById("setoptionsnavigator").style.width = w+"px";
    // document.getElementById("vectoroptionsetter").style.width = "0";
    document.getElementById("mainbody").style.marginLeft = w+"px";
    $('#alt_upperleftbuttons').show();
    $('#vector_upperleftbuttons').hide();
    $('#upperleftbuttons').hide();
}

/**
 * closeoptionsslider() – Closes the options panel and restores the main body margin.
 */
function closeoptionsslider() {
    document.getElementById("setoptionsnavigator").style.width = "0";
    // document.getElementById("vectoroptionsetter").style.width = "0";
    document.getElementById("mainbody").style.marginLeft = "0";
    $('#alt_upperleftbuttons').hide();
    $('#vector_upperleftbuttons').hide();
    $('#upperleftbuttons').show();
}

/**
 * openvectoroptionsslider() – Opens the vector-specific options panel instead.
 */
function openvectoroptionsslider() {
    let windowWidth = $(window).width();
    let w = Math.min(windowWidth*.30, 250);
    document.getElementById("setoptionsnavigator").style.width = "0";
    // document.getElementById("vectoroptionsetter").style.width = w+"px";
    document.getElementById("mainbody").style.marginLeft = w+"px";
    $('#alt_upperleftbuttons').hide();
    $('#vector_upperleftbuttons').show();
    $('#upperleftbuttons').hide();
}

/** Click handler for the main "open options" button. */
$('#openoptionsbutton').click(function(){
    loadoptions();
    openoptionsslider();
});

/** Click handler for the alternate "open options" button (different layout variant). */
$('#vectoralt_openoptionsbutton').click(function(){
    loadoptions();
    openoptionsslider();
});

/** Click handler for the standard "close options" button. */
$('#closeoptionsbutton').click(function(){
    closeoptionsslider();
});

/** Click handler for the vector-panel "close options" button. */
$('#close_vector_options_button').click(function(){
    closeoptionsslider();
});

/** Click handler for opening the vector-specific options panel from the main toolbar. */
$('#vector_options_button').click(function(){
    loadoptions();
    openvectoroptionsslider();
});

/** Click handler for opening the vector options panel from the alternate toolbar. */
$('#alt_vector_options_button').click(function(){
    loadoptions();
    openvectoroptionsslider();
});

// ===================================================================
// BROWSER CLICKS
// ===================================================================

/**
 * generateautofilllocationstring() – Builds a pipe-delimited location string from
 * the level05 … level00 autofill boxes, in reverse order (deepest first), replacing
 * any leading empty levels with "_0" placeholders.  Result: "0|3|12|7" etc.
 *
 * @returns {string} pipe-delimited location string
 */
function generateautofilllocationstring(){
    let l5 = document.getElementById("level05").value;
    let l4 = document.getElementById("level04").value;
    let l3 = document.getElementById("level03").value;
    let l2 = document.getElementById("level02").value;
    let l1 = document.getElementById("level01").value;
    let l0 = document.getElementById("level00").value;
    let lvls = [ l5, l4, l3, l2, l1, l0];
    let loc = [];
    for (let i = 5; i > -1; i-- ) {
        if (lvls[i] !== '') {
            loc.push(lvls[i]);
        } else {
            if (i === 5) {
                loc.push('_0');
                }
            }
        }
    loc.reverse();
    return loc.join('|');
}

/**
 * browsetopassage() – Constructs the browse URL from the current author, work, and
 * location inputs, then navigates via either browseuponclick (autofill) or
 * rawlocusbrowseuponclick (raw entry).
 */
function browsetopassage() {
    let auth = $('#authorsautocomplete').val().slice(-1 * (AUIDLEN + 1), -1);
    let wrk = $('#worksautocomplete').val().slice(-1 * (WORKNAMELEN + 1), -1);

    if ($('#autofillinput').is(':checked')) {
        // you are using the autofill boxes
        let locstring = generateautofilllocationstring();
        if (wrk.length !== 3) { wrk = '_firstwork'}
        let loc = 'locus/' + auth + '/' + wrk + '/' +locstring.slice(0, locstring.length);
        browseuponclick(loc);
    } else {
        // you are using rawentry
        let rawlocus = $('#rawlocationinput').val();
        let loc = String();
        if (wrk.length !== 3) { wrk = '_firstwork'}
        if (rawlocus === '') {
            loc = auth + '/' + wrk;
        } else {
            loc = auth + '/' + wrk + '/' + rawlocus;
        }
        rawlocusbrowseuponclick(loc);
    }
}

/** "#browseto" button: hide endpoint buttons then navigate. */
$('#browseto').click(function(){
    hidemany(endpointbuttons);
    browsetopassage();
});

/** "#addtolist" button: add current selection to the search list. */
$('#addtolist').click(function(){ addtosearchlist(); });

/** "#fewerchoicesbutton": collapse the advanced filter UI back down. */
$('#fewerchoicesbutton').click(function(){
    $('#morechoicesbutton').show();
    $('#fewerchoicesbutton').hide();
    let ids = ['#fewerchoices', '#genresautocomplete', '#workgenresautocomplete', '#locationsautocomplete',
        '#provenanceautocomplete', '#pickgenre', '#excludegenre', '#genreinfo', '#genrelistcontents', '#edts',
        '#ldts', '#spuriacheckboxes'];
    hidemany(ids);
    });

/** "#morechoicesbutton": expand the advanced filter UI. */
$('#morechoicesbutton').click(function(){
    $('#morechoicesbutton').hide();
    $('#fewerchoicesbutton').show();
    const ids = ['#fewerchoices', '#genresautocomplete', '#workgenresautocomplete', '#locationsautocomplete',
        '#provenanceautocomplete', '#pickgenre', '#excludegenre', '#genreinfo', '#edts', '#ldts', '#spuriacheckboxes'];
    // showmany(ids);
    let toshow = [].concat(categoryautofills, extrasearchcriteria, genreselectbuttons);
    showmany(toshow);
    loadoptions();
    });

/** showextendedsearch() – Shows the advanced search checkboxes (vector, LDA, analogy, etc.). */
function showextendedsearch() {
        let ids = ['#cosinedistancesentencecheckbox', '#cosinedistancelineorwordcheckbox', '#semanticvectorquerycheckbox',
            '#semanticvectornnquerycheckbox', '#tensorflowgraphcheckbox', '#sentencesimilaritycheckbox', '#complexsearching', '#topicmodelcheckbox',
            '#analogiescheckbox'];
        showmany(ids);
        }

/** Toggle the lexical tools panel (#lexica). Three button variants for different layouts. */
$('#moretools').click(function(){ $('#lexica').toggle(); });
$('#alt_moretools').click(function(){ $('#lexica').toggle(); });
$('#vectoralt_moretools').click(function(){ $('#lexica').toggle(); });

// ===================================================================
// LEXICAL SEARCHES
// ===================================================================

/** Wire Enter-key handlers on the forward and reverse lexicon input fields. */
document.getElementById('lexicon').addEventListener('keydown', lookupifenterkeypressed);
document.getElementById('reverselexicon').addEventListener('keydown', lookupifenterkeypressed);

/** If the user presses Enter in a lexicon field, trigger the lookup. */
function lookupifenterkeypressed(e) {
    if (e.code === "Enter") {
        lexsrch();
    }
}

/** "#lexicalsearch" button click handler: delegates to lexsrch(). */
$('#lexicalsearch').click(function(){
    lexsrch();
});

/**
 * lexsrch() – Performs a forward or reverse dictionary lookup.
 *
 * - Forward: sends the term from #lexicon to /lex/lookup/{term}
 * - Reverse: sends the term from #reverselexicon to /lex/reverselookup/{searchid}/{term}
 *   and starts a WebSocket progress indicator (reverse lookups can be slow).
 *
 * On success, opens the left modal with the dictionary entry HTML + JS.
 *
 * Note: trailing spaces are URL-encoded as %20 because browsers strip them
 * from location navigations.
 */
function lexsrch() {
    // note that modifications to this script should be kept in sync with dictionaryentryjs() in jsformatting.py
    let dictterm = $('#lexicon').val();
    let restoreme = dictterm;
    // trailing space will be lost unless you do this: ' gladiator ' --> ' gladiator' and so you can't sperch for only that word...
    if (dictterm.slice(-1) === ' ') { dictterm = dictterm.slice(0, -1) + '%20'; }
    let reverseterm = $('#reverselexicon').val();
    let searchterm = '';
    let url = '';
    let mydictfield = '';

    // if you have toggled any of the boxes off, then $('#parser').val(), etc. will be 'undefined'
    if ( typeof dictterm !== 'undefined' && dictterm.length > 0) {
        searchterm = dictterm;
        url = '/lex/lookup/';
        mydictfield = '#lexicon';
    } else if ( typeof reverseterm !== 'undefined' && reverseterm.length > 0 ) {
        $('#searchsummary').html('');
        let pd = $('#pollingdata');
        pd.html('');
        pd.show();
        let searchid = generateId(8);
        checkactivityviawebsocket(searchid);
        // disgustingly, if you send 'STRING ' to window.location it strips the whitespace and turns it into 'STRING'
        if (reverseterm.slice(-1) === ' ') { reverseterm = reverseterm.slice(0, -1) + '%20'; }
        searchterm = reverseterm;
        url = '/lex/reverselookup/' + searchid + '/';
        mydictfield = '#reverselexicon';
        restoreme = searchterm;
    } else {
        searchterm = 'nihil';
        url = '/lex/lookup/';
    }

    $(mydictfield).val('[Working on it...]');
    $.getJSON(url + searchterm, function (definitionreturned) {
        let jshld = $('#lexicaljsscriptholder');
        document.getElementById('leftmodalheadertext').innerHTML = definitionreturned['entryname'];
        document.getElementById('lexmodalbody').innerHTML = definitionreturned['newhtml'];
        document.getElementById('lexmodal').style.display = "block";
        jshld.html(definitionreturned['newjs']);
        $(mydictfield).val(restoreme);
    });
}

// ===================================================================
// DROPDOWNS
// ===================================================================

/**
 * toggledropdown() – Toggles the "show" class on the dropdown content element.
 *
 * @param {string} eid - ID of the dropdown-content element to toggle.
 */
function toggledropdown(eid) {
    document.getElementById(eid).classList.toggle("show");
}

/** IIFE: Wire up every .dropbtn[data-dropdown-id] button at load time. */
(function() {
    // Wire up all .dropbtn elements that carry a data-dropdown-id attribute.
    var buttons = document.querySelectorAll('.dropbtn[data-dropdown-id]');
    for (var i = 0; i < buttons.length; i++) {
        (function(btn) {
            btn.addEventListener('click', function() {
                toggledropdown(btn.getAttribute('data-dropdown-id'));
            });
        })(buttons[i]);
    }
})();

/** Close any open dropdown when the user clicks outside of it. */
window.onclick = function(event) {
    if (!event.target.matches('.dropbtn')) {
        var dropdowns = document.getElementsByClassName("dropdown-content");
        var i;
        for (i = 0; i < dropdowns.length; i++) {
            var openDropdown = dropdowns[i];
            if (openDropdown.classList.contains('show')) {
                openDropdown.classList.remove('show');
            }
        }
    }
}

/** Set an option on the server and then reload the entire page. */
function dropdownoptionsetterwithreload(o, v) {
    setoptions(String(o), String(v));
    window.location.reload();
}

/** Set an option on the server and update a button's display text (no reload). */
function dropdownoptionsetter(b, t, o, v) {
    document.getElementById(b).textContent=String(t);
    setoptions(String(o), String(v));
}

/** Update only the button's display text (no server call, no reload). */
function dropdownbuttonsetter(b, v) {
    document.getElementById(b).textContent=String(v);
}

// ===================================================================
// INFO PANELS
// ===================================================================

/** "#authinfobutton": toggle the author holdings panel and fetch fresh data. */
$('#authinfobutton').click(function(){
        $('#authorholdings').toggle();
        let authorid = $('#authorsautocomplete').val().slice(-1 * (AUIDLEN + 1), -1);
        $.getJSON('/get/json/authorinfo/' + authorid, function (selectiondata) {
                $('#authorholdings').html(selectiondata['value']);
                 });
    });


/** "#searchinfo": toggle and fetch the search list contents panel. */
$('#searchinfo').click(function(){
        let slc = $('#searchlistcontents');
        if ( slc.is(':visible') === true ) {
            slc.hide();
            slc.html('<p class="center"><span class="small">(this might take a second...)</span></p>');
        } else {
            $.getJSON('/get/json/searchlistcontents', function (selectiondata) {
                document.getElementById('searchlistcontents').innerHTML = selectiondata["value"];
                slc.show();
                });
            }
    });


/** "#genreinfo": toggle and fetch the genre list contents panel. */
$('#genreinfo').click(function(){
        $('#genrelistcontents').toggle();
        $.getJSON('/get/json/genrelistcontents', function (selectiondata) {
                document.getElementById('genrelistcontents').innerHTML = selectiondata;
                });
    });

// ===================================================================
// ENDPOINT UI CLICKS
// ===================================================================

/** Clicking the raw location input should reveal the endpoint toggle arrows. */
$('#rawlocationinput').click(function () {
    toggleendpointarrows();
});

/**
 * "#endpointbutton-isclosed": expand the endpoint (destination) selection area.
 *
 * Copies the author/work values from the start-point fields into the endpoint
 * hidden inputs, then reveals all endpoint level boxes that correspond to
 * currently-visible start-point boxes (autofill mode) or the raw endpoint input
 * (raw-entry mode).
 */
$('#endpointbutton-isclosed').click(function(){
    // go from invisible to visible
    let aep = $('#authorendpoint');
    let aac = $('#authorsautocomplete');
    aep.val(aac.val());
    showmany(['#selectionendpoint']);
    showmany(endpointnotices);
    $('#endpointbutton-isopen').show();
    $('#endpointbutton-isclosed').hide();
     if ($('#autofillinput').is(':checked')) {
        let levellist = ['00', '01', '02', '03', '04', '05'];
        let author = aac.val().slice(-1 * (AUIDLEN + 1), -1);
        let work = $('#worksautocomplete').val().slice(-1 * (WORKNAMELEN + 1), -1);
        let getpath = author + '/' + work;
        $.getJSON('/get/json/workstructure/' + getpath, function (selectiondata) {
            let lvls = selectiondata['totallevels'];
            for (var i = 0; i < lvls; i++) {
                if ($('#level' + levellist[i]).is(':visible')) {
                    $('#level' + levellist[i] + 'endpoint').show();
                }
            }
        });
    } else {
         showmany(['#rawendpointinput']);
    }
    });

/** "#endpointbutton-isopen": collapse the endpoint selection area back down. */
$('#endpointbutton-isopen').click(function(){
    $('#endpointbutton-isclosed').show();
    $('#endpointbutton-isopen').hide();
    hidemany(['#selectionendpoint']);
    });

// ===================================================================
// COMPLEX SEARCH BUTTONS (the clicks are in documentready.js; the code is here)
// ===================================================================

/** Shorthand references for lemmata/vector checkboxes used below. */
let tol = $('#termoneisalemma');
let vct = $('#vectorsearchcheckbox');

/**
 * closeextendedsearcharea() – Collapses the extended/complex search UI and resets
 * vector checkboxes to "off".  Also adjusts the visibility of lemma vs. word search
 * fields based on #termoneisalemma state.
 */
function closeextendedsearcharea() {
    $('#extendsearchbutton-ispresentlyopen').hide();
    $('#extendsearchbutton-ispresentlyclosed').show();
    $('#complexsearching').hide();
    $('#ldasearches').hide();
    vct.hide();
    let wsf = $('#wordsearchform');
    let tcb = $('#termonecheckbox');
    if (tol.is(":checked")) {
        tcb.show();
        lsf.show();
        lsf.attr('placeholder', '(all forms of...)');
        wsf.hide();
    } else {
        tcb.hide();
        lsf.hide();
        wsf.show();
    }

    $('#termtwocheckbox').hide();
    // reset vectors
    // the checkbox names can be found via
    for (let i = 0; i < vectoroptionarray.length; i++) {
        let item = $('#'+ vectoroptionarray[i] +'');
        if (item.prop('checked') ) {
            setoptions(vectoroptionarray[i], 'no');
            item.prop('checked', false);
        }
    }
    $('#vectorizing-ison').hide();
    $('#vectorizing-isoff').show();
    hidemany(extrasearchuielements);
    hidemany(vectorcheckboxspans);
}

/**
 * openextendedsearcharea() – Expands the extended/complex search UI, restoring the
 * saved session values for proximity spinner, search scope (lines vs. words), and
 * near/not-near radio buttons from the server.
 */
function openextendedsearcharea() {
    $('#extendsearchbutton-ispresentlyclosed').hide();
    $('#extendsearchbutton-ispresentlyopen').show();
    $('#ldasearches').show();
    $.getJSON('/get/json/sessionvariables', function (data) {
            $( "#proximityspinner" ).spinner('value', data.proximity);
            if (data.searchscope === 'lines') {
                $('#searchlines').prop('checked', true); $('#searchwords').prop('checked', false);
            } else {
                $('#searchlines').prop('checked', false); $('#searchwords').prop('checked', true);
            }
            if (data.nearornot === 'near') {
                $('#wordisnear').prop('checked', true); $('#wordisnotnear').prop('checked', false);
            } else {
                $('#wordisnear').prop('checked', false); $('#wordisnotnear').prop('checked', true);
            }
            });
    showmany(extrasearchuielements);
    showmany(vectorcheckboxspans);
}
