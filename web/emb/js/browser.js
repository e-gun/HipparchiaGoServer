//    HipparchiaGoServer
//    Copyright: E Gunderson 2022-26
//    License: GNU GENERAL PUBLIC LICENSE 3
//        (see LICENSE in the top level directory of the distribution)

/**
 * browser.js
 * ==========
 * Handles passage browsing — stepping forward and backward through a text one page
 * at a time.  Each browse request is an AJAX call that returns a full HTML snippet,
 * new autocomplete state, and forward/back URLs for continued navigation.
 *
 * Also wires lexical-lookup event listeners onto <observed> elements so the user
 * can click any word in the displayed passage to look up its dictionary entry.
 */

/**
 * browseuponclick() – Navigates to a passage under the standard /browse/ route.
 *
 * @param {string} url - relative path appended to /browse/, e.g. "linenumber/lt1254w001/4868"
 */
function browseuponclick(url){
    consolidatedbrowseonclick('/browse/', url)
}

/**
 * rawlocusbrowseuponclick() – Navigates using the raw-locus variant of the browse route.
 *
 * @param {string} url - relative path appended to /browse/rawlocus/
 */
function rawlocusbrowseuponclick(url){
    consolidatedbrowseonclick('/browse/rawlocus/', url);
}

/**
 * consolidatedbrowseonclick() – Shared browse handler for both routes.
 *
 * Makes a GET request, strips old forward/back click handlers from the navigation
 * buttons, then re-attaches them with the new forward/back URLs returned by the
 * server.
 *
 * @param {string} pfx  - prefix route ("/browse/" or "/browse/rawlocus/")
 * @param {string} url  - relative path within that route
 */
function consolidatedbrowseonclick(pfx, url) {
    $.getJSON(
        { url: pfx + url,
            success: function (passagereturned) {
                let bf = $('#browseforward');
                let bb = $('#browseback');
                bf.off('click');
                bb.off('click');

                let fb = parsepassagereturned(passagereturned);
                // left and right arrow keys

                bf.on('click', function(){ browseuponclick(fb[0]); });
                bb.on('click', function(){ browseuponclick(fb[1]); });
            }
        }
    );
}

/**
 * parsepassagereturned() – Processes the JSON response from a browse request.
 *
 * The server returns:
 *   - browserhtml       – HTML snippet to display in the passage dialog
 *   - browseforwards / browseback – URLs for forward/back navigation
 *   - authorboxcontents, workboxcontents – values for the autocomplete fields
 *   - authornumber, worknumber        – IDs to reload work/level lists
 *   - newtitle          – updated page title
 *
 * After rendering, wires lexical-lookup listeners onto every <observed> element
 * in the new HTML so the user can click words for dictionary lookups.
 *
 * @param {Object} passagereturned – JSON from the browse endpoint
 * @returns {[string, string]}     – [forwardUrl, backwardUrl] for button wiring
 */
function parsepassagereturned(passagereturned) {
    const bdt = $('#browserdialogtext');
    const aac = $('#authorsautocomplete');
    const wac = $('#worksautocomplete');

    bdt.text('');
    let fwdurl = passagereturned['browseforwards'];  // e.g. 'linenumber/lt1254w001/4868'
    let bkdurl = passagereturned['browseback'];      // e.g. 'linenumber/lt1254w001/4840'

    resetworksautocomplete();
    aac.val(passagereturned['authorboxcontents']);
    aac.prop('placeholder', '');
    wac.val(passagereturned['workboxcontents']);
    wac.prop('placeholder', '');
    loadWorklist(passagereturned['authornumber']);
    if ($('#autofillinput').is(':checked')) {
        // autofill option
        loadLevellist(passagereturned['authornumber'], passagereturned['worknumber'], 'firstline');
    } else {
        // rawentry
        loadsamplecitation(passagereturned['authornumber'], passagereturned['worknumber']);
        $('#rawlocationinput').show();
    }

    bdt.html(passagereturned['browserhtml']);

    document.title = passagereturned['newtitle'];

    showmany(postbrowsepickui);

    let browsedauthorid = document.getElementById('browsertableuid').attributes.uid.value;
    const observed = document.querySelectorAll('observed');
    for (let i = 0; i < observed.length; i++) {
        const id = observed[i].id;
        // example: `<observed id="τράχηλον--205">τράχηλον</observed>`
        // observed[i].id will be `τράχηλον--205`
        // but you need to turn `τράχηλον--205` into `τράχηλον` to do the lookup
        const theword = id.split('--')[0];
        attachlexicallookupeventlistener(observed[i], theword, browsedauthorid)
    }

 	return [fwdurl, bkdurl]
}

/**
 * attachlexicallookupeventlistener() – Adds a click handler to an <observed> element
 * so that clicking it opens the dictionary modal with the word's entry.
 *
 * The server endpoint /lex/findbyform/{word}/{authorid} returns HTML + JS for the
 * modal body and entry name.
 *
 * @param {HTMLElement} theobject      – the <observed> DOM element
 * @param {string}      theword        – the lemma/form to look up (word before "--")
 * @param {string}      browsedauthorid – author ID for scoping the lookup
 */
function attachlexicallookupeventlistener(theobject, theword, browsedauthorid) {
    const jshld = $('#lexicaljsscriptholder');
    theobject.addEventListener('click', function(e) {
        $.getJSON('/lex/findbyform/' + theword + '/' + browsedauthorid, function (definitionreturned) {
            document.getElementById('leftmodalheadertext').innerHTML = definitionreturned['entryname'];
            document.getElementById('lexmodalbody').innerHTML = definitionreturned['newhtml'];
            document.getElementById('lexmodal').style.display = "block";
            jshld.html(definitionreturned['newjs']);
        });
        return false;
    });
}
