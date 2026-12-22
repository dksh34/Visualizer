/**
 * Strips a solid white background from an uploaded pixel-art CD image:
 * flood-fills from the image border, clearing every border-connected white pixel.
 * Returns a canvas with the cleaned sprite.
 */
export function stripWhiteBackground(img) {
  const maxSide = 256;
  const naturalW = img.naturalWidth || img.width;
  const naturalH = img.naturalHeight || img.height;
  if (!naturalW || !naturalH) return null;

  const scale = Math.min(1, maxSide / Math.max(naturalW, naturalH));
  const w = Math.max(1, Math.round(naturalW * scale));
  const h = Math.max(1, Math.round(naturalH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.imageSmoothingEnabled = false;
  c.clearRect(0, 0, w, h);
  c.drawImage(img, 0, 0, w, h);

  let imageData;
  try {
    imageData = c.getImageData(0, 0, w, h);
  } catch {
    return canvas;
  }
  const d = imageData.data;

  const isWhite = (p) => {
    const i = p * 4;
    return d[i] >= 236 && d[i + 1] >= 236 && d[i + 2] >= 236 && d[i + 3] > 8;
  };

  const visited = new Uint8Array(w * h);
  const stack = [];
  const push = (p) => {
    if (p >= 0 && p < w * h && !visited[p]) stack.push(p);
  };

  for (let x = 0; x < w; x++) {
    push(x);
    push((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    push(y * w);
    push(y * w + w - 1);
  }

  while (stack.length) {
    const p = stack.pop();
    if (visited[p]) continue;
    visited[p] = 1;
    if (!isWhite(p)) continue;
    d[p * 4 + 3] = 0;
    const x = p % w;
    const y = (p / w) | 0;
    if (x > 0) push(p - 1);
    if (x < w - 1) push(p + 1);
    if (y > 0) push(p - w);
    if (y < h - 1) push(p + w);
  }

  c.putImageData(imageData, 0, 0);
  return canvas;
}

export function loadImage(url) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}
