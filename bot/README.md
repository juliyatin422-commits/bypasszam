# Bot Telegram bypasszam.web.id

Bot admin untuk website bypasszam.web.id. Bot memakai Supabase yang sama dengan website, jadi kode redeem, saldo, role, dan user langsung aktif (real time).

## Fitur

- `/start` — kirim banner video + tombol ke website.
- `/login <password>` — login admin di bot. Password bot diatur lewat secret `ADMIN_PASSWORD` (misal `202014`).
- `/setadminredem` — panel redeem: buat kode redeem role, buat kode saldo, daftar kode, hapus kode, kelola role, ubah password admin website.
- `/setadminuser` — panel user: lihat/cari user, buat akun, ubah role, aktif/nonaktif, hapus user.
- `/setadminzam` — panel konfigurasi: lihat/ubah API key dan proxy URL.
- `/help` — daftar semua perintah.

## Secret / environment variable

Simpan di Settings → Project settings → Secrets (Freebuff) atau di environment server:

| Nama | Wajib | Isi |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | ya | Token bot dari @BotFather |
| `ADMIN_PASSWORD` | ya | Password login admin bot, misal `202014` |
| `SUPABASE_ADMIN_PASSWORD` | ya | Password admin panel website (yang dipakai di /setadminredem) |
| `ADMIN_CHAT_IDS` | tidak | Daftar chat id admin, pisah koma |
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
