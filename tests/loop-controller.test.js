import { describe, it, expect, beforeEach } from 'vitest';
import { createLoopController } from '../presentation/loop-controller.js';

// Default config used across most tests. Individual tests override as needed.
const DEFAULTS = {
  regions: ['penang', 'selangor', 'banFoo', 'bw'],
  photosPerRegion: 12,
  openingHoldMs: 3000,
  flyDurationMs: 2500,
  photoDurationMs: 4000,
};

function makeRecorder() {
  const events = [];
  return {
    events,
    onEvent: (e) => events.push(e),
  };
}

describe('loop controller — start', () => {
  it('emits fly-to-overview immediately on start', () => {
    const rec = makeRecorder();
    const ctrl = createLoopController({ ...DEFAULTS, onEvent: rec.onEvent });
    ctrl.start(0);
    expect(rec.events).toEqual([{ type: 'fly-to-overview', holdMs: 3000 }]);
  });

  it('advances to fly-to-region penang after opening hold elapses', () => {
    const rec = makeRecorder();
    const ctrl = createLoopController({ ...DEFAULTS, onEvent: rec.onEvent });
    ctrl.start(0);
    // Just before the hold elapses — no new event.
    ctrl.tick(2999);
    expect(rec.events).toHaveLength(1);
    // At the boundary — advance.
    ctrl.tick(3000);
    expect(rec.events[1]).toEqual({ type: 'fly-to-region', regionId: 'penang' });
  });

  it('advances to show-photo 0 after fly duration elapses', () => {
    const rec = makeRecorder();
    const ctrl = createLoopController({ ...DEFAULTS, onEvent: rec.onEvent });
    ctrl.start(0);
    ctrl.tick(3000); // → fly-to-region penang
    ctrl.tick(3000 + 2500); // → show-photo penang, 0
    expect(rec.events[2]).toEqual({
      type: 'show-photo',
      regionId: 'penang',
      photoIndex: 0,
    });
  });

  it('advances to show-photo 1 after one photo duration', () => {
    const rec = makeRecorder();
    const ctrl = createLoopController({ ...DEFAULTS, onEvent: rec.onEvent });
    ctrl.start(0);
    ctrl.tick(3000);
    ctrl.tick(5500); // show-photo 0
    ctrl.tick(5500 + 4000); // show-photo 1
    expect(rec.events[3]).toEqual({
      type: 'show-photo',
      regionId: 'penang',
      photoIndex: 1,
    });
  });
});

describe('loop controller — region & photo progression', () => {
  it('emits exactly 12 show-photo events for a region before moving on', () => {
    const rec = makeRecorder();
    const ctrl = createLoopController({ ...DEFAULTS, onEvent: rec.onEvent });
    ctrl.start(0);
    let t = 0;
    t += 3000; ctrl.tick(t); // fly-to-region penang
    t += 2500; ctrl.tick(t); // show-photo 0
    for (let i = 1; i < 12; i++) {
      t += 4000; ctrl.tick(t);
    }
    // One more advance after the 12th photo — should be fly-to-region selangor.
    t += 4000; ctrl.tick(t);

    const penangPhotos = rec.events.filter(
      (e) => e.type === 'show-photo' && e.regionId === 'penang'
    );
    expect(penangPhotos).toHaveLength(12);
    expect(penangPhotos.map((e) => e.photoIndex)).toEqual(
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
    );
    expect(rec.events.at(-1)).toEqual({
      type: 'fly-to-region',
      regionId: 'selangor',
    });
  });

  it('cycles regions: penang → selangor → banFoo → bw → overview → penang', () => {
    const rec = makeRecorder();
    const ctrl = createLoopController({ ...DEFAULTS, onEvent: rec.onEvent });
    ctrl.start(0);

    // Drive enough ticks to complete one full loop and start the next.
    // Step durations are clear; we simulate by ticking with the cumulative
    // time precisely at each boundary.
    let t = 0;
    function step(ms) { t += ms; ctrl.tick(t); }

    step(3000); // → fly-to-region penang
    for (const _ of [0, 1]) {
      step(2500); // → show-photo 0
      for (let i = 1; i < 12; i++) step(4000);
      step(4000); // → next phase (fly-to-region OR chapter-overview)
    }
    // After two regions we should be at fly-to-region banFoo.

    const regionEvents = rec.events.filter(
      (e) => e.type === 'fly-to-region' || e.type === 'fly-to-overview'
    );
    // Drive the rest of the loop to confirm the order including loop-back.
    function flyAndPhotos() {
      step(2500); // show-photo 0
      for (let i = 1; i < 12; i++) step(4000);
      step(4000); // next fly
    }
    flyAndPhotos(); // banFoo done → fly to bw
    flyAndPhotos(); // bw done → chapter-overview
    step(2500); // overview hold elapses → fly-to-region penang (loop)

    const transitions = rec.events
      .filter((e) => e.type === 'fly-to-region' || e.type === 'fly-to-overview')
      .map((e) => e.type === 'fly-to-region' ? e.regionId : 'OVERVIEW');

    expect(transitions).toEqual([
      'OVERVIEW',  // opening hold
      'penang',
      'selangor',
      'banFoo',
      'bw',
      'OVERVIEW',  // chapter break
      'penang',    // loop back
    ]);
  });
});

describe('loop controller — post-fly region hold', () => {
  it('with postFlyHoldMs set, holds before the first photo of a region', () => {
    const rec = makeRecorder();
    const ctrl = createLoopController({
      ...DEFAULTS,
      postFlyHoldMs: 3000,
      onEvent: rec.onEvent,
    });
    ctrl.start(0);
    ctrl.tick(3000); // → fly-to-region penang
    expect(rec.events.at(-1)).toEqual({ type: 'fly-to-region', regionId: 'penang' });

    // Fly duration elapses, but we should NOT see show-photo yet — the hold runs.
    ctrl.tick(3000 + 2500);
    expect(rec.events.at(-1)).toEqual({ type: 'fly-to-region', regionId: 'penang' });

    // Just before the hold elapses — still no show-photo.
    ctrl.tick(3000 + 2500 + 2999);
    expect(rec.events.at(-1)).toEqual({ type: 'fly-to-region', regionId: 'penang' });

    // Hold elapses → first photo of penang fires.
    ctrl.tick(3000 + 2500 + 3000);
    expect(rec.events.at(-1)).toEqual({
      type: 'show-photo',
      regionId: 'penang',
      photoIndex: 0,
    });
  });

  it('hold applies on every region transition, not just the first', () => {
    const rec = makeRecorder();
    const ctrl = createLoopController({
      ...DEFAULTS,
      postFlyHoldMs: 3000,
      onEvent: rec.onEvent,
    });
    ctrl.start(0);
    let t = 0;
    function step(ms) { t += ms; ctrl.tick(t); }
    step(3000);           // → fly-to-region penang
    step(2500);           // → region-hold (no event)
    step(3000);           // → show-photo penang 0
    for (let i = 1; i < 12; i++) step(4000); // photos 1..11
    step(4000);           // → fly-to-region selangor
    expect(rec.events.at(-1)).toEqual({ type: 'fly-to-region', regionId: 'selangor' });
    step(2500);           // hold — still last event is fly-to-region
    expect(rec.events.at(-1)).toEqual({ type: 'fly-to-region', regionId: 'selangor' });
    step(3000);           // → show-photo selangor 0
    expect(rec.events.at(-1)).toEqual({
      type: 'show-photo',
      regionId: 'selangor',
      photoIndex: 0,
    });
  });

  it('defaults postFlyHoldMs to 0 so omitting it preserves prior timing', () => {
    const rec = makeRecorder();
    const ctrl = createLoopController({ ...DEFAULTS, onEvent: rec.onEvent });
    ctrl.start(0);
    ctrl.tick(3000);
    ctrl.tick(5500); // fly + 0ms hold → show-photo immediately
    expect(rec.events.at(-1)).toEqual({
      type: 'show-photo',
      regionId: 'penang',
      photoIndex: 0,
    });
  });
});

describe('loop controller — error and stop', () => {
  it('photoErrored short-circuits the current photo timer', () => {
    const rec = makeRecorder();
    const ctrl = createLoopController({ ...DEFAULTS, onEvent: rec.onEvent });
    ctrl.start(0);
    ctrl.tick(3000); // fly-to-region penang
    ctrl.tick(5500); // show-photo 0
    // Photo 0 just started; without error it'd take 4000ms.
    ctrl.photoErrored();
    ctrl.tick(5501); // advances immediately
    expect(rec.events.at(-1)).toEqual({
      type: 'show-photo',
      regionId: 'penang',
      photoIndex: 1,
    });
  });

  it('stop() emits stopped and ignores further ticks', () => {
    const rec = makeRecorder();
    const ctrl = createLoopController({ ...DEFAULTS, onEvent: rec.onEvent });
    ctrl.start(0);
    ctrl.tick(3000); // fly-to-region penang
    ctrl.stop();
    expect(rec.events.at(-1)).toEqual({ type: 'stopped' });
    const countBefore = rec.events.length;
    ctrl.tick(10000);
    ctrl.tick(20000);
    expect(rec.events).toHaveLength(countBefore);
  });
});
