#!/usr/bin/env node
// Bot Telegram kecil: tautkan WhatsApp, lalu kirim pesan dari Telegram.
// Env: TELEGRAM_BOT_TOKEN, ADMIN_PASSWORD, ADMIN_CHAT_IDS (opsional).
// Jalankan: npm install && npm start

import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createWaSender } from './index.js';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const TOKEN = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
const ADMIN_PASSWORD = String(process.env.ADMIN_PASSWORD || '');
const ALLOWED_CHATS = String(process.env.ADMIN_CHAT_IDS || '')
  .split(',').map((s) => s.trim()).filter(Boolean);

const API = `https://api.telegram.org/bot${TOKEN}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ADMINS = new Set();

async function tg(method, body = {}) {
  const res = await fetch(`${API}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!data || !data.ok) throw new Error(data?.description || `Telegram HTTP ${res.status}`);
  return data.result;
}

async function send(chatId, text) {
  await tg('sendMessage', { chat_id: chatId, text, disable_web_page_preview: true });
}

const wa = createWaSender({
  authDir: process.env.WA_AUTH_DIR || path.join(DIR, '.wa-auth'),
  stateFile: path.join(DIR, '.wa-state.json'),
  onNotify: async (text) => {
    const targets = new Set();
    if (wa.info().chatId) targets.add(wa.info().chatId);
    for (const id of ADMINS) targets.add(id);
    for (const t of targets) {
      try { await send(t, text); } catch (e) {}
    }
  },
});

const HELP =
  'BOT TELEGRAM → WHATSAPP\n\n' +
  '/login <password> — masuk admin\n' +
  '/pair <nomor> — minta kode pairing WhatsApp (contoh: /pair 08123456789)\n' +
  '/wa <nomor> <pesan> — kirim pesan WhatsApp\n' +
  '/wastatus — cek status WhatsApp\n' +
  '/waoff — putuskan WhatsApp dan hapus sesi\n' +
  '/logout — keluar admin';

async function requireAdmin(chatId) {
  if (ADMINS.has(chatId)) return true;
  await send(chatId, '🔒 Khusus admin. Ketik: /login <password>');
  return false;
}

async function handleMessage(msg) {
  const chatId = msg.chat.id;
  const text = (msg.text || '').trim();
  if (!text.startsWith('/')) return;
  const parts = text.split(/\s+/);
  const cmd = parts[0].toLowerCase().split('@')[0];
  const args = parts.slice(1);

  if (cmd === '/start' || cmd === '/help') {
    await send(chatId, HELP);
    return;
  }

  if (cmd === '/login' || cmd === '/admin') {
    if (ALLOWED_CHATS.length && !ALLOWED_CHATS.includes(String(chatId))) {
      await send(chatId, '🚫 Chat ini tidak diizinkan menjadi admin bot.');
      return;
    }
    if (!ADMIN_PASSWORD) {
      await send(chatId, '⚠️ ADMIN_PASSWORD belum diatur. Simpan sebagai environment variable lalu restart bot.');
      return;
    }
    if (!args.length) {
      await send(chatId, 'Ketik: /login <password>');
      return;
    }
    if (args.join(' ') === ADMIN_PASSWORD) {
      ADMINS.add(chatId);
      await send(chatId, '✅ Login admin berhasil.\n\n' + HELP);
    } else {
      await send(chatId, '❌ Password salah.');
    }
    return;
  }

  if (cmd === '/logout') {
    ADMINS.delete(chatId);
    await send(chatId, '👋 Sudah keluar dari mode admin.');
    return;
  }

  if (!(await requireAdmin(chatId))) return;

  if (cmd === '/pair') {
    const number = wa.normalizeNumber(args.join(' '));
    if (!number) {
      await send(chatId, 'Format: /pair <nomor WhatsApp>\nContoh: /pair 08123456789');
      return;
    }
    await send(chatId, `⏳ Meminta kode pairing WhatsApp untuk +${number}...`);
    try {
      const code = await wa.pair(chatId, number);
      await send(
        chatId,
        `🔗 KODE PAIRING WHATSAPP\n\n${code}\n\nCara pakai:\n` +
          `1. Buka WhatsApp di HP nomor +${number}.\n` +
          '2. Perangkat tertaut → Tautkan perangkat → Tautkan dengan nomor telepon.\n' +
          '3. Masukkan kode di atas.',
      );
    } catch (e) {
      await send(chatId, `❌ Gagal pairing: ${e.message}`);
    }
    return;
  }

  if (cmd === '/wastatus') {
    const info = wa.info();
    await send(
      chatId,
      `📱 WhatsApp: ${info.status}${info.number ? ` (+${info.number})` : ''}\n\n` +
        '/pair <nomor> — tautkan WhatsApp\n/wa <nomor> <pesan> — kirim pesan WA\n/waoff — putuskan WhatsApp',
    );
    return;
  }

  if (cmd === '/waoff' || cmd === '/unpair') {
    await wa.off();
    await send(chatId, 'WhatsApp diputuskan dan sesinya dihapus.');
    return;
  }

  if (cmd === '/wa') {
    if (args.length < 2) {
      await send(chatId, 'Format: /wa <nomor> <pesan>\nContoh: /wa 08123456789 halo dari Telegram');
      return;
    }
    const number = args[0];
    const message = args.slice(1).join(' ').trim();
    try {
      await wa.send(number, message);
      await send(chatId, `✅ Terkirim ke +${wa.normalizeNumber(number)}.`);
    } catch (e) {
      await send(chatId, `❌ Gagal kirim WA: ${e.message}`);
    }
    return;
  }
}

async function main() {
  if (!TOKEN) {
    console.error('TELEGRAM_BOT_TOKEN belum diatur.');
    process.exit(1);
  }
  if (!ADMIN_PASSWORD) {
    console.error('PERINGATAN: ADMIN_PASSWORD belum diatur. Login admin akan ditolak.');
  }
  const me = await tg('getMe');
  console.log(`Bot jalan sebagai @${me.username}.`);
  wa.resume().catch((e) => console.log('WhatsApp resume:', e.message));

  let offset = 0;
  while (true) {
    try {
      const updates = await tg('getUpdates', { offset, timeout: 30, allowed_updates: ['message'] });
      for (const u of updates) {
        offset = u.update_id + 1;
        if (u.message) handleMessage(u.message).catch((e) => console.error('error:', e.message));
      }
    } catch (e) {
      console.error('poll error:', e.message);
      await sleep(2000);
    }
  }
}

main().catch((e) => {
  console.error('Fatal:', e.message);
  process.exit(1);
});
