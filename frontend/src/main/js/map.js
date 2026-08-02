// ============================================================
// Leaflet map setup: the main quiz map, the NL-only satellite
// mask, the province layer, and satellite-toggle logic.
// Depends on: js/data/nl-geo.js, js/state.js
// ============================================================
// noinspection TypeScriptUMDGlobal,JSUnresolvedReference

// ---- Map init ----
// maxBoundsViscosity:1 makes the bounds a hard wall instead of an elastic
// band. Without it, Leaflet lets you drag the view past maxBounds and only
// snaps back once you release the mouse — during that overdrag you can pan
// far enough for the world outside the satellite mask to become visible.
// A viscosity of 1 stops the drag right at the boundary, so the mask never
// needs to cover anything beyond what's already rendered.
const MAX_BOUNDS = [[50.0,2.5],[54.5,8.0]];
const map = L.map('map',{center:[52.2,5.4],zoom:8,minZoom:7,maxZoom:12,maxBounds:MAX_BOUNDS,maxBoundsViscosity:1.0,zoomControl:true,attributionControl:false});
const SATELLITE_TILE_URL = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
function makeSatelliteLayer(){ return L.tileLayer(SATELLITE_TILE_URL,{maxZoom:19,attribution:''}); }
const mainSatelliteLayer = makeSatelliteLayer();
// Mask that hides satellite imagery outside the Netherlands, using the same
// outline shape as the flat view so the country border stays identical.
//
// The outer ring used to span the entire globe. That works at low zoom, but
// at high zoom the polygon's pixel size becomes enormous (1M+ px wide), and
// Leaflet doesn't fully recompute vector paths while you're actively
// dragging. It just shifts the already-drawn shape with a cheap CSS
// transform, then does a real redraw once you release the mouse. A
// planet-sized path can't reliably keep up with that during a fast/zoomed-in
// drag, so a sliver of unmasked map could flash through until the
// release-triggered redraw caught up.
//
// Since maxBounds + maxBoundsViscosity already make it physically impossible
// to pan outside a small box around the Netherlands, the mask only needs to
// cover that box plus a generous buffer — not the whole world. A modestly
// sized polygon redraws fast enough to track the drag in real time.
const MASK_PADDING_DEG = 15; // degrees of buffer beyond maxBounds, in every direction
const WORLD_MASK_RING = [
  [MAX_BOUNDS[0][0]-MASK_PADDING_DEG, MAX_BOUNDS[0][1]-MASK_PADDING_DEG],
  [MAX_BOUNDS[1][0]+MASK_PADDING_DEG, MAX_BOUNDS[0][1]-MASK_PADDING_DEG],
  [MAX_BOUNDS[1][0]+MASK_PADDING_DEG, MAX_BOUNDS[1][1]+MASK_PADDING_DEG],
  [MAX_BOUNDS[0][0]-MASK_PADDING_DEG, MAX_BOUNDS[1][1]+MASK_PADDING_DEG],
];
function extractCountryHoleRings(geojson){
  const rings = [];
  geojson.features.forEach(f=>{
    const geom = f.geometry;
    const polys = geom.type==='MultiPolygon' ? geom.coordinates : [geom.coordinates];
    polys.forEach(poly=>{ rings.push(poly[0].map(([lng,lat])=>[lat,lng])); });
  });
  return rings;
}
const COUNTRY_HOLE_RINGS = extractCountryHoleRings(NL_OUTLINE);
function makeSatelliteMask(){
  return L.polygon([WORLD_MASK_RING, ...COUNTRY_HOLE_RINGS], {stroke:false,fillColor:'#CFE0DC',fillOpacity:0,interactive:false});
}
const mainSatelliteMask = makeSatelliteMask().addTo(map);
const outlineLayer = L.geoJSON(NL_OUTLINE,{style:{fillColor:'#6B9E73',fillOpacity:1,color:'#3F5C45',weight:1.5}}).addTo(map);

L.geoJSON(NL_PROVINCES,{
  style:PROV_DEFAULT,
  onEachFeature:(feature,layer)=>{
    const name=feature.properties.name;
    provinceLayers[name]=layer;
    function resting(n){
      if(provinceRevealed&&n===provinceRevealedCorrectName)return PROV_REVEAL;
      if(provinceWrongNames.has(n))return PROV_WRONG;
      return PROV_DEFAULT;
    }
    layer.on('mouseover',()=>{
      if(mode!=='province'||!roundActive)return;
      if(provinceWrongNames.has(name))return;
      if(provinceRevealed&&name===provinceRevealedCorrectName)return;
      layer.setStyle(PROV_HOVER);
    });
    layer.on('mouseout',()=>{
      if(mode!=='province')return;
      layer.setStyle(resting(name));
    });
    layer.on('click',(e)=>{
      if(mode!=='province'||!roundActive)return;
      L.DomEvent.stopPropagation(e);
      void handleProvinceClick(name); // fire-and-forget: it handles its own errors internally
    });
  }
}).addTo(map);

// ---- Helpers ----
function showStatus(msg){const e=document.getElementById('status-banner');e.textContent=msg;e.classList.add('show')}
function hideStatus(){document.getElementById('status-banner').classList.remove('show')}
function clearMapMarkers(){
  if(guessMarker){map.removeLayer(guessMarker);guessMarker=null}
  if(answerMarker){map.removeLayer(answerMarker);answerMarker=null}
  if(answerLine){map.removeLayer(answerLine);answerLine=null}
}
function resetProvinceLayers(){Object.values(provinceLayers).forEach(l=>l.setStyle(PROV_DEFAULT))}

// ---- Satellite toggle ----
function applySatellite(){
  if(satelliteOn){
    if(!map.hasLayer(mainSatelliteLayer)) mainSatelliteLayer.addTo(map);
  }else if(map.hasLayer(mainSatelliteLayer)){
    map.removeLayer(mainSatelliteLayer);
  }
  mainSatelliteMask.setStyle({fillOpacity: satelliteOn?1:0});
  outlineLayer.setStyle({fillOpacity: satelliteOn?0:1});

  if(locatorMap && locatorOutlineLayer){
    if(satelliteOn){
      if(!locatorSatelliteLayer) locatorSatelliteLayer = makeSatelliteLayer();
      if(!locatorMap.hasLayer(locatorSatelliteLayer)) locatorSatelliteLayer.addTo(locatorMap);
    }else if(locatorSatelliteLayer && locatorMap.hasLayer(locatorSatelliteLayer)){
      locatorMap.removeLayer(locatorSatelliteLayer);
    }
    if(locatorSatelliteMask) locatorSatelliteMask.setStyle({fillOpacity: satelliteOn?1:0});
    locatorOutlineLayer.setStyle({fillOpacity: satelliteOn?0:1});
  }
}