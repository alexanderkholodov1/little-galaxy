import {expect, test} from 'vitest';
import {benchRoom, fitSystem, isSmallScreen, restingSystem, systemReach} from './phone-view.js';

test('phones are small screens upright and on their side; tablets and desktops are not', () => {
  for(const [w, h] of [[320, 568], [390, 844], [430, 932], [844, 390]]) expect(isSmallScreen(w, h)).toBe(true);
  for(const [w, h] of [[768, 1024], [1024, 768], [1366, 657], [3840, 2160]]) expect(isSmallScreen(w, h)).toBe(false);
});
test('the resting system is the fullest one, and stays chosen while it exists', () => {
  const anchors = [{id:0}, {id:4}, {id:9}], members = new Map([[0, 3], [4, 3], [9, 1]]);
  expect(restingSystem(anchors, members)).toBe(0);
  expect(restingSystem(anchors, members, 9)).toBe(9);
  expect(restingSystem(anchors, members, 77)).toBe(0);
  expect(restingSystem([], members)).toBe(null);
});
test('a system is framed by its farthest body, within its limits', () => {
  expect(systemReach([], 9)).toBeGreaterThan(3);
  expect(systemReach([4, NaN, 7], 9)).toBeCloseTo(7*1.03);
  expect(systemReach([40], 9)).toBeCloseTo(9*1.03);
});
test('every point of the framed disc is drawn inside the given share of the screen', () => {
  const tv = Math.tan(26*Math.PI/180), R = 9, el = 0.92;
  for(const aspect of [320/568, 390/844, 844/390]) for(const height of [0.35, 0.6]){
    const share = {width:0.96, height}, d = fitSystem(R, el, tv, aspect, share);
    for(let a = 0; a < 6.28; a += 0.05){
      const x = R*Math.cos(a), z = R*Math.sin(a), depth = d - z*Math.cos(el);
      expect(Math.abs(x)/(depth*tv*aspect)).toBeLessThanOrEqual(share.width + 1e-6);
      expect(Math.abs(z*Math.sin(el))/(depth*tv)).toBeLessThanOrEqual(share.height + 1e-6);
    }
  }
});
test('the workshop steps back only when its controls leave little room', () => {
  expect(benchRoom(0.5, 0.36)).toBe(1);
  expect(benchRoom(0.2, 0.36)).toBeCloseTo(1.8);
  expect(benchRoom(0, 0.36)).toBe(2.2);
});
