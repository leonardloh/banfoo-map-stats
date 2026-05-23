// Pure state-machine that drives Presentation Mode.
// No DOM, no Leaflet, no timers — the host wires its own clock via tick(now).
//
// Phases (per loop):
//   1. opening hold on Overview     — openingHoldMs (first time only)
//   2. for each region in order:
//        a. fly-to-region            — flyDurationMs
//        b. region-hold              — postFlyHoldMs (map sits crisp at arrival)
//        c. show-photo × photosPerRegion — photoDurationMs each
//   3. fly-to-overview (chapter break) — flyDurationMs, then loop back to 2a
export function createLoopController({
  regions,
  photosPerRegion,
  openingHoldMs,
  flyDurationMs,
  postFlyHoldMs = 0,
  photoDurationMs,
  onEvent,
}) {
  // State: 'idle' | 'opening' | 'fly-region' | 'region-hold' | 'photo' | 'chapter-overview' | 'stopped'
  let state = 'idle';
  let phaseStart = 0;       // when current phase started
  let phaseDuration = 0;    // ms remaining for current phase
  let regionIndex = 0;
  let photoIndex = 0;

  function emit(event) {
    onEvent(event);
  }

  function enterOpening(now) {
    state = 'opening';
    phaseStart = now;
    phaseDuration = openingHoldMs;
    emit({ type: 'fly-to-overview', holdMs: openingHoldMs });
  }

  function enterFlyRegion(now) {
    state = 'fly-region';
    phaseStart = now;
    phaseDuration = flyDurationMs;
    emit({ type: 'fly-to-region', regionId: regions[regionIndex] });
  }

  function enterRegionHold(now) {
    state = 'region-hold';
    phaseStart = now;
    phaseDuration = postFlyHoldMs;
    // No event — the map is already at the destination from fly-to-region.
    // The host keeps the photos-active class off (no blur, no photo overlay)
    // for the duration of this hold, then receives show-photo next.
  }

  function enterPhoto(now) {
    state = 'photo';
    phaseStart = now;
    phaseDuration = photoDurationMs;
    emit({
      type: 'show-photo',
      regionId: regions[regionIndex],
      photoIndex,
    });
  }

  function enterChapterOverview(now) {
    state = 'chapter-overview';
    phaseStart = now;
    phaseDuration = flyDurationMs;
    emit({ type: 'fly-to-overview', holdMs: flyDurationMs });
  }

  function advance(now) {
    if (state === 'opening') {
      regionIndex = 0;
      enterFlyRegion(now);
    } else if (state === 'fly-region') {
      photoIndex = 0;
      if (postFlyHoldMs > 0) enterRegionHold(now);
      else enterPhoto(now);
    } else if (state === 'region-hold') {
      enterPhoto(now);
    } else if (state === 'photo') {
      photoIndex += 1;
      if (photoIndex < photosPerRegion) {
        enterPhoto(now);
      } else {
        regionIndex += 1;
        if (regionIndex < regions.length) {
          enterFlyRegion(now);
        } else {
          enterChapterOverview(now);
        }
      }
    } else if (state === 'chapter-overview') {
      regionIndex = 0;
      enterFlyRegion(now);
    }
  }

  return {
    start(now) {
      enterOpening(now);
    },
    tick(now) {
      if (state === 'stopped' || state === 'idle') return;
      if (now - phaseStart >= phaseDuration) {
        advance(now);
      }
    },
    stop() {
      if (state === 'stopped') return;
      state = 'stopped';
      emit({ type: 'stopped' });
    },
    photoErrored() {
      if (state !== 'photo') return;
      // Short-circuit: next tick should advance regardless of remaining time.
      phaseDuration = 0;
    },
  };
}
