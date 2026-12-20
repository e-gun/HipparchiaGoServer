//    HipparchiaGoServer
//    Copyright: E Gunderson 2022-26
//    License: GNU GENERAL PUBLIC LICENSE 3
//        (see LICENSE in the top level directory of the distribution)

//
// DATA-DRIVEN TOGGLE HANDLERS
//
// Each entry wires up UI elements and fires setoptions asynchronously.

// --- Y/N radio pairs that also show/hide indicator icons ---------------

const RADIO_ICONS = [
    { opt: 'headwordindexing',  y:'#headwordindexing_y',   n:'#headwordindexing_n',   on:'#headwordindexingactive',  off:'#headwordindexinginactive' },
    { opt: 'indexbyfrequency',  y:'#frequencyindexing_y',  n:'#frequencyindexing_n',  on:'#frequencyindexingactive',  off:'#frequencyindexinginactive' },
    { opt: 'onehit',            y:'#onehit_y',             n:'#onehit_n',             on:'#onehitistrue',          off:'#onehitisfalse' },
];

RADIO_ICONS.forEach(function(r) {
    $(r.y).click(function(){
        setoptions(r.opt, 'yes'); $(r.on).show(); $(r.off).hide();
    });
    $(r.n).click(function(){
        setoptions(r.opt, 'no');  $(r.off).show(); $(r.on).hide();
    });
});

// --- Simple y/n radio pairs (no icon toggle) --------------------------

const SIMPLE_RADIOS = [
    { opt: 'extendedgraph',       y:'#extendedgraph_y',      n:'#extendedgraph_n' },
    { opt: 'ldagraph',            y:'#ldagraph_y',           n:'#ldagraph_n' },
    { opt: 'ldagraph2dimensions', y:'#ldagraph_2d',         n:'#ldagraph_3d' },
];

SIMPLE_RADIOS.forEach(function(r) {
    $(r.y).click(function(){ setoptions(r.opt, 'yes'); });
    $(r.n).click(function(){ setoptions(r.opt, 'no');  });
});

// --- Input style toggle (unique UI logic) -----------------------------

$('#autofillinput').click( function(){
    setoptions('rawinputstyle', 'no'); $('#usingautoinput').show(); $('#usingrawinput').hide();
    hidemany(rawinputuielements);
});

$('#manualinput').click( function(){
    setoptions('rawinputstyle', 'yes'); $('#usingrawinput').show(); $('#usingautoinput').hide();
    let elementarray = [].concat(levelsids, endpointlevelssids);
    hidemany(elementarray);
});

// --- Checkboxes that need refreshselections + loadoptions after set ----
// These use setoptionsthen so the callback fires only after the server
// has acknowledged the option change.

function setoptionsthen(sessionvar, value, callback) {
    setoptions(sessionvar, value).then(callback);
}

const CHECKBOXES_WITH_REFRESH = [
    'spuria', 'varia', 'incerta',
    'greekcorpus', 'latincorpus', 'inscriptioncorpus',
    'papyruscorpus', 'christiancorpus',
    'vocbycount', 'vocscansion',
];

// Map session-var names to their checkbox IDs where they differ.
const CHECKBOX_ID_MAP = {
    spuria:  '#includespuria',
    varia:   '#includevaria',
    incerta: '#includeincerta',
};

CHECKBOXES_WITH_REFRESH.forEach(function(v) {
    var id = CHECKBOX_ID_MAP[v] || '#' + v;
    $(id).change(function(){
        setoptionsthen(v, this.checked ? 'yes' : 'no', function(){ refreshselections(); loadoptions(); });
    });
});

//
// LEMMATA AND VECTORS
//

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

const lsf = $('#lemmatasearchform');
const vschon = $('#vectorizing-ison');
const vschoff  = $('#vectorizing-isoff');

const plsf = $('#proximatelemmatasearchform');
const psf = $('#proximatesearchform');

function hidevectornotification() {
    vschon.hide();
    vschoff.show();
}

function showvectornotification() {
    vschon.show();
    vschoff.hide();
}


const lschon = $('#lemmatizing-ison');
const lschoff= $('#lemmatizing-isoff');

function hidelemmatanotification() {
    lschon.hide();
    lschoff.show();
}

function showlemmatanotification() {
    lschon.show();
    lschoff.hide();
}
const topicson = $('#ldamodel-ison');
const topicsoff= $('#ldamodel-isoff');

function hidetopicnotification() {
    topicson.hide();
    topicsoff.show();
}

function showtopicnotification() {
    topicson.show();
    topicsoff.hide();
}

const trmonelem = $('#termoneisalemma');
const trmtwolem = $('#termtwoisalemma');
const wsf = $('#wordsearchform');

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
