//    HipparchiaGoServer
//    Copyright: E Gunderson 2022-26
//    License: GNU GENERAL PUBLIC LICENSE 3
//        (see LICENSE in the top level directory of the distribution)

/**
 * radioclicks.js
 * ==============
 * Declarative, data-driven handlers for all radio buttons and checkboxes that
 * control session options on the server.
 *
 * The file is organised into four groups:
 *   1. RADIO_ICONS – y/n pairs that also toggle paired indicator icons.
 *   2. SIMPLE_RADIOS – y/n pairs with no extra icon logic.
 *   3. Input-style toggle (autofill vs. manual/raw) – unique UI side-effects.
 *   4. CHECKBOXES_WITH_REFRESH – checkboxes that need the server to acknowledge
 *      the change before refreshing selections and reloading options.
 *
 * Also includes notification helpers for vector-search, LDA topic-model, and
 * lemmatisation states, plus the handlers for #termoneisalemma and
 * #termtwoisalemma which swap word-form fields in and out of view.
 */

// =====================================================================
// DATA-DRIVEN TOGGLE HANDLERS
// =====================================================================
// Each entry wires up UI elements and fires setoptions asynchronously.

// ------------------------------------------------------------------
// Y/N radio pairs that also show/hide indicator icons
// ------------------------------------------------------------------

/**
 * RADIO_ICONS – Configuration for radio pairs with visual indicator icons.
 *
 * Each object:
 *   opt – the server-side session variable name
 *   y / n – selectors for the "yes" and "no" radio buttons
 *   on / off – selectors for the icon elements to show/hide
 */
const RADIO_ICONS = [
    { opt: 'headwordindexing',  y:'#headwordindexing_y',   n:'#headwordindexing_n',   on:'#headwordindexingactive',  off:'#headwordindexinginactive' },
    { opt: 'indexbyfrequency',  y:'#frequencyindexing_y',  n:'#frequencyindexing_n',  on:'#frequencyindexingactive',  off:'#frequencyindexinginactive' },
    { opt: 'onehit',            y:'#onehit_y',             n:'#onehit_n',             on:'#onehitistrue',          off:'#onehitisfalse' },
];

/** Wire click handlers for each radio-icon pair. */
RADIO_ICONS.forEach(function(r) {
    $(r.y).click(function(){
        setoptions(r.opt, 'yes'); $(r.on).show(); $(r.off).hide();
    });
    $(r.n).click(function(){
        setoptions(r.opt, 'no');  $(r.off).show(); $(r.on).hide();
    });
});

// ------------------------------------------------------------------
// Simple y/n radio pairs (no icon toggle)
// ------------------------------------------------------------------

/** SIMPLE_RADIOS – Configuration for plain on/off radio pairs. */
const SIMPLE_RADIOS = [
    { opt: 'extendedgraph',       y:'#extendedgraph_y',      n:'#extendedgraph_n' },
    { opt: 'ldagraph',            y:'#ldagraph_y',           n:'#ldagraph_n' },
    { opt: 'ldagraph2dimensions', y:'#ldagraph_2d',         n:'#ldagraph_3d' },
];

/** Wire click handlers for each simple radio pair. */
SIMPLE_RADIOS.forEach(function(r) {
    $(r.y).click(function(){ setoptions(r.opt, 'yes'); });
    $(r.n).click(function(){ setoptions(r.opt, 'no');  });
});

// ------------------------------------------------------------------
// Input style toggle (unique UI logic)
// ------------------------------------------------------------------

/**
 * "#autofillinput": switch to autocomplete-driven level input mode.
 *
 * Hides the raw-text input fields and shows the autofill indicator icon.
 */
$('#autofillinput').click( function(){
    setoptions('rawinputstyle', 'no'); $('#usingautoinput').show(); $('#usingrawinput').hide();
    hidemany(rawinputuielements);
});

/**
 * "#manualinput": switch to free-text raw-input mode.
 *
 * Hides the level-based autocomplete boxes and shows the raw-input indicator icon.
 */
$('#manualinput').click( function(){
    setoptions('rawinputstyle', 'yes'); $('#usingrawinput').show(); $('#usingautoinput').hide();
    let elementarray = [].concat(levelsids, endpointlevelssids);
    hidemany(elementarray);
});

// ------------------------------------------------------------------
// Checkboxes that need refreshselections + loadoptions after set
// ------------------------------------------------------------------
// These use setoptionsthen so the callback fires only after the server
// has acknowledged the option change.

/**
 * setoptionsthen() – Calls setoptions() and chains a callback on its resolved promise.
 *
 * @param {string}   sessionvar - server-side variable name
 * @param {string}   value      - "yes" or "no"
 * @param {Function} callback   - function to run after the server acks the change
 */
function setoptionsthen(sessionvar, value, callback) {
    setoptions(sessionvar, value).then(callback);
}

/**
 * CHECKBOXES_WITH_REFRESH – Session variable names whose changes require the client
 * to re-fetch selections and re-load options after the server acknowledges.
 */
const CHECKBOXES_WITH_REFRESH = [
    'spuria', 'varia', 'incerta',
    'greekcorpus', 'latincorpus', 'inscriptioncorpus',
    'papyruscorpus', 'christiancorpus',
    'vocbycount', 'vocscansion',
];

/** Map session-var names to their checkbox IDs where the ID differs from the var name. */
const CHECKBOX_ID_MAP = {
    spuria:  '#includespuria',
    varia:   '#includevaria',
    incerta: '#includeincerta',
};

/** Wire change handlers for each checkbox that needs a post-change refresh. */
CHECKBOXES_WITH_REFRESH.forEach(function(v) {
    var id = CHECKBOX_ID_MAP[v] || '#' + v;
    $(id).change(function(){
        setoptionsthen(v, this.checked ? 'yes' : 'no', function(){ refreshselections(); loadoptions(); });
    });
});

// =====================================================================
// LEMMATA AND VECTORS
// =====================================================================

/**
 * "#isvectorsearch" checkbox: toggles semantic-vector search mode.
 *
 * When checked: shows the vector notification, updates the lemma field placeholder,
 * refreshes selections and options.
 */
$('#isvectorsearch').change(function() {
    if(this.checked) {
        showvectornotification();
        setoptions('isvectorsearch', 'yes').then(function(){ refreshselections(); loadoptions(); });
        lsf.attr('placeholder', '(semantic neighbors of...)');
    } else {
        hidevectornotification();
        setoptions('isvectorsearch', 'no').then(function(){ refreshselections(); loadoptions(); });
        lsf.attr('placeholder', '(all forms of...)');
    }
});

/**
 * "#isldasearch" checkbox: toggles LDA topic-model search mode.
 *
 * When checked: shows the topic-model notification, updates field placeholders,
 * refreshes selections and options.
 */
$('#isldasearch').change(function() {
    if(this.checked) {
        showtopicnotification();
        setoptions('isldasearch', 'yes').then(function(){ refreshselections(); loadoptions(); });
        lsf.attr('placeholder', '(topic model for...)');
        wsf.attr('placeholder', '(topic model for...)');
    } else {
        hidetopicnotification();
        setoptions('isldasearch', 'no').then(function(){ refreshselections(); loadoptions(); });
        lsf.attr('placeholder', '(all forms of...)');
        wsf.attr('placeholder', '(looking for...)')
    }
});

/** Shorthand references used across the notification and toggle handlers below. */
const lsf = $('#lemmatasearchform');
const vschon = $('#vectorizing-ison');
const vschoff  = $('#vectorizing-isoff');

const plsf = $('#proximatelemmatasearchform');
const psf = $('#proximatesearchform');

/** Hide the "vectorising active" indicator and show the inactive one. */
function hidevectornotification() {
    vschon.hide();
    vschoff.show();
}

/** Show the "vectorising active" indicator and hide the inactive one. */
function showvectornotification() {
    vschon.show();
    vschoff.hide();
}


/** Shorthand references for the lemmatisation notification icons. */
const lschon = $('#lemmatizing-ison');
const lschoff= $('#lemmatizing-isoff');

/** Hide the "lemmatising active" indicator and show the inactive one. */
function hidelemmatanotification() {
    lschon.hide();
    lschoff.show();
}

/** Show the "lemmatising active" indicator and hide the inactive one. */
function showlemmatanotification() {
    lschon.show();
    lschoff.hide();
}

/** Shorthand references for the LDA topic-model notification icons. */
const topicson = $('#ldamodel-ison');
const topicsoff= $('#ldamodel-isoff');

/** Hide the "LDA model active" indicator and show the inactive one. */
function hidetopicnotification() {
    topicson.hide();
    topicsoff.show();
}

/** Show the "LDA model active" indicator and hide the inactive one. */
function showtopicnotification() {
    topicson.show();
    topicsoff.hide();
}

/** Shorthand references for the term-one/two lemma toggle and word-search field. */
const trmonelem = $('#termoneisalemma');
const trmtwolem = $('#termtwoisalemma');
const wsf = $('#wordsearchform');

/**
 * #termoneisalemma change handler: toggles between word-form search and lemma search
 * for the first (primary) search term.
 *
 * When checked: hides the word-search form, shows the lemma-search form and the
 * vector-search checkbox, and activates the lemmatisation notification.
 *
 * When unchecked: does the reverse and also clears any active vector/lemma notifications
 * if term-two is not also set to lemma mode.
 */
trmonelem.change(function() {
    if(this.checked) {
        wsf.hide();
        wsf.val('');
        lsf.show();
        vct.show();
        showlemmatanotification();
    } else {
        lsf.hide();
        lsf.val('');
        wsf.show();
        vct.hide();
        setoptions('isvectorsearch', 'no').then(function(){ loadoptions(); });
        hidelemmatanotification();
        hidevectornotification();
        if(!trmtwolem.is(':checked')) {
            hidelemmatanotification();
        }
    }
});

/**
 * #termtwoisalemma change handler: toggles between word-form search and lemma search
 * for the second (proximate) search term.
 *
 * When checked: hides the proximate word-search form, shows the proximate lemma form.
 *
 * When unchecked: does the reverse and only clears the lemmatisation notification if
 * term-one is also not in lemma mode.
 */
trmtwolem.change(function() {
    if(this.checked) {
        psf.hide();
        psf.val('');
        plsf.show();
        showlemmatanotification();
    } else {
        plsf.hide();
        plsf.val('');
        psf.show();
        if(!trmonelem.is(':checked')) {
            hidelemmatanotification();
        }
    }
});
