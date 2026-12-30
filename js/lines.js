// Straight lines out of the edge map. The Hough accumulator finds the
// directions, then the edge pixels on each peak are walked into segments.

export const RHO_STEP = 2;
export const MIN_VOTES = 22;

export function hough(edge, w, h) {
  const thetas = 180;
  const diag = Math.ceil(Math.sqrt(w * w + h * h));
  const rhoCount = Math.ceil((2 * diag) / RHO_STEP) + 1;
  const acc = new Int32Array(thetas * rhoCount);
  const cos = new Float32Array(thetas);
  const sin = new Float32Array(thetas);
  for (let t = 0; t < thetas; t++) {
    const a = (t * Math.PI) / 180;
    cos[t] = Math.cos(a);
    sin[t] = Math.sin(a);
  }

  const xs = [];
  const ys = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (edge[y * w + x]) {
        xs.push(x);
        ys.push(y);
      }
    }
  }

  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    const y = ys[i];
    for (let t = 0; t < thetas; t++) {
      const rho = x * cos[t] + y * sin[t];
      const ri = Math.round((rho + diag) / RHO_STEP);
      acc[t * rhoCount + ri]++;
    }
  }

  const peaks = [];
  for (let t = 0; t < thetas; t++) {
    for (let r = 1; r < rhoCount - 1; r++) {
      const v = acc[t * rhoCount + r];
      if (v < MIN_VOTES) continue;
      if (v < acc[t * rhoCount + r - 1] || v < acc[t * rhoCount + r + 1]) continue;
      peaks.push({ t, r, votes: v });
    }
  }
  peaks.sort((a, b) => b.votes - a.votes);

  const maxVotes = peaks.length ? peaks[0].votes : 0;
  const kept = [];
  for (const p of peaks) {
    if (p.votes < Math.max(MIN_VOTES, maxVotes * 0.2)) break;
    let close = false;
    for (const k of kept) {
      let dt = Math.abs(k.t - p.t);
      if (dt > 90) dt = 180 - dt;
      if (dt <= 3 && Math.abs(k.r - p.r) <= 4) {
        close = true;
        break;
      }
    }
    if (!close) kept.push(p);
    if (kept.length >= 40) break;
  }

  const segments = [];
  for (const p of kept) {
    const nx = cos[p.t];
    const ny = sin[p.t];
    const rho = p.r * RHO_STEP - diag;
    const hits = [];
    for (let i = 0; i < xs.length; i++) {
      const d = xs[i] * nx + ys[i] * ny - rho;
      if (Math.abs(d) > 2.5) continue;
      hits.push({ t: -xs[i] * ny + ys[i] * nx, x: xs[i], y: ys[i] });
    }
    if (hits.length < 20) continue;
    hits.sort((a, b) => a.t - b.t);
    let start = 0;
    for (let i = 1; i <= hits.length; i++) {
      const gap = i < hits.length ? hits[i].t - hits[i - 1].t : Infinity;
      if (gap > 9) {
        if (hits[i - 1].t - hits[start].t >= 28) {
          const fit = fitLine(hits.slice(start, i));
          if (fit) segments.push(fit);
        }
        start = i;
      }
    }
  }
  return merge(segments);
}

// The Hough grid is a degree wide, which is too coarse to judge a long
// line against a far off point. Each run of pixels is fitted again by
// least squares, twice: the second pass throws out the pixels that
// belong to a line crossing this one.
function fitLine(pixels) {
  let fit = fitOnce(pixels);
  if (!fit) return null;
  const close = pixels.filter((p) => Math.abs((p.x - fit.mx) * fit.nx + (p.y - fit.my) * fit.ny) <= 1.5);
  const again = close.length >= 20 ? fitOnce(close) : null;
  if (again) fit = again;
  return segment(fit.mx + fit.ux * fit.lo, fit.my + fit.uy * fit.lo, fit.mx + fit.ux * fit.hi, fit.my + fit.uy * fit.hi);
}

function fitOnce(pixels) {
  const n = pixels.length;
  if (n < 20) return null;
  let mx = 0;
  let my = 0;
  for (const p of pixels) {
    mx += p.x;
    my += p.y;
  }
  mx /= n;
  my /= n;
  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (const p of pixels) {
    const dx = p.x - mx;
    const dy = p.y - my;
    sxx += dx * dx;
    sxy += dx * dy;
    syy += dy * dy;
  }
  const angle = 0.5 * Math.atan2(2 * sxy, sxx - syy);
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  let lo = Infinity;
  let hi = -Infinity;
  for (const p of pixels) {
    const t = (p.x - mx) * ux + (p.y - my) * uy;
    if (t < lo) lo = t;
    if (t > hi) hi = t;
  }
  return { mx, my, ux, uy, nx: -uy, ny: ux, lo, hi };
}

export function segment(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  return {
    x1, y1, x2, y2, len,
    ux, uy,
    nx: -uy,
    ny: ux,
    c: -uy * x1 + ux * y1,
  };
}

// Two peaks often describe the same stroke a degree apart. Keep the longer.
export function merge(segments) {
  const sorted = segments.slice().sort((a, b) => b.len - a.len);
  const out = [];
  for (const s of sorted) {
    let dup = false;
    for (const k of out) {
      let d = Math.abs(k.ux * s.ux + k.uy * s.uy);
      if (d < 0.9975) continue;
      const d1 = Math.abs(k.nx * s.x1 + k.ny * s.y1 - k.c);
      const d2 = Math.abs(k.nx * s.x2 + k.ny * s.y2 - k.c);
      if (d1 < 4 && d2 < 4) {
        dup = true;
        break;
      }
    }
    if (!dup) out.push(s);
    if (out.length >= 160) break;
  }
  return out;
}
