/* Guard: deteksi bot, cek ban IP, dan tampilkan layar banned. */
(function () {
  'use strict';

  var SB_URL = 'https://vwbbhxuyleesjtpezxet.supabase.co';
  var SB_KEY = 'sb_publishable_DKiD1lsB5PIsUfZmZhfrWg_hTxexCL0';
  var CONTACT_URL = 'https://t.me/highslayer';

  var shown = false;

  function rpc(name, body) {
    return fetch(SB_URL + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: {
        apikey: SB_KEY,
        Authorization: 'Bearer ' + SB_KEY,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body || {})
    }).then(function (r) {
      if (!r.ok) return null;
      return r.json().catch(function () { return null; });
    }).catch(function () { return null; });
  }

  function fetchJson(url, ms) {
    return new Promise(function (resolve) {
      var done = false;
      var timer = setTimeout(function () {
        if (!done) { done = true; resolve(null); }
      }, ms || 3500);
      fetch(url, { cache: 'no-store' }).then(function (r) {
        return r.ok ? r.json() : null;
      }).then(function (d) {
        if (done) return;
        done = true; clearTimeout(timer); resolve(d);
      }).catch(function () {
        if (done) return;
        done = true; clearTimeout(timer); resolve(null);
      });
    });
  }

  function getIp() {
    return fetchJson('https://api.ipify.org?format=json').then(function (d) {
      if (d && d.ip) return String(d.ip);
      return fetchJson('https://api64.ipify.org?format=json').then(function (d2) {
        if (d2 && d2.ip) return String(d2.ip);
        return fetchJson('https://ipwho.is/').then(function (d3) {
          return d3 && d3.ip ? String(d3.ip) : '';
        });
      });
    });
  }

  function detectBot() {
    try {
      if (navigator.webdriver === true) return 'webdriver';
      var ua = String(navigator.userAgent || '');
      if (/HeadlessChrome|PhantomJS|Puppeteer|Playwright|Selenium|Lighthouse/i.test(ua)) return 'headless';
      // Hanya pola bot/otomasi yang jelas. Jangan pakai kata "bot" polos
      // karena nama HP seperti CUBOT ikut cocok.
      if (/(googlebot|bingbot|yandexbot|duckduckbot|baiduspider|slurp|yeti|applebot|petalbot|semrushbot|ahrefsbot|mj12bot|dotbot|blexbot|crawler|spider|curl\/|wget\/|python-requests|python-urllib|node-fetch|axios\/|go-http-client|scrapy|postmanruntime|insomnia|okhttp|libwww-perl|ruby\/|php\/|apache-httpclient|feedfetcher|facebookexternalhit|whatsapp\/|telegrambot|discordbot|slackbot|twitterbot)/i.test(ua)) return 'user-agent';
    } catch (e) {}
    return '';
  }

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, function (m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m];
    });
  }

  var CSS = [
    '#zGuard{position:fixed;inset:0;z-index:2147483647;background:#050506;color:#ff2b3a;font-family:"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,monospace;display:flex;align-items:center;justify-content:center;overflow:hidden;padding:18px}',
    '#zGuard *{box-sizing:border-box}',
    '#zGuard .zg-scan{position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(255,43,58,.09) 0px,rgba(255,43,58,.09) 1px,transparent 1px,transparent 4px);pointer-events:none;animation:zgScan 5s linear infinite}',
    '#zGuard .zg-glow{position:absolute;width:70vw;height:70vw;max-width:820px;max-height:820px;border-radius:50%;background:radial-gradient(circle,rgba(255,43,58,.22),transparent 65%);pointer-events:none;animation:zgPulseBg 3.2s ease-in-out infinite}',
    '#zGuard .zg-box{position:relative;width:min(720px,94vw);border:1px solid rgba(255,43,58,.55);background:rgba(10,0,2,.88);box-shadow:0 0 60px rgba(255,43,58,.28),inset 0 0 90px rgba(255,43,58,.06);padding:22px;border-radius:14px;animation:zgIn .5s ease both}',
    '#zGuard .zg-top{display:flex;align-items:center;gap:8px;font-size:10px;letter-spacing:.18em;color:#ff8a93;text-transform:uppercase;border-bottom:1px solid rgba(255,43,58,.3);padding-bottom:10px}',
    '#zGuard .zg-dot{width:8px;height:8px;border-radius:50%;background:#ff2b3a;box-shadow:0 0 12px #ff2b3a;animation:zgBlink 1s steps(2) infinite}',
    '#zGuard .zg-code{margin-left:auto;color:#ff2b3a;font-weight:700}',
    '#zGuard .zg-ban{position:relative;font-size:clamp(50px,14vw,118px);font-weight:800;letter-spacing:.05em;line-height:1;text-align:center;margin:24px 0 8px;color:#ff2b3a;text-shadow:0 0 28px rgba(255,43,58,.7);animation:zgGlitch 2.2s infinite}',
    '#zGuard .zg-ban:before,#zGuard .zg-ban:after{content:attr(data-text);position:absolute;inset:0;pointer-events:none;mix-blend-mode:screen}',
    '#zGuard .zg-ban:before{color:#00f5ff;transform:translate(3px,-2px);animation:zgGlitchA 1.7s infinite steps(2)}',
    '#zGuard .zg-ban:after{color:#fff;transform:translate(-3px,2px);opacity:.75;animation:zgGlitchB 2.1s infinite steps(2)}',
    '#zGuard .zg-sub{text-align:center;font-size:13px;color:#ffd0d4;letter-spacing:.08em;margin-bottom:16px}',
    '#zGuard .zg-term{background:rgba(255,43,58,.06);border:1px solid rgba(255,43,58,.25);border-radius:10px;padding:12px 14px;font-size:12px;line-height:1.8;color:#ff9aa2;white-space:pre-wrap;word-break:break-word;min-height:104px;margin:0}',
    '#zGuard .zg-term b{color:#fff}',
    '#zGuard .zg-cursor{display:inline-block;width:7px;height:13px;background:#ff2b3a;vertical-align:-2px;margin-left:2px;animation:zgBlink .8s steps(2) infinite}',
    '#zGuard .zg-contact{margin-top:16px;text-align:center;font-size:14px;color:#fff;letter-spacing:.02em;animation:zgPulse 2.2s ease-in-out infinite}',
    '#zGuard .zg-contact a{color:#ff2b3a;text-decoration:none;font-weight:700;border-bottom:1px solid #ff2b3a}',
    '#zGuard .zg-foot{margin-top:10px;text-align:center;font-size:10px;letter-spacing:.2em;color:#7a2c33}',
    '@keyframes zgScan{from{background-position:0 0}to{background-position:0 160px}}',
    '@keyframes zgBlink{0%,49%{opacity:1}50%,100%{opacity:.15}}',
    '@keyframes zgPulseBg{0%,100%{opacity:.55}50%{opacity:1}}',
    '@keyframes zgPulse{0%,100%{opacity:.85}50%{opacity:1}}',
    '@keyframes zgIn{from{opacity:0;transform:translateY(14px) scale(.98)}to{opacity:1;transform:none}}',
    '@keyframes zgGlitch{0%,88%,100%{transform:translate(0,0)}90%{transform:translate(-2px,1px) skewX(-2deg)}92%{transform:translate(2px,-1px) skewX(2deg)}94%{transform:translate(-1px,0)}}',
    '@keyframes zgGlitchA{0%,80%,100%{clip-path:inset(0 0 0 0);opacity:.55}82%{clip-path:inset(12% 0 62% 0);opacity:1}86%{clip-path:inset(58% 0 12% 0);opacity:1}}',
    '@keyframes zgGlitchB{0%,74%,100%{clip-path:inset(0 0 0 0);opacity:.4}76%{clip-path:inset(40% 0 35% 0);opacity:.9}80%{clip-path:inset(72% 0 4% 0);opacity:.9}}'
  ].join('');

  function buildOverlay(ip, info) {
    var permanent = info.permanent !== false;
    var until = '';
    if (!permanent && info.expires_at) {
      var d = new Date(info.expires_at);
      if (!isNaN(d.getTime())) {
        until = d.toLocaleString('id-ID', {
          day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
        });
      }
    }
    var sub = permanent
      ? 'Akses kamu diblokir permanen dari situs ini.'
      : ('Akses diblokir sementara' + (until ? ' sampai ' + until : '') + '.');
    var statusLine = permanent
      ? 'DIBLOKIR PERMANEN'
      : ('DIBLOKIR SEMENTARA' + (until ? ' sampai ' + until : ''));

    var lines = [
      '> memeriksa browser................ <b>TERDETEKSI BOT</b>',
      '> mencatat alamat IP............... <b>' + esc(ip || 'tidak diketahui') + '</b>',
      '> menulis aturan blokir............ <b>' + esc(statusLine) + '</b>',
      '> status akses..................... <b>DITOLAK</b>'
    ];

    var root = document.createElement('div');
    root.id = 'zGuard';
    root.setAttribute('role', 'alertdialog');
    root.setAttribute('aria-label', 'Akses diblokir');
    root.innerHTML =
      '<style>' + CSS + '</style>' +
      '<div class="zg-scan"></div>' +
      '<div class="zg-glow"></div>' +
      '<div class="zg-box">' +
        '<div class="zg-top"><span class="zg-dot"></span><span>Security Gateway · bypasszam.web.id</span><span class="zg-code">403</span></div>' +
        '<div class="zg-ban" data-text="BANNED">BANNED</div>' +
        '<div class="zg-sub">' + esc(sub) + '</div>' +
        '<pre class="zg-term" id="zgTerm"></pre>' +
        '<div class="zg-contact">merasa salah ?hubungi <a href="' + CONTACT_URL + '" target="_blank" rel="noopener noreferrer">@highslayer</a></div>' +
        '<div class="zg-foot">SEMUA AKTIVITAS TERCATAT · JANGAN COBA LAGI</div>' +
      '</div>';

    document.title = 'BANNED · bypasszam.web.id';
    if (document.body) {
      document.body.appendChild(root);
      document.body.style.overflow = 'hidden';
    } else {
      document.documentElement.appendChild(root);
    }

    var term = root.querySelector('#zgTerm');
    var text = lines.join('\n') + '\n';
    var i = 0;
    var cursor = document.createElement('span');
    cursor.className = 'zg-cursor';
    function step() {
      if (i >= text.length) {
        cursor.remove();
        return;
      }
      i += 2;
      term.innerHTML = text.slice(0, i) + '<span class="zg-cursor"></span>';
      setTimeout(step, 26);
    }
    setTimeout(step, 350);
  }

  function showBan(ip, info) {
    if (shown) return;
    shown = true;
    info = info || {};
    try {
      if (document.body) {
        document.body.style.overflow = 'hidden';
      } else {
        var st = document.createElement('style');
        st.textContent = 'html{overflow:hidden}body{overflow:hidden}';
        document.documentElement.appendChild(st);
      }
    } catch (e) {}
    if (document.body) {
      buildOverlay(ip, info);
    } else {
      document.addEventListener('DOMContentLoaded', function () {
        buildOverlay(ip, info);
      }, { once: true });
    }
  }

  var botReason = detectBot();

  if (botReason) {
    showBan('', { permanent: true });
    getIp().then(function (ip) {
      return rpc('public_report_bot', { p_ip: ip || 'unknown', p_reason: 'bot: ' + botReason }).then(function () {
        var term = document.getElementById('zgTerm');
        if (term) {
          var sub = document.querySelector('#zGuard .zg-sub');
          if (sub) sub.textContent = 'Akses kamu diblokir permanen dari situs ini.';
        }
      });
    });
    return;
  }

  function getUsername() {
    try {
      var keys = ['bypasszamz_auth_user_v1'];
      for (var i = 0; i < keys.length; i++) {
        var raw = localStorage.getItem(keys[i]);
        if (!raw) continue;
        var u = JSON.parse(raw);
        if (u && u.username) return String(u.username);
      }
    } catch (e) {}
    try {
      var parts = String(document.cookie || '').split(';');
      for (var j = 0; j < parts.length; j++) {
        var item = parts[j].trim();
        if (item.indexOf('bypasszamz_auth_v1=') === 0) {
          var c = JSON.parse(decodeURIComponent(item.slice('bypasszamz_auth_v1='.length)));
          if (c && c.username) return String(c.username);
        }
      }
    } catch (e3) {}
    return '';
  }

  function getTgChat() {
    try {
      var m = String(location.search || '').match(/[?&]tg=([0-9-]{3,30})/);
      if (m) {
        localStorage.setItem('bypasszamz_tg_v1', m[1]);
        return m[1];
      }
      var saved = localStorage.getItem('bypasszamz_tg_v1');
      return saved && /^[0-9-]{3,30}$/.test(saved) ? saved : '';
    } catch (e) { return ''; }
  }

  function activeBan(res) {
    if (!res || !res.banned) return null;
    var permanent = res.permanent !== false;
    if (!permanent && res.expires_at) {
      var exp = new Date(res.expires_at).getTime();
      if (isFinite(exp) && exp <= Date.now()) return null;
    }
    return res;
  }

  var uname = getUsername();
  if (uname) {
    rpc('public_check_ban_user', { p_username: uname }).then(function (res) {
      var b = activeBan(res);
      if (b) showBan('', b);
    });
  }

  getIp().then(function (ip) {
    if (!ip) return;
    if (uname) {
      rpc('public_track_user', { p_username: uname, p_ip: ip });
    }
    var tgChat = getTgChat();
    if (tgChat) {
      rpc('public_track_tg', { p_chat_id: tgChat, p_ip: ip });
    }
    return rpc('public_check_ban', { p_ip: ip }).then(function (res) {
      var b = activeBan(res);
      if (b) showBan(ip, b);
    });
  });
})();
