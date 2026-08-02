// ============================================================
// Boot sequence. Loads last, after every other script has
// defined its functions and wired up its own event listeners.
// ============================================================

// Apply saved preferences (satellite/language) now that map.js
// and ui.js have both finished defining applySatellite/applyLanguage.
applySatellite();
applyLanguage();

// ---- Boot ----
(async function init(){
  await loadPlaces();
  renderPlacesList('');
  await nextRound();
})();
