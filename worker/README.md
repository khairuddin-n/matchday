# matchday-push (Cloudflare Worker)

Server kecil untuk notifikasi push Matchday dan kalender `.ics` live untuk klub mana pun.
Gratis di paket Free Cloudflare (Workers + D1 + Cron).

- Tiap menit memeriksa laga klub yang diikuti pelanggan (scoreboard ESPN), lalu mengirim:
  pengingat 1 jam sebelum kick-off, line-up, kick-off, gol (dengan pencetak), babak pertama (opsional), full time.
- `GET /ics/<id-tim>.ics?c=<kompetisi,...>`: kalender langganan yang selalu terbarui.
- Web Push tanpa library (VAPID + aes128gcm, lihat `src/webpush.js`).

## Deploy: otomatis lewat GitHub Actions

Yang perlu dilakukan sekali saja:

1. **Akun Cloudflare** gratis: https://dash.cloudflare.com/sign-up
2. **Token API**: My Profile → API Tokens → Create Token → *Create Custom Token*, beri izin:
   - Account → **Workers Scripts** → Edit
   - Account → **D1** → Edit

   Account Resources: akunmu. Salin tokennya (hanya tampil sekali).
3. **Account ID**: dashboard Cloudflare → Workers & Pages, di panel kanan ("Account ID").
4. **Secret GitHub**: repo ini → Settings → Secrets and variables → Actions → New repository secret
   (Account ID akun ini sudah tertulis di workflow, jadi cukup token):
   `CLOUDFLARE_API_TOKEN` (dan `CLOUDFLARE_ACCOUNT_ID` kalau memakai akun lain).
5. Actions → **Deploy notifikasi (Cloudflare Worker)** → Run workflow.

Workflow (`worker/deploy.mjs`) lalu membuat database, kunci VAPID (sekali saja), meng-upload worker,
menyalakan cron tiap menit, dan menulis alamat worker ke `push.json`. Aplikasi membaca `push.json`,
jadi menu **Settings → Notifications** muncul sendiri. Perubahan di `worker/` di-deploy ulang otomatis.

## Catatan

- iPhone: notifikasi hanya jalan kalau Matchday dipasang ke Home Screen (iOS 16.4+) dan dibuka dari sana.
- Kunci VAPID disimpan sebagai secret di Cloudflare dan dipakai ulang tiap deploy. Kalau dihapus, semua langganan lama berhenti.
- Data dari API publik ESPN yang tidak resmi; kalau ESPN mengubah format, notifikasi bisa berhenti sampai diperbaiki.
- Pengembangan lokal tetap bisa dengan `npx wrangler dev` (isi `database_id` di `wrangler.toml`).
