import {expect, it} from 'vitest';
import {MAX_RATIO, PIXEL_BUDGET, SHARP_RATIO, pixelRatio} from './pixel-ratio.js';

it('draws a phone at its own density', () => {
  for(const device of [2, 2.625, 3]) expect(pixelRatio({device, width:412, height:915})).toBe(device);
  expect(pixelRatio({device:4, width:360, height:740})).toBe(MAX_RATIO);
});
it('never lets auto bring the steps back on a dense screen', () => {
  expect(pixelRatio({device:2.625, width:412, height:915, detail:.1})).toBe(SHARP_RATIO);
  expect(pixelRatio({device:2.625, width:412, height:915, detail:.1, quality:'high'})).toBe(2.625);
});
it('keeps ordinary screens at 1 and large dense ones inside the budget', () => {
  expect(pixelRatio({device:1, width:3840, height:2160})).toBe(1);
  const ratio = pixelRatio({device:2, width:2560, height:1440});
  expect(ratio).toBeGreaterThan(1);
  expect(ratio**2*2560*1440).toBeLessThanOrEqual(PIXEL_BUDGET*1.0001);
});
it('draws the light setting at 1', () => {
  expect(pixelRatio({device:3, width:390, height:844, quality:'low'})).toBe(1);
});
