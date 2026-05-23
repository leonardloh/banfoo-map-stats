import { describe, it, expect } from 'vitest';
import { createPhotoPreloader } from '../presentation/photo-preloader.js';

// Fake Image: records src, exposes triggerLoad/triggerError so tests drive
// the lifecycle without real network I/O.
class FakeImage {
  constructor() {
    this.src = '';
    this.onload = null;
    this.onerror = null;
  }
  triggerLoad() { if (this.onload) this.onload(); }
  triggerError() { if (this.onerror) this.onerror(); }
}

function makeFactory() {
  const created = [];
  const factory = () => {
    const img = new FakeImage();
    created.push(img);
    return img;
  };
  return { factory, created };
}

const URLS = Array.from({ length: 48 }, (_, i) => `https://example.test/img${i}.jpg`);

describe('photo preloader — preloadAround', () => {
  it('preloadAround(0) requests 3 images (slots 0, 1, 2)', () => {
    const { factory, created } = makeFactory();
    const pre = createPhotoPreloader({ urls: URLS, imageFactory: factory });
    pre.preloadAround(0);
    expect(created).toHaveLength(3);
    expect(created.map((i) => i.src)).toEqual([URLS[0], URLS[1], URLS[2]]);
  });

  it('preloadAround(1) after preloadAround(0) only requests slot 3 (de-dupes 1 and 2)', () => {
    const { factory, created } = makeFactory();
    const pre = createPhotoPreloader({ urls: URLS, imageFactory: factory });
    pre.preloadAround(0);
    pre.preloadAround(1);
    expect(created).toHaveLength(4);
    expect(created[3].src).toBe(URLS[3]);
  });

  it('preloadAround(0) called twice does not double-request', () => {
    const { factory, created } = makeFactory();
    const pre = createPhotoPreloader({ urls: URLS, imageFactory: factory });
    pre.preloadAround(0);
    pre.preloadAround(0);
    expect(created).toHaveLength(3);
  });

  it('preloadAround with out-of-range index does not throw and creates 0 images', () => {
    const { factory, created } = makeFactory();
    const pre = createPhotoPreloader({ urls: URLS, imageFactory: factory });
    expect(() => pre.preloadAround(URLS.length + 5)).not.toThrow();
    expect(created).toHaveLength(0);
  });

  it('preloadAround near end of list preloads only the in-range slots', () => {
    const { factory, created } = makeFactory();
    const pre = createPhotoPreloader({ urls: URLS, imageFactory: factory });
    expect(() => pre.preloadAround(URLS.length - 1)).not.toThrow();
    expect(created).toHaveLength(1);
    expect(created[0].src).toBe(URLS[URLS.length - 1]);
  });
});

describe('photo preloader — isReady', () => {
  it('isReady returns false before the image fires onload', () => {
    const { factory } = makeFactory();
    const pre = createPhotoPreloader({ urls: URLS, imageFactory: factory });
    pre.preloadAround(0);
    expect(pre.isReady(URLS[0])).toBe(false);
  });

  it('isReady returns true after the image fires onload', () => {
    const { factory, created } = makeFactory();
    const pre = createPhotoPreloader({ urls: URLS, imageFactory: factory });
    pre.preloadAround(0);
    created[0].triggerLoad();
    expect(pre.isReady(URLS[0])).toBe(true);
  });

  it('isReady returns false for a URL that was never requested', () => {
    const { factory } = makeFactory();
    const pre = createPhotoPreloader({ urls: URLS, imageFactory: factory });
    expect(pre.isReady(URLS[10])).toBe(false);
  });
});
