/**
 * Development feedback widget (never shipped to production).
 *
 * Google-style "Send feedback": capture the visible page, let the reviewer
 * highlight or hide areas, add a note and send it to Netlify Forms
 * ("site-feedback") with page context. The screenshot library is loaded only
 * when a report starts.
 *
 * Rendered only when hugo.Environment != "production" (see
 * partials/feedback-widget.html) and built only by non-production builds
 * (scripts/build-pipeline.js).
 */
import './feedback.css';

const FORM_NAME = 'site-feedback';
const MAX_MESSAGE = 2000;
const UI_ATTR = 'data-feedback-ui';

const state = {
  shot: null, // HTMLCanvasElement: raw viewport capture
  marks: [], // { tool: 'highlight' | 'hide', x, y, w, h } in screenshot pixels
  includeShot: true,
  opener: null
};

/* ── helpers ─────────────────────────────────────────────────────────────── */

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

/**
 * Capture the visible viewport (the feedback UI itself is excluded).
 *
 * Renders the document only down to the bottom of the viewport and skips
 * elements that sit entirely below it (they can't affect the layout above and
 * would only cost image fetches), then crops to the viewport. Rendering a whole
 * long page instead took 12–15 s and can exceed browser canvas limits.
 */
async function captureViewport() {
  const { domToCanvas } = await import('modern-screenshot');
  const width = document.documentElement.clientWidth;
  const height = window.innerHeight;
  const renderHeight = Math.ceil(window.scrollY + height);
  // Stay under the ~16k px canvas limit on long, deeply scrolled pages.
  const scale = Math.max(0.5, Math.min(window.devicePixelRatio || 1, 2, 16000 / renderHeight));
  const below = height + 100;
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
    // Media-load wait: on-screen images are already loaded, and lazy off-screen
    // ones never finish, so a long timeout only adds dead time (15 s → ~3 s total).
    timeout: 2000
  });
  // Crop the full-document render down to what the reviewer is looking at.
  const out = document.createElement('canvas');
  out.width = Math.round(width * scale);
  out.height = Math.round(height * scale);
  out
    .getContext('2d')
    .drawImage(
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
  return out;
}

/** Screenshot with highlight/hide marks applied (Google-style). */
function composite() {
  const src = state.shot;
  const canvas = document.createElement('canvas');
  canvas.width = src.width;
  canvas.height = src.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(src, 0, 0);
  const highlights = state.marks.filter(m => m.tool === 'highlight');
  if (highlights.length) {
    // Dim everything, then punch the highlighted areas back to full brightness.
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.rect(0, 0, canvas.width, canvas.height);
    highlights.forEach(m => ctx.rect(m.x + m.w, m.y, -m.w, m.h)); // reverse winding = hole
    ctx.fill('evenodd');
    ctx.restore();
    ctx.lineWidth = Math.max(2, canvas.width / 400);
    ctx.strokeStyle = '#facc15';
    highlights.forEach(m => ctx.strokeRect(m.x, m.y, m.w, m.h));
  }
  ctx.fillStyle = '#000000';
  state.marks.filter(m => m.tool === 'hide').forEach(m => ctx.fillRect(m.x, m.y, m.w, m.h));
  return canvas;
}

const toBlob = canvas => new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85));

/* ── UI ──────────────────────────────────────────────────────────────────── */

function buildDialog() {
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

  const categories = ['Bug', 'Content', 'Design', 'Idea'].map((label, i) =>
    el('label', { class: 'fb-chip' }, [
      el('input', {
        type: 'radio',
        name: 'category',
        value: label.toLowerCase(),
        checked: i === 0
      }),
      el('span', { text: label })
    ])
  );

  const form = el('form', { class: 'fb-form', novalidate: true }, [
    el('fieldset', { class: 'fb-field' }, [
      el('legend', { class: 'fb-label', text: 'Type' }),
      el('div', { class: 'fb-chips' }, categories)
    ]),
    el('div', { class: 'fb-field' }, [
      el('label', { class: 'fb-label', for: 'fb-message', text: 'What did you notice?' }),
      el('textarea', {
        id: 'fb-message',
        name: 'message',
        rows: '5',
        maxlength: String(MAX_MESSAGE),
        required: true,
        placeholder: 'Describe the issue or suggestion. Steps to reproduce help for bugs.'
      })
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
      text: 'Also sends this page’s address, your screen size and browser. Only visible on the development site.'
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

  const refreshPreview = () => {
    const on = form.include_screenshot.checked && state.shot;
    previewWrap.hidden = !on;
    if (on) preview.src = composite().toDataURL('image/jpeg', 0.8);
  };

  form.include_screenshot.addEventListener('change', refreshPreview);
  form.addEventListener('click', e => {
    const action = e.target.closest('[data-action]')?.dataset.action;
    if (action === 'cancel') dialog.close();
    if (action === 'annotate') openEditor(dialog, refreshPreview);
  });
  dialog.addEventListener('close', () => state.opener?.focus());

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

    const data = new FormData();
    data.append('form-name', FORM_NAME);
    data.append('category', form.category.value);
    data.append('message', message);
    data.append('name', form.reporter.value.trim());
    data.append('page_url', location.href);
    data.append('page_title', document.title);
    data.append(
      'viewport',
      `${window.innerWidth}×${window.innerHeight} @${window.devicePixelRatio || 1}x`
    );
    data.append('user_agent', navigator.userAgent);
    data.append('color_scheme', document.documentElement.getAttribute('data-theme') || 'system');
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

  return { dialog, form, refreshPreview, status };
}

/** Full-screen editor: drag to highlight or hide parts of the screenshot. */
function openEditor(dialog, onDone) {
  dialog.close();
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

  const finish = keep => {
    if (!keep) state.marks = before;
    document.removeEventListener('keydown', onKey);
    editor.remove();
    dialog.showModal();
    onDone();
  };
  const onKey = e => {
    if (e.key === 'Escape') finish(false);
    if (e.key === 'Enter') finish(true);
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') {
      state.marks.pop();
      draw();
    }
  };

  const toolbar = el(
    'div',
    { class: 'fb-editor__bar', role: 'toolbar', 'aria-label': 'Annotation tools' },
    [
      toolBtn('highlight', 'Highlight'),
      toolBtn('hide', 'Hide'),
      el('button', {
        type: 'button',
        class: 'fb-btn fb-btn--ghost',
        text: 'Undo',
        onclick: () => {
          state.marks.pop();
          draw();
        }
      }),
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
  document.addEventListener('keydown', onKey);
  draw();
  toolbar.querySelector('[data-tool="highlight"]').focus();
}

/* ── boot ────────────────────────────────────────────────────────────────── */

function init() {
  const trigger = document.querySelector('[data-feedback-trigger]');
  if (!trigger) return;
  let ui = null;

  trigger.addEventListener('click', async () => {
    state.opener = trigger;
    ui ??= buildDialog();
    if (!ui.dialog.isConnected) document.body.append(ui.dialog);
    trigger.disabled = true;
    trigger.setAttribute('aria-busy', 'true');
    const label = trigger.lastChild;
    const original = label.textContent;
    label.textContent = ' Capturing…';
    state.marks = [];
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
    }
    ui.refreshPreview();
    ui.dialog.showModal();
    ui.form.message.focus();
  });
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
