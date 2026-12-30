// The two demo studies, drawn here rather than shipped as pictures, so
// the vanishing point is known by construction: (450, 320) at 900 by 600.

export const VP = { x: 450, y: 320 };
const W = 900;
const H = 600;
const PAPER = '#f7f4ec';
const INK = '#1c1a16';

export function drawStudy(off) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = INK;
  ctx.lineCap = 'round';

  const t = 0.42;
  const corners = [[0, 0], [W, 0], [W, H], [0, H]];
  const back = corners.map((c) => [VP.x + t * (c[0] - VP.x), VP.y + t * (c[1] - VP.y)]);
  if (off) {
    back[0] = [back[0][0] - 18, back[0][1] - 12];
    back[2] = [back[2][0] + 22, back[2][1] + 10];
    back[3] = [back[3][0] - 16, back[3][1] + 14];
  }

  const line = (x1, y1, x2, y2, width) => {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };

  for (let i = 0; i < 4; i++) line(corners[i][0], corners[i][1], back[i][0], back[i][1], 3);
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    line(back[i][0], back[i][1], back[j][0], back[j][1], 3);
  }

  const wallX = (y, left) => {
    const edge = left ? [0, H] : [W, H];
    const far = left ? back[3] : back[2];
    const span = edge[1] - far[1];
    if (span <= 0) return edge[0];
    return edge[0] + ((edge[1] - y) / span) * (far[0] - edge[0]);
  };

  for (const y of [40, 96, 140, 170]) line(wallX(y, true), y, wallX(y, false), y, 2);
  for (const y of [560, 520, 486, 464]) line(wallX(y, true), y, wallX(y, false), y, 2);

  const bent = off ? [190, 580, 710] : [];
  for (const x of [60, 190, 320, 580, 710, 840]) {
    for (const edge of [0, H]) {
      let fx = x + 0.44 * (VP.x - x);
      let fy = edge + 0.44 * (VP.y - edge);
      if (bent.indexOf(x) >= 0) {
        fx += edge ? -18 : 18;
        fy += 14;
      }
      line(x, edge, fx, fy, 2);
    }
  }

  for (const x of [120, 214]) line(x, (186 / 261) * x, x, H - (146 / 261) * x, 2);
  line(120, (186 / 261) * 120, 214, (186 / 261) * 214, 2);

  if (off) line(0, 560, W, 500, 2);
  return canvas;
}
