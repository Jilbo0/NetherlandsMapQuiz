// ============================================================
// View/mode switching, satellite & language toggle switches,
// language application, and the province-mode cursor label.
// Depends on: js/state.js, js/i18n.js, js/map.js
// ============================================================

// ---- Toggle switches (satellite / language) ----
// ---- Toggle switches (satellite / language) ----
function setupToggleSwitch(id, initialValue, onChange){
  const el = document.getElementById(id);
  const knob = el.querySelector('.switch-knob');
  const opts = [...el.querySelectorAll('.switch-option')];
  function render(value){
    opts.forEach(o => o.classList.toggle('selected', o.dataset.value === value));
    knob.classList.toggle('knob-right', opts[1].dataset.value === value);
  }
  opts.forEach(o => o.addEventListener('click', () => {
    if(o.dataset.value === el.dataset.currentValue) return;
    el.dataset.currentValue = o.dataset.value;
    render(o.dataset.value);
    onChange(o.dataset.value);
  }));
  el.dataset.currentValue = initialValue;
  render(initialValue);
}

// ---- Mode switching ----
document.getElementById('mode-click').addEventListener('click',()=>setMode('click'));
document.getElementById('mode-province').addEventListener('click',()=>setMode('province'));
document.getElementById('mode-list').addEventListener('click',()=>setMode('list'));
document.getElementById('mode-about').addEventListener('click',()=>setMode('about'));

function setMode(newMode){
  if(mode==='province'){
    resetProvinceLayers();
    provinceRevealed=false;provinceRevealedCorrectName=null;
    provinceWrongNames=new Set();provinceWrongTries=0;isProcessingGuess=false;
    lastProvFeedback=null;
    document.getElementById('province-feedback').classList.remove('show','correct','wrong','reveal');
    document.getElementById('province-next-btn').style.display='none';
  }
  mode=newMode;
  document.getElementById('mode-click').classList.toggle('active',mode==='click');
  document.getElementById('mode-province').classList.toggle('active',mode==='province');
  document.getElementById('mode-list').classList.toggle('active',mode==='list');
  document.getElementById('mode-about').classList.toggle('active',mode==='about');
  const isQuiz=mode==='click'||mode==='province';
  document.getElementById('quiz-view').style.display=isQuiz?'block':'none';
  document.getElementById('places-view').style.display=mode==='list'?'block':'none';
  document.getElementById('about-view').style.display=mode==='about'?'block':'none';
  if(mode==='list'){
    updateAlphaHighlight(document.getElementById('places-list'), document.getElementById('alpha-sidebar'));
  }
  document.getElementById('prompt-card').style.display=mode==='province'?'none':'block';
  document.getElementById('stats-card').style.display=mode==='province'?'none':'block';
  document.getElementById('province-stats-card').style.display=mode==='province'?'block':'none';
  document.getElementById('cursor-label').style.display='none';
  if(mode==='click'){
    document.getElementById('hint-text').textContent=t('hintClick');
    document.getElementById('prompt-eyebrow').textContent=t('promptEyebrowFind');
  }
  if(isQuiz)void nextRound();
}


// ---- Preference toggle wiring ----
// ---- Preference toggles ----
setupToggleSwitch('satellite-switch', satelliteOn?'sat':'flat', (value)=>{
  satelliteOn = value==='sat';
  try{ localStorage.setItem('plaatsen-satellite', satelliteOn?'1':'0'); }catch(e){}
  applySatellite();
});
setupToggleSwitch('lang-switch', currentLang, (value)=>{
  currentLang = value;
  try{ localStorage.setItem('plaatsen-lang', currentLang); }catch(e){}
  applyLanguage();
});

// ---- Language ----
function applyLanguage(){
  document.documentElement.lang = currentLang;
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  if(mode==='list') renderPlacesList(document.getElementById('places-search').value);
  if(lastClickResult) renderClickFeedback(lastClickResult);
  if(lastProvFeedback) showProvFeedback(lastProvFeedback.cls, lastProvFeedback.key, lastProvFeedback.arg);
}

// ---- Cursor label ----
const cursorLabel=document.getElementById('cursor-label');
const mapCard=document.querySelector('.map-card');
function updateCursorLabel(){
  if(mode!=='province'||!currentProvinceTarget||lastMX===null){cursorLabel.style.display='none';return}
  const r=mapCard.getBoundingClientRect();
  const x=lastMX-r.left,y=lastMY-r.top;
  if(x<0||y<0||x>r.width||y>r.height){cursorLabel.style.display='none';return}
  cursorLabel.style.left=`${x}px`;cursorLabel.style.top=`${y}px`;
  cursorLabel.textContent=currentProvinceTarget.name;cursorLabel.style.display='block';
}
map.getContainer().addEventListener('mousemove',(e)=>{lastMX=e.clientX;lastMY=e.clientY;updateCursorLabel()});
map.getContainer().addEventListener('mouseleave',()=>{lastMX=null;lastMY=null;cursorLabel.style.display='none'});
