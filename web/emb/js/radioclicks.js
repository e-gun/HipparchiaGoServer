//    HipparchiaGoServer
//    Copyright: E Gunderson 2022-26
//    License: GNU GENERAL PUBLIC LICENSE 3
//        (see LICENSE in the top level directory of the distribution)

//
// the radio ui-click options
//

$('#headwordindexing_y').click( function(){
    setoptions('headwordindexing', 'yes'); $('#headwordindexingactive').show(); $('#headwordindexinginactive').hide();
});

$('#headwordindexing_n').click( function(){
    setoptions('headwordindexing', 'no'); $('#headwordindexinginactive').show(); $('#headwordindexingactive').hide();
});

$('#darkmode_on').click( function(){
    setoptions('darkmode', 'yes');
    window.location.reload();
});

$('#darkmode_off').click( function(){
    setoptions('darkmode', 'no');
    window.location.reload();
});

$('#frequencyindexing_y').click( function(){
    setoptions('indexbyfrequency', 'yes'); $('#frequencyindexingactive').show(); $('#frequencyindexinginactive').hide();
});

$('#frequencyindexing_n').click( function(){
    setoptions('indexbyfrequency', 'no'); $('#frequencyindexinginactive').show(); $('#frequencyindexingactive').hide();
});

$('#extendedgraph_y').click( function(){
    setoptions('extendedgraph', 'yes');
});

$('#extendedgraph_n').click( function(){
    setoptions('extendedgraph', 'no');
});

$('#ldagraph_y').click( function(){
    setoptions('ldagraph', 'yes');
});

$('#ldagraph_n').click( function(){
    setoptions('ldagraph', 'no');
});

$('#ldagraph_2d').click( function(){
    setoptions('ldagraph2dimensions', 'yes');
});

$('#ldagraph_3d').click( function(){
    setoptions('ldagraph2dimensions', 'no');
});

$('#onehit_y').click( function(){
    setoptions('onehit', 'yes'); $('#onehitistrue').show(); $('#onehitisfalse').hide();
});

$('#onehit_n').click( function(){
    setoptions('onehit', 'no'); $('#onehitisfalse').show(); $('#onehitistrue').hide();
});

$('#autofillinput').click( function(){
    setoptions('rawinputstyle', 'no'); $('#usingautoinput').show(); $('#usingrawinput').hide();
    hidemany(rawinputuielements);
});

$('#manualinput').click( function(){
    setoptions('rawinputstyle', 'yes'); $('#usingrawinput').show(); $('#usingautoinput').hide();
    let elementarray = Array().concat(levelsids, endpointlevelssids);
    hidemany(elementarray);
});

// Helper: set an option and run callbacks after the server acknowledges it.
// Prevents race conditions where refreshselections/loadoptions fire before
// the server-side session variable has been updated.
function setoptionsthen(sessionvar, value, callback) {
    setoptions(sessionvar, value).then(callback);
}

$('#includespuria').change(function() {
    setoptionsthen('spuria', this.checked ? 'yes' : 'no', function(){ refreshselections(); loadoptions(); });
});

$('#includevaria').change(function() {
    setoptionsthen('varia', this.checked ? 'yes' : 'no', function(){ refreshselections(); loadoptions(); });
});

$('#includeincerta').change(function() {
    setoptionsthen('incerta', this.checked ? 'yes' : 'no', function(){ refreshselections(); loadoptions(); });
});

$('#greekcorpus').change(function() {
    setoptionsthen('greekcorpus', this.checked ? 'yes' : 'no', function(){ refreshselections(); loadoptions(); });
});

$('#latincorpus').change(function() {
    setoptionsthen('latincorpus', this.checked ? 'yes' : 'no', function(){ refreshselections(); loadoptions(); });
});

$('#inscriptioncorpus').change(function() {
    setoptionsthen('inscriptioncorpus', this.checked ? 'yes' : 'no', function(){ refreshselections(); loadoptions(); });
});

$('#papyruscorpus').change(function() {
    setoptionsthen('papyruscorpus', this.checked ? 'yes' : 'no', function(){ refreshselections(); loadoptions(); });
});

$('#christiancorpus').change(function() {
    setoptionsthen('christiancorpus', this.checked ? 'yes' : 'no', function(){ refreshselections(); loadoptions(); });
});

$('#vocbycount').change(function() {
    setoptionsthen('vocbycount', this.checked ? 'yes' : 'no', function(){ refreshselections(); loadoptions(); });
});

$('#vocscansion').change(function() {
    setoptionsthen('vocscansion', this.checked ? 'yes' : 'no', function(){ refreshselections(); loadoptions(); });
});

// lemmata and vectors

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
