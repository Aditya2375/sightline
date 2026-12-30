// Everything the overlay shows, drawn in image pixels.

const FAMILY = ['#b8412a', '#2c6b66', '#6a4b8a'];
const DRIFT = '#e0561f';

export function paint(ctx, w, h, structure, layers) {
  ctx.clearRect(0, 0, w, h);
  if (!structure) return;

  if (layers.lines) {
    for (const s of structure.segments) {
      if (s.role === 'drift' || s.role === 'idle') continue;
      if (s.role === 'parallel') {
        ctx.strokeStyle = 'rgba(24,24,18,0.42)';
        ctx.lineWidth = 1.2;
      } else {
        const n = Number(s.role.slice(2)) || 0;
        ctx.strokeStyle = FAMILY[n % FAMILY.length];
        ctx.lineWidth = 2;
      }
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
  }

  if (layers.drift) {
    ctx.strokeStyle = DRIFT;
    ctx.lineWidth = Math.max(2, w / 420);
    for (const s of structure.drift) {
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
      tick(ctx, s.x1, s.y1, s.nx, s.ny);
      tick(ctx, s.x2, s.y2, s.nx, s.ny);
    }
  }

  if (layers.horizon && structure.horizon) {
    ctx.save();
    ctx.strokeStyle = 'rgba(24,24,18,0.55)';
    ctx.lineWidth = 1;
    ctx.setLineDash([w / 90, w / 60]);
    ctx.beginPath();
    ctx.moveTo(structure.horizon.x1, structure.horizon.y1);
    ctx.lineTo(structure.horizon.x2, structure.horizon.y2);
    ctx.stroke();
    ctx.restore();
  }

  if (layers.thirds) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo((w * i) / 3, 0);
      ctx.lineTo((w * i) / 3, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, (h * i) / 3);
      ctx.lineTo(w, (h * i) / 3);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (layers.points) {
    const r = Math.max(7, w / 90);
    structure.vps.forEach((vp, i) => {
      const colour = FAMILY[i % FAMILY.length];
      ctx.strokeStyle = colour;
      ctx.fillStyle = colour;
      ctx.lineWidth = Math.max(1.5, w / 500);
      ctx.beginPath();
      ctx.arc(vp.x, vp.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(vp.x - r * 1.9, vp.y);
      ctx.lineTo(vp.x + r * 1.9, vp.y);
      ctx.moveTo(vp.x, vp.y - r * 1.9);
      ctx.lineTo(vp.x, vp.y + r * 1.9);
      ctx.stroke();
      ctx.font = Math.round(r * 1.5) + 'px Georgia, serif';
      ctx.fillText('VP ' + (i + 1), vp.x + r * 1.6, vp.y - r * 1.4);
    });
  }
}

function tick(ctx, x, y, nx, ny) {
  const k = 5;
  ctx.beginPath();
  ctx.moveTo(x - nx * k, y - ny * k);
  ctx.lineTo(x + nx * k, y + ny * k);
  ctx.stroke();
}
