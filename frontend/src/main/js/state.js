// ============================================================
// Shared application state.
// Every other script reads/writes these globals. Load this file
// before any other /js file (except data/nl-geo.js and i18n.js,
// which have no dependency on state).
// ============================================================

// ---- State ----
let mode = "click";
let allPlaces = [];
let currentPlace = null;
let guessMarker = null, answerMarker = null, answerLine = null;
let roundActive = true;
let sessionRounds = 0, sessionScore = 0;

// Province mode
let currentProvinceTarget = null;
let isProcessingGuess = false;
let provinceWrongTries = 0;
let provinceWrongNames = new Set();
let provinceRevealed = false;
let provinceRevealedCorrectName = null;
let provinceLayers = {};
let provinceStatRounds = 0, provinceStatCorrect = 0, provinceStatFirstTry = 0;

// Locator
let locatorMap = null, locatorMarker = null, locatorOutlineLayer = null, locatorSatelliteLayer = null, locatorSatelliteMask = null;
let currentAlphaHighlight = null;

// Preferences
let currentLang = (function(){ try{ return localStorage.getItem('plaatsen-lang') || 'en'; }catch(e){ return 'en'; } })();
let satelliteOn = (function(){ try{ return localStorage.getItem('plaatsen-satellite') === '1'; }catch(e){ return false; } })();
let lastClickResult = null;
let lastProvFeedback = null;

// ---- Province layer styles ----
const PROV_DEFAULT = {fillOpacity:0,color:'#3F5C45',weight:1,opacity:.55,dashArray:'3 3'};
const PROV_HOVER   = {fillOpacity:.18,fillColor:'#F3EEE2',color:'#3F5C45',weight:1.5,opacity:.8,dashArray:'3 3'};
const PROV_WRONG   = {fillOpacity:.35,fillColor:'#C1572D',color:'#99431F',weight:1.5,opacity:.9,dashArray:'3 3'};
const PROV_CORRECT = {fillOpacity:.45,fillColor:'#4C7A52',color:'#2E4F32',weight:1.5,opacity:.9,dashArray:'3 3'};
const PROV_REVEAL  = {fillOpacity:.45,fillColor:'#4C7A52',color:'#2E4F32',weight:2,opacity:1,dashArray:null};

// ---- Cursor-label pointer tracking ----
let lastMX=null,lastMY=null;

// ---- Places-list scroll/highlight tracking ----
let currentHighlight=null;
let isJumping = false;
