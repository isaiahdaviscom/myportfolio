/**
 * Development feedback widget (never shipped to production).
 *
 * Google-style "Send feedback" for reviewing the develop site:
 * - screenshot of the visible page, including fixed/sticky elements
 * - highlight / hide areas on the screenshot
 * - quote selected text and pick page elements or sections (numbered on the screenshot)
 * - page context: URL, viewport, scroll, build, recent console errors, failed requests
 * - sends to the Netlify form "site-feedback"
 *
 * Open with the Feedback button or Alt+Shift+F. Rendered only when
 * hugo.Environment != "production" (partials/feedback-widget.html) and built
 * only by non-production builds (scripts/build-pipeline.js).
 */
import './feedback.css';

const FORM_NAME = 'site-feedback';
const MAX_MESSAGE = 2000;
const UI_ATTR = 'data-feedback-ui';
const LOG_LIMIT = 20;

const state = {
  shot: null, // HTMLCanvasElement: viewport capture
  scale: 1, // screenshot pixels per CSS pixel
  captureScroll: { x: 0, y: 0 },
  marks: [], // drawn: { tool: 'highlight' | 'hide', x, y, w, h } (screenshot px)
  selections: [], // { text, heading, rects: [{ x, y, w, h }] } (document px)
  elements: [], // { selector, label, heading, text, rect } (document px)
  opener: null
};

/* ── console + error log (starts when this module loads) ─────────────────── */

const logs = [];
const pushLog = (level, parts) => {
  const message = parts
    .map(p =>
      p instanceof Error
        ? `${p.name}: ${p.message}`
        : typeof p === 'object'
          ? safeJSON(p)
          : String(p)
    )
    .join(' ')
    .slice(0, 500);
  logs.push({ level, message, at: new Date().toISOString() });
  if (logs.length > LOG_LIMIT) logs.shift();
};
const safeJSON = value => {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};
for (const level of ['error', 'warn']) {
  const original = console[level].bind(console);
  console[level] = (...args) => {
    pushLog(level, args);
    original(...args);
  };
}
window.addEventListener('error', e =>
  pushLog('error', [e.message, `${e.filename || ''}:${e.lineno || ''}`])
);
window.addEventListener('unhandledrejection', e =>
  pushLog('error', ['Unhandled rejection:', e.reason])
);

const failedRequests = () =>
  performance
    .getEntriesByType('resource')
    // responseStatus (Chromium/Firefox) is not in TypeScript's DOM types yet.
    .map(r => /** @type {PerformanceResourceTiming & { responseStatus?: number }} */ (r))
    .filter(r => r.responseStatus >= 400)
    .slice(-LOG_LIMIT)
    .map(r => `${r.responseStatus} ${r.name}`);

/* ── DOM helpers ─────────────────────────────────────────────────────────── */

const el = (tag, attrs = {}, children = []) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === false || value == null) continue;
    if (key === 'text') node.textContent = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of [].concat(children)) if (child) node.append(child);
  return node;
};

const isLocal = () => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const isUI = node =>
  !!(node instanceof Element ? node : node?.parentElement)?.closest(`[${UI_ATTR}]`);
const clip = (text, n) => (text.length > n ? `${text.slice(0, n - 1)}…` : text);
const docRect = r => ({
  x: r.left + window.scrollX,
  y: r.top + window.scrollY,
  w: r.width,
  h: r.height
});

// innerText keeps the space a <br> creates ("Isaiah<br>Davis" → "Isaiah Davis").
const headingText = h => clip((h.innerText || h.textContent).trim().replace(/\s+/g, ' '), 100);

/** Nearest heading that labels a node: its section's heading, else the closest heading above it. */
function headingFor(node) {
  const start = node instanceof Element ? node : node.parentElement;
  const section = start?.closest('section, article, header, footer, nav, aside, main, [id]');
  const own = section?.querySelector('h1, h2, h3, h4');
  if (own) return headingText(own);
  const headings = [...document.querySelectorAll('h1, h2, h3, h4')].filter(
    h => h.compareDocumentPosition(start) & Node.DOCUMENT_POSITION_FOLLOWING
  );
  const last = headings.at(-1);
  return last ? headingText(last) : '';
}

/** Short, mostly-unique CSS selector for an element (up to 4 levels). */
function selectorFor(node) {
  const parts = [];
  for (let n = node; n && n !== document.body && parts.length < 4; n = n.parentElement) {
    if (n.id) {
      parts.unshift(`#${CSS.escape(n.id)}`);
      break;
    }
    let part = n.tagName.toLowerCase();
    const cls = [...n.classList].find(c => !/^(is-|has-|js-)/.test(c));
    if (cls) part += `.${CSS.escape(cls)}`;
    // Only add :nth-of-type when tag + class still match a sibling; the index
    // itself counts every sibling with the same tag, as :nth-of-type does.
    const sameTag = n.parentElement
      ? [...n.parentElement.children].filter(c => c.tagName === n.tagName)
      : [];
    const ambiguous = sameTag.filter(c => !cls || c.classList.contains(cls)).length > 1;
    if (ambiguous) part += `:nth-of-type(${sameTag.indexOf(n) + 1})`;
    parts.unshift(part);
  }
  return parts.join(' > ');
}

const labelFor = node =>
  node.tagName.toLowerCase() +
  (node.id ? `#${node.id}` : node.classList[0] ? `.${node.classList[0]}` : '');

/* ── screenshot ──────────────────────────────────────────────────────────── */

/** Fixed/sticky elements currently on screen (outside the widget), max 8. */
function floatingElements() {
  const found = [];
  for (const node of document.body.querySelectorAll('*')) {
    if (found.length >= 8) break;
    if (isUI(node)) continue;
    const position = getComputedStyle(node).position;
    if (position !== 'fixed' && position !== 'sticky') continue;
    if (found.some(f => f.node.contains(node))) continue; // painted with its ancestor
    const r = node.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom <= 0 || r.top >= window.innerHeight) continue;
    found.push({ node, rect: r });
  }
  return found;
}

/**
 * Capture the visible viewport (the feedback UI itself is excluded).
 *
 * 1. Render the page down to the bottom of the viewport (elements below it are
 *    skipped, and the media wait is short because lazy off-screen images never
 *    finish loading), then crop to the viewport.
 * 2. The library renders as if the page were not scrolled, so fixed and sticky
 *    elements (the sticky header, floating buttons) land in the wrong place.
 *    Render each one on its own and paint it where it is on screen now.
 */
async function captureViewport() {
  const { domToCanvas } = await import('modern-screenshot');
  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  const renderHeight = Math.ceil(window.scrollY + height);
  // Stay under the ~16k px canvas limit on long, deeply scrolled pages.
  const scale = Math.max(0.5, Math.min(window.devicePixelRatio || 1, 2, 16000 / renderHeight));
  const below = height + 100;
  const floating = floatingElements();

  const full = await domToCanvas(document.documentElement, {
    width,
    height: renderHeight,
    scale,
    backgroundColor: getComputedStyle(document.body).backgroundColor || '#ffffff',
    filter: node => {
      if (!(node instanceof Element)) return true;
      if (node.hasAttribute(UI_ATTR)) return false;
      if (node === document.documentElement || node === document.body) return true;
      return node.getBoundingClientRect().top < below;
    },
    timeout: 2000
  });

  const out = document.createElement('canvas');
  out.width = Math.round(width * scale);
  out.height = Math.round(height * scale);
  const ctx = out.getContext('2d');
  ctx.drawImage(
    full,
    0,
    Math.round(window.scrollY * scale),
    out.width,
    out.height,
    0,
    0,
    out.width,
    out.height
  );

  for (const { node, rect } of floating) {
    try {
      // Translucent "frosted" backgrounds (backdrop-filter) can't be reproduced in
      // a standalone render; paint their colour opaque, which is what they look like.
      const [r, g, b, a = 1] = (getComputedStyle(node).backgroundColor.match(/[\d.]+/g) || []).map(
        Number
      );
      const backgroundColor = a > 0 && r !== undefined ? `rgb(${r}, ${g}, ${b})` : null;
      const piece = await domToCanvas(node, {
        scale,
        backgroundColor,
        width: Math.ceil(rect.width),
        height: Math.ceil(rect.height),
        filter: n => !(n instanceof Element && n.hasAttribute(UI_ATTR)),
        // Pin the clone in place: its own fixed/sticky offsets would shift it inside the render.
        style: {
          position: 'static',
          top: 'auto',
          right: 'auto',
          bottom: 'auto',
          left: 'auto',
          margin: '0',
          transform: 'none'
        },
        timeout: 1000
      });
      ctx.drawImage(
        piece,
        rect.left * scale,
        rect.top * scale,
        rect.width * scale,
        rect.height * scale
      );
    } catch (err) {
      console.info('[feedback] could not paint a fixed element', err);
    }
  }

  state.scale = scale;
  state.captureScroll = { x: window.scrollX, y: window.scrollY };
  return out;
}

/** Document-space rect → screenshot pixels (null when outside the capture). */
function toShot(r) {
  const s = state.scale;
  const x = (r.x - state.captureScroll.x) * s;
  const y = (r.y - state.captureScroll.y) * s;
  const w = r.w * s;
  const h = r.h * s;
  if (!state.shot || x + w < 0 || y + h < 0 || x > state.shot.width || y > state.shot.height)
    return null;
  return { x, y, w, h };
}

/** Screenshot with highlights, hidden areas and numbered selections/elements. */
function composite() {
  const src = state.shot;
  const canvas = document.createElement('canvas');
  canvas.width = src.width;
  canvas.height = src.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(src, 0, 0);

  const numbered = [];
  state.selections.forEach((s, i) =>
    s.rects
      .map(toShot)
      .filter(Boolean)
      .forEach(r => numbered.push({ ...r, n: `T${i + 1}` }))
  );
  state.elements.forEach((e, i) => {
    const r = toShot(e.rect);
    if (r) numbered.push({ ...r, n: `E${i + 1}` });
  });
  const highlights = [...state.marks.filter(m => m.tool === 'highlight'), ...numbered];

  if (highlights.length) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.rect(0, 0, canvas.width, canvas.height);
    highlights.forEach(m => ctx.rect(m.x + m.w, m.y, -m.w, m.h));
    ctx.fill('evenodd');
    ctx.restore();
    ctx.lineWidth = Math.max(2, canvas.width / 400);
    ctx.strokeStyle = '#facc15';
    highlights.forEach(m => ctx.strokeRect(m.x, m.y, m.w, m.h));
  }

  // Number badges (one per selection/element, on its first visible rect).
  const fontSize = Math.max(12, Math.round(canvas.width / 90));
  ctx.font = `700 ${fontSize}px system-ui, sans-serif`;
  const seen = new Set();
  numbered.forEach(m => {
    if (seen.has(m.n)) return;
    seen.add(m.n);
    const pad = fontSize * 0.35;
    const w = ctx.measureText(m.n).width + pad * 2;
    const x = Math.max(0, m.x);
    const y = Math.max(0, m.y - fontSize - pad * 2);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x, y, w, fontSize + pad * 2);
    ctx.fillStyle = '#111111';
    ctx.fillText(m.n, x + pad, y + fontSize + pad * 0.4);
  });

  ctx.fillStyle = '#000000';
  state.marks.filter(m => m.tool === 'hide').forEach(m => ctx.fillRect(m.x, m.y, m.w, m.h));
  return canvas;
}

const toBlob = canvas => new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));

/* ── text selection + element picking ────────────────────────────────────── */

/** Current page text selection (outside the widget), or null. */
function readSelection() {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
  const text = sel.toString().trim().replace(/\s+/g, ' ');
  if (!text || isUI(sel.anchorNode)) return null;
  const range = sel.getRangeAt(0);
  const rects = [...range.getClientRects()].filter(r => r.width > 1 && r.height > 1).map(docRect);
  return { text: clip(text, 1000), heading: headingFor(range.startContainer), rects };
}

/** Small non-modal bar shown while the reviewer works on the live page. */
function modeBar(message, actions) {
  const bar = el(
    'div',
    { class: 'fb-modebar', [UI_ATTR]: true, role: 'region', 'aria-label': 'Feedback' },
    [
      el('p', { class: 'fb-modebar__text', 'aria-live': 'polite', text: message }),
      el(
        'div',
        { class: 'fb-modebar__actions' },
        actions.map(a =>
          el('button', {
            type: 'button',
            class: `fb-btn ${a.primary ? 'fb-btn--primary' : 'fb-btn--ghost'}`,
            text: a.label,
            onclick: a.onclick
          })
        )
      )
    ]
  );
  document.body.append(bar);
  return bar;
}

/** "Select text" mode: the page stays usable; Add selection quotes it. */
function selectTextMode(ui) {
  ui.dialog.close();
  const done = () => {
    document.removeEventListener('keydown', onKey, true);
    bar.remove();
    ui.reopen();
  };
  const add = () => {
    const s = readSelection();
    if (!s) {
      bar.querySelector('.fb-modebar__text').textContent =
        'Nothing selected yet. Drag across some text on the page first.';
      return;
    }
    state.selections.push(s);
    window.getSelection().removeAllRanges();
    done();
  };
  const onKey = e => {
    if (e.key === 'Escape') {
      e.preventDefault();
      done();
    }
  };
  const bar = modeBar('Select text on the page, then choose Add selection. Esc cancels.', [
    { label: 'Cancel', onclick: done },
    { label: 'Add selection', primary: true, onclick: add }
  ]);
  document.addEventListener('keydown', onKey, true);
}

/** Inspector-style picker: hover to outline, ↑/↓ to change level, click to add. */
function pickMode(ui) {
  ui.dialog.close();
  let current = null;
  const trail = []; // children visited when going up, for ↓
  const box = el(
    'div',
    { class: 'fb-pick-box', [UI_ATTR]: true, 'aria-hidden': 'true' },
    el('span', { class: 'fb-pick-box__label' })
  );
  document.body.append(box);
  const status = () => bar.querySelector('.fb-modebar__text');

  const show = node => {
    current = node;
    if (!node) {
      box.hidden = true;
      return;
    }
    const r = node.getBoundingClientRect();
    Object.assign(box.style, {
      top: `${r.top}px`,
      left: `${r.left}px`,
      width: `${r.width}px`,
      height: `${r.height}px`
    });
    box.hidden = false;
    const heading = headingFor(node);
    box.firstChild.textContent = `${labelFor(node)}${heading ? ` · ${clip(heading, 40)}` : ''}`;
  };
  const onMove = e => {
    const target = document.elementFromPoint(e.clientX, e.clientY);
    if (!target || isUI(target) || target === current) return;
    trail.length = 0;
    show(target);
  };
  const onClick = e => {
    if (isUI(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    if (!current) return;
    state.elements.push({
      selector: selectorFor(current),
      label: labelFor(current),
      heading: headingFor(current),
      text: clip((current.innerText || current.textContent || '').trim().replace(/\s+/g, ' '), 160),
      rect: docRect(current.getBoundingClientRect())
    });
    status().textContent = `Added E${state.elements.length}: ${labelFor(current)}. Pick another, or choose Done.`;
  };
  const onKey = e => {
    if (e.key === 'Escape') finish();
    else if (e.key === 'Enter') finish();
    else if (
      e.key === 'ArrowUp' &&
      current?.parentElement &&
      current.parentElement !== document.documentElement
    ) {
      e.preventDefault();
      trail.push(current);
      show(current.parentElement);
    } else if (e.key === 'ArrowDown' && trail.length) {
      e.preventDefault();
      show(trail.pop());
    }
  };
  const finish = () => {
    document.removeEventListener('pointermove', onMove, true);
    document.removeEventListener('click', onClick, true);
    document.removeEventListener('keydown', onKey, true);
    box.remove();
    bar.remove();
    ui.reopen();
  };
  const bar = modeBar(
    'Hover to outline an element. ↑ selects its parent section, ↓ goes back. Click to add. Enter or Esc to finish.',
    [{ label: 'Done', primary: true, onclick: finish }]
  );
  document.addEventListener('pointermove', onMove, true);
  document.addEventListener('click', onClick, true);
  document.addEventListener('keydown', onKey, true);
}

/* ── dialog ──────────────────────────────────────────────────────────────── */

function buildDialog(trigger) {
  const status = el('p', { class: 'fb-status', role: 'status', 'aria-live': 'polite' });
  const preview = el('img', { class: 'fb-preview__img', alt: 'Screenshot that will be sent' });
  const previewWrap = el('div', { class: 'fb-preview' }, [
    preview,
    el('div', { class: 'fb-preview__actions' }, [
      el('button', {
        type: 'button',
        class: 'fb-btn fb-btn--ghost',
        'data-action': 'annotate',
        text: 'Highlight or hide areas'
      })
    ])
  ]);
  const contextList = el('ul', { class: 'fb-context', 'aria-label': 'Selected text and elements' });

  const chips = (name, values, checked) =>
    values.map(label =>
      el('label', { class: 'fb-chip' }, [
        el('input', {
          type: 'radio',
          name,
          value: label.toLowerCase(),
          checked: label === checked
        }),
        el('span', { text: label })
      ])
    );

  const form = el('form', { class: 'fb-form', novalidate: true }, [
    el('fieldset', { class: 'fb-field' }, [
      el('legend', { class: 'fb-label', text: 'Type' }),
      el(
        'div',
        { class: 'fb-chips' },
        chips('category', ['Bug', 'Content', 'Design', 'Idea'], 'Bug')
      )
    ]),
    el('fieldset', { class: 'fb-field' }, [
      el('legend', { class: 'fb-label', text: 'Priority' }),
      el('div', { class: 'fb-chips' }, chips('priority', ['Low', 'Normal', 'High'], 'Normal'))
    ]),
    el('div', { class: 'fb-field' }, [
      el('label', { class: 'fb-label', for: 'fb-message', text: 'What did you notice?' }),
      el('textarea', {
        id: 'fb-message',
        name: 'message',
        rows: '5',
        maxlength: String(MAX_MESSAGE),
        required: true,
        placeholder:
          'Describe the issue or suggestion. Refer to marked items as T1, E1… Steps to reproduce help for bugs.'
      })
    ]),
    el('div', { class: 'fb-field' }, [
      el('span', { class: 'fb-label', text: 'Point to it' }),
      el('div', { class: 'fb-tools' }, [
        el('button', {
          type: 'button',
          class: 'fb-btn fb-btn--ghost',
          'data-action': 'select-text',
          text: 'Select text'
        }),
        el('button', {
          type: 'button',
          class: 'fb-btn fb-btn--ghost',
          'data-action': 'pick',
          text: 'Pick element or section'
        })
      ]),
      contextList
    ]),
    el('div', { class: 'fb-field' }, [
      el('label', { class: 'fb-check' }, [
        el('input', { type: 'checkbox', name: 'include_screenshot', checked: true }),
        el('span', { text: 'Include screenshot' })
      ]),
      previewWrap
    ]),
    el('div', { class: 'fb-field' }, [
      el('label', { class: 'fb-label', for: 'fb-name', text: 'Your name (optional)' }),
      // Not name="name": form.name would return the <form>'s own name attribute.
      el('input', {
        id: 'fb-name',
        name: 'reporter',
        type: 'text',
        autocomplete: 'name',
        maxlength: '100'
      })
    ]),
    el('p', {
      class: 'fb-note',
      text: 'Also sends this page’s address, screen size, browser, build and recent console errors. Development site only. Shortcut: Alt+Shift+F.'
    }),
    status,
    el('div', { class: 'fb-actions' }, [
      el('button', {
        type: 'button',
        class: 'fb-btn fb-btn--ghost',
        'data-action': 'cancel',
        text: 'Cancel'
      }),
      el('button', { type: 'submit', class: 'fb-btn fb-btn--primary', text: 'Send' })
    ])
  ]);

  const dialog = el(
    'dialog',
    { class: 'fb-dialog', [UI_ATTR]: true, 'aria-labelledby': 'fb-title' },
    [
      el('header', { class: 'fb-dialog__head' }, [
        el('h2', { id: 'fb-title', class: 'fb-dialog__title', text: 'Send feedback' }),
        el('span', { class: 'fb-badge', text: 'Development' })
      ]),
      form
    ]
  );

  const renderContext = () => {
    contextList.replaceChildren(
      ...state.selections.map((s, i) =>
        el('li', { class: 'fb-context__item' }, [
          el('span', { class: 'fb-context__tag', text: `T${i + 1}` }),
          el('q', { class: 'fb-context__text', text: clip(s.text, 140) }),
          el('button', {
            type: 'button',
            class: 'fb-context__remove',
            'aria-label': `Remove T${i + 1}`,
            'data-remove': `s${i}`,
            text: '×'
          })
        ])
      ),
      ...state.elements.map((e, i) =>
        el('li', { class: 'fb-context__item' }, [
          el('span', { class: 'fb-context__tag', text: `E${i + 1}` }),
          el('span', { class: 'fb-context__text' }, [
            el('code', { text: e.label }),
            document.createTextNode(e.heading ? ` in “${clip(e.heading, 50)}”` : '')
          ]),
          el('button', {
            type: 'button',
            class: 'fb-context__remove',
            'aria-label': `Remove E${i + 1}`,
            'data-remove': `e${i}`,
            text: '×'
          })
        ])
      )
    );
    contextList.hidden = !state.selections.length && !state.elements.length;
  };

  const refreshPreview = () => {
    renderContext();
    const on = form.include_screenshot.checked && state.shot;
    previewWrap.hidden = !on;
    if (on) preview.src = composite().toDataURL('image/jpeg', 0.8);
  };

  const ui = {
    dialog,
    form,
    status,
    refreshPreview,
    reopen: () => {
      refreshPreview();
      dialog.showModal();
    }
  };

  form.include_screenshot.addEventListener('change', refreshPreview);
  form.addEventListener('click', e => {
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action === 'cancel') dialog.close();
    if (action === 'annotate') openEditor(ui);
    if (action === 'select-text') selectTextMode(ui);
    if (action === 'pick') pickMode(ui);
    const remove = e.target.closest('[data-remove]')?.dataset.remove;
    if (remove) {
      const list = remove[0] === 's' ? state.selections : state.elements;
      list.splice(Number(remove.slice(1)), 1);
      refreshPreview();
    }
  });
  dialog.addEventListener('close', () => {
    if (!document.querySelector('.fb-modebar, .fb-editor')) trigger.focus();
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    const message = form.message.value.trim();
    if (!message) {
      status.textContent = 'Please describe what you noticed.';
      form.message.focus();
      return;
    }
    const send = form.querySelector('[type="submit"]');
    send.disabled = true;
    status.textContent = 'Sending…';

    const b = trigger.dataset;
    const data = new FormData();
    data.append('form-name', FORM_NAME);
    data.append('category', form.category.value);
    data.append('priority', form.priority.value);
    data.append('message', message);
    data.append('name', form.reporter.value.trim());
    data.append('page_url', location.href);
    data.append('page_title', document.title);
    data.append(
      'viewport',
      `${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio || 1}x`
    );
    data.append(
      'scroll',
      `${Math.round(state.captureScroll.y)} / ${document.documentElement.scrollHeight}`
    );
    data.append('user_agent', navigator.userAgent);
    data.append('color_scheme', document.documentElement.getAttribute('data-theme') || 'system');
    data.append(
      'build',
      [b.buildContext, b.buildBranch, b.buildCommit].filter(Boolean).join(' · ')
    );
    data.append(
      'selections',
      state.selections
        .map((s, i) => `T${i + 1}${s.heading ? ` [${s.heading}]` : ''}: “${s.text}”`)
        .join('\n')
    );
    data.append(
      'elements',
      state.elements
        .map(
          (x, i) =>
            `E${i + 1}: ${x.selector}${x.heading ? ` [${x.heading}]` : ''}${x.text ? ` “${x.text}”` : ''}`
        )
        .join('\n')
    );
    data.append('console', logs.map(l => `${l.at} ${l.level}: ${l.message}`).join('\n'));
    data.append('failed_requests', failedRequests().join('\n'));
    data.append('marks', JSON.stringify(state.marks));
    if (form.include_screenshot.checked && state.shot) {
      const blob = await toBlob(composite());
      if (blob) data.append('screenshot', blob, `feedback-${Date.now()}.jpg`);
    }

    try {
      const res = await fetch('/', { method: 'POST', body: data });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      status.textContent = 'Thanks, your feedback was sent.';
      form.reset();
      state.marks = [];
      state.selections = [];
      state.elements = [];
      setTimeout(() => dialog.close(), 1200);
    } catch (err) {
      status.textContent = isLocal()
        ? 'Not sent: Netlify Forms only works on the deployed development site. Details are in the console.'
        : `Couldn’t send (${err.message}). Please try again.`;
      if (isLocal())
        console.info(
          '[feedback] payload',
          Object.fromEntries([...data].filter(([k]) => k !== 'screenshot'))
        );
    } finally {
      send.disabled = false;
    }
  });

  return ui;
}

/* ── annotation editor ───────────────────────────────────────────────────── */

/** Full-screen editor: drag to highlight or hide parts of the screenshot. */
function openEditor(ui) {
  ui.dialog.close();
  const before = state.marks.slice();
  let tool = 'highlight';
  let drag = null;

  const canvas = el('canvas', {
    class: 'fb-editor__canvas',
    'aria-label': 'Screenshot. Drag to mark an area.'
  });
  canvas.width = state.shot.width;
  canvas.height = state.shot.height;
  const ctx = canvas.getContext('2d');
  const draw = preview => {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(composite(), 0, 0);
    if (preview) {
      ctx.lineWidth = Math.max(2, canvas.width / 400);
      ctx.setLineDash([8, 6]);
      ctx.strokeStyle = tool === 'hide' ? '#000000' : '#facc15';
      ctx.strokeRect(preview.x, preview.y, preview.w, preview.h);
      ctx.setLineDash([]);
    }
  };
  const toImage = e => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * canvas.height
    };
  };
  const rectFrom = (a, b) => ({
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y)
  });

  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture(e.pointerId);
    drag = toImage(e);
  });
  canvas.addEventListener('pointermove', e => drag && draw(rectFrom(drag, toImage(e))));
  canvas.addEventListener('pointerup', e => {
    if (!drag) return;
    const r = rectFrom(drag, toImage(e));
    drag = null;
    if (r.w > 6 && r.h > 6) state.marks.push({ tool, ...r });
    draw();
  });

  const toolBtn = (name, label) =>
    el('button', {
      type: 'button',
      class: 'fb-btn fb-btn--tool',
      'aria-pressed': String(tool === name),
      'data-tool': name,
      text: label,
      onclick: e => {
        tool = name;
        toolbar
          .querySelectorAll('[data-tool]')
          .forEach(b => b.setAttribute('aria-pressed', String(b === e.currentTarget)));
      }
    });

  const undo = () => {
    state.marks.pop();
    draw();
  };
  const finish = keep => {
    if (!keep) state.marks = before;
    document.removeEventListener('keydown', onKey, true);
    editor.remove();
    ui.reopen();
  };
  const onKey = e => {
    if (e.key === 'Escape') finish(false);
    if (e.key === 'Enter') finish(true);
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') undo();
  };

  const toolbar = el(
    'div',
    { class: 'fb-editor__bar', role: 'toolbar', 'aria-label': 'Annotation tools' },
    [
      toolBtn('highlight', 'Highlight'),
      toolBtn('hide', 'Hide'),
      el('button', { type: 'button', class: 'fb-btn fb-btn--ghost', text: 'Undo', onclick: undo }),
      el('span', {
        class: 'fb-editor__hint',
        text: 'Drag on the screenshot. Esc cancels, Enter saves.'
      }),
      el('button', {
        type: 'button',
        class: 'fb-btn fb-btn--ghost',
        text: 'Cancel',
        onclick: () => finish(false)
      }),
      el('button', {
        type: 'button',
        class: 'fb-btn fb-btn--primary',
        text: 'Done',
        onclick: () => finish(true)
      })
    ]
  );

  const editor = el(
    'div',
    {
      class: 'fb-editor',
      [UI_ATTR]: true,
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': 'Mark up screenshot'
    },
    [toolbar, el('div', { class: 'fb-editor__stage' }, canvas)]
  );
  document.body.append(editor);
  document.addEventListener('keydown', onKey, true);
  draw();
  toolbar.querySelector('[data-tool="highlight"]').focus();
}

/* ── toolbar placement + collapse ────────────────────────────────────────── */

/**
 * Keep the toolbar in the bottom-left corner, and raise it just above the
 * cookie banner only while the banner is actually on screen (it is hidden via
 * the hidden attribute and inline display:none, after its own script runs, so
 * measure instead of guessing from markup).
 */
function dockDevbar(bar) {
  const banner = /** @type {HTMLElement | null} */ (document.querySelector('[data-cookie-banner]'));
  const gap = 16;
  const place = () => {
    let bottom = gap;
    if (banner && !banner.hidden) {
      const cs = getComputedStyle(banner);
      const r = banner.getBoundingClientRect();
      if (
        cs.display !== 'none' &&
        cs.visibility !== 'hidden' &&
        r.height > 0 &&
        r.top < window.innerHeight
      ) {
        bottom = Math.max(gap, Math.round(window.innerHeight - r.top + 12));
      }
    }
    bar.style.setProperty('--fb-devbar-bottom', `${bottom}px`);
  };
  place();
  window.addEventListener('resize', place);
  if (banner) {
    new MutationObserver(place).observe(banner, {
      attributes: true,
      attributeFilter: ['hidden', 'style', 'class']
    });
    if ('ResizeObserver' in window) new ResizeObserver(place).observe(banner);
  }
}

/** The build chip collapses/expands the tools; the choice is remembered. */
function collapsibleDevbar(bar) {
  const toggle = bar.querySelector('[data-devbar-toggle]');
  if (!toggle) return;
  const KEY = 'fb-devbar-collapsed';
  const apply = collapsed => {
    bar.toggleAttribute('data-collapsed', collapsed);
    toggle.setAttribute('aria-expanded', String(!collapsed));
  };
  let stored = null;
  try {
    stored = localStorage.getItem(KEY);
  } catch {
    /* storage unavailable: start expanded */
  }
  apply(stored === '1');
  toggle.addEventListener('click', () => {
    const collapsed = !bar.hasAttribute('data-collapsed');
    apply(collapsed);
    try {
      localStorage.setItem(KEY, collapsed ? '1' : '0');
    } catch {
      /* ignore */
    }
  });
}

/* ── boot ────────────────────────────────────────────────────────────────── */

function init() {
  const bar = document.querySelector('.fb-devbar');
  if (bar) {
    dockDevbar(bar);
    collapsibleDevbar(bar);
  }
  const trigger = /** @type {HTMLButtonElement | null} */ (
    document.querySelector('[data-feedback-trigger]')
  );
  if (!trigger) return;
  let ui = null;
  let busy = false;

  const open = async () => {
    if (busy || ui?.dialog.open || document.querySelector('.fb-modebar, .fb-editor')) return;
    busy = true;
    ui ??= buildDialog(trigger);
    if (!ui.dialog.isConnected) document.body.append(ui.dialog);
    // A selection made before opening is quoted automatically.
    const preselected = readSelection();
    state.marks = [];
    state.selections = preselected ? [preselected] : [];
    state.elements = [];
    trigger.disabled = true;
    trigger.setAttribute('aria-busy', 'true');
    const label = trigger.lastChild;
    const original = label.textContent;
    label.textContent = ' Capturing…';
    try {
      state.shot = await captureViewport();
      ui.status.textContent = '';
    } catch (err) {
      console.warn('[feedback] screenshot failed', err);
      state.shot = null;
      ui.form.include_screenshot.checked = false;
      ui.status.textContent = 'Screenshot unavailable on this page; you can still send a note.';
    } finally {
      trigger.disabled = false;
      trigger.removeAttribute('aria-busy');
      label.textContent = original;
      busy = false;
    }
    ui.reopen();
    ui.form.message.focus();
  };

  trigger.addEventListener('click', open);
  document.addEventListener('keydown', e => {
    if (e.altKey && e.shiftKey && (e.key === 'F' || e.key === 'f' || e.code === 'KeyF')) {
      e.preventDefault();
      open();
    }
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
