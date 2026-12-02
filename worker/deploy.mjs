// Deploy otomatis matchday-push ke Cloudflare lewat API (dipakai GitHub Actions, bisa juga manual).
// Butuh env: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID. Aman dijalankan berulang kali.
// Hasil: alamat worker ditulis ke ../push.json supaya aplikasi tahu ke mana mendaftar notifikasi.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { newVapidKeys } from './src/webpush.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const API = process.env.CF_API_BASE || 'https://api.cloudflare.com/client/v4';
const TOKEN = process.env.CLOUDFLARE_API_TOKEN, ACC = process.env.CLOUDFLARE_ACCOUNT_ID;
const NAME = 'matchday-push', DB_NAME = 'matchday';
const VARS = { ALLOWED_ORIGINS: process.env.ALLOWED_ORIGINS || 'https://khairuddin-n.github.io', VAPID_SUBJECT: process.env.VAPID_SUBJECT || 'mailto:nastykhairuddin@gmail.com' };
const OUT = process.env.PUSH_JSON || path.join(DIR, '..', 'push.json');

const die = msg => { console.error(`\n❌ ${msg}\n`); process.exit(1); };
if (!TOKEN || !ACC) {
  // belum disiapkan: lewati tanpa membuat workflow gagal
  console.log('::warning::Notifikasi belum di-deploy: isi secret CLOUDFLARE_API_TOKEN dan CLOUDFLARE_ACCOUNT_ID (Settings → Secrets and variables → Actions), lalu jalankan workflow ini lagi.');
  process.exit(0);
}

async function cf(method, p, body, raw) {
  const r = await fetch(API + p, {
    method, body: raw ? body : body === undefined ? undefined : JSON.stringify(body),
    headers: { Authorization: `Bearer ${TOKEN}`, ...(raw || body === undefined ? {} : { 'Content-Type': 'application/json' }) }
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.success === false) {
    const e = new Error(`${method} ${p} → ${r.status} ${(j.errors || []).map(x => `${x.code}: ${x.message}`).join('; ')}`);
    e.status = r.status; e.codes = (j.errors || []).map(x => x.code);
    throw e;
  }
  return j.result;
}
const step = s => console.log(`• ${s}`);

const hint = e => (e.status === 401 || e.status === 403 || e.codes?.includes(10000) || e.codes?.includes(9109)
  ? 'Token tidak punya izin. Pastikan token punya: Account → Workers Scripts: Edit dan Account → D1: Edit, untuk akun yang benar.'
  : '');

try {
  // 1. database
  step('Database D1');
  let db = (await cf('GET', `/accounts/${ACC}/d1/database?name=${DB_NAME}`) || []).find(d => d.name === DB_NAME);
  if (!db) { db = await cf('POST', `/accounts/${ACC}/d1/database`, { name: DB_NAME }); console.log('  dibuat baru'); }
  const dbId = db.uuid || db.id;
  const schema = fs.readFileSync(path.join(DIR, 'schema.sql'), 'utf8').split(';').map(s => s.trim()).filter(Boolean);
  for (const sql of schema) await cf('POST', `/accounts/${ACC}/d1/database/${dbId}/query`, { sql });

  // 2. subdomain workers.dev akun
  step('Subdomain workers.dev');
  let sub;
  try { sub = (await cf('GET', `/accounts/${ACC}/workers/subdomain`)).subdomain; } catch (e) { if (e.status !== 404 && !e.codes?.includes(10007)) throw e; }
  if (!sub) {
    const want = `matchday-${Math.random().toString(36).slice(2, 8)}`;
    sub = (await cf('PUT', `/accounts/${ACC}/workers/subdomain`, { subdomain: want })).subdomain || want;
    console.log(`  dibuat: ${sub}`);
  }

  // 3. kunci VAPID: hanya dibuat sekali (kalau diganti, langganan lama mati)
  step('Kunci VAPID');
  let secrets = [];
  try { secrets = (await cf('GET', `/accounts/${ACC}/workers/scripts/${NAME}/secrets`)).map(s => s.name); } catch (e) { if (e.status !== 404 && !e.codes?.includes(10007)) throw e; }
  const bindings = [
    { type: 'd1', name: 'DB', id: dbId },
    ...Object.entries(VARS).map(([name, text]) => ({ type: 'plain_text', name, text }))
  ];
  if (!secrets.includes('VAPID_PUBLIC') || !secrets.includes('VAPID_PRIVATE')) {
    const k = await newVapidKeys();
    bindings.push({ type: 'secret_text', name: 'VAPID_PUBLIC', text: k.publicKey }, { type: 'secret_text', name: 'VAPID_PRIVATE', text: k.privateJwk });
    console.log('  dibuat baru');
  } else console.log('  sudah ada, dipakai ulang');

  // 4. upload kode
  step('Upload worker');
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify({
    main_module: 'index.js', compatibility_date: '2026-11-01', bindings, keep_bindings: ['secret_text']
  })], { type: 'application/json' }));
  for (const f of ['index.js', 'webpush.js']) {
    form.append(f, new Blob([fs.readFileSync(path.join(DIR, 'src', f))], { type: 'application/javascript+module' }), f);
  }
  await cf('PUT', `/accounts/${ACC}/workers/scripts/${NAME}`, form, true);

  // 5. cron tiap menit + aktifkan alamat workers.dev
  step('Jadwal cron & alamat publik');
  await cf('PUT', `/accounts/${ACC}/workers/scripts/${NAME}/schedules`, [{ cron: '* * * * *' }]);
  await cf('POST', `/accounts/${ACC}/workers/scripts/${NAME}/subdomain`, { enabled: true, previews_enabled: false });

  // 6. cek hidup (alamat workers.dev baru kadang butuh beberapa detik)
  const url = `https://${NAME}.${sub}.workers.dev`;
  step(`Cek ${url}`);
  let ok = false;
  for (let i = 0; i < Number(process.env.HEALTH_TRIES ?? 12) && !ok; i++) {
    try { const r = await fetch(url + '/vapid'); ok = r.ok && !!(await r.json()).key; } catch { /* tunggu */ }
    if (!ok) await new Promise(r => setTimeout(r, 5000));
  }
  if (!ok) console.log('  ⚠️ belum merespons; alamat workers.dev baru bisa butuh beberapa menit. Coba lagi nanti.');

  fs.writeFileSync(OUT, JSON.stringify({ api: url }, null, 2) + '\n');
  console.log(`\n✅ Selesai: ${url}${ok ? '' : ' (belum terverifikasi)'}`);
} catch (e) {
  die(`${e.message}${hint(e) ? '\n   ' + hint(e) : ''}`);
}
