# matchday-push (Cloudflare Worker)

Server kecil untuk notifikasi push Matchday dan kalender `.ics` live untuk klub mana pun.
Gratis di paket Free Cloudflare (Workers + D1 + Cron).

- Tiap menit memeriksa laga klub yang diikuti pelanggan (scoreboard ESPN), lalu mengirim:
  pengingat 1 jam sebelum kick-off, line-up, kick-off, gol (dengan pencetak), babak pertama (opsional), full time.
- `GET /ics/<id-tim>.ics?c=<kompetisi,...>` kalender langganan yang selalu terbarui.
- Web Push tanpa library (VAPID + aes128gcm, lihat `src/webpush.js`).

## Deploy (sekali, ±10 menit)

Butuh Node.js dan akun Cloudflare gratis.

```bash
cd worker
npx wrangler login                       # buka browser, izinkan
npx wrangler d1 create matchday          # salin database_id ke wrangler.toml
npx wrangler d1 execute matchday --remote --file=schema.sql

node vapid.mjs                           # buat kunci VAPID (simpan, jangan dibagikan)
npx wrangler secret put VAPID_PUBLIC     # tempel nilai VAPID_PUBLIC
npx wrangler secret put VAPID_PRIVATE    # tempel nilai VAPID_PRIVATE (JSON satu baris)

npx wrangler deploy                      # muncul alamat https://matchday-push.<akun>.workers.dev
```

Lalu di `app.js`, isi alamat tadi:

```js
const PUSH_API = 'https://matchday-push.<akun>.workers.dev';
```

Naikkan versi aplikasi seperti biasa dan push. Menu **Settings → Notifications** akan muncul.

## Catatan

- iPhone: notifikasi hanya jalan kalau Matchday dipasang ke Home Screen (iOS 16.4+) dan dibuka dari sana.
- Kalau mengganti kunci VAPID, semua langganan lama berhenti; pengguna perlu menyalakan ulang notifikasi.
- `ALLOWED_ORIGINS` di `wrangler.toml` harus berisi alamat aplikasi (tanpa garis miring di akhir).
- Data dari API publik ESPN yang tidak resmi; kalau ESPN mengubah format, notifikasi bisa berhenti sampai diperbaiki.
- Log: `npx wrangler tail`.
