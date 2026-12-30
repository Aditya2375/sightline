import test from 'node:test';
import assert from 'node:assert/strict';
import { tonal, focal } from '../js/value.js';
import { blank } from './helpers.mjs';

test('tonal splits a half dark half light sheet', () => {
  const w = 100;
  const h = 100;
  const gray = blank(w, h, 255);
  for (let y = 0; y < h; y++) for (let x = 0; x < 50; x++) gray[y * w + x] = 0;
  const t = tonal(gray, w, h);
  assert.ok(Math.abs(t.mean - 127.5) < 1);
  assert.ok(Math.abs(t.dark - 0.5) < 0.01);
  assert.ok(t.sd > 100);
});

test('a flat sheet has no spread', () => {
  const t = tonal(blank(40, 40, 90), 40, 40);
  assert.equal(t.sd, 0);
  assert.equal(t.mean, 90);
});

test('focal lands on the busy corner', () => {
  const w = 240;
  const h = 240;
  const gray = blank(w, h, 255);
  for (let y = 10; y < 60; y++) for (let x = 170; x < 220; x++) gray[y * w + x] = (x + y) % 2 ? 0 : 255;
  const f = focal(gray, w, h);
  assert.equal(f.column, 2);
  assert.equal(f.row, 0);
});
