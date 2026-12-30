// Which point, if any, a group of lines agrees on.
//
// Two lines meet somewhere, so every pair is a candidate. A candidate
// earns support when a segment's own line passes close to it, and the
// best supported candidate wins. Its segments come out of the pool and
// the search repeats, which is how a two point drawing gives up two
// points. Lines left over that all run the same way are a parallel
// family (the horizontals of a one point street). What is left after
// that is drift.

const NEAR = 3.5;
const SCALE = 0.006;

export function findStructure(segments, width, height, options = {}) {
  const minLen = options.minLen ?? 30;
  const maxVps = options.maxVps ?? 3;
  const segs = segments
    .filter((s) => s.len >= minLen)
    .sort((a, b) => b.len - a.len)
    .slice(0, 200);

  const total = segs.reduce((sum, s) => sum + s.len, 0);
  const result = {
    vps: [],
    families: [],
    drift: [],
    horizon: null,
    agreement: 0,
    totalLength: total,
    lineCount: segs.length,
    segments: segs,
  };
  if (!total) return result;

  const pool = segs.map((s, i) => i);
  for (let round = 0; round < maxVps; round++) {
    let best = null;
    const limit = Math.min(pool.length, 90);
    for (let a = 0; a < limit; a++) {
      for (let b = a + 1; b < limit; b++) {
        const s1 = segs[pool[a]];
        const s2 = segs[pool[b]];
        const det = s1.nx * s2.ny - s2.nx * s1.ny;
        if (Math.abs(det) < 0.09) continue;
        const x = (s1.c * s2.ny - s2.c * s1.ny) / det;
        const y = (s1.nx * s2.c - s2.nx * s1.c) / det;
        if (!isFinite(x) || !isFinite(y)) continue;
        if (Math.abs(x) > 6 * width || Math.abs(y) > 6 * height) continue;
        let skip = false;
        for (const v of result.vps) {
          if (Math.hypot(v.x - x, v.y - y) < 0.12 * Math.max(width, height)) {
            skip = true;
            break;
          }
        }
        if (skip) continue;
        const sup = support(pool, segs, x, y);
        if (!best || sup.len > best.len) best = { x, y, len: sup.len, count: sup.count, hit: sup.hit };
      }
    }
    const first = result.vps.length === 0;
    const enough = best && (
      (first && best.count >= 3 && best.len >= total * 0.06) ||
      (!first && best.count >= 4 && best.len >= total * 0.08)
    );
    if (!enough) break;

    // A second point that would tip the horizon past thirty degrees is
    // almost always two unrelated lines crossing, not a real pair.
    if (result.vps.length === 1) {
      const a = result.vps[0];
      const slope = Math.abs(Math.atan2(best.y - a.y, best.x - a.x) * (180 / Math.PI));
      if (Math.min(slope, 180 - slope) > 30) break;
    }

    const refined = refine(best, segs);
    result.vps.push({ x: refined.x, y: refined.y, len: best.len, count: best.count });
    const used = new Set(best.hit);
    for (const i of used) segs[i].role = 'vp' + round;
    for (let i = pool.length - 1; i >= 0; i--) {
      if (used.has(pool[i])) pool.splice(i, 1);
    }
    if (pool.length < 3) break;
  }

  // Parallel families among the leftovers.
  const groups = [];
  for (const i of pool) {
    const s = segs[i];
    const angle = (Math.atan2(s.uy, s.ux) * 180) / Math.PI;
    let placed = false;
    for (const g of groups) {
      if (angleGap(g.angle, angle) < 2) {
        g.len += s.len;
        g.count++;
        g.items.push(s);
        placed = true;
        break;
      }
    }
    if (!placed) groups.push({ angle, len: s.len, count: 1, items: [s] });
  }

  const families = groups.filter(
    (g) => (g.count >= 3 && g.len >= total * 0.06) || (g.count === 2 && g.len >= total * 0.06)
  );
  const familyItems = new Set();
  for (const g of families) {
    for (const s of g.items) {
      s.role = 'parallel';
      familyItems.add(s);
    }
    result.families.push({ kind: 'parallel', angle: g.angle, len: g.len, count: g.count });
  }

  const covered = result.vps.reduce((sum, v) => sum + v.len, 0) + families.reduce((sum, g) => sum + g.len, 0);
  result.agreement = Math.min(1, covered / total);

  const drift = segs
    .filter((s) => !s.role && s.len >= 24)
    .sort((a, b) => b.len - a.len)
    .slice(0, 8);
  for (const s of drift) s.role = 'drift';
  result.drift = drift;

  for (const s of segs) if (!s.role) s.role = 'idle';

  const level = families.find((f) => angleGap(f.angle, 0) < 3);
  if (result.vps.length === 1 && level) {
    const v = result.vps[0];
    result.horizon = { x1: 0, y1: v.y, x2: width, y2: v.y, slope: 0 };
  } else if (result.vps.length >= 2) {
    const a = result.vps[0];
    const b = result.vps[1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d;
    const uy = dy / d;
    const t = Math.max(width, height) * 2;
    result.horizon = {
      x1: a.x - ux * t, y1: a.y - uy * t,
      x2: a.x + ux * t, y2: a.y + uy * t,
      slope: (uy / ux) * (180 / Math.PI),
    };
  }
  return result;
}

function support(pool, segs, x, y) {
  let len = 0;
  let count = 0;
  const hit = [];
  for (const i of pool) {
    const s = segs[i];
    const d = Math.abs(s.nx * x + s.ny * y - s.c);
    const mx = (s.x1 + s.x2) / 2;
    const my = (s.y1 + s.y2) / 2;
    const reach = Math.hypot(x - mx, y - my);
    const along = (x - s.x1) * s.ux + (y - s.y1) * s.uy;
    if (along > 10 && along < s.len - 10) continue;
    if (reach > 12 && d <= NEAR + SCALE * reach) {
      len += s.len;
      count++;
      hit.push(i);
    }
  }
  return { len, count, hit };
}

function refine(vp, segs) {
  let aa = 0, ab = 0, bb = 0, ac = 0, bc = 0;
  for (const i of vp.hit) {
    const s = segs[i];
    aa += s.nx * s.nx;
    ab += s.nx * s.ny;
    bb += s.ny * s.ny;
    ac += s.nx * s.c;
    bc += s.ny * s.c;
  }
  const det = aa * bb - ab * ab;
  if (Math.abs(det) < 1e-6) return vp;
  return { x: (ac * bb - bc * ab) / det, y: (aa * bc - ab * ac) / det };
}

export function angleGap(a, b) {
  let d = Math.abs(a - b) % 180;
  if (d > 90) d = 180 - d;
  return d;
}
