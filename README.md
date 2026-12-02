# Matchday

PWA untuk klub sepak bola mana pun (15 liga + piala domestik + kompetisi Eropa/Asia/Amerika):
jadwal, skor live, komentar menit per menit, line-up di lapangan, statistik, form, klasemen, top skor, skuad dan berita.

- **Pilih klub**: saat pertama dibuka (pengguna lama otomatis Barça). Ganti lewat logo klub di kiri atas atau Settings.
  Warna tema mengikuti warna klub.
- **Tebak skor**: di halaman laga sebelum kick-off; 3 poin skor tepat, 1 poin hasil benar. Rekap di Settings.
- **Share**: tombol share di halaman laga membuat kartu gambar (hasil, jadwal, atau tebakan) untuk story/WA.
- **Tonton**: isi link streaming (mis. Vidio) di Settings; tombol muncul 30 menit sebelum kick-off dan saat live.
- **Notifikasi push & kalender live semua klub**: Cloudflare Worker di `worker/`, di-deploy otomatis oleh GitHub Actions setelah token Cloudflare diisi (lihat `worker/README.md`).

Teknis:
- Data: ESPN public API (tidak resmi), dipanggil langsung dari browser. Semua akses ESPN ada di `espn.js`.
- `share.js`: menggambar kartu share di canvas.
- Kalender Barça lama: `barca.ics` dibuat ulang tiap 3 jam oleh GitHub Action (`tools/build_ics.py`).
- Rilis: naikkan `VERSION` di `app.js` dan `sw.js` serta `?v=` di `index.html`, lalu push.
