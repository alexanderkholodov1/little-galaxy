import {expect, it} from 'vitest';
import {MAX_RATIO, SHARP_RATIO, SLOW_RATIO, pixelRatio} from './pixel-ratio.js';

it('draws a phone at its own density', () => {
  for(const device of [2, 2.625, 3]) expect(pixelRatio({device, width:412, height:915})).toBe(device);
  expect(pixelRatio({device:4, width:360, height:740})).toBe(MAX_RATIO);
});
it('never brings the steps back on a dense screen, whatever the setting or the size', () => {
  for(const [width, height] of [[360, 740], [1024, 1366], [1512, 982], [1920, 1080], [2560, 1440], [3840, 2160]])
    for(const device of [2, 2.625, 3]) for(const quality of ['auto', 'low', 'high'])
      expect(pixelRatio({device, width, height, quality, detail:.1})).toBeGreaterThanOrEqual(SHARP_RATIO);
});
it('lowers a slow phone only so far, and never on High', () => {
  expect(pixelRatio({device:2.625, width:412, height:915, detail:.1})).toBe(SLOW_RATIO);
  expect(pixelRatio({device:2.625, width:412, height:915, detail:.1, quality:'high'})).toBe(2.625);
  expect(pixelRatio({device:2, width:2560, height:1440, quality:'high'})).toBe(2);
});
it('keeps an ordinary screen at 1', () => {
  for(const quality of ['auto', 'low', 'high']) expect(pixelRatio({device:1, width:3840, height:2160, quality})).toBe(1);
});
it('draws fewest pixels on Light', () => {
  expect(pixelRatio({device:3, width:390, height:844, quality:'low'})).toBe(SHARP_RATIO);
});
