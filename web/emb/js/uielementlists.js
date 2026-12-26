//    HipparchiaGoServer
//    Copyright: E Gunderson 2022-26
//    License: GNU GENERAL PUBLIC LICENSE 3
//        (see LICENSE in the top level directory of the distribution)

/**
 * uielementlists.js
 * ==================
 * Central definitions for bulk DOM operations and UI element collections.
 *
 * Three main sections:
 *   1. Bulk-operation helpers – hide/show/clear/toggle arrays of elements at once.
 *   2. setoptions() / setmultiple() – serialised AJAX calls to update session
 *      variables on the server without blocking the main thread.
 *   3. ID collections – grouped arrays of CSS selectors used throughout the
 *      application to show/hide/disable sets of related controls at once.
 */

// =====================================================================
// BULK OPERATIONS ON ARRAYS OF ELEMENTS
// =====================================================================

/**
 * hidemany() – Hide every element in the array (jQuery .hide()).
 * @param {string[]} arrayofelements – CSS selectors or DOM references.
 */
function hidemany(arrayofelements) {
    for (let i = 0; i < arrayofelements.length; i++) {
        $(arrayofelements[i]).hide();
        }
}

/**
 * showmany() – Show every element in the array (jQuery .show()).
 * @param {string[]} arrayofelements – CSS selectors or DOM references.
 */
function showmany(arrayofelements) {
    for (let i = 0; i < arrayofelements.length; i++) {
        $(arrayofelements[i]).show();
        }
}

/**
 * hidemanyrevealone() – Hide every element except one.
 * @param {string[]} arrayofelementstohide – candidates to hide.
 * @param {string}   elementtoshow          – the one exception (shown instead).
 */
function hidemanyrevealone(arrayofelementstohide, elementtoshow) {
    for (let i = 0; i < arrayofelementstohide.length; i++) {
        if (arrayofelementstohide[i] === elementtoshow) {
            $(arrayofelementstohide[i]).show();
        } else {
            $(arrayofelementstohide[i]).hide();
        }
        }
}

/**
 * clearmany() – Clear the value of every input/textarea in the array.
 * @param {string[]} arrayofelements – CSS selectors for input elements.
 */
function clearmany(arrayofelements) {
    for (let i = 0; i < arrayofelements.length; i++) {
        $(arrayofelements[i]).val('');
        }
}

/**
 * togglemany() – Toggle the visibility of every element in the array.
 * @param {string[]} arrayofelements – CSS selectors or DOM references.
 */
function togglemany(arrayofelements) {
        for (let i = 0; i < arrayofelements.length; i++) {
        $(arrayofelements[i]).toggle();
        }
}

// =====================================================================
// SERIALIZATED OPTIONS SETTER
// =====================================================================

/**
 * _optionsPromise – A promise chain that serialises all setoptions() AJAX calls.
 *
 * Each call appends to the chain so requests fire in the same order as the
 * JavaScript calls, but they never block the main thread.  Errors are swallowed
 * so one failed request does not break the rest of the chain.
 */
let _optionsPromise = Promise.resolve();

/**
 * setoptions() – Queue an AJAX GET to /setoption/{var}/{value} on the serialised
 * promise chain.
 *
 * @param {string} sessionvar - server-side session variable name.
 * @param {string} value      - "yes", "no", or any other allowed value.
 * @returns {Promise}         - resolves when this request completes.
 */
function setoptions(sessionvar, value){
	let p = _optionsPromise.then(function(){
		return $.getJSON('/setoption/' + sessionvar + '/' + value);
	}).catch(function(){/* swallow — don't break the chain on error */});
	_optionsPromise = p;
	return p;
}

/**
 * setmultiple() – Set the same value for several session variables at once.
 * @param {string[]} arrayofvars - server-side variable names.
 * @param {string}   value       - value to assign each one.
 */
function setmultiple(arrayofvars, value) {
    for (let i = 0; i < arrayofvars.length; i++) {
        setoptions(arrayofvars[i], value);
        }
}

// =====================================================================
// ID COLLECTIONS
// =====================================================================

// ------------------------------------------------------------------
// passage selection UI
// ------------------------------------------------------------------

/** Level-based autofill box selectors, deepest to shallowest (book → line). */
const levelsids = ['#level05', '#level04', '#level03', '#level02', '#level01', '#level00'];

/** All start-point input fields: level boxes plus the raw location input. */
const inputids = levelsids.concat(['#rawlocationinput']);

/** Endpoint (destination) level-based autofill box selectors. */
const endpointlevelssids = ['#level05endpoint', '#level04endpoint', '#level03endpoint', '#level02endpoint',
    '#level01endpoint', '#level00endpoint'];

/** All endpoint input fields: level boxes plus raw and hidden author/work endpoints. */
const endpointids = endpointlevelssids.concat(['#rawendpointinput', '#authorendpoint', '#workendpoint']);

/** Notice elements displayed when an endpoint range is active. */
const endpointnotices = ['#endpointnotice', '#fromnotice'];

/** Toggle buttons that control whether the endpoint area is visible. */
const endpointbuttons = ['#endpointbutton-isopen', '#endpointbutton-isclosed'];

/** Combined: all notices + toggle buttons for the endpoint UI. */
const endpointnotification = [].concat(endpointnotices, endpointbuttons);

/** Just the two raw free-text input boxes. */
const rawinputboxes = ['#rawlocationinput', '#rawendpointinput'];

/** Everything in the raw-input mode UI (raw boxes + notices + buttons). */
const rawinputuielements = [].concat(rawinputboxes, endpointnotification);

/** Notices and toggle buttons combined (no level boxes). */
const endpointnoticesandbuttons = endpointnotices.concat(endpointbuttons);

// ------------------------------------------------------------------
// category selection UI
// ------------------------------------------------------------------

/** Genre, location, and provenance autocomplete fields. */
const categoryautofills = ['#genresautocomplete', '#workgenresautocomplete', '#locationsautocomplete',
    '#provenanceautocomplete'];

/** Category autofills plus the work picker (all non-essential once an author is chosen). */
const nonessentialautofills = [].concat(categoryautofills, ['#worksautocomplete']);

/** Every autocomplete field on the page, including the author picker. */
const allautofills = [].concat(nonessentialautofills, ['#authorsautocomplete']);

// ------------------------------------------------------------------
// info buttons
// ------------------------------------------------------------------

/** Buttons that toggle info panels (author holdings, genre list). */
const infobuttons = ['#authinfobutton', '#genreinfobutton'];

// ------------------------------------------------------------------
// action buttons
// ------------------------------------------------------------------

/** Core include/exclude buttons for the author → work selection flow. */
const coreactionbuttons = ['#addauthortosearchlist', '#excludeauthorfromsearchlist'];

/** Extended navigation and filter-toggle buttons. */
const extendedactionbuttons = ['#browseto', '#fewerchoices'];

/** Genre-based inclusion/exclusion buttons. */
const genreselectbuttons = ['#pickgenrebutton', '#excludegenrebutton'];

/** Union of all action button groups. */
const actionbuttons = [].concat(coreactionbuttons, extendedactionbuttons, genreselectbuttons);

// ------------------------------------------------------------------
// active options (lemma/lemmatisation mode indicators)
// ------------------------------------------------------------------

/** Indicator elements for the current lemmatisation strategy. */
const lemmatabagoptions = ['#winnertakesall-ison', '#unlemmatized-ison', '#flatlemma-ison', '#alternates-ison'];

// ------------------------------------------------------------------
// date spinners and include-spuria/incerta/varia checkboxes
// ------------------------------------------------------------------

/** Date range spinner elements (earliest / latest). */
const datespinners = ['#edts', '#ldts'];

/** Extra search criteria: date spinners + spurious-work checkbox group. */
const extrasearchcriteria = [].concat(datespinners, ['#spuriacheckboxes']);

// ------------------------------------------------------------------
// info boxes + info tables
// ------------------------------------------------------------------

/** Panels that display detailed information (genre list, selection table, search list). */
const infoboxes = ['#genrelistcontents', '#selectionstable', '#searchlistcontents'];

// ------------------------------------------------------------------
// load and save UI
// ------------------------------------------------------------------

/** The load-slots and save-slots containers. */
const loadandsaveslots = ['#loadslots', '#saveslots'];

// ------------------------------------------------------------------
// search forms
// ------------------------------------------------------------------

/** Extended (proximate) word-search form. */
const extrasearchform = ['#proximatesearchform'];

/** Lemma-based search forms (primary and proximate). */
const lemmatasearchforms = ['#lemmatasearchform', '#proximatelemmatasearchform'];

/** Extra UI elements shown in complex/extended search mode. */
const extrasearchuielements = ['#nearornot', '#termonecheckbox', '#termtwocheckbox', '#complexsearching'];

// ------------------------------------------------------------------
// spinners
// ------------------------------------------------------------------

/** All non-vector spinner controls (date ranges, hit limit, context lines, browser). */
const nonvectorspinners = ["#earliestdate", "#latestdate", "#hitlimitspinner", "#linesofcontextspinner", "#browserspinner"];

// ------------------------------------------------------------------
// vectors
// ------------------------------------------------------------------

/** Span wrappers around vector-related checkboxes (cosine distance, NN, graph, analogy, …). */
const vectorcheckboxspans = ['#cosinedistancesentencecheckbox', '#cosinedistancelineorwordcheckbox', '#semanticvectorquerycheckbox',
    '#semanticvectornnquerycheckbox', '#tensorflowgraphcheckbox', '#sentencesimilaritycheckbox', '#topicmodelcheckbox',
    '#analogiescheckbox', '#vectortestcheckbox'];

// the checkbox names can be found via: vectorhtmlforfrontpage() in vectorformatting.py
// >>> f = re.compile(r'type="checkbox" id="(.*?)"')
// >>> re.findall(f,x)

/** Session variable names corresponding to each vector option checkbox. */
let vectoroptionarray = ['cosdistbysentence', 'cosdistbylineorword', 'semanticvectorquery',
    'nearestneighborsquery', 'tensorflowgraph', 'sentencesimilarity', 'topicmodel', 'analogyfinder'];


// =====================================================================
// COLLECTIONS OF ELEMENTS THAT HAVE LOGICAL CONNECTIONS
// =====================================================================

/** Core UI elements that should be visible whenever a work is selected. */
const corepickui = ['#worksautocomplete', '#makeanindex', '#textofthis', '#browseto', '#authinfobutton', '#makevocablist'];

/** After the user picks an author: show core UI + include/exclude buttons. */
const postauthorpickui = [].concat(corepickui, coreactionbuttons);

/** After a browse action completes: show core UI + the browser dialog. */
const postbrowsepickui = [].concat(corepickui, ['#browserdialog']);

// ------------------------------------------------------------------
// first-load hiding
// ------------------------------------------------------------------

/** Miscellaneous elements that should be hidden when the page first loads. */
const miscfirstloadhides = ['#browserdialog', '#helptabs', '#fewerchoicesbutton', '#lemmatizing-ison',
    '#vectorizing-ison', '#alt_upperleftbuttons', '#analogiesinputarea', '#extendsearchbutton-ispresentlyopen',
    '#vectorsearchcheckbox', '#trimmingcheckboxes', '#ldamodel-ison', '#ldasearches'];

/** Master list: everything that starts hidden on the initial page load. */
const tohideonfirstload = [].concat(miscfirstloadhides, endpointnoticesandbuttons,
    endpointids, inputids, actionbuttons, infobuttons, infoboxes, lemmatasearchforms, extrasearchcriteria,
    lemmatabagoptions, extrasearchuielements);
