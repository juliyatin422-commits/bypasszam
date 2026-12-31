# Bot Telegram bypasszam.web.id

Bot admin untuk website bypasszam.web.id. Bot memakai Supabase yang sama dengan website, jadi kode redeem, saldo, role, dan user langsung aktif (real time).

## Fitur

- `/start` — kirim banner video + tombol ke website.
- Kirim kode akses langsung (tanpa `/login`) — terhubung sebagai admin bot. Kode diatur lewat secret `ADMIN_PASSWORD`.
- `/setadminredem` — panel redeem: buat kode redeem role, buat kode saldo, daftar kode, hapus kode, kelola role, ubah password admin website.
- `/setadminuser` — panel user: lihat/cari user, buat akun, ubah role, centang biru, aktif/nonaktif, hapus user.
- `/centang <username>` — beri centang biru ke user; `/uncentang <username>` — hapus centang biru. Username `zam` selalu punya centang biru otomatis.
- `/setadminzam` — panel konfigurasi: lihat/ubah API key dan proxy URL.
- `/help` — daftar semua perintah.

## Secret / environment variable

Simpan di Settings → Project settings → Secrets (Freebuff) atau di environment server:

| Nama | Wajib | Isi |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | ya | Token bot dari @BotFather |
| `ADMIN_PASSWORD` | ya | Kode akses admin bot, dikirim langsung ke bot tanpa `/login` |
| `SUPABASE_ADMIN_PASSWORD` | ya | Password admin panel website (yang dipakai di /setadminredem) |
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
