// How the picture carries its weight: the tonal spread, and where the
// busiest part of the image sits.

export function tonal(gray, w, h) {
  const bins = [0, 0, 0, 0, 0];
  let sum = 0;
  let sumSq = 0;
  for (let i = 0; i < gray.length; i++) {
    const v = gray[i];
    sum += v;
    sumSq += v * v;
    bins[Math.min(4, Math.floor(v / 51.2))]++;
  }
  const n = gray.length || 1;
  const mean = sum / n;
  const sd = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
  return {
    bins,
    shares: bins.map((b) => b / n),
    mean,
    sd,
    dark: bins[0] / n,
    light: bins[4] / n,
  };
}

export function focal(gray, w, h, cell = 24) {
  const cols = Math.floor(w / cell);
  const rows = Math.floor(h / cell);
  let best = { x: 0, y: 0, score: -1 };
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let sum = 0;
      let sumSq = 0;
      const n = cell * cell;
      for (let y = r * cell; y < (r + 1) * cell; y++) {
        for (let x = c * cell; x < (c + 1) * cell; x++) {
          const v = gray[y * w + x];
          sum += v;
          sumSq += v * v;
        }
      }
      const mean = sum / n;
      const sd = Math.sqrt(Math.max(0, sumSq / n - mean * mean));
      if (sd > best.score) best = { x: c, y: r, score: sd };
    }
  }
  const cx = (best.x + 0.5) * cell;
  const cy = (best.y + 0.5) * cell;
  const third = (v, size) => (v < size / 3 ? 0 : v < (2 * size) / 3 ? 1 : 2);
  return {
    x: cx,
    y: cy,
    nx: cx / w,
    ny: cy / h,
    column: third(cx, w),
    row: third(cy, h),
    strength: best.score,
  };
}

export function thirdLabel(index) {
  return ['left', 'centre', 'right'][index];
}
