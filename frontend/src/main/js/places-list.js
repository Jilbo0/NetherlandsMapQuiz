// ============================================================
// The "Places list" tab (searchable, A-Z grouped list with a
// jump sidebar) and the locator modal it opens.
// Depends on: js/state.js, js/i18n.js, js/map.js
// ============================================================
// noinspection TypeScriptUMDGlobal,JSUnresolvedReference,JSUndeclaredVariable

// ---- Places list ----

function updateAlphaHighlight(container, sidebar){
  const headers=[...container.querySelectorAll('[data-letter-anchor]')];
  const containerTop=container.getBoundingClientRect().top;

  let current=headers[0]||null;
  for(const h of headers){
    if(h.getBoundingClientRect().top-containerTop<=4){
      current=h;
    } else {
      break;
    }
  }

  const l=current?current.dataset.letterAnchor:null;
  if(currentHighlight)currentHighlight.classList.remove('active');
  const btn=l?sidebar.querySelector(`[data-letter="${l}"]`):null;
  if(btn){btn.classList.add('active');currentHighlight=btn}
}

function renderPlacesList(filter){
  const container=document.getElementById('places-list');
  const countEl=document.getElementById('places-count');
  const q=(filter||'').toLowerCase().trim();
  const filtered=q?allPlaces.filter(p=>p.name.toLowerCase().includes(q)):allPlaces;
  countEl.textContent=t('placesCount',filtered.length);
  if(filtered.length===0){container.innerHTML=`<div class="places-list-empty">${t('noPlacesFound')}</div>`;document.getElementById('alpha-sidebar').innerHTML='';return}

  const groups={};
  for(const p of filtered){const l=p.name[0].toUpperCase();if(!groups[l])groups[l]=[];groups[l].push(p)}
  const letters=Object.keys(groups).sort();

  const sidebar=document.getElementById('alpha-sidebar');
  sidebar.innerHTML='';

  for(const l of letters){
    const btn=document.createElement('div');
    btn.className='alpha-letter';btn.textContent=l;btn.dataset.letter=l;
    btn.addEventListener('click', () => {
      // 1. Find the FIRST item in the group, not the header.
      // The header is at the top of the group; finding the first item
      // gives us a stable coordinate that isn't currently 'stuck'.
      const header = container.querySelector(`[data-letter-anchor="${l}"]`);
      const firstItem = header ? header.nextElementSibling : null;

      if (!firstItem) return;

      isJumping = true;

      // 2. Scroll to the item's position minus a small buffer for the header height.
      // This ensures the header sits perfectly at the top.
      const headerHeight = header.offsetHeight;
      const target = firstItem.offsetTop - headerHeight;

      container.scrollTo({
        top: target,
        behavior: 'auto'
      });

      // 3. Update UI
      if (currentHighlight) currentHighlight.classList.remove('active');
      btn.classList.add('active');
      currentHighlight = btn;

      setTimeout(() => { isJumping = false; }, 100);
    });
    sidebar.appendChild(btn);
  }

  const frag=document.createDocumentFragment();
  for(const l of letters){
    const h=document.createElement('div');
    h.className='letter-group-header';h.textContent=l;h.dataset.letterAnchor=l;
    frag.appendChild(h);
    for(const p of groups[l]){
      const row=document.createElement('div');row.className='places-list-item';
      row.innerHTML=`<span class="place-name">${p.name}</span><span class="place-province">${p.province||'—'}</span><button>${t('showBtn')}</button>`;
      row.querySelector('button').addEventListener('click',()=>showLocator(p));
      frag.appendChild(row);
    }
  }
  container.innerHTML='';container.appendChild(frag);

  let ticking=false;
  container.onscroll = () => {
    if (isJumping) return; // Ignore scroll updates while we are jumping
    if (!ticking) {
      requestAnimationFrame(() => {
        updateAlphaHighlight(container, sidebar);
        ticking = false;
      });
      ticking = true;
    }
  };

  currentHighlight=null;
  updateAlphaHighlight(container,sidebar); // set initial state
}

document.getElementById('places-search').addEventListener('input',(e)=>renderPlacesList(e.target.value));

// ---- Locator ----
function showLocator(place){
  document.getElementById('locator-name').textContent=place.name;
  document.getElementById('locator-province').textContent=place.province||'';
  document.getElementById('locator-overlay').classList.add('show');
  if(!locatorMap){
    locatorMap=L.map('locator-map',{center:[52.2,5.4],zoom:8,zoomControl:true,attributionControl:false});
    locatorSatelliteMask=makeSatelliteMask().addTo(locatorMap);
    // noinspection JSUnresolvedReference,TypeScriptUMDGlobal
    locatorOutlineLayer=L.geoJSON(NL_OUTLINE,{style:{fillColor:'#6B9E73',fillOpacity:1,color:'#3F5C45',weight:1.5}}).addTo(locatorMap);
    L.geoJSON(NL_PROVINCES,{style:{fillOpacity:0,color:'#3F5C45',weight:1,dashArray:'4,4'}}).addTo(locatorMap);
    applySatellite();
  }
  fetch(`/place/${place.id}`)
    .then(r=>r.ok?r.json():Promise.reject(r.status))
    .then(data=>{
      if(locatorMarker)locatorMap.removeLayer(locatorMarker);
      locatorMarker=L.circleMarker([data.lat,data.lng],{radius:8,color:'#2B3A4A',weight:2,fillColor:'#C1572D',fillOpacity:.9}).addTo(locatorMap);
      setTimeout(()=>{
        locatorMap.invalidateSize();
        locatorMap.setView([data.lat,data.lng],7);
      },100);
      setTimeout(()=>locatorMap.invalidateSize(),100);
    })
    .catch(err=>{showStatus(t("locatorLoadError", place.name));console.error(err)});
}
function closeLocator(){document.getElementById('locator-overlay').classList.remove('show')}
document.getElementById('locator-close').addEventListener('click',closeLocator);
document.getElementById('locator-overlay').addEventListener('click',(e)=>{if(e.target===document.getElementById('locator-overlay'))closeLocator()});
