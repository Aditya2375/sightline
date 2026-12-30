import test from 'node:test';
import assert from 'node:assert/strict';
import { canny } from '../js/edges.js';
import { hough, segment } from '../js/lines.js';
import { findStructure, angleGap } from '../js/vanish.js';
import { blank, line, rect } from './helpers.mjs';

const W = 900;
const H = 600;
const VP = { x: 450, y: 320 };

function fan(gray, angles, skew = 0) {
  angles.forEach((deg, i) => {
    const a = (deg * Math.PI) / 180;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const start = 350;
    const end = 55;
    const x1 = VP.x + dx * start;
    const y1 = VP.y + dy * start;
    const x2 = VP.x + dx * end + (i < skew ? 34 * dy : 0);
    const y2 = VP.y + dy * end - (i < skew ? 34 * dx : 0);
    line(gray, W, x1, y1, x2, y2, 0, 2);
  });
}

test('a fan of lines gives up its vanishing point', () => {
  const gray = blank(W, H);
  fan(gray, [15, 25, 35, 45, 160, 200]);
  const segs = hough(canny(gray, W, H).edge, W, H);
  const out = findStructure(segs, W, H);
  assert.ok(out.vps.length >= 1);
  const d = Math.hypot(out.vps[0].x - VP.x, out.vps[0].y - VP.y);
  assert.ok(d < 45, 'vanishing point off by ' + d.toFixed(1) + 'px');
  assert.ok(out.vps[0].count >= 4);
});

test('two point structure gives two points and a horizon', () => {
  const left = { x: -300, y: 300 };
  const right = { x: 1200, y: 300 };
  const segs = [];
  for (const a of [8, 16, 24, 32]) {
    const r = (a * Math.PI) / 180;
    segs.push(segment(left.x + 420 * Math.cos(r), left.y + 420 * Math.sin(r), left.x + 760 * Math.cos(r), left.y + 760 * Math.sin(r)));
    segs.push(segment(right.x - 420 * Math.cos(r), right.y + 420 * Math.sin(r), right.x - 760 * Math.cos(r), right.y + 760 * Math.sin(r)));
  }
  segs.push(segment(300, 40, 300, 560));
  const out = findStructure(segs, W, H);
  assert.ok(out.vps.length >= 2, 'points found: ' + out.vps.length);
  assert.ok(out.horizon);
  assert.ok(Math.abs(out.horizon.slope) < 6, 'horizon slope ' + out.horizon.slope);
});

test('a clean one point study scores above a skewed copy', () => {
  const clean = blank(W, H);
  fan(clean, [12, 22, 32, 42, 152, 202]);
  for (const y of [90, 180, 460, 540]) line(clean, W, 90, y, 810, y, 0, 2);
  line(clean, W, 140, 90, 140, 540, 0, 2);
  line(clean, W, 760, 90, 760, 540, 0, 2);

  const skewed = blank(W, H);
  fan(skewed, [12, 22, 32, 42, 152, 202], 3);
  line(skewed, W, 90, 90, 810, 90, 0, 2);
  line(skewed, W, 90, 180, 810, 180, 0, 2);
  line(skewed, W, 90, 460, 810, 460, 0, 2);
  line(skewed, W, 90, 540, 810, 500, 0, 2);
  line(skewed, W, 140, 90, 140, 540, 0, 2);
  line(skewed, W, 760, 90, 760, 540, 0, 2);

  const a = findStructure(hough(canny(clean, W, H).edge, W, H), W, H);
  const b = findStructure(hough(canny(skewed, W, H).edge, W, H), W, H);
  assert.ok(a.agreement > 0.85, 'clean agreement ' + a.agreement.toFixed(2));
  assert.ok(a.agreement > b.agreement + 0.08, 'clean ' + a.agreement.toFixed(2) + ' skewed ' + b.agreement.toFixed(2));
  assert.ok(b.drift.length >= 2, 'skewed drift lines ' + b.drift.length);
});

test('parallels in a one point scene are not called drift', () => {
  const gray = blank(W, H);
  fan(gray, [15, 30, 45]);
  for (const y of [100, 180, 420, 500]) line(gray, W, 50, y, 850, y, 0, 2);
  const segs = hough(canny(gray, W, H).edge, W, H);
  const out = findStructure(segs, W, H);
  const parallel = out.families.filter((f) => f.kind === 'parallel');
  assert.ok(parallel.length >= 1);
  assert.ok(out.agreement > 0.7);
});

test('a stray line with no family is drift', () => {
  const segs = [
    segment(100, 100, 300, 100),
    segment(100, 140, 300, 140),
    segment(100, 180, 300, 180),
    segment(400, 400, 480, 320),
  ];
  const out = findStructure(segs, 800, 600);
  assert.equal(out.drift.length, 1);
  assert.ok(out.drift[0].x1 === 400);
});

test('angleGap folds past 90 degrees', () => {
  assert.equal(angleGap(2, 178), 4);
  assert.equal(angleGap(10, 40), 30);
});
