/* ==========================================================
   Noir — App
   ========================================================== */
'use strict';

// ---------- Grundlagen ----------
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const enc = encodeURIComponent;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const appEl = $('#app');
const layer = $('#layer');

const S = {
  me: null,
  badges: { notifications: 0, messages: 0 },
  posts: new Map(),
  nav: 0,
  cleanup: [],
  stack: [],
  scroll: new Map(),
  sheets: [],
};

// ---------- Icons ----------
const I = {
  home: '<path d="M3.8 10.3 12 3.8l8.2 6.5v8.4a1.8 1.8 0 0 1-1.8 1.8H15v-6h-6v6H5.6a1.8 1.8 0 0 1-1.8-1.8z"/>',
  homeF: '<path d="M3.8 10.3 12 3.8l8.2 6.5v8.4a1.8 1.8 0 0 1-1.8 1.8H15v-6h-6v6H5.6a1.8 1.8 0 0 1-1.8-1.8z" fill="currentColor"/>',
  space: '<rect x="3.2" y="7.4" width="11" height="13.6" rx="2.6" transform="rotate(-9 8.7 14.2)"/><path d="M9.4 4.9 16.2 3.6a2.6 2.6 0 0 1 3 2.1l1.9 10.2a2.6 2.6 0 0 1-2.1 3l-2.2.4"/>',
  spaceF: '<rect x="3.2" y="7.4" width="11" height="13.6" rx="2.6" transform="rotate(-9 8.7 14.2)" fill="currentColor"/><path d="M9.4 4.9 16.2 3.6a2.6 2.6 0 0 1 3 2.1l1.9 10.2a2.6 2.6 0 0 1-2.1 3l-2.2.4"/>',
  chat: '<path d="M20.5 11.6a8.4 8.4 0 0 1-12.4 7.4L3.5 20.5l1.5-4.4A8.4 8.4 0 1 1 20.5 11.6z"/>',
  chatF: '<path d="M20.5 11.6a8.4 8.4 0 0 1-12.4 7.4L3.5 20.5l1.5-4.4A8.4 8.4 0 1 1 20.5 11.6z" fill="currentColor"/>',
  dots4: '<circle cx="7" cy="7" r="3.1"/><circle cx="17" cy="7" r="3.1"/><circle cx="7" cy="17" r="3.1"/><circle cx="17" cy="17" r="3.1"/>',
  heart: '<path d="M12 20.3s-7.6-4.5-9.3-9.3C1.5 7.5 3.8 4 7.4 4c2 0 3.5 1.1 4.6 2.7C13.1 5.1 14.6 4 16.6 4c3.6 0 5.9 3.5 4.7 7-1.7 4.8-9.3 9.3-9.3 9.3z"/>',
  heartF: '<path d="M12 20.3s-7.6-4.5-9.3-9.3C1.5 7.5 3.8 4 7.4 4c2 0 3.5 1.1 4.6 2.7C13.1 5.1 14.6 4 16.6 4c3.6 0 5.9 3.5 4.7 7-1.7 4.8-9.3 9.3-9.3 9.3z" fill="currentColor" stroke="none"/>',
  send: '<path d="M21 3 10.3 13.7M21 3l-6.5 18-4.2-7.3L3 9.5z"/>',
  bookmark: '<path d="M18.5 21 12 16.3 5.5 21V4.9A1.9 1.9 0 0 1 7.4 3h9.2a1.9 1.9 0 0 1 1.9 1.9z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20.5 20.5-4.6-4.6"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  menu: '<path d="M4.5 9h11M4.5 15h7.5"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  more: '<circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="4.5"/><circle cx="9" cy="9" r="1.8"/><path d="m21 15.5-4.6-4.6L6.2 21"/>',
  edit: '<path d="M11 4H6.6A2.6 2.6 0 0 0 4 6.6v10.8A2.6 2.6 0 0 0 6.6 20h10.8a2.6 2.6 0 0 0 2.6-2.6V13"/><path d="M18.4 3.6a2 2 0 0 1 2.9 2.9l-8.8 8.8L9 16l.7-3.5z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  logout: '<path d="M15 4h3.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H15M10 8l-4 4 4 4M6 12h10"/>',
  trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5v-3a4 4 0 0 1 8 0v3"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L11.6 6M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.6-1.6"/>',
  up: '<path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 5.1A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  grid: '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><path d="M9.2 3.5v17M14.8 3.5v17M3.5 9.2h17M3.5 14.8h17"/>',
  text: '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',
  camera: '<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.8l1.5-2h4.4l1.5 2h1.8A2.5 2.5 0 0 1 20 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5z"/><circle cx="12" cy="13" r="3.5"/>',
  share: '<path d="M12 15V3.5M7.5 8 12 3.5 16.5 8M5 12.5v5.5A2 2 0 0 0 7 20h10a2 2 0 0 0 2-2v-5.5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2.2 2.2 0 0 0 4 0"/>',
};
I.shield = '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z"/><path d="m8.8 12 2.2 2.2 4.4-4.4"/>';
I.ban = '<circle cx="12" cy="12" r="8.5"/><path d="M6 6l12 12"/>';
I.crown = '<path d="M4 8l4 3.5L12 5l4 6.5L20 8l-1.6 10H5.6z"/>';
I.badge = '<path d="M12 2.8l2.1 1.6 2.6-.3 1 2.4 2.4 1-.3 2.6 1.6 2.1-1.6 2.1.3 2.6-2.4 1-1 2.4-2.6-.3L12 21.2l-2.1-1.6-2.6.3-1-2.4-2.4-1 .3-2.6L2.8 12l1.6-2.1-.3-2.6 2.4-1 1-2.4 2.6.3z"/><path d="m8.6 12.2 2.3 2.3 4.6-4.8"/>';
const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

// ---------- Verifiziert-Abzeichen & Rollen ----------
// Eigenes Siegel: gewellte Rosette mit Haken
const SEAL = (() => {
  const pts = [], n = 12;
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 9.3 : 11;
    pts.push(`${(12 + Math.cos(a) * r).toFixed(2)} ${(12 + Math.sin(a) * r).toFixed(2)}`);
  }
  return `M${pts.join(' L')}Z`;
})();
const isVerified = (u) => !!(u && (u.verified || u.role === 'owner'));
const badge = (u) => isVerified(u)
  ? `<svg class="vbadge" viewBox="0 0 24 24" role="img" aria-label="Verifiziert"><path d="${SEAL}" fill="var(--verified)" stroke="var(--verified)" stroke-width="1.6" stroke-linejoin="round"/><path d="m7.6 12.3 3 3 5.9-6.1" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  : '';
const nameB = (u, field = 'name') => `${esc(u[field])}${badge(u)}`;
const staff = () => S.me && (S.me.role === 'owner' || S.me.role === 'admin');
const owner = () => S.me && S.me.role === 'owner';
const roleLabel = (r) => ({ owner: 'Owner', admin: 'Admin' }[r] || '');

// ---------- Formatierung ----------
function ago(ts) {
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 45) return 'gerade eben';
  if (s < 3600) return `${Math.round(s / 60)} Min.`;
  if (s < 86400) return `${Math.round(s / 3600)} Std.`;
  if (s < 604800) return `${Math.round(s / 86400)} T.`;
  const d = new Date(ts);
  return d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
}
function clock(ts) { return new Date(ts).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }); }
function stampLabel(ts) {
  const d = new Date(ts), t = new Date();
  const y = new Date(t); y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return `Heute ${clock(ts)}`;
  if (d.toDateString() === y.toDateString()) return `Gestern ${clock(ts)}`;
  return `${d.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })} ${clock(ts)}`;
}
function fmt(n) {
  if (n < 10000) return n.toLocaleString('de-DE');
  if (n < 1e6) return (n / 1e3).toFixed(1).replace('.', ',').replace(',0', '') + ' Tsd.';
  return (n / 1e6).toFixed(1).replace('.', ',').replace(',0', '') + ' Mio.';
}
function rich(text) {
  return esc(text)
    .replace(/(^|[^\w])@([a-z0-9._]{3,30})/gi, (m, pre, u) => `${pre}<a class="mention" href="#/u/${enc(u.toLowerCase())}">@${u}</a>`)
    .replace(/(^|[^\w&])#([\p{L}\p{N}_]{1,40})/gu, (m, pre, t) => `${pre}<a class="tag" href="#/space?q=${enc('#' + t)}">#${t}</a>`);
}
function greeting() {
  const h = new Date().getHours();
  if (h >= 5 && h < 11) return ['Guten Morgen', 'Was steht heute an?'];
  if (h >= 11 && h < 17) return ['Guten Tag', 'Was erlebst du gerade?'];
  if (h >= 17 && h < 23) return ['Guten Abend', 'Was beschäftigt dich heute Abend?'];
  return ['Gute Nacht', 'Noch wach? Teile deinen Moment.'];
}
function firstName(u) { return (u?.name || '').split(/\s+/)[0] || u?.username || ''; }
function initials(u) {
  const parts = (u?.name || u?.username || '?').trim().split(/\s+/);
  return esc(((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || '?');
}
function avatar(u, size = 'm') {
  return `<span class="avatar ${size}">${u?.avatar ? `<img src="${esc(u.avatar)}" alt="">` : initials(u)}</span>`;
}

// ---------- API ----------
async function api(path, { method = 'GET', body } = {}) {
  const opts = { method, credentials: 'same-origin', headers: {} };
  if (method !== 'GET') { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body ?? {}); }
  let res;
  try { res = await fetch('/api' + path, opts); }
  catch { throw new Error('Keine Verbindung zum Server'); }
  let data = {};
  try { data = await res.json(); } catch { /* leer */ }
  if (res.status === 401 && !path.startsWith('/auth') && path !== '/me') { S.me = null; renderAuth(); }
  if (!res.ok) { const e = new Error(data.error || 'Etwas ist schiefgelaufen'); e.status = res.status; throw e; }
  return data;
}

// ---------- Toasts ----------
function toast(msg, type = '') {
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.textContent = msg;
  $('#toasts').append(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 360); }, 2600);
}
const oops = (e) => toast(e.message || 'Etwas ist schiefgelaufen', 'err');

// Bilder sanft einblenden (CSP-sicher, ohne Inline-Handler)
document.addEventListener('load', (e) => { if (e.target.tagName === 'IMG') e.target.classList.add('ready'); }, true);
function markLoaded(root = document) { $$('img', root).forEach((i) => { if (i.complete && i.naturalWidth) i.classList.add('ready'); }); }

// ---------- Sheets ----------
function sheet({ title = '', body = '', foot = '', full = false, cls = '' } = {}) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `<div class="sheet-scrim"></div>
    <div class="sheet ${full ? 'full' : ''} ${cls}" role="dialog" aria-modal="true" aria-label="${esc(title || 'Dialog')}">
      <div class="grab"></div>
      ${title !== null ? `<div class="sh-head"><h3>${esc(title)}</h3><button class="icon-btn" data-close aria-label="Schließen">${icon('close')}</button></div>` : ''}
      <div class="sh-body">${body}</div>
      ${foot ? `<div class="sh-foot">${foot}</div>` : ''}
    </div>`;
  layer.append(wrap);
  document.body.style.overflow = 'hidden';
  const sh = wrap.querySelector('.sheet');
  const self = { el: wrap, sheet: sh, body: $('.sh-body', wrap), foot: $('.sh-foot', wrap), closed: false, onclose: null, close };
  function close() {
    if (self.closed) return;
    self.closed = true;
    S.sheets = S.sheets.filter((x) => x !== self);
    wrap.classList.add('closing');
    setTimeout(() => {
      wrap.remove();
      if (!layer.querySelector('.sheet-wrap')) document.body.style.overflow = '';
      self.onclose?.();
    }, 370);
  }
  $('.sheet-scrim', wrap).addEventListener('click', close);
  wrap.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });

  // Nach unten ziehen zum Schließen
  let startY = null, dy = 0;
  const handle = (e) => e.target.closest('.grab, .sh-head') && !e.target.closest('button');
  sh.addEventListener('pointerdown', (e) => {
    if (!handle(e)) return;
    startY = e.clientY; dy = 0; sh.style.transition = 'none'; sh.setPointerCapture(e.pointerId);
  });
  sh.addEventListener('pointermove', (e) => {
    if (startY === null) return;
    dy = Math.max(0, e.clientY - startY);
    sh.style.transform = `translateY(${dy}px)`;
  });
  const end = () => {
    if (startY === null) return;
    startY = null;
    if (dy > 110) { sh.style.setProperty('--drag', dy + 'px'); sh.style.transform = ''; close(); }
    else { sh.style.transition = 'transform .45s var(--spring)'; sh.style.transform = ''; }
  };
  sh.addEventListener('pointerup', end);
  sh.addEventListener('pointercancel', end);
  S.sheets.push(self);
  markLoaded(wrap);
  return self;
}

function menuSheet(items, title = null) {
  const sh = sheet({ title, body: `<div class="menu">${items.map((it, i) => `<button data-i="${i}" class="${it.danger ? 'danger' : ''}">${icon(it.icon)}${esc(it.label)}</button>`).join('')}</div>` });
  sh.body.addEventListener('click', (e) => {
    const b = e.target.closest('[data-i]');
    if (!b) return;
    sh.close();
    items[Number(b.dataset.i)].run();
  });
  return sh;
}

function confirmSheet(text, okLabel = 'Löschen') {
  return new Promise((resolve) => {
    let answered = false;
    const sh = sheet({ title: null, body: `<div class="sh-pad" style="text-align:center;padding-top:22px"><p style="margin:0 0 20px;font-size:17px;font-weight:500">${esc(text)}</p>
      <div class="menu" style="padding:0"><button data-ok class="danger" style="justify-content:center">${esc(okLabel)}</button><button data-no style="justify-content:center">Abbrechen</button></div></div>` });
    sh.body.addEventListener('click', (e) => {
      if (e.target.closest('[data-ok]')) { answered = true; resolve(true); sh.close(); }
      if (e.target.closest('[data-no]')) sh.close();
    });
    sh.onclose = () => { if (!answered) resolve(false); };
  });
}

// ---------- Auth ----------
function renderAuth(mode = 'login') {
  stopBadges();
  layer.innerHTML = '';
  document.body.style.overflow = '';
  appEl.innerHTML = `
    <div class="auth ${mode === 'signup' ? 'signup' : ''}">
      <div class="logo"><div class="mark"></div><h1>noir</h1><div class="tagline">Momente in Schwarz und Weiß.</div></div>
      <form novalidate>
        <label class="field"><input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder=" " required><span>Benutzername</span></label>
        <div class="extra"><div><label class="field"><input name="name" autocomplete="name" placeholder=" "><span>Dein Name</span></label></div></div>
        <label class="field"><input name="password" type="password" autocomplete="current-password" placeholder=" " required><span>Passwort</span>
          <button type="button" class="toggle-pw" aria-label="Passwort anzeigen">${icon('eye')}</button></label>
        <div class="err" role="alert"></div>
        <button class="btn primary block" type="submit"><span class="lbl">${mode === 'signup' ? 'Konto erstellen' : 'Anmelden'}</span></button>
      </form>
      <div class="switch"><span class="q">${mode === 'signup' ? 'Schon dabei?' : 'Neu bei Noir?'}</span><button type="button">${mode === 'signup' ? 'Anmelden' : 'Konto erstellen'}</button></div>
    </div>`;
  const root = $('.auth'), form = $('form', root), err = $('.err', root);
  let m = mode;
  const setMode = (next) => {
    m = next;
    root.classList.toggle('signup', m === 'signup');
    $('.lbl', form).textContent = m === 'signup' ? 'Konto erstellen' : 'Anmelden';
    $('.switch .q', root).textContent = m === 'signup' ? 'Schon dabei?' : 'Neu bei Noir?';
    $('.switch button', root).textContent = m === 'signup' ? 'Anmelden' : 'Konto erstellen';
    form.password.autocomplete = m === 'signup' ? 'new-password' : 'current-password';
    err.textContent = '';
  };
  setMode(m);
  $('.switch button', root).onclick = () => setMode(m === 'signup' ? 'login' : 'signup');
  $('.toggle-pw', form).onclick = (e) => {
    const show = form.password.type === 'password';
    form.password.type = show ? 'text' : 'password';
    e.currentTarget.innerHTML = icon(show ? 'eyeOff' : 'eye');
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    err.textContent = '';
    const btn = $('button[type=submit]', form);
    const body = { username: form.username.value.trim(), password: form.password.value, name: form.name.value.trim() };
    if (m === 'signup' && !body.name) body.name = body.username;
    btn.disabled = true;
    const old = btn.innerHTML;
    btn.innerHTML = '<i class="spin"></i>';
    try {
      const { user } = await api(m === 'signup' ? '/auth/signup' : '/auth/login', { method: 'POST', body });
      S.me = user;
      if (m === 'signup') toast(`Willkommen bei Noir, ${firstName(user)}`);
      startApp();
    } catch (ex) {
      err.textContent = ex.message;
      form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
      btn.disabled = false; btn.innerHTML = old;
    }
  };
  setTimeout(() => form.username.focus(), 600);
}

// ---------- App-Shell ----------
function startApp() {
  appEl.innerHTML = `
    <div class="shell">
      <header class="topbar" id="top"></header>
      <main class="view" id="view"></main>
    </div>
    <nav class="dock" id="dock" aria-label="Navigation">
      <button class="composer" data-act="create" aria-label="Neuen Beitrag erstellen">
        <span class="ic">${icon('plus')}</span><span class="ph">Teile einen Moment …</span><span class="ic">${icon('camera')}</span>
      </button>
      <div class="tabs">
        <span class="pill-bg"></span>
        <a class="tab" data-tab="home" href="#/" aria-label="Startseite">${icon('home')}</a>
        <a class="tab" data-tab="space" href="#/space" aria-label="Space">${icon('space')}</a>
        <a class="tab" data-tab="chats" href="#/chats" aria-label="Chats">${icon('chat')}</a>
        <a class="tab" data-tab="profile" href="#/u/${enc(S.me.username)}" aria-label="Profil"><span class="av">${avatar(S.me, 's')}</span></a>
      </div>
    </nav>
    <div class="drawer-wrap" id="drawer"></div>`;
  S.stack = [];
  startBadges();
  if (!location.hash || location.hash === '#') location.replace('#/');
  router();
}

function refreshDockAvatar() {
  const t = $('.tab[data-tab=profile]');
  if (!t) return;
  t.href = `#/u/${enc(S.me.username)}`;
  t.querySelector('.av').innerHTML = avatar(S.me, 's');
}

function setTab(name) {
  const dock = $('#dock');
  if (!dock) return;
  let active = null;
  $$('.tab', dock).forEach((t) => {
    const on = t.dataset.tab === name;
    t.classList.toggle('on', on);
    const base = { home: 'home', space: 'space', chats: 'chat' }[t.dataset.tab];
    if (base) t.querySelector('svg').innerHTML = I[on ? base + 'F' : base];
    if (on) active = t;
  });
  const pill = $('.pill-bg', dock);
  if (active) { pill.style.opacity = 1; pill.style.width = active.offsetWidth + 'px'; pill.style.transform = `translateX(${active.offsetLeft}px)`; }
  else pill.style.opacity = 0;
}

function setTop(left, center, right) {
  const top = $('#top');
  top.innerHTML = `${left}<div class="title">${center}</div>${right}`;
  top.classList.remove('hide');
  updateBadgeDots();
}
const orbMenu = () => `<button class="orb" data-act="drawer" aria-label="Menü" data-badge="messages">${icon('menu')}</button>`;
const orbBack = () => `<button class="orb" data-act="back" aria-label="Zurück">${icon('back')}</button>`;
const orbActivity = () => `<a class="orb" href="#/activity" aria-label="Aktivität" data-badge="notifications">${icon('heart')}</a>`;
const ghost = () => '<span class="ghost-orb"></span>';
const orb = (act, ic, label, extra = '') => `<button class="orb" data-act="${act}" aria-label="${esc(label)}" ${extra}>${icon(ic)}</button>`;

// ---------- Badges ----------
let badgeTimer = null;
async function pollBadges() {
  if (!S.me) return;
  try {
    S.badges = await api('/badges');
    updateBadgeDots();
  } catch { /* still */ }
}
function startBadges() { stopBadges(); pollBadges(); badgeTimer = setInterval(pollBadges, 12000); }
function stopBadges() { clearInterval(badgeTimer); badgeTimer = null; }
function updateBadgeDots() {
  $$('[data-badge]').forEach((el) => {
    const has = S.badges[el.dataset.badge] > 0;
    const dot = el.querySelector('.badge-dot');
    if (has && !dot) el.insertAdjacentHTML('beforeend', '<i class="badge-dot"></i>');
    if (!has && dot) dot.remove();
  });
  const chats = $('.tab[data-tab=chats]');
  if (chats) {
    let c = chats.querySelector('.count');
    const n = S.badges.messages;
    if (n && !c) { chats.insertAdjacentHTML('beforeend', `<span class="count">${n > 9 ? '9+' : n}</span>`); }
    else if (n && c) c.textContent = n > 9 ? '9+' : n;
    else if (!n && c) c.remove();
  }
  const total = S.badges.notifications + S.badges.messages;
  document.title = total ? `(${total}) Noir` : 'Noir';
}

// ---------- Router ----------
const ROUTES = [
  [/^\/$/, viewHome, 'home', { composer: true }],
  [/^\/space$/, viewSpace, 'space'],
  [/^\/chats$/, viewChats, 'chats'],
  [/^\/chats\/([^/]+)$/, viewThread, 'chats', { noDock: true }],
  [/^\/activity$/, viewActivity, null],
  [/^\/saved$/, viewSaved, null],
  [/^\/p\/(\d+)$/, viewPost, null, { noDock: true }],
  [/^\/u\/([^/]+)$/, viewProfile, 'profile?'],
  [/^\/admin$/, viewAdmin, null],
];

function parseHash() {
  const raw = location.hash.slice(1) || '/';
  const [path, qs] = raw.split('?');
  return { raw, path: path || '/', query: new URLSearchParams(qs || '') };
}

function go(path) { location.hash = '#' + path; }
function back() {
  if (S.stack.length > 1) history.back();
  else go('/');
}

window.addEventListener('hashchange', () => { if (S.me) router(); });

async function router() {
  if (!$('#view')) return;
  S.cleanup.splice(0).forEach((fn) => { try { fn(); } catch { /* ignore */ } });
  closeDrawer();
  const { raw, path, query } = parseHash();

  // Rückwärts-Navigation erkennen und Scrollposition merken
  const prev = S.stack[S.stack.length - 1];
  if (prev) S.scroll.set(prev, window.scrollY);
  let isBack = false;
  if (S.stack.length > 1 && S.stack[S.stack.length - 2] === raw) { S.stack.pop(); isBack = true; }
  else if (prev !== raw) S.stack.push(raw);
  if (S.stack.length > 50) S.stack.shift();

  let match = null, route = null;
  for (const r of ROUTES) { const m = path.match(r[0]); if (m) { match = m; route = r; break; } }
  if (!route) { go('/'); return; }

  const token = ++S.nav;
  const ctx = { params: match.slice(1).map(decodeURIComponent), query, alive: () => token === S.nav };
  const view = $('#view');
  view.className = 'view';
  void view.offsetWidth;
  view.classList.add('view-enter');
  view.innerHTML = '';

  let tab = route[2];
  if (tab === 'profile?') tab = ctx.params[0]?.toLowerCase() === S.me.username.toLowerCase() ? 'profile' : null;
  const opts = route[3] || {};
  const dock = $('#dock');
  dock.classList.toggle('hide', !!opts.noDock);
  $('.composer', dock).style.display = opts.composer ? '' : 'none';
  requestAnimationFrame(() => setTab(tab));
  if (!isBack) window.scrollTo(0, 0);

  try { await route[1](ctx); }
  catch (e) {
    if (!ctx.alive()) return;
    view.innerHTML = emptyState('close', 'Hier ist nichts', e.message, '<a class="btn primary" href="#/">Zur Startseite</a>');
  }
  if (ctx.alive()) {
    // Fixierte Eingabeleisten aus der animierten View lösen (transform bricht position:fixed)
    $$('.chat-dock', view).forEach((d) => { appEl.append(d); S.cleanup.push(() => d.remove()); });
    markLoaded(view);
    if (isBack && S.scroll.has(raw)) requestAnimationFrame(() => window.scrollTo(0, S.scroll.get(raw)));
  }
}

// Topbar & Dock beim Scrollen ein-/ausblenden
let lastY = 0;
window.addEventListener('scroll', () => {
  const y = window.scrollY, top = $('#top'), dock = $('#dock');
  if (!top) return;
  const hideDock = dock?.dataset.lock === '1' || $('.chat-dock');
  if (y > lastY + 6 && y > 140) { top.classList.add('hide'); if (dock && !hideDock && !dock.classList.contains('hide')) dock.classList.add('hide', 'auto'); }
  else if (y < lastY - 6 || y < 140) { top.classList.remove('hide'); if (dock?.classList.contains('auto')) dock.classList.remove('hide', 'auto'); }
  lastY = y;
}, { passive: true });

// ---------- Bausteine ----------
function emptyState(ic, title, text, extra = '') {
  return `<div class="empty"><div class="em-ic">${icon(ic)}</div><h3>${esc(title)}</h3><p>${esc(text)}</p>${extra}</div>`;
}
function skeletonPosts(n = 2) {
  return Array.from({ length: n }, () => `<div class="sk-post"><div class="h"><div class="sk" style="width:44px;height:44px;border-radius:50%"></div><div style="flex:1"><div class="sk" style="width:40%;height:12px"></div><div class="sk" style="width:24%;height:10px;margin-top:7px"></div></div></div><div class="sk" style="margin:0 10px;height:380px;border-radius:28px"></div></div>`).join('');
}
const loader = () => '<div class="loader"><i></i></div>';

function captionHTML(text, limit = 150) {
  if (text.length <= limit) return rich(text);
  const cut = text.slice(0, limit).replace(/\s+\S*$/, '');
  return `<span class="short-cap">${rich(cut)}… <button class="more" data-act="expand">mehr</button></span><span class="full-cap" hidden>${rich(text)}</span>`;
}

function postHTML(p) {
  S.posts.set(p.id, p);
  const u = p.user;
  const media = p.image
    ? `<div class="media" data-dbl="${p.id}"><img src="${esc(p.image)}" alt="Beitrag von ${esc(u.name)}" loading="lazy" decoding="async"></div>`
    : `<div class="textpost ${p.caption.length < 90 ? 'short' : ''}" data-dbl="${p.id}">${rich(p.caption)}</div>`;
  return `<article class="post" data-post="${p.id}">
    <div class="post-head">
      <a href="#/u/${enc(u.username)}" aria-label="${esc(u.name)}">${avatar(u, 'm')}</a>
      <a class="who" href="#/u/${enc(u.username)}"><b>${nameB(u)}</b><small>@${esc(u.username)} · ${ago(p.created_at)}</small></a>
      <button class="icon-btn" data-act="post-more" data-id="${p.id}" aria-label="Optionen">${icon('more')}</button>
    </div>
    ${media}
    <div class="actions">
      <button class="icon-btn like-btn ${p.liked ? 'on' : ''}" data-act="like" data-id="${p.id}" aria-label="Gefällt mir" aria-pressed="${p.liked}">${icon('heart')}</button>
      <button class="icon-btn" data-act="comments" data-id="${p.id}" aria-label="Kommentare">${icon('chat')}</button>
      <button class="icon-btn" data-act="share" data-id="${p.id}" aria-label="Teilen">${icon('send')}</button>
      <span class="sp"></span>
      <button class="icon-btn save-btn ${p.saved ? 'on' : ''}" data-act="save" data-id="${p.id}" aria-label="Speichern" aria-pressed="${p.saved}">${icon('bookmark')}</button>
    </div>
    <div class="meta">
      <div class="likes" ${p.like_count ? '' : 'hidden'}>Gefällt <span class="num">${fmt(p.like_count)}</span> <span class="unit">${p.like_count === 1 ? 'Person' : 'Personen'}</span></div>
      ${p.image && p.caption ? `<div class="caption"><b>${nameB(u, 'username')}</b>${captionHTML(p.caption)}</div>` : ''}
      <button class="comments-link" data-act="comments" data-id="${p.id}" ${p.comment_count ? '' : 'hidden'}>${commentsLabel(p.comment_count)}</button>
    </div>
  </article>`;
}
const commentsLabel = (n) => n === 1 ? '1 Kommentar ansehen' : `Alle ${fmt(n)} Kommentare ansehen`;

function syncPost(id) {
  const p = S.posts.get(id);
  if (!p) return;
  $$(`[data-post="${id}"]`).forEach((el) => {
    const lb = $('.like-btn', el); lb.classList.toggle('on', p.liked); lb.setAttribute('aria-pressed', p.liked);
    const sb = $('.save-btn', el); sb.classList.toggle('on', p.saved); sb.setAttribute('aria-pressed', p.saved);
    const likes = $('.likes', el);
    likes.hidden = !p.like_count;
    $('.num', likes).textContent = fmt(p.like_count);
    $('.unit', likes).textContent = p.like_count === 1 ? 'Person' : 'Personen';
    const cl = $('.comments-link', el);
    cl.hidden = !p.comment_count; cl.textContent = commentsLabel(p.comment_count);
  });
}

function gridHTML(posts, mosaic = false) {
  return `<div class="grid" ${mosaic ? 'style="grid-auto-flow:dense"' : ''}>${posts.map((p, i) => {
    S.posts.set(p.id, p);
    const tall = mosaic && p.image && i % 10 === 2;
    return `<a class="cell ${tall ? 'tall' : ''}" href="#/p/${p.id}" style="animation-delay:${Math.min(i, 18) * 25}ms">
      ${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy" decoding="async">` : `<div class="txt">${esc(p.caption)}</div>`}
      <div class="ov"><span>${icon('heartF')}${fmt(p.like_count)}</span><span>${icon('chatF')}${fmt(p.comment_count)}</span></div></a>`;
  }).join('')}</div>`;
}

function userRow(u, { action = 'follow', sub } = {}) {
  let right = '';
  if (action === 'follow' && !u.is_me && u.id !== S.me.id) {
    right = `<button class="btn small ${u.following ? '' : 'primary'}" data-act="follow" data-user="${esc(u.username)}">${u.following ? 'Folge ich' : 'Folgen'}</button>`;
  }
  return `<div class="row"><a href="#/u/${enc(u.username)}" data-close>${avatar(u, 'm')}</a>
    <a class="txt" href="#/u/${enc(u.username)}" data-close><b>${nameB(u, 'username')}</b><small>${esc(sub ?? u.name)}</small></a>${right}</div>`;
}

// ---------- Globale Aktionen (Event-Delegation) ----------
const dblTap = { id: null, t: 0 };
document.addEventListener('click', async (e) => {
  // Doppeltipp = Gefällt mir
  const dbl = e.target.closest('[data-dbl]');
  if (dbl && !e.target.closest('a')) {
    const id = Number(dbl.dataset.dbl), t = Date.now();
    if (dblTap.id === id && t - dblTap.t < 320) { dblTap.id = null; burst(dbl); setLike(id, true); return; }
    dblTap.id = id; dblTap.t = t;
  }
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act, id = Number(el.dataset.id);
  switch (act) {
    case 'drawer': openDrawer(); break;
    case 'back': back(); break;
    case 'create': openCreate(); break;
    case 'like': { const p = S.posts.get(id); if (p) setLike(id, !p.liked); break; }
    case 'save': toggleSave(id); break;
    case 'comments': openComments(id); break;
    case 'share': openShare(id); break;
    case 'post-more': postMenu(id); break;
    case 'expand': { const cap = el.closest('.caption'); $('.short-cap', cap).hidden = true; $('.full-cap', cap).hidden = false; break; }
    case 'follow': e.preventDefault(); toggleFollow(el); break;
    case 'settings': openSettings(); break;
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if ($('.story-viewer')) return;
  const top = S.sheets[S.sheets.length - 1];
  if (top) top.close(); else closeDrawer();
});

function burst(el) {
  const b = document.createElement('div');
  b.className = 'burst';
  b.innerHTML = `<svg viewBox="0 0 24 24">${I.heartF}</svg>`;
  el.append(b);
  navigator.vibrate?.(8);
  setTimeout(() => b.remove(), 1000);
}

async function setLike(id, liked) {
  const p = S.posts.get(id);
  if (!p || p.liked === liked) { if (p && liked) syncPost(id); return; }
  p.liked = liked; p.like_count += liked ? 1 : -1;
  syncPost(id);
  try {
    const r = await api(`/posts/${id}/like`, { method: 'POST', body: { liked } });
    p.liked = r.liked; p.like_count = r.like_count; syncPost(id);
  } catch (e) { p.liked = !liked; p.like_count += liked ? -1 : 1; syncPost(id); oops(e); }
}

async function toggleSave(id) {
  const p = S.posts.get(id);
  if (!p) return;
  p.saved = !p.saved; syncPost(id);
  try {
    const r = await api(`/posts/${id}/save`, { method: 'POST' });
    p.saved = r.saved; syncPost(id);
    toast(r.saved ? 'Gespeichert' : 'Aus Gespeichert entfernt');
  } catch (e) { p.saved = !p.saved; syncPost(id); oops(e); }
}

async function toggleFollow(btn) {
  const username = btn.dataset.user;
  const was = !btn.classList.contains('primary');
  const apply = (on) => $$(`[data-act=follow][data-user="${CSS.escape(username)}"]`).forEach((b) => {
    b.classList.toggle('primary', !on);
    b.textContent = on ? (b.dataset.on || 'Folge ich') : (b.dataset.off || 'Folgen');
  });
  apply(!was);
  try {
    const r = await api(`/users/${enc(username)}/follow`, { method: 'POST' });
    apply(r.following);
    const f = $('[data-followers]');
    if (f && f.dataset.followers === username) $('b', f).textContent = fmt(r.followers);
  } catch (e) { apply(was); oops(e); }
}

function postMenu(id) {
  const p = S.posts.get(id);
  if (!p) return;
  const mine = p.user.id === S.me.id;
  const items = [
    { icon: 'link', label: 'Link kopieren', run: () => copyLink(id) },
    { icon: 'user', label: 'Profil ansehen', run: () => go(`/u/${p.user.username}`) },
  ];
  if (!location.hash.startsWith(`#/p/${id}`)) items.unshift({ icon: 'image', label: 'Beitrag öffnen', run: () => go(`/p/${id}`) });
  if (mine) {
    items.push({ icon: 'edit', label: 'Bearbeiten', run: () => editPost(id) });
    items.push({ icon: 'trash', label: 'Löschen', danger: true, run: () => deletePost(id) });
  } else if (staff()) {
    items.push({ icon: 'trash', label: 'Beitrag entfernen (Moderation)', danger: true, run: () => deletePost(id) });
    items.push(...modItems(p.user, () => router()));
  }
  menuSheet(items);
}

// ==========================================================
//   Verwaltung: Häkchen, Admins, Sperren
// ==========================================================
// Menüpunkte für Owner/Admins zu einem fremden Konto
function modItems(u, refresh) {
  if (!staff() || !u || u.id === S.me.id || u.role === 'owner') return [];
  if (u.role === 'admin' && !owner()) return [];
  const items = [];
  if (owner()) {
    items.push(isVerified(u)
      ? { icon: 'badge', label: 'Häkchen entfernen', run: () => modAction(u, 'verify', { verified: false }, 'Häkchen entfernt', refresh) }
      : { icon: 'badge', label: 'Häkchen vergeben', run: () => modAction(u, 'verify', { verified: true }, `@${u.username} ist jetzt verifiziert`, refresh) });
    items.push(u.role === 'admin'
      ? { icon: 'shield', label: 'Admin-Rechte entziehen', run: () => modAction(u, 'role', { role: 'user' }, 'Admin-Rechte entzogen', refresh) }
      : { icon: 'shield', label: 'Zum Admin machen', run: () => modAction(u, 'role', { role: 'admin' }, `@${u.username} ist jetzt Admin`, refresh) });
  }
  items.push(u.banned
    ? { icon: 'ban', label: 'Sperre aufheben', run: () => modAction(u, 'ban', { banned: false }, 'Sperre aufgehoben', refresh) }
    : { icon: 'ban', label: 'Konto sperren', danger: true, run: () => openBan(u, refresh) });
  items.push({ icon: 'trash', label: 'Alle Inhalte entfernen', danger: true, run: async () => {
    if (await confirmSheet(`Alle Beiträge, Stories und Kommentare von @${u.username} entfernen?`, 'Alles entfernen')) modAction(u, 'clear', {}, 'Inhalte entfernt', refresh);
  } });
  return items;
}

async function modAction(u, action, body, msg, refresh) {
  try {
    const { user } = await api(`/admin/users/${enc(u.username)}/${action}`, { method: 'POST', body });
    Object.assign(u, user);
    toast(msg);
    refresh?.(user);
  } catch (e) { oops(e); }
}

function openBan(u, refresh) {
  const sh = sheet({ title: `@${u.username} sperren`, body: `<div class="sh-pad">
      <p style="margin:0 0 16px;color:var(--fg-2)">Das Konto wird sofort abgemeldet und ist für alle unsichtbar: Profil, Beiträge, Kommentare und Stories. Du kannst die Sperre jederzeit aufheben.</p>
      <label class="field"><input name="reason" maxlength="200" placeholder=" "><span>Grund (optional, sieht die Person beim Anmelden)</span></label></div>`,
    foot: '<button class="btn block danger" data-ok>Konto sperren</button>' });
  $('[data-ok]', sh.foot).onclick = async () => {
    sh.close();
    await modAction(u, 'ban', { banned: true, reason: $('input', sh.body).value }, `@${u.username} ist gesperrt`, refresh);
  };
}

async function viewAdmin(ctx) {
  setTop(orbBack(), owner() ? 'Owner' : 'Admin', '<span class="orb" style="visibility:hidden"></span>');
  const view = $('#view');
  if (!staff()) { view.innerHTML = emptyState('lock', 'Kein Zugriff', 'Diese Seite ist nur für das Team.'); return; }
  const filter = ctx.query.get('f') || 'all';
  const filters = [['all', 'Alle'], ['verified', 'Verifiziert'], ['staff', 'Team'], ['banned', 'Gesperrt']];
  view.innerHTML = `<div class="hello"><h1>${owner() ? 'Owner-Bereich' : 'Moderation'}</h1><p>${owner() ? 'Häkchen vergeben, Admins ernennen, Konten sperren.' : 'Konten sperren und Inhalte entfernen.'}</p></div>
    <div class="admin-stats stagger" data-stats>${'<div class="sk" style="height:74px;border-radius:20px"></div>'.repeat(4)}</div>
    <div class="search">${icon('search')}<input type="search" placeholder="Konten suchen" autocomplete="off" data-q value="${esc(ctx.query.get('q') || '')}"></div>
    <div class="chips">${filters.map(([k, l]) => `<a class="chip ${k === filter ? 'on' : ''}" href="#/admin?f=${k}">${l}</a>`).join('')}</div>
    <div data-users>${loader()}</div>`;
  const loadStats = () => api('/admin/stats').then(({ stats: s }) => {
    if (!ctx.alive()) return;
    $('[data-stats]', view).innerHTML = [[s.users, 'Konten'], [s.new_today, 'Neu heute'], [s.verified, 'Verifiziert'], [s.banned, 'Gesperrt']]
      .map(([n, l]) => `<div class="stat"><b>${fmt(n)}</b><small>${l}</small></div>`).join('');
  }).catch(() => {});
  const box = $('[data-users]', view), input = $('[data-q]', view);
  let users = [];
  const load = async () => {
    loadStats();
    try {
      ({ users } = await api(`/admin/users?filter=${filter}&q=${encodeURIComponent(input.value.trim())}`));
      if (!ctx.alive()) return;
      box.innerHTML = users.length ? `<div class="list">${users.map(adminRow).join('')}</div>` : emptyState('user', 'Keine Konten', 'Nichts gefunden.');
      markLoaded(box);
    } catch (e) { oops(e); }
  };
  let t;
  input.oninput = () => { clearTimeout(t); t = setTimeout(load, 220); };
  box.onclick = (e) => {
    const b = e.target.closest('[data-mod]');
    if (!b) return;
    const u = users.find((x) => x.username === b.dataset.mod);
    const items = modItems(u, load);
    if (items.length) menuSheet(items, `@${u.username}`);
  };
  load();
}

function adminRow(u) {
  const tags = [
    u.role !== 'user' ? `<span class="role-tag ${u.role}">${icon(u.role === 'owner' ? 'crown' : 'shield')}${roleLabel(u.role)}</span>` : '',
    u.banned ? `<span class="role-tag banned">${icon('ban')}Gesperrt</span>` : '',
  ].join('');
  const canMod = modItems(u).length > 0;
  return `<div class="row ${u.banned ? 'is-banned' : ''}"><a href="#/u/${enc(u.username)}">${avatar(u, 'm')}</a>
    <a class="txt" href="#/u/${enc(u.username)}"><b>${nameB(u, 'username')}</b><small>${esc(u.name)} · ${fmt(u.followers)} Follower · ${fmt(u.posts)} Beiträge</small>${tags ? `<span class="tags">${tags}</span>` : ''}</a>
    ${canMod ? `<button class="icon-btn" data-mod="${esc(u.username)}" aria-label="Verwalten">${icon('more')}</button>` : ''}</div>`;
}

async function copyLink(id) {
  const url = `${location.origin}/#/p/${id}`;
  try { await navigator.clipboard.writeText(url); toast('Link kopiert'); }
  catch { toast(url); }
}

function editPost(id) {
  const p = S.posts.get(id);
  const sh = sheet({ title: 'Beitrag bearbeiten', body: `<div class="sh-pad"><label class="field"><textarea name="c" maxlength="2200" placeholder=" " rows="5">${esc(p.caption)}</textarea><span>${p.image ? 'Bildunterschrift' : 'Text'}</span></label></div>`,
    foot: '<button class="btn primary block" data-save>Speichern</button>' });
  const ta = $('textarea', sh.body);
  setTimeout(() => ta.focus(), 400);
  $('[data-save]', sh.foot).onclick = async (e) => {
    e.currentTarget.disabled = true;
    try {
      const { post } = await api(`/posts/${id}`, { method: 'PATCH', body: { caption: ta.value } });
      S.posts.set(id, post);
      $$(`[data-post="${id}"]`).forEach((el) => { el.outerHTML = postHTML(post); });
      markLoaded();
      sh.close(); toast('Gespeichert');
    } catch (ex) { oops(ex); e.currentTarget.disabled = false; }
  };
}

async function deletePost(id) {
  if (!(await confirmSheet('Diesen Beitrag endgültig löschen?'))) return;
  try {
    await api(`/posts/${id}`, { method: 'DELETE' });
    S.posts.delete(id);
    $$(`[data-post="${id}"]`).forEach((el) => {
      el.style.transition = 'opacity .4s, transform .4s'; el.style.opacity = 0; el.style.transform = 'scale(.96)';
      setTimeout(() => el.remove(), 400);
    });
    toast('Beitrag gelöscht');
    if (location.hash.startsWith('#/p/')) back();
  } catch (e) { oops(e); }
}

// ---------- Kommentare ----------
function commentHTML(c, postOwner) {
  const canDel = c.mine || postOwner === S.me.id || staff();
  return `<div class="comment" data-comment="${c.id}"><a href="#/u/${enc(c.user.username)}" data-close>${avatar(c.user, 's')}</a>
    <div class="body"><a href="#/u/${enc(c.user.username)}" data-close><b>${nameB(c.user, 'username')}</b></a><span class="t">${rich(c.text)}</span>
    <small>${ago(c.created_at)}${canDel ? `<button class="del" data-del-comment="${c.id}">Löschen</button>` : ''}</small></div></div>`;
}

function inputBar(ph) {
  return `<form class="inputbar"><textarea rows="1" placeholder="${esc(ph)}" maxlength="2000" enterkeyhint="send"></textarea><button class="send" type="submit" disabled aria-label="Senden">${icon('up')}</button></form>`;
}
function wireInputBar(form, onSend) {
  const ta = $('textarea', form), btn = $('.send', form);
  const resize = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 120) + 'px'; btn.disabled = !ta.value.trim(); };
  ta.addEventListener('input', resize);
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit(); } });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = ta.value.trim();
    if (!text) return;
    ta.value = ''; resize();
    try { await onSend(text); } catch (ex) { ta.value = text; resize(); oops(ex); }
  });
  return ta;
}

async function loadComments(container, postId) {
  const p = S.posts.get(postId);
  const { comments } = await api(`/posts/${postId}/comments`);
  container.innerHTML = comments.length
    ? comments.map((c) => commentHTML(c, p?.user.id)).join('')
    : `<div class="empty" style="padding:40px 30px" data-none><h3>Noch keine Kommentare</h3><p>Schreib den ersten.</p></div>`;
  markLoaded(container);
  container.onclick = async (e) => {
    const b = e.target.closest('[data-del-comment]');
    if (!b) return;
    const cid = Number(b.dataset.delComment);
    try {
      await api(`/comments/${cid}`, { method: 'DELETE' });
      b.closest('.comment').remove();
      if (p) { p.comment_count--; syncPost(postId); }
    } catch (ex) { oops(ex); }
  };
}

function addComment(container, postId, text) {
  return api(`/posts/${postId}/comments`, { method: 'POST', body: { text } }).then(({ comment }) => {
    $('[data-none]', container)?.remove();
    const p = S.posts.get(postId);
    container.insertAdjacentHTML('beforeend', commentHTML(comment, p?.user.id));
    if (p) { p.comment_count++; syncPost(postId); }
    markLoaded(container);
    return comment;
  });
}

function openComments(postId) {
  const sh = sheet({ title: 'Kommentare', full: true, body: `<div class="clist">${loader()}</div>`, foot: inputBar('Kommentieren …') });
  const list = $('.clist', sh.body);
  loadComments(list, postId).catch(oops);
  const ta = wireInputBar($('form', sh.foot), async (text) => {
    await addComment(list, postId, text);
    sh.body.scrollTo({ top: sh.body.scrollHeight, behavior: 'smooth' });
  });
  setTimeout(() => ta.focus(), 450);
}

// ---------- Teilen ----------
async function openShare(postId) {
  const url = `${location.origin}/#/p/${postId}`;
  const sh = sheet({ title: 'Teilen', body: `<div class="menu">
      <button data-copy>${icon('link')}Link kopieren</button>
      ${navigator.share ? `<button data-native>${icon('share')}Teilen über …</button>` : ''}
    </div><div class="section-label muted">Per Nachricht senden</div><div class="list" data-people>${loader()}</div><div style="height:16px"></div>` });
  $('[data-copy]', sh.body).onclick = () => { copyLink(postId); sh.close(); };
  $('[data-native]', sh.body)?.addEventListener('click', () => { navigator.share({ url, title: 'Noir' }).catch(() => {}); sh.close(); });
  try {
    const [{ conversations }, { users }] = await Promise.all([api('/conversations'), api(`/users/${enc(S.me.username)}/following`)]);
    const seen = new Set(); const people = [];
    for (const u of [...conversations.map((c) => c.user), ...users]) if (!seen.has(u.id)) { seen.add(u.id); people.push(u); }
    const box = $('[data-people]', sh.body);
    box.innerHTML = people.length
      ? people.slice(0, 20).map((u) => `<div class="row">${avatar(u, 'm')}<div class="txt"><b>${nameB(u, 'username')}</b><small>${esc(u.name)}</small></div><button class="btn small primary" data-send-to="${esc(u.username)}">Senden</button></div>`).join('')
      : '<p style="color:var(--muted);padding:0 20px">Folge Menschen, um Beiträge mit ihnen zu teilen.</p>';
    markLoaded(box);
    box.onclick = async (e) => {
      const b = e.target.closest('[data-send-to]');
      if (!b || b.disabled) return;
      b.disabled = true;
      try {
        await api(`/messages/${enc(b.dataset.sendTo)}`, { method: 'POST', body: { text: url } });
        b.textContent = 'Gesendet'; b.classList.remove('primary');
      } catch (ex) { b.disabled = false; oops(ex); }
    };
  } catch (e) { oops(e); }
}

// ---------- Drawer (Seitenmenü) ----------
async function openDrawer() {
  const d = $('#drawer');
  if (!d) return;
  const n = S.badges.notifications;
  const links = [
    ['#/', 'home', 'Startseite'], ['#/space', 'space', 'Space'], ['#/chats', 'chat', 'Chats', S.badges.messages],
    ['#/activity', 'heart', 'Aktivität', n], ['#/saved', 'bookmark', 'Gespeichert'], [`#/u/${enc(S.me.username)}`, 'user', 'Profil'],
    ...(staff() ? [['#/admin', owner() ? 'crown' : 'shield', owner() ? 'Owner-Bereich' : 'Moderation']] : []),
  ];
  d.innerHTML = `<div class="drawer-scrim"></div><aside class="drawer" aria-label="Menü"><div class="glow"></div>
    <nav>${links.map(([h, ic, l, c], i) => `<a href="${h}" style="transition-delay:${80 + i * 40}ms">${icon(ic)}${l}${c ? `<span class="n">${c}</span>` : ''}</a>`).join('')}</nav>
    <div class="chats"><h4>Chats</h4><div data-recent><span class="none">…</span></div></div>
    <div class="foot"><button class="fab" data-act="create">${icon('edit')}Neu</button>
      <div class="pill-group"><button data-dsearch aria-label="Suchen">${icon('search')}</button><button data-act="settings" aria-label="Einstellungen">${icon('gear')}</button></div></div>
  </aside>`;
  requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('open')));
  $('.drawer-scrim', d).onclick = closeDrawer;
  d.onclick = (e) => {
    if (e.target.closest('a, [data-act]')) closeDrawer();
    if (e.target.closest('[data-dsearch]')) { closeDrawer(); go('/space'); setTimeout(() => $('.search input')?.focus(), 350); }
  };
  // Wischen zum Schließen
  const aside = $('.drawer', d);
  let sx = null;
  aside.addEventListener('pointerdown', (e) => { sx = e.clientX; });
  aside.addEventListener('pointerup', (e) => { if (sx !== null && sx - e.clientX > 70) closeDrawer(); sx = null; });
  try {
    const { conversations } = await api('/conversations');
    const box = $('[data-recent]', d);
    if (!box) return;
    box.innerHTML = conversations.length
      ? conversations.slice(0, 14).map((c, i) => `<a href="#/chats/${enc(c.user.username)}" style="transition-delay:${200 + i * 30}ms">${esc(c.user.name)}${c.unread ? '<span class="udot"></span>' : ''}</a>`).join('')
      : '<span class="none">Noch keine Unterhaltungen</span>';
  } catch { /* still */ }
}
function closeDrawer() { $('#drawer')?.classList.remove('open'); }

// ==========================================================
//   Ansichten
// ==========================================================

// ---------- Startseite ----------
async function viewHome(ctx) {
  setTop(orbMenu(), `<span class="wordmark"><span class="dot"></span>noir</span>`, orbActivity());
  const view = $('#view');
  const [g, sub] = greeting();
  view.innerHTML = `<div class="hello"><h1>${g}, ${esc(firstName(S.me))}</h1><p>${sub}</p></div>
    <div class="stories" data-stories></div><div class="feed" data-feed>${skeletonPosts(2)}</div><div data-sentinel></div>`;
  loadStoriesRow(ctx);
  const { posts } = await api('/feed');
  if (!ctx.alive()) return;
  const feed = $('[data-feed]', view);
  if (!posts.length) {
    $('.hello', view).classList.add('big');
    feed.innerHTML = '';
    const { suggestions } = await api('/explore');
    if (!ctx.alive()) return;
    feed.innerHTML = suggestions.length
      ? `<div class="section-label">Menschen entdecken</div><div class="suggest">${suggestions.map(suggestCard).join('')}</div>
         <div style="text-align:center;padding:26px"><a class="btn" href="#/space">${icon('space')}Space erkunden</a></div>`
      : emptyState('edit', 'Alles beginnt hier', 'Teile deinen ersten Moment — ein Foto oder ein Gedanke.', '<button class="btn primary" data-act="create">Ersten Beitrag erstellen</button>');
    markLoaded(feed);
    return;
  }
  feed.innerHTML = posts.map(postHTML).join('');
  markLoaded(feed);
  let last = posts[posts.length - 1].id, done = posts.length < 15, busy = false;
  const io = new IntersectionObserver(async ([en]) => {
    if (!en.isIntersecting || done || busy) return;
    busy = true;
    feed.insertAdjacentHTML('beforeend', '<div class="loader" data-ld><i></i></div>');
    try {
      const { posts: more } = await api(`/feed?before=${last}`);
      $('[data-ld]', feed)?.remove();
      if (!ctx.alive()) return;
      if (more.length) { feed.insertAdjacentHTML('beforeend', more.map(postHTML).join('')); last = more[more.length - 1].id; markLoaded(feed); }
      if (more.length < 15) {
        done = true;
        feed.insertAdjacentHTML('beforeend', `<div class="empty" style="padding:30px"><div class="em-ic">${icon('check')}</div><h3>Du bist auf dem neuesten Stand</h3><p>Entdecke mehr im Space.</p><a class="btn" href="#/space">Space öffnen</a></div>`);
      }
    } catch (e) { $('[data-ld]', feed)?.remove(); oops(e); }
    busy = false;
  }, { rootMargin: '900px' });
  io.observe($('[data-sentinel]', view));
  S.cleanup.push(() => io.disconnect());
}

function suggestCard(u) {
  return `<div class="scard"><a href="#/u/${enc(u.username)}">${avatar(u, 'l')}</a><b>${nameB(u)}</b><small>@${esc(u.username)}</small>
    <button class="btn small primary" data-act="follow" data-user="${esc(u.username)}">Folgen</button></div>`;
}

const seenStories = new Set(JSON.parse(localStorage.getItem('noir_seen') || '[]'));
function markSeen(id) {
  seenStories.add(id);
  localStorage.setItem('noir_seen', JSON.stringify([...seenStories].slice(-500)));
}

async function loadStoriesRow(ctx) {
  const row = $('[data-stories]');
  try {
    const { stories } = await api('/stories');
    if (!ctx.alive() || !row) return;
    const mine = stories.find((g) => g.user.id === S.me.id);
    const others = stories.filter((g) => g.user.id !== S.me.id);
    // Ungesehene zuerst
    others.sort((a, b) => Number(a.items.every((i) => seenStories.has(i.id))) - Number(b.items.every((i) => seenStories.has(i.id))));
    const ordered = mine ? [mine, ...others] : others;
    const seen = (g) => g.items.every((i) => seenStories.has(i.id));
    row.innerHTML = `<button class="story" data-story-me><span class="ring ${mine ? (seen(mine) ? 'seen' : '') : 'none'}">${avatar(S.me)}<span class="plus" data-story-add>${icon('plus')}</span></span><span>Deine Story</span></button>`
      + others.map((g) => `<button class="story" data-story-idx="${ordered.indexOf(g)}"><span class="ring ${seen(g) ? 'seen' : ''}">${avatar(g.user)}</span><span>${esc(g.user.username)}</span></button>`).join('');
    markLoaded(row);
    row.onclick = (e) => {
      const b = e.target.closest('.story');
      if (!b) return;
      if (b.hasAttribute('data-story-me')) {
        if (!mine || e.target.closest('[data-story-add]')) openCreate('story');
        else openStories(ordered, 0, () => loadStoriesRow(ctx));
      } else openStories(ordered, Number(b.dataset.storyIdx), () => loadStoriesRow(ctx));
    };
  } catch { row && (row.innerHTML = ''); }
}

// ---------- Story-Viewer ----------
function openStories(groups, gi = 0, onDone) {
  if (!groups.length) return;
  const DURATION = 5500;
  let ii = Math.max(0, groups[gi].items.findIndex((it) => !seenStories.has(it.id)));
  let start = 0, elapsed = 0, paused = false, raf = 0, closed = false;
  const el = document.createElement('div');
  el.className = 'story-viewer';
  el.innerHTML = '<div class="stage"></div>';
  document.body.append(el);
  document.body.style.overflow = 'hidden';
  const stage = $('.stage', el);

  function render() {
    const g = groups[gi], it = g.items[ii], mine = g.user.id === S.me.id;
    markSeen(it.id);
    stage.innerHTML = `<div class="bgblur" style="background-image:url('${esc(it.image)}')"></div><img class="frame" src="${esc(it.image)}" alt="">
      <div class="bars">${g.items.map((_, k) => `<i><b style="width:${k < ii ? 100 : 0}%"></b></i>`).join('')}</div>
      <div class="s-head">${avatar(g.user, 's')}<div class="who">${nameB(g.user, 'username')}<small>${ago(it.created_at)}</small></div>
        ${mine ? `<button class="icon-btn" data-sdel aria-label="Story löschen">${icon('trash')}</button>` : ''}
        <button class="icon-btn" data-sclose aria-label="Schließen">${icon('close')}</button></div>
      ${mine ? '' : `<form class="s-foot"><input placeholder="Antworten an ${esc(g.user.username)} …" maxlength="500" enterkeyhint="send"></form>`}`;
    elapsed = 0; start = performance.now();
    const form = $('form', stage);
    if (form) {
      const inp = $('input', form);
      inp.addEventListener('focus', () => { paused = true; });
      inp.addEventListener('blur', () => { paused = false; start = performance.now() - elapsed; });
      form.onsubmit = async (e) => {
        e.preventDefault();
        const text = inp.value.trim();
        if (!text) return;
        try { await api(`/messages/${enc(g.user.username)}`, { method: 'POST', body: { text: `Antwort auf deine Story: ${text}` } }); inp.value = ''; inp.blur(); toast('Gesendet'); }
        catch (ex) { oops(ex); }
      };
    }
  }
  function tick(t) {
    if (closed) return;
    if (!paused) elapsed = t - start; else start = t - elapsed;
    const bar = $$('.bars b', stage)[ii];
    if (bar) bar.style.width = Math.min(100, (elapsed / DURATION) * 100) + '%';
    if (elapsed >= DURATION) next();
    raf = requestAnimationFrame(tick);
  }
  function next() {
    if (ii < groups[gi].items.length - 1) ii++;
    else if (gi < groups.length - 1) { gi++; ii = 0; }
    else return close();
    render();
  }
  function prev() {
    if (ii > 0) ii--;
    else if (gi > 0) { gi--; ii = groups[gi].items.length - 1; }
    render();
  }
  function close(dy = 40) {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    el.style.setProperty('--dy', dy + 'px');
    el.classList.add('closing');
    document.removeEventListener('keydown', onKey);
    setTimeout(() => { el.remove(); if (!layer.querySelector('.sheet-wrap')) document.body.style.overflow = ''; onDone?.(); }, 340);
  }
  function onKey(e) {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') next();
    if (e.key === 'ArrowLeft') prev();
  }
  document.addEventListener('keydown', onKey);

  let down = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, input, form')) return;
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
    paused = true;
  });
  stage.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dy = e.clientY - down.y;
    if (dy > 0) stage.style.transform = `translateY(${dy * 0.6}px) scale(${1 - Math.min(dy, 300) / 1500})`;
  });
  stage.addEventListener('pointerup', (e) => {
    if (!down) return;
    const dy = e.clientY - down.y, held = performance.now() - down.t;
    const x = e.clientX - stage.getBoundingClientRect().left;
    down = null; paused = false;
    stage.style.transition = 'transform .35s var(--spring)'; stage.style.transform = '';
    setTimeout(() => { stage.style.transition = ''; }, 360);
    if (dy > 100) return close(dy);
    if (held < 260 && Math.abs(dy) < 15) (x < stage.clientWidth * 0.33 ? prev : next)();
  });
  stage.addEventListener('click', async (e) => {
    if (e.target.closest('[data-sclose]')) close();
    if (e.target.closest('[data-sdel]')) {
      paused = true;
      const g = groups[gi], it = g.items[ii];
      if (await confirmSheet('Diese Story löschen?')) {
        try {
          await api(`/stories/${it.id}`, { method: 'DELETE' });
          g.items.splice(ii, 1);
          toast('Story gelöscht');
          if (!g.items.length) { groups.splice(gi, 1); if (!groups.length) return close(); if (gi >= groups.length) return close(); ii = 0; }
          else if (ii >= g.items.length) ii = g.items.length - 1;
          render();
        } catch (ex) { oops(ex); }
      }
      paused = false;
    }
  });
  render();
  raf = requestAnimationFrame(tick);
}

// ---------- Space (Entdecken & Suche) ----------
async function viewSpace(ctx) {
  setTop(orbMenu(), 'Space', orbActivity());
  const view = $('#view');
  const initial = ctx.query.get('q') || '';
  view.innerHTML = `<div class="search">${icon('search')}<input type="search" placeholder="Menschen oder #Themen suchen" value="${esc(initial)}" autocomplete="off" aria-label="Suchen"><button class="clear" ${initial ? '' : 'hidden'} aria-label="Leeren">${icon('close')}</button></div>
    <div data-results></div><div data-discover>${loader()}</div>`;
  const input = $('.search input', view), clear = $('.clear', view), results = $('[data-results]', view), discover = $('[data-discover]', view);
  let timer = 0, seq = 0;
  const search = async (qv) => {
    const my = ++seq;
    clear.hidden = !qv;
    if (!qv.trim()) { results.innerHTML = ''; discover.hidden = false; history.replaceState(null, '', '#/space'); S.stack[S.stack.length - 1] = '/space'; return; }
    discover.hidden = true;
    results.innerHTML = loader();
    try {
      const r = await api(`/search?q=${enc(qv)}`);
      if (my !== seq || !ctx.alive()) return;
      if (qv.trim().startsWith('#')) {
        results.innerHTML = r.posts?.length ? `<div class="section-label">${esc(qv.trim())}<span style="color:var(--muted);font-weight:400"> · ${r.posts.length} Beiträge</span></div>${gridHTML(r.posts)}`
          : emptyState('search', 'Nichts gefunden', `Noch keine Beiträge mit ${qv.trim()}.`);
      } else {
        results.innerHTML = r.users.length ? `<div class="list">${r.users.map((u) => userRow(u)).join('')}</div>` : emptyState('search', 'Keine Treffer', `Niemand gefunden für „${qv.trim()}“.`);
      }
      markLoaded(results);
    } catch (e) { oops(e); }
  };
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => search(input.value), 220); });
  clear.onclick = () => { input.value = ''; search(''); input.focus(); };
  if (initial) search(initial);

  const { posts, suggestions } = await api('/explore');
  if (!ctx.alive()) return;
  discover.innerHTML = (suggestions.length ? `<div class="section-label">Vorschläge für dich</div><div class="suggest">${suggestions.map(suggestCard).join('')}</div><div style="height:14px"></div>` : '')
    + (posts.length ? `<div class="section-label">Entdecken</div>${gridHTML(posts, true)}` : emptyState('space', 'Noch ruhig hier', 'Sobald Menschen teilen, erscheinen ihre Beiträge hier.'));
  markLoaded(discover);
}

// ---------- Beitrag ----------
async function viewPost(ctx) {
  setTop(orbBack(), 'Beitrag', ghost());
  const view = $('#view');
  view.innerHTML = skeletonPosts(1);
  const { post } = await api(`/posts/${ctx.params[0]}`);
  if (!ctx.alive()) return;
  view.innerHTML = `<div class="feed">${postHTML(post)}</div><div class="section-label">Kommentare</div><div class="clist">${loader()}</div>
    <div class="chat-dock">${inputBar('Kommentieren …')}</div>`;
  const list = $('.clist', view);
  await loadComments(list, post.id);
  wireInputBar($('.chat-dock form', view), async (text) => {
    await addComment(list, post.id, text);
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  });
}

// ---------- Gespeichert ----------
async function viewSaved(ctx) {
  setTop(orbBack(), 'Gespeichert', ghost());
  const view = $('#view');
  view.innerHTML = loader();
  const { posts } = await api('/saved');
  if (!ctx.alive()) return;
  view.innerHTML = posts.length ? `<div style="height:8px"></div>${gridHTML(posts)}` : emptyState('bookmark', 'Noch nichts gespeichert', 'Tippe bei Beiträgen auf das Lesezeichen, um sie hier zu sammeln.');
}

// ---------- Aktivität ----------
async function viewActivity(ctx) {
  setTop(orbBack(), 'Aktivität', ghost());
  const view = $('#view');
  view.innerHTML = loader();
  const { notifications } = await api('/notifications');
  if (!ctx.alive()) return;
  if (notifications.some((n) => !n.read)) {
    api('/notifications/read', { method: 'POST' }).then(() => { S.badges.notifications = 0; updateBadgeDots(); }).catch(() => {});
  }
  if (!notifications.length) {
    view.innerHTML = emptyState('heart', 'Noch keine Aktivität', 'Wenn jemand deine Beiträge mag, kommentiert oder dir folgt, siehst du es hier.');
    return;
  }
  const day = 864e5, nowT = Date.now();
  const groups = [['Neu', (n) => nowT - n.created_at < day], ['Diese Woche', (n) => nowT - n.created_at < 7 * day], ['Früher', () => true]];
  const used = new Set();
  let html = '';
  for (const [label, test] of groups) {
    const items = notifications.filter((n) => !used.has(n.id) && test(n));
    items.forEach((n) => used.add(n.id));
    if (!items.length) continue;
    html += `<div class="section-label">${label}</div><div class="list">${items.map(notifRow).join('')}</div>`;
  }
  view.innerHTML = html;
}
function notifRow(n) {
  const u = n.user;
  const text = { like: 'gefällt dein Beitrag.', comment: 'hat deinen Beitrag kommentiert.', follow: 'folgt dir jetzt.', verified: 'hat dein Konto verifiziert. Du hast jetzt das blaue Häkchen.' }[n.type] || '';
  const right = n.type === 'follow'
    ? `<button class="btn small ${n.following ? '' : 'primary'}" data-act="follow" data-user="${esc(u.username)}" data-off="Zurückfolgen">${n.following ? 'Folge ich' : 'Zurückfolgen'}</button>`
    : n.post_image ? `<a href="#/p/${n.post_id}"><img class="thumb" src="${esc(n.post_image)}" alt=""></a>` : (n.post_id ? `<a href="#/p/${n.post_id}" class="icon-btn">${icon('text')}</a>` : '');
  const href = n.post_id ? `#/p/${n.post_id}` : `#/u/${enc(u.username)}`;
  return `<div class="row">${n.read ? '' : '<span class="udot"></span>'}<a href="#/u/${enc(u.username)}">${avatar(u, 'm')}</a>
    <a class="txt" href="${href}" style="white-space:normal"><b>${nameB(u, 'username')}</b> <span style="color:var(--fg-2)">${text}</span> <span style="color:var(--muted)">${ago(n.created_at)}</span></a>${right}</div>`;
}

// ---------- Chats ----------
async function viewChats(ctx) {
  setTop(orbMenu(), 'Chats', orb('new-chat', 'edit', 'Neue Nachricht'));
  $('#top [data-act=new-chat]').onclick = openNewChat;
  const view = $('#view');
  view.innerHTML = loader();
  const load = async () => {
    const { conversations } = await api('/conversations');
    if (!ctx.alive()) return;
    view.innerHTML = conversations.length
      ? `<div class="list" style="padding-top:6px">${conversations.map((c) => `<a class="row" href="#/chats/${enc(c.user.username)}">${avatar(c.user, 'l')}
          <div class="txt"><b>${nameB(c.user)}</b><small class="${c.unread ? 'unread' : ''}">${c.last.mine ? 'Du: ' : ''}${esc(c.last.text)} · ${ago(c.last.created_at)}</small></div>${c.unread ? '<span class="udot"></span>' : ''}</a>`).join('')}</div>`
      : emptyState('chat', 'Deine Nachrichten', 'Schreib privat mit Menschen, denen du folgst.', '<button class="btn primary" data-new>Nachricht schreiben</button>');
    $('[data-new]', view)?.addEventListener('click', openNewChat);
    markLoaded(view);
  };
  await load();
  const t = setInterval(() => load().catch(() => {}), 8000);
  S.cleanup.push(() => clearInterval(t));
}

function openNewChat() {
  const sh = sheet({ title: 'Neue Nachricht', full: true, body: `<div class="search" style="margin-top:2px">${icon('search')}<input placeholder="Suchen …" autocomplete="off"></div><div data-r>${loader()}</div>` });
  const input = $('input', sh.body), box = $('[data-r]', sh.body);
  const show = (users) => {
    box.innerHTML = users.length ? `<div class="list">${users.filter((u) => u.id !== S.me.id).map((u) => `<a class="row" href="#/chats/${enc(u.username)}" data-close>${avatar(u, 'm')}<div class="txt"><b>${nameB(u, 'username')}</b><small>${esc(u.name)}</small></div></a>`).join('')}</div>`
      : '<p style="color:var(--muted);text-align:center;padding:30px">Niemand gefunden</p>';
    markLoaded(box);
  };
  api(`/users/${enc(S.me.username)}/following`).then((r) => show(r.users)).catch(oops);
  let t = 0;
  input.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(async () => {
      if (!input.value.trim()) return api(`/users/${enc(S.me.username)}/following`).then((r) => show(r.users));
      const r = await api(`/search?q=${enc(input.value)}`); show(r.users);
    }, 200);
  });
  setTimeout(() => input.focus(), 450);
}

async function viewThread(ctx) {
  const username = ctx.params[0];
  setTop(orbBack(), '', ghost());
  const view = $('#view');
  view.innerHTML = loader();
  const data = await api(`/messages/${enc(username)}`);
  if (!ctx.alive()) return;
  const u = data.user;
  $('#top .title').innerHTML = `<a href="#/u/${enc(u.username)}" style="display:inline-flex;align-items:center;gap:8px">${avatar(u, 's')}${nameB(u)}</a>`;
  view.innerHTML = `<div class="chat-head">${avatar(u, 'xl')}<b style="font-size:18px;margin-top:6px">${nameB(u)}</b><small>@${esc(u.username)} · Noir</small>
      <a class="btn small" href="#/u/${enc(u.username)}" style="margin-top:6px">Profil ansehen</a></div>
    <div class="chat" data-chat></div><div class="chat-dock">${inputBar('Nachricht …')}</div>`;
  markLoaded(view);
  const chat = $('[data-chat]', view);
  const ids = new Set();
  let lastId = 0, lastTs = 0, sending = 0;
  const add = (msgs, animate = true) => {
    let html = '';
    for (const m of msgs) {
      if (ids.has(m.id)) continue;
      ids.add(m.id);
      if (m.created_at - lastTs > 30 * 60 * 1000) html += `<div class="stamp">${stampLabel(m.created_at)}</div>`;
      lastTs = m.created_at;
      lastId = Math.max(lastId, m.id);
      const text = rich(m.text).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="text-decoration:underline">$1</a>');
      html += `<div class="bubble ${m.mine ? 'me' : 'them'}" ${animate ? '' : 'style="animation:none"'}>${text}</div>`;
    }
    if (html) chat.insertAdjacentHTML('beforeend', html);
  };
  add(data.messages, false);
  if (!data.messages.length) chat.innerHTML = `<div class="stamp" data-hint>Sag Hallo 👋</div>`;
  const toBottom = (smooth) => window.scrollTo({ top: document.body.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  requestAnimationFrame(() => toBottom(false));
  if (S.badges.messages) pollBadges();

  const ta = wireInputBar($('.chat-dock form', view), async (text) => {
    $('[data-hint]', chat)?.remove();
    sending++;
    const temp = document.createElement('div');
    temp.className = 'bubble me'; temp.textContent = text; temp.style.opacity = '.6';
    chat.append(temp); toBottom(true);
    try {
      const { message } = await api(`/messages/${enc(username)}`, { method: 'POST', body: { text } });
      temp.remove();
      add([message]);
      toBottom(true);
    } catch (e) { temp.remove(); throw e; }
    finally { sending--; }
  });
  if (matchMedia('(pointer:fine)').matches) ta.focus();

  const poll = setInterval(async () => {
    if (sending || document.hidden) return;
    try {
      const r = await api(`/messages/${enc(username)}?after=${lastId}`);
      if (!ctx.alive() || !r.messages.length) return;
      $('[data-hint]', chat)?.remove();
      const nearBottom = window.innerHeight + window.scrollY > document.body.scrollHeight - 200;
      add(r.messages);
      if (nearBottom) toBottom(true);
    } catch { /* still */ }
  }, 2500);
  S.cleanup.push(() => clearInterval(poll));
}

// ---------- Profil ----------
async function viewProfile(ctx) {
  const username = ctx.params[0];
  const isMeRoute = username.toLowerCase() === S.me.username.toLowerCase();
  setTop(isMeRoute ? orbMenu() : orbBack(), '@' + esc(username), isMeRoute ? orb('settings', 'gear', 'Einstellungen') : orb('profile-more', 'more', 'Mehr'));
  const view = $('#view');
  view.innerHTML = `<div class="profile"><div class="top"><div class="sk" style="width:96px;height:96px;border-radius:50%"></div><div class="stats" style="gap:20px"><div class="sk" style="width:50px;height:34px"></div><div class="sk" style="width:50px;height:34px"></div><div class="sk" style="width:50px;height:34px"></div></div></div></div>`;
  const [{ user: u }, { posts }] = await Promise.all([api(`/users/${enc(username)}`), api(`/users/${enc(username)}/posts`)]);
  if (!ctx.alive()) return;
  if (!u.is_me) {
    const btn = $('#top [data-act=profile-more]');
    if (btn) btn.onclick = () => menuSheet([
      { icon: 'chat', label: 'Nachricht senden', run: () => go(`/chats/${u.username}`) },
      { icon: 'link', label: 'Profillink kopieren', run: async () => { try { await navigator.clipboard.writeText(`${location.origin}/#/u/${u.username}`); toast('Link kopiert'); } catch { /* */ } } },
      ...modItems(u, () => router()),
    ]);
  }
  const imgs = posts;
  view.innerHTML = `<section class="profile stagger">
      <div class="top">
        <div class="avatar-ring ${u.has_story ? '' : 'none'}" data-pavatar>${avatar(u, 'xl')}</div>
        <div class="stats">
          <button data-scroll-grid><b>${fmt(u.stats.posts)}</b><small>Beiträge</small></button>
          <button data-list="followers" data-followers="${esc(u.username)}"><b>${fmt(u.stats.followers)}</b><small>Follower</small></button>
          <button data-list="following"><b>${fmt(u.stats.following)}</b><small>Folge ich</small></button>
        </div>
      </div>
      <div><h2>${nameB(u)}</h2><div class="handle">@${esc(u.username)}${roleLabel(u.role) ? `<span class="role-tag ${u.role}">${icon(u.role === 'owner' ? 'crown' : 'shield')}${roleLabel(u.role)}</span>` : ''}</div>
        ${u.banned ? `<div class="banned-note">${icon('ban')}Gesperrt${u.ban_reason ? ': ' + esc(u.ban_reason) : ''}</div>` : ''}
        ${u.bio ? `<div class="bio">${rich(u.bio)}</div>` : ''}
        ${u.follows_you && !u.is_me ? '<span class="follows-you">Folgt dir</span>' : ''}</div>
      <div class="buttons">${u.is_me
        ? `<button class="btn" data-edit>Profil bearbeiten</button><button class="btn" data-act="create">Neuer Beitrag</button>`
        : `<button class="btn ${u.is_following ? '' : 'primary'}" data-act="follow" data-user="${esc(u.username)}" data-off="${u.follows_you ? 'Zurückfolgen' : 'Folgen'}">${u.is_following ? 'Folge ich' : (u.follows_you ? 'Zurückfolgen' : 'Folgen')}</button><a class="btn" href="#/chats/${enc(u.username)}">Nachricht</a>`}</div>
    </section>
    <div class="segment" data-seg>
      <span class="thumb"></span>
      <button class="on" data-tabp="grid">${icon('grid')}Beiträge</button>
      <button data-tabp="text">${icon('text')}Gedanken</button>
      ${u.is_me ? `<button data-tabp="saved">${icon('bookmark')}Gespeichert</button>` : ''}
    </div>
    <div data-pgrid></div>`;
  markLoaded(view);
  const seg = $('[data-seg]', view), thumb = $('.thumb', seg), pgrid = $('[data-pgrid]', view);
  const moveThumb = (b) => { thumb.style.width = b.offsetWidth + 'px'; thumb.style.transform = `translateX(${b.offsetLeft - 4}px)`; };
  const showTab = async (name) => {
    if (name === 'grid') {
      const withImg = imgs.filter((p) => p.image);
      pgrid.innerHTML = withImg.length ? gridHTML(withImg) : emptyState('camera', u.is_me ? 'Teile dein erstes Foto' : 'Noch keine Fotos', u.is_me ? 'Deine Fotos erscheinen hier.' : `${u.name} hat noch keine Fotos geteilt.`, u.is_me ? '<button class="btn primary" data-act="create">Foto teilen</button>' : '');
    } else if (name === 'text') {
      const txt = imgs.filter((p) => !p.image);
      pgrid.innerHTML = txt.length ? `<div class="feed">${txt.map(postHTML).join('')}</div>` : emptyState('text', 'Noch keine Gedanken', u.is_me ? 'Teile einen Gedanken ganz ohne Foto.' : 'Hier erscheinen Textbeiträge.');
    } else {
      pgrid.innerHTML = loader();
      const { posts: saved } = await api('/saved');
      pgrid.innerHTML = saved.length ? gridHTML(saved) : emptyState('bookmark', 'Noch nichts gespeichert', 'Nur du siehst, was du speicherst.');
    }
    markLoaded(pgrid);
  };
  seg.onclick = (e) => {
    const b = e.target.closest('[data-tabp]');
    if (!b) return;
    $$('[data-tabp]', seg).forEach((x) => x.classList.toggle('on', x === b));
    moveThumb(b);
    showTab(b.dataset.tabp);
  };
  requestAnimationFrame(() => moveThumb($('[data-tabp].on', seg)));
  showTab('grid');

  $('[data-scroll-grid]', view).onclick = () => seg.scrollIntoView({ behavior: 'smooth', block: 'start' });
  $$('[data-list]', view).forEach((b) => { b.onclick = () => openUserList(u, b.dataset.list); });
  $('[data-edit]', view)?.addEventListener('click', openEditProfile);
  $('[data-pavatar]', view).onclick = async () => {
    if (u.has_story) {
      const { story } = await api(`/users/${enc(u.username)}/stories`);
      if (story.items.length) openStories([story], 0);
    } else if (u.is_me) openCreate('story');
  };
}

async function openUserList(u, which) {
  const sh = sheet({ title: which === 'followers' ? 'Follower' : 'Folge ich', full: true, body: loader() });
  try {
    const { users } = await api(`/users/${enc(u.username)}/${which}`);
    sh.body.innerHTML = users.length ? `<div class="list">${users.map((x) => userRow(x)).join('')}</div>`
      : emptyState('user', which === 'followers' ? 'Noch keine Follower' : 'Folgt noch niemandem', '');
    markLoaded(sh.body);
  } catch (e) { oops(e); }
}

// ---------- Einstellungen ----------
function openSettings() {
  menuSheet([
    { icon: 'edit', label: 'Profil bearbeiten', run: openEditProfile },
    { icon: 'bookmark', label: 'Gespeichert', run: () => go('/saved') },
    ...(staff() ? [{ icon: owner() ? 'crown' : 'shield', label: owner() ? 'Owner-Bereich' : 'Moderation', run: () => go('/admin') }] : []),
    { icon: 'lock', label: 'Passwort ändern', run: openPassword },
    { icon: 'logout', label: 'Abmelden', run: logout },
    { icon: 'trash', label: 'Konto löschen', danger: true, run: openDeleteAccount },
  ], 'Einstellungen');
}

async function logout() {
  try { await api('/auth/logout', { method: 'POST' }); } catch { /* egal */ }
  S.me = null; S.posts.clear();
  history.replaceState(null, '', '#/');
  renderAuth();
}

function openEditProfile() {
  const me = S.me;
  let avatarData; // undefined = unverändert, null = entfernen, string = neu
  const sh = sheet({ title: 'Profil bearbeiten', full: true, body: `<div class="sh-pad">
      <div style="display:flex;flex-direction:column;align-items:center;gap:12px;margin:8px 0 26px">
        <div data-av>${avatar(me, 'xl')}</div>
        <div style="display:flex;gap:8px"><button class="btn small" data-pick>Foto ändern</button>${me.avatar ? '<button class="btn small" data-rm>Entfernen</button>' : ''}</div>
        <input type="file" accept="image/*" hidden>
      </div>
      <label class="field"><input name="name" maxlength="50" placeholder=" " value="${esc(me.name)}"><span>Name</span></label>
      <label class="field"><input name="username" maxlength="30" autocapitalize="none" spellcheck="false" placeholder=" " value="${esc(me.username)}"><span>Benutzername</span></label>
      <label class="field"><textarea name="bio" maxlength="160" rows="3" placeholder=" ">${esc(me.bio)}</textarea><span>Bio</span></label>
      <div class="counter" data-count></div>
    </div>`, foot: '<button class="btn primary block" data-save>Speichern</button>' });
  const file = $('input[type=file]', sh.body), bio = $('textarea', sh.body), count = $('[data-count]', sh.body);
  const upd = () => { count.textContent = `${bio.value.length}/160`; };
  bio.addEventListener('input', upd); upd();
  $('[data-pick]', sh.body).onclick = () => file.click();
  $('[data-rm]', sh.body)?.addEventListener('click', () => { avatarData = null; $('[data-av]', sh.body).innerHTML = avatar({ ...me, avatar: null }, 'xl'); });
  file.onchange = async () => {
    const f = file.files[0];
    if (!f) return;
    try {
      const img = await loadImage(f);
      avatarData = renderImage(img, 'original', 480, true);
      $('[data-av]', sh.body).innerHTML = `<span class="avatar xl"><img src="${avatarData}" alt="" class="ready"></span>`;
    } catch (e) { oops(e); }
  };
  $('[data-save]', sh.foot).onclick = async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true; btn.innerHTML = '<i class="spin"></i>';
    try {
      const body = { name: $('[name=name]', sh.body).value, username: $('[name=username]', sh.body).value, bio: bio.value };
      if (avatarData !== undefined) body.avatar = avatarData;
      const old = S.me.username;
      const { user } = await api('/me', { method: 'PATCH', body });
      S.me = user;
      refreshDockAvatar();
      sh.close();
      toast('Profil gespeichert');
      if (location.hash.startsWith('#/u/') && old !== user.username) location.replace(`#/u/${enc(user.username)}`);
      else router();
    } catch (ex) { oops(ex); btn.disabled = false; btn.textContent = 'Speichern'; }
  };
}

function openPassword() {
  const sh = sheet({ title: 'Passwort ändern', body: `<div class="sh-pad">
    <label class="field"><input type="password" name="current" autocomplete="current-password" placeholder=" "><span>Aktuelles Passwort</span></label>
    <label class="field"><input type="password" name="next" autocomplete="new-password" placeholder=" "><span>Neues Passwort</span><small class="hint">Mindestens 8 Zeichen</small></label></div>`,
  foot: '<button class="btn primary block" data-save>Passwort ändern</button>' });
  $('[data-save]', sh.foot).onclick = async (e) => {
    e.currentTarget.disabled = true;
    try {
      await api('/me/password', { method: 'POST', body: { current: $('[name=current]', sh.body).value, next: $('[name=next]', sh.body).value } });
      sh.close(); toast('Passwort geändert');
    } catch (ex) { oops(ex); e.currentTarget.disabled = false; }
  };
}

function openDeleteAccount() {
  const sh = sheet({ title: 'Konto löschen', body: `<div class="sh-pad"><p style="color:var(--fg-2);margin:0 0 18px">Dein Profil, alle Beiträge, Stories, Kommentare und Nachrichten werden dauerhaft gelöscht. Das kann nicht rückgängig gemacht werden.</p>
    <label class="field"><input type="password" name="pw" autocomplete="current-password" placeholder=" "><span>Passwort zur Bestätigung</span></label></div>`,
  foot: '<button class="btn block danger" data-del>Endgültig löschen</button>' });
  $('[data-del]', sh.foot).onclick = async (e) => {
    e.currentTarget.disabled = true;
    try {
      await api('/me', { method: 'DELETE', body: { password: $('[name=pw]', sh.body).value } });
      sh.close(); S.me = null; history.replaceState(null, '', '#/'); renderAuth(); toast('Dein Konto wurde gelöscht');
    } catch (ex) { oops(ex); e.currentTarget.disabled = false; }
  };
}

// ==========================================================
//   Erstellen: Bild-Verarbeitung mit Schwarz-Weiß-Filtern
// ==========================================================
const FILTERS = [
  ['original', 'Original'], ['mono', 'Mono'], ['noir', 'Noir'], ['silber', 'Silber'],
  ['matt', 'Matt'], ['hell', 'Hell'], ['korn', 'Korn'],
];

function loadImage(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error('Bitte wähle ein Bild aus'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Bild konnte nicht geladen werden'));
    img.src = url;
  });
}

function filterLUT(f) {
  const lut = new Uint8ClampedArray(256);
  for (let v = 0; v < 256; v++) {
    let y = v;
    if (f === 'noir') y = (v - 128) * 1.55 + 120;
    else if (f === 'silber') y = (v - 128) * 0.85 + 146;
    else if (f === 'matt') y = v * 0.74 + 44;
    else if (f === 'hell') y = 255 * Math.pow(v / 255, 0.72);
    else if (f === 'korn') y = (v - 128) * 1.2 + 128;
    lut[v] = y;
  }
  return lut;
}

function applyFilter(ctx, w, h, f) {
  if (f === 'original') return;
  const d = ctx.getImageData(0, 0, w, h), a = d.data, lut = filterLUT(f), grain = f === 'korn';
  for (let i = 0; i < a.length; i += 4) {
    let y = lut[(a[i] * 0.2126 + a[i + 1] * 0.7152 + a[i + 2] * 0.0722) | 0];
    if (grain) y = Math.max(0, Math.min(255, y + (Math.random() - 0.5) * 36));
    a[i] = a[i + 1] = a[i + 2] = y;
  }
  ctx.putImageData(d, 0, 0);
}

function renderImage(img, filter, max = 1440, square = false) {
  let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
  if (square) { const s = Math.min(sw, sh); sx = (sw - s) / 2; sy = (sh - s) / 2; sw = sh = s; }
  else {
    // Extrem hohe Formate auf 4:5 / zu breite auf 1.91:1 begrenzen
    const r = sw / sh;
    if (r < 0.8) { const nh = sw / 0.8; sy = (sh - nh) / 2; sh = nh; }
    else if (r > 1.91) { const nw = sh * 1.91; sx = (sw - nw) / 2; sw = nw; }
  }
  const scale = Math.min(1, max / Math.max(sw, sh));
  const w = Math.round(sw * scale), h = Math.round(sh * scale);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  applyFilter(ctx, w, h, filter);
  return c.toDataURL('image/jpeg', 0.86);
}

function renderStoryImage(img, filter) {
  // Stories im Hochformat 9:16, Bild zentriert mit weichem Hintergrund
  const W = 1080, H = 1920;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const cover = Math.max(W / iw, H / ih);
  ctx.filter = 'blur(40px) brightness(.45)';
  ctx.drawImage(img, (W - iw * cover) / 2, (H - ih * cover) / 2, iw * cover, ih * cover);
  ctx.filter = 'none';
  const fit = Math.min(W / iw, H / ih);
  const dw = iw * fit, dh = ih * fit;
  ctx.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
  applyFilter(ctx, W, H, filter);
  return c.toDataURL('image/jpeg', 0.85);
}

function openCreate(mode = 'post') {
  let img = null, filter = 'original', kind = mode;
  const sh = sheet({ title: 'Neu', full: true, body: `
    <div class="segment" data-kind style="margin-top:2px"><span class="thumb"></span>
      <button data-k="post" class="${kind === 'post' ? 'on' : ''}">${icon('image')}Beitrag</button>
      <button data-k="story" class="${kind === 'story' ? 'on' : ''}">${icon('camera')}Story</button>
    </div>
    <div class="create-drop" data-drop tabindex="0" role="button" aria-label="Bild auswählen">
      <div><div class="em-ic">${icon('image')}</div><b style="color:#fff;font-size:16px">Foto auswählen</b><div style="margin-top:4px;font-size:14px" data-hint>oder einfach einen Gedanken schreiben</div></div>
    </div>
    <input type="file" accept="image/*" hidden>
    <div class="filters" data-filters hidden></div>
    <div class="sh-pad" data-cap style="padding-top:0">
      <label class="field"><textarea maxlength="2200" rows="4" placeholder=" "></textarea><span>Was möchtest du teilen?</span></label>
      <div class="counter" data-count>0/2200</div>
    </div>`, foot: '<button class="btn primary block" data-share>Teilen</button>' });
  const body = sh.body, file = $('input[type=file]', body), drop = $('[data-drop]', body), filters = $('[data-filters]', body);
  const ta = $('textarea', body), count = $('[data-count]', body), capBox = $('[data-cap]', body), shareBtn = $('[data-share]', sh.foot);
  const seg = $('[data-kind]', body), thumb = $('.thumb', seg);

  const moveThumb = () => { const b = $('.on', seg); thumb.style.width = b.offsetWidth + 'px'; thumb.style.transform = `translateX(${b.offsetLeft - 4}px)`; };
  const validate = () => { shareBtn.disabled = kind === 'story' ? !img : !img && !ta.value.trim(); };
  const setKind = (k) => {
    kind = k;
    $$('[data-k]', seg).forEach((b) => b.classList.toggle('on', b.dataset.k === k));
    moveThumb();
    capBox.hidden = k === 'story';
    $('[data-hint]', drop) && ($('[data-hint]', drop).textContent = k === 'story' ? 'Stories verschwinden nach 24 Stunden' : 'oder einfach einen Gedanken schreiben');
    shareBtn.textContent = k === 'story' ? 'Zur Story hinzufügen' : 'Teilen';
    validate();
  };
  seg.onclick = (e) => { const b = e.target.closest('[data-k]'); if (b) setKind(b.dataset.k); };
  requestAnimationFrame(() => setKind(kind));

  const preview = () => {
    if (!img) return;
    drop.classList.add('has');
    drop.innerHTML = `<img src="${renderImage(img, filter, 1080)}" alt="Vorschau"><button class="btn small swap" data-swap>${icon('image')}Ändern</button>`;
  };
  const buildFilters = () => {
    filters.hidden = false;
    filters.innerHTML = FILTERS.map(([k, l]) => `<button data-f="${k}" class="${k === filter ? 'on' : ''}"><canvas width="132" height="132"></canvas>${l}</button>`).join('');
    $$('[data-f]', filters).forEach((b) => {
      const c = $('canvas', b), ctx = c.getContext('2d', { willReadFrequently: true });
      const s = Math.min(img.naturalWidth, img.naturalHeight);
      ctx.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 132, 132);
      applyFilter(ctx, 132, 132, b.dataset.f);
    });
  };
  filters.onclick = (e) => {
    const b = e.target.closest('[data-f]');
    if (!b) return;
    filter = b.dataset.f;
    $$('[data-f]', filters).forEach((x) => x.classList.toggle('on', x === b));
    preview();
  };
  drop.onclick = () => file.click();
  drop.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } };
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.style.borderColor = '#fff'; });
  drop.addEventListener('dragleave', () => { drop.style.borderColor = ''; });
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.style.borderColor = ''; if (e.dataTransfer.files[0]) pick(e.dataTransfer.files[0]); });
  const pick = async (f) => {
    try { img = await loadImage(f); preview(); buildFilters(); validate(); }
    catch (e) { oops(e); }
  };
  file.onchange = () => { if (file.files[0]) pick(file.files[0]); file.value = ''; };
  ta.addEventListener('input', () => { count.textContent = `${ta.value.length}/2200`; validate(); });

  shareBtn.onclick = async () => {
    shareBtn.disabled = true;
    const label = shareBtn.textContent;
    shareBtn.innerHTML = '<i class="spin"></i>';
    try {
      await sleep(30); // Spinner zeichnen lassen
      if (kind === 'story') {
        await api('/stories', { method: 'POST', body: { image: renderStoryImage(img, filter) } });
        toast('Zur Story hinzugefügt');
      } else {
        await api('/posts', { method: 'POST', body: { image: img ? renderImage(img, filter) : null, caption: ta.value } });
        toast('Geteilt');
      }
      sh.close();
      const { path } = parseHash();
      if (path === '/' || path.startsWith('/u/')) router(); else go('/');
    } catch (e) { oops(e); shareBtn.disabled = false; shareBtn.textContent = label; }
  };
  if (mode === 'post') setTimeout(() => { if (!img) ta.focus({ preventScroll: true }); }, 500);
}

// ---------- Start ----------
(async function boot() {
  try {
    const { user } = await api('/me');
    if (!user) return renderAuth();
    S.me = user;
    startApp();
  } catch {
    renderAuth();
  }
})();
