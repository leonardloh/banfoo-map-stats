// Photo Preloader — keeps the next two photos warm so the runtime never
// stalls on a cold image fetch. Pure module: no DOM access beyond the
// injected `imageFactory` (defaults to `new Image()` in the browser).
export function createPhotoPreloader({
  urls,
  imageFactory = () => new Image(),
}) {
  // Tracks URLs we've already started loading. Stays set after onload too,
  // so completed images don't get re-requested.
  const requested = new Set();
  // URLs that have fired onload — ready for instant display.
  const ready = new Set();

  function preloadAround(index) {
    for (let offset = 0; offset < 3; offset++) {
      const i = index + offset;
      if (i >= urls.length) continue;
      const url = urls[i];
      if (requested.has(url)) continue;
      requested.add(url);
      const img = imageFactory();
      img.onload = () => { ready.add(url); };
      img.src = url;
    }
  }

  function isReady(url) {
    return ready.has(url);
  }

  return {
    preloadAround,
    isReady,
  };
}
