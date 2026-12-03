// Satu-satunya tempat yang tahu bentuk data ESPN (API publik tidak resmi).
// Kalau ESPN mengubah format, perbaiki di file ini saja.

// Path relatif terhadap host; host dicoba berurutan. site.api.espn.com diblokir sebagian
// browser (anti-pelacak), site.web.api.espn.com tidak.
const HOSTS = ['https://site.web.api.espn.com', 'https://site.api.espn.com'];
let hostIdx = 0;
export let netAt = 0;   // kapan terakhir data diambil dari jaringan
const BASE = '/apis/site/v2/sports/soccer';
const BASE2 = '/apis/v2/sports/soccer';
const hex = c => (/^[0-9a-f]{6}$/i.test(c || '') ? c.toLowerCase() : '');

// ---------- klub & kompetisi ----------
// Liga yang bisa dipilih. cups: piala domestik; cont: kompetisi antarklub regional.
// Slug yang salah/tidak dipakai tim cukup gagal diam-diam (schedule kosong).
const UEFA = ['uefa.champions', 'uefa.europa', 'uefa.europa.conf'];
/** Nama kompetisi dari ESPN ('LALIGA', 'LaLiga', 'English Premier League', ...) diseragamkan ke nama Matchday. */
export function niceComp(name) {
  const key = x => String(x || '').toLowerCase().replace(/^(english|spanish|italian|german|french|dutch|portuguese|scottish|turkish|uefa)\s+/, '').replace(/[^a-z0-9]/g, '');
  const k = key(name);
  if (!k) return '';
  for (const l of LEAGUES) { if (key(l.name) === k) return l.name; for (const c of [...l.cups, ...(l.cont || [])]) { const n = compName(c); if (n && key(n) === k) return n; } }
  return name;
}
export const LEAGUES = [
  { id: 'eng.1', name: 'Premier League', country: 'England', cups: ['eng.fa', 'eng.league_cup', 'eng.charity'], cont: UEFA },
  { id: 'esp.1', name: 'La Liga', country: 'Spain', cups: ['esp.copa_del_rey', 'esp.super_cup'], cont: UEFA },
  { id: 'ita.1', name: 'Serie A', country: 'Italy', cups: ['ita.coppa_italia', 'ita.super_cup'], cont: UEFA },
  { id: 'ger.1', name: 'Bundesliga', country: 'Germany', cups: ['ger.dfb_pokal', 'ger.super_cup'], cont: UEFA },
  { id: 'fra.1', name: 'Ligue 1', country: 'France', cups: ['fra.coupe_de_france', 'fra.super_cup'], cont: UEFA },
  { id: 'ned.1', name: 'Eredivisie', country: 'Netherlands', cups: ['ned.cup'], cont: UEFA },
  { id: 'por.1', name: 'Liga Portugal', country: 'Portugal', cups: ['por.taca.portugal'], cont: UEFA },
  { id: 'sco.1', name: 'Premiership', country: 'Scotland', cups: ['sco.tennents', 'sco.cis'], cont: UEFA },
  { id: 'tur.1', name: 'Süper Lig', country: 'Türkiye', cups: [], cont: UEFA },
  { id: 'eng.2', name: 'Championship', country: 'England', cups: ['eng.fa', 'eng.league_cup'], cont: [] },
  { id: 'idn.1', name: 'Super League', country: 'Indonesia', cups: [], cont: ['afc.champions', 'afc.cup'] },
  { id: 'ksa.1', name: 'Saudi Pro League', country: 'Saudi Arabia', cups: ['ksa.kings.cup'], cont: ['afc.champions'] },
  { id: 'usa.1', name: 'MLS', country: 'USA', cups: ['usa.open'], cont: ['concacaf.champions', 'concacaf.leagues.cup'] },
  { id: 'bra.1', name: 'Brasileirão', country: 'Brazil', cups: ['bra.copa_do_brazil'], cont: ['conmebol.libertadores', 'conmebol.sudamericana'] },
  { id: 'arg.1', name: 'Liga Profesional', country: 'Argentina', cups: [], cont: ['conmebol.libertadores', 'conmebol.sudamericana'] }
];
const NAMES = {
  'eng.fa': ['FA Cup', 'FA Cup'], 'eng.league_cup': ['EFL Cup', 'EFL Cup'], 'eng.charity': ['Community Shield', 'Shield'],
  'esp.copa_del_rey': ['Copa del Rey', 'Copa'], 'esp.super_cup': ['Supercopa', 'Supercopa'],
  'ita.coppa_italia': ['Coppa Italia', 'Coppa'], 'ita.super_cup': ['Supercoppa', 'Supercoppa'],
  'ger.dfb_pokal': ['DFB-Pokal', 'Pokal'], 'ger.super_cup': ['Supercup', 'Supercup'],
  'fra.coupe_de_france': ['Coupe de France', 'Coupe'], 'fra.super_cup': ['Trophée des Champions', 'TdC'],
  'ned.cup': ['KNVB Cup', 'KNVB'], 'por.taca.portugal': ['Taça de Portugal', 'Taça'],
  'sco.tennents': ['Scottish Cup', 'Cup'], 'sco.cis': ['League Cup', 'League Cup'],
  'ksa.kings.cup': ["King's Cup", "King's Cup"], 'usa.open': ['US Open Cup', 'Open Cup'], 'bra.copa_do_brazil': ['Copa do Brasil', 'Copa'],
  'uefa.champions': ['Champions League', 'UCL'], 'uefa.europa': ['Europa League', 'UEL'], 'uefa.europa.conf': ['Conference League', 'UECL'],
  'afc.champions': ['AFC Champions League', 'ACL'], 'afc.cup': ['AFC Champions League Two', 'ACL2'],
  'concacaf.champions': ['Concacaf Champions Cup', 'CCC'], 'concacaf.leagues.cup': ['Leagues Cup', 'Leagues Cup'],
  'conmebol.libertadores': ['Libertadores', 'Libertadores'], 'conmebol.sudamericana': ['Sudamericana', 'Sudamericana'],
  'club.friendly': ['Friendly', 'Friendly']
};
LEAGUES.forEach(l => { NAMES[l.id] = [l.name, l.name]; });
// kompetisi yang punya tabel klasemen
export const hasTable = l => LEAGUES.some(x => x.id === l) || /^(uefa\.(champions|europa|europa\.conf)|afc\.|conmebol\.)/.test(l);
export const compName = l => (NAMES[l] || [])[0] || '';
export const compShort = l => (NAMES[l] || [])[1] || compName(l);

// Klub aktif. Default Barça (pengguna lama tidak perlu memilih ulang).
export const DEFAULT_CLUB = { id: '83', league: 'esp.1', name: 'Barcelona', full: 'FC Barcelona', abbr: 'BAR', logo: 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png', color: 'a50044', alt: '004d98' };
export let TEAM = DEFAULT_CLUB.id;
export let CLUB = DEFAULT_CLUB;
export let COMPS = {};
export let TEAM_INFO = null;   // warna & logo dari data jadwal (dipakai kalau pilihan klub belum punya warna)
// semua kompetisi yang mungkin diikuti klub dari liga domestik ini
export const compsFor = league => {
  const lg = LEAGUES.find(l => l.id === league);
  return lg ? [league, ...lg.cups, ...lg.cont, 'club.friendly'] : [league];
};
export const isDomestic = l => LEAGUES.some(x => x.id === l);
export const cupsOf = league => ((LEAGUES.find(l => l.id === league) || {}).cups || []);
export function setClub(c) {
  CLUB = c; TEAM = String(c.id); TEAM_INFO = null;
  COMPS = Object.fromEntries(compsFor(c.league).map(l => [l, compName(l) || l]));
}
setClub(DEFAULT_CLUB);

// ---------- fetch + cache lokal ----------
const LS = 'md:';
const BREAKS = { STATUS_HALFTIME: 'HT', STATUS_HALFTIME_ET: 'HTET', STATUS_END_OF_REGULATION: 'END90', STATUS_END_OF_EXTRATIME: 'ENDET', STATUS_SHOOTOUT: 'PENS' };
function cacheGet(url) {
  try { const v = JSON.parse(localStorage.getItem(LS + url)); return v || null; } catch { return null; }
}
// Penyimpanan HP terbatas (±5 MB). Cache ESPN dibuang mulai dari yang tertua bila penuh,
// supaya data penting (klub, notifikasi, klub yang diikuti) tetap bisa disimpan.
export function pruneCache(fraction = 0.5) {
  const keys = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(LS)) keys.push(k); }
  const aged = keys.map(k => { let t = 0; try { t = JSON.parse(localStorage.getItem(k)).t || 0; } catch { /* rusak: buang dulu */ } return [k, t]; }).sort((a, b) => a[1] - b[1]);
  aged.slice(0, Math.max(1, Math.ceil(aged.length * fraction))).forEach(([k]) => localStorage.removeItem(k));
  return aged.length;
}
/** Simpan dengan aman: kalau penuh, kosongkan cache lalu coba lagi. Mengembalikan true bila tersimpan. */
export function safeSet(key, value) {
  for (let i = 0; i < 4; i++) {
    try { localStorage.setItem(key, value); return true; }
    catch { if (!pruneCache(i < 3 ? 0.5 : 1)) break; }
  }
  return false;
}
function cachePut(url, data) {
  const v = JSON.stringify({ t: Date.now(), data });
  if (v.length > 400000) return;        // jangan simpan respons raksasa
  try { localStorage.setItem(LS + url, v); } catch { try { pruneCache(0.5); localStorage.setItem(LS + url, v); } catch { /* tetap penuh: lewati */ } }
}

// maxAge: pakai cache tanpa jaringan kalau masih lebih muda dari ini (ms)
async function fetchJson(url) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(timer); }
}

async function get(path, maxAge = 0) {
  const c = cacheGet(path);
  if (c && maxAge && Date.now() - c.t < maxAge) return c.data;
  let err;
  for (let k = 0; k < HOSTS.length; k++) {
    const i = (hostIdx + k) % HOSTS.length;
    try {
      const data = await fetchJson(HOSTS[i] + path);
      hostIdx = i; netAt = Date.now();
      cachePut(path, data);
      return data;
    } catch (e) { err = e; }
  }
  if (c) return c.data;           // offline / ESPN error: pakai data terakhir
  throw err;
}

// ---------- normalisasi ----------
const scoreOf = s => (s == null ? null : typeof s === 'object' ? (s.displayValue ?? s.value) : s);
const logoOf = t => (t && (t.logo || (t.logos && t.logos[0] && t.logos[0].href))) || '';

function side(c) {
  const t = c.team || {};
  const sc = scoreOf(c.score);
  return {
    id: String(t.id || c.id),
    name: t.shortDisplayName || t.displayName || t.name || '',
    full: t.displayName || t.name || '',
    abbr: t.abbreviation || '',
    logo: logoOf(t),
    score: sc === null || sc === undefined || sc === '' ? null : Number(sc),
    pens: c.shootoutScore != null ? Number(scoreOf(c.shootoutScore)) : null,
    winner: !!c.winner
  };
}

export function normEvent(e, league, tid = TEAM) {
  const c = (e.competitions && e.competitions[0]) || e;
  const st = (c.status || e.status || {}).type || {};
  const cs = c.competitors || [];
  const home = side(cs.find(x => x.homeAway === 'home') || cs[0] || {});
  const away = side(cs.find(x => x.homeAway === 'away') || cs[1] || {});
  const us = home.id === tid ? 'home' : away.id === tid ? 'away' : '';
  const state = st.state || 'pre';
  let result = null;
  if (us && state === 'post' && home.score != null && away.score != null) {
    const a = us === 'home' ? home : away, b = us === 'home' ? away : home;
    if (a.score !== b.score) result = a.score > b.score ? 'W' : 'L';
    else if (a.pens != null && b.pens != null && a.pens !== b.pens) result = a.pens > b.pens ? 'W' : 'L';
    else result = a.winner ? 'W' : b.winner ? 'L' : 'D';
  }
  const tbd = e.timeValid === false || c.timeValid === false || /TBD/i.test(st.shortDetail || '');
  return {
    id: String(e.id), league, comp: COMPS[league] || compName(league) || (e.league && e.league.name) || '',
    date: Date.parse(e.date || c.date), tbd, state,
    status: st.name || '', detail: st.shortDetail || st.detail || '',
    // saat jeda, jam ESPN masih menunjukkan menit (mis. 45'+2'); ganti dengan kode jeda
    clock: BREAKS[st.name] || (c.status || e.status || {}).displayClock || '',
    home, away, us, result,
    venue: (c.venue && c.venue.fullName) || ''
  };
}

// ---------- jadwal & hasil semua kompetisi ----------
// stale: pakai data tersimpan berapa pun umurnya (tampil instan), lalu app memperbarui di belakang
export async function matches(fresh, stale) {
  const age = fresh ? 0 : stale ? Infinity : 5 * 60 * 1000;
  const jobs = [];
  Object.keys(COMPS).forEach(l => {
    jobs.push(get(`${BASE}/${l}/teams/${TEAM}/schedule?fixture=true`, age).then(d => [l, d]).catch(() => [l, null]));
    jobs.push(get(`${BASE}/${l}/teams/${TEAM}/schedule`, age).then(d => {
      if (l === CLUB.league && d && d.team) {
        const t = d.team;
        TEAM_INFO = { color: hex(t.color), alt: hex(t.alternateColor), logo: logoOf(t) };
      }
      return [l, d];
    }).catch(() => [l, null]));
  });
  const all = new Map();
  let ok = 0;
  (await Promise.all(jobs)).forEach(([l, d]) => {
    if (!d) return;
    ok++;
    (d.events || []).forEach(e => {
      const m = normEvent(e, l);
      if (!isNaN(m.date)) all.set(m.id, m);
    });
  });
  if (!ok) throw new Error('Could not load data');
  return [...all.values()].sort((a, b) => a.date - b.date);
}

// ---------- detail laga ----------
const EVENT_KIND = [
  [/own goal/i, 'og'], [/penalty - scored/i, 'pen'], [/penalty - missed|penalty - saved/i, 'penmiss'],
  [/goal/i, 'goal'], [/red card/i, 'red'], [/yellow card/i, 'yellow'], [/substitution/i, 'sub'], [/var/i, 'var']
];

// cadangan kalau komentar tidak membawa jenis kejadian
const textKind = t => (/^own goal/i.test(t) ? 'og' : /^goal!/i.test(t) ? 'goal' : /^penalty (missed|saved)/i.test(t) ? 'penmiss'
  : /second yellow|red card/i.test(t) ? 'red' : /yellow card/i.test(t) ? 'yellow' : /^substitution/i.test(t) ? 'sub' : /^var /i.test(t) ? 'var' : '');

export async function summary(league, id, fresh) {
  const d = await get(`${BASE}/${league}/summary?event=${id}`, fresh ? 0 : 20000);
  const hc = (d.header && d.header.competitions && d.header.competitions[0]) || {};
  const m = normEvent({ id, date: hc.date, competitions: [hc], timeValid: hc.timeValid }, league);
  const ids = { [m.home.id]: 'home', [m.away.id]: 'away' };

  const events = (d.keyEvents || []).map(k => {
    const text = (k.type && k.type.text) || '';
    const kind = (EVENT_KIND.find(([re]) => re.test(text)) || [])[1];
    if (!kind) return null;
    const ps = (k.participants || []).map(p => p.athlete && p.athlete.displayName).filter(Boolean);
    return {
      kind, min: (k.clock && k.clock.displayValue) || '', side: ids[k.team && String(k.team.id)] || 'home',
      who: ps[0] || k.shortText || text, extra: ps[1] || '', shootout: !!k.shootout
    };
  }).filter(Boolean);

  const lineups = (d.rosters || []).map(r => ({
    side: ids[String(r.team && r.team.id)] || (r.homeAway === 'home' ? 'home' : 'away'),
    formation: r.formation || '',
    players: (r.roster || []).map(p => {
      const st = Object.fromEntries((p.stats || []).map(x => [x.name, Number(x.value ?? x.displayValue) || 0]));
      const subAt = ((p.plays || []).find(x => x.substitution) || {}).clock;
      return {
        id: String((p.athlete && p.athlete.id) || ''),
        name: (p.athlete && (p.athlete.displayName || p.athlete.fullName)) || '',
        short: (p.athlete && (p.athlete.lastName || p.athlete.shortName || p.athlete.displayName)) || '',
        num: p.jersey || '', pos: (p.position && p.position.abbreviation) || '',
        starter: !!p.starter, place: Number(p.formationPlace) || 99,
        inn: !!p.subbedIn, out: !!p.subbedOut, subMin: (subAt && subAt.displayValue) || '',
        goals: st.totalGoals || 0, assists: st.goalAssists || 0, yc: st.yellowCards || 0, rc: st.redCards || 0,
        og: st.ownGoals || 0, saves: st.saves || 0, shots: st.totalShots || 0
      };
    })
  })).filter(r => r.players.length);

  const statMap = t => Object.fromEntries((t.statistics || []).map(s => [s.name, s.displayValue]));
  const box = (d.boxscore && d.boxscore.teams) || [];
  const stats = {};
  box.forEach(t => { const s = ids[String(t.team && t.team.id)]; if (s) stats[s] = statMap(t); });

  const form = (d.lastFiveGames || []).map(t => ({
    side: ids[String(t.team && t.team.id)] || '',
    name: (t.team && t.team.displayName) || '',
    games: (t.events || []).slice().sort((a, b) => Date.parse(b.gameDate) - Date.parse(a.gameDate)).map(g => ({
      date: Date.parse(g.gameDate), res: g.gameResult || '', score: g.score || '',
      opp: (g.opponent && (g.opponent.displayName || g.opponent.abbreviation)) || '', at: g.atVs || 'vs',
      comp: niceComp(g.leagueAbbreviation || g.leagueName || '')
    }))
  })).filter(t => t.side);

  const commentary = (d.commentary || []).map(c => ({
    seq: Number(c.sequence) || 0, min: (c.time && c.time.displayValue) || '', text: c.text || '',
    kind: ((EVENT_KIND.find(([re]) => re.test((c.play && c.play.type && c.play.type.text) || '')) || [])[1]) || textKind(c.text || '')
  })).filter(c => c.text).sort((a, b) => b.seq - a.seq);

  // pertemuan kedua tim musim ini
  const series = (d.seasonseries || []).flatMap(x => x.events || []).map(e => {
    const cs = e.competitors || [];
    const h = cs.find(c => c.homeAway === 'home') || cs[0] || {}, a = cs.find(c => c.homeAway === 'away') || cs[1] || {};
    const st = e.statusType || (e.status && e.status.type) || {};
    return {
      id: String(e.id || ''), date: Date.parse(e.date), comp: niceComp(e.competitionName || ''), done: st.state === 'post' || !!st.completed,
      home: side(h), away: side(a)
    };
  }).filter(e => !isNaN(e.date) && e.id !== String(id)).sort((a, b) => b.date - a.date);

  const gi = d.gameInfo || {};
  return {
    match: m, events, lineups, stats, form, commentary, series, news: articles(d.news),
    venue: (gi.venue && gi.venue.fullName) || m.venue,
    city: (gi.venue && gi.venue.address && gi.venue.address.city) || '',
    attendance: gi.attendance || 0,
    referee: ((gi.officials || [])[0] || {}).fullName || ''
  };
}

// ---------- klasemen ----------
export async function standings(league, fresh) {
  const d = await get(`${BASE2}/${league}/standings`, fresh ? 0 : 10 * 60 * 1000);
  const groups = (d.children || [{ name: d.name, standings: d.standings }]).map(ch => ({
    name: ch.name || '',
    rows: ((ch.standings && ch.standings.entries) || []).map(e => {
      const s = Object.fromEntries((e.stats || []).map(x => [x.name, x.displayValue]));
      return {
        id: String(e.team.id), name: e.team.shortDisplayName || e.team.displayName, logo: logoOf(e.team),
        rank: Number(s.rank) || 0, played: s.gamesPlayed, w: s.wins, d: s.ties, l: s.losses,
        gd: s.pointDifferential, pts: Number(s.points) || 0,
        zone: e.note ? { color: e.note.color, label: e.note.description } : null
      };
    }).sort((a, b) => a.rank - b.rank)
  }));
  return groups;
}

// ---------- top skor liga ----------
export async function leaders(league, fresh) {
  const d = await get(`${BASE}/${league}/statistics`, fresh ? 0 : 30 * 60 * 1000);
  const pick = n => ((d.stats || []).find(s => s.name === n) || { leaders: [] }).leaders.slice(0, 15).map(l => {
    const a = l.athlete || {};
    const st = Object.fromEntries((a.statistics || []).map(s => [s.name, s.displayValue]));
    const team = a.team && typeof a.team === 'object' ? a.team : {};
    return {
      id: String(a.id || ''), name: a.displayName || '', team: team.abbreviation || team.displayName || '', teamId: String(team.id || ''),
      value: Number(l.value) || 0, apps: st.appearances || '', goals: st.totalGoals || '', assists: st.goalAssists || ''
    };
  });
  return { goals: pick('goalsLeaders'), assists: pick('assistsLeaders') };
}

// ---------- skuad ----------
// leagues: kompetisi yang statistiknya dijumlahkan. Hanya kirim kompetisi yang sudah dimainkan
// musim ini: roster kompetisi yang belum mulai (mis. Copa) berisi statistik musim lalu.
// Daftar pemain selalu dari roster liga domestik (skuad terkini).
export async function squad(fresh, leagues = [CLUB.league]) {
  const age = fresh ? 0 : 6 * 60 * 60 * 1000;
  const dom = CLUB.league;
  const base = await get(`${BASE}/${dom}/teams/${TEAM}/roster`, age);
  const extra = await Promise.all(leagues.filter(l => l !== dom).map(l =>
    get(`${BASE}/${l}/teams/${TEAM}/roster`, age).then(d => [l, d]).catch(() => [l, null])));
  const statsOf = a => {
    const cats = {};
    (((a.statistics || {}).splits || {}).categories || []).forEach(c => (c.stats || []).forEach(s => { cats[s.name] = s.displayValue; }));
    const n = k => (cats[k] == null || cats[k] === '' ? null : Number(cats[k]) || 0);
    return { apps: n('appearances') || 0, goals: n('totalGoals') || 0, assists: n('goalAssists') || 0, subs: n('subIns'),
      shots: n('totalShots'), sot: n('shotsOnTarget'), yc: n('yellowCards'), rc: n('redCards'), fc: n('foulsCommitted'), fs: n('foulsSuffered'),
      off: n('offsides'), saves: n('saves'), conc: n('goalsConceded'), faced: n('shotsFaced') };
  };
  const per = {};   // id pemain → { liga: stats }
  if (leagues.includes(dom)) (base.athletes || []).forEach(a => { (per[a.id] = per[a.id] || {})[dom] = statsOf(a); });
  extra.forEach(([l, d]) => d && (d.athletes || []).forEach(a => { (per[a.id] = per[a.id] || {})[l] = statsOf(a); }));
  return (base.athletes || []).map(a => {
    const by = per[a.id] || {};
    const sum = k => Object.values(by).reduce((t, s) => t + s[k], 0);
    return {
      id: String(a.id), name: a.displayName || a.fullName || '', num: a.jersey || '', age: a.age || '',
      pos: (a.position && a.position.abbreviation) || '', nat: (a.flag && a.flag.alt) || a.citizenship || '',
      cm: Number(a.height) ? Math.round(a.height * 2.54) : 0, kg: Number(a.weight) ? Math.round(a.weight * 0.4536) : 0, dob: a.dateOfBirth || '',
      apps: sum('apps'), goals: sum('goals'), assists: sum('assists'), by,
      injured: (a.injuries || []).length > 0
    };
  });
}

// ---------- daftar klub satu liga (untuk memilih klub) ----------
export async function teams(league) {
  let raw;
  try {
    const d = await get(`${BASE}/${league}/teams`, 7 * 24 * 3600 * 1000);
    raw = ((((d.sports || [])[0] || {}).leagues || [])[0] || {}).teams || [];
  } catch { raw = []; }
  // cadangan: endpoint /teams kadang diblokir browser (CORS). Ambil klub dari tabel klasemen.
  if (!raw.length) {
    const d = await get(`${BASE2}/${league}/standings`, 24 * 3600 * 1000);
    const groups = d.children && d.children.length ? d.children : [d];
    raw = groups.flatMap(g => ((g.standings || {}).entries || []).map(e => e.team || {}));
  }
  const seen = new Set();
  return raw.map(x => x.team || x).filter(t => t && t.id && !seen.has(String(t.id)) && seen.add(String(t.id))).map(t => ({
    id: String(t.id), league, name: t.shortDisplayName || t.displayName || t.name || '',
    full: t.displayName || t.name || '', abbr: t.abbreviation || '', logo: logoOf(t),
    color: hex(t.color), alt: hex(t.alternateColor)
  })).filter(t => t.id && t.name).sort((a, b) => a.name.localeCompare(b.name));
}

// ---------- berita ----------
function articles(n) {
  return (((n && n.articles) || n) || []).filter(a => a && a.headline).map(a => ({
    title: a.headline, text: a.description || '', date: Date.parse(a.published || a.lastModified) || 0,
    img: ((a.images || [])[0] || {}).url || '',
    url: (a.links && a.links.web && a.links.web.href) || '',
    teams: (a.categories || []).map(c => String(c.teamId || (c.team && c.team.id) || '')).filter(Boolean)
  })).filter(a => a.url);
}
export async function news(fresh) {
  const d = await get(`${BASE}/${CLUB.league}/news?team=${TEAM}&limit=12`, fresh ? 0 : 30 * 60 * 1000);
  const all = articles(d);
  // kalau ESPN mengabaikan ?team=, ambil yang ditandai untuk klub ini saja
  const mine = all.filter(a => a.teams.includes(TEAM));
  return (mine.length ? mine : all.filter(a => !a.teams.length || a.teams.includes(TEAM))).sort((a, b) => b.date - a.date);
}

// ---------- fase knockout / playoff ----------
// ESPN: scoreboard hanya menerima SATU tanggal (YYYYMMDD, waktu AS timur) atau satu bulan (YYYYMM).
// Data bulanan bisa basi (skor & tim TBD lama), jadi hanya dipakai untuk menemukan tanggal & pasangan;
// skor diambil dari data per tanggal.
// Liga domestik yang punya playoff (selain itu liga domestik tidak dicari knockout-nya)
export const PLAYOFF_LEAGUES = ['usa.1', 'eng.2', 'idn.1'];
const NON_KO = /^(regular-season|league-phase|league-stage|group-stage|groups?-|matchday|preseason|first-stage|apertura|clausura)/;
export const hasKnockout = l => l !== CLUB.league || PLAYOFF_LEAGUES.includes(l);

const mem = new Map();   // cache di memori untuk respons besar (jangan masuk localStorage)
async function getMem(path, maxAge) {
  const c = mem.get(path);
  if (c && Date.now() - c.t < maxAge) return c.data;
  for (const h of HOSTS) {
    try { const data = await fetchJson(h + path); mem.set(path, { t: Date.now(), data }); return data; } catch (e) { /* host berikut */ }
  }
  if (c) return c.data;
  throw new Error('ESPN unavailable');
}

const et = t => new Date(t - 5 * 3600000).toISOString().slice(0, 10).replace(/-/g, '');   // tanggal ESPN (≈ waktu AS timur)
const title = s => s.replace(/^(eastern|western)-conference-playoffs---/, (m, c) => (c === 'eastern' ? 'East' : 'West') + ' · ').replace(/---/g, ' – ').replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase())
  .replace(/\bRd\b/g, 'Round').replace(/\bOf\b/g, 'of').replace(/\bMls\b/g, 'MLS');

/** Info kompetisi: kalender babak (kalau ada label) & daftar tanggal laga. */
export async function compInfo(league) {
  const d = await getMem(`${BASE}/${league}/scoreboard`, 6 * 3600 * 1000);
  const lg = (d.leagues || [])[0] || {};
  const cal = lg.calendar || [];
  let rounds = [], dates = [];
  if (cal.length && typeof cal[0] === 'object') {
    const entries = cal.flatMap(c => (c.entries && c.entries.length ? c.entries : [c]));
    rounds = entries.map(x => ({ label: x.label || '', start: Date.parse(x.startDate), end: Date.parse(x.endDate) })).filter(x => !isNaN(x.start));
  } else dates = cal.map(Date.parse).filter(x => !isNaN(x));
  return { rounds, dates, season: (lg.season && lg.season.displayName) || '' };
}

function koSide(c) {
  const t = c.team || {};
  const sc = scoreOf(c.score), so = scoreOf(c.shootoutScore);
  const tbd = !t.id || /^TBD/i.test(t.displayName || t.name || '');
  return {
    id: tbd ? '' : String(t.id), name: tbd ? 'TBD' : (t.shortDisplayName || t.displayName || t.name || ''),
    abbr: t.abbreviation || '', logo: tbd ? '' : logoOf(t),
    score: sc === null || sc === undefined || sc === '' ? null : Number(sc),
    pens: so === null || so === undefined || so === '' ? null : Number(so), winner: c.winner === true
  };
}
function koGame(e) {
  const c = (e.competitions || [])[0] || {};
  const st = (c.status || e.status || {}).type || {};
  const cs = c.competitors || [];
  const leg = c.leg && c.leg.value;
  return {
    id: String(e.id), date: Date.parse(e.date || c.date), slug: (e.season && e.season.slug) || '',
    state: st.state || 'pre', detail: st.shortDetail || '', leg: leg || null,
    home: koSide(cs.find(x => x.homeAway === 'home') || cs[0] || {}),
    away: koSide(cs.find(x => x.homeAway === 'away') || cs[1] || {}),
    tbd: e.timeValid === false || c.timeValid === false
  };
}

/**
 * Babak knockout satu kompetisi: [{ label, start, ties: [{ a, b, games, agg, wins, bestOf, winner, done }] }]
 * a/b: tim (a = tuan rumah laga pertama). agg: [golA, golB] (dua leg). wins: [menangA, menangB] (best-of-3).
 */
export async function knockout(league, fresh) {
  const info = await compInfo(league).catch(() => ({ rounds: [], dates: [] }));
  const now = Date.now();
  const isKoLabel = l => !/league phase|regular|group|matchday/i.test(l);
  // jendela pencarian: dari awal babak knockout pertama (kalender berlabel) atau 75 hari lalu, s.d. 60 hari ke depan
  const koRounds = info.rounds.filter(r => isKoLabel(r.label));
  const from = koRounds.length ? Math.max(koRounds[0].start, now - 400 * 864e5) : now - 75 * 864e5;
  const to = now + 60 * 864e5;
  if (koRounds.length && koRounds[0].start > to) return { rounds: [], startsAt: koRounds[0].start, startsLabel: koRounds[0].label };
  const months = [];
  for (let d = new Date(from); d <= to; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    months.push(`${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
    if (months.length > 6) break;
  }
  const snap = await Promise.all(months.map(m => getMem(`${BASE}/${league}/scoreboard?dates=${m}&limit=500`, fresh ? 30 * 60 * 1000 : 3 * 3600 * 1000).catch(() => null)));
  const games = new Map();
  snap.forEach(d => d && (d.events || []).forEach(e => { const g = koGame(e); if (!NON_KO.test(g.slug) && !isNaN(g.date)) games.set(g.id, g); }));
  // skor segar: per tanggal untuk laga yang sudah/sedang dimainkan (≤ besok)
  const days = [...new Set([...games.values()].filter(g => g.date < now + 864e5).map(g => et(g.date)))];
  const fresher = await Promise.all(days.map(d => {
    const done = [...games.values()].every(g => et(g.date) !== d || g.state === 'post');
    const age = d < et(now - 2 * 864e5) ? 24 * 3600 * 1000 : fresh ? 0 : 2 * 60 * 1000;
    return getMem(`${BASE}/${league}/scoreboard?dates=${d}`, done && d < et(now - 2 * 864e5) ? 24 * 3600 * 1000 : age).catch(() => null);
  }));
  fresher.forEach(d => d && (d.events || []).forEach(e => { const g = koGame(e); if (!NON_KO.test(g.slug)) games.set(g.id, g); }));
  if (!games.size) {
    const next = koRounds.find(r => r.start > now);
    return { rounds: [], startsAt: next ? next.start : null, startsLabel: next ? next.label : '' };
  }

  // babak: label dari kalender (kalau tanggal masuk rentang babak berlabel), kalau tidak dari slug
  const labelOf = g => {
    const r = koRounds.find(x => g.date >= x.start && g.date < x.end);
    return r ? r.label.replace(/^Rd of/, 'Round of') : title(g.slug || 'Knockout');
  };
  const byRound = new Map();
  [...games.values()].sort((a, b) => a.date - b.date).forEach(g => {
    const key = (g.slug && !koRounds.length ? g.slug : labelOf(g)).toLowerCase().replace(/\s+/g, ' ').trim();
    if (!byRound.has(key)) byRound.set(key, { label: labelOf(g), start: g.date, games: [] });
    byRound.get(key).games.push(g);
  });
  const bestOf3 = (lg, slug) => lg === 'usa.1' && /round-one/.test(slug);
  const rounds = [...byRound.values()].map(r => {
    const ties = new Map();
    r.games.forEach(g => {
      const ids = [g.home.id, g.away.id];
      const key = ids.every(Boolean) ? ids.slice().sort().join('-') : 'g' + g.id;
      if (!ties.has(key)) ties.set(key, { a: g.home, b: g.away, games: [] });
      ties.get(key).games.push(g);
    });
    return {
      label: r.label, start: r.start,
      ties: [...ties.values()].map(t => {
        const A = t.a.id, gs = t.games;
        const sideOf = (g, id) => (g.home.id === id ? g.home : g.away);
        const played = gs.filter(g => g.state === 'post');
        const live = gs.some(g => g.state === 'in');
        const tie = { a: t.a, b: t.b, games: gs, agg: null, wins: null, bestOf: 0, winner: null, done: false, live };
        if (bestOf3(league, gs[0].slug)) {
          tie.bestOf = 3;
          const w = [0, 0];
          played.forEach(g => {
            const x = sideOf(g, A), y = g.home === x ? g.away : g.home;
            const aWon = x.winner || (x.score > y.score) || (x.score === y.score && x.pens != null && y.pens != null && x.pens > y.pens);
            const bWon = y.winner || (y.score > x.score) || (x.score === y.score && x.pens != null && y.pens != null && y.pens > x.pens);
            if (aWon) w[0]++; else if (bWon) w[1]++;
          });
          tie.wins = w;
          if (w[0] >= 2 || w[1] >= 2) { tie.winner = w[0] >= 2 ? A : t.b.id; tie.done = true; }
        } else if (A && t.b.id) {
          const agg = [0, 0];
          played.forEach(g => { const x = sideOf(g, A), y = g.home === x ? g.away : g.home; agg[0] += x.score || 0; agg[1] += y.score || 0; });
          if (gs.some(g => g.state !== 'pre')) tie.agg = gs.length > 1 ? agg : null;
          const all = played.length === gs.length && played.length > 0;
          if (all) {
            const last = played[played.length - 1], x = sideOf(last, A), y = last.home === x ? last.away : last.home;
            if (agg[0] !== agg[1]) tie.winner = agg[0] > agg[1] ? A : t.b.id;
            else if (x.pens != null && y.pens != null && x.pens !== y.pens) tie.winner = x.pens > y.pens ? A : t.b.id;
            else if (x.winner || y.winner) tie.winner = x.winner ? A : t.b.id;
            // dua leg tapi baru satu yang ada di data: belum selesai
            tie.done = !!tie.winner && !(gs.length === 1 && gs[0].leg === 1);
            if (!tie.done) tie.winner = null;
          }
        }
        tie.pens = (() => {
          const last = played[played.length - 1];
          if (!last || last.home.pens == null || last.away.pens == null) return null;
          const x = sideOf(last, A), y = last.home === x ? last.away : last.home;
          return [x.pens, y.pens];
        })();
        return tie;
      })
    };
  });
  return { rounds, startsAt: null, startsLabel: '' };
}

// ---------- jelajah: klub & liga lain ----------
/** Liga domestik sebuah klub (dari data ESPN), untuk klub yang dibuka dari kompetisi antarklub. */
export async function homeLeague(league, id) {
  if (isDomestic(league)) return league;
  try {
    const d = await get(`${BASE}/${league}/teams/${id}`, 7 * 24 * 3600 * 1000);
    const dl = (d.team && d.team.defaultLeague) || {};
    const slug = String(dl.slug || dl.midsizeName || '').toLowerCase();
    if (isDomestic(slug)) return slug;
  } catch { /* abaikan */ }
  return league;
}

/** Jadwal & hasil klub mana pun. team: { id, league } */
export async function matchesOf(team, fresh) {
  const age = fresh ? 0 : 5 * 60 * 1000;
  const tid = String(team.id);
  const comps = compsFor(team.league);
  let info = null;
  const jobs = comps.flatMap(l => ['?fixture=true', ''].map(q => get(`${BASE}/${l}/teams/${tid}/schedule${q}`, age).then(d => {
    if (d && d.team && !info) info = { name: d.team.shortDisplayName || d.team.displayName || '', full: d.team.displayName || '', abbr: d.team.abbreviation || '', logo: logoOf(d.team), color: hex(d.team.color), alt: hex(d.team.alternateColor) };
    return [l, d];
  }).catch(() => [l, null])));
  const all = new Map();
  let ok = 0;
  (await Promise.all(jobs)).forEach(([l, d]) => {
    if (!d) return;
    ok++;
    (d.events || []).forEach(e => { const m = normEvent(e, l, tid); if (!isNaN(m.date)) all.set(m.id, m); });
  });
  if (!ok) throw new Error('Could not load data');
  return { info, list: [...all.values()].sort((a, b) => a.date - b.date) };
}

/** Skuad sederhana klub mana pun. */
export async function rosterOf(league, id, fresh) {
  const d = await get(`${BASE}/${league}/teams/${id}/roster`, fresh ? 0 : 6 * 3600 * 1000);
  return (d.athletes || []).map(a => {
    const cats = {};
    (((a.statistics || {}).splits || {}).categories || []).forEach(c => (c.stats || []).forEach(x => { cats[x.name] = x.displayValue; }));
    return {
      id: String(a.id), name: a.displayName || '', num: a.jersey || '', age: a.age || '',
      pos: (a.position && a.position.abbreviation) || '', nat: (a.flag && a.flag.alt) || '',
      apps: Number(cats.appearances) || 0, goals: Number(cats.totalGoals) || 0, assists: Number(cats.goalAssists) || 0,
      injured: (a.injuries || []).length > 0
    };
  });
}

/** Pertemuan terakhir dua tim (sampai 6 musim ke belakang) di kompetisi yang diberikan.
 *  Jadwal musim lalu besar, jadi hanya hasil ringkasnya yang disimpan (3 hari). */
export async function h2h(comps, aId, bId) {
  const key = LS + `h2h:${aId}:${bId}:${comps.join(',')}`;
  try { const c = JSON.parse(localStorage.getItem(key)); if (c && Date.now() - c.t < 3 * 864e5) return c.data; } catch { /* abaikan */ }
  const y = new Date().getUTCFullYear();
  const years = [0, 1, 2, 3, 4, 5].map(k => y - k);
  const lists = await Promise.all(comps.flatMap(l => years.map(yr =>
    getMem(`${BASE}/${l}/teams/${aId}/schedule?season=${yr}`, 864e5).then(d => (d.events || []).map(e => normEvent(e, l, aId))).catch(() => []))));
  const seen = new Set();
  const data = lists.flat().filter(m => m.state === 'post' && (m.home.id === String(bId) || m.away.id === String(bId)) && !seen.has(m.id) && seen.add(m.id))
    .sort((a, b) => b.date - a.date).slice(0, 10)
    .map(m => ({ id: m.id, league: m.league, date: m.date, comp: m.comp, result: m.result,
      home: { id: m.home.id, name: m.home.name, score: m.home.score }, away: { id: m.away.id, name: m.away.name, score: m.away.score } }));
  try { localStorage.setItem(key, JSON.stringify({ t: Date.now(), data })); } catch { /* penuh: abaikan */ }
  return data;
}

/** Profil & statistik musim seorang pemain. */
export async function athlete(id) {
  const d = await get(`/apis/common/v3/sports/soccer/athletes/${id}`, 6 * 3600 * 1000);
  const a = d.athlete || d;
  const t = a.team || {};
  const ss = d.statsSummary || a.statsSummary || {};
  const inch = Number(a.height) || 0, lbs = Number(a.weight) || 0;
  return {
    id: String(a.id || id), name: a.displayName || a.fullName || '', num: a.jersey || '',
    pos: (a.position && (a.position.abbreviation || a.position.name)) || '', posName: (a.position && a.position.displayName) || '',
    age: a.age || '', dob: a.dateOfBirth || '', nat: a.citizenship || (a.flag && a.flag.alt) || '', flag: (a.flag && a.flag.href) || '',
    cm: inch ? Math.round(inch * 2.54) : 0, kg: lbs ? Math.round(lbs * 0.4536) : 0,
    team: t.id ? { id: String(t.id), name: t.displayName || t.name || '', logo: logoOf(t), abbr: t.abbreviation || '' } : null,
    statsTitle: ss.displayName || '',
    stats: (ss.statistics || []).map(x => ({ name: x.name, label: x.displayName || x.shortDisplayName || x.name, value: x.displayValue ?? String(x.value ?? '') })),
    injured: (a.injuries || []).length > 0
  };
}

/** Pemain yang tercatat cedera/absen di daftar skuad ESPN. */
export async function absences(league, teamId) {
  const d = await get(`${BASE}/${league}/teams/${teamId}/roster`, 6 * 3600 * 1000);
  return (d.athletes || []).filter(a => (a.injuries || []).length).map(a => {
    const j = a.injuries[0] || {};
    return { name: a.displayName || '', pos: (a.position && a.position.abbreviation) || '', status: j.status || (j.type && j.type.description) || '',
      detail: (j.details && (j.details.type || j.details.detail)) || j.longComment || j.shortComment || '' };
  });
}

/** Tanggal-tanggal laga sebuah kompetisi (YYYYMMDD waktu ESPN), urut. */
export async function matchDays(league) {
  const info = await compInfo(league);
  const etd = t => new Date(t - 5 * 3600000).toISOString().slice(0, 10).replace(/-/g, '');
  if (info.dates.length) return [...new Set(info.dates.map(t => etd(t + 12 * 3600000)))].sort();
  // kalender berlabel (piala/UEFA): ambil tanggal dari data bulanan sekitar sekarang
  const now = new Date();
  const months = [-1, 0, 1, 2].map(k => { const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + k, 1)); return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}`; });
  const snaps = await Promise.all(months.map(m => getMem(`${BASE}/${league}/scoreboard?dates=${m}&limit=500`, 3 * 3600 * 1000).catch(() => null)));
  const days = new Set();
  snaps.forEach(d => d && (d.events || []).forEach(e => { const t = Date.parse(e.date); if (!isNaN(t)) days.add(etd(t)); }));
  return [...days].sort();
}

/** Semua laga sebuah kompetisi pada satu tanggal (YYYYMMDD). */
export async function dayMatches(league, ymd, fresh) {
  const d = await get(`${BASE}/${league}/scoreboard?dates=${ymd}`, fresh ? 0 : 60 * 1000);
  return (d.events || []).map(e => normEvent(e, league, '')).filter(m => !isNaN(m.date)).sort((a, b) => a.date - b.date);
}
