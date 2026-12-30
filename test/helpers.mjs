export function blank(w, h, value = 255) {
  const gray = new Float32Array(w * h);
  gray.fill(value);
  return gray;
}

export function line(gray, w, x1, y1, x2, y2, value = 0, weight = 1) {
  const steps = Math.ceil(Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1))) * 2;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = Math.round(x1 + (x2 - x1) * t);
    const y = Math.round(y1 + (y2 - y1) * t);
    for (let dy = 0; dy < weight; dy++) {
      const idx = (y + dy) * w + x;
      if (idx >= 0 && idx < gray.length) gray[idx] = value;
    }
  }
}

export function rect(gray, w, x1, y1, x2, y2, value = 0) {
  line(gray, w, x1, y1, x2, y1, value);
  line(gray, w, x2, y1, x2, y2, value);
  line(gray, w, x2, y2, x1, y2, value);
  line(gray, w, x1, y2, x1, y1, value);
}
