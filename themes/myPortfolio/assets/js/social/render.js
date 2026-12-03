/**
 * Canvas rendering for the social preview tool: export-size images (cover crop with
 * zoom and focal point) and simple branded text slides from portfolio content.
 */
import { SPECS } from './specs.js';

const FONT = 'Inter, "Inter Fallback", system-ui, sans-serif';
/**
 * Slide colours per brand. Studio values come from the [data-brand='studio']
 * tokens (src/css/theme/tokens.css); every pairing passes WCAG AA.
 */
const BRANDS = {
  professional: {
    bg: '#f2f3f0',
    ink: '#111715',
    muted: '#46514b',
    accent: '#0051e0',
    onImage: '#a5c0ff',
    white: '#ffffff',
    wordmark: 'isaiahdavis.com'
  },
  studio: {
    bg: '#faf5d6',
    ink: '#181818',
    muted: '#4a4528',
    accent: '#7a6400',
    onImage: '#e6d34b',
    white: '#ffffff',
    wordmark: 'Isaiah Davis Designs'
  }
};
let COLORS = BRANDS.professional;

/** @param {string} name 'professional' or 'studio' */
export function setBrand(name) {
  COLORS = BRANDS[name] || BRANDS.professional;
}

/** No zoom, centred: the photo's default position. */
export const NO_CROP = { zoom: 1, focusX: 0.5, focusY: 0.5 };

/**
 * Draw an image to cover a box, zoomed and positioned by the slide's sliders.
 * Only the photo moves: text drawn afterwards stays where the design puts it.
 * @param {CanvasRenderingContext2D} ctx
 * @param {HTMLImageElement} img
 * @param {number} x @param {number} y @param {number} w @param {number} h
 * @param {{zoom:number,focusX:number,focusY:number}} [view]
 */
function drawCover(ctx, img, x, y, w, h, view = NO_CROP) {
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight) * (view.zoom || 1);
  const iw = img.naturalWidth * scale;
  const ih = img.naturalHeight * scale;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, x - (iw - w) * view.focusX, y - (ih - h) * view.focusY, iw, ih);
  ctx.restore();
}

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

/**
 * The whole picture centred on the brand background, so wide screenshots are not
 * cut down to the slide's shape.
 * @param {HTMLImageElement} img
 * @param {{w:number,h:number}} size
 */
export function fitSlide(img, size, view = NO_CROP) {
  const canvas = document.createElement('canvas');
  canvas.width = size.w;
  canvas.height = size.h;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, size.w, size.h);
  const scale = Math.min(size.w / img.naturalWidth, size.h / img.naturalHeight) * (view.zoom || 1);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.imageSmoothingQuality = 'high';
  // centred at 0.5; the sliders slide the picture within (or past) the frame
  ctx.drawImage(img, (size.w - w) * view.focusX, (size.h - h) * view.focusY, w, h);
  return canvas.toDataURL('image/png');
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

/** Keep at most `max` lines; mark a cut with an ellipsis. */
function clamp(lines, max) {
  if (lines.length <= max) return lines;
  const kept = lines.slice(0, Math.max(max, 1));
  kept[kept.length - 1] = `${kept[kept.length - 1].replace(/[\s,;:.—-]+$/, '')}…`;
  return kept;
}

/**
 * A branded slide: optional cover image on top, then eyebrow, title and summary.
 * Text stays inside the centre 3:4 area so the profile grid never cuts it.
 * @param {{size:{w:number,h:number}, eyebrow:string, title:string, summary?:string, image?:HTMLImageElement, view?:{zoom:number,focusX:number,focusY:number}, footer?:string, bottomInset?:number}} o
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
    drawCover(ctx, o.image, 0, 0, w, imageH, o.view);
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
  for (const line of clamp(wrap(ctx, o.title, maxWidth), 5)) {
    ctx.fillText(line, x, y);
    y += titleSize * 1.15;
  }

  if (o.summary) {
    y += 24;
    ctx.fillStyle = COLORS.muted;
    ctx.font = `400 38px ${FONT}`;
    const room = Math.floor((h - (o.bottomInset || 0) - 170 - y) / 56) + 1;
    for (const line of clamp(wrap(ctx, o.summary, maxWidth), room)) {
      ctx.fillText(line, x, y);
      y += 56;
    }
  }

  const base = h - (o.bottomInset || 0);
  ctx.fillStyle = COLORS.accent;
  ctx.fillRect(x, base - 112, 72, 6);
  ctx.fillStyle = COLORS.muted;
  ctx.font = `600 30px ${FONT}`;
  ctx.fillText(o.footer || COLORS.wordmark, x, base - 56);
  return canvas.toDataURL('image/png');
}

/**
 * Story-like opening: the image full-bleed with a darkened foot and a large hook line.
 * @param {{size:{w:number,h:number}, image:HTMLImageElement, view?:{zoom:number,focusX:number,focusY:number}, eyebrow:string, hook:string, footer?:string, bottomInset?:number}} o
 */
export async function hookSlide(o) {
  await document.fonts.ready;
  const { w, h } = o.size;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  drawCover(ctx, o.image, 0, 0, w, h, o.view);
  const shade = ctx.createLinearGradient(0, h * 0.25, 0, h);
  shade.addColorStop(0, 'rgba(10,14,12,0)');
  shade.addColorStop(1, 'rgba(10,14,12,0.92)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, w, h);

  // stay inside the 3:4 centre crop the profile grid keeps
  const safeWidth = Math.min(w, h * SPECS.gridRatio);
  const x = (w - safeWidth) / 2 + 72;
  ctx.font = `700 84px ${FONT}`;
  const lines = clamp(wrap(ctx, o.hook, safeWidth - 144), 5);
  const gridBottom = (h + w / SPECS.gridRatio) / 2;
  const base = Math.min(h - (o.bottomInset || 0), Math.min(h, gridBottom)) - 120;
  let y = base - (lines.length - 1) * 96;
  ctx.fillStyle = COLORS.onImage;
  ctx.font = `700 32px ${FONT}`;
  ctx.fillText(o.eyebrow.toUpperCase(), x, y - 112);
  ctx.fillStyle = COLORS.white;
  ctx.font = `700 84px ${FONT}`;
  for (const line of lines) {
    ctx.fillText(line, x, y);
    y += 96;
  }
  ctx.font = `600 30px ${FONT}`;
  ctx.fillText(o.footer || COLORS.wordmark, x, base + 72);
  return canvas.toDataURL('image/jpeg', 0.92);
}
