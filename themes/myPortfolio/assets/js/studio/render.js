/**
 * Canvas rendering for the preview studio: export-size images (cover crop with
 * zoom and focal point) and simple branded text slides from portfolio content.
 */
import { SPECS } from './specs.js';

const FONT = 'Inter, "Inter Fallback", system-ui, sans-serif';
const COLORS = {
  bg: '#f2f3f0',
  ink: '#111715',
  muted: '#46514b',
  accent: '#0051e0',
  white: '#ffffff'
};

/** @param {string} src @returns {Promise<HTMLImageElement>} */
export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image could not be read'));
    img.src = src;
  });
}

/**
 * Draw the slide into the export size: scale to cover, then zoom and move.
 * @param {HTMLImageElement} img
 * @param {{w:number,h:number}} size
 * @param {{zoom:number,focusX:number,focusY:number}} view
 */
export function renderCrop(img, size, view) {
  const canvas = document.createElement('canvas');
  canvas.width = size.w;
  canvas.height = size.h;
  const ctx = canvas.getContext('2d');
  const scale = Math.max(size.w / img.naturalWidth, size.h / img.naturalHeight) * view.zoom;
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, -(w - size.w) * view.focusX, -(h - size.h) * view.focusY, w, h);
  return canvas.toDataURL('image/jpeg', 0.92);
}

/** Wrap text to a width; returns lines. */
function wrap(ctx, text, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * A branded slide: optional cover image on top, then eyebrow, title and summary.
 * Text stays inside the centre 3:4 area so the profile grid never cuts it.
 * @param {{size:{w:number,h:number}, eyebrow:string, title:string, summary?:string, image?:HTMLImageElement, footer?:string}} o
 */
export async function textSlide(o) {
  await document.fonts.ready;
  const { w, h } = o.size;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, w, h);

  // keep text inside the 3:4 centre crop, with margin
  const safeWidth = Math.min(w, h * SPECS.gridRatio);
  const x = (w - safeWidth) / 2 + 72;
  const maxWidth = safeWidth - 144;
  // text-only slides sit a little above centre; with an image the text follows it
  let y = Math.round(h * 0.28);

  if (o.image) {
    const imageH = Math.round(h * 0.48);
    const scale = Math.max(w / o.image.naturalWidth, imageH / o.image.naturalHeight);
    const iw = o.image.naturalWidth * scale;
    const ih = o.image.naturalHeight * scale;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, imageH);
    ctx.clip();
    ctx.drawImage(o.image, (w - iw) / 2, (imageH - ih) / 2, iw, ih);
    ctx.restore();
    y = imageH + 90;
  }

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = COLORS.accent;
  ctx.font = `700 32px ${FONT}`;
  ctx.fillText(o.eyebrow.toUpperCase(), x, y);
  const titleSize = o.image ? 68 : 88;
  y += titleSize + 24;

  ctx.fillStyle = COLORS.ink;
  ctx.font = `700 ${titleSize}px ${FONT}`;
  for (const line of wrap(ctx, o.title, maxWidth).slice(0, 5)) {
    ctx.fillText(line, x, y);
    y += titleSize * 1.15;
  }

  if (o.summary) {
    y += 24;
    ctx.fillStyle = COLORS.muted;
    ctx.font = `400 38px ${FONT}`;
    for (const line of wrap(ctx, o.summary, maxWidth)) {
      if (y > h - 170) break;
      ctx.fillText(line, x, y);
      y += 56;
    }
  }

  ctx.fillStyle = COLORS.accent;
  ctx.fillRect(x, h - 112, 72, 6);
  ctx.fillStyle = COLORS.muted;
  ctx.font = `600 30px ${FONT}`;
  ctx.fillText(o.footer || 'isaiahdavis.com', x, h - 56);
  return canvas.toDataURL('image/png');
}
