# Bot Telegram bypasszam.web.id

Bot admin untuk website bypasszam.web.id. Bot memakai Supabase yang sama dengan website, jadi kode redeem, saldo, role, dan user langsung aktif (real time).

## Fitur

- `/start` — kirim banner video + tombol ke website.
- Kirim kode akses langsung (tanpa `/login`) — terhubung sebagai admin bot. Kode diatur lewat secret `ADMIN_PASSWORD`.
- Panel admin ada di bot: tombol `Setadmin Redem`, `Setadmin User`, dan `Setadmin Zam (Konfigurasi)` di menu utama, atau perintah `/setadminredem`, `/setadminuser`, `/setadminzam`. Halaman web lama tetap dihapus; URL `/setadmin*` di website sekarang jebakan ban.
- `/centang <username>` — beri centang biru ke user; `/uncentang <username>` — hapus centang biru. Username `zam` selalu punya centang biru otomatis.
- `/saldo [username]` — lihat daftar user yang punya saldo, atau detail saldo satu user beserta riwayat asal saldonya (dari kode saldo/refund, tukar role, tukar limit, toko). Butuh `supabase-lockdown.sql` terbaru.
- `/developer <username>` — jadikan user lain role developer. Role developer tidak bisa dibeli lewat website atau didapat lewat register; hanya lewat bot admin.
- `/help` — daftar semua perintah.

## Secret / environment variable

Simpan di Settings → Project settings → Secrets (Freebuff) atau di environment server:

| Nama | Wajib | Isi |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | ya | Token bot dari @BotFather |
| `ADMIN_PASSWORD` | ya | Kode akses admin bot, dikirim langsung ke bot tanpa `/login` |
| `SUPABASE_ADMIN_PASSWORD` | ya | Password admin website untuk perintah admin bot |
| `OWNER_CHAT_IDS` | tidak | Chat id pemilik bot yang boleh menambah/ban/unban akses (default `9045576850`) |
| `ADMIN_CHAT_IDS` | tidak | Daftar chat id yang langsung diberi akses bot, pisah koma |
| `SUPABASE_URL` | tidak | Default dari `config.json` |
| `SUPABASE_ANON_KEY` | tidak | Default dari `config.json` |

Catatan: password `202014` saat dicek ditolak oleh `verify_redem_admin` di Supabase. Isi `SUPABASE_ADMIN_PASSWORD` dengan password admin website yang benar.

## Menjalankan

Butuh Node.js 18+ dan internet. Tidak ada dependency.

```bash
cd bot
npm run check   # cek token Telegram + koneksi Supabase
npm start
```

Bot memakai long polling, jadi tidak butuh domain atau port. Jalankan di VPS, container, atau hosting Node (Railway, Render, dll.). GitHub Pages tidak bisa menjalankan bot.

Untuk deploy ke website (GitHub Pages), commit folder `bot/` ini ke repo `juliyatin422-commits/bypasszam`.
