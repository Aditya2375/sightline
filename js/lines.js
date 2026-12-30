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
      hits.push(-xs[i] * ny + ys[i] * nx);
    }
    if (hits.length < 20) continue;
    hits.sort((a, b) => a - b);
    let start = hits[0];
    let prev = hits[0];
    for (let i = 1; i <= hits.length; i++) {
      const t = i < hits.length ? hits[i] : Infinity;
      if (t - prev > 9) {
        if (prev - start >= 28) {
          segments.push(makeSegment(rho, nx, ny, start, prev));
        }
        start = t;
      }
      prev = t;
    }
  }
  return merge(segments);
}

function makeSegment(rho, nx, ny, t0, t1) {
  const bx = rho * nx;
  const by = rho * ny;
  const x1 = bx - t0 * ny;
  const y1 = by + t0 * nx;
  const x2 = bx - t1 * ny;
  const y2 = by + t1 * nx;
  return segment(x1, y1, x2, y2);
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
