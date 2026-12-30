// Canny, written out plainly: blur, gradient, thin the ridges, then
// keep the strong ones and everything still connected to them.

export function blur(gray, w, h) {
  const k = [1, 4, 6, 4, 1];
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let i = -2; i <= 2; i++) {
        const xx = Math.min(w - 1, Math.max(0, x + i));
        s += gray[y * w + xx] * k[i + 2];
      }
      tmp[y * w + x] = s / 16;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let i = -2; i <= 2; i++) {
        const yy = Math.min(h - 1, Math.max(0, y + i));
        s += tmp[yy * w + x] * k[i + 2];
      }
      out[y * w + x] = s / 16;
    }
  }
  return out;
}

export function sobel(gray, w, h) {
  const mag = new Float32Array(w * h);
  const dir = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const a = gray[i - w - 1], b = gray[i - w], c = gray[i - w + 1];
      const d = gray[i - 1], f = gray[i + 1];
      const g = gray[i + w - 1], hh = gray[i + w], k = gray[i + w + 1];
      const gx = c + 2 * f + k - (a + 2 * d + g);
      const gy = g + 2 * hh + k - (a + 2 * b + c);
      mag[i] = Math.sqrt(gx * gx + gy * gy);
      dir[i] = Math.atan2(gy, gx);
    }
  }
  return { mag, dir };
}

export function thin(mag, dir, w, h) {
  const out = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const m = mag[i];
      if (m === 0) continue;
      let angle = (dir[i] * 180) / Math.PI;
      if (angle < 0) angle += 180;
      let dx = 0, dy = 0;
      if (angle < 22.5 || angle >= 157.5) { dx = 1; dy = 0; }
      else if (angle < 67.5) { dx = 1; dy = 1; }
      else if (angle < 112.5) { dx = 0; dy = 1; }
      else { dx = 1; dy = -1; }
      const before = mag[(y - dy) * w + (x - dx)];
      const after = mag[(y + dy) * w + (x + dx)];
      if (m >= before && m >= after) out[i] = m;
    }
  }
  return out;
}

export function canny(gray, w, h) {
  const smooth = blur(gray, w, h);
  const { mag, dir } = sobel(smooth, w, h);
  const ridge = thin(mag, dir, w, h);

  const sample = [];
  for (let i = 0; i < ridge.length; i += 3) {
    if (ridge[i] > 0) sample.push(ridge[i]);
  }
  sample.sort((a, b) => a - b);
  const pick = (p) =>
    sample.length ? sample[Math.min(sample.length - 1, Math.floor(p * sample.length))] : 0;
  const high = Math.max(24, pick(0.9));
  const low = high * 0.4;

  const edge = new Uint8Array(w * h);
  const stack = [];
  for (let i = 0; i < ridge.length; i++) {
    if (ridge[i] >= high) {
      edge[i] = 1;
      stack.push(i);
    }
  }
  while (stack.length) {
    const i = stack.pop();
    const x = i % w;
    const y = (i - x) / w;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 1 || ny < 1 || nx >= w - 1 || ny >= h - 1) continue;
        const j = ny * w + nx;
        if (!edge[j] && ridge[j] >= low) {
          edge[j] = 1;
          stack.push(j);
        }
      }
    }
  }
  return { edge, ridge, width: w, height: h };
}
