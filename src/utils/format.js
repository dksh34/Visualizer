export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function trackLabel(index, name) {
  const num = String(index + 1).padStart(2, '0');
  const clean = String(name || 'UNTITLED')
    .replace(/\.[^.]+$/, '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_');
  return `${num} // ${clean}`;
}

export function pad2(value) {
  return String(value).padStart(2, '0');
}
