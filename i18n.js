// Terjemahan antarmuka. Kunci = teks Inggris di kode; {0}, {1} = isian.
// Bahasa ditentukan saat aplikasi dibuka (ganti bahasa = muat ulang).
const KEY = 'md_lang';
export const LANG_PREF = (() => { try { return localStorage.getItem(KEY) || 'auto'; } catch { return 'auto'; } })();
export const LANG = LANG_PREF === 'auto'
  ? (/^(id|in|ms)\b/i.test((navigator.languages && navigator.languages[0]) || navigator.language || '') ? 'id' : 'en')
  : LANG_PREF;
export const LOCALE = LANG === 'id' ? 'id-ID' : 'en-GB';
export function setLang(v) { try { v === 'auto' ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, v); } catch { /* abaikan */ } }

const ID = {
  // navigasi & judul
  'Home': 'Kandang', 'Away': 'Tandang', 'Fixtures': 'Jadwal', 'Standings': 'Klasemen', 'Squad': 'Skuad', 'Explore': 'Jelajah',
  'Settings': 'Pengaturan', 'Back': 'Kembali', 'Share': 'Bagikan', 'Match': 'Laga', 'Club': 'Klub', 'Clubs': 'Klub',
  'Competitions': 'Kompetisi', 'Leagues': 'Liga', 'League': 'Liga', 'Cup': 'Piala', 'Continental': 'Antarklub',
  'Domestic cups': 'Piala domestik', 'Other competitions': 'Kompetisi lain', 'Browse every league and cup': 'Lihat semua liga dan piala',
  'Recently viewed': 'Terakhir dilihat', 'Recent': 'Terakhir dipilih', 'Choose competition': 'Pilih kompetisi',
  'Choose your club': 'Pilih klubmu', 'Pick your club': 'Pilih klubmu', 'Change club': 'Ganti klub', 'Change': 'Ganti',
  'Fixtures, live scores, line-ups, stats and standings for the team you support.': 'Jadwal, skor live, susunan pemain, statistik, dan klasemen tim yang kamu dukung.',
  'Search club': 'Cari klub', 'Search your club': 'Cari klubmu', 'Search clubs or competitions': 'Cari klub atau kompetisi',
  'Make my club': 'Jadikan klubku',
  // beranda & jadwal
  'Upcoming': 'Mendatang', 'Results': 'Hasil', 'Next up': 'Berikutnya', 'Next match': 'Laga berikutnya', 'Match preview': 'Jelang laga',
  'Latest result': 'Hasil terbaru', 'Last result': 'Hasil terakhir', 'Season so far': 'Musim ini', 'All comps': 'Semua kompetisi',
  'Played': 'Main', 'W-D-L': 'M-S-K', 'Goals': 'Gol', 'Clean sheets': 'Clean sheet', 'Last 5': '5 laga terakhir', 'News': 'Berita',
  'Kick-off soon': 'Segera kick-off', 'Kick-off time TBC': 'Jam kick-off belum pasti', 'Kick-off in {0}': 'Kick-off {0} lagi',
  'Full time': 'Selesai', 'LIVE': 'LIVE', 'Win': 'Menang', 'Draw': 'Seri', 'Loss': 'Kalah', 'Position': 'Posisi',
  'No upcoming matches yet.': 'Belum ada laga mendatang.', 'No upcoming matches.': 'Tidak ada laga mendatang.',
  'No results this season yet.': 'Belum ada hasil musim ini.', 'No results yet.': 'Belum ada hasil.',
  'No fixtures loaded yet': 'Jadwal belum termuat', 'Save fixtures to calendar (.ics)': 'Simpan jadwal ke kalender (.ics)',
  'Add to Google Calendar': 'Tambah ke Google Calendar', 'Copy calendar link': 'Salin link kalender',
  'Calendar link copied': 'Link kalender disalin', 'Calendar file saved': 'File kalender tersimpan',
  // klasemen & bagan
  'Table': 'Klasemen', 'League phase': 'Fase liga', 'Knockout': 'Fase gugur', 'Playoffs': 'Playoff', 'Rounds': 'Babak',
  'Top scorers': 'Top skor', 'Scorers': 'Top skor', 'Team': 'Tim', 'GD': 'SG', 'Pts': 'Poin', 'Earlier rounds': 'Babak sebelumnya',
  'No table for this competition.': 'Kompetisi ini tidak punya klasemen.', 'No scorers yet.': 'Belum ada pencetak gol.',
  'No knockout matches yet.': 'Belum ada laga fase gugur.', 'Full competition': 'Kompetisi lengkap',
  'Matches': 'Laga', 'No matches on this day.': 'Tidak ada laga di hari ini.', 'Previous day': 'Hari sebelumnya', 'Next day': 'Hari berikutnya',
  'Aggregate': 'Agregat', 'Agg.': 'Agr.', 'Agg': 'Agr', 'Conf.': 'Konf.', 'Best of 3': 'Best of 3',
  '{0} starts {1}.': '{0} mulai {1}.', 'Won {0}–{1}': 'Menang {0}–{1}', 'Won {0}–{1} on pens': 'Menang adu penalti {0}–{1}',
  'Pens {0}–{1}': 'Pen. {0}–{1}', 'Leg {0} of {1}': 'Leg {0} dari {1}', 'Game {0} of {1}': 'Game {0} dari {1}',
  'Next: {0}': 'Berikutnya: {0}', 'Last: {0}': 'Terakhir: {0}',
  // skuad
  'Player': 'Pemain', 'Age': 'Usia', 'Apps': 'Main', 'Ast': 'Ast', 'All': 'Semua', 'injured': 'cedera', 'Injured': 'Cedera',
  'No players.': 'Tidak ada pemain.', 'Squad not available.': 'Skuad belum tersedia.', '{0} yrs': '{0} th',
  // detail laga
  'Events': 'Momen', 'Feed': 'Teks', 'Live': 'Live', 'Line-ups': 'Line-up', 'Stats': 'Statistik', 'Form': 'Performa',
  'Substitutes': 'Cadangan', 'Subbed off': 'Ditarik keluar', 'Subbed on': 'Masuk', 'Meetings this season': 'Pertemuan musim ini',
  'No key events yet.': 'Belum ada momen penting.', 'No commentary yet.': 'Belum ada siaran teks.',
  'Line-ups usually appear about an hour before kick-off.': 'Line-up biasanya keluar sekitar satu jam sebelum kick-off.',
  'Stats not available yet.': 'Statistik belum tersedia.', 'Form not available yet.': 'Data performa belum tersedia.',
  'Goal': 'Gol', 'Penalty': 'Penalti', 'Own goal': 'Gol bunuh diri', 'Penalty missed': 'Penalti gagal', 'Yellow card': 'Kartu kuning',
  'Red card': 'Kartu merah', 'Substitution': 'Pergantian', 'VAR': 'VAR', 'Assist': 'Assist',
  'on for {0}': 'menggantikan {0}', ' · assist {0}': ' · assist {0}', 'Attendance {0}': 'Penonton {0}', 'Penalties {0}–{1}': 'Adu penalti {0}–{1}',
  'Possession': 'Penguasaan bola', 'Shots': 'Tembakan', 'On target': 'Tepat sasaran', 'Corners': 'Sepak pojok', 'Fouls': 'Pelanggaran',
  'Offsides': 'Offside', 'Yellow cards': 'Kartu kuning', 'Red cards': 'Kartu merah', 'Saves': 'Penyelamatan', 'Passes': 'Umpan',
  'Pass accuracy': 'Akurasi umpan', 'Watch on {0}': 'Tonton di {0}', '{0}m ago': '{0}m lalu', '{0}h ago': '{0}j lalu',
  // jelajah & klub
  '{0} competitions': 'Kompetisi {0}', 'Nothing found for “{0}”.': 'Tidak ada hasil untuk “{0}”.',
  'No club found for “{0}”. Try picking the league below.': 'Klub “{0}” tidak ditemukan. Coba pilih liganya di bawah.',
  'Following {0}': 'Sekarang mengikuti {0}',
  // pengaturan
  'Appearance': 'Tampilan', 'System': 'Ikuti sistem', 'Light': 'Terang', 'Dark': 'Gelap', 'Language': 'Bahasa',
  'Automatic': 'Otomatis', 'Theme: system': 'Tema: sistem', 'Theme: light': 'Tema: terang', 'Theme: dark': 'Tema: gelap',
  'Notifications': 'Notifikasi', 'Turn on notifications': 'Nyalakan notifikasi', 'Turn on': 'Nyalakan',
  'Turn off notifications': 'Matikan notifikasi', 'Send a test notification': 'Kirim notifikasi uji', 'Sent': 'Terkirim',
  'Could not send': 'Gagal mengirim', 'Notifications on': 'Notifikasi aktif', 'Notifications off': 'Notifikasi dimatikan',
  'Turning on…': 'Menyalakan…', 'Notifications are blocked in browser settings': 'Notifikasi diblokir di pengaturan browser',
  'Could not turn on: {0}': 'Gagal menyalakan: {0}', 'Could not save, try again': 'Gagal menyimpan, coba lagi',
  'Not available here': 'Tidak tersedia di sini', 'This browser does not support push notifications.': 'Browser ini tidak mendukung notifikasi push.',
  'On iPhone, first add Matchday to your Home Screen (Share → Add to Home Screen), then open it from there.': 'Di iPhone, tambahkan Matchday ke Layar Utama dulu (Bagikan → Tambah ke Layar Utama), lalu buka dari sana.',
  'Goals, line-ups, kick-off and full time for {0}': 'Gol, line-up, kick-off, dan hasil akhir {0}',
  'Kick-off reminder': 'Pengingat kick-off', '1 hour before': '1 jam sebelumnya', 'When the starting XI is out': 'Saat starting XI diumumkan',
  'Kick-off': 'Kick-off', 'With the scorer': 'Beserta pencetak gol', 'Half-time': 'Turun minum',
  'Watch': 'Tonton', 'Streaming link': 'Link streaming', 'Add': 'Tambah', 'Edit': 'Ubah',
  'Shown as a "Watch" button when a match is about to start': 'Muncul sebagai tombol "Tonton" saat laga akan dimulai',
  'Link to open when a match is on (e.g. https://www.vidio.com/live). Leave empty to remove.': 'Link yang dibuka saat laga berlangsung (mis. https://www.vidio.com/live). Kosongkan untuk menghapus.',
  'Link must start with https://': 'Link harus diawali https://', 'Calendar': 'Kalender', 'Auto-updating subscription': 'Langganan yang otomatis diperbarui',
  'Save fixtures as .ics': 'Simpan jadwal sebagai .ics', 'One-time import into any calendar app': 'Impor sekali ke aplikasi kalender apa pun',
  'Support': 'Dukungan', 'Matchday is free': 'Matchday gratis', 'Donations are coming soon.': 'Donasi segera hadir.', 'Support via {0}': 'Dukung lewat {0}',
  "No ads, no subscriptions. It's made for the community and runs on free services. If it's useful to you, a small tip helps keep it going.": 'Tanpa iklan, tanpa langganan. Dibuat untuk komunitas dan berjalan di layanan gratis. Kalau bermanfaat, dukungan kecil membantu Matchday tetap jalan.',
  "Data from ESPN's public API (unofficial). Not affiliated with any club or league.": 'Data dari API publik ESPN (tidak resmi). Tidak berafiliasi dengan klub atau liga mana pun.',
  // status & error
  'Try again': 'Coba lagi', "You're offline. Connect to the internet and try again.": 'Kamu sedang offline. Sambungkan ke internet lalu coba lagi.',
  "Couldn't reach the match data service. Try again in a moment.": 'Layanan data laga tidak bisa dihubungi. Coba lagi sebentar lagi.',
  'Offline · showing saved data': 'Offline · menampilkan data tersimpan', 'Updating…': 'Memperbarui…',
  'Preparing image…': 'Menyiapkan gambar…', 'Image saved': 'Gambar tersimpan', 'Could not create image': 'Gagal membuat gambar',
  // v2.7 sambutan, pilih klub, skuad
  'Fixtures, scores and standings for your club': 'Jadwal, skor, dan klasemen klubmu',
  'With line-ups, match stats and goal alerts. Free, no ads.': 'Lengkap dengan line-up, statistik laga, dan notifikasi gol. Gratis, tanpa iklan.',
  'Choose a club': 'Pilih klub', 'Choose a league': 'Pilih liga', 'Then pick a club from that league.': 'Setelah itu, kamu bisa memilih klub dari liga tersebut.',
  'No account needed. Your choice is saved on this device.': 'Tidak perlu akun. Pilihanmu tersimpan di perangkat ini.',
  'Fixtures, notifications and the app colours will follow this club.': 'Jadwal, notifikasi, dan warna aplikasi akan mengikuti klub ini.',
  'Search clubs in any league': 'Cari klub di liga mana pun', 'Recently chosen': 'Terakhir dipilih', 'Clubs in {0}': 'Klub di {0}',
  'Continue with {0}': 'Lanjut dengan {0}', 'Keep {0}': 'Tetap dengan {0}', 'Select a club first': 'Pilih satu klub dulu',
  'No clubs found for this league.': 'Tidak ada klub untuk liga ini.', "Couldn't load clubs. Check your connection and try again.": 'Daftar klub gagal dimuat. Periksa koneksi lalu coba lagi.',
  'No club found for “{0}”. Try changing the league above.': 'Klub “{0}” tidak ditemukan. Coba ganti liganya di atas.',
  'Matchday now uses the colours of {0}.': 'Matchday sekarang memakai warna {0}.', 'Get notified at kick-off and for every goal?': 'Dapat notifikasi saat kick-off dan setiap gol?',
  'You can change this any time in Settings.': 'Bisa diubah kapan saja di Pengaturan.', 'Not now': 'Nanti saja', 'Open Matchday': 'Buka Matchday',
  'Europe': 'Eropa', 'Americas': 'Amerika', 'Asia': 'Asia',
  'England': 'Inggris', 'Spain': 'Spanyol', 'Italy': 'Italia', 'Germany': 'Jerman', 'France': 'Prancis', 'Netherlands': 'Belanda',
  'Scotland': 'Skotlandia', 'Saudi Arabia': 'Arab Saudi', 'USA': 'Amerika Serikat', 'Brazil': 'Brasil',
  'GK': 'Kiper', 'Defence': 'Bek', 'Midfield': 'Gelandang', 'Attack': 'Penyerang',
  'Goalkeepers': 'Kiper', 'Defenders': 'Bek', 'Midfielders': 'Gelandang', 'Forwards': 'Penyerang',
  'Goalkeeper': 'Kiper', 'Defender': 'Bek', 'Midfielder': 'Gelandang', 'Forward': 'Penyerang',
  'Shirt number': 'Nomor punggung', 'Most goals': 'Gol terbanyak', 'Most assists': 'Assist terbanyak', 'Most appearances': 'Main terbanyak',
  'Youngest': 'Termuda', 'Name': 'Nama', 'Sort by': 'Urutkan', 'Competition': 'Kompetisi', 'All competitions': 'Semua kompetisi',
  '{0} yrs': '{0} th', '{0} players': '{0} pemain', 'No players in this position.': 'Tidak ada pemain di posisi ini.',
  'Matchday installed': 'Matchday terpasang', 'Step {0} of {1}': 'Langkah {0} dari {1}', 'Install Matchday on this phone': 'Pasang Matchday di HP ini',
  'It opens from your home screen like a regular app, and notifications arrive more reliably.': 'Bisa dibuka dari layar utama seperti aplikasi biasa, dan notifikasi lebih andal.',
  'Install app': 'Pasang aplikasi', 'Install': 'Pasang', 'Skip': 'Lewati', 'Done': 'Sudah', 'Add Matchday to your Home Screen': 'Tambahkan Matchday ke Layar Utama',
  'On iPhone this is required for notifications. Tap {0} Share in Safari, then Add to Home Screen.': 'Di iPhone, ini wajib agar notifikasi bisa jalan. Ketuk {0} Bagikan di Safari, lalu Tambah ke Layar Utama.',
  'Open Matchday from your home screen, no browser bar': 'Buka Matchday dari layar utama, tanpa bilah browser',
  'Support Matchday': 'Dukung Matchday', 'Coming soon': 'Segera hadir', 'Data from ESPN, unofficial.': 'Data dari ESPN, tidak resmi.',
  'Matchday is installed': 'Matchday sudah terpasang', 'Continue in the browser': 'Lanjut di browser saja',
  'Open it from the Matchday icon on your home screen. You can turn on notifications there.': 'Buka lewat ikon Matchday di layar utama HP-mu. Notifikasi bisa dinyalakan dari sana.',
  'The club list for this league is not available right now. Try another league or search by club name.': 'Daftar klub liga ini belum tersedia. Coba liga lain atau cari nama klub.',
  'Add to Google Calendar': 'Tambah ke Google Calendar', '{0} apps': '{0} main', '{0} assists': '{0} assist', 'Assist': 'Assist',
  'Position {0} of {1}': 'Peringkat {0} dari {1}', 'Theme': 'Tema', 'Auto': 'Otomatis',
  'Send feedback': 'Kirim masukan', 'Ideas, bugs, or anything else': 'Ide, masalah, atau hal lain', 'Idea': 'Ide', 'Problem': 'Masalah', 'Other': 'Lainnya', 'Type': 'Jenis',
  'Your message': 'Pesanmu', 'What should we add, fix, or change?': 'Apa yang perlu ditambah, diperbaiki, atau diubah?', 'Contact (optional)': 'Kontak (opsional)',
  'Email or @handle, for a reply': 'Email atau @akun untuk dibalas', 'The app version and your club are sent along to help.': 'Versi aplikasi dan klubmu ikut terkirim untuk membantu.',
  'Send': 'Kirim', 'Sending…': 'Mengirim…', 'Write a few words first.': 'Tulis pesannya dulu.', 'Too many messages from this network. Try again in an hour.': 'Terlalu banyak pesan dari jaringan ini. Coba lagi satu jam lagi.',
  'Feedback could not be sent. Try again.': 'Masukan gagal terkirim. Coba lagi.', 'Thanks, your feedback was sent': 'Terima kasih, masukanmu terkirim',
  'Feedback & support': 'Masukan & dukungan',
  'Permission denied': 'Izin ditolak'
};

export function tx(s, ...a) {
  let out = LANG === 'id' && ID[s] != null ? ID[s] : s;
  a.forEach((v, i) => { out = out.split(`{${i}}`).join(v); });
  return out;
}
