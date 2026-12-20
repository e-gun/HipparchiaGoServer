//    HipparchiaGoServer
//    Copyright: E Gunderson 2022-26
//    License: GNU GENERAL PUBLIC LICENSE 3
//        (see LICENSE in the top level directory of the distribution)

//
// BULK OPERATIONS ON ARRAYS OF ELEMENTS
//

function hidemany(arrayofelements) {
    for (let i = 0; i < arrayofelements.length; i++) {
        $(arrayofelements[i]).hide();
        }
}

function showmany(arrayofelements) {
    for (let i = 0; i < arrayofelements.length; i++) {
        $(arrayofelements[i]).show();
        }
}

function hidemanyrevealone(arrayofelementstohide, elementtoshow) {
    for (let i = 0; i < arrayofelementstohide.length; i++) {
        if (arrayofelementstohide[i] === elementtoshow) {
            $(arrayofelementstohide[i]).show();
        } else {
            $(arrayofelementstohide[i]).hide();
        }
        }
}

function clearmany(arrayofelements) {
    for (let i = 0; i < arrayofelements.length; i++) {
        $(arrayofelements[i]).val('');
        }
}

function togglemany(arrayofelements) {
        for (let i = 0; i < arrayofelements.length; i++) {
        $(arrayofelements[i]).toggle();
        }
}

// _optionsPromise is a chain — each setoptions call appends to it so requests
// are serialized (same order as calls) but never block the main thread.
let _optionsPromise = Promise.resolve();

function setoptions(sessionvar, value){
	let p = _optionsPromise.then(function(){
		return $.getJSON('/setoption/' + sessionvar + '/' + value);
	}).catch(function(){/* swallow — don't break the chain on error */});
	_optionsPromise = p;
	return p;
}

function setmultiple(arrayofvars, value) {
    for (let i = 0; i < arrayofvars.length; i++) {
        setoptions(arrayofvars[i], value);
        }
}

//
// ID COLLECTIONS
//

// searchfield.html structure

const toplevelofsearchfieldhtml = ['#searchfield', '#authorholdings', '#selectionendpoint'];

// passage selection UI

const levelsids = ['#level05', '#level04', '#level03', '#level02', '#level01', '#level00'];

const inputids = levelsids.concat(['#rawlocationinput']);

const endpointlevelssids = ['#level05endpoint', '#level04endpoint', '#level03endpoint', '#level02endpoint',
    '#level01endpoint', '#level00endpoint'];

const endpointids = endpointlevelssids.concat(['#rawendpointinput', '#authorendpoint', '#workendpoint']);

const endpointnotices = ['#endpointnotice', '#fromnotice'];

const endpointbuttons = ['#endpointbutton-isopen', '#endpointbutton-isclosed'];

const endpointnotification = [].concat(endpointnotices, endpointbuttons);

const rawinputboxes = ['#rawlocationinput', '#rawendpointinput'];

const rawinputuielements = [].concat(rawinputboxes, endpointnotification);

const endpointnoticesandbuttons = endpointnotices.concat(endpointbuttons);

// category selection ui

const categoryautofills = ['#genresautocomplete', '#workgenresautocomplete', '#locationsautocomplete',
    '#provenanceautocomplete'];

const nonessentialautofills = [].concat(categoryautofills, ['#worksautocomplete']);

const allautofills = [].concat(nonessentialautofills, ['#authorsautocomplete']);

// info buttons

const infobuttons = ['#authinfobutton', '#genreinfobutton'];

// action buttons

const coreactionbuttons = ['#addauthortosearchlist', '#excludeauthorfromsearchlist'];
const extendedactionbuttons = ['#browseto', '#fewerchoices'];
const genreselectbuttons = ['#pickgenrebutton', '#excludegenrebutton'];
const actionbuttons = [].concat(coreactionbuttons, extendedactionbuttons, genreselectbuttons);

// active options

const lemmatabagoptions = ['#winnertakesall-ison', '#unlemmatized-ison', '#flatlemma-ison', '#alternates-ison'];
const trimmingoptions = ['#trimming-none', '#trimming-declined', '#trimming-conjugated'];
// datespinners and includespuria checkboxes

const datespinners = ['#edts', '#ldts'];
const extrasearchcriteria = [].concat(datespinners, ['#spuriacheckboxes']);

// infoboxes + infotables

const infoboxes = ['#genrelistcontents', '#selectionstable', '#searchlistcontents'];

// loadandsave UI

const loadandsaveslots = ['#loadslots', '#saveslots'];

// searchforms

const extrasearchform = ['#proximatesearchform'];
const lemmatasearchforms = ['#lemmatasearchform', '#proximatelemmatasearchform'];
const allextrasearchfroms = [].concat(extrasearchform, lemmatasearchforms);
const extrasearchuielements = ['#nearornot', '#termonecheckbox', '#termtwocheckbox', '#complexsearching'];

// spinners

const nonvectorspinners = ["#earliestdate", "#latestdate", "#hitlimitspinner", "#linesofcontextspinner", "#browserspinner"];

// vectors

const vectorcheckboxspans = ['#cosinedistancesentencecheckbox', '#cosinedistancelineorwordcheckbox', '#semanticvectorquerycheckbox',
    '#semanticvectornnquerycheckbox', '#tensorflowgraphcheckbox', '#sentencesimilaritycheckbox', '#topicmodelcheckbox',
    '#analogiescheckbox', '#vectortestcheckbox'];

const vectorboxes = ['#cosdistbysentence', '#cosdistbylineorword', '#semanticvectorquery', '#nearestneighborsquery',
    '#tensorflowgraph', '#sentencesimilarity', '#topicmodel', '#vectortestfunction'];

// the checkbox names can be found via: vectorhtmlforfrontpage() in vectorformatting.py
// >>> f = re.compile(r'type="checkbox" id="(.*?)"')
// >>> re.findall(f,x)

let vectoroptionarray = ['cosdistbysentence', 'cosdistbylineorword', 'semanticvectorquery',
    'nearestneighborsquery', 'tensorflowgraph', 'sentencesimilarity', 'topicmodel', 'analogyfinder'];


// collections of elements that have logical connections

const corepickui = ['#worksautocomplete', '#makeanindex', '#textofthis', '#browseto', '#authinfobutton', '#makevocablist'];
const postauthorpickui = [].concat(corepickui, coreactionbuttons);
const postbrowsepickui = [].concat(corepickui, ['#browserdialog']);
const extrauichoices = [].concat(categoryautofills);

// firstload hiding
const miscfirstloadhides = ['#browserdialog', '#helptabs', '#fewerchoicesbutton', '#lemmatizing-ison',
    '#vectorizing-ison', '#alt_upperleftbuttons', '#analogiesinputarea', '#extendsearchbutton-ispresentlyopen',
    '#vectorsearchcheckbox', '#trimmingcheckboxes', '#ldamodel-ison', '#ldasearches'];
const tohideonfirstload = [].concat(miscfirstloadhides, endpointnoticesandbuttons,
    endpointids, inputids, actionbuttons, infobuttons, infoboxes, lemmatasearchforms, extrasearchcriteria,
    lemmatabagoptions, extrasearchuielements);

