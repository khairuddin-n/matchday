// Matchday push: menyimpan langganan notifikasi, memantau laga tiap menit, mengirim Web Push.
// Bonus: kalender .ics langsung untuk klub mana pun (/ics/<team>.ics?c=<kompetisi,...>).
import { sendPush } from './webpush.js';

const HOSTS = ['https://site.api.espn.com', 'https://site.web.api.espn.com'];
const ESPN_PATH = '/apis/site/v2/sports/soccer';
const HEADERS = { 'User-Agent': 'matchday-push/1.0 (+https://github.com/khairuddin-n/matchday)', Accept: 'application/json' };
const DEFAULT_PREFS = { reminder: true, lineup: true, kickoff: true, goals: true, red: true, penmiss: true, var: true, ht: false, ft: true,
  quiet: false, qFrom: 0, qTo: 6, tz: 'Asia/Jakarta', lang: 'en' };
// teks notifikasi per bahasa pengguna
const TXT = {
  en: { ko: m => `Kick-off in ${m} min`, kickoff: 'Kick-off', goal: s => `GOAL! ${s}`, scores: t => `${t} score`, dis: s => `Goal disallowed · ${s}`, corr: 'Score corrected',
    ht: 'Half-time', ft: 'Full time', red: t => `Red card · ${t}`, pm: t => `Penalty missed · ${t}`, lu: (t, f) => `${t} line-up${f ? ' (' + f + ')' : ''}`, test: n => `Notifications for ${n} are on ✅` },
  id: { ko: m => `Kick-off ${m} menit lagi`, kickoff: 'Kick-off', goal: s => `GOL! ${s}`, scores: t => `${t} mencetak gol`, dis: s => `Gol dianulir · ${s}`, corr: 'Skor dikoreksi',
    ht: 'Turun minum', ft: 'Laga selesai', red: t => `Kartu merah · ${t}`, pm: t => `Penalti gagal · ${t}`, lu: (t, f) => `Line-up ${t}${f ? ' (' + f + ')' : ''}`, test: n => `Notifikasi untuk ${n} sudah aktif ✅` }
};
const L = p => TXT[p && p.lang === 'id' ? 'id' : 'en'];
// jam lokal pelanggan untuk jam tenang
const hourIn = (tz, t) => { try { return Number(new Intl.DateTimeFormat('en-GB', { hour: '2-digit', hourCycle: 'h23', timeZone: tz }).format(t)); } catch { return new Date(t).getUTCHours() + 7; } };
const inQuiet = (p, t) => { if (!p.quiet) return false; const h = hourIn(p.tz, t) % 24, a = Number(p.qFrom) || 0, b = Number(p.qTo) || 0; return a <= b ? h >= a && h < b : h >= a || h < b; };
const teamsOf = s => String(s.team || '').split(',').filter(Boolean);
const COMP_RE = /^[a-z0-9_.]{2,40}$/;

// ---------- HTTP ----------
export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
    const cors = { 'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : (allowed[0] || '*'),
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' };
    const json = (d, s = 200) => new Response(JSON.stringify(d), { status: s, headers: { 'Content-Type': 'application/json', ...cors } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });

    try {
      if (url.pathname === '/vapid') return json({ key: env.VAPID_PUBLIC });

      if (url.pathname === '/subscribe' && req.method === 'POST') {
        const b = await req.json();
        const s = b.subscription || {};
        if (!/^https:\/\//.test(s.endpoint || '') || !s.keys || !s.keys.p256dh || !s.keys.auth) return json({ error: 'bad subscription' }, 400);
        // team: satu id atau beberapa (klub utama dulu), dipisah koma
        const team = String(b.team || '').split(',').filter(x => /^\d{1,8}$/.test(x)).slice(0, 9).join(','), comps = (b.comps || []).filter(c => COMP_RE.test(c)).slice(0, 48);
        if (!team || !comps.length) return json({ error: 'bad team' }, 400);
        const prefs = { ...DEFAULT_PREFS, ...(b.prefs || {}) };
        await env.DB.prepare(`INSERT INTO subs (endpoint, sub, team, comps, prefs, name, created) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)
          ON CONFLICT(endpoint) DO UPDATE SET sub = ?2, team = ?3, comps = ?4, prefs = ?5, name = ?6`)
          .bind(s.endpoint, JSON.stringify(s), team, comps.join(','), JSON.stringify(prefs), String(b.name || '').slice(0, 60), Date.now()).run();
        return json({ ok: true });
      }

      // masukan pengguna: disimpan di tabel feedback (baca lewat dasbor Cloudflare → D1)
      if (url.pathname === '/feedback' && req.method === 'POST') {
        const b = await req.json();
        const kind = ['idea', 'bug', 'other'].includes(b.kind) ? b.kind : 'other';
        const text = String(b.text || '').trim().slice(0, 2000);
        if (text.length < 3) return json({ error: 'empty' }, 400);
        const ip = req.headers.get('CF-Connecting-IP') || '';
        const who = ip ? [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('md-fb:' + ip)))].slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join('') : '';
        // batas sederhana: 5 masukan per jam per jaringan
        const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM feedback WHERE who = ?1 AND created > ?2').bind(who, Date.now() - 3600000).first();
        if (recent && recent.n >= 5) return json({ error: 'too many' }, 429);
        const meta = JSON.stringify({ v: String(b.v || '').slice(0, 12), club: String(b.club || '').slice(0, 60), lang: String(b.lang || '').slice(0, 5), ua: (req.headers.get('User-Agent') || '').slice(0, 160) });
        await env.DB.prepare('INSERT INTO feedback (kind, text, contact, meta, who, created) VALUES (?1, ?2, ?3, ?4, ?5, ?6)')
          .bind(kind, text, String(b.contact || '').trim().slice(0, 120), meta, who, Date.now()).run();
        return json({ ok: true });
      }

      if (url.pathname === '/unsubscribe' && req.method === 'POST') {
        const b = await req.json();
        await env.DB.prepare('DELETE FROM subs WHERE endpoint = ?1').bind(String(b.endpoint || '')).run();
        return json({ ok: true });
      }

      if (url.pathname === '/test' && req.method === 'POST') {
        const b = await req.json();
        const row = await env.DB.prepare('SELECT sub, name, prefs FROM subs WHERE endpoint = ?1').bind(String(b.endpoint || '')).first();
        if (!row) return json({ error: 'not subscribed' }, 404);
        const st = await sendPush(JSON.parse(row.sub), { title: 'Matchday', body: L(JSON.parse(row.prefs || '{}')).test(row.name || 'your club'), tag: 'test', url: './#/' }, env, 600);
        return json({ status: st });
      }

      const ics = url.pathname.match(/^\/ics\/(\d{1,8})\.ics$/);
      if (ics) {
        const comps = (url.searchParams.get('c') || '').split(',').filter(c => COMP_RE.test(c)).slice(0, 12);
        if (!comps.length) return new Response('missing ?c=', { status: 400 });
        const body = await buildIcs(ics[1], comps, url.searchParams.get('n') || 'Matchday', url.searchParams.get('app') || '');
        return new Response(body, { headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'public, max-age=3600', ...cors } });
      }

      if (url.pathname === '/status') {
        const t = await env.DB.prepare(`SELECT data FROM state WHERE event = 'tick'`).first();
        const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM subs').first();
        return json({ subscribers: n ? n.n : 0, lastTick: t ? JSON.parse(t.data) : null });
      }
      // cek banyak kode kompetisi sekaligus: /check?l=esp.1,eng.fa,...
      if (url.pathname === '/check') {
        const ls = (url.searchParams.get('l') || '').split(',').filter(c => COMP_RE.test(c)).slice(0, 40);
        const out = await Promise.all(ls.map(async l => {
          try {
            const d = await espn(`/${l}/scoreboard`);
            const lg = (d.leagues || [])[0] || {};
            return { l, ok: true, name: lg.name || '', season: (lg.season && lg.season.displayName) || '', events: (d.events || []).length };
          } catch (e) { return { l, ok: false, error: String(e.message || e).slice(0, 60) }; }
        }));
        return json(out);
      }
      // diagnosa: status mentah dari ESPN untuk satu path
      if (url.pathname === '/diag') {
        const p = url.searchParams.get('p') || '/esp.1/teams/83/schedule';
        if (!/^\/[\w.\/?=&,-]+$/.test(p)) return json({ error: 'bad path' }, 400);
        const out = [];
        for (const h of HOSTS) {
          try {
            const r = await fetch(h + ESPN_PATH + p, { headers: HEADERS });
            const t = await r.text();
            out.push({ host: h, status: r.status, bytes: t.length, head: t.slice(0, 160) });
          } catch (e) { out.push({ host: h, error: String(e.message || e) }); }
        }
        return json(out);
      }
      return json({ ok: true, service: 'matchday-push', version: '1.4.1' });
    } catch (e) {
      return json({ error: String(e && e.message || e) }, 500);
    }
  },

  async scheduled(_event, env, ctx) {
    ctx.waitUntil(tick(env));
  }
};

// ---------- ESPN ----------
async function espn(path) {
  let err;
  for (const h of HOSTS) {
    try {
      const r = await fetch(h + ESPN_PATH + path, { headers: HEADERS });
      if (!r.ok) throw new Error(`ESPN ${r.status} ${h}${path}`);
      return await r.json();
    } catch (e) { err = e; }
  }
  throw err;
}
const scoreOf = s => (s == null ? null : typeof s === 'object' ? (s.displayValue ?? s.value) : s);
function norm(e, comp) {
  const c = (e.competitions || [])[0] || {};
  const cs = c.competitors || [];
  const side = x => {
    const t = (x && x.team) || {};
    const sc = scoreOf(x && x.score);
    return { id: String(t.id || ''), name: t.shortDisplayName || t.displayName || t.name || '', full: t.displayName || t.name || '',
      score: sc === null || sc === undefined || sc === '' ? null : Number(sc) };
  };
  const st = (c.status || e.status || {});
  return {
    id: String(e.id), comp, date: Date.parse(e.date || c.date),
    tbd: e.timeValid === false || /TBD/i.test((st.type || {}).shortDetail || ''),
    state: (st.type || {}).state || 'pre', status: (st.type || {}).name || '', clock: st.displayClock || '',
    home: side(cs.find(x => x.homeAway === 'home') || cs[0]), away: side(cs.find(x => x.homeAway === 'away') || cs[1]),
    venue: (c.venue && c.venue.fullName) || '', compName: (e.league && e.league.name) || '',
    // kejadian dari scoreboard (tanpa permintaan tambahan): kartu merah, penalti gagal, pencetak gol
    det: (c.details || []).map(d => ({ text: (d.type && d.type.text) || '', team: String((d.team && d.team.id) || ''), min: (d.clock && d.clock.displayValue) || '',
      who: ((d.athletesInvolved || [])[0] || {}).displayName || '', red: !!d.redCard, goal: !!d.scoringPlay && !d.shootout, shootout: !!d.shootout }))
  };
}
const ymd = t => new Date(t).toISOString().slice(0, 10).replace(/-/g, '');

// ---------- pemantauan (cron tiap menit) ----------
async function tick(env) {
  const { results: subs } = await env.DB.prepare('SELECT endpoint, sub, team, comps, prefs FROM subs').all();
  if (!subs.length) return;
  const teams = new Set(subs.flatMap(teamsOf));
  const comps = [...new Set(subs.flatMap(s => s.comps.split(',')))].slice(0, 80);
  const now = Date.now();
  // ESPN: scoreboard hanya menerima SATU tanggal (rentang ditolak 400), dan tanggalnya waktu AS timur.
  // Ambil tanggal yang mencakup jendela pantau (4 jam lalu s.d. 80 menit lagi), untuk EST maupun EDT.
  const days = [...new Set([now - 4 * 3600000, now, now + 80 * 60000].flatMap(t => [ymd(t - 5 * 3600000), ymd(t - 4 * 3600000)]))];

  // cache ringan per kompetisi+tanggal supaya tidak memukul ESPN tiap menit untuk kompetisi yang sepi
  const keys = comps.flatMap(c => days.map(d => `c:${c}:${d}`));
  const cacheRows = (await env.DB.prepare(`SELECT event, data FROM state WHERE event IN (${keys.map((_, i) => '?' + (i + 1)).join(',')})`).bind(...keys).all()).results;
  const cache = Object.fromEntries(cacheRows.map(r => [r.event, JSON.parse(r.data)]));
  const jobs = [];
  for (const c of comps) for (const d of days) {
    const k = `c:${c}:${d}`, h = cache[k];
    // lewati kalau dicek < 30 menit lalu dan tidak ada laga klub pelanggan yang dekat/berjalan
    if (h && now - h.t < 30 * 60000 && (h.next == null || h.next - now > 90 * 60000) && !h.live) continue;
    // prioritas: laga berjalan/dekat dulu, lalu yang belum pernah dicek, lalu yang paling lama tidak dicek
    const pri = h && (h.live || (h.next != null && h.next - now <= 90 * 60000)) ? 0 : !h ? 1 : 2;
    jobs.push({ pri, age: h ? h.t : 0, run: () => espn(`/${c}/scoreboard?dates=${d}`).then(data => [c, d, data]).catch(() => [c, d, null]) });
  }
  // batas sub-permintaan Workers gratis: 50 per eksekusi; sisakan untuk line-up/pencetak gol
  jobs.sort((a, b) => a.pri - b.pri || a.age - b.age);
  const boards = await Promise.all(jobs.slice(0, 40).map(j => j.run()));
  const events = new Map();
  const cacheWrites = [];
  boards.forEach(([c, d, data]) => {
    if (!data) return;
    let next = null, live = false;
    (data.events || []).forEach(e => {
      const m = norm(e, c);
      if (!(teams.has(m.home.id) || teams.has(m.away.id))) return;
      events.set(m.id, m);
      if (m.state === 'in') live = true;
      if (m.state === 'pre' && m.date > now && (next == null || m.date < next)) next = m.date;
      if (m.state === 'post' && now - m.date < 150 * 60000) live = true;   // baru selesai: pantau sampai FT tercatat
    });
    cacheWrites.push(env.DB.prepare(`INSERT INTO state (event, data, updated) VALUES (?1, ?2, ?3)
      ON CONFLICT(event) DO UPDATE SET data = ?2, updated = ?3`).bind(`c:${c}:${d}`, JSON.stringify({ t: now, next, live }), now).run());
  });
  await Promise.all(cacheWrites);
  // hanya laga yang relevan sekarang: mulai ≤ 80 menit lagi, sedang jalan, atau baru selesai
  const watch = [...events.values()].filter(m => !m.tbd && m.date - now < 80 * 60000 && now - m.date < 4 * 3600000);
  const failed = boards.filter(b => !b[2]).length;
  await env.DB.prepare(`INSERT INTO state (event, data, updated) VALUES ('tick', ?1, ?2) ON CONFLICT(event) DO UPDATE SET data = ?1, updated = ?2`)
    .bind(JSON.stringify({ at: new Date(now).toISOString(), subs: subs.length, days, fetched: boards.length, failed,
      upcoming: [...events.values()].filter(m => m.date > now).sort((a, b) => a.date - b.date).slice(0, 3).map(m => `${m.home.name} vs ${m.away.name} @ ${new Date(m.date).toISOString()}`),
      watching: watch.map(m => `${m.home.name} ${m.home.score ?? ''}-${m.away.score ?? ''} ${m.away.name} (${m.state})`) }), now).run();
  if (!watch.length) return;

  const ids = watch.map(m => m.id);
  const prevRows = await env.DB.prepare(`SELECT event, data FROM state WHERE event IN (${ids.map((_, i) => '?' + (i + 1)).join(',')})`).bind(...ids).all();
  const prev = Object.fromEntries(prevRows.results.map(r => [r.event, JSON.parse(r.data)]));

  const sends = [];
  for (const m of watch) {
    const p = prev[m.id];
    const reds = m.det.filter(d => d.red), pms = m.det.filter(d => /penalty - (missed|saved)/i.test(d.text) && !d.shootout);
    const cur = { state: m.state, status: m.status, h: m.home.score, a: m.away.score, rem: p ? p.rem : false, lu: p ? p.lu : false, rc: reds.length, pm: pms.length };
    const msgs = [];
    const score = `${m.home.name} ${m.home.score ?? 0}–${m.away.score ?? 0} ${m.away.name}`;
    const vs = `${m.home.name} vs ${m.away.name}`;
    const nameOf = id => (id === m.home.id ? m.home.name : id === m.away.id ? m.away.name : '');
    // pesan berupa fungsi bahasa: t = kamus TXT pelanggan
    const url = `./#/laga/${m.comp}/${m.id}`;

    if (m.state === 'pre' && !cur.rem && m.date - now <= 60 * 60000 && m.date > now) {
      cur.rem = true;
      const mins = Math.max(1, Math.round((m.date - now) / 60000));
      msgs.push({ kind: 'reminder', title: () => vs, body: t => `${t.ko(mins)}${m.venue ? ' · ' + m.venue : ''}` });
    }
    if (m.state === 'pre' && !cur.lu && m.date - now <= 75 * 60000) {
      const lu = await lineupText(m).catch(() => null);
      if (lu) { cur.lu = true; msgs.push(...lu.map(x => ({ kind: 'lineup', team: x.team, title: t => t.lu(x.name, x.formation), body: () => x.body }))); }
    }
    if (p) {
      if (p.state === 'pre' && m.state === 'in') msgs.push({ kind: 'kickoff', title: t => t.kickoff, body: () => vs });
      const goalChange = m.home.score != null && (m.home.score !== p.h || m.away.score !== p.a) && p.h != null && m.state !== 'pre';
      if (goalChange && (m.home.score > p.h || m.away.score > p.a)) {
        const g = m.det.filter(d => d.goal).pop();
        const who = g && g.who ? `${g.who} ${g.min}${/penalty/i.test(g.text) ? ' (P)' : /own goal/i.test(g.text) ? ' (OG)' : ''}` : await lastGoal(m).catch(() => '');
        const scorerSide = m.home.score > p.h ? 'home' : 'away';
        msgs.push({ kind: 'goals', title: t => t.goal(score), body: t => who || t.scores(m[scorerSide].name), side: scorerSide });
      } else if (goalChange) {
        msgs.push({ kind: 'var', title: t => t.dis(score), body: t => t.corr });
      }
      if ((p.rc ?? 0) < reds.length) reds.slice(p.rc ?? 0).forEach(d => msgs.push({ kind: 'red', title: t => t.red(nameOf(d.team)), body: () => `${d.who} ${d.min} · ${score}` }));
      if ((p.pm ?? 0) < pms.length) pms.slice(p.pm ?? 0).forEach(d => msgs.push({ kind: 'penmiss', title: t => t.pm(nameOf(d.team)), body: () => `${d.who} ${d.min} · ${score}` }));
      if (/HALFTIME/.test(m.status) && !/HALFTIME/.test(p.status || '')) msgs.push({ kind: 'ht', title: t => t.ht, body: () => score });
      if (m.state === 'post' && p.state !== 'post') msgs.push({ kind: 'ft', title: t => t.ft, body: () => score });
    } else if (m.state === 'in' || m.state === 'post') {
      // pertama kali terlihat sudah jalan: simpan saja, jangan banjiri notifikasi
    }

    const changed = !p || JSON.stringify(p) !== JSON.stringify(cur);
    if (changed) {
      sends.push(env.DB.prepare(`INSERT INTO state (event, data, updated) VALUES (?1, ?2, ?3)
        ON CONFLICT(event) DO UPDATE SET data = ?2, updated = ?3`).bind(m.id, JSON.stringify(cur), now).run());
    }
    if (!msgs.length) continue;
    for (const s of subs) {
      const ts = teamsOf(s);
      if (!ts.includes(m.home.id) && !ts.includes(m.away.id)) continue;
      const prefs = { ...DEFAULT_PREFS, ...JSON.parse(s.prefs || '{}') };
      const t = L(prefs), quiet = inQuiet(prefs, now);
      for (const msg of msgs) {
        if (!prefs[msg.kind]) continue;
        if (msg.team && !ts.includes(msg.team)) continue;
        const sub = JSON.parse(s.sub);
        // jam tenang: tetap dikirim tapi tanpa bunyi, kecuali gol
        sends.push(sendPush(sub, { title: msg.title(t), body: msg.body(t), tag: `${m.id}-${msg.kind}${msg.kind === 'red' || msg.kind === 'penmiss' ? '-' + now : ''}`, url, silent: quiet && msg.kind !== 'goals' }, env)
          .then(st => { if (st === 404 || st === 410) return env.DB.prepare('DELETE FROM subs WHERE endpoint = ?1').bind(s.endpoint).run(); })
          .catch(() => {}));
      }
    }
  }
  // bersihkan state lama
  sends.push(env.DB.prepare('DELETE FROM state WHERE updated < ?1').bind(now - 3 * 864e5).run());
  await Promise.all(sends);
}

async function lastGoal(m) {
  const d = await espn(`/${m.comp}/summary?event=${m.id}`);
  const goals = (d.keyEvents || []).filter(k => k.scoringPlay || /goal/i.test((k.type && k.type.text) || ''));
  const g = goals[goals.length - 1];
  if (!g) return '';
  const who = ((g.participants || [])[0] || {}).athlete;
  const min = (g.clock && g.clock.displayValue) || '';
  const og = /own goal/i.test((g.type && g.type.text) || '') ? ' (og)' : /penalty/i.test((g.type && g.type.text) || '') ? ' (pen)' : '';
  return `${(who && who.displayName) || 'Goal'} ${min}${og}`.trim();
}

// line-up per tim (satu pesan per tim yang punya pelanggan; disaring per pelanggan lewat msg.team)
async function lineupText(m) {
  const d = await espn(`/${m.comp}/summary?event=${m.id}`);
  const out = [];
  for (const r of d.rosters || []) {
    const xi = (r.roster || []).filter(p => p.starter).sort((a, b) => (Number(a.formationPlace) || 99) - (Number(b.formationPlace) || 99));
    if (xi.length < 11) continue;
    const tid = String((r.team && r.team.id) || '');
    const name = tid === m.home.id ? m.home.name : m.away.name;
    const names = xi.map(p => (p.athlete && (p.athlete.lastName || p.athlete.shortName || p.athlete.displayName)) || '').filter(Boolean);
    out.push({ team: tid, name, formation: r.formation || '', body: names.join(', ') });
  }
  return out.length ? out : null;
}

// ---------- kalender ----------
async function buildIcs(team, comps, calName, app) {
  const evs = new Map();
  await Promise.all(comps.flatMap(c => ['?fixture=true', ''].map(q =>
    espn(`/${c}/teams/${team}/schedule${q}`).then(d => (d.events || []).forEach(e => { const m = norm(e, c); if (!isNaN(m.date)) evs.set(m.id, m); })).catch(() => {}))));
  const esc = s => String(s).replace(/\\/g, '\\\\').replace(/[;,]/g, c => '\\' + c).replace(/\n/g, '\\n');
  const z = t => new Date(t).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const fold = line => { const out = []; let s = line; while (s.length > 72) { out.push(s.slice(0, 72)); s = ' ' + s.slice(72); } out.push(s); return out.join('\r\n'); };
  const now = z(Date.now());
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//matchday//push//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    fold(`X-WR-CALNAME:${esc(calName)}`), 'REFRESH-INTERVAL;VALUE=DURATION:PT6H', 'X-PUBLISHED-TTL:PT6H'];
  [...evs.values()].sort((a, b) => a.date - b.date).forEach(m => {
    const title = m.state === 'post' && m.home.score != null ? `${m.home.full} ${m.home.score}–${m.away.score} ${m.away.full}` : `${m.home.full} vs ${m.away.full}`;
    L.push('BEGIN:VEVENT', `UID:espn-${m.id}@matchday`, `DTSTAMP:${now}`);
    if (m.tbd) {
      const d = new Date(m.date).toISOString().slice(0, 10).replace(/-/g, ''), d2 = new Date(m.date + 864e5).toISOString().slice(0, 10).replace(/-/g, '');
      L.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${d2}`);
    } else L.push(`DTSTART:${z(m.date)}`, `DTEND:${z(m.date + 115 * 60000)}`);
    L.push(fold(`SUMMARY:⚽ ${esc(title)}${m.tbd ? ' (time TBC)' : ''}`));
    L.push(fold(`DESCRIPTION:${esc(m.compName || m.comp)}${app ? '\\n' + esc(app) + '#/laga/' + m.comp + '/' + m.id : ''}`));
    if (m.venue) L.push(fold(`LOCATION:${esc(m.venue)}`));
    if (!m.tbd && m.state === 'pre') L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Kick-off in 1 hour', 'TRIGGER:-PT1H', 'END:VALARM');
    L.push('END:VEVENT');
  });
  L.push('END:VCALENDAR');
  return L.join('\r\n') + '\r\n';
}
