import test from 'node:test';
import assert from 'node:assert/strict';
import { canny } from '../js/edges.js';
import { hough, merge, segment } from '../js/lines.js';
import { angleGap } from '../js/vanish.js';
import { blank, line } from './helpers.mjs';

test('hough recovers the angle of a slanted line', () => {
  const w = 400;
  const h = 400;
  const gray = blank(w, h);
  line(gray, w, 40, 340, 360, 160, 0, 2);
  const { edge } = canny(gray, w, h);
  const segs = hough(edge, w, h);
  assert.ok(segs.length > 0);
  const best = segs[0];
  const angle = (Math.atan2(best.y2 - best.y1, best.x2 - best.x1) * 180) / Math.PI;
  assert.ok(angleGap(angle, -29.36) < 2, 'angle ' + angle);
  assert.ok(best.len > 300, 'length ' + best.len);
});

test('hough finds a vertical line', () => {
  const w = 200;
  const h = 300;
  const gray = blank(w, h);
  line(gray, w, 100, 20, 100, 280, 0, 2);
  const { edge } = canny(gray, w, h);
  const segs = hough(edge, w, h);
  const best = segs.sort((a, b) => b.len - a.len)[0];
  const angle = (Math.atan2(best.y2 - best.y1, best.x2 - best.x1) * 180) / Math.PI;
  assert.ok(Math.abs(Math.abs(angle) - 90) < 2, 'angle ' + angle);
});

test('merge drops a near copy of the same stroke', () => {
  const a = segment(10, 10, 110, 10);
  const b = segment(12, 11, 108, 11);
  const out = merge([a, b]);
  assert.equal(out.length, 1);
  assert.ok(Math.abs(out[0].len - a.len) < 0.001);
});

test('merge keeps two separate strokes', () => {
  const out = merge([segment(10, 10, 110, 10), segment(10, 40, 110, 40)]);
  assert.equal(out.length, 2);
});
