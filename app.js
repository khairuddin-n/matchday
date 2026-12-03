import * as E from './espn.js';
import { drawCard, drawLineup, drawTable, shareBlob } from './share.js';
import { tx, LANG, LANG_PREF, LOCALE, setLang } from './i18n.js';

const VERSION = '2.12.7';
const BARCA_ICS = 'https://khairuddin-n.github.io/matchday/barca.ics';
// Donasi (rilis 3). Kosong = placeholder "Coming soon". Isi dengan link halaman Saweria/Trakteer.
const DONATE = { url: 'https://saweria.co/matchdayid', via: 'Saweria' };
// Alamat Cloudflare Worker, ditulis otomatis ke push.json oleh workflow deploy.
// Kosong = notifikasi & kalender live untuk klub lain nonaktif.
let PUSH_API = '';
fetch('push.json', { cache: 'no-cache' }).then(r => (r.ok ? r.json() : {})).then(j => {
  const u = (j && j.api) || '';
  if (!/^https:\/\/[\w.-]+$/.test(u) || u === PUSH_API) return;
  PUSH_API = u;
  if (route().r === 'setelan') renderSettings();
}).catch(() => {});
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (id, cls = '') => `<svg class="i ${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

// ---------- format waktu (zona waktu HP; di Indonesia tampil "WIB") ----------
// zona waktu: otomatis (ikut HP) atau WIB/WITA/WIT
const TZS = { 'Asia/Jakarta': 'WIB', 'Asia/Makassar': 'WITA', 'Asia/Jayapura': 'WIT' };
const TZ_PREF = (() => { try { const v = localStorage.getItem('md_tz'); return TZS[v] ? v : 'auto'; } catch { return 'auto'; } })();
const TZO = TZ_PREF === 'auto' ? {} : { timeZone: TZ_PREF };
const fDay = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short', ...TZO });
const fDayLong = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', ...TZO });
const fTime = new Intl.DateTimeFormat(LOCALE, { hour: '2-digit', minute: '2-digit', ...TZO });
const fZone = new Intl.DateTimeFormat('id-ID', { timeZoneName: 'short', ...TZO });
const fMonth = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric', ...TZO });
const fDnum = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', ...TZO });
const fWd = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', ...TZO });
const fMon = new Intl.DateTimeFormat(LOCALE, { month: 'short', ...TZO });
const fYear = new Intl.DateTimeFormat(LOCALE, { year: 'numeric', ...TZO });
// Satu bentuk tanggal di semua daftar: angka tanggal tebal, bulan, lalu konteks.
// Konteks = hari (laga mendatang & musim ini) atau tahun (bila bukan tahun ini). Tanpa singkatan '24.
// - grouped: daftar sudah punya judul bulan (melekat saat digulir) → cukup tanggal + hari
// - selain itu: tanggal + bulan, ditambah tahun kalau bukan tahun ini (mis. pertemuan lama)
function dateTile(ts, grouped) {
  const otherYear = fYear.format(ts) !== fYear.format(Date.now());
  const sub = grouped ? fWd.format(ts) : fMon.format(ts).replace('.', '');
  return `<span class="dt" aria-label="${esc(fDayLong.format(ts))}${otherYear ? ' ' + esc(fYear.format(ts)) : ''}"><b class="num">${fDnum.format(ts)}</b><small>${esc(sub)}</small>${!grouped && otherYear ? `<small class="dt-x">${esc(fYear.format(ts))}</small>` : ''}</span>`;
}
const zone = TZS[TZ_PREF] || (() => { const p = fZone.formatToParts(new Date()).find(x => x.type === 'timeZoneName'); return p ? p.value : ''; })();
const day = t => fDay.format(t);
const time = t => fTime.format(t);

function untilText(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60;
  const [D, H, Mi] = LANG === 'id' ? ['h', 'j', 'm'] : ['d', 'h', 'm'];
  if (d >= 1) return `${d}${D}${h ? ' ' + h + H : ''}`;
  if (h >= 1) return `${h}${H}${mm ? ' ' + mm + Mi : ''}`;
  return `${mm}${Mi}`;
}
const RES = LANG === 'id' ? { W: ['M', tx('Win')], D: ['S', tx('Draw')], L: ['K', tx('Loss')] } : { W: ['W', tx('Win')], D: ['D', tx('Draw')], L: ['L', tx('Loss')] };
const resChip = (r, big) => r ? `<span class="res r-${r}${big ? ' big' : ''}" title="${RES[r][1]}">${RES[r][0]}</span>` : '';
const crest = (t, size = 28) => t.logo
  ? `<img class="crest" src="${esc(t.logo)}" width="${size}" height="${size}" alt="" loading="lazy" decoding="async">`
  : `<span class="crest ph" style="width:${size}px;height:${size}px;font-size:${Math.max(7, Math.round(size * 0.3))}px">${esc((t.abbr || t.name || '?').slice(0, 3))}</span>`;
const opp = m => (m.us === 'home' ? m.away : m.home);
const ours = m => (m.us === 'home' ? m.home : m.away);
const scoreText = m => `${m.home.score ?? '–'}<i>–</i>${m.away.score ?? '–'}`;
const pensText = m => (m.home.pens != null && m.away.pens != null && (m.home.pens || m.away.pens) ? tx('Penalties {0}–{1}', m.home.pens, m.away.pens) : '');

function snack(msg) {
  const s = $('snack'); s.textContent = msg; s.classList.add('show');
  clearTimeout(s._t); s._t = setTimeout(() => s.classList.remove('show'), 2800);
}

// ---------- klub aktif ----------
const CLUB_KEY = 'md_club', RECENT_KEY = 'md_recent';
function loadClub() {
  try {
    const c = JSON.parse(localStorage.getItem(CLUB_KEY));
    if (c && c.id && c.league) return c;
  } catch { /* abaikan */ }
  // pengguna lama (sudah ada cache data Barça): tetap Barça tanpa ditanya
  try { if (Object.keys(localStorage).some(k => k.startsWith('md:'))) return E.DEFAULT_CLUB; } catch { /* abaikan */ }
  return null;
}
let club = loadClub();
try { localStorage.removeItem('md_seen'); } catch { /* abaikan */ }
const recentClubs = () => { try { return JSON.parse(localStorage.getItem(RECENT_KEY)) || []; } catch { return []; } };

// warna klub → variabel CSS (terang & gelap), dijaga supaya teks putih tetap terbaca
function rgbOf(h) { const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function lum([r, g, b]) { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); }
const mix = (c, t, k) => c.map((v, i) => Math.round(v + (t[i] - v) * k));
const hexOf = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
function darkEnough(c, max) { let k = 0, x = c; while (lum(x) > max && k < 1) { k += .05; x = mix(c, [0, 0, 0], k); } return x; }
function lightEnough(c, min) { let k = 0, x = c; while (lum(x) < min && k < 1) { k += .05; x = mix(c, [255, 255, 255], k); } return x; }
const isGrey = ([r, g, b]) => Math.max(r, g, b) - Math.min(r, g, b) < 24;
function applyClubTheme(c) {
  const root = document.documentElement.style;
  const props = ['--c-band', '--c-band2', '--c-brand', '--c-text', '--c-me', '--c-stripe', '--c-band-d', '--c-band2-d', '--c-brand-d', '--c-text-d', '--c-me-d'];
  if (!c || !c.color) { props.forEach(p => root.removeProperty(p)); return; }
  // pakai warna utama; kalau putih/abu (mis. Real Madrid), pakai warna kedua
  let base = rgbOf(c.color);
  if ((lum(base) > .6 || isGrey(base)) && c.alt && !isGrey(rgbOf(c.alt))) base = rgbOf(c.alt);
  const band = darkEnough(base, .09), band2 = mix(band, [0, 0, 0], .38);
  const brand = darkEnough(base, .14);
  const alt = c.alt && c.alt !== c.color ? rgbOf(c.alt) : mix(band, [255, 255, 255], .35);
  const bandD = mix(darkEnough(base, .06), [0, 0, 0], .2), textD = lightEnough(base, .32);
  const set = { '--c-band': band, '--c-band2': band2, '--c-brand': brand, '--c-text': brand, '--c-stripe': alt,
    '--c-band-d': bandD, '--c-band2-d': mix(bandD, [0, 0, 0], .45), '--c-brand-d': lightEnough(base, .16), '--c-text-d': textD };
  Object.entries(set).forEach(([k, v]) => root.setProperty(k, hexOf(v)));
  root.setProperty('--c-me', `rgba(${brand.join(',')},.08)`);
  root.setProperty('--c-me-d', `rgba(${textD.join(',')},.1)`);
  const meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.content = hexOf(band);
}
function useClub(c) {
  club = c; E.setClub(c); applyClubTheme(c);
  try {
    E.safeSet(CLUB_KEY, JSON.stringify(c));
    const r = [c, ...recentClubs().filter(x => x.id !== c.id)].slice(0, 6);
    localStorage.setItem(RECENT_KEY, JSON.stringify(r));
  } catch { /* abaikan */ }
  M = null; SQ = null; Object.keys(live).forEach(k => delete live[k]);
  if (notifState() && pushSupported()) notifOn().catch(() => {});
}
if (club) { E.setClub(club); applyClubTheme(club); }
const short = () => E.CLUB.name;
const dom = () => E.CLUB.league;
// Klub yang sedang dilihat di Jadwal & Klasemen: klub utama (bawaan), salah satu klub yang diikuti, atau 'all' (Jadwal saja)
const VIEW_KEY = 'md_view';
const getView = () => { try { const v = sessionStorage.getItem(VIEW_KEY); return v === 'all' || follows().some(c => c.id === v) ? v : E.TEAM; } catch { return E.TEAM; } };
const setView = v => { try { sessionStorage.setItem(VIEW_KEY, v); } catch { /* abaikan */ } };
const viewClub = () => { const v = getView(); return v === 'all' || v === E.TEAM ? E.CLUB : follows().find(c => c.id === v); };
const HL = () => (getView() === 'all' ? E.TEAM : getView());          // klub yang disorot di tabel
const vdom = () => viewClub().league;
const viewMatches = () => (HL() === E.TEAM ? (M || []) : ((FOLLOW_M && FOLLOW_M.list) || []).filter(m => m.fc.id === HL()));
// baris lambang klub untuk berpindah konteks; muncul hanya kalau ada klub lain yang diikuti
function clubBar(withAll) {
  const fl = follows();
  if (!fl.length) return '';
  const cur = getView() === 'all' && !withAll ? E.TEAM : getView();
  const item = (id, label, inner, on) => `<button class="cb${on ? ' on' : ''}" data-act="view-club" data-id="${id}" aria-pressed="${on}"><span class="cb-c">${inner}</span><small>${esc(label)}</small></button>`;
  return `<div class="cbar" role="group" aria-label="${tx('Show club')}">
    ${withAll ? item('all', tx('All'), icon('i-grid'), cur === 'all') : ''}
    ${[E.CLUB, ...fl].map(c => item(c.id, c.name, crest(c, 34), cur === c.id)).join('')}
    ${fl.length < FOLLOW_MAX ? `<a class="cb add" href="#/ikuti" aria-label="${tx('Follow another club')}"><span class="cb-c">${icon('i-plus')}</span><small>${tx('Add')}</small></a>` : ''}
  </div>`;
}
const appUrl = () => location.origin + location.pathname.replace(/index\.html$/, '');
const icsUrl = () => (PUSH_API
  ? `${PUSH_API}/ics/${E.TEAM}.ics?c=${encodeURIComponent(Object.keys(E.COMPS).join(','))}&n=${encodeURIComponent(short() + ' · Matchday')}&app=${encodeURIComponent(appUrl())}`
  : E.TEAM === '83' ? BARCA_ICS : '');

// ---------- notifikasi ----------
const NOTIF_KEY = 'md_notif';
const NOTIF_TYPES = [['reminder', tx('Kick-off reminder'), tx('1 hour before')], ['lineup', tx('Line-ups'), tx('When the starting XI is out')],
  ['kickoff', 'Kick-off', ''], ['goals', tx('Goals'), tx('With the scorer')], ['red', tx('Red cards'), ''], ['penmiss', tx('Missed penalties'), ''],
  ['var', tx('Disallowed goals'), tx('When a goal is cancelled')], ['ht', tx('Half-time'), ''], ['ft', tx('Full time'), '']];
const NOTIF_DEF = { ...Object.fromEntries(NOTIF_TYPES.map(([k]) => [k, k !== 'ht'])), quiet: false, qFrom: 0, qTo: 6 };
const tzName = () => (TZ_PREF !== 'auto' ? TZ_PREF : (Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'));
// klub tambahan yang diikuti (notifikasi & Jadwal), maks 4, tanpa klub utama
const FOLLOW_KEY = 'md_follow';
const FOLLOW_MAX = 8;
const follows = () => { try { return (JSON.parse(localStorage.getItem(FOLLOW_KEY)) || []).filter(c => c && c.id && (!club || c.id !== club.id)).slice(0, FOLLOW_MAX); } catch { return []; } };
const saveFollows = l => E.safeSet(FOLLOW_KEY, JSON.stringify(l.slice(0, FOLLOW_MAX)));
const notifState = () => { try { const st = JSON.parse(localStorage.getItem(NOTIF_KEY)); return st ? { ...st, prefs: { ...NOTIF_DEF, ...(st.prefs || {}) } } : null; } catch { return null; } };
const pushSupported = () => !!(PUSH_API && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const keyBytes = k => { const s = atob(k.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - k.length % 4) % 4)); return Uint8Array.from(s, c => c.charCodeAt(0)); };
async function pushPost(path, body) {
  const r = await fetch(PUSH_API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
async function notifOn(prefs) {
  if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') throw new Error(tx('Permission denied'));
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const { key } = await (await fetch(PUSH_API + '/vapid')).json();
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
  }
  const base = Object.fromEntries(NOTIF_TYPES.map(([k]) => [k, k !== 'ht']));
  const st = { endpoint: sub.endpoint, prefs: { ...base, quiet: false, qFrom: 0, qTo: 6, ...(prefs || (notifState() || {}).prefs || {}) } };
  const fl = follows();
  const comps = [...new Set([...Object.keys(E.COMPS), ...fl.flatMap(c => E.compsFor(c.league))])];
  await pushPost('/subscribe', { subscription: sub.toJSON(), team: [E.TEAM, ...fl.map(c => c.id)].join(','), comps, name: E.CLUB.full || E.CLUB.name,
    prefs: { ...st.prefs, lang: LANG, tz: tzName() } });
  E.safeSet(NOTIF_KEY, JSON.stringify(st));
  return st;
}
// Status notifikasi dicocokkan dengan langganan push yang sebenarnya di browser.
// Contoh: notifikasi dinyalakan di tab browser lalu Pengaturan dibuka dari aplikasi terpasang
// (atau sebaliknya), atau data lokal terhapus. Kalau langganan ada, status dipulihkan.
let notifSyncing = null;
function syncNotif() {
  if (notifSyncing || notifState() || !pushSupported() || Notification.permission !== 'granted') return notifSyncing || Promise.resolve(false);
  notifSyncing = navigator.serviceWorker.ready.then(reg => reg.pushManager.getSubscription())
    .then(sub => (sub ? notifOn().then(() => true) : false)).catch(() => false)
    .finally(() => { notifSyncing = null; });
  return notifSyncing;
}
async function notifOff() {
  const st = notifState();
  try { localStorage.removeItem(NOTIF_KEY); } catch { /* abaikan */ }
  try {
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (sub) await sub.unsubscribe();
    if (st) await pushPost('/unsubscribe', { endpoint: st.endpoint });
  } catch { /* abaikan */ }
}
// tautan nonton pilihan pengguna (mis. Vidio), muncul saat laga live / mau mulai
const getWatch = () => { try { return localStorage.getItem('md_watch') || ''; } catch { return ''; } };
const watchBtn = m => {
  const u = getWatch();
  if (!u || !(m.state === 'in' || (m.state === 'pre' && m.date - Date.now() < 30 * 60000 && !m.tbd))) return '';
  let host = ''; try { host = new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; }
  return `<div class="h-foot"><span class="cd watch" role="link" tabindex="0" data-act="watch">${icon('i-play')}${tx('Watch on {0}', esc(host))}</span></div>`;
};

// fitur tebak skor sudah dihapus: bersihkan datanya
try { localStorage.removeItem('md_pred'); } catch { /* abaikan */ }

// ---------- state ----------
let M = null;            // semua laga
let loadErr = '';
let liveTimer = 0;
const live = {};         // id laga → summary terbaru (untuk skor live di Beranda)

// Jadwal tim di ESPN sering telat beberapa menit-jam menandai laga selesai; status dari ringkasan laga dipakai lebih dulu
const PATCH = {};
function patchMatch(sm) {
  if (!sm || !sm.id) return;
  PATCH[sm.id] = { t: Date.now(), m: sm };
  applyPatches();
}
function applyPatches() {
  if (!M) return;
  for (const [id, p] of Object.entries(PATCH)) {
    if (Date.now() - p.t > 12 * 3600000) { delete PATCH[id]; continue; }
    const i = M.findIndex(x => x.id === id);
    if (i < 0) continue;
    const cur = M[i], s = p.m;
    if (cur.state === 'post' && s.state !== 'post') continue;   // jadwal sudah lebih baru
    M[i] = { ...cur, state: s.state, status: s.status, detail: s.detail, clock: s.clock,
      home: { ...cur.home, score: s.home.score, pens: s.home.pens }, away: { ...cur.away, score: s.away.score, pens: s.away.pens },
      result: s.result || cur.result };
  }
}
const sigOf = list => (list || []).map(m => [m.id, m.state, m.home.score, m.away.score, m.date, m.clock || ''].join(':')).join('|');
async function loadMatches(fresh, stale) {
  try { M = await E.matches(fresh, stale); applyPatches(); loadErr = ''; }
  catch (e) { loadErr = e.message; }
  // klub dipilih dari daftar klasemen (tanpa warna): lengkapi warna & logo dari data jadwal
  const ti = E.TEAM_INFO;
  if (club && ti && ((!club.color && ti.color) || (!club.logo && ti.logo))) {
    club = { ...club, color: club.color || ti.color, alt: club.alt || ti.alt, logo: club.logo || ti.logo };
    E.setClub(club); applyClubTheme(club);
    E.safeSet(CLUB_KEY, JSON.stringify(club));
  }
}
const isLive = m => m.state === 'in';
const nearKickoff = m => m.state === 'pre' && m.date - Date.now() < 15 * 60000 && Date.now() - m.date < 3 * 3600000;

// ---------- router ----------
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const [r, a, b, c] = h.split('/');
  return { r: r || 'home', a, b, c };
}
function setNav(r) {
  document.querySelectorAll('.nav a').forEach(x => x.classList.toggle('on', x.dataset.r === r));
  document.body.classList.toggle('detail', r === 'laga' || r === 'setelan' || r === 'klub' || r === 'pemain');
  document.body.classList.toggle('onboard', !club || r === 'siap' || r === 'klub' || r === 'ikuti');
  document.body.classList.toggle('bleed', !club || r === 'siap' || r === 'klub' || r === 'ikuti');
}

let renderSeq = 0;
async function render(opts = {}) {
  const seq = ++renderSeq;
  const { r, a, b, c } = route();
  setNav(r === 'liga' || r === 'tim' ? 'jelajah' : r);
  clearInterval(liveTimer); liveTimer = 0;
  PICK_MODE = r === 'ikuti' ? 'follow' : 'main';
  if ((r === 'klub' || r === 'ikuti') && a === 'liga') return renderLeaguePick();
  if (r === 'ikuti' && club && follows().length >= FOLLOW_MAX) { location.replace('#/setelan'); return; }
  if (r === 'ikuti' && club) return renderPicker(a, seq);
  if (r === 'klub') return renderPicker(a, seq);
  if (!club) return renderWelcome();
  if (r !== 'siap' && firstAppOpen()) { location.replace('#/siap'); return; }
  if (r === 'siap') return renderReady();
  if (r === 'setelan') return renderSettings();
  if (r === 'laga') return renderMatch(a, b, seq, opts);
  if (r === 'klasemen') return renderTable(a || dom(), b || '', seq, opts, c || '');
  if (r === 'jelajah') return renderExplore(seq);
  if (r === 'liga') return renderLeague(a, b || '', c || '', seq, opts);
  if (r === 'tim') return renderTeam(a, b, c || '', seq, opts);
  if (r === 'skuad') return renderSquad(seq, opts);
  if (r === 'pemain') return renderPlayer(a, seq);
  if (!M || opts.fresh) await loadMatches(opts.fresh);
  if (seq !== renderSeq) return;
  if (r === 'jadwal') return renderSchedule(a === 'hasil' ? 'hasil' : 'akan');
  return renderHome(seq);
}

function top(html) { $('top').innerHTML = html; }
function view(html) { $('view').innerHTML = html; }
const errBox = msg => {
  const off = typeof navigator !== 'undefined' && navigator.onLine === false;
  const text = off ? tx("You're offline. Connect to the internet and try again.")
    : /fetch|network|abort/i.test(msg || '') && !E.netAt ? tx('Nothing saved yet. Connect to the internet to load fixtures.')
    : /fetch|network|unavailable|could not load|abort|^HTTP \d/i.test(msg || '') || !msg ? tx("Couldn't reach the match data service. Try again in a moment.") : msg;
  return `<div class="empty"><p>${esc(text)}</p><button class="btn" data-act="retry">${tx('Try again')}</button></div>`;
};
const loading = () => `<div class="loading"><span class="spin"></span></div>`;
// ---------- tema: Sistem → Terang → Gelap ----------
const THEMES = { system: ['i-auto', tx('Theme: system')], light: ['i-sun', tx('Theme: light')], dark: ['i-moon', tx('Theme: dark')] };
const getTheme = () => { try { const t = localStorage.getItem('md_theme'); return THEMES[t] ? t : 'system'; } catch { return 'system'; } };
function applyTheme(t) {
  if (t === 'system') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
  try { localStorage.setItem('md_theme', t); } catch { /* abaikan */ }
}
const themeBtn = () => { const [ic, label] = THEMES[getTheme()]; return `<button class="theme-btn" data-act="theme" aria-label="${label}" title="${label}">${icon(ic)}</button>`; };

const brand = () => `<div class="brand"><a class="mark" href="#/klub" aria-label="${tx('Change club')}">${E.CLUB.logo ? `<img src="${esc(E.CLUB.logo)}" alt="" width="24" height="24">` : icon('i-ball')}</a><span class="wm">matchday</span><a class="sub" href="#/klub">${esc(E.CLUB.full || E.CLUB.name)}</a><a class="theme-btn" href="#/setelan" aria-label="${tx('Settings')}">${icon('i-gear')}</a></div>`;

// ---------- Beranda ----------
function heroHTML(m) {
  const s = live[m.id] ? live[m.id].match : m;
  const lv = isLive(s);
  const done = s.state === 'post';
  const where = m.us === 'home' ? tx('Home') : tx('Away');
  let mid;
  if (lv || done) {
    mid = `<div class="hs num">${scoreText(s)}</div>
      <div class="hst">${lv ? `<span class="live"><b></b>LIVE</span> ${esc(clockText(s.clock) || s.detail)}` : tx('Full time')}</div>`;
  } else {
    mid = `<div class="ht num">${m.tbd ? '––.––' : time(m.date)}</div><div class="hst">${esc(day(m.date))}${m.tbd ? '' : ' · ' + zone}</div>`;
  }
  const goals = live[m.id] ? live[m.id].events.filter(e => /goal|pen|og/.test(e.kind) && e.kind !== 'penmiss' && !e.shootout) : [];
  const gl = sideName => goals.filter(g => g.side === sideName).map(g => `<li>${esc(g.who)} ${esc(g.min)}${g.kind === 'pen' ? ' (p)' : g.kind === 'og' ? ' (og)' : ''}</li>`).join('');
  return `<a class="hero" href="#/laga/${m.league}/${m.id}">
    <div class="h-meta"><span>${esc(m.comp)}</span><span>${where}</span></div>
    <div class="h-row">
      <div class="h-team">${crest(s.home, 56)}<b>${esc(s.home.name)}</b></div>
      <div class="h-mid">${mid}</div>
      <div class="h-team">${crest(s.away, 56)}<b>${esc(s.away.name)}</b></div>
    </div>
    ${goals.length ? `<div class="h-goals"><ul>${gl('home')}</ul><ul class="r">${gl('away')}</ul></div>` : ''}
    ${watchBtn(s)}
    ${!lv && !done ? `<div class="h-foot"><span class="cd" data-kick="${m.date}">${m.tbd ? tx('Kick-off time TBC') : tx('Kick-off in {0}', untilText(m.date - Date.now()))}</span></div>` : ''}
  </a>`;
}

// kompetisi resmi yang sudah dimainkan klub musim ini (tanpa uji coba)
const SHORT = l => E.compShort(l);
// teks jam live; kode jeda dari espn.js diterjemahkan
const clockText = c => ({ HT: tx('HT'), HTET: tx('ET half-time'), END90: tx('End of 90 min'), ENDET: tx('End of extra time'), PENS: tx('Penalties') })[c] || c || '';
// pembanding label dari ESPN: abaikan huruf besar/kecil & spasi ganda (mis. "Promotion playoffs" = "Promotion Playoffs")
const lkey = x => String(x || '').toLowerCase().replace(/\s+/g, ' ').trim();
const playedComps = () => Object.keys(E.COMPS).filter(l => l !== 'club.friendly' && (M || []).some(m => m.league === l && m.state === 'post'));
const compsLabel = ls => (ls.length ? ls.map(SHORT).join(' + ') : E.compName(dom()));
// semua kompetisi resmi yang diikuti klub musim ini (liga domestik selalu pertama)
const SUPER = /super_cup|charity/;
const standComps = () => {
  if (HL() !== E.TEAM) {
    const d = vdom(), ms = viewMatches();
    return [d, ...[...new Set(ms.map(m => m.league))].filter(l => l !== d && l !== 'club.friendly' && (E.hasTable(l) || E.hasKnockout(l) || E.cupsOf(d).includes(l)))];
  }
  return [dom(), ...Object.keys(E.COMPS).filter(l => l !== dom() && l !== 'club.friendly'
    && ((M || []).some(m => m.league === l) || (E.cupsOf(dom()).includes(l) && !SUPER.test(l))))];
};
// kompetisi ber-klasemen yang diikuti klub (liga domestik selalu ada)
const tableComps = () => [dom(), ...Object.keys(E.COMPS).filter(l => l !== dom() && E.hasTable(l) && (M || []).some(m => m.league === l))];

const ordinal = n => (LANG === 'id' ? 'ke-' + n : n + (['th', 'st', 'nd', 'rd'][(n % 100 - 20) % 10] || ['th', 'st', 'nd', 'rd'][n % 100] || 'th'));
const pts = n => (LANG === 'id' ? `${n} poin` : `${n} pts`);

// skor akhir + pencetak gol (s = summary, boleh null saat belum termuat)
function resultBlock(m, s) {
  const goals = s ? s.events.filter(e => /goal|pen|og/.test(e.kind) && e.kind !== 'penmiss' && !e.shootout) : [];
  const gl = side => goals.filter(g => g.side === side).map(g => `<li>${esc(g.who)} ${esc(g.min)}${g.kind === 'pen' ? ' (p)' : g.kind === 'og' ? ' (og)' : ''}</li>`).join('');
  return `<div class="rb">
    <div class="rb-row">
      <span class="rb-t">${crest(m.home, 36)}<b>${esc(m.home.name)}</b></span>
      <span class="rb-s num">${m.home.score ?? ''}<i>–</i>${m.away.score ?? ''}</span>
      <span class="rb-t r"><b>${esc(m.away.name)}</b>${crest(m.away, 36)}</span>
    </div>
    <div class="rb-meta">${esc(m.comp)} · ${esc(day(m.date))}${resChip(m.result)}</div>
    ${goals.length ? `<div class="rb-goals"><ul>${gl('home')}</ul><ul class="r">${gl('away')}</ul></div>` : ''}
  </div>`;
}

async function renderHome(seq) {
  top(brand());
  if (!M) { view(loadErr ? errBox(loadErr) : loading()); return; }
  const now = Date.now();
  const lv = M.find(isLive) || M.find(nearKickoff);
  const next = lv || M.find(m => m.state === 'pre' && m.date > now - 3 * 3600000);
  const past = M.filter(m => m.state === 'post').sort((a, b) => b.date - a.date);
  const last = past[0];
  const form = past.slice(0, 5).reverse();   // lama → baru, terbaru paling kanan
  const upNext = M.filter(m => m.state === 'pre' && m.date > now && (!next || m.id !== next.id)).slice(0, 3);
  const skel = (id, title) => `<section class="card" id="${id}"><div class="card-h"><h2>${title}</h2></div><div class="sk"></div></section>`;
  const tableLeague = dom();
  const cont = tableComps().find(l => l !== dom());
  const standingsFor = l => (l && E.hasTable(l) ? E.standings(l).catch(() => null) : Promise.resolve(null));
  const rowsOf = g => (g ? g.flatMap(x => x.rows) : []);

  // Beranda mengikuti situasi: live / menjelang laga / baru selesai / hari biasa
  const live0 = next && isLive(next);
  const soon = next && next.state === 'pre' && next.date - now < 72 * 3600000;
  const fresh = last && now - last.date < 30 * 3600000;
  const lastCard = last ? `<section class="card" id="last"><a class="card-h" href="#/laga/${last.league}/${last.id}"><h2>${fresh ? tx('Latest result') : tx('Last result')}</h2>${icon('i-right', 'chev')}</a>${resultBlock(last, null)}</section>` : '';
  const nextCard = upNext.length ? `<section class="card"><a class="card-h" href="#/jadwal"><h2>${tx('Next up')}</h2>${icon('i-right', 'chev')}</a>${upNext.slice(0, 2).map(m => matchRow(m)).join('')}</section>` : '';
  const others = follows().length ? `<section class="card" id="others"><a class="card-h" href="#/jadwal" data-view="all"><h2>${tx('Your other clubs')}</h2>${icon('i-right', 'chev')}</a><div class="sk"></div></section>` : '';
  const cards = live0
    ? [skel('livem', tx('Live')), skel('table', esc(E.compName(dom()))), nextCard, others, skel('news', tx('News'))]
    : [fresh ? lastCard : '', nextCard, others, fresh ? '' : lastCard, skel('table', esc(E.compName(dom()))), skel('news', tx('News'))];
  view(`
    ${next ? heroHTML(next) : `<div class="hero empty-hero"><p>${tx('No upcoming matches yet.')}</p></div>`}
    ${cards.join('')}
  `);
  E.news().then(list => {
    if (seq !== renderSeq) return;
    const el = $('news'); if (!el) return;
    if (!list.length) { el.remove(); return; }
    el.innerHTML = `<div class="card-h"><h2>${tx('News')}</h2></div>${list.slice(0, 4).map(newsRow).join('')}`;
  }).catch(() => { const el = $('news'); el && el.remove(); });
  tickCountdown();

  // preview laga berikutnya: posisi + form kedua tim
  // posisi & 5 laga terakhir di kartu laga berikutnya: selalu, berapa pun jaraknya ke kick-off
  if (next && next.state === 'pre' && document.querySelector('.hero')) {
    Promise.all([E.summary(next.league, next.id).catch(() => null), standingsFor(next.league)]).then(([s, g]) => {
      if (seq !== renderSeq) return;
      const hero = document.querySelector('.hero'); if (!hero) return;
      const rows = rowsOf(g);
      const teams = hero.querySelectorAll('.h-team');
      ['home', 'away'].forEach((side, i) => {
        const t = next[side], st = rows.find(r => r.id === t.id), f = s && s.form.find(x => x.side === side && x.games.length);
        // cadangan untuk klub sendiri bila ESPN tidak mengirim form: hitung dari hasil laga yang sudah dimuat
        const mine = !f && t.id === E.TEAM ? M.filter(m => m.state === 'post' && m.result).sort((a, b) => b.date - a.date).slice(0, 5).map(m => m.result) : [];
        const chips = f ? f.games.slice(0, 5).reverse().map(x => resChip(x.res)).join('') : mine.reverse().map(resChip).join('');
        if (teams[i] && (st || chips)) teams[i].insertAdjacentHTML('beforeend', `${st ? `<small class="h-pos">${ordinal(st.rank)}, ${pts(st.pts)}</small>` : ''}${chips ? `<span class="h-form">${chips}</span>` : ''}`);
      });
    });
  }

  // hasil terakhir: tambah pencetak gol
  if (last) {
    E.summary(last.league, last.id).then(s => {
      if (seq !== renderSeq) return;
      const el = $('last'); if (el) el.querySelector('.rb').outerHTML = resultBlock(last, s);
    }).catch(() => {});
  }

  // mini klasemen liga domestik + posisi di kompetisi Eropa/regional
  Promise.all([E.standings(tableLeague), standingsFor(cont)]).then(([g, ucl]) => {
    if (seq !== renderSeq) return;
    const el = $('table'); if (!el) return;
    const rows = (g[0] || { rows: [] }).rows;
    const i = rows.findIndex(r => r.id === E.TEAM);
    if (i < 0) { el.remove(); return; }
    const from = Math.max(0, Math.min(i - 2, rows.length - 5));
    const win = rows.slice(from, from + 5);
    const cl = rowsOf(ucl).find(r => r.id === E.TEAM);
    el.innerHTML = `<a class="card-h" href="#/klasemen"><h2>${esc(E.compName(dom()))}</h2>${icon('i-right', 'chev')}</a>
      <div class="mini">${win.map(r => `<a class="tr${r.id === E.TEAM ? ' me' : ''}" href="${teamHref(tableLeague, r)}"><span class="c-r num">${r.rank}</span><span class="c-t">${crest(r, 20)}<b>${esc(r.name)}</b></span><span class="c-n num">${esc(r.played)}</span><span class="c-n num">${esc(r.gd)}</span><span class="c-p num">${r.pts}</span></a>`).join('')}</div>
      ${cl ? `<a class="sub-line" href="#/klasemen/${cont}"><span class="grow">${esc(E.compName(cont))}</span><span>${tx('Position {0} of {1}', `<b>${cl.rank}</b>`, rowsOf(ucl).length)}, ${pts(cl.pts)}</span>${icon('i-right', 'chev')}</a>` : ''}`;
  }).catch(() => { const el = $('table'); el && el.remove(); });

  // klub lain: satu baris per klub (live > laga berikutnya)
  if (follows().length) loadFollowMatches().then(list => {
    const el = $('others'); if (!el || seq !== renderSeq) return;
    const t0 = Date.now();
    const rows = follows().map(c => {
      const ms = list.filter(m => m.fc.id === c.id);
      const m = ms.find(isLive) || ms.filter(x => x.state === 'pre' && x.date > t0 - 3 * 3600000).sort((a, b) => a.date - b.date)[0];
      if (!m) return `<div class="row">${crest(c, 30)}<span class="grow"><b>${esc(c.name)}</b><small>${tx('No upcoming matches.')}</small></span></div>`;
      const o = opp(m), live = isLive(m);
      return `<a class="row" href="#/laga/${m.league}/${m.id}">${crest(c, 30)}<span class="grow"><b>${esc(c.name)} <span class="vs">${m.us === 'home' ? 'vs' : '@'}</span> ${esc(o.name)}</b><small>${esc(m.comp)}</small></span>
        ${live ? `<span class="o-live"><span class="live sm"><b></b>LIVE</span><b class="num">${ours(m).score ?? 0}–${o.score ?? 0}</b></span>` : `<span class="o-when"><b class="num">${esc(fTime.format(m.date))}</b><small>${esc(fDay.format(m.date))}</small></span>`}</a>`;
    }).join('');
    el.innerHTML = `<a class="card-h" href="#/jadwal" data-view="all"><h2>${tx('Your other clubs')}</h2>${icon('i-right', 'chev')}</a>${rows}`;
  });

  // skor live: perbarui tiap 30 detik
  if (next && (isLive(next) || nearKickoff(next))) {
    const poll = async () => {
      try {
        live[next.id] = await E.summary(next.league, next.id, true);
        if (seq !== renderSeq) return;
        const h = document.querySelector('.hero'); if (h) h.outerHTML = heroHTML(next);
        const lm = $('livem'); if (lm) lm.outerHTML = liveCard(live[next.id]);
        patchMatch(live[next.id].match);
        // laga selesai: Beranda langsung pindah ke susunan pasca-laga (hasil terbaru di atas)
        if (live[next.id].match.state === 'post') { clearInterval(liveTimer); loadMatches(true).then(() => { if (route().r === 'home') render(); }); }
      } catch { /* coba lagi nanti */ }
    };
    poll(); liveTimer = setInterval(poll, 30000);
  }
}

const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 60 ? tx('{0}m ago', Math.max(m, 1)) : m < 1440 ? tx('{0}h ago', Math.round(m / 60)) : day(t); };
const newsRow = a => `<a class="nw" href="${esc(a.url)}" target="_blank" rel="noopener">
  <span class="grow"><b>${esc(a.title)}</b><small>${a.date ? ago(a.date) + ' · ' : ''}ESPN</small></span>
  ${a.img ? `<img src="${esc(a.img)}" alt="" loading="lazy" decoding="async">` : ''}</a>`;

function tickCountdown() {
  document.querySelectorAll('.cd[data-kick]').forEach(el => {
    const k = Number(el.dataset.kick);
    if (/TBC/.test(el.textContent)) return;
    el.textContent = k > Date.now() ? tx('Kick-off in {0}', untilText(k - Date.now())) : tx('Kick-off soon');
  });
}
setInterval(tickCountdown, 30000);

// ---------- baris laga ----------
function matchRow(m, compact, grouped) {
  const o = opp(m);
  const right = m.state === 'post'
    ? `<span class="sc num">${ours(m).score ?? ''}–${o.score ?? ''}</span>${resChip(m.result)}`
    : m.state === 'in' ? `<span class="live sm"><b></b>LIVE</span>`
    : `<span class="tm num">${m.tbd ? 'TBD' : time(m.date)}</span>`;
  return `<a class="mrow${compact ? ' compact' : ''}" href="#/laga/${m.league}/${m.id}">
    ${dateTile(m.date, grouped)}
    ${crest(o, 30)}
    <span class="grow"><b>${esc(o.name)}</b><small>${esc(m.comp)} · ${m.us === 'home' ? tx('Home') : tx('Away')}</small></span>
    <span class="rt">${right}</span>
  </a>`;
}

// ---------- Jadwal ----------
function seg(items, cur, attr) {
  return `<div class="seg${items.length > 4 ? ' scroll' : ''}" role="tablist">${items.map(([k, label]) => `<button role="tab" aria-selected="${k === cur}" class="${k === cur ? 'on' : ''}" ${attr}="${k}">${label}</button>`).join('')}</div>`;
}

let FOLLOW_M = null;   // { t, list } laga klub tambahan
async function loadFollowMatches() {
  const fl = follows();
  if (!fl.length) return [];
  if (FOLLOW_M && Date.now() - FOLLOW_M.t < 10 * 60000) return FOLLOW_M.list;
  const lists = await Promise.all(fl.map(c => E.matchesOf({ id: c.id, league: c.league }).then(r => r.list.map(m => ({ ...m, fc: c }))).catch(() => [])));
  FOLLOW_M = { t: Date.now(), list: lists.flat() };
  return FOLLOW_M.list;
}
function renderSchedule(tab) {
  top(`<h1>${tx('Fixtures')}</h1>`);
  if (!M) { view(errBox(loadErr)); return; }
  const now = Date.now(), v = getView(), fl = follows();
  if (fl.length && !FOLLOW_M && v !== E.TEAM) {
    view(clubBar(true) + seg([['akan', tx('Upcoming')], ['hasil', tx('Results')]], tab, 'data-tab') + loading());
    loadFollowMatches().then(() => { if (route().r === 'jadwal') renderSchedule(tab); });
    return;
  }
  const head = clubBar(true) + seg([['akan', tx('Upcoming')], ['hasil', tx('Results')]], tab, 'data-tab');
  const pick = list => (tab === 'hasil'
    ? list.filter(m => m.state === 'post').sort((a, b) => b.date - a.date)
    : list.filter(m => m.state !== 'post' && m.date > now - 3 * 3600000).sort((a, b) => a.date - b.date));

  if (v === 'all') {
    // semua klub: per hari, lalu per kompetisi; laga yang sama tidak dobel
    const seen = new Set(), mine = new Set([E.TEAM, ...fl.map(c => c.id)]);
    const list = pick(M.concat(FOLLOW_M ? FOLLOW_M.list : [])).filter(m => !seen.has(m.id) && seen.add(m.id))
      .filter(m => tab !== 'hasil' || now - m.date < 30 * 864e5).slice(0, 60);
    const days = [];
    list.forEach(m => { const k = fDayLong.format(m.date); let d = days[days.length - 1]; if (!d || d.k !== k) { d = { k, items: [] }; days.push(d); } d.items.push(m); });
    view(head + (days.length ? days.map(d => {
      const comps = [...new Set(d.items.map(m => m.comp))];
      return `<h3 class="month">${esc(d.k)}</h3><section class="card list fxl">${comps.map(c => `<div class="fx-comp">${esc(c)}</div>${d.items.filter(m => m.comp === c).map(m => fixRow(m, mine)).join('')}`).join('')}</section>`;
    }).join('') : `<div class="empty"><p>${tab === 'hasil' ? tx('No results this season yet.') : tx('No upcoming matches.')}</p></div>`));
    return;
  }

  const main = v === E.TEAM;
  const list = pick(main ? M : FOLLOW_M.list.filter(m => m.fc.id === v));
  const groups = [];
  list.forEach(m => {
    const k = fMonth.format(m.date);
    let g = groups[groups.length - 1];
    if (!g || g.k !== k) { g = { k, items: [] }; groups.push(g); }
    g.items.push(m);
  });
  const ics = icsUrl();
  const cal = !main ? '' : ics ? `<div class="cal">
    <a class="btn ghost" href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(ics.replace(/^https:/, 'webcal:'))}" target="_blank" rel="noopener">${icon('i-plus-cal')}${tx('Add to Google Calendar')}</a>
    <button class="icon-btn" data-act="copy-ics" aria-label="${tx('Copy calendar link')}">${icon('i-copy')}</button>
  </div>` : `<div class="cal"><button class="btn ghost" data-act="dl-ics">${icon('i-plus-cal')}${tx('Save fixtures to calendar (.ics)')}</button></div>`;
  const season = list.reduce((a, m) => {
    const us = ours(m).score, them = opp(m).score;
    if (tab !== 'hasil' || us == null || them == null) return a;
    a.p++; a[m.result]++; a.gf += us; a.ga += them; if (them === 0) a.cs++;
    return a;
  }, { p: 0, W: 0, D: 0, L: 0, gf: 0, ga: 0, cs: 0 });
  const seasonCard = season.p ? `<section class="card"><div class="card-h"><h2>${tx('Season so far')} <small>${tx('All comps')}</small></h2></div>
      <div class="kpis"><div><b class="num">${season.p}</b><small>${tx('Played')}</small></div><div><b class="num">${season.W}-${season.D}-${season.L}</b><small>${tx('W-D-L')}</small></div>
      <div><b class="num">${season.gf}:${season.ga}</b><small>${tx('Goals')}</small></div><div><b class="num">${season.cs}</b><small>${tx('Clean sheets')}</small></div></div></section>` : '';
  view(`${head}
    ${seasonCard}
    ${groups.length ? groups.map(g => `<h3 class="month stick">${esc(g.k)}</h3><section class="card list">${g.items.map(m => matchRow(m, false, true)).join('')}</section>`).join('')
      : `<div class="empty"><p>${tab === 'hasil' ? tx('No results this season yet.') : tx('No upcoming matches.')}</p></div>`}
    ${tab === 'akan' ? cal : ''}`);
}

// ---------- Klasemen ----------
// ---------- Standings: pemilih kompetisi + sub-tab (Table / Knockout / Top scorers) ----------
const KO_CACHE = {};
const koName = l => (l === 'usa.1' || E.PLAYOFF_LEAGUES.includes(l) && l === dom() ? tx('Playoffs') : E.hasTable(l) && l !== dom() ? tx('Knockout') : tx('Rounds'));
// status klub di satu kompetisi, untuk daftar pemilih
function compStatus(l) {
  const ms = viewMatches().filter(m => m.league === l);
  const next = ms.filter(m => m.state !== 'post').sort((a, b) => a.date - b.date)[0];
  const last = ms.filter(m => m.state === 'post').sort((a, b) => b.date - a.date)[0];
  if (next) return tx('Next: {0}', `${next.us === 'home' ? 'vs' : '@'} ${esc((next.us === 'home' ? next.away : next.home).name)} · ${esc(day(next.date))}`);
  if (last) return tx('Last: {0}', `${esc(last.home.name)} ${last.home.score ?? ''}–${last.away.score ?? ''} ${esc(last.away.name)}`);
  return '';
}
// lembar pilihan dari bawah (pengganti dropdown bawaan sistem)
function openSheet(title, items, onPick) {
  const el = document.createElement('div');
  el.className = 'sheet-bg';
  el.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="sheet-grip"></div><h3>${esc(title)}</h3>
    ${items.map(([k, label, on]) => `<button class="row pick${on ? ' on' : ''}" data-pick="${esc(k)}" aria-pressed="${!!on}"><span class="grow"><b>${esc(label)}</b></span>${on ? icon('i-check', 'ok') : ''}</button>`).join('')}</div>`;
  const prev = document.activeElement;
  const close = () => { el.classList.remove('in'); document.removeEventListener('keydown', key); setTimeout(() => el.remove(), 180); prev && prev.focus && prev.focus(); };
  const key = ev => { if (ev.key === 'Escape') close(); };
  el.addEventListener('click', ev => {
    const b = ev.target.closest('[data-pick]');
    if (b) { onPick(b.dataset.pick); close(); } else if (ev.target === el) close();
  });
  document.addEventListener('keydown', key);
  document.body.appendChild(el);
  requestAnimationFrame(() => { el.classList.add('in'); const f = el.querySelector('.on') || el.querySelector('[data-pick]'); f && f.focus(); });
}
// ---------- masukan pengguna ----------
function openFeedback() {
  const el = document.createElement('div');
  el.className = 'sheet-bg';
  const kinds = [['idea', tx('Idea')], ['bug', tx('Problem')], ['other', tx('Other')]];
  el.innerHTML = `<form class="sheet fb" role="dialog" aria-modal="true" aria-labelledby="fb-h"><div class="sheet-grip"></div>
    <h3 id="fb-h">${tx('Send feedback')}</h3>
    <div class="seg mini fb-kind" role="radiogroup" aria-label="${tx('Type')}">${kinds.map(([k, l], i) => `<button type="button" role="radio" aria-checked="${i === 0}" class="${i === 0 ? 'on' : ''}" data-kind="${k}">${l}</button>`).join('')}</div>
    <label class="fb-l" for="fb-t">${tx('Your message')}</label>
    <textarea id="fb-t" rows="5" maxlength="2000" placeholder="${tx('What should we add, fix, or change?')}"></textarea>
    <label class="fb-l" for="fb-c">${tx('Contact (optional)')}</label>
    <input id="fb-c" type="text" maxlength="120" autocomplete="off" placeholder="${tx('Email or @handle, for a reply')}">
    <p class="fb-note">${tx('The app version and your club are sent along to help.')}</p>
    <p class="fb-err" role="alert" hidden></p>
    <button class="btn big" type="submit">${tx('Send')}</button></form>`;
  let kind = 'idea';
  const prev = document.activeElement;
  const close = () => { el.classList.remove('in'); document.removeEventListener('keydown', key); setTimeout(() => el.remove(), 180); prev && prev.focus && prev.focus(); };
  const key = ev => { if (ev.key === 'Escape') close(); };
  el.addEventListener('click', ev => {
    const k = ev.target.closest('[data-kind]');
    if (k) { kind = k.dataset.kind; el.querySelectorAll('[data-kind]').forEach(b => { const on = b === k; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); }); return; }
    if (ev.target === el) close();
  });
  el.querySelector('form').addEventListener('submit', async ev => {
    ev.preventDefault();
    const text = el.querySelector('#fb-t').value.trim(), err = el.querySelector('.fb-err'), btn = el.querySelector('[type=submit]');
    if (text.length < 3) { err.hidden = false; err.textContent = tx('Write a few words first.'); el.querySelector('#fb-t').focus(); return; }
    btn.disabled = true; btn.textContent = tx('Sending…'); err.hidden = true;
    try {
      const r = await fetch(PUSH_API + '/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, text, contact: el.querySelector('#fb-c').value, v: VERSION, club: club ? (club.full || club.name) : '', lang: LANG }) });
      if (r.status === 429) throw new Error(tx('Too many messages from this network. Try again in an hour.'));
      if (!r.ok) throw new Error(tx('Feedback could not be sent. Try again.'));
      close(); snack(tx('Thanks, your feedback was sent'));
    } catch (e) {
      btn.disabled = false; btn.textContent = tx('Send'); err.hidden = false;
      err.textContent = navigator.onLine === false ? tx("You're offline. Connect to the internet and try again.") : (/fetch|network/i.test(e.message) ? tx('Feedback could not be sent. Try again.') : e.message);
    }
  });
  document.addEventListener('keydown', key);
  document.body.appendChild(el);
  requestAnimationFrame(() => { el.classList.add('in'); el.querySelector('#fb-t').focus(); });
}
function pickQuiet(st, hours, save) {
  openSheet(tx('Quiet hours start'), hours.map(h => [String(h), hh(h), Number(st.prefs.qFrom) === h]), a => {
    setTimeout(() => openSheet(tx('Quiet hours end'), hours.map(h => [String(h), hh(h), Number(st.prefs.qTo) === h]), b => save({ ...st.prefs, quiet: true, qFrom: Number(a), qTo: Number(b) })), 220);
  });
}
// lembar jenis notifikasi: sakelar banyak pilihan, disimpan saat ditutup
function openKinds() {
  const st = notifState(); if (!st) return;
  const prefs = { ...st.prefs };
  const el = document.createElement('div');
  el.className = 'sheet-bg';
  const draw = () => `<div class="sheet" role="dialog" aria-modal="true" aria-label="${tx('What to notify')}"><div class="sheet-grip"></div><h3>${tx('What to notify')}</h3>
    ${NOTIF_TYPES.map(([k, label, sub]) => `<button class="row pick" data-k="${k}" role="switch" aria-checked="${!!prefs[k]}"><span class="grow"><b>${label}</b>${sub ? `<small>${sub}</small>` : ''}</span><span class="sw${prefs[k] ? ' on' : ''}"></span></button>`).join('')}
    <button class="btn big" data-done>${tx('Finish')}</button></div>`;
  el.innerHTML = draw();
  const close = () => {
    el.classList.remove('in'); document.removeEventListener('keydown', key); setTimeout(() => el.remove(), 180);
    if (JSON.stringify(prefs) !== JSON.stringify(st.prefs)) {
      E.safeSet(NOTIF_KEY, JSON.stringify({ ...st, prefs }));
      renderSettings(); notifOn(prefs).catch(() => snack(tx('Could not save, try again')));
    }
  };
  const key = ev => { if (ev.key === 'Escape') close(); };
  el.addEventListener('click', ev => {
    const b = ev.target.closest('[data-k]');
    if (b) { prefs[b.dataset.k] = !prefs[b.dataset.k]; b.setAttribute('aria-checked', prefs[b.dataset.k]); b.querySelector('.sw').classList.toggle('on', prefs[b.dataset.k]); return; }
    if (ev.target.closest('[data-done]') || ev.target === el) close();
  });
  document.addEventListener('keydown', key);
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('in'));
}
function openCompSheet(cur) {
  const list = standComps();
  const el = document.createElement('div');
  el.className = 'sheet-bg';
  el.innerHTML = `<div class="sheet" role="dialog" aria-label="${tx('Choose competition')}"><div class="sheet-grip"></div><h3>${tx('Competitions')}</h3>
    ${list.map(l => `<a class="row pick${l === cur ? ' on' : ''}" href="#/klasemen/${l}" data-close><span class="grow"><b>${esc(E.compName(l))}</b><small>${compStatus(l)}</small></span>${l === cur ? icon('i-check', 'ok') : ''}</a>`).join('')}
    <a class="row pick" href="#/jelajah" data-close><span class="grow"><b>${tx('Other competitions')}</b><small>${tx('Browse every league and cup')}</small></span>${icon('i-right', 'chev')}</a></div>`;
  el.addEventListener('click', ev => { if (ev.target === el || ev.target.closest('[data-close]')) { el.classList.remove('in'); setTimeout(() => el.remove(), 180); } });
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('in'));
}

async function renderTable(league, sub, seq, opts, ymd = '') {
  if (!M) await loadMatches();
  if (HL() !== E.TEAM && !FOLLOW_M) { await loadFollowMatches(); if (seq !== renderSeq) return; }
  const comps = standComps();
  if (!comps.includes(league)) league = vdom();
  const canTable = E.hasTable(league), canKo = E.hasKnockout(league);
  const picker = clubBar(false) + `<button class="comp-pick" data-act="comp-sheet">${esc(E.compName(league))}${comps.length > 1 ? icon('i-down') : ''}</button>`;
  top(`<h1>${tx('Standings')}</h1>`);
  const subs = [canTable && ['table', tx('Table')], canKo && ['ko', koName(league)], ['scorers', tx('Scorers')]].filter(Boolean);   // jadwal ada di tab Jadwal
  view(picker + loading());

  // knockout diambil dulu (kalau ada) untuk menentukan sub-tab bawaan
  let ko = null;
  if (canKo) {
    const key = league;
    try { ko = KO_CACHE[key] && !opts.fresh && Date.now() - KO_CACHE[key].t < 3 * 60000 ? KO_CACHE[key].data : await E.knockout(league, opts.fresh); KO_CACHE[key] = { t: Date.now(), data: ko }; }
    catch { ko = { rounds: [] }; }
    if (seq !== renderSeq) return;
  }
  const koActive = ko && ko.rounds.some(r => r.ties.some(t => t.games.some(g => g.date < Date.now() + 14 * 864e5)));
  if (!subs.some(x => x[0] === sub)) sub = !canTable || koActive ? (canKo ? 'ko' : 'scorers') : 'table';
  const head = picker + (subs.length > 1 ? seg(subs, sub, 'data-ssub') : '');
  view(head + loading());

  let body = '';
  try {
    if (sub === 'table') body = tableHTML(await E.standings(league, opts.fresh), league);
    else if (sub === 'ko') body = koHTML(league, ko);
    else if (sub === 'matches') body = await matchesHTML(league, ymd, `#/klasemen/${league}/matches`, opts);
    else body = scorersHTML(league, await E.leaders(league, opts.fresh).catch(() => null));
  } catch (e) { if (seq === renderSeq) view(head + errBox(e.message)); return; }
  if (seq !== renderSeq) return;
  view(head + body);
  // bagan: geser ke babak terbaru yang memuat klub sendiri (atau babak terakhir)
  const br = document.querySelector('.bracket');
  if (br) {
    const me = [...br.querySelectorAll('.bt.me')].pop() || [...br.querySelectorAll('.bt')].pop();
    if (me) br.scrollLeft = Math.max(0, me.offsetLeft - (br.clientWidth - me.offsetWidth) / 2);
  }
}

let LAST_TABLE = null;
function tableHTML(groups, league = dom()) {
  if (!groups.length || !groups.some(g => g.rows.length)) return `<div class="empty"><p>${tx('No table for this competition.')}</p></div>`;
  LAST_TABLE = { groups, league };
  const zones = [];
  const table = g => `<section class="card tbl">
    ${groups.length > 1 ? `<h3 class="tbl-name">${esc(g.name)}</h3>` : ''}
    <div class="tr th"><span class="c-r">#</span><span class="c-t">${tx('Team')}</span><span class="c-n">P</span><span class="c-n hide-s">${tx('W-D-L')}</span><span class="c-n">${tx('GD')}</span><span class="c-p">${tx('Pts')}</span></div>
    ${g.rows.map(r => {
      if (r.zone && !zones.find(z => lkey(z.label) === lkey(r.zone.label))) zones.push(r.zone);
      return `<a class="tr${r.id === HL() ? ' me' : ''}" href="${r.id === E.TEAM ? '#/' : `#/tim/${league}/${r.id}`}" ${r.zone ? `style="--zone:${esc(r.zone.color)}"` : ''}>
        <span class="c-r num${r.zone ? ' z' : ''}">${r.rank}</span>
        <span class="c-t">${crest(r, 20)}<b>${esc(r.name)}</b></span>
        <span class="c-n num">${esc(r.played)}</span>
        <span class="c-n num hide-s">${esc(r.w)}-${esc(r.d)}-${esc(r.l)}</span>
        <span class="c-n num">${esc(r.gd)}</span>
        <span class="c-p num">${r.pts}</span></a>`;
    }).join('')}
  </section>`;
  // grup klub sendiri dulu (mis. konferensi MLS)
  const sorted = groups.slice().sort((a, b) => (b.rows.some(r => r.id === HL()) ? 1 : 0) - (a.rows.some(r => r.id === HL()) ? 1 : 0));
  const tables = sorted.map(table).join('');
  return tables + (zones.length ? `<div class="legend">${zones.map(z => `<span><i style="background:${esc(z.color)}"></i>${esc(z.label)}</span>`).join('')}</div>` : '')
    + `<button class="btn ghost share-b" data-act="share-table">${icon('i-share')}${tx('Share table')}</button>`;
}

function scorersHTML(league, lead) {
  if (!lead || !lead.goals.length) return `<div class="empty"><p>${tx('No scorers yet.')}</p></div>`;
  return `<section class="card">
    <div class="rows">${lead.goals.slice(0, 15).map((p, i) => `<a class="row${p.teamId === HL() ? ' me' : ''}" href="${p.teamId ? teamHref(league, { id: p.teamId }) : '#'}">
      <span class="rk num">${i + 1}</span><span class="grow"><b>${esc(p.name)}</b><small>${esc(p.team)}, ${tx('{0} apps', esc(p.apps))}, ${tx('{0} assists', esc(p.assists || 0))}</small></span><b class="num big">${p.value}</b></a>`).join('')}</div>
  </section>`;
}

// ---------- bagan knockout ----------
// ESPN tidak memberi hubungan antar babak, jadi disimpulkan: pasangan di babak berikutnya yang memuat
// pemenang (atau salah satu tim) sebuah pasangan = induknya. Tata letak pohon: daun berurutan,
// induk di tengah anak-anaknya. Babak dengan > 16 pasangan (babak awal piala) ditampilkan sebagai daftar.
const BW = 156, BH = 66, GX = 34, GY = 12, HEAD = 30;
function koHTML(league, ko) {
  if (!ko || !ko.rounds.length) return koListHTML(league, ko);
  const mine = t => t.a.id === HL() || t.b.id === HL();
  // kolom = tahap (East/West MLS digabung per tahap), urut waktu
  const stageOf = r => lkey(r.label.replace(/^(East|West) · /, ''));
  const stages = [];
  const stageName = {};
  ko.rounds.slice().sort((a, b) => a.start - b.start).forEach(r => { if (!stages.includes(stageOf(r))) { stages.push(stageOf(r)); stageName[stageOf(r)] = r.label.replace(/^(East|West) · /, ''); } });
  const cols = stages.map(st => ko.rounds.filter(r => stageOf(r) === st).flatMap(r => r.ties));
  let first = cols.findIndex(c => c.length <= 16);
  if (first < 0) first = cols.length - 1;
  const early = ko.rounds.filter(r => stages.indexOf(stageOf(r)) < first);
  const bcols = cols.slice(first);
  if (bcols.length < 2 && !early.length) return koListHTML(league, ko);   // satu babak saja: daftar lebih jelas

  // induk: tiap pasangan di kolom c dicari anaknya di kolom c-1
  const ids = t => [t.a.id, t.b.id].filter(Boolean);
  const kids = new Map(), hasParent = new Set();
  for (let c = 1; c < bcols.length; c++) {
    bcols[c].forEach(p => {
      const want = ids(p);
      const ch = bcols[c - 1].filter(t => !hasParent.has(t) && (t.winner ? want.includes(t.winner) : ids(t).some(i => want.includes(i))));
      ch.slice(0, 2).forEach(t => hasParent.add(t));
      kids.set(p, ch.slice(0, 2));
    });
  }
  // akar: dari kolom terakhir ke awal, pasangan yang tidak punya induk; pohon klub sendiri dulu
  const roots = [];
  for (let c = bcols.length - 1; c >= 0; c--) bcols[c].forEach(t => { if (!hasParent.has(t)) roots.push([t, c]); });
  const inTree = t => mine(t) || (kids.get(t) || []).some(inTree);
  roots.sort((x, y) => inTree(y[0]) - inTree(x[0]));
  const pos = new Map();
  let slot = 0;
  const place = (t, c) => {
    const ch = (kids.get(t) || []).slice().sort((a, b) => a.games[0].date - b.games[0].date);
    let y;
    if (!ch.length) y = slot++;
    else { const ys = ch.map(k => place(k, c - 1)); y = ys.reduce((a, b) => a + b, 0) / ys.length; }
    pos.set(t, { c, y });
    return y;
  };
  roots.forEach(([t, c], i) => { if (i) slot += 0.35; place(t, c); });

  const unit = BH + GY;
  const W = bcols.length * BW + (bcols.length - 1) * GX, H = HEAD + Math.max(1, slot) * unit;
  const X = c => c * (BW + GX), Y = y => HEAD + y * unit;
  let lines = '';
  kids.forEach((ch, p) => ch.forEach(k => {
    const a = pos.get(k), b = pos.get(p); if (!a || !b) return;
    const x1 = X(a.c) + BW, y1 = Y(a.y) + BH / 2, x2 = X(b.c), y2 = Y(b.y) + BH / 2, xm = x1 + GX / 2;
    const hot = k.winner && k.winner === HL();
    lines += `<path d="M${x1} ${y1}H${xm}V${y2}H${x2}"${hot ? ' class="hot"' : ''}/>`;
  }));
  const val = (t, i) => (t.wins ? t.wins[i] : t.agg ? t.agg[i] : t.games.length === 1 && t.games[0].state !== 'pre' ? (i ? t.games[0].away : t.games[0].home).score : null);
  const box = t => {
    const p = pos.get(t); if (!p) return '';
    const g0 = t.games[0], last = t.games[t.games.length - 1];
    const target = t.games.find(g => g.state === 'in') || t.games.filter(g => g.state === 'post').pop() || g0;
    const pensWon = t.pens && t.done && !t.bestOf && (t.agg ? t.agg[0] === t.agg[1] : last.home.score === last.away.score);
    const foot = t.live ? '<span class="live-dot"></span>Live'
      : t.done ? (t.bestOf ? tx('Best of 3') : pensWon ? tx('Pens {0}–{1}', t.pens[0], t.pens[1]) : t.games.length > 1 ? tx('Agg.') : '')
      : last.state === 'pre' ? esc(day(last.date)) : t.games.length > 1 ? tx(t.bestOf ? 'Game {0} of {1}' : 'Leg {0} of {1}', t.games.filter(g => g.state === 'post').length, t.games.length) : '';
    const row = (side, i) => {
      const won = t.winner && t.winner === t[side].id, lost = t.winner && !won, v = val(t, i);
      return `<span class="br${won ? ' w' : ''}${lost ? ' l' : ''}">${crest(t[side], 18)}<b>${esc(t[side].name)}</b><i class="num">${v ?? ''}</i></span>`;
    };
    return `<a class="bt${mine(t) ? ' me' : ''}${t.live ? ' live' : ''}" href="#/laga/${league}/${target.id}" style="left:${X(p.c)}px;top:${Y(p.y)}px">${row('a', 0)}${row('b', 1)}${foot ? `<small>${foot}</small>` : ''}</a>`;
  };
  const heads = stages.slice(first).map((st, c) => `<span class="bh" style="left:${X(c)}px" title="${esc(stageName[st])}">${esc(stageName[st].replace(/Conference/g, tx('Conf.')))}</span>`).join('');
  const tree = `<div class="bracket"><div class="bk" style="width:${W}px;height:${H}px">${heads}<svg width="${W}" height="${H}" aria-hidden="true">${lines}</svg>${bcols.flat().map(box).join('')}</div></div>`;
  return tree + (early.length ? `<h3 class="month">${tx('Earlier rounds')}</h3>${koListHTML(league, { rounds: early })}` : '');
}

function koListHTML(league, ko) {
  if (!ko || !ko.rounds.length) {
    return `<div class="empty"><p>${ko && ko.startsAt ? tx('{0} starts {1}.', esc(ko.startsLabel || tx('Knockout')), esc(day(ko.startsAt))) : tx('No knockout matches yet.')}</p></div>`;
  }
  const mine = t => t.a.id === HL() || t.b.id === HL();
  const sc = v => (v == null ? '' : v);
  const teamRow = (t, side, i) => {
    const won = t.winner && t.winner === t[side].id, lost = t.winner && !won;
    const agg = t.wins ? t.wins[i] : t.agg ? t.agg[i] : null;
    const legs = t.games.map(g => {
      const x = g.home.id === t[side].id && t[side].id ? g.home : g.away.id === t[side].id && t[side].id ? g.away : (i === 0 ? g.home : g.away);
      return `<span class="lg num${g.state === 'in' ? ' live' : ''}">${g.state === 'pre' ? '–' : sc(x.score)}${x.pens != null && g.state === 'post' && g.home.score === g.away.score ? `<sup>${x.pens}</sup>` : ''}</span>`;
    }).join('');
    return `<div class="kt${won ? ' w' : ''}${lost ? ' l' : ''}">${crest(t[side], 22)}<b>${esc(t[side].name)}</b>${legs}${agg != null && t.games.length > 1 ? `<span class="ag num">${agg}</span>` : ''}</div>`;
  };
  const tieHTML = t => {
    const g0 = t.games[0], last = t.games[t.games.length - 1];
    const target = t.games.find(g => g.state === 'in') || t.games.filter(g => g.state === 'post').pop() || g0;
    const note = t.live ? '<span class="live-dot"></span>Live'
      : t.done ? (t.bestOf ? tx('Won {0}–{1}', Math.max(...t.wins), Math.min(...t.wins))
        : t.pens && (t.agg ? t.agg[0] === t.agg[1] : last.home.score === last.away.score) ? tx('Won {0}–{1} on pens', Math.max(...t.pens), Math.min(...t.pens))
        : t.games.length > 1 ? tx('Aggregate') : 'FT')
      : last.state === 'pre' ? (last.tbd ? esc(day(last.date)) : `${esc(day(last.date))} · ${time(last.date)}`) : '';
    const heads = t.games.length > 1 ? `<div class="kh">${t.games.map((g, k) => `<span>${t.bestOf ? 'G' + (k + 1) : 'L' + (k + 1)}</span>`).join('')}<span class="ag">${t.bestOf ? (LANG === 'id' ? 'M' : 'W') : tx('Agg')}</span></div>` : '';
    return `<a class="tie${mine(t) ? ' me' : ''}" href="#/laga/${league}/${target.id}">${heads}${teamRow(t, 'a', 0)}${teamRow(t, 'b', 1)}${note ? `<small class="kn">${note}</small>` : ''}</a>`;
  };
  // babak terbaru di atas; babak yang berisi klub sendiri didahulukan di antara babak yang setingkat
  const stage = r => lkey(r.label.replace(/^(East|West) · /, ''));
  const hasMe = r => r.ties.some(mine);
  const order = [];
  ko.rounds.forEach(r => { if (!order.includes(stage(r))) order.push(stage(r)); });
  const rounds = ko.rounds.slice().sort((x, y) => order.indexOf(stage(y)) - order.indexOf(stage(x)) || hasMe(y) - hasMe(x));
  return `<div class="ko">${rounds.map(r => `<h3 class="month">${esc(r.label)}</h3><section class="card ties">${r.ties.slice().sort((a, b) => mine(b) - mine(a)).map(tieHTML).join('')}</section>`).join('')}</div>`;
}

// ---------- Skuad: dikelompokkan per posisi, filter posisi + kompetisi + urutan ----------
const POS_ORDER = ['G', 'D', 'M', 'F'];
const POS_F = [['all', tx('All')], ['G', tx('GK')], ['D', tx('Defence')], ['M', tx('Midfield')], ['F', tx('Attack')]];
const POS_GROUP = { G: tx('Goalkeepers'), D: tx('Defenders'), M: tx('Midfielders'), F: tx('Forwards') };
const POS_ONE = { G: tx('Goalkeeper'), D: tx('Defender'), M: tx('Midfielder'), F: tx('Forward') };
const SQ_SORT = [['num', tx('Shirt number')], ['goals', tx('Most goals')], ['assists', tx('Most assists')], ['apps', tx('Most appearances')], ['age', tx('Youngest')], ['name', tx('Name')]];
const SQ_COLS = [['apps', tx('Apps')], ['goals', tx('Goals')], ['assists', 'Ast']];
const posOf = p => (POS_ORDER.includes(p.pos) ? p.pos : 'F');
let SQ = null;
const sqState = (() => {
  const d = { comp: 'all', pos: 'all', sort: 'num' };
  try { return Object.assign(d, JSON.parse(localStorage.getItem('md_sq2')) || {}); } catch { return d; }
})();
const saveSq = () => { try { localStorage.setItem('md_sq2', JSON.stringify(sqState)); } catch { /* abaikan */ } };

async function renderSquad(seq, opts) {
  top(`<h1>${tx('Squad')}</h1>`);
  view(loading());
  if (!M) await loadMatches();
  const comps = playedComps();
  try { SQ = { comps, list: await E.squad(opts.fresh, comps.length ? comps : [dom()]) }; }
  catch (e) { if (seq === renderSeq) view(errBox(e.message)); return; }
  if (seq !== renderSeq) return;
  if (sqState.comp !== 'all' && !comps.includes(sqState.comp)) sqState.comp = 'all';
  if (!SQ_SORT.some(([k]) => k === sqState.sort)) sqState.sort = 'num';
  view(`<div class="sqf" id="sqf"></div><div id="sqt"></div>`);
  drawSquad();
}

function drawSquad() {
  if (!SQ) return;
  const { comps, list } = SQ;
  const st = sqState;
  const sel = (name, label, opts2, cur) => `<button class="selbox" data-act="sq-sheet" data-k="${name}" aria-haspopup="dialog"><small>${label}</small><span><b>${esc((opts2.find(([k]) => k === cur) || opts2[0])[1])}</b>${icon('i-down')}</span></button>`;
  SQ.opts = { comp: [['all', tx('All competitions')]].concat(comps.map(l => [l, E.compName(l) || SHORT(l)])), sort: SQ_SORT };
  $('sqf').innerHTML = `<div class="seg pos5 scroll" role="tablist">${POS_F.map(([k, l]) => `<button role="tab" aria-selected="${st.pos === k}" class="${st.pos === k ? 'on' : ''}" data-sqpos="${k}">${l}</button>`).join('')}</div>
    <div class="sel2">${comps.length > 1 ? sel('comp', tx('Competition'), SQ.opts.comp, st.comp) : ''}
    ${sel('sort', tx('Sort by'), SQ_SORT, st.sort)}</div>`;

  const val = p => {
    const s = st.comp === 'all' ? p : (p.by[st.comp] || { apps: 0, goals: 0, assists: 0 });
    return { apps: s.apps, goals: s.goals, assists: s.assists, age: Number(p.age) || 0 };
  };
  const rows = list.filter(p => st.pos === 'all' || posOf(p) === st.pos).map(p => ({ p, v: val(p) }));
  const k = st.sort;
  const byNum = (a, b) => (Number(a.p.num) || 999) - (Number(b.p.num) || 999) || a.p.name.localeCompare(b.p.name);
  rows.sort((a, b) => {
    if (k === 'num') return byNum(a, b);
    if (k === 'name') return a.p.name.localeCompare(b.p.name);
    if (k === 'age') return (a.v.age || 99) - (b.v.age || 99) || byNum(a, b);
    return (b.v[k] - a.v[k]) || (b.v.apps - a.v.apps) || byNum(a, b);
  });
  const hl = ['apps', 'goals', 'assists'].includes(k) ? k : '';
  const head = `<div class="sp th"><span class="sp-no"></span><span class="grow"></span>${SQ_COLS.map(([c, l]) => `<span class="c${c === hl ? ' hl' : ''}">${l}</span>`).join('')}</div>`;
  const row = ({ p, v }) => {
    const meta = [st.pos === 'all' && k !== 'num' ? POS_ONE[posOf(p)] : '', tx(p.nat), v.age ? tx('{0} yrs', v.age) : ''].filter(Boolean).map(esc);
    if (p.injured) meta.unshift(`<em>${tx('Injured')}</em>`);
    return `<a class="sp" href="#/pemain/${esc(p.id)}"><span class="sp-no num">${esc(p.num || '–')}</span>
      <span class="grow"><b class="ell">${esc(p.name)}</b><small class="ell">${meta.join(', ')}</small></span>
      ${SQ_COLS.map(([c]) => `<span class="c num${c === hl ? ' hl' : ''}${v[c] ? '' : ' dim'}">${v[c]}</span>`).join('')}</a>`;
  };
  let html;
  if (!rows.length) html = `<div class="empty"><p>${tx('No players in this position.')}</p></div>`;
  else if (k === 'num') {
    html = POS_ORDER.map(g => { const r = rows.filter(x => posOf(x.p) === g); return r.length
      ? `<h2 class="grp">${POS_GROUP[g]} <small>${r.length}</small></h2><section class="card sqc">${head}${r.map(row).join('')}</section>` : ''; }).join('');
  } else html = `<h2 class="grp">${tx('{0} players', rows.length)}</h2><section class="card sqc">${head}${rows.map(row).join('')}</section>`;
  $('sqt').innerHTML = html;
}

// ---------- Detail laga ----------
const STATS = [
  ['possessionPct', tx('Possession'), v => v + '%'], ['totalShots', tx('Shots')], ['shotsOnTarget', tx('On target')],
  ['wonCorners', tx('Corners')], ['foulsCommitted', tx('Fouls')], ['offsides', tx('Offsides')],
  ['yellowCards', tx('Yellow cards')], ['redCards', tx('Red cards')], ['saves', tx('Saves')],
  ['totalPasses', tx('Passes')], ['passPct', tx('Pass accuracy'), v => Math.round(Number(v) * 100) + '%']
];
const KIND = {
  goal: ['i-ball', tx('Goal')], pen: ['i-ball', tx('Penalty')], og: ['i-ball', tx('Own goal')], penmiss: ['i-ball', tx('Penalty missed')],
  yellow: ['', tx('Yellow card')], red: ['', tx('Red card')], sub: ['i-sub', tx('Substitution')], var: ['i-whistle', 'VAR']
};
let detailTab = 'momen';

async function renderMatch(league, id, seq, opts) {
  top(`<a class="back" href="#/" data-act="back" aria-label="${tx('Back')}">${icon('i-back')}</a><h1 class="sm"><a class="h1-link" href="${compHref(league)}">${esc(E.compName(league) || tx('Match'))}</a></h1><button class="top-btn" data-act="share" aria-label="${tx('Share')}">${icon('i-share')}</button>`);
  if (!document.querySelector('.md-band')) view(loading());
  let s;
  try { s = await E.summary(league, id, opts.fresh); } catch (e) { if (seq === renderSeq) view(errBox(e.message)); return; }
  if (seq !== renderSeq) return;
  const m = s.match;
  const pre = m.state === 'pre';
  const tabs = pre
    ? [['lineup', tx('Line-ups')], ['form', tx('Form')]]
    : [['momen', tx('Events')], ...(s.commentary.length ? [['live', m.state === 'in' ? 'Live' : tx('Feed')]] : []), ['lineup', tx('Line-ups')], ['stat', tx('Stats')], ['form', tx('Form')]];
  if (!tabs.some(([k]) => k === detailTab)) detailTab = tabs[0][0];

  const goals = s.events.filter(e => /goal|pen|og/.test(e.kind) && e.kind !== 'penmiss' && !e.shootout);
  const gl = side => goals.filter(g => g.side === side).map(g => `<li>${esc(g.who)} ${esc(g.min)}${g.kind === 'pen' ? ' (p)' : g.kind === 'og' ? ' (og)' : ''}</li>`).join('');
  const mid = pre
    ? `<div class="ht num">${m.tbd ? '––.––' : time(m.date)}</div><div class="hst">${esc(fDayLong.format(m.date))}</div>`
    : `<div class="hs num">${scoreText(m)}</div><div class="hst">${m.state === 'in' ? `<span class="live"><b></b>LIVE</span> ${esc(clockText(m.clock) || m.detail)}` : esc(m.detail === 'FT' ? tx('Full time') : m.detail)}</div>${pensText(m) ? `<div class="hst">${pensText(m)}</div>` : ''}`;

  const info = [s.venue && `${icon('i-pin')}${esc(s.venue)}${s.city ? ', ' + esc(s.city) : ''}`,
    s.referee && `${icon('i-whistle')}${esc(s.referee)}`,
    s.attendance && tx('Attendance {0}', Number(s.attendance).toLocaleString(LOCALE))].filter(Boolean);

  view(`<section class="md-band">
      <div class="h-row">
        <a class="h-team" href="${teamHref(league, m.home)}">${crest(m.home, 60)}<b>${esc(m.home.name)}</b></a>
        <div class="h-mid">${mid}</div>
        <a class="h-team" href="${teamHref(league, m.away)}">${crest(m.away, 60)}<b>${esc(m.away.name)}</b></a>
      </div>
      ${goals.length ? `<div class="h-goals"><ul>${gl('home')}</ul><ul class="r">${gl('away')}</ul></div>` : ''}
      ${watchBtn(m)}
    </section>
    ${seg(tabs, detailTab, 'data-dtab')}
    <div id="dbody">${detailBody(s)}</div>
    ${info.length ? `<div class="info">${info.map(x => `<span>${x}</span>`).join('')}</div>` : ''}`);
  afterBody(s);

  if (m.state === 'in' || nearKickoff(m)) {
    liveTimer = setInterval(() => { if (seq === renderSeq) render({ fresh: true }); }, 30000);
  }
  renderMatch.last = s;
  if (s.match.home.id === E.TEAM || s.match.away.id === E.TEAM) patchMatch(s.match);
}

const pitchName = p => { const n = (p.name || p.short || '').trim().split(/\s+/); return n.length > 1 ? n.slice(1).join(' ') : n[0] || ''; };
// ikon kecil: gol, assist, kartu
function badges(p) {
  let h = '';
  for (let i = 0; i < Math.min(p.goals, 4); i++) h += `<span class="bd g" title="${tx('Goal')}">${icon('i-ball')}</span>`;
  if (p.og) h += `<span class="bd og" title="${tx('Own goal')}">${icon('i-ball')}</span>`;
  if (p.assists) h += `<span class="bd a" title="${tx('Assist')}" aria-label="${tx('Assist')}${p.assists > 1 ? ' ×' + p.assists : ''}">${icon('i-boot')}${p.assists > 1 ? `<i>${p.assists}</i>` : ''}</span>`;
  if (p.rc) h += `<span class="cardk red" title="${tx('Red card')}"></span>`; else if (p.yc) h += `<span class="cardk yellow" title="${tx('Yellow card')}"></span>`;
  return h ? `<span class="bds">${h}</span>` : '';
}

// formasi di lapangan. Pemain dibagi ke lini sesuai formasi (mis. 4-2-3-1), urut dari posisi:
// kedalaman (bek → penyerang) lalu kiri → kanan. Kalau data tidak cocok, kembali ke daftar biasa.
function depth(pos) {
  const p = (pos || '').toUpperCase();
  if (/^G/.test(p)) return 0;
  if (/^(CD|CB|SW|D|LB|RB|LWB|RWB|WB)/.test(p)) return /WB/.test(p) ? 1.4 : 1;
  if (/^DM/.test(p)) return 2;
  if (/^(CM|M|LM|RM)/.test(p)) return 3;
  if (/^AM/.test(p)) return 4;
  if (/^(LW|RW|W)/.test(p)) return 4.5;
  if (/^(F|CF|ST|S)/.test(p)) return 5;
  return 3;
}
function lateral(pos) {
  const p = (pos || '').toUpperCase();
  // 0 sayap kiri, 1 tengah-kiri, 2 tengah, 3 tengah-kanan, 4 sayap kanan
  if (/^L/.test(p)) return 0;
  if (/^R/.test(p)) return 4;
  if (/-L$/.test(p)) return 1;
  if (/-R$/.test(p)) return 3;
  return 2;
}
function pitchRows(starters, formation) {
  const lines = String(formation || '').split('-').map(Number).filter(n => n > 0);
  if (starters.length !== 11 || lines.reduce((a, b) => a + b, 0) !== 10) return null;
  const gk = starters.find(p => depth(p.pos) === 0) || starters.slice().sort((a, b) => a.place - b.place)[0];
  const rest = starters.filter(p => p !== gk).map((p, i) => ({ p, d: depth(p.pos), x: lateral(p.pos), i }))
    .sort((a, b) => a.d - b.d || a.p.place - b.p.place);
  const rows = [[{ p: gk }]];
  let k = 0;
  lines.forEach(n => {
    // kiri → kanan; pemain tanpa sisi diisi di tengah
    rows.push(rest.slice(k, k + n).sort((a, b) => a.x - b.x || a.p.place - b.p.place)); k += n;
  });
  return rows;
}
function pitchHTML(starters, formation, ours) {
  const rows = pitchRows(starters, formation);
  if (!rows) return '';
  const dot = p => `<${p.id ? `a href="#/pemain/${esc(p.id)}"` : 'div'} class="pl">
    <span class="shirt${ours ? ' us' : ''}">${esc(p.num)}${p.out ? `<i class="so">${icon('i-sub')}</i>` : ''}</span>
    <b>${esc(pitchName(p))}</b>${badges(p)}</${p.id ? 'a' : 'div'}>`;
  return `<div class="pitch">${rows.slice().reverse().map(r => `<div class="pr">${r.map(x => dot(x.p)).join('')}</div>`).join('')}</div>`;
}

function detailBody(s) {
  const m = s.match;
  if (detailTab === 'momen') {
    const ev = s.events.filter(e => !e.shootout || /goal|pen|penmiss/.test(e.kind));
    if (!ev.length) return `<div class="empty"><p>${tx('No key events yet.')}</p></div>`;
    return `<section class="card tl">${ev.map(e => {
      const [ic, label] = KIND[e.kind];
      const mark = e.kind === 'yellow' || e.kind === 'red' ? `<span class="cardk ${e.kind}"></span>` : icon(ic, e.kind === 'penmiss' ? 'miss' : '');
      const sub = e.kind === 'sub'
        ? `<b>${esc(e.who)}</b><small>${tx('on for {0}', esc(e.extra))}</small>`
        : `<b>${esc(e.who)}</b><small>${label}${e.extra && /goal|pen/.test(e.kind) ? tx(' · assist {0}', esc(e.extra)) : ''}</small>`;
      const team = e.side === 'home' ? m.home : m.away;
      return `<div class="ev2${/goal|pen|og/.test(e.kind) && e.kind !== 'penmiss' ? ' is-goal' : ''}">
        <span class="min num">${esc(e.min)}</span><span class="mk">${mark}</span><span class="who">${sub}</span>${crest(team, 22)}</div>`;
    }).join('')}</section>`;
  }
  if (detailTab === 'live') {
    if (!s.commentary.length) return `<div class="empty"><p>${tx('No commentary yet.')}</p></div>`;
    return `<section class="card cm">${s.commentary.map(c => `<div class="cm-r${/goal|pen|og/.test(c.kind) && c.kind !== 'penmiss' ? ' is-goal' : ''}">
      <span class="min num">${esc(c.min)}</span>
      <span class="mk">${c.kind === 'yellow' || c.kind === 'red' ? `<span class="cardk ${c.kind}"></span>` : c.kind && KIND[c.kind] && KIND[c.kind][0] ? icon(KIND[c.kind][0]) : ''}</span>
      <p>${esc(c.text)}</p></div>`).join('')}</section>`;
  }
  if (detailTab === 'lineup') {
    if (!s.lineups.length || !s.lineups.some(l => l.players.some(p => p.starter))) {
      return `<div class="empty"><p>${tx('Line-ups usually appear about an hour before kick-off.')}</p></div>`;
    }
    const order = s.lineups.slice().sort((a, b) => (a.side === m.us ? -1 : 1) - (b.side === m.us ? -1 : 1));
    return order.map(l => {
      const t = l.side === 'home' ? m.home : m.away;
      const st = l.players.filter(p => p.starter).sort((a, b) => a.place - b.place);
      const bench = l.players.filter(p => !p.starter).sort((a, b) => (b.inn - a.inn) || (Number(a.num) - Number(b.num)));
      const row = p => `<${p.id ? `a href="#/pemain/${esc(p.id)}"` : 'div'} class="lp"><span class="numdot">${esc(p.num)}</span><span class="grow">${esc(p.name)}${p.inn && p.subMin ? ` <small>${esc(p.subMin)}</small>` : ''}</span>${badges(p)}${p.starter ? `<small class="pos">${esc(p.pos)}</small>` : ''}${p.out ? `<span class="subk out" title="${tx('Subbed off')}">${icon('i-sub')}</span>` : p.inn ? `<span class="subk in" title="${tx('Subbed on')}">${icon('i-sub')}</span>` : ''}</${p.id ? 'a' : 'div'}>`;
      const pitch = pitchHTML(st, l.formation, l.side === m.us);
      return `<section class="card">
        <div class="card-h">${crest(t, 24)}<h2>${esc(t.name)}</h2><span class="fm num">${esc(l.formation)}</span>${pitch ? `<button class="icon-btn sm" data-act="share-lineup" data-side="${l.side}" aria-label="${tx('Share line-up')}">${icon('i-share')}</button>` : ''}</div>
        ${pitch || st.map(row).join('')}
        ${bench.length ? `<h4 class="bench">${tx('Substitutes')}</h4>${bench.map(row).join('')}` : ''}
      </section>`;
    }).join('');
  }
  if (detailTab === 'stat') {
    const h = s.stats.home, a = s.stats.away;
    if (!h || !a) return `<div class="empty"><p>${tx('Stats not available yet.')}</p></div>`;
    const rows = STATS.filter(([k]) => h[k] != null && a[k] != null && h[k] !== '' ).map(([k, label, f]) => {
      const hv = Number(h[k]) || 0, av = Number(a[k]) || 0, tot = hv + av || 1;
      const fmt = f || (v => v);
      return `<div class="st"><div class="st-v"><b class="num">${esc(fmt(h[k]))}</b><span>${label}</span><b class="num">${esc(fmt(a[k]))}</b></div>
        <div class="st-b"><i class="${hv >= av ? 'lead' : ''} ${m.us === 'home' ? 'us' : ''}" style="width:${(hv / tot) * 100}%"></i><i class="${av >= hv ? 'lead' : ''} ${m.us === 'away' ? 'us' : ''}" style="width:${(av / tot) * 100}%"></i></div></div>`;
    }).join('');
    return `<section class="card stats"><div class="st-h">${crest(m.home, 22)}<span></span>${crest(m.away, 22)}</div>${rows}</section>`;
  }
  // form
  const series = s.series.length ? `<section class="card"><div class="card-h"><h2>${tx('Meetings this season')}</h2></div>
    ${s.series.map(g => `<div class="row">${dateTile(g.date)}
      <span class="grow"><b>${esc(g.home.name)} ${g.done ? `<span class="num">${g.home.score ?? ''}–${g.away.score ?? ''}</span>` : 'vs'} ${esc(g.away.name)}</b><small>${esc(g.comp)}</small></span></div>`).join('')}</section>` : '';
  const extras = `<div id="h2h">${series}</div><div id="absen"></div>`;
  if (!s.form.length) return extras || `<div class="empty"><p>${tx('Form not available yet.')}</p></div>`;
  const order = s.form.slice().sort((x, y) => (x.side === m.us ? -1 : 1) - (y.side === m.us ? -1 : 1));
  return extras + order.map(t => {
    const team = t.side === 'home' ? m.home : m.away;
    return `<section class="card">
      <div class="card-h">${crest(team, 24)}<h2>${esc(team.name)}</h2><span class="form">${t.games.slice().reverse().map(g => resChip(g.res)).join('')}</span></div>
      ${t.games.map(g => `<div class="row">${dateTile(g.date)}
        <span class="grow"><b>${g.at === '@' ? '@ ' : 'vs '}${esc(g.opp)}</b><small>${esc(g.comp)}</small></span><span class="sc num">${esc(g.score)}</span>${resChip(g.res)}</div>`).join('')}
    </section>`;
  }).join('');
}

// ---------- halaman pemain ----------
async function renderPlayer(id, seq) {
  top(`${backBtn()}<h1 class="sm">${tx('Player')}</h1>`);
  view(loading());
  let p;
  try { p = await E.athlete(id); } catch (e) { if (seq === renderSeq) view(errBox(e.message)); return; }
  if (seq !== renderSeq) return;
  const sq = SQ && SQ.list.find(x => x.id === String(id));
  const POSN = { G: tx('Goalkeeper'), D: tx('Defender'), M: tx('Midfielder'), F: tx('Forward') };
  const gk = (p.pos || (sq && sq.pos)) === 'G';
  const cm = p.cm || (sq && sq.cm), kg = p.kg || (sq && sq.kg), dobIso = p.dob || (sq && sq.dob);
  const dob = dobIso && !isNaN(Date.parse(dobIso)) ? new Date(dobIso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';
  const facts = [[tx('Position'), POSN[p.pos] || p.posName], [tx('Age'), p.age ? tx('{0} yrs', p.age) : '', dob],
    [tx('Nationality'), tx(p.nat)], [tx('Height'), cm ? `${cm} cm` : ''], [tx('Weight'), kg ? `${kg} kg` : '']].filter(x => x[1]);

  // Musim ini: jumlahkan semua kompetisi dari data skuad; kalau tak ada (pemain klub lain), pakai ringkasan liga ESPN
  const comps = sq ? Object.entries(sq.by || {}).filter(([, v]) => v.apps) : [];
  const sum = k => comps.some(([, v]) => v[k] != null) ? comps.reduce((t, [, v]) => t + (v[k] || 0), 0) : null;
  let T = null, title = tx('This season'), sub = '';
  if (comps.length) {
    T = {}; ['apps', 'subs', 'goals', 'assists', 'shots', 'sot', 'yc', 'rc', 'fc', 'fs', 'off', 'saves', 'conc', 'faced'].forEach(k => { T[k] = sum(k); });
    sub = comps.length > 1 ? tx('All competitions') : (E.compName(comps[0][0]) || '');
  } else if (p.stats.length) {
    const v = n => { const x = p.stats.find(s => s.name === n); return x ? x.value : null; };
    const ss = String(v('starts-subIns') || '').match(/(\d+)\s*\((\d+)\)/);
    T = { apps: ss ? +ss[1] + +ss[2] : null, subs: ss ? +ss[2] : null, goals: v('totalGoals'), assists: v('goalAssists'), shots: v('totalShots'), sot: v('shotsOnTarget'),
      saves: v('saves'), conc: v('goalsConceded'), yc: v('yellowCards'), rc: v('redCards'), fc: v('foulsCommitted') };
    const y = p.statsTitle.match(/(\d{4})-(\d{2})/);
    sub = y ? `${y[1]}/${y[2]}` : '';
  }
  const has = k => T && T[k] != null && T[k] !== '';
  const big = T ? (gk ? [['apps', tx('Apps')], ['conc', tx('Conceded')], ['saves', tx('Saves')]] : [['apps', tx('Apps')], ['goals', tx('Goals')], ['assists', tx('Assists')]]).filter(([k]) => has(k)) : [];
  const n = x => Number(x) || 0;
  const rows = [];
  if (T) {
    if (has('apps') && has('subs')) rows.push([tx('Started'), tx('{0} of {1}', n(T.apps) - n(T.subs), n(T.apps))]);
    if (gk) {
      if (has('conc') && n(T.apps)) rows.push([tx('Conceded per match'), (n(T.conc) / n(T.apps)).toFixed(1).replace('.', LANG === 'id' ? ',' : '.')]);
      if (has('saves') && has('faced') && n(T.faced)) rows.push([tx('Save rate'), `${Math.round(n(T.saves) / n(T.faced) * 100)}%`]);
    } else {
      if (has('shots')) rows.push([tx('Shots'), has('sot') ? `${n(T.shots)} <small>· ${tx('{0} on target', n(T.sot))}</small>` : String(n(T.shots))]);
      if (has('shots') && n(T.shots) && has('goals')) rows.push([tx('Shot conversion'), `${Math.round(n(T.goals) / n(T.shots) * 100)}%`]);
      if (has('goals') && has('assists') && n(T.apps)) rows.push([tx('Goal involvements per match'), ((n(T.goals) + n(T.assists)) / n(T.apps)).toFixed(2).replace('.', LANG === 'id' ? ',' : '.')]);
      if (has('off')) rows.push([tx('Offsides'), String(n(T.off))]);
    }
    if (has('fc')) rows.push([tx('Fouls'), has('fs') ? `${n(T.fc)} <small>· ${tx('{0} won', n(T.fs))}</small>` : String(n(T.fc))]);
    if (has('yc') || has('rc')) rows.push([tx('Cards'), `<span class="crd"><span class="cardk yellow"></span>${n(T.yc)}<span class="cardk red"></span>${n(T.rc)}</span>`]);
  }
  const multi = comps.length > 1;
  view(`<section class="ph">
      <span class="ph-no">${esc(p.num || '')}</span>
      <div class="grow"><h2>${esc(p.name)}</h2>
        ${p.team ? `<a class="ph-team" href="${p.team.id === E.TEAM ? '#/skuad' : `#/tim/all/${p.team.id}`}">${crest(p.team, 20)}${esc(p.team.name)}</a>` : ''}
        ${p.injured ? `<em class="ph-inj">${tx('Injured')}</em>` : ''}</div>
    </section>
    <section class="card facts">${facts.map(([k, v, s2]) => `<div><small>${k}</small><b>${esc(v)}</b>${s2 ? `<small class="f2">${esc(s2)}</small>` : ''}</div>`).join('')}</section>
    ${T && (big.length || rows.length) ? `<h3 class="month">${esc(title)}${sub ? ` <span class="m2">${esc(sub)}</span>` : ''}</h3>
    <section class="card pst">
      ${big.length ? `<div class="pst-big">${big.map(([k, l]) => `<div><b class="num">${esc(String(T[k]))}</b><small>${l}</small></div>`).join('')}</div>` : ''}
      ${rows.map(([k, v]) => `<div class="pst-r"><span>${k}</span><b class="num">${v}</b></div>`).join('')}
    </section>` : ''}
    ${comps.length ? `<h3 class="month">${tx('By competition')}</h3><section class="card">
      <div class="sp th"><span class="grow"></span><span class="c">${tx('Apps')}</span><span class="c">${tx('Goals')}</span><span class="c">Ast</span></div>
      ${comps.map(([l, v]) => `<div class="sp"><span class="grow"><b>${esc(E.compName(l) || l)}</b></span><span class="c num">${v.apps}</span><span class="c num${v.goals ? '' : ' dim'}">${v.goals}</span><span class="c num${v.assists ? '' : ' dim'}">${v.assists}</span></div>`).join('')}
      ${multi ? `<div class="sp tot"><span class="grow"><b>${tx('Total')}</b></span><span class="c num">${T.apps}</span><span class="c num">${T.goals}</span><span class="c num">${T.assists}</span></div>` : ''}</section>` : ''}`);
}

// Beranda saat live: momen terbaru (terbaru di atas) + statistik ringkas, diperbarui tiap 30 detik
function liveCard(s) {
  const m = s.match;
  const ev = s.events.filter(e => !e.shootout && e.kind !== 'sub').slice(-4).reverse();
  const rows = ev.map(e => {
    const [ic, label] = KIND[e.kind];
    const mark = e.kind === 'yellow' || e.kind === 'red' ? `<span class="cardk ${e.kind}"></span>` : icon(ic, e.kind === 'penmiss' ? 'miss' : '');
    return `<div class="ev2${/goal|pen|og/.test(e.kind) && e.kind !== 'penmiss' ? ' is-goal' : ''}"><span class="min num">${esc(e.min)}</span><span class="mk">${mark}</span>
      <span class="who"><b>${esc(e.who)}</b><small>${label}</small></span>${crest(e.side === 'home' ? m.home : m.away, 22)}</div>`;
  }).join('');
  const h = s.stats.home, a = s.stats.away;
  const stat = h && a ? STATS.filter(([k]) => ['possessionPct', 'totalShots', 'shotsOnTarget'].includes(k) && h[k] != null && a[k] != null && h[k] !== '').map(([k, label, f]) => {
    const hv = Number(h[k]) || 0, av = Number(a[k]) || 0, tot = hv + av || 1, fmt = f || (v => v);
    return `<div class="st"><div class="st-v"><b class="num">${esc(fmt(h[k]))}</b><span>${label}</span><b class="num">${esc(fmt(a[k]))}</b></div>
      <div class="st-b"><i class="${hv >= av ? 'lead' : ''} ${m.us === 'home' ? 'us' : ''}" style="width:${(hv / tot) * 100}%"></i><i class="${av >= hv ? 'lead' : ''} ${m.us === 'away' ? 'us' : ''}" style="width:${(av / tot) * 100}%"></i></div></div>`;
  }).join('') : '';
  return `<section class="card" id="livem"><a class="card-h" href="#/laga/${m.league}/${m.id}"><h2>${tx('Live')}</h2>${icon('i-right', 'chev')}</a>
    ${rows ? `<div class="tl">${rows}</div>` : `<p class="muted-p">${tx('No key events yet.')}</p>`}
    ${stat ? `<div class="stats lv">${stat}</div>` : ''}</section>`;
}

// tab Performa: pertemuan terakhir (beberapa musim) & pemain absen, dimuat setelah tab tampil
function afterBody(s) {
  if (detailTab !== 'form') return;
  const m = s.match, ref = [m.home.id, m.away.id].includes(E.TEAM) ? E.TEAM : m.home.id, other = ref === m.home.id ? m.away.id : m.home.id;
  const refTeam = ref === m.home.id ? m.home : m.away;
  const comps = [...new Set([m.league, ref === E.TEAM ? club.league : null].filter(Boolean))];
  E.h2h(comps, ref, other).then(list => {
    const box = $('h2h'); if (!box || renderMatch.last !== s) return;
    const cur = s.series.filter(g => g.done).map(g => ({ id: g.id, date: g.date, comp: g.comp, home: g.home, away: g.away,
      result: g.home.score === g.away.score ? 'D' : (g.home.id === ref) === (Number(g.home.score) > Number(g.away.score)) ? 'W' : 'L' }));
    const all = [...cur, ...list.filter(x => !cur.some(c => c.id === x.id))].sort((a, b) => b.date - a.date).slice(0, 5);
    if (!all.length) return;
    const n = r => all.filter(x => x.result === r).length;
    box.innerHTML = `<section class="card"><div class="card-h"><h2>${tx('Last meetings')}</h2></div>
      <p class="h2h-sum">${tx('{0}: {1} wins, {2} draws, {3} losses', esc(refTeam.name), n('W'), n('D'), n('L'))}</p>
      ${all.map(g => `<div class="row">${dateTile(g.date)}
        <span class="grow"><b>${esc(g.home.name)} <span class="num">${g.home.score ?? ''}–${g.away.score ?? ''}</span> ${esc(g.away.name)}</b><small>${esc(g.comp)}</small></span>${resChip(g.result)}</div>`).join('')}</section>`;
  }).catch(() => {});
  if (m.state !== 'pre') return;
  Promise.all([m.home, m.away].map(t => E.absences(m.league, t.id).catch(() => []))).then(([h, a]) => {
    const box = $('absen'); if (!box || renderMatch.last !== s || (!h.length && !a.length)) return;
    const list = (t, xs) => xs.length ? `<div class="card-h">${crest(t, 22)}<h2>${esc(t.name)}</h2></div>${xs.map(p => `<div class="row"><span class="grow"><b>${esc(p.name)}</b><small>${esc([p.pos, p.detail].filter(Boolean).join(', '))}</small></span><span class="abs">${esc(p.status || tx('Out'))}</span></div>`).join('')}` : '';
    box.innerHTML = `<h3 class="month">${tx('Unavailable')}</h3><section class="card">${list(m.home, h)}${list(m.away, a)}</section>`;
  });
}

// ---------- bagikan susunan pemain & klasemen ----------
async function shareLineup(side) {
  const s = renderMatch.last; if (!s) return;
  const m = s.match, l = s.lineups.find(x => x.side === side); if (!l) return;
  const st = l.players.filter(p => p.starter).sort((a, b) => a.place - b.place);
  const rows = pitchRows(st, l.formation); if (!rows) return;
  snack(tx('Preparing image…'));
  const team = side === 'home' ? m.home : m.away, opp = side === 'home' ? m.away : m.home;
  const blob = await drawLineup({ team, formation: l.formation, rows: rows.map(r => r.map(x => ({ num: x.p.num, name: pitchName(x.p) }))),
    top: `${m.comp}, ${fDayLong.format(m.date)}`, foot: `${side === 'home' ? tx('vs {0}', opp.name) : tx('at {0}', opp.name)}` });
  shareBlob(blob, `lineup-${team.abbr || 'team'}.png`, `${team.name} ${l.formation}`);
}
async function shareTable() {
  if (!LAST_TABLE) return;
  const { groups, league } = LAST_TABLE;
  const g = groups.find(x => x.rows.some(r => r.id === HL())) || groups[0];
  let rows = g.rows;
  if (rows.length > 12) {
    const i = Math.max(0, rows.findIndex(r => r.id === HL()));
    const from = Math.min(Math.max(0, i - 5), rows.length - 10);
    rows = rows.slice(from, from + 10);
  }
  snack(tx('Preparing image…'));
  const blob = await drawTable({ top: fDayLong.format(Date.now()), title: (E.compName(league) || league) + (groups.length > 1 ? `, ${g.name}` : ''),
    labels: { P: tx('P'), GD: tx('GD'), Pts: tx('Pts') },
    rows: rows.map(r => ({ rank: r.rank, name: r.name, p: r.played, gd: r.gd, pts: r.pts, me: r.id === HL(), zone: r.zone && r.zone.color })) });
  shareBlob(blob, `klasemen-${league}.png`, E.compName(league) || league);
}

// ---------- share kartu laga ----------
async function shareCard() {
  const s = renderMatch.last; if (!s) return;
  const m = s.match;
  snack(tx('Preparing image…'));
  const goals = s.events.filter(e => /goal|pen|og/.test(e.kind) && e.kind !== 'penmiss' && !e.shootout);
  let opts;
  if (m.state === 'pre') {
    opts = { m, top: `${m.comp} · ${fDayLong.format(m.date)}`, tag: 'MATCHDAY', mid: m.tbd ? 'TBC' : time(m.date), sub: zone, foot: s.venue || '' };
  } else {
    const st = m.state === 'in' ? `LIVE ${clockText(m.clock)}`.trim() : (pensText(m) || tx('Full time'));
    opts = { m, top: `${m.comp} · ${fDayLong.format(m.date)}`, mid: `${m.home.score ?? 0}–${m.away.score ?? 0}`, sub: st, goals, foot: s.venue || '' };
  }
  try {
    const blob = await drawCard(opts);
    const name = `${m.home.name}-${m.away.name}`.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.png';
    const r = await shareBlob(blob, name, `${m.home.name} vs ${m.away.name}`);
    if (r === 'saved') snack(tx('Image saved'));
  } catch { snack(tx('Could not create image')); }
}

// ---------- Explore: liga & klub lain ----------
const compHref = l => `#/liga/${l}`;
const teamHref = (league, t) => (!t.id || t.id === E.TEAM ? '#/' : `#/tim/${league}/${t.id}`);
const CONT_LIST = ['uefa.champions', 'uefa.europa', 'uefa.europa.conf', 'afc.champions', 'afc.cup', 'concacaf.champions', 'conmebol.libertadores', 'conmebol.sudamericana'];
const koAvail = l => !E.isDomestic(l) || E.PLAYOFF_LEAGUES.includes(l);
const koLabel = l => (E.PLAYOFF_LEAGUES.includes(l) ? tx('Playoffs') : E.hasTable(l) ? tx('Knockout') : tx('Rounds'));
let ALL_TEAMS = null;
const backBtn = () => `<a class="back" href="#/jelajah" data-act="back" aria-label="${tx('Back')}">${icon('i-back')}</a>`;

async function renderExplore() {
  top(`<h1>${tx('Explore')}</h1>`);
  if (!M) { view(loading()); await loadMatches(); }   // untuk daftar kompetisi klub sendiri
  const row = (href, title, sub, logo) => `<a class="row pick" href="${href}">${logo || ''}<span class="grow"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${icon('i-right', 'chev')}</a>`;
  const cups = E.LEAGUES.flatMap(l => l.cups.map(c => [c, tx(l.country)]));
  const mine = standComps();
  const myClubs = [E.CLUB, ...follows()];
  const clubsRow = myClubs.length > 1 ? `<div class="cbar x" aria-label="${tx('Your clubs')}">${myClubs.map(c => `<a class="cb" href="${c.id === E.TEAM ? '#/' : `#/tim/${c.league}/${c.id}`}"><span class="cb-c">${crest(c, 34)}</span><small>${esc(c.name)}</small></a>`).join('')}</div>` : '';
  view(`${clubsRow}<label class="sfield x">${icon('i-search')}<input id="xq" type="search" placeholder="${tx('Search clubs or competitions')}" aria-label="${tx('Search clubs or competitions')}" autocomplete="off"></label>
    <div id="xres"></div>
    <div id="xlists">
      <h3 class="month">${tx('{0} competitions', esc(short()))}</h3>
      <section class="card list">${mine.map(l => row(compHref(l), E.compName(l), l === dom() ? tx('League') : E.hasTable(l) && !E.isDomestic(l) ? tx('Continental') : tx('Cup'))).join('')}</section>
      ${REGIONS.map(([g, ids]) => `<h3 class="month">${tx('Leagues')}: ${tx(g)}</h3>
      <section class="card list">${ids.map(id => E.LEAGUES.find(l => l.id === id)).filter(Boolean).map(l => row(`#/liga/${l.id}`, l.name, tx(l.country))).join('')}</section>`).join('')}
      <details class="fold"><summary>${tx('Continental')} <small>${CONT_LIST.length}</small>${icon('i-down')}</summary>
      <section class="card list">${CONT_LIST.map(l => row(`#/liga/${l}`, E.compName(l), '')).join('')}</section></details>
      <details class="fold"><summary>${tx('Domestic cups')} <small>${cups.length}</small>${icon('i-down')}</summary>
      <section class="card list">${cups.map(([c, country]) => row(`#/liga/${c}`, E.compName(c), country)).join('')}</section></details>
    </div>
    <div class="donate-w">${donateLink()}</div>`);
  const q = $('xq');
  q.addEventListener('input', () => searchExplore(q.value));
}

async function searchExplore(raw) {
  const q = raw.trim().toLowerCase(), res = $('xres'), lists = $('xlists');
  if (!res) return;
  if (q.length < 2) { res.innerHTML = ''; lists.hidden = false; return; }
  lists.hidden = true;
  const compHits = [...E.LEAGUES.map(l => [l.id, l.name, tx(l.country)]), ...CONT_LIST.map(l => [l, E.compName(l), '']), ...E.LEAGUES.flatMap(l => l.cups.map(c => [c, E.compName(c), tx(l.country)]))]
    .filter(([, n, c]) => (n + ' ' + c).toLowerCase().includes(q)).slice(0, 6);
  const draw = (teams, loadingMore) => {
    const hits = (teams || []).filter(t => (t.full + ' ' + t.name + ' ' + t.abbr).toLowerCase().includes(q)).slice(0, 25);
    res.innerHTML = `${hits.length ? `<h3 class="month">${tx('Clubs')}</h3><section class="card list">${hits.map(t => `<a class="row pick" href="#/tim/${t.league}/${t.id}">${crest(t, 30)}<span class="grow"><b>${esc(t.full || t.name)}</b><small>${esc(E.compName(t.league))}</small></span>${icon('i-right', 'chev')}</a>`).join('')}</section>` : ''}
      ${compHits.length ? `<h3 class="month">${tx('Competitions')}</h3><section class="card list">${compHits.map(([id, n, c]) => `<a class="row pick" href="#/liga/${id}"><span class="grow"><b>${esc(n)}</b>${c ? `<small>${esc(c)}</small>` : ''}</span>${icon('i-right', 'chev')}</a>`).join('')}</section>` : ''}
      ${loadingMore ? loading() : !hits.length && !compHits.length ? `<div class="empty"><p>${tx('Nothing found for “{0}”.', esc(raw.trim()))}</p></div>` : ''}`;
  };
  if (ALL_TEAMS) return draw(ALL_TEAMS, false);
  draw([], true);
  // daftar klub semua liga (dicache seminggu oleh espn.js)
  const lists2 = await Promise.all(E.LEAGUES.map(l => E.teams(l.id).catch(() => [])));
  ALL_TEAMS = lists2.flat();
  if ($('xq') && $('xq').value.trim().toLowerCase() === q) draw(ALL_TEAMS, false);
}

// ---------- halaman liga/kompetisi ----------
const ymdET = t => new Date(t - 5 * 3600000).toISOString().slice(0, 10).replace(/-/g, '');
const ymdDate = s => Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8), 17);
function fixRow(m, mine) {
  if (!(mine instanceof Set)) mine = null;
  const mid = m.state === 'pre' ? `<span class="tm num">${m.tbd ? 'TBD' : time(m.date)}</span>`
    : `<span class="sc num">${m.home.score ?? ''}–${m.away.score ?? ''}</span>`;
  const st = m.state === 'in' ? `<span class="live sm"><b></b>${esc(clockText(m.clock) || 'LIVE')}</span>` : m.state === 'post' ? '<small>FT</small>' : '';
  const nm = (t, side) => `<span class="fx-t ${side}${mine && mine.has(t.id) ? ' fl' : ''}${m.state === 'post' && m.result == null && t.winner ? ' w' : ''}">${side === 'r' ? crest(t, 22) : ''}<b>${esc(t.name)}</b>${side === 'l' ? crest(t, 22) : ''}</span>`;
  // daftar 'Semua': tanpa latar sorot (semua baris milik klub yang diikuti); nama klubnya ditebalkan
  const me = !mine && (m.home.id === E.TEAM || m.away.id === E.TEAM);
  return `<a class="fx${me ? ' me' : ''}" href="#/laga/${m.league}/${m.id}">${nm(m.home, 'l')}<span class="fx-m">${mid}${st}</span>${nm(m.away, 'r')}</a>`;
}

async function renderLeague(league, sub, ymd, seq, opts) {
  const name = E.compName(league) || league;
  top(`${backBtn()}<h1 class="sm">${esc(name)}</h1>`);
  const subs = [['matches', tx('Matches')], E.hasTable(league) && ['table', tx('Table')], koAvail(league) && ['ko', koLabel(league)], ['scorers', tx('Scorers')]].filter(Boolean);
  if (!subs.some(x => x[0] === sub)) sub = E.hasTable(league) ? 'table' : koAvail(league) ? 'ko' : 'matches';
  const head = seg(subs, sub, 'data-lsub');
  view(head + loading());
  let body = '';
  try {
    if (sub === 'matches') {
      body = await matchesHTML(league, ymd, `#/liga/${league}/matches`, opts);
    } else if (sub === 'table') body = tableHTML(await E.standings(league, opts.fresh), league);
    else if (sub === 'ko') body = koHTML(league, await E.knockout(league, opts.fresh));
    else body = scorersHTML(league, await E.leaders(league, opts.fresh).catch(() => null));
  } catch (e) { if (seq === renderSeq) view(head + errBox(e.message)); return; }
  if (seq !== renderSeq) return;
  view(head + body);
  const br = document.querySelector('.bracket');
  if (br) { const me = [...br.querySelectorAll('.bt.me')].pop() || [...br.querySelectorAll('.bt')].pop(); if (me) br.scrollLeft = Math.max(0, me.offsetLeft - (br.clientWidth - me.offsetWidth) / 2); }
}

// laga satu kompetisi per tanggal, dengan tombol hari sebelum/sesudah (dipakai Standings & halaman liga)
async function matchesHTML(league, ymd, base, opts) {
  const days = await E.matchDays(league).catch(() => []);
  const today = ymdET(Date.now());
  if (!ymd || !days.includes(ymd)) ymd = days.find(d => d >= today) || days[days.length - 1] || today;
  const i = days.indexOf(ymd);
  const list = await E.dayMatches(league, ymd, opts.fresh);
  const prev = i > 0 ? days[i - 1] : '', next = i >= 0 && i < days.length - 1 ? days[i + 1] : '';
  return `<div class="daynav">
      <a class="icon-btn${prev ? '' : ' off'}" ${prev ? `href="${base}/${prev}"` : ''} aria-label="${tx('Previous day')}">${icon('i-back')}</a>
      <b>${esc(fDayLong.format(ymdDate(ymd)))}</b>
      <a class="icon-btn fwd${next ? '' : ' off'}" ${next ? `href="${base}/${next}"` : ''} aria-label="${tx('Next day')}">${icon('i-back')}</a>
    </div>
    ${list.length ? `<section class="card fxs">${list.map(m => fixRow(m)).join('')}</section>` : `<div class="empty"><p>${tx('No matches on this day.')}</p></div>`}`;
}

// ---------- halaman klub lain ----------
const TEAM_PAGE = {};
async function renderTeam(league, id, sub, seq, opts) {
  top(`${backBtn()}<h1 class="sm">${tx('Club')}</h1>`);
  if (!['next', 'results', 'squad'].includes(sub)) sub = 'next';
  if (String(id) === E.TEAM) { location.replace('#/'); return; }
  view(loading());
  let page = TEAM_PAGE[id];
  try {
    if (!page || opts.fresh || Date.now() - page.t > 5 * 60000) {
      const dom = await E.homeLeague(league, id);
      const r = await E.matchesOf({ id, league: dom }, opts.fresh);
      page = TEAM_PAGE[id] = { t: Date.now(), dom, info: r.info || {}, list: r.list };
    }
  } catch (e) { if (seq === renderSeq) view(errBox(e.message)); return; }
  if (seq !== renderSeq) return;
  const { dom, list } = page;
  // info klub dari ESPN; cadangan: dari sisi klub ini di salah satu lagnya
  const side = (list.find(m => m.us) || {}), me2 = side.us ? side[side.us] : {};
  const info = { name: me2.name, full: me2.full, abbr: me2.abbr, logo: me2.logo, ...Object.fromEntries(Object.entries(page.info || {}).filter(([, v]) => v)) };
  const t = { id: String(id), name: info.name || tx('Club'), full: info.full || info.name || '', abbr: info.abbr || '', logo: info.logo || '' };
  top(`${backBtn()}<h1 class="sm">${esc(t.full || t.name)}</h1>`);
  const now2 = Date.now();
  const nextM = list.find(m => m.state === 'in') || list.find(m => m.state === 'pre' && m.date > now2 - 3 * 3600000);
  const played = list.filter(m => m.state === 'post').sort((a, b) => b.date - a.date);
  const form = played.slice(0, 5).reverse();
  const isMain = t.id === E.TEAM, isF = follows().some(c => c.id === t.id);
  const headCard = `<section class="card team-h">${crest(t, 56)}<div class="grow"><b>${esc(t.full || t.name)}</b><a class="sm-link" href="${compHref(dom)}">${esc(E.compName(dom) || '')}</a></div>
    ${isMain ? `<span class="tag-main">${tx('Your club')}</span>` : `<button class="btn${isF ? ' ghost' : ''}" data-act="toggle-follow" aria-pressed="${isF}">${isF ? `${icon('i-check')}${tx('Following')}` : `${icon('i-plus')}${tx('Follow')}`}</button>`}
    ${isMain ? '' : `<button class="make-main" data-act="make-club">${tx('Make it my main club')}</button>`}</section>
    ${nextM ? `<a class="card nextm" href="#/laga/${nextM.league}/${nextM.id}">
      <div class="nm-meta"><span>${nextM.state === 'in' ? '<span class="live sm"><b></b>LIVE</span>' : tx('Next match')}</span><span>${esc(nextM.comp)}</span></div>
      <div class="nm-row"><span class="rb-t">${crest(nextM.home, 32)}<b>${esc(nextM.home.name)}</b></span>
        <span class="nm-mid num">${nextM.state === 'pre' ? (nextM.tbd ? 'TBD' : time(nextM.date)) : `${nextM.home.score ?? 0}–${nextM.away.score ?? 0}`}<small>${nextM.state === 'pre' ? esc(day(nextM.date)) : esc(clockText(nextM.clock))}</small></span>
        <span class="rb-t r"><b>${esc(nextM.away.name)}</b>${crest(nextM.away, 32)}</span></div></a>` : ''}
    <section class="card stat-strip"><div id="tpos" class="ss"><small>${tx('Position')}</small><b class="num">–</b></div>
      <div class="ss"><small>${tx('Last 5')}</small><span class="form">${form.map(m => resChip(m.result)).join('') || '–'}</span></div></section>`;
  // posisi di liga domestik (dimuat terpisah)
  E.standings(dom).then(g => {
    if (seq !== renderSeq) return;
    const r = g.flatMap(x => x.rows).find(x => x.id === t.id);
    const el = $('tpos'); if (el && r) el.innerHTML = `<small>${esc(E.compShort(dom))}</small><a class="num" href="${compHref(dom)}/table">${ordinal(r.rank)} · ${pts(r.pts)}</a>`;
  }).catch(() => {});
  const subs = [['next', tx('Fixtures')], ['results', tx('Results')], ['squad', tx('Squad')]];
  let body = '';
  if (sub === 'squad') {
    let ros = [];
    try { ros = await E.rosterOf(dom, id, opts.fresh); } catch (e) { body = errBox(e.message); }
    if (seq !== renderSeq) return;
    if (!body) {
      const groups = Object.entries(POS_GROUP).map(([k, label]) => [label, ros.filter(p => (p.pos || '')[0] === k)]).filter(([, ps]) => ps.length);
      const byNo = (x, y) => (parseInt(x.num, 10) || 999) - (parseInt(y.num, 10) || 999);
      const head = `<div class="sp th"><span class="sp-no"></span><span class="grow"></span><span class="c">${tx('Apps')}</span><span class="c">${tx('Goals')}</span><span class="c">Ast</span></div>`;
      const prow = p => {
        const meta = [tx(p.nat), p.age ? tx('{0} yrs', p.age) : ''].filter(Boolean).map(esc);
        if (p.injured) meta.unshift(`<em>${tx('Injured')}</em>`);
        return `<a class="sp" href="#/pemain/${esc(p.id)}"><span class="sp-no num">${esc(p.num || '–')}</span>
          <span class="grow"><b class="ell">${esc(p.name)}</b><small class="ell">${meta.join(', ')}</small></span>
          ${['apps', 'goals', 'assists'].map(c => `<span class="c num${p[c] ? '' : ' dim'}">${p[c]}</span>`).join('')}</a>`;
      };
      body = groups.length ? groups.map(([label, ps]) => `<h2 class="grp">${label} <small>${ps.length}</small></h2><section class="card sqc">${head}${ps.slice().sort(byNo).map(prow).join('')}</section>`).join('')
        : `<div class="empty"><p>${tx('Squad not available.')}</p></div>`;
    }
  } else {
    const now = Date.now();
    const ms = sub === 'results' ? list.filter(m => m.state === 'post').sort((a, b) => b.date - a.date) : list.filter(m => m.state !== 'post' && m.date > now - 3 * 3600000);
    body = ms.length ? `<section class="card list">${ms.map(m => matchRow(m)).join('')}</section>` : `<div class="empty"><p>${sub === 'results' ? tx('No results yet.') : tx('No upcoming matches.')}</p></div>`;
  }
  view(headCard + seg(subs, sub, 'data-tsub') + body);
  renderTeam.cur = { ...t, league: dom, color: info.color || '', alt: info.alt || '' };
}

// ---------- sambutan, pilih liga & klub, konfirmasi ----------
let PICK = [], SEL = null;
const PICK_LG_KEY = 'md_picklg';
let PICK_MODE = 'main';
let FOLLOW_BACK = '', PREV_HASH = '';
const pickBase = () => (PICK_MODE === 'follow' ? '#/ikuti' : '#/klub');
const REGIONS = [['Indonesia', ['idn.1']], ['Europe', ['eng.1', 'eng.2', 'esp.1', 'ita.1', 'ger.1', 'fra.1', 'ned.1', 'por.1', 'sco.1', 'tur.1']],
  ['Americas', ['usa.1', 'bra.1', 'arg.1']], ['Asia', ['ksa.1']]];
const pickLeagueId = () => {
  try { const s = sessionStorage.getItem(PICK_LG_KEY); if (s && E.LEAGUES.some(l => l.id === s)) return s; } catch { /* abaikan */ }
  return (club && club.league) || (LANG === 'id' ? 'idn.1' : 'eng.1');
};
const obBack = (href, replace) => `<a class="ob-back" href="${href}" ${replace ? 'data-replace' : club ? `data-act="back" data-fallback="${href}"` : ''} aria-label="${tx('Back')}">${icon('i-back')}</a>`;

function renderWelcome() {
  top('');
  view(`<section class="ob-hero">
      <svg class="ob-lines" viewBox="0 0 390 520" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 520V20h350v500"/><rect x="95" y="20" width="200" height="110"/><rect x="150" y="20" width="90" height="40"/><path d="M140 130a60 60 0 0 0 110 0"/><circle cx="195" cy="520" r="90"/></g></svg>
      <div class="ob-wm">matchday</div>
      <h1 class="ob-t xl">${tx('Fixtures, scores and standings for your club')}</h1>
      <p>${tx('With line-ups, match stats and goal alerts. Free, no ads.')}</p>
    </section>
    <div class="ob-body">
      <a class="btn big" href="#/klub">${tx('Choose a club')}</a>
      <p class="ob-note">${tx('No account needed. Your choice is saved on this device.')}</p>
      ${donateLink()}
    </div>`);
}

function renderLeaguePick() {
  top('');
  const cur = pickLeagueId();
  const row = id => { const l = E.LEAGUES.find(x => x.id === id); if (!l) return '';
    return `<button class="lrow${id === cur ? ' on' : ''}" data-pick-league="${id}"${id === cur ? ' aria-current="true"' : ''}><b>${esc(l.name)}</b><small>${esc(tx(l.country))}</small>${id === cur ? icon('i-check', 'ok') : ''}</button>`; };
  view(`<div class="ob-h">${obBack(pickBase(), true)}<h1 class="ob-t">${tx('Choose a league')}</h1><p>${tx('Then pick a club from that league.')}</p></div>
    ${REGIONS.map(([g, ids]) => `<h2 class="grp">${tx(g)}</h2><div class="llist">${ids.map(row).join('')}</div>`).join('')}`);
}

async function renderPicker(league, seq) {
  top('');
  const lgId = league && E.LEAGUES.some(l => l.id === league) ? league : pickLeagueId();
  try { sessionStorage.setItem(PICK_LG_KEY, lgId); } catch { /* abaikan */ }
  const lg = E.LEAGUES.find(l => l.id === lgId);
  const follow = PICK_MODE === 'follow', taken = new Set([club && club.id, ...follows().map(c => c.id)].filter(Boolean));
  if (SEL && SEL.league !== lgId && !(club && SEL.id === club.id)) SEL = null;
  if (follow && SEL && taken.has(SEL.id)) SEL = null;
  if (!SEL && club && !follow) SEL = club;
  const rec = recentClubs().filter(c => !taken.has(c.id));
  view(`<div class="ob-h">${obBack(follow ? (FOLLOW_BACK || '#/setelan') : '#/')}<h1 class="ob-t">${follow ? tx('Follow another club') : tx('Choose a club')}</h1><p>${follow ? tx('You will get its notifications and see its fixtures. Your main club stays the same.') : tx('Fixtures, notifications and the app colours will follow this club.')}</p></div>
    <a class="lg-field" href="${pickBase()}/liga" data-replace><span class="grow"><small>${tx('League')}</small><b>${esc(lg.name)}, ${esc(tx(lg.country))}</b></span><span class="link">${tx('Change')}</span></a>
    <label class="sfield">${icon('i-search')}<input id="pq" type="search" placeholder="${tx('Search clubs in any league')}" autocomplete="off" aria-label="${tx('Search clubs in any league')}"></label>
    <div id="pres"></div>
    <div id="plists">
      ${rec.length ? `<h2 class="grp">${tx('Recently chosen')}</h2><div class="clist">${rec.map(c => clubRow(c, true)).join('')}</div>` : ''}
      <h2 class="grp">${tx('Clubs in {0}', esc(lg.name))}</h2><div class="clist" id="clubs">${loading()}</div>
    </div>
    <div class="ob-cta" id="obcta"></div>`);
  PICK = rec.slice();
  drawCta();
  let list;
  try { list = await E.teams(lgId); } catch (e) {
    if (seq === renderSeq && $('clubs')) $('clubs').outerHTML = `<div class="empty"><p>${navigator.onLine === false ? tx("You're offline. Connect to the internet and try again.") : tx('The club list for this league is not available right now. Try another league or search by club name.')}</p><button class="btn" data-act="retry">${tx('Try again')}</button></div>`;
    $('pq') && $('pq').addEventListener('input', ev => pickSearch(ev.target.value, rec)); return;
  }
  if (seq !== renderSeq || !$('clubs')) return;
  PICK = rec.concat(list);
  if (follow) list = list.filter(c => !taken.has(c.id));
  $('clubs').innerHTML = list.length ? list.map(c => clubRow(c)).join('') : `<div class="empty"><p>${tx('The club list for this league is not available right now. Try another league or search by club name.')}</p></div>`;
  $('pq').addEventListener('input', ev => pickSearch(ev.target.value, rec.concat(list)));
}

function clubRow(c, showLeague) {
  const on = SEL && SEL.id === c.id;
  const sub = showLeague ? E.compName(c.league) : (c.full && c.full !== c.name ? c.full : '');
  return `<button class="crow${on ? ' on' : ''}" data-act="sel" data-id="${esc(c.id)}" aria-pressed="${on}">${crest(c, 32)}<span class="grow"><b>${esc(c.name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${on ? icon('i-check', 'ok') : ''}</button>`;
}
function drawCta() {
  const el = $('obcta'); if (!el) return;
  el.innerHTML = SEL
    ? `<button class="btn big" data-act="pick-go">${PICK_MODE === 'follow' ? tx('Follow {0}', esc(SEL.name)) : club && SEL.id === club.id ? tx('Keep {0}', esc(SEL.name)) : tx('Continue with {0}', esc(SEL.name))}</button>`
    : `<button class="btn big" disabled>${tx('Select a club first')}</button>`;
}

async function pickSearch(raw, base) {
  const q = raw.trim().toLowerCase(), res = $('pres'), lists = $('plists');
  if (!res) return;
  if (q.length < 2) { res.innerHTML = ''; lists.hidden = false; return; }
  lists.hidden = true;
  const draw = (teams, busy) => {
    const hits = (teams || []).filter(t => (t.full + ' ' + t.name + ' ' + t.abbr).toLowerCase().includes(q)).slice(0, 20);
    hits.forEach(h => { if (!PICK.some(p => p.id === h.id)) PICK.push(h); });
    res.innerHTML = hits.length ? `<h2 class="grp">${tx('Results')}</h2><div class="clist">${hits.map(c => clubRow(c, true)).join('')}</div>`
      : busy ? loading() : `<div class="empty"><p>${tx('No club found for “{0}”. Try changing the league above.', esc(raw.trim()))}</p></div>`;
  };
  if (ALL_TEAMS) return draw(ALL_TEAMS, false);
  draw(base, true);
  ALL_TEAMS = (await Promise.all(E.LEAGUES.map(l => E.teams(l.id).catch(() => [])))).flat();
  if ($('pq') && $('pq').value.trim().toLowerCase() === q) draw(ALL_TEAMS, false);
}

// ---------- pasang aplikasi (PWA) ----------
let installEvt = null, installSkipped = false, installStep = false, installed = false;
const ASKED_KEY = 'md_asked';
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); installEvt = e;
  if (route().r === 'siap') renderReady();
  if (route().r === 'setelan') renderSettings();
});
window.addEventListener('appinstalled', () => {
  installEvt = null; installed = true;
  if (route().r === 'siap') renderReady();
  if (route().r === 'setelan') renderSettings();
});
const DL_ICON = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>';
const markAsked = () => { try { localStorage.setItem(ASKED_KEY, '1'); } catch { /* abaikan */ } return true; };
function firstAppOpen() {
  if (!isStandalone() || !pushSupported() || notifState()) return false;
  try { if (localStorage.getItem(ASKED_KEY)) return false; localStorage.setItem(ASKED_KEY, '1'); } catch { return false; }
  return true;
}
const iosSafari = () => isIOS() && !isStandalone();
// langkah pasang: tampil kalau belum terpasang dan browser bisa memasang (tombol langsung) atau iPhone (lewat Bagikan)
const needInstall = () => !isStandalone() && !installSkipped && (!!installEvt || iosSafari());
async function doInstall() {
  if (!installEvt) return false;
  const ev = installEvt; installEvt = null;
  ev.prompt();
  const { outcome } = await ev.userChoice.catch(() => ({ outcome: 'dismissed' }));
  return outcome === 'accepted';
}

function renderReady() {
  top('');
  const name = E.CLUB.name;
  const canNotif = pushSupported() && !notifState() && !iosSafari();
  const install = needInstall();
  if (install) installStep = true;
  const steps = (installStep ? 1 : 0) + (canNotif ? 1 : 0);
  const stepNo = install ? 1 : steps;
  const stepLbl = steps > 1 ? `<span class="step">${tx('Step {0} of {1}', stepNo, steps)}</span>` : '';
  let q;
  if (installed) q = `<b>${tx('Matchday is installed')}</b>
      <small>${tx('Open it from the Matchday icon on your home screen. You can turn on notifications there.')}</small>
      <div class="ready-l"><button data-act="ready-browser">${tx('Continue in the browser')}</button><a href="#/klub">${tx('Change club')}</a></div>`;
  else if (install && installEvt) q = `${stepLbl}<b>${tx('Install Matchday on this phone')}</b>
      <small>${tx('It opens from your home screen like a regular app, and notifications arrive more reliably.')}</small>
      <button class="btn big light" data-act="ready-install">${DL_ICON}${tx('Install app')}</button>
      <div class="ready-l"><button data-act="ready-skip">${tx('Skip')}</button><a href="#/klub">${tx('Change club')}</a></div>`;
  else if (install) q = `${stepLbl}<b>${tx('Add Matchday to your Home Screen')}</b>
      <small>${tx('On iPhone this is required for notifications. Tap {0} Share in Safari, then Add to Home Screen.', `<svg class="i ios-share" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1"/></svg>`)}</small>
      <button class="btn big light" data-act="ready-skip">${tx('Done')}</button>
      <div class="ready-l"><button data-act="ready-skip">${tx('Skip')}</button><a href="#/klub">${tx('Change club')}</a></div>`;
  else if (canNotif && markAsked()) q = `${stepLbl}<b>${tx('Get notified at kick-off and for every goal?')}</b><small>${tx('You can change this any time in Settings.')}</small>
      <button class="btn big light" data-act="ready-notif">${tx('Turn on notifications')}</button>
      <div class="ready-l"><a href="#/">${tx('Not now')}</a><a href="#/klub">${tx('Change club')}</a></div>`;
  else { location.replace('#/'); return; }   // tidak ada yang perlu ditanyakan: langsung ke Beranda
  view(`<section class="ready">
      <div class="scarf" aria-hidden="true"><i></i></div>
      <div class="ready-b">
        <h1 class="ob-t xxl" style="font-size:${Math.min(6, Math.max(2.75, 17 / Math.max(name.length, 1) * 1.9)).toFixed(2)}rem">${esc(name)}</h1>
        <p>${tx('Matchday now uses the colours of {0}.', esc(E.CLUB.full || name))}</p>
        <div class="ready-q">${q}</div>
      </div>
    </section>`);
}

// ---------- pengaturan ----------
function renderSettings() {
  syncNotif().then(ok => { if (ok && route().r === 'setelan') renderSettings(); });
  top(`<a class="back" href="#/" data-act="back" aria-label="${tx('Back')}">${icon('i-back')}</a><h1 class="sm">${tx('Settings')}</h1>`);
  const ics = icsUrl();
  view(`${installEvt && !isStandalone() ? `<section class="card list install-c"><button class="row pick" data-act="install">${DL_ICON}<span class="grow"><b>${tx('Install app')}</b><small>${tx('Open Matchday from your home screen, no browser bar')}</small></span><span class="link">${tx('Install')}</span></button></section>` : ''}
    <h3 class="month">${tx('Club')}</h3>
    <section class="card list"><a class="row pick" href="#/klub">${crest(E.CLUB, 34)}<span class="grow"><b>${esc(E.CLUB.full || E.CLUB.name)}</b><small>${esc(([dom(), ...Object.keys(E.COMPS).filter(l => l !== dom() && l !== 'club.friendly' && (M || []).some(m => m.league === l))]).map(SHORT).join(' · '))}</small></span><span class="link">${tx('Change')}</span></a></section>
    <h3 class="month">${tx('Also following')}</h3>
    <section class="card list">${follows().map(c => `<div class="row">${crest(c, 30)}<span class="grow"><b>${esc(c.full || c.name)}</b><small>${esc(E.compName(c.league) || '')}</small></span><button class="icon-btn sm" data-act="unfollow" data-id="${esc(c.id)}" aria-label="${tx('Stop following {0}', esc(c.name))}">${icon('i-x')}</button></div>`).join('')}
      ${follows().length < FOLLOW_MAX ? `<a class="row pick" href="#/ikuti">${icon('i-plus')}<span class="grow"><b>${tx('Follow another club')}</b><small>${tx('Get its notifications and see its fixtures')}</small></span>${icon('i-right', 'chev')}</a>` : `<p class="row-note">${tx('You follow the maximum of {0} other clubs. Remove one to add another.', FOLLOW_MAX)}</p>`}</section>
    ${notifSection()}
    <h3 class="month">${tx('Appearance')}</h3>
    <section class="card list">
      ${prefRow('theme', tx('Theme'), THEME_OPTS().find(([k]) => k === getTheme())[1])}
      ${prefRow('tz', tx('Time zone'), TZ_OPTS().find(([k]) => k === TZ_PREF)[1])}
      ${prefRow('lang', tx('Language'), LANG_OPTS().find(([k]) => k === LANG_PREF)[1])}
    </section>
    <h3 class="month">${tx('Watch')}</h3>
    <section class="card list"><button class="row pick" data-act="set-watch">${icon('i-play')}<span class="grow"><b>${tx('Streaming link')}</b><small>${getWatch() ? esc(getWatch()) : tx('Shown as a "Watch" button when a match is about to start')}</small></span><span class="link">${getWatch() ? tx('Edit') : tx('Add')}</span></button></section>
    <h3 class="month">${tx('Calendar')}</h3>
    <section class="card list">${ics ? `<button class="row pick" data-act="copy-ics">${icon('i-copy')}<span class="grow"><b>${tx('Copy calendar link')}</b><small>${tx('Auto-updating subscription')}</small></span></button>` : ''}
      <button class="row pick" data-act="dl-ics">${icon('i-plus-cal')}<span class="grow"><b>${tx('Save fixtures as .ics')}</b><small>${tx('One-time import into any calendar app')}</small></span></button></section>
    <h3 class="month">${tx('Feedback & support')}</h3>
    <section class="card list support-r">${PUSH_API ? `<button class="row pick" data-act="feedback">${icon('i-chat')}<span class="grow"><b>${tx('Send feedback')}</b><small>${tx('Ideas, bugs, or anything else')}</small></span>${icon('i-right', 'chev')}</button>` : ''}${donateRow()}</section>
    <p class="note">v${VERSION}. ${tx('Data from ESPN, unofficial.')}</p>`);
}

function donateRow() {
  return DONATE.url
    ? `<a class="row pick" href="${esc(DONATE.url)}" target="_blank" rel="noopener">${icon('i-heart')}<span class="grow"><b>${tx('Support Matchday')}</b></span><span class="link">${esc(DONATE.via)}</span></a>`
    : `<div class="row pick">${icon('i-heart')}<span class="grow"><b>${tx('Support Matchday')}</b></span><span class="soon">${tx('Coming soon')}</span></div>`;
}
const donateLink = () => DONATE.url
  ? `<a class="donate-l" href="${esc(DONATE.url)}" target="_blank" rel="noopener">${icon('i-heart')}${tx('Support Matchday')}</a>`
  : `<button class="donate-l" data-act="donate-soon">${icon('i-heart')}${tx('Support Matchday')}</button>`;

const THEME_OPTS = () => [['system', tx('Auto (follow phone)')], ['light', tx('Light')], ['dark', tx('Dark')]];
const TZ_OPTS = () => [['auto', tx('Auto (follow phone)')], ['Asia/Jakarta', 'WIB'], ['Asia/Makassar', 'WITA'], ['Asia/Jayapura', 'WIT']];
const LANG_OPTS = () => [['auto', tx('Auto (follow phone)')], ['id', 'Bahasa Indonesia'], ['en', 'English']];
const shortAuto = v => (v === tx('Auto (follow phone)') ? tx('Auto') : v);
const prefRow = (k, label, val) => `<button class="row pick" data-act="pref-sheet" data-k="${k}"><span class="grow"><b>${label}</b></span><span class="val">${esc(shortAuto(val))}</span>${icon('i-right', 'chev')}</button>`;
const hh = h => `${String(Number(h) || 0).padStart(2, '0')}.00`;
function notifSection() {
  if (!PUSH_API) return '';
  const st = notifState();
  let body;
  if (!pushSupported()) {
    body = `<div class="row"><span class="grow"><b>${tx('Not available here')}</b><small>${isIOS() && !isStandalone() ? tx('On iPhone, first add Matchday to your Home Screen (Share → Add to Home Screen), then open it from there.') : tx('This browser does not support push notifications.')}</small></span></div>`;
  } else if (!st) {
    body = `<button class="row pick" data-act="notif-on">${icon('i-bell')}<span class="grow"><b>${tx('Turn on notifications')}</b><small>${tx('Goals, line-ups, kick-off and full time for {0}', esc([short(), ...follows().map(c => c.name)].join(', ')))}</small></span><span class="link">${tx('Turn on')}</span></button>`;
  } else {
    const on = NOTIF_TYPES.filter(([k]) => st.prefs[k]).length;
    body = `<button class="row pick" data-act="notif-off"><span class="grow"><b>${tx('Notifications')}</b><small>${tx('On for {0}', esc([short(), ...follows().map(c => c.name)].join(', ')))}</small></span><span class="sw on" role="switch" aria-checked="true" aria-label="${tx('Turn off notifications')}"></span></button>
      <button class="row pick" data-act="notif-kinds"><span class="grow"><b>${tx('What to notify')}</b><small>${tx('{0} of {1} on', on, NOTIF_TYPES.length)}</small></span>${icon('i-right', 'chev')}</button>
      <button class="row pick" data-act="quiet-time"><span class="grow"><b>${tx('Quiet hours')}</b><small>${tx('No sound, except goals')}</small></span><span class="val">${st.prefs.quiet ? `${hh(st.prefs.qFrom)}–${hh(st.prefs.qTo)}` : tx('Off')}</span>${icon('i-right', 'chev')}</button>
      <button class="row pick" data-act="notif-test"><span class="grow"><b>${tx('Send a test notification')}</b></span></button>`;
  }
  return `<h3 class="month">${tx('Notifications')}</h3><section class="card list">${body}</section>`;
}

// ---------- ekspor .ics (sekali impor) ----------
function downloadIcs() {
  if (!M || !M.length) { snack(tx('No fixtures loaded yet')); return; }
  const z = d => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const ics = s => String(s).replace(/\\/g, '\\\\').replace(/[;,]/g, c => '\\' + c).replace(/\n/g, '\\n');
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//matchday//EN', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${ics(short())} · Matchday`];
  const now = z(Date.now());
  M.filter(m => m.state !== 'post').forEach(m => {
    L.push('BEGIN:VEVENT', `UID:espn-${m.id}@matchday`, `DTSTAMP:${now}`);
    if (m.tbd) {
      const d = new Date(m.date), d2 = new Date(m.date + 864e5), f = x => x.toISOString().slice(0, 10).replace(/-/g, '');
      L.push(`DTSTART;VALUE=DATE:${f(d)}`, `DTEND;VALUE=DATE:${f(d2)}`);
    } else L.push(`DTSTART:${z(m.date)}`, `DTEND:${z(m.date + 115 * 60000)}`);
    L.push(`SUMMARY:⚽ ${ics(m.home.full || m.home.name)} vs ${ics(m.away.full || m.away.name)}${m.tbd ? ' (time TBC)' : ''}`,
      `DESCRIPTION:${ics(m.comp)}`);
    if (m.venue) L.push(`LOCATION:${ics(m.venue)}`);
    if (!m.tbd) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Kick-off in 1 hour', 'TRIGGER:-PT1H', 'END:VALARM');
    L.push('END:VEVENT');
  });
  L.push('END:VCALENDAR');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([L.join('\r\n') + '\r\n'], { type: 'text/calendar' }));
  a.download = `${short().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-matchday.ics`;
  document.body.appendChild(a); a.click(); a.remove();
  snack(tx('Calendar file saved'));
}

// ---------- event ----------
document.addEventListener('click', e => {
  const vw = e.target.closest('a[data-view]');
  if (vw) setView(vw.dataset.view);
  const rp = e.target.closest('a[data-replace]');
  if (rp) { e.preventDefault(); location.replace(rp.getAttribute('href')); return; }
  const t = e.target.closest('[data-tab],[data-league],[data-ssub],[data-lsub],[data-tsub],[data-dtab],[data-act],[data-sqpos],[data-pick-league]');
  if (!t) return;
  if (t.dataset.tab) { location.replace('#/jadwal' + (t.dataset.tab === 'hasil' ? '/hasil' : '')); return; }
  if (t.dataset.league) { location.replace('#/klasemen/' + t.dataset.league); return; }
  if (t.dataset.lsub) { const { a } = route(); location.replace(`#/liga/${a}/${t.dataset.lsub}`); return; }
  if (t.dataset.tsub) { const { a, b } = route(); location.replace(`#/tim/${a}/${b}/${t.dataset.tsub}`); return; }
  if (t.dataset.ssub) { const { a } = route(); location.replace(`#/klasemen/${a || dom()}/${t.dataset.ssub}`); return; }
  if (t.dataset.sqpos) { sqState.pos = t.dataset.sqpos; saveSq(); drawSquad(); return; }
  if (t.dataset.dtab) {
    detailTab = t.dataset.dtab;
    document.querySelectorAll('[data-dtab]').forEach(b => { const on = b.dataset.dtab === detailTab; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); });
    if (renderMatch.last) { $('dbody').innerHTML = detailBody(renderMatch.last); afterBody(renderMatch.last); }
    return;
  }
  const act = t.dataset.act;
  if (act === 'retry') { render({ fresh: true }); }
  if (act === 'share') { shareCard(); return; }
  if (act === 'notif-on') {
    snack(tx('Turning on…'));
    notifOn().then(() => { snack(tx('Notifications on')); renderSettings(); }).catch(err => snack(/denied/i.test(err.message) ? tx('Notifications are blocked in browser settings') : tx('Could not turn on: {0}', err.message)));
    return;
  }
  if (act === 'notif-off') { notifOff().then(() => { snack(tx('Notifications off')); renderSettings(); }); return; }
  if (act === 'notif-test') { const st = notifState(); st && pushPost('/test', { endpoint: st.endpoint }).then(() => snack(tx('Sent'))).catch(() => snack(tx('Could not send'))); return; }
  if (act === 'quiet-time') {
    const st = notifState(); if (!st) return;
    const hours = Array.from({ length: 24 }, (_, i) => i);
    const save = prefs => { E.safeSet(NOTIF_KEY, JSON.stringify({ ...st, prefs })); renderSettings(); notifOn(prefs).catch(() => snack(tx('Could not save, try again'))); };
    openSheet(tx('Quiet hours'), [['off', tx('Off'), !st.prefs.quiet], ['set', st.prefs.quiet ? `${hh(st.prefs.qFrom)}–${hh(st.prefs.qTo)}` : tx('Set the hours'), !!st.prefs.quiet]], v => {
      if (v === 'off') return save({ ...st.prefs, quiet: false });
      setTimeout(() => pickQuiet(st, hours, save), 220);
    });
    return;
  }
  if (act === 'unfollow') {
    saveFollows(follows().filter(c => c.id !== t.dataset.id)); FOLLOW_M = null; renderSettings();
    if (notifState()) notifOn().catch(() => {});
    return;
  }
  if (act === 'notif-pref') {
    const st = notifState(); if (!st) return;
    const prefs = { ...st.prefs, [t.dataset.k]: !st.prefs[t.dataset.k] };
    E.safeSet(NOTIF_KEY, JSON.stringify({ ...st, prefs }));
    renderSettings();
    notifOn(prefs).catch(() => snack(tx('Could not save, try again')));
    return;
  }
  if (act === 'toggle-follow') {
    const c = renderTeam.cur; if (!c) return;
    const fl = follows(), on = fl.some(x => x.id === String(c.id));
    if (!on && fl.length >= FOLLOW_MAX) { snack(tx('You follow the maximum of {0} other clubs. Remove one to add another.', FOLLOW_MAX)); return; }
    const ok = saveFollows(on ? fl.filter(x => x.id !== String(c.id)) : [...fl, { id: String(c.id), league: c.league, name: c.name, full: c.full || c.name, abbr: c.abbr, logo: c.logo }]);
    if (!ok) { snack(tx("Couldn't save. Your phone storage for this app is full.")); return; }
    FOLLOW_M = null; if (notifState()) notifOn().catch(() => {});
    snack(on ? tx('Stopped following {0}', c.full || c.name) : tx('Also following {0}', c.full || c.name)); render(); return;
  }
  if (act === 'make-club') {
    const c = renderTeam.cur; if (!c) return;
    useClub({ id: c.id, league: c.league, name: c.name, full: c.full || c.name, abbr: c.abbr, logo: c.logo, color: c.color, alt: c.alt });
    snack(tx('Following {0}', c.full || c.name)); location.hash = '#/'; render(); return;
  }
  if (act === 'view-club') {
    setView(t.dataset.id);
    // klasemen: kembali ke liga klub yang dipilih
    if (route().r === 'klasemen' && location.hash !== '#/klasemen') location.hash = '#/klasemen'; else render();
    return;
  }
  if (act === 'feedback') { openFeedback(); return; }
  if (act === 'share-lineup') { shareLineup(t.dataset.side); return; }
  if (act === 'share-table') { shareTable(); return; }
  if (act === 'set-tz') { try { localStorage.setItem('md_tz', t.dataset.tz); } catch { /* abaikan */ } location.reload(); return; }
  if (act === 'sq-sheet') {
    const k = t.dataset.k;
    openSheet(k === 'sort' ? tx('Sort by') : tx('Competition'), SQ.opts[k].map(([v, l]) => [v, l, sqState[k] === v]), v => { sqState[k] = v; saveSq(); drawSquad(); const b = document.querySelector(`[data-k="${k}"]`); b && b.focus(); });
    return;
  }
  if (act === 'comp-sheet') { openCompSheet(route().a || dom()); return; }
  if (act === 'watch') { e.preventDefault(); window.open(getWatch(), '_blank', 'noopener'); return; }
  if (act === 'set-watch') {
    const v = prompt(tx('Link to open when a match is on (e.g. https://www.vidio.com/live). Leave empty to remove.'), getWatch());
    if (v !== null) {
      const u = v.trim();
      if (u && !/^https?:\/\//i.test(u)) { snack(tx('Link must start with https://')); return; }
      try { u ? localStorage.setItem('md_watch', u) : localStorage.removeItem('md_watch'); } catch { /* abaikan */ }
      renderSettings();
    }
  }
  if (act === 'pref-sheet') {
    const k = t.dataset.k;
    if (k === 'theme') openSheet(tx('Theme'), THEME_OPTS().map(([v, l]) => [v, l, getTheme() === v]), v => { applyTheme(v); renderSettings(); });
    if (k === 'tz') openSheet(tx('Time zone'), TZ_OPTS().map(([v, l]) => [v, l, TZ_PREF === v]), v => { if (v === TZ_PREF) return; try { localStorage.setItem('md_tz', v); } catch { /* abaikan */ } location.reload(); });
    if (k === 'lang') openSheet(tx('Language'), LANG_OPTS().map(([v, l]) => [v, l, LANG_PREF === v]), v => { if (v !== LANG_PREF) { setLang(v); location.reload(); } });
    return;
  }
  if (act === 'notif-kinds') { openKinds(); return; }
  if (act === 'set-lang') { if (t.dataset.lang !== LANG_PREF) { setLang(t.dataset.lang); location.reload(); } return; }
  if (act === 'set-theme') { applyTheme(t.dataset.theme); renderSettings(); }
  if (act === 'theme') {
    const order = ['system', 'light', 'dark'];
    const next = order[(order.indexOf(getTheme()) + 1) % 3];
    applyTheme(next);
    t.outerHTML = themeBtn();
    snack(THEMES[next][1]);
  }
  if (act === 'back') { e.preventDefault(); if (history.length > 1 && sessionStorage.getItem('md_nav')) history.back(); else location.replace(t.dataset.fallback || '#/'); }
  if (act === 'copy-ics') {
    navigator.clipboard.writeText(icsUrl()).then(() => snack(tx('Calendar link copied')), () => snack(icsUrl()));
  }
  if (act === 'dl-ics') downloadIcs();
  if ('pickLeague' in t.dataset) { location.replace(pickBase() + (t.dataset.pickLeague ? '/' + t.dataset.pickLeague : '')); return; }
  if (act === 'sel') {
    const c = PICK.find(x => x.id === t.dataset.id) || recentClubs().find(x => x.id === t.dataset.id);
    if (!c) return;
    SEL = c;
    document.querySelectorAll('.crow').forEach(b => {
      const on = b.dataset.id === c.id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
      const ok = b.querySelector('.ok'); if (on && !ok) b.insertAdjacentHTML('beforeend', icon('i-check', 'ok')); if (!on && ok) ok.remove();
    });
    drawCta(); return;
  }
  if (act === 'pick-go') {
    if (!SEL) return;
    if (PICK_MODE === 'follow') {
      if (follows().length >= FOLLOW_MAX) { snack(tx('You follow the maximum of {0} other clubs. Remove one to add another.', FOLLOW_MAX)); return; }
      const c = SEL;
      const ok = saveFollows([...follows(), { id: String(c.id), league: c.league, name: c.name, full: c.full || c.name, abbr: c.abbr, logo: c.logo }])
        && follows().some(x => x.id === String(c.id));
      if (!ok) { snack(tx("Couldn't save. Your phone storage for this app is full.")); return; }
      SEL = null;
      try { sessionStorage.removeItem(PICK_LG_KEY); } catch { /* abaikan */ }
      if (notifState()) notifOn().catch(() => {});
      FOLLOW_M = null; snack(tx('Also following {0}', c.full || c.name));
      // kembali ke halaman asal; di Jadwal/Klasemen langsung tampilkan klub barunya
      const back = FOLLOW_BACK || '#/setelan'; FOLLOW_BACK = '';
      if (/^#\/(jadwal|klasemen)/.test(back)) setView(String(c.id));
      if (history.length > 1 && sessionStorage.getItem('md_nav') && back) history.back(); else location.replace(back);
      return;
    }
    if (club && SEL.id === club.id) { location.replace('#/'); return; }
    const first = !club, c = SEL;
    useClub(c); SEL = null;
    try { sessionStorage.removeItem(PICK_LG_KEY); } catch { /* abaikan */ }
    if (!first) snack(tx('Following {0}', c.full || c.name));
    location.replace(first ? '#/siap' : '#/'); return;
  }
  if (act === 'ready-install') {
    t.disabled = true;
    doInstall().then(ok => { if (ok) installed = true; else installSkipped = true; renderReady(); });
    return;
  }
  if (act === 'donate-soon') { snack(tx('Donations are coming soon.')); return; }
  if (act === 'ready-skip') { installSkipped = true; renderReady(); return; }
  if (act === 'ready-browser') { installed = false; installSkipped = true; renderReady(); return; }
  if (act === 'install') { doInstall().then(() => renderSettings()); return; }
  if (act === 'ready-notif') {
    t.disabled = true; t.textContent = tx('Turning on…');
    notifOn().then(() => { snack(tx('Notifications on')); location.replace('#/'); },
      err => { t.disabled = false; t.textContent = tx('Turn on notifications'); snack(tx('Could not turn on: {0}', err.message)); });
    return;
  }
});

window.addEventListener('hashchange', e => {
  try { sessionStorage.setItem('md_nav', '1'); } catch { /* abaikan */ }
  // ingat dari mana layar 'ikuti klub lain' dibuka
  const from = e.oldURL ? new URL(e.oldURL).hash : '';
  if (/^#\/ikuti/.test(location.hash) && !/^#\/ikuti/.test(from)) FOLLOW_BACK = from || '#/setelan';
  if (!route().r.startsWith('laga')) detailTab = 'momen';
  window.scrollTo(0, 0);
  render();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && club && !/^(klub|siap)$/.test(route().r)) render({ fresh: true });
});

// tanda 'masih ada tab di kanan/kiri' pada deretan tab yang bisa digeser
function segFade(root = document) {
  root.querySelectorAll('.seg.scroll').forEach(el => {
    const upd = () => { el.classList.toggle('more-r', el.scrollLeft + el.clientWidth < el.scrollWidth - 2); el.classList.toggle('more-l', el.scrollLeft > 2); };
    if (!el.dataset.fade) { el.dataset.fade = '1'; el.addEventListener('scroll', upd, { passive: true }); const on = el.querySelector('.on'); if (on && on.offsetLeft + on.offsetWidth > el.clientWidth) el.scrollLeft = on.offsetLeft - 24; }
    upd();
  });
}
new MutationObserver(() => segFade()).observe(document.getElementById('view'), { childList: true, subtree: true });

// ---------- mulai ----------
if (club) setTimeout(() => syncNotif(), 1500);
// tampil instan dari data tersimpan, lalu perbarui diam-diam; layar digambar ulang hanya kalau ada yang berubah
(club ? loadMatches(false, true) : Promise.resolve()).then(() => render()).then(() => {
  if (!club || Date.now() - E.netAt < 10000) return;   // baru saja dari jaringan: tidak perlu diulang
  const before = sigOf(M);
  loadMatches(true).then(() => { if (sigOf(M) !== before && /^(home|jadwal)$/.test(route().r)) render(); });
});

// bahasa: atribut <html lang> & label navigasi bawah (HTML statis)
document.documentElement.lang = LANG;
if (LANG === 'id') {
  const NAV = { home: 'Beranda', jadwal: 'Jadwal', klasemen: 'Klasemen', skuad: 'Skuad', jelajah: 'Jelajah' };
  document.querySelectorAll('.nav a[data-r]').forEach(a => { const sp = a.querySelector('span'); if (sp && NAV[a.dataset.r]) sp.textContent = NAV[a.dataset.r]; });
}

// penanda offline (data terakhir yang tersimpan tetap ditampilkan)
{
  const bar = document.createElement('div');
  bar.className = 'offline-bar'; bar.setAttribute('role', 'status');
  bar.textContent = tx('Offline · showing saved data');
  document.body.appendChild(bar);
  const upd = () => document.body.classList.toggle('offline', navigator.onLine === false);
  addEventListener('online', () => { upd(); render({ fresh: true }); });
  addEventListener('offline', upd);
  upd();
}

if ('serviceWorker' in navigator) {
  // versi baru aktif (SW memakai skipWaiting + clients.claim): muat ulang sekali supaya langsung terpakai
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true; location.reload();
  });
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(reg => {
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      w && w.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) snack(tx('Updating…'));
      });
    });
  }).catch(() => {});
}
console.log('Matchday v' + VERSION);
