# Tentang bypasszam.web.id

bypasszam.web.id (nama situs: bypasszamz) adalah website tools "Link Bypass & Detector" asal Indonesia dengan tampilan gelap (dark glassmorphism).

## Halaman website
- `/` (index.html): halaman utama. Berisi daftar tools, form bypass link, login/daftar akun, redeem kode, saldo (wallet), toko item (shop), stiker WA, chat global, dan riwayat sesi.
- Halaman admin web lama sudah dihapus; URL `/setadmin*` di website sekarang jebakan ban. Panel admin dipindah ke bot Telegram: tombol `Setadmin Redem`, `Setadmin User`, dan `Setadmin Zam (Konfigurasi)` di menu utama, atau perintah `/setadminredem`, `/setadminuser`, `/setadminzam`. Username `zam` otomatis punya centang biru di website (header, profil, chat). Bot bisa memberi centang biru lewat `/centang <username>` dan mencabutnya lewat `/uncentang <username>`.

## Tools
Tools dikelompokkan per kategori: gambar (Remove Background, HD/Upscale, Remini AI, PNG to JPG), stalker game/sosial (Free Fire, Mobile Legends, PUBG, TikTok, Instagram, GitHub, dll), screenshot (desktop/tablet/phone), maker (Brat, meme, quote WA/TikTok/IG, stiker WA, audio stiker), PDF, dan lain-lain. Backend tools memakai api.zapi.ink.

## Akun dan role
- User daftar/login dengan username dan password.
- Role bawaan: gratis (limit 3x per hari), premium (unlimited), premium_trial (Fortunzy, unlimited), admin (unlimited), plus role tambahan seperti VIP, Legend, Mythic.
- Setiap role punya limit harian. Admin bisa menambah role baru.

## Redeem
- Kode redeem berformat `zam-XXXXXX` (huruf/angka).
- Dua jenis reward: role (durasi permanen atau menit/jam/hari, ada batas pemakaian) dan saldo (menambah saldo Rp ke wallet user).
- User redeem kode di halaman utama. Kalau berhasil, role atau saldo langsung berubah.

## Saldo dan toko
- Saldo (wallet) bisa didapat dari kode redeem saldo.
- Saldo dipakai di toko untuk beli item (aksesori profil, stiker, dll), bonus limit harian, dan tukar role atau limit.
- Riwayat saldo dicatat di tabel `saldo_history` dan bisa dilihat admin lewat bot: `/saldo <username>`. Role developer hanya diberikan lewat bot admin (`/developer <username>`), tidak lewat website.

## Teknologi
- Website statis (HTML/CSS/JS) di GitHub Pages, domain bypasszam.web.id.
- Database dan login memakai Supabase (RPC function).
- Bot Telegram resmi: @Zamxxczbot. Perintah bot: /start (banner + tombol), kirim kode akses langsung (tanpa /login) untuk terhubung sebagai admin, /ai (tanya AI; admin bisa minta AI membuat kode redeem role atau kode saldo), /agent (agent terminal, khusus admin), /help. Akses bot dikelola pemilik (chat id 9045576850) dengan /tambahakses, /banakses, /unbanakses, dan /akses. Centang biru dikelola dengan /centang dan /uncentang.
