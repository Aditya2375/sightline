import test from 'node:test';
import assert from 'node:assert/strict';
import { canny, blur, sobel } from '../js/edges.js';
import { grayscale } from '../js/image.js';
import { blank, line } from './helpers.mjs';

test('grayscale turns a pixel into one number', () => {
  const data = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255]);
  const out = grayscale({ width: 2, height: 1, data });
  assert.equal(out.width, 2);
  assert.ok(Math.abs(out.gray[0] - 76.245) < 0.01);
  assert.ok(Math.abs(out.gray[1] - 149.685) < 0.01);
});

test('blur leaves a flat image flat', () => {
  const gray = blank(20, 20, 120);
  const out = blur(gray, 20, 20);
  for (const v of out) assert.ok(Math.abs(v - 120) < 0.001);
});

test('sobel finds the vertical edge of a step', () => {
  const w = 40;
  const h = 20;
  const gray = blank(w, h, 255);
  for (let y = 0; y < h; y++) for (let x = 0; x < 20; x++) gray[y * w + x] = 0;
  const { mag } = sobel(gray, w, h);
  const left = mag[10 * w + 19];
  const right = mag[10 * w + 30];
  assert.ok(left > 400);
  assert.ok(right < 1);
});

test('canny keeps a drawn line and drops empty paper', () => {
  const w = 200;
  const h = 200;
  const gray = blank(w, h);
  line(gray, w, 20, 100, 180, 100, 0, 2);
  const { edge } = canny(gray, w, h);
  let onLine = 0;
  for (let x = 30; x < 170; x++) {
    let hit = 0;
    for (let y = 97; y < 104; y++) hit += edge[y * w + x];
    if (hit) onLine++;
  }
  assert.ok(onLine > 120, 'line pixels kept: ' + onLine);
  const empty = canny(blank(60, 60), 60, 60);
  let count = 0;
  for (const v of empty.edge) count += v;
  assert.equal(count, 0);
});
