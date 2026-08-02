// ============================================================
// Game logic: loading places, click-mode rounds, province-mode
// rounds, guess handling, scoring, and session stats.
// Depends on: js/state.js, js/i18n.js, js/map.js, js/ui.js
// (js/ui.js must load first — nextProvinceRound() calls
// updateCursorLabel(), which lives in ui.js)
// ============================================================
// noinspection TypeScriptUMDGlobal,ExceptionCaughtLocallyJS,JSUndeclaredVariable,JSValidateTypes,ES6MissingAwait,JSUnresolvedReference

// ---- Data ----
// ---- Data ----
async function loadPlaces(){
  try{
    const r=await fetch(`/places`);
    if(!r.ok)throw new Error(`HTTP ${r.status}`);
    allPlaces=await r.json();
    hideStatus();
  }catch(e){
    showStatus(t("backendError"));
    console.error(e);
  }
}

// ---- Round flow ----
async function nextRound(){
  clearMapMarkers();
  lastClickResult=null;
  document.getElementById('feedback').classList.remove('show','correct','close','wrong');
  document.getElementById('next-btn').style.display='none';
  roundActive=true;
  if(mode==='click'){
    if(allPlaces.length===0){await loadPlaces()}
    if(allPlaces.length===0)return;
    currentPlace=allPlaces[Math.floor(Math.random()*allPlaces.length)];
    document.getElementById('prompt-name').removeAttribute('data-i18n');
    document.getElementById('prompt-name').textContent=currentPlace.name;
    document.getElementById('prompt-province').textContent='';
  }else if(mode==='province'){
    await nextProvinceRound();
  }
}

async function nextProvinceRound(){
  isProcessingGuess=false;roundActive=true;
  resetProvinceLayers();
  provinceWrongTries=0;provinceWrongNames=new Set();
  provinceRevealed=false;provinceRevealedCorrectName=null;
  lastProvFeedback=null;
  document.getElementById('province-feedback').classList.remove('show','correct','wrong','reveal');
  document.getElementById('province-next-btn').style.display='none';
  try{
    const r=await fetch(`/round/province-target`);
    if(!r.ok)throw new Error(`HTTP ${r.status}`);
    currentProvinceTarget=await r.json();
    hideStatus();
    updateCursorLabel();
  }catch(e){
    showStatus(t("backendError"));
    console.error(e);
  }
}

// ---- Click mode ----
function renderClickFeedback(res){
  const el=document.getElementById('feedback');
  el.classList.remove('correct','close','wrong');
  let cls=res.score>=4000?'correct':res.score>=1500?'close':'wrong';
  el.classList.add(cls,'show');
  const provLine=res.clickedProvince?t('feedbackClickedProvince',res.clickedProvince):t('feedbackClickedOutside');
  el.innerHTML=`<div class="score-row"><span class="big">${res.score}</span><span class="label">${t('feedbackPoints')}</span></div><div>${t('feedbackAway',res.correctName,res.distanceKm)}</div><div style="margin-top:4px">${provLine}</div>`;
}
map.on('click',async(e)=>{
  if(mode!=='click'||!roundActive||!currentPlace)return;
  roundActive=false;
  const{lat,lng}=e.latlng;
  if(guessMarker)map.removeLayer(guessMarker);
  guessMarker=L.circleMarker([lat,lng],{radius:7,color:'#2B3A4A',weight:2,fillColor:'#C1572D',fillOpacity:.85}).addTo(map);
  try{
    const r=await fetch(`/guess/click`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({placeId:currentPlace.id,guessLat:lat,guessLng:lng})});
    if(!r.ok)throw new Error(`HTTP ${r.status}`);
    const res=await r.json();
    answerMarker=L.circleMarker([res.correctLat,res.correctLng],{radius:7,color:'#2B3A4A',weight:2,fillColor:'#F3EEE2',fillOpacity:.95}).addTo(map);
    answerLine=L.polyline([[lat,lng],[res.correctLat,res.correctLng]],{color:'#2B3A4A',weight:1.5,dashArray:'4 5',opacity:.6}).addTo(map);
    lastClickResult=res;
    renderClickFeedback(res);
    sessionRounds++;sessionScore+=res.score;updateStats();
    document.getElementById('next-btn').style.display='inline-block';
  }catch(err){
    showStatus(t("backendError"));
    console.error(err);roundActive=true;
  }
});

// ---- Province mode guess ----
async function handleProvinceClick(name){
  if(!roundActive||isProcessingGuess||!currentProvinceTarget)return;
  if(provinceRevealed){if(name===provinceRevealedCorrectName)nextProvinceRound();return}
  if(provinceWrongNames.has(name))return;
  isProcessingGuess=true;
  try{
    const r=await fetch(`/guess/province`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({placeId:currentProvinceTarget.placeId,guessedProvince:name})});
    if(!r.ok)throw new Error(`HTTP ${r.status}`);
    const res=await r.json();hideStatus();
    if(res.isCorrect){
      provinceStatRounds++;provinceStatCorrect++;
      if(provinceWrongTries===0)provinceStatFirstTry++;
      updateProvinceStats();
      provinceLayers[name]&&provinceLayers[name].setStyle(PROV_CORRECT);
      showProvFeedback('correct','provFeedbackCorrect',res.correctProvince);
      roundActive=false;isProcessingGuess=false;
      setTimeout(()=>nextProvinceRound(),700);
    }else{
      provinceWrongTries++;provinceWrongNames.add(name);
      provinceLayers[name]&&provinceLayers[name].setStyle(PROV_WRONG);
      if(provinceWrongTries>=3){
        provinceRevealed=true;provinceRevealedCorrectName=res.correctProvince;
        provinceStatRounds++;updateProvinceStats();
        provinceLayers[res.correctProvince]&&provinceLayers[res.correctProvince].setStyle(PROV_REVEAL);
        showProvFeedback('reveal','provFeedbackReveal',res.correctProvince);
        document.getElementById('province-next-btn').style.display='inline-block';
      }else{
        showProvFeedback('wrong','provFeedbackWrong');
      }
    }
  }catch(err){
    showStatus(t("backendError"));
    console.error(err);
  }finally{isProcessingGuess=false}
}

function showProvFeedback(cls,key,arg){
  lastProvFeedback={cls,key,arg};
  const el=document.getElementById('province-feedback');
  el.classList.remove('correct','wrong','reveal');
  el.classList.add(cls,'show');
  el.textContent=t(key,arg);
}
function updateProvinceStats(){
  document.getElementById('province-stat-rounds').textContent=provinceStatRounds;
  document.getElementById('province-stat-correct').textContent=provinceStatCorrect;
  document.getElementById('province-stat-firsttry').textContent=provinceStatFirstTry;
}
document.getElementById('province-next-btn').addEventListener('click',nextProvinceRound);

// ---- Stats ----
function updateStats(){
  document.getElementById('stat-rounds').textContent=sessionRounds;
  document.getElementById('stat-score').textContent=sessionScore;
  document.getElementById('stat-avg').textContent=sessionRounds>0?Math.round(sessionScore/sessionRounds):'—';
}
document.getElementById('next-btn').addEventListener('click',nextRound);
