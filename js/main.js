import { grayscale, loadImage, toCanvas } from './image.js';
import { canny } from './edges.js';
import { hough } from './lines.js';
import { findStructure } from './vanish.js';
import { tonal, focal } from './value.js';
import { paint } from './draw.js';
import { sheet } from './export.js';
import { drawStudy } from './study.js';

const base = document.getElementById('base');
const overlay = document.getElementById('overlay');
const empty = document.getElementById('empty');
const mat = document.getElementById('mat');
const statusEl = document.getElementById('status');
const scoreEl = document.getElementById('score');
const meterEl = document.getElementById('meter');
const noteEl = document.getElementById('scoreNote');
const structureEl = document.getElementById('structure');
const driftEl = document.getElementById('drift');
const barsEl = document.getElementById('bars');
const toneEl = document.getElementById('tone');
const sheetBtn = document.getElementById('sheet');

const layers = { lines: true, points: true, horizon: true, drift: true, thirds: false };
let state = null;

const pause = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
const say = (text) => { statusEl.textContent = text; };

async function read(src, name) {
  say('opening the image');
  const img = await loadImage(src);
  run(toCanvas(img), name);
}

function readStudy(off, name) {
  say('drawing the study');
  run(drawStudy(off), name);
}

async function run(canvas, name) {
  base.width = canvas.width;
  base.height = canvas.height;
  overlay.width = canvas.width;
  overlay.height = canvas.height;
  const ctx = base.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(canvas, 0, 0);
  empty.classList.add('hide');
  sheetBtn.disabled = false;
  await pause();

  say('reading pixels');
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const gray = grayscale(data);
  await pause();

  say('tracing edges');
  const edges = canny(gray.gray, canvas.width, canvas.height);
  await pause();

  say('collecting lines');
  const segments = hough(edges.edge, canvas.width, canvas.height);
  await pause();

  say('looking for vanishing points');
  const structure = findStructure(segments, canvas.width, canvas.height);
  await pause();

  const tone = tonal(gray.gray, canvas.width, canvas.height);
  const focus = focal(gray.gray, canvas.width, canvas.height);

  state = { canvas, structure, tone, focus, name };
  draw();
  render();
  say(segments.length + ' lines');
}

function draw() {
  if (!state) return;
  const ctx = overlay.getContext('2d');
  paint(ctx, overlay.width, overlay.height, state.structure, layers);
}

function render() {
  const { structure, tone, focus } = state;
  const pct = Math.round(structure.agreement * 100);
  scoreEl.textContent = pct + '%';
  meterEl.style.width = pct + '%';
  noteEl.textContent =
    structure.lineCount + ' straight lines, ' +
    Math.round(structure.totalLength / 10) + ' units of line length, ' +
    structure.drift.length + ' in drift.';

  const rows = [];
  rows.push(['Vanishing points', String(structure.vps.length)]);
  if (structure.vps.length) {
    const vp = structure.vps[0];
    rows.push(['Strongest point', Math.round(vp.x) + ', ' + Math.round(vp.y)]);
    rows.push(['Lines on it', String(vp.count)]);
  }
  rows.push(['Horizon', structure.horizon ? Math.abs(structure.horizon.slope).toFixed(1) + ' deg off level' : 'not determined']);
  rows.push(['Parallel families', String(structure.families.length)]);
  structureEl.innerHTML = rows.map(([k, v]) => '<dt>' + k + '</dt><dd>' + v + '</dd>').join('');

  if (structure.drift.length) {
    driftEl.innerHTML = structure.drift
      .map((s) => {
        const angle = Math.round((((Math.atan2(s.uy, s.ux) * 180) / Math.PI + 180) % 180));
        return '<li><span>' + angle + '&deg; at ' + Math.round((s.x1 / overlay.width) * 100) +
          '% across</span><span class="val">' + Math.round(s.len) + ' px</span></li>';
      })
      .join('');
  } else {
    driftEl.innerHTML = '<li class="wait">Nothing drifts. Every straight line belongs to a family.</li>';
  }

  const tallest = Math.max(...tone.shares);
  barsEl.innerHTML = tone.shares
    .map((s) => '<span style="height:' + Math.round((s / tallest) * 100) + '%"></span>')
    .join('');

  const third = (v) => (v < 1 / 3 ? 'left' : v < 2 / 3 ? 'middle' : 'right');
  const band = (v) => (v < 1 / 3 ? 'top' : v < 2 / 3 ? 'middle' : 'bottom');
  toneEl.innerHTML = [
    ['Mean value', tone.mean.toFixed(0) + ' of 255'],
    ['Spread', tone.sd.toFixed(1)],
    ['Dark', Math.round(tone.dark * 100) + '%'],
    ['Light', Math.round(tone.light * 100) + '%'],
    ['Eye lands', third(focus.nx) + ' ' + band(focus.ny)],
  ].map(([k, v]) => '<dt>' + k + '</dt><dd>' + v + '</dd>').join('');
}

document.getElementById('load').addEventListener('click', () => document.getElementById('file').click());
document.getElementById('file').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (file) read(URL.createObjectURL(file), file.name.replace(/\.[a-z0-9]+$/i, ''));
});

document.querySelectorAll('[data-sample]').forEach((b) => {
  b.addEventListener('click', () => read(b.dataset.sample, b.dataset.name));
});

document.querySelectorAll('[data-study]').forEach((b) => {
  b.addEventListener('click', () => readStudy(b.dataset.study === 'off', b.dataset.name));
});

document.querySelectorAll('[data-layer]').forEach((box) => {
  box.addEventListener('change', () => {
    layers[box.dataset.layer] = box.checked;
    draw();
  });
});

sheetBtn.addEventListener('click', () => {
  if (!state) return;
  const page = sheet(state.canvas, state.structure, state.tone, state.focus, state.name);
  const link = document.createElement('a');
  link.download = 'sightline-' + (state.name || 'sheet').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.png';
  link.href = page.toDataURL('image/png');
  link.click();
});

mat.addEventListener('dragover', (e) => {
  e.preventDefault();
  mat.classList.add('drop');
});
mat.addEventListener('dragleave', () => mat.classList.remove('drop'));
mat.addEventListener('drop', (e) => {
  e.preventDefault();
  mat.classList.remove('drop');
  const file = e.dataTransfer.files[0];
  if (file) read(URL.createObjectURL(file), file.name.replace(/\.[a-z0-9]+$/i, ''));
});
