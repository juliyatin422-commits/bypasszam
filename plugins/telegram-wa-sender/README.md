# Telegram → WhatsApp Sender

Plugin kecil untuk bot Telegram. Tautkan nomor WhatsApp lewat kode pairing, lalu kirim pesan WhatsApp dari chat Telegram.

## Isi folder

- `index.js` — plugin: `createWaSender()` untuk dipakai di bot Telegram lain.
- `bot.js` — bot Telegram siap pakai (hanya perintah WhatsApp).
- `package.json` — dependency `@whiskeysockets/baileys`.

## Cara pakai (bot siap pakai)

1. Butuh Node 18 atau lebih baru.
2. Isi environment variable:
   - `TELEGRAM_BOT_TOKEN` — token bot dari @BotFather.
   - `ADMIN_PASSWORD` — password untuk `/login`.
   - `ADMIN_CHAT_IDS` (opsional) — daftar chat id admin, pisah koma.
3. Jalankan:

```bash
npm install
npm start
```

4. Di chat bot Telegram, ketik `/login <password>`.
5. Ketik `/pair 08123456789`. Bot mengirim kode pairing.
6. Di HP: WhatsApp → Perangkat tertaut → Tautkan perangkat → Tautkan dengan nomor telepon → masukkan kode.
7. Kirim pesan: `/wa 08123456789 halo`.

Perintah:

| Perintah | Fungsi |
| --- | --- |
| `/login <password>` | Masuk admin |
| `/pair <nomor>` | Minta kode pairing WhatsApp |
| `/wa <nomor> <pesan>` | Kirim pesan WhatsApp |
| `/wastatus` | Cek status WhatsApp |
| `/waoff` | Putuskan WhatsApp dan hapus sesi |
| `/logout` | Keluar admin |

Sesi WhatsApp disimpan di folder `.wa-auth/`. Jangan bagikan folder ini ke orang lain.

## Pakai sebagai plugin di bot lain

```js
import { createWaSender } from './index.js';

const wa = createWaSender({
  authDir: './.wa-auth',
  onNotify: (text) => send(chatId, text),
});

const code = await wa.pair(chatId, '08123456789');
await wa.send('08123456789', 'halo dari Telegram');
console.log(wa.info());
await wa.off();
```

Saat bot hidup lagi, panggil `wa.resume()` supaya sesi tersimpan langsung tersambung.
