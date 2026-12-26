//    HipparchiaGoServer
//    Copyright: E Gunderson 2022-26
//    License: GNU GENERAL PUBLIC LICENSE 3
//        (see LICENSE in the top level directory of the distribution)

/**
 * autocomplete.js
 * ===============
 * Drives all autocomplete-driven selection workflows on the front page:
 *   - Picking an author, then narrowing down to a specific work.
 *   - Building a hierarchical "locus" reference (book | chapter | section | …)
 *     across up to 6 levels using cascading autocomplete boxes.
 *   - Adding or excluding selections from the active search list via the server.
 *   - Filtering by genre, location/provenance, and lemma-based searches.
 *
 * The constants at the top define the fixed widths of ID segments embedded in
 * display strings (e.g. "M. Tullius Cicero [lt0474]").  These must stay in sync
 * with vv.corporaconst.go on the server side.
 */

//
// KEY CONSTANTS
//

// this is how you can allow shifts from a universalid of `gr0001w001` to `tlg0001w001`
// NB: coreinterfaceclicks.js also uses these values

// the values here *must* match the corresponding values in `vv.corporaconst.go` and a change in one file
// requires and edit to the other

/** Length of the work-ID segment inside a universal ID, e.g. "001" in "gr0007w001". */
const WORKNAMELEN = 3;

/** Length of the corpus-prefix portion (e.g. "lt", "gr"), always 3 including separator. */
const CORPPREFIXLEN = 3;

/** Length of the author-number portion, e.g. "0474" in "lt0474". */
const AUTHNAMELEN = 4;

/** Combined length: corpus-prefix + author-number (used when slicing display strings). */
const AUIDLEN = CORPPREFIXLEN + AUTHNAMELEN;

/** Maximum hierarchical depth for a locus reference (book | chapter | …). */
const NUMBEROFLEVELS = 6;

//
// AUTHORS
//

/**
 * reloadselections() – Re-renders the selections/exclusions panels from server data.
 *
 * @param {Object} selectiondata - JSON from /selection/fetch containing:
 *   - timeexclusions, selections, exclusions (HTML fragments)
 *   - numberofselections (int)
 *   - newjs (inline script fragment to inject)
 */
function reloadselections(selectiondata){
    hidemany(endpointbuttons);
    let holder = $('#selectionscriptholder');
    // the data comes back from the server as a dict with three keys: timeexclusions, selections, exclusions
    if (selectiondata.numberofselections > 0) {
            $('#selectionstable').show();
        } else {
            $('#selectionstable').hide();
        }
    $('#timerestrictions').html(selectiondata.timeexclusions);
    $('#selectioninfocell').html(selectiondata.selections);
    $('#exclusioninfocell').html(selectiondata.exclusions);
    holder.children().remove();
    holder.html(selectiondata['newjs']);
    }

/**
 * reloadAuthorlist() – Resets the UI to a clean state and fetches the current
 * selections from the server.  Hides all work/endpoint controls until an author
 * is picked again.
 */
function reloadAuthorlist(){
    let ids = ['#lexica', '#authorholdings', '#selectionendpoint'];
    hidemany(ids);
    hidemany(actionbuttons);
    hidemany(nonessentialautofills);
    hidemany(loadandsaveslots);
    hidemany(levelsids);
    hidemany(endpointnoticesandbuttons);
    $.getJSON('/selection/fetch', function (selectiondata) {
        reloadselections(selectiondata);
    });
}

/**
 * resetworksautocomplete() – Clears all work and endpoint fields and restores the
 * "post-author-pick" UI state so the user can choose a new work.
 */
function resetworksautocomplete(){
    showmany(postauthorpickui);
    hidemany(inputids);
    hidemany(endpointids);
    hidemany(endpointnotices);
    clearmany(inputids);
    clearmany(endpointids);
}


/**
 * Author autocomplete widget.
 *
 * When the user selects an author (e.g. "M. Tullius Cicero [lt0474]"), the handler
 * extracts the author ID from brackets, loads that author's works via loadWorklist(),
 * and stores the raw value in #authorendpoint for endpoint-copying later.
 *
 * Handles both mouse-click and keyboard selection (jQuery UI quirk: click events
 * need an extra unwrap of originalEvent to find the real event type).
 */
$('#authorsautocomplete').autocomplete({
    change: reloadAuthorlist(),
    source: "/hints/author/_",
    select: function (event, ui) {
        let thisselector = $('#authorsautocomplete');
        let selector = $('#worksautocomplete');
        selector.val('');
        resetworksautocomplete();
        // stupid timing issue if you select with mouse instead of keyboard: nothing happens
        // see: http://stackoverflow.com/questions/9809013/jqueryui-autocomplete-select-does-not-work-on-mouse-click-but-works-on-key-eve
        let origEvent = event;
        let auid = '';
        while (origEvent.originalEvent !== undefined){ origEvent = origEvent.originalEvent; }

        // console.log(thisselector.val());
        // `M. Tullius Cicero [lt0474]`
        // and you are targeting `lt0474` in that string

        if (origEvent.type === 'click'){
            document.getElementById('authorsautocomplete').value = ui.item.value;
            auid = thisselector.val().slice(-1 * (AUIDLEN + 1), -1);
        } else {
            auid = thisselector.val().slice(-1 * (AUIDLEN + 1), -1);
        }
        loadWorklist(auid);
        selector.prop('placeholder', '(Pick a work)');
        $('#authorendpoint').val(thisselector.val());
        clearmany(allautofills);
        }
    });


/**
 * "#addauthortosearchlist" click handler.
 *
 * Adds the currently selected author (optionally narrowed to a work and/or locus
 * range) to the server-side inclusion list.  Supports two input modes:
 *   - Autofill mode (#autofillinput checked): uses level-based autocomplete boxes.
 *   - Raw-entry mode: uses free-text #rawlocationinput and #rawendpointinput.
 */
$('#addauthortosearchlist').click( function() {
        let name = $('#authorsautocomplete').val();
        let authorid = name.slice(-1 * (AUIDLEN + 1), -1);
        let locus = locusdataloader();
        let endpoint = endpointdataloader();

        // console.log($('#worksautocomplete').val());
        // `Academica (w045)`
        // and you are targeting `045` in that string

        let wrk = $('#worksautocomplete').val().slice(-1 * (WORKNAMELEN + 1), -1); // want the `001` in `gr0007w001`
        let rawlocus = $('#rawlocationinput').val();
        let rawendpoint = $('#rawendpointinput').val();
        if ($('#endpointnotice').is(':hidden')) {
            rawendpoint = '';
            endpoint = '';
        }
        resetworksautocomplete();
        if (authorid !== '') {
            if (wrk === '') {
                // note the '_' is safe from depunct() but '.' is not and that you have to have at least one character
                $.getJSON('/selection/make/_?auth=' + authorid, function (selectiondata) {
                    reloadselections(selectiondata);
                    loadWorklist(authorid);
                    $('#worksautocomplete').prop('placeholder', '(Pick a work)');
                });
            } else if ($('#autofillinput').is(':checked')) {
                // you are using the autofill boxes
                if (locus === '') {
                   $.getJSON('/selection/make/_?auth=' + authorid + '&work=' + wrk, function (selectiondata) {
                       reloadselections(selectiondata);
                   });
                } else if (locus === endpoint){
                   $.getJSON('/selection/make/_?auth=' + authorid + '&work=' + wrk + '&locus=' + locus, function (selectiondata) {
                       reloadselections(selectiondata);
                   });
                } else {
                   $.getJSON('/selection/make/_?auth=' + authorid + '&work=' + wrk + '&locus=' + locus + '&endpoint=' + endpoint, function (selectiondata) {
                       reloadselections(selectiondata);
                   });
                }
            } else {
                // you are using the raw entry subsystem
                if (rawlocus === '') {
                   $.getJSON('/selection/make/_?auth=' + authorid + '&work=' + wrk, function (selectiondata) {
                       reloadselections(selectiondata);
                       });
                } else if (rawendpoint === '') {
                   $.getJSON('/selection/make/_?auth=' + authorid + '&work=' + wrk + '&locus=' + rawlocus + '&raw=t', function (selectiondata) {
                       reloadselections(selectiondata);
                   });
                } else {
                   $.getJSON('/selection/make/_?auth=' + authorid + '&work=' + wrk + '&locus=' + rawlocus + '&endpoint=' + rawendpoint + '&raw=t', function (selectiondata) {
                       reloadselections(selectiondata);
                   });
                }
            }
            hidemany(endpointnotification);
        }
        $('#searchlistcontents').hide();
});


/**
 * "#excludeauthorfromsearchlist" click handler.
 *
 * Mirror of addauthortosearchlist but appends &exclude=t to every request so the
 * server creates an exclusion rule instead of an inclusion rule.
 */
$('#excludeauthorfromsearchlist').click( function() {
        let name = $('#authorsautocomplete').val();
        let authorid = name.slice(-1 * (AUIDLEN + 1), -1);
        let locus = locusdataloader();
        let endpoint = endpointdataloader();
        let wrk = $('#worksautocomplete').val().slice(-1 * (WORKNAMELEN + 1), -1);
        let rawlocus = $('#rawlocationinput').val();
        let rawendpoint = $('#rawendpointinput').val();
        resetworksautocomplete();
        if (authorid !== '') {
            if (wrk === '') {
                $.getJSON('/selection/make/_?auth=' + authorid + '&exclude=t', function (selectiondata) {
                    reloadselections(selectiondata);
                    loadWorklist(authorid);
                    $('#worksautocomplete').prop('placeholder', '(Pick a work)');
                });
            } else if ($('#autofillinput').is(':checked')) {
                // you are using the autofill boxes
                if (locus === '') {
                    $.getJSON('/selection/make/_?auth=' + authorid + '&work=' + wrk + '&exclude=t', function (selectiondata) {
                        reloadselections(selectiondata);
                    });
                } else if (locus === endpoint) {
                    $.getJSON('/selection/make/_?auth=' + authorid + '&work=' + wrk + '&locus=' + locus + '&exclude=t', function (selectiondata) {
                        reloadselections(selectiondata);
                    });
                } else {
                    $.getJSON('/selection/make/_?auth=' + authorid + '&work=' + wrk + '&locus=' + locus + '&endpoint=' + endpoint + '&exclude=t', function (selectiondata) {
                        reloadselections(selectiondata);
                    });
                }
            } else {
                // you are using the raw entry subsystem
                if (rawlocus === '') {
                    $.getJSON('/selection/make/_?auth=' + authorid + '&work=' + wrk + '&exclude=t', function (selectiondata) {
                        reloadselections(selectiondata);
                    });
                } else if (rawendpoint === '') {
                    $.getJSON('/selection/make/_?auth=' + authorid + '&work=' + wrk + '&locus=' + rawlocus + '&raw=t' + '&exclude=t', function (selectiondata) {
                        reloadselections(selectiondata);
                    });
                } else {
                    $.getJSON('/selection/make/_?auth=' + authorid + '&work=' + wrk + '&locus=' + rawlocus + '&endpoint=' + rawendpoint + '&raw=t' + '&exclude=t', function (selectiondata) {
                        reloadselections(selectiondata);
                    });
                }
                $('#fromnotice').hide();
                $('#endpointnotice').hide();
                $('#endpointbutton-isclosed').hide();
                $('#endpointbutton-isopen').hide();
            }
        }
        $('#searchlistcontents').hide();
});


//
// WORKS
//

/**
 * loadWorklist() – Fetches the list of works for a given author number and populates
 * the #worksautocomplete widget.  Also hides endpoint UI until a work is chosen.
 *
 * @param {string} authornumber - e.g. "lt0474"
 */
function loadWorklist(authornumber){
    $('#fromnotice').hide();
    $('#endpointnotice').hide();
    $('#endpointbutton-isclosed').hide();
    $('#endpointbutton-isopen').hide();
    $.getJSON('/get/json/worksof/'+authornumber, function (selectiondata) {
        let dLen = selectiondata.length;
        let worksfound = [];
        let wac = $('#worksautocomplete');
        for (let i = 0; i < dLen; i++) { worksfound.push(selectiondata[i]); }
        wac.autocomplete( "enable" );
        wac.autocomplete({ source: worksfound });
    });
}


/**
 * Work autocomplete widget.
 *
 * On focus: prepares the next-level UI (either level autocompletes for autofill mode,
 * or a sample citation placeholder for raw-entry mode).
 *
 * On select: records the chosen work in #workendpoint and shows the endpoint toggle arrows.
 */
$('#worksautocomplete').autocomplete({
    focus: function (event, ui) {
        resetworksautocomplete();
        let auth = $("#authorsautocomplete").val().slice(-1 * (AUIDLEN + 1), -1);
        let wrk = ui.item.value.slice(-1 * (WORKNAMELEN + 1), -1);
        if ($('#autofillinput').is(':checked')) {
            loadLevellist(auth, wrk, 'firstline');
        } else {
            $('#rawlocationinput').show();
            loadsamplecitation(auth, wrk);
        }
        },
     select: function (event, ui) {
        let thisselector = $('#worksautocomplete');
        $('#workendpoint').val(thisselector.val());
        toggleendpointarrows();
     }
});

/**
 * toggleendpointarrows() – Shows the "closed" endpoint arrow button when both
 * endpoint-state buttons are currently hidden (i.e. nothing is showing yet).
 */
function toggleendpointarrows() {
    let isclosed = $('#endpointbutton-isclosed');
    let isopen = $('#endpointbutton-isopen');
    if ( isclosed.is(':hidden') && isopen.is(':hidden')) {
        isclosed.show();
    }
}


//
// LEVELS
//

// async issue: if you type "1" then click "12" from the pulldown, locusdataloader() can read "1" before "12" arrives
// and so you will get the values appropriate to "1" in the next box not the values that go with "12"

/**
 * waitAndReturnLocusValue() – Returns a Promise that resolves to the concatenated
 * locus string after a short 3 ms delay, allowing autocomplete source arrays to
 * settle before the value is read.
 */
function waitAndReturnLocusValue() {
    return new Promise(resolve => {
        setTimeout(() => {
            let loc = locusdataloader();
            resolve(loc);  // This returns the value after 3ms
        }, 3);
    });
}

/**
 * waitAndReturnEndPointLocusValue() – Same as above but reads from the endpoint
 * (destination) level boxes instead of the start-point boxes.
 */
function waitAndReturnEndPointLocusValue() {
    return new Promise(resolve => {
        setTimeout(() => {
            let loc = endpointdataloader();
            resolve(loc);  // This returns the value after 3ms
        }, 3);
    });
}

/**
 * locusdataloader() – Concatenates the values of level05 … level00 into a pipe-
 * delimited string, e.g. "2|5|189|7".  Trailing empty levels are dropped.
 *
 * @returns {string} pipe-delimited locus reference
 */
function locusdataloader() {
    let l5 = document.getElementById("level05").value;
    let l4 = document.getElementById("level04").value;
    let l3 = document.getElementById("level03").value;
    let l2 = document.getElementById("level02").value;
    let l1 = document.getElementById("level01").value;
    let l0 = document.getElementById("level00").value;
    let lvls = [ l5, l4, l3, l2, l1, l0];
    let locusdata = '';
    for (let i = 0; i < NUMBEROFLEVELS; i++ ) {
        if (lvls[i] !== '') { locusdata += lvls[i]+'|' } }
    locusdata = locusdata.slice(0, (locusdata.length)-1);
    return locusdata;
}

/**
 * endpointdataloader() – Same as locusdataloader but reads from the "endpoint"
 * suffix boxes (level05endpoint … level00endpoint).
 *
 * @returns {string} pipe-delimited endpoint reference
 */
function endpointdataloader() {
    let l5 = $('#level05endpoint').val();
    let l4 = $('#level04endpoint').val();
    let l3 = $('#level03endpoint').val();
    let l2 = $('#level02endpoint').val();
    let l1 = $('#level01endpoint').val();
    let l0 = $('#level00endpoint').val();
    let lvls = [ l5, l4, l3, l2, l1, l0];
    let locusdata = '';
    for (let i = 0; i < NUMBEROFLEVELS; i++ ) {
        if (lvls[i] !== '') { locusdata += lvls[i]+'|' } }
    locusdata = locusdata.slice(0, (locusdata.length)-1);

    return locusdata;
}

/**
 * loadsamplecitation() – Fetches a sample citation range for the given author/work
 * and sets it as placeholder text on both raw-location inputs.  Example:
 * "Cic., In Verr" → "(2.5.189.7 to 2.5.189.7)".
 *
 * @param {string} author - author ID e.g. "lt0474"
 * @param {string} work   - work number e.g. "043"
 */
function loadsamplecitation(author, work) {
    // we are using the maual input style on the web page
    // so we need some hint on how to do things: check the end line for a sample citation
    // "Cic., In Verr" ==> 2.5.189.7
    // all of these '/get/json/...' URLS end up at infogetter() in getteroutes.py
    $.getJSON('/get/json/samplecitation/' + author + '/' + work, function (citationdata) {
        let firstline = citationdata['firstline'];
        let lastline = citationdata['lastline'];
        $('#rawlocationinput').prop('placeholder', '(' + firstline + ' to ' + lastline + ')');
        $('#rawendpointinput').prop('placeholder', '(' + firstline + ' to ' + lastline + ')');
    });
}

/**
 * loadLevellist() – Fetches the next hierarchical level for a work (book, chapter,
 * section, …) and wires an autocomplete onto it.  Called recursively as the user
 * drills deeper into the hierarchy.
 *
 * Also sets up the corresponding endpoint autocomplete so the user can define a
 * range (start → end).
 *
 * @param {string} author    - author ID
 * @param {string} work      - work number
 * @param {string} pariallocus - pipe-delimited locus built so far, or "firstline" to start fresh.
 *                               Sent to /get/json/workstructure/{author}/{work}[/{partiallocus}]
 */
function loadLevellist(author, work, pariallocus){
    // the server is hoping to be sent something like:
    //
    //  /get/json/workstructure/lt1254/001
    //  /get/json/workstructure/lt0474/043/3|12
    //
    // bad things happen if you send level00 info
    //
    // the server will return info about the next level down such as:
    //  ws =  {'totallevels': 5, 'level': 2, 'label': 'par', 'low': '1', 'high': '10', 'range': ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']}

    let getpath = '';
    if ( pariallocus !== 'firstline' ) {
        getpath = author + '/' + work + '/' + pariallocus;
    } else {
        getpath = author + '/' + work;
    }

    let openbutton = $('#endpointbutton-isclosed');
    let closebutton = $('#endpointbutton-isopen');
    let workboxval = $('#worksautocomplete').val();

    $.getJSON('/get/json/workstructure/' + getpath, function (selectiondata) {
        let top = selectiondata['totallevels']-1;
        let atlevel = selectiondata['level'];
        let label = selectiondata['label'];
        let low = selectiondata['low'];
        let high = selectiondata['high'];
        let possibilities = selectiondata['range'];

        let generateme = '#level0'+String(atlevel);

        if ( low !== '-9999') { $(generateme).prop('placeholder', '('+label+' '+String(low)+' to '+String(high)+')'); }
        else { $(generateme).prop('placeholder', '(awaiting a valid selection...)'); }

        $(generateme).show();
        $(generateme).autocomplete ({
            source: possibilities, // alas: the select function can execute before the possibilities have loaded...
            select: async function (event, ui) {
                // as per the preceding: if select() executes before source() is done resetting the
                // document.getElementById("level0N").value, you will read bad values off of getElementById()
                const loc = await waitAndReturnLocusValue();
                loadLevellist(author, work, loc);
                if ( atlevel && workboxval && openbutton.is(':hidden') === true && closebutton.is(':hidden') === true) {
                    openbutton.show();
                }
                if (!workboxval) { openbutton.hide(); closebutton.hide(); }
            }});

        // Sync the endpoint box one level ahead with the current start-point value.
        let endpointlevel = atlevel+1;
        let endpointbox = '#level0'+String(endpointlevel)+'endpoint';
        let startpointbox = '#level0'+endpointlevel;
        $(endpointbox).val($(startpointbox).val());

        // Wire the current-level endpoint autocomplete.
        let generateendpoint = '#level0'+String(atlevel)+'endpoint';
        if ( low !== '-9999') { $(generateendpoint).prop('placeholder', '('+label+' '+String(low)+' to '+String(high)+')'); }
        else { $(generateendpoint).prop('placeholder', '(awaiting a valid selection...)'); }
        $(generateendpoint).autocomplete ({
            source: possibilities,
            select: async function (event, ui) {
                const loc = await waitAndReturnEndPointLocusValue();
                endpointloadLevellist(author, work, String(loc));
            }});
    });
}


/**
 * endpointloadLevellist() – Same as loadLevellist but only drives the endpoint
 * (destination) boxes.  Called after an endpoint level value is chosen so the
 * next-deeper endpoint autocomplete can be populated.
 *
 * @param {string} author    - author ID
 * @param {string} work      - work number
 * @param {string} pariallocus - pipe-delimited partial locus built so far.
 */
function endpointloadLevellist(author, work, pariallocus){
    // python is hoping to be sent something like:
    //
    //  /get/json/workstructure/lt0474/043/3|12
    //
    // bad things happen if you send level00 info
    //
    // python will return info about the next level down such as:
    //  ws =  {'totallevels': 5, 'level': 2, 'label': 'par', 'low': '1', 'high': '10', 'range': ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']}

    let getpath = '';
    if ( pariallocus !== 'firstline' ) {
        getpath = author + '/' + work + '/' + pariallocus;
    } else {
        getpath = author + '/' + work;
    }

    $.getJSON('/get/json/workstructure/' + getpath, function (selectiondata) {
        let top = selectiondata['totallevels']-1;
        let atlevel = selectiondata['level'];
        let label = selectiondata['label'];
        let low = selectiondata['low'];
        let high = selectiondata['high'];
        let possibilities = selectiondata['range'];

        let generateme = '#level0'+String(atlevel)+'endpoint';

        if ( low !== '-9999') { $(generateme).prop('placeholder', '('+label+' '+String(low)+' to '+String(high)+')'); }
        else { $(generateme).prop('placeholder', '(awaiting a valid selection...)'); }

        $(generateme).show();
        $(generateme).autocomplete ({
            source: possibilities,
            select: async function (event, ui) {
                const loc = await waitAndReturnEndPointLocusValue();
                endpointdataloader(author, work, String(loc));
            }});
    });
}

//
// GENRES
//

/** Autocomplete for author-level genre filtering; sources from /hints/authgenre/_. */
$('#genresautocomplete').autocomplete({
    source: '/hints/authgenre/_'
    });

/** Autocomplete for work-level genre filtering; sources from /hints/workgenre/_. */
$('#workgenresautocomplete').autocomplete({
    source: '/hints/workgenre/_'
    });

/** Autocomplete for author location/provenance; sources from /hints/authlocation/_. */
$('#locationsautocomplete').autocomplete({
    source: '/hints/authlocation/_'
    });

/** Autocomplete for work provenance; sources from /hints/worklocation/_. */
$('#provenanceautocomplete').autocomplete({
    source: '/hints/worklocation/_'
    });

/**
 * "#pickgenrebutton" click handler.
 *
 * Sends the current genre / location / provenance values to /selection/make/_ as
 * inclusion filters (one or more).  Clears the category autofill boxes afterward.
 */
$('#pickgenrebutton').click( function() {
        let genre = $('#genresautocomplete').val();
        let wkgenre = $('#workgenresautocomplete').val();
        let loc = $('#locationsautocomplete').val();
        let prov = $('#provenanceautocomplete').val();

        if (genre !== undefined && genre !== '') {
            $.getJSON('/selection/make/_?genre=' + genre, function (selectiondata) {
                reloadselections(selectiondata);
             });
        }
        if (wkgenre !== undefined && wkgenre !== '') {
            $.getJSON('/selection/make/_?wkgenre=' + wkgenre, function (selectiondata) {
                reloadselections(selectiondata);
             });
        }
        if (loc !== undefined && loc !== '') {
            $.getJSON('/selection/make/_?auloc=' + loc, function (selectiondata) {
                reloadselections(selectiondata);
             });
        }
        if (prov !== undefined && prov !== '') {
            $.getJSON('/selection/make/_?wkprov=' + prov, function (selectiondata) {
                reloadselections(selectiondata);
             });
        }
        clearmany(categoryautofills);
        $('#searchlistcontents').hide();
    });



/**
 * "#excludegenrebutton" click handler.
 *
 * Same as pickgenrebutton but appends &exclude=t to each request so the server
 * creates exclusion rules instead of inclusion rules.
 */
$('#excludegenrebutton').click( function() {
        let genre = $('#genresautocomplete').val();
        let wkgenre = $('#workgenresautocomplete').val();
        let loc = $('#locationsautocomplete').val();
        let prov = $('#provenanceautocomplete').val();

        if (genre !== undefined && genre !== '') {
            $.getJSON('/selection/make/_?genre=' + genre +'&exclude=t', function (selectiondata) {
                reloadselections(selectiondata);
             });
        }
        if (wkgenre !== undefined && wkgenre !== '') {
            $.getJSON('/selection/make/_?wkgenre=' + wkgenre +'&exclude=t', function (selectiondata) {
                reloadselections(selectiondata);
             });
        }

        if (loc !== undefined && loc !== '') {
            $.getJSON('/selection/make/_?auloc=' + loc +'&exclude=t', function (selectiondata) {
                reloadselections(selectiondata);
             });
        }
        if (prov !== undefined && prov !== '') {
            $.getJSON('/selection/make/_?wkprov=' + prov +'&exclude=t', function (selectiondata) {
                reloadselections(selectiondata);
             });
        }
        clearmany(categoryautofills);
        $('#searchlistcontents').hide();
    });


//
// LEMMATA
//

/** Autocomplete for the primary lemma search form. */
$('#lemmatasearchform').autocomplete({
    source: '/hints/lemmata/_'
    });

/** Autocomplete for the proximate (near-word) lemma search form. */
$('#proximatelemmatasearchform').autocomplete({
    source: '/hints/lemmata/_'
    });

/** Autocomplete inputs for analogy queries (A is to B as C is to ?). */
$('#analogiesinputA').autocomplete({
    source: '/hints/lemmata/_'
    });

$('#analogiesinputB').autocomplete({
    source: '/hints/lemmata/_'
    });

$('#analogiesinputC').autocomplete({
    source: '/hints/lemmata/_'
    });
