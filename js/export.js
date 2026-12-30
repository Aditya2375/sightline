// One page you can hand to someone: the marked image and the readings.

import { paint } from './draw.js';

const PAPER = '#f4f4ef';
const INK = '#17170f';
const MUTED = '#6d6759';

export function sheet(baseCanvas, structure, tone, focus, name) {
  const W = 1600;
  const H = 1000;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = INK;
  ctx.font = '40px Georgia, serif';
  ctx.fillText('Sightline', 60, 76);
  ctx.font = '16px Helvetica, Arial, sans-serif';
  ctx.fillStyle = MUTED;
  ctx.fillText(name || 'untitled', 60, 104);
  ctx.textAlign = 'right';
  ctx.fillText(new Date().toISOString().slice(0, 10), W - 60, 76);
  ctx.textAlign = 'left';

  const box = { x: 60, y: 140, w: 880, h: 760 };
  const scale = Math.min(box.w / baseCanvas.width, box.h / baseCanvas.height);
  const dw = baseCanvas.width * scale;
  const dh = baseCanvas.height * scale;
  const dx = box.x + (box.w - dw) / 2;
  const dy = box.y + (box.h - dh) / 2;

  ctx.fillStyle = '#201f1a';
  ctx.fillRect(dx - 8, dy - 8, dw + 16, dh + 16);
  ctx.drawImage(baseCanvas, dx, dy, dw, dh);

  const overlay = document.createElement('canvas');
  overlay.width = baseCanvas.width;
  overlay.height = baseCanvas.height;
  paint(overlay.getContext('2d'), overlay.width, overlay.height, structure, {
    lines: true, points: true, horizon: true, drift: true, thirds: false,
  });
  ctx.drawImage(overlay, dx, dy, dw, dh);

  const x = 1000;
  ctx.strokeStyle = '#d6cfbe';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - 40, 140);
  ctx.lineTo(x - 40, 930);
  ctx.stroke();

  ctx.fillStyle = MUTED;
  ctx.font = '13px Helvetica, Arial, sans-serif';
  ctx.fillText('LINE AGREEMENT', x, 162);
  ctx.fillStyle = INK;
  ctx.font = '62px Georgia, serif';
  ctx.fillText(Math.round(structure.agreement * 100) + '%', x, 224);

  let y = 268;
  const row = (label, value) => {
    ctx.fillStyle = MUTED;
    ctx.font = '14px Helvetica, Arial, sans-serif';
    ctx.fillText(label, x, y);
    ctx.fillStyle = INK;
    ctx.font = '14px Menlo, monospace';
    ctx.textAlign = 'right';
    ctx.fillText(value, W - 60, y);
    ctx.textAlign = 'left';
    y += 26;
  };

  row('Straight lines read', String(structure.lineCount));
  row('Vanishing points', String(structure.vps.length));
  row('Horizon', structure.horizon ? Math.abs(structure.horizon.slope).toFixed(1) + ' deg' : 'not found');
  row('Parallel families', String(structure.families.length));
  row('Lines in drift', String(structure.drift.length));
  row('Mean value', tone.mean.toFixed(0) + ' of 255');
  row('Tonal spread', tone.sd.toFixed(1));
  row('Busiest patch', Math.round(focus.nx * 100) + '% across, ' + Math.round(focus.ny * 100) + '% down');

  y += 16;
  ctx.fillStyle = MUTED;
  ctx.font = '13px Helvetica, Arial, sans-serif';
  ctx.fillText('DRIFT', x, y);
  y += 24;
  ctx.font = '13px Menlo, monospace';
  if (!structure.drift.length) {
    ctx.fillStyle = INK;
    ctx.fillText('nothing drifts', x, y);
  }
  for (const s of structure.drift.slice(0, 6)) {
    ctx.fillStyle = '#b8412a';
    const angle = Math.round((((Math.atan2(s.uy, s.ux) * 180) / Math.PI + 180) % 180));
    ctx.fillText(angle + ' deg, ' + Math.round(s.len) + ' px', x, y);
    y += 22;
  }

  ctx.fillStyle = MUTED;
  ctx.font = '13px Helvetica, Arial, sans-serif';
  ctx.fillText('sightline, built by Aditya Kulkarni', x, 920);
  return canvas;
}
