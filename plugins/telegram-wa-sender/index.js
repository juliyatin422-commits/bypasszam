// Plugin WhatsApp sender untuk bot Telegram.
// Tautkan nomor pakai kode pairing, lalu kirim pesan lewat perintah Telegram.
// Butuh: npm install @whiskeysockets/baileys (Node 18+).

import fs from 'node:fs';
import path from 'node:path';

const noop = () => {};
function silentLogger() {
  const l = { level: 'silent', trace: noop, debug: noop, info: noop, warn: noop, error: noop, fatal: noop };
  l.child = () => l;
  return l;
}

export function normalizeNumber(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('0')) d = '62' + d.slice(1);
  else if (d.startsWith('8')) d = '62' + d;
  if (d.length < 10 || d.length > 15) return '';
  return d;
}

/**
 * Buat pengirim WhatsApp.
 * @param {object} opts
 * @param {string} [opts.authDir]     folder sesi WhatsApp (default: ./.wa-auth)
 * @param {string} [opts.stateFile]   file nomor tersimpan (default: ./.wa-state.json)
 * @param {(text:string)=>Promise<void>|void} [opts.onNotify]  kabar status ke pemilik bot
 */
export function createWaSender(opts = {}) {
  const authDir = opts.authDir || path.join(process.cwd(), '.wa-auth');
  const stateFile = opts.stateFile || path.join(process.cwd(), '.wa-state.json');
  const onNotify = typeof opts.onNotify === 'function' ? opts.onNotify : noop;

  let sock = null;
  let status = 'mati';
  let chatId = null;
  let ownNumber = '';
  let busy = false;
  const sentIds = new Set();

  const keep = (set, id, max = 500) => {
    if (!id) return;
    set.add(String(id));
    if (set.size > max) set.delete(set.values().next().value);
  };

  function saveState() {
    try {
      fs.writeFileSync(stateFile, JSON.stringify({ chatId, number: ownNumber }));
    } catch (e) {}
  }

  function loadState() {
    try {
      const s = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
      if (s && s.chatId) chatId = s.chatId;
      if (s && s.number) ownNumber = String(s.number);
    } catch (e) {}
  }

  function clearAuth() {
    try {
      fs.rmSync(authDir, { recursive: true, force: true });
    } catch (e) {}
  }

  function isRegistered() {
    try {
      const creds = JSON.parse(fs.readFileSync(path.join(authDir, 'creds.json'), 'utf8'));
      return !!(creds && creds.registered);
    } catch (e) {
      return false;
    }
  }

  async function notify(text) {
    try {
      await onNotify(text);
    } catch (e) {}
  }

  async function dropSocket() {
    const s = sock;
    sock = null;
    if (!s) return;
    try { s.ev.removeAllListeners('connection.update'); } catch (e) {}
    try { s.ev.removeAllListeners('creds.update'); } catch (e) {}
    try { await s.disconnect(); } catch (e) {}
    try { await s.destroy?.(); } catch (e) {}
  }

  async function open({ pairNumber = '' } = {}) {
    let baileys;
    try {
      baileys = await import('@whiskeysockets/baileys');
    } catch (e) {
      throw new Error('library WhatsApp belum terpasang (jalankan npm install)');
    }
    const makeWASocket = baileys.default;
    const { useMultiFileAuthState, Browsers, DisconnectReason, makeCacheableSignalKeyStore } = baileys;

    await dropSocket();
    fs.mkdirSync(authDir, { recursive: true });
    const { state, saveCreds } = await useMultiFileAuthState(authDir);
    const logger = silentLogger();
    const s = makeWASocket({
      auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, logger) },
      logger,
      browser: Browsers.ubuntu('Chrome'),
      autoConnect: false,
      markOnlineOnConnect: false,
      syncFullHistory: false,
    });
    sock = s;
    status = 'menyambung';

    let requested = false;
    let resolveCode, rejectCode;
    const codePromise = pairNumber
      ? new Promise((res, rej) => { resolveCode = res; rejectCode = rej; })
      : null;

    s.ev.on('creds.update', saveCreds);

    s.ev.on('connection.update', async (u) => {
      try {
        if (u.qr && pairNumber && !requested && !state.creds.registered) {
          requested = true;
          try {
            const code = await s.requestPairingCode(pairNumber);
            if (resolveCode) resolveCode(code);
          } catch (e) {
            if (rejectCode) rejectCode(e);
          }
        }
        if (u.connection === 'open') {
          status = 'tersambung';
          const id = String(s.user?.id || '');
          const num = id.split(':')[0].split('@')[0];
          if (num) {
            ownNumber = num;
            saveState();
          }
          await notify(`✅ WhatsApp tersambung${num ? ` (+${num})` : ''}.`);
        }
        if (u.connection === 'close') {
          const sc = u.lastDisconnect?.error?.output?.statusCode;
          if (sc === DisconnectReason?.loggedOut) {
            status = 'keluar';
            clearAuth();
            await notify('⚠️ WhatsApp keluar/terputus. Tautkan lagi dengan /pair <nomor>.');
          } else {
            status = 'menyambung ulang';
            if (sock === s && isRegistered() && !pairNumber) {
              setTimeout(() => {
                if (sock === s) open().catch((e) => console.log('WhatsApp gagal menyambung ulang:', e.message));
              }, 3000);
            }
          }
        }
      } catch (e) {}
    });

    // Catat pesan yang dikirim bot sendiri supaya tidak dianggap pesan masuk.
    s.ev.on('messages.upsert', (ev) => {
      try {
        if (!ev || !Array.isArray(ev.messages)) return;
        for (const m of ev.messages) {
          if (m?.key?.fromMe) keep(sentIds, m.key.id);
        }
      } catch (e) {}
    });

    const conn = s.connect().catch((e) => {
      if (rejectCode) rejectCode(e);
    });

    if (!codePromise) {
      await conn;
      return null;
    }
    let timer;
    const timeout = new Promise((_, rej) => {
      timer = setTimeout(() => rej(new Error('WhatsApp tidak memberi kode (timeout). Coba /pair lagi.')), 60000);
    });
    try {
      return await Promise.race([codePromise, timeout]);
    } finally {
      clearTimeout(timer);
      codePromise.catch(() => {});
      timeout.catch(() => {});
      conn.catch(() => {});
    }
  }

  async function pair(id, number) {
    if (busy) throw new Error('Masih ada permintaan pairing yang jalan. Tunggu sebentar lalu coba lagi.');
    if (isRegistered()) throw new Error('WhatsApp sudah tertaut. Pakai /waoff dulu kalau mau ganti nomor.');
    const num = normalizeNumber(number);
    if (!num) throw new Error('Nomor WhatsApp tidak valid. Contoh: /pair 08123456789');
    busy = true;
    try {
      chatId = id;
      saveState();
      clearAuth();
      return await open({ pairNumber: num });
    } finally {
      busy = false;
    }
  }

  async function send(number, message) {
    const num = normalizeNumber(number);
    if (!num) throw new Error('Nomor WhatsApp tidak valid.');
    if (!message) throw new Error('Pesannya kosong.');
    if (!sock || status !== 'tersambung') {
      throw new Error('WhatsApp belum tersambung. Tautkan dulu dengan /pair <nomor>.');
    }
    let exists = true;
    try {
      const res = await sock.onWhatsApp(num);
      if (Array.isArray(res)) exists = res.some((r) => r && r.exists !== false);
    } catch (e) {}
    if (!exists) throw new Error(`Nomor +${num} tidak terdaftar di WhatsApp.`);
    const sent = await sock.sendMessage(`${num}@s.whatsapp.net`, { text: message });
    keep(sentIds, sent?.key?.id);
  }

  async function off() {
    const s = sock;
    await dropSocket();
    try { await s?.logout?.(); } catch (e) {}
    clearAuth();
    status = 'mati';
    ownNumber = '';
    saveState();
  }

  async function resume() {
    loadState();
    if (!isRegistered()) return;
    try {
      await open();
    } catch (e) {
      console.log('WhatsApp gagal disambungkan ulang:', e.message);
    }
  }

  function info() {
    const id = sock?.user?.id ? String(sock.user.id).split(':')[0].split('@')[0] : ownNumber;
    return { status, number: id || '', chatId };
  }

  return { pair, send, off, resume, info, normalizeNumber };
}
