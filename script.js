/* Supabase key-safe helpers */
function cleanSupabaseUrl(u) {
  return String(u || '').trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
}

function supabaseHeaders(key, extra = {}) {
  const h = { 'apikey': key, ...extra };
  if (String(key || '').startsWith('eyJ')) {
    h['Authorization'] = `Bearer ${key}`;
  }
  return h;
}


/* ==================== ROLE, REDEEM CODE & LIMIT SYSTEM ==================== */
const DAILY_LIMIT_MAX = 3;
const DAILY_LIMIT_KEY = 'bypasszamz_daily_limit_v1';
const USER_ROLE_KEY = 'bypasszamz_user_role_v1';

const UI_THEME_KEY = 'bypasszamz_ui_theme_v1';

function canUseLiquidGlass(roleObj) {
  const r = roleObj || loadUserRole();
  return r.role === 'premium' || r.role === 'premium_trial' || r.role === 'admin';
}

function getPreferredTheme(roleObj) {
  if (!canUseLiquidGlass(roleObj)) return 'glass';
  try {
    const saved = localStorage.getItem(UI_THEME_KEY);
    if (saved === 'glass' || saved === 'liquid') return saved;
  } catch (e) {}
  return 'liquid'; // Default Liquid Glass for Premium / Trial / Admin
}

function applyUiTheme(roleObj) {
  const r = roleObj || loadUserRole();
  const allowed = canUseLiquidGlass(r);
  const theme = getPreferredTheme(r);

  document.body.classList.remove('theme-liquid', 'theme-glass');
  document.body.classList.add(theme === 'liquid' ? 'theme-liquid' : 'theme-glass');

  const wrap = document.getElementById('themeToggleWrap');
  if (wrap) {
    wrap.classList.toggle('hidden', !allowed);
  }
  const hBadge = document.getElementById('headerThemeBadge');
  if (hBadge) {
    hBadge.textContent = theme === 'liquid' ? 'Liquid Glass' : 'Glass Dark';
  }

  document.querySelectorAll('.ui-theme-btn').forEach(btn => {
    const active = btn.dataset.uiTheme === theme;
    if (active) {
      btn.className = 'ui-theme-btn px-3 py-1 rounded-full text-[11px] font-semibold transition bg-white text-black';
    } else {
      btn.className = 'ui-theme-btn px-3 py-1 rounded-full text-[11px] font-medium transition text-white/60 hover:text-white';
    }
  });
}

let themeSwitcherBound = false;
function setupThemeSwitcher() {
  if (!themeSwitcherBound) {
    themeSwitcherBound = true;
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('.ui-theme-btn');
      if (!btn) return;
      if (!canUseLiquidGlass()) {
        showToast('Liquid Glass khusus Premium, Trial & Admin');
        return;
      }
      const target = btn.dataset.uiTheme === 'glass' ? 'glass' : 'liquid';
      try {
        localStorage.setItem(UI_THEME_KEY, target);
      } catch (err) {}
      applyUiTheme();
      if (target === 'liquid') closeDrawer();
      showToast(target === 'liquid' ? 'Tema: Liquid Glass' : 'Tema: Glassmorphism');
    });

    // Floating bottom Navigation (delegated, uses window.appSetView so it ALWAYS fires)
    document.addEventListener('click', (e) => {
      const navItem = e.target.closest('[data-fnav]');
      if (navItem) {
        e.preventDefault();
        e.stopPropagation();
        const targetView = navItem.dataset.fnav;
        if (typeof window.appSetView === 'function') {
          window.appSetView(targetView);
        } else {
          const vb = document.getElementById('viewBypass');
          const va = document.getElementById('viewAllowed');
          if (targetView === 'bypass') {
            vb?.classList.remove('hidden');
            va?.classList.add('hidden');
          } else {
            vb?.classList.add('hidden');
            va?.classList.remove('hidden');
          }
        }
        document.querySelectorAll('.fnav-item').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.fnav === targetView);
        });
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      const cBtn = e.target.closest('#centerActionBtn');
      if (cBtn) {
        e.preventDefault();
        e.stopPropagation();
        const st = window.appState || {};
        if (typeof window.appSetView === 'function' && st.view !== 'bypass') {
          window.appSetView('bypass');
        }
        document.querySelectorAll('.fnav-item').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.fnav === 'bypass');
        });
        if (st.detectedTool && st.normalizedUrl && !st.loading && window.appBypassForm) {
          window.appBypassForm.requestSubmit();
        } else {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          setTimeout(() => {
            const inp = window.appUrlInput || document.getElementById('urlInput');
            if (inp) inp.focus();
          }, 180);
        }
      }
    });
  }
  applyUiTheme();
  updateFloatingNavState();
}

function updateFloatingNavState() {
  document.querySelectorAll('.fnav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.fnav === ((window.appState && window.appState.view) || 'bypass'));
  });
}



let roleUiTimer = null;

function getJakartaNowParts() {
  const now = new Date();
  const wibMs = now.getTime() + (7 * 60 * 60 * 1000);
  const wib = new Date(wibMs);
  return {
    nowMs: now.getTime(),
    year: wib.getUTCFullYear(),
    month: wib.getUTCMonth(),
    day: wib.getUTCDate(),
    hour: wib.getUTCHours(),
    minute: wib.getUTCMinutes()
  };
}

function getCurrentCycleKey() {
  const p = getJakartaNowParts();
  const cycleDate = new Date(Date.UTC(p.year, p.month, p.day));
  if (p.hour < 4) cycleDate.setUTCDate(cycleDate.getUTCDate() - 1);
  return `${cycleDate.getUTCFullYear()}-${String(cycleDate.getUTCMonth() + 1).padStart(2, '0')}-${String(cycleDate.getUTCDate()).padStart(2, '0')}`;
}

function getNextResetMs() {
  const p = getJakartaNowParts();
  const targetWib = new Date(Date.UTC(p.year, p.month, p.day, 4, 0, 0, 0));
  if (p.hour >= 4) targetWib.setUTCDate(targetWib.getUTCDate() + 1);
  return targetWib.getTime() - (7 * 60 * 60 * 1000);
}

function formatCountdown(ms) {
  if (ms <= 0) return 'habis';
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (days > 0) return `${days} hari ${hrs} jam ${mins} mnt`;
  if (hrs > 0) return `${hrs} jam ${mins} mnt`;
  if (mins > 0) return `${mins} mnt ${secs} dtk`;
  return `${secs} dtk`;
}

function getDefaultRole() {
  return {
    role: 'gratis',
    roleName: 'Gratis',
    isUnlimited: false,
    dailyLimit: DAILY_LIMIT_MAX,
    isPermanent: true,
    expiresAt: null,
    code: null
  };
}

function loadUserRole() {
  try {
    const raw = localStorage.getItem(USER_ROLE_KEY);
    if (!raw) return getDefaultRole();
    const r = JSON.parse(raw);
    if (!r || !r.role) return getDefaultRole();
    if (!r.isPermanent && r.expiresAt) {
      const expMs = new Date(r.expiresAt).getTime();
      if (!Number.isFinite(expMs) || Date.now() >= expMs) {
        localStorage.removeItem(USER_ROLE_KEY);
        return getDefaultRole();
      }
    }
    return r;
  } catch (e) {
    return getDefaultRole();
  }
}

function saveUserRole(roleObj) {
  try {
    localStorage.setItem(USER_ROLE_KEY, JSON.stringify(roleObj));
  } catch (e) {}
}

function loadDailyLimit() {
  const cycle = getCurrentCycleKey();
  try {
    const raw = localStorage.getItem(DAILY_LIMIT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.cycle === cycle && typeof parsed.used === 'number') {
        return { cycle, used: Math.max(0, parsed.used) };
      }
    }
  } catch (e) {}
  return { cycle, used: 0 };
}

function saveDailyLimit(data) {
  try {
    localStorage.setItem(DAILY_LIMIT_KEY, JSON.stringify(data));
  } catch (e) {}
}

function getRemainingLimit() {
  const r = loadUserRole();
  if (r.isUnlimited) return Infinity;
  const maxLim = Number.isFinite(r.dailyLimit) && r.dailyLimit > 0 ? r.dailyLimit : DAILY_LIMIT_MAX;
  const info = loadDailyLimit();
  return Math.max(0, maxLim - info.used);
}

function consumeDailyLimit() {
  const r = loadUserRole();
  if (r.isUnlimited) {
    updateLimitUI();
    return;
  }
  const info = loadDailyLimit();
  const maxLim = Number.isFinite(r.dailyLimit) && r.dailyLimit > 0 ? r.dailyLimit : DAILY_LIMIT_MAX;
  if (info.used < maxLim) {
    info.used += 1;
    saveDailyLimit(info);
  }
  updateLimitUI();
}

function getRoleIconName(role) {
  if (role === 'admin') return 'shield-check';
  if (role === 'premium') return 'crown';
  if (role === 'premium_trial') return 'sparkles';
  return 'user';
}

function updateLimitUI() {
  const roleBadgeName = document.getElementById('roleBadgeName');
  const roleAccessBadge = document.getElementById('roleAccessBadge');
  const roleSubText = document.getElementById('roleSubText');
  const roleIconWrap = document.getElementById('roleIconWrap');
  const barsEl = document.getElementById('limitBars');
  if (!roleBadgeName || !roleAccessBadge || !roleSubText || !barsEl) return;

  const r = loadUserRole();
  const isUnl = r.isUnlimited || r.role === 'admin' || r.role === 'premium' || r.role === 'premium_trial';

  roleBadgeName.textContent = r.roleName || 'Gratis';
  if (roleIconWrap) {
    const iconName = getRoleIconName(r.role);
    roleIconWrap.innerHTML = `<i data-lucide="${iconName}" class="w-4 h-4"></i>`;
    if (isUnl) {
      roleIconWrap.className = 'w-10 h-10 rounded-2xl bg-white text-black flex items-center justify-center shrink-0 shadow-[0_0_18px_rgba(255,255,255,0.28)]';
    } else {
      roleIconWrap.className = 'w-10 h-10 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center text-white shrink-0';
    }
  }

  if (isUnl) {
    if (r.role === 'admin') {
      roleAccessBadge.textContent = 'Membuka Semua';
    } else if (r.role === 'premium_trial') {
      roleAccessBadge.textContent = 'Unlimited Trial';
    } else {
      roleAccessBadge.textContent = 'Unlimited';
    }
    roleAccessBadge.className = 'text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-white text-black font-semibold';

    if (r.isPermanent || !r.expiresAt) {
      roleSubText.textContent = 'Sisa: Permanen';
    } else {
      const remMs = new Date(r.expiresAt).getTime() - Date.now();
      roleSubText.textContent = `Sisa: ${formatCountdown(remMs)}`;
    }
    barsEl.innerHTML = '<span class="px-2.5 py-1 rounded-full bg-white/15 border border-white/25 text-[10px] font-mono text-white">∞</span>';
  } else {
    const maxLim = Number.isFinite(r.dailyLimit) && r.dailyLimit > 0 ? r.dailyLimit : DAILY_LIMIT_MAX;
    const rem = getRemainingLimit();
    const cd = formatCountdown(getNextResetMs() - Date.now());
    roleAccessBadge.textContent = `Limit ${rem} / ${maxLim}`;
    roleAccessBadge.className = rem === 0
      ? 'text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/5 border border-white/15 text-white/50 tabular-nums'
      : 'text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/10 border border-white/20 text-white tabular-nums';
    roleSubText.textContent = rem === 0
      ? `Limit habis • Reset jam 04:00 WIB (${cd})`
      : `Reset 04:00 WIB (${cd}) • Error tidak mengurangi limit`;

    const barCount = Math.min(maxLim, 5);
    let barsHtml = '';
    for (let i = 0; i < barCount; i++) {
      const active = i < Math.min(rem, barCount);
      barsHtml += active
        ? '<span class="w-5 h-1.5 rounded-full bg-white shadow-[0_0_8px_rgba(255,255,255,0.35)] transition-all"></span>'
        : '<span class="w-5 h-1.5 rounded-full bg-white/15 transition-all"></span>';
    }
    barsEl.innerHTML = barsHtml;
  }

  applyUiTheme(r);
  refreshIcons();
}

/* ==================== AUTO-SKIP & SASUKE INTRO VIDEO ==================== */
let letterOpenTimer = null;

function closeIntroVideo() {
  if (letterOpenTimer) {
    clearTimeout(letterOpenTimer);
    letterOpenTimer = null;
  }
  const overlay = document.getElementById('introOverlay');
  const env = document.getElementById('letterEnvelope');
  if (env) env.classList.remove('open');
  if (overlay) overlay.classList.add('hidden');
}

function openLetterNow() {
  const env = document.getElementById('letterEnvelope');
  const actText = document.getElementById('letterActionText');
  if (env) env.classList.add('open');
  if (actText) actText.textContent = 'Lanjut';
}

function playIntroVideo(roleName, subLabel) {
  const overlay = document.getElementById('introOverlay');
  const env = document.getElementById('letterEnvelope');
  const titleEl = document.getElementById('introRoleTitle');
  const subEl = document.getElementById('introRoleSub');
  const actText = document.getElementById('letterActionText');

  if (!overlay || !env) {
    showToast(`Role diaktifkan: ${roleName}`);
    return;
  }

  if (titleEl) titleEl.textContent = `${roleName} Diaktifkan!`;
  if (subEl) subEl.textContent = subLabel || 'Selamat! Akses baru kamu telah aktif dan siap digunakan dengan tampilan Liquid Glass.';
  if (actText) actText.textContent = 'Buka Surat';

  env.classList.remove('open');
  overlay.classList.remove('hidden');

  if (letterOpenTimer) clearTimeout(letterOpenTimer);
  letterOpenTimer = setTimeout(() => {
    openLetterNow();
  }, 420);

  refreshIcons();
}

function setupRedeemAndIntroListeners() {
  const toggleRedeemBtn = document.getElementById('toggleRedeemBtn');
  const redeemForm = document.getElementById('redeemForm');
  const redeemChevron = document.getElementById('redeemChevron');
  const redeemInput = document.getElementById('redeemInput');
  const redeemBtnText = document.getElementById('redeemBtnText');
  const redeemSubmitBtn = document.getElementById('redeemSubmitBtn');
  const redeemFeedback = document.getElementById('redeemFeedback');

  const skipIntroBtn = document.getElementById('skipIntroBtn');
  const unmuteIntroBtn = document.getElementById('unmuteIntroBtn');
  const introVideo = document.getElementById('introVideo');

  function showRedeemMsg(msg, ok) {
    if (!redeemFeedback) return;
    redeemFeedback.classList.remove('hidden');
    redeemFeedback.className = ok
      ? 'mt-2 text-[11px] px-3 py-2 rounded-xl border border-white/30 bg-white/10 text-white'
      : 'mt-2 text-[11px] px-3 py-2 rounded-xl border border-white/15 bg-black/50 text-white/80';
    redeemFeedback.textContent = msg;
  }

  if (toggleRedeemBtn && redeemForm) {
    toggleRedeemBtn.addEventListener('click', () => {
      const hidden = redeemForm.classList.toggle('hidden');
      if (redeemChevron) redeemChevron.style.transform = hidden ? 'rotate(0deg)' : 'rotate(180deg)';
      if (!hidden && redeemInput) {
        redeemInput.focus();
        const v = document.getElementById('introVideo');
        if (v && v.preload !== 'auto') {
          v.preload = 'auto';
          try { v.load(); } catch (e) {}
        }
      }
    });
  }

  if (redeemForm) {
    redeemForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const rawCode = (redeemInput?.value || '').trim();
      if (!rawCode) {
        showRedeemMsg('Masukkan kode redeem terlebih dahulu.', false);
        return;
      }
      if (!runtimeSupabaseUrl || !runtimeSupabaseKey) {
        await loadRuntimeApiKey();
      }
      if (!runtimeSupabaseUrl || !runtimeSupabaseKey) {
        showRedeemMsg('Koneksi server redeem belum dikonfigurasi.', false);
        return;
      }

      if (redeemSubmitBtn) redeemSubmitBtn.disabled = true;
      if (redeemBtnText) redeemBtnText.textContent = 'Mengecek...';

      try {
        const res = await fetch(`${runtimeSupabaseUrl}/rest/v1/rpc/user_redeem_code`, {
          method: 'POST',
          headers: supabaseHeaders(runtimeSupabaseKey, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({ p_code: rawCode })
        });

        if (!res.ok) {
          const errTxt = await res.text().catch(() => '');
          showRedeemMsg(`Gagal memeriksa kode (HTTP ${res.status}): ${errTxt.slice(0, 120)}`, false);
          return;
        }

        const data = await res.json();
        if (!data || !data.ok) {
          showRedeemMsg(data?.message || 'Kode redeem tidak valid atau sudah habis.', false);
          return;
        }

        let expiresAt = null;
        if (!data.is_permanent && Number(data.duration_minutes) > 0) {
          expiresAt = new Date(Date.now() + Number(data.duration_minutes) * 60000).toISOString();
        } else if (!data.is_permanent && data.expires_at) {
          expiresAt = data.expires_at;
        }

        const newRole = {
          role: data.role || 'premium',
          roleName: data.role_name || 'Premium',
          isUnlimited: Boolean(data.is_unlimited),
          dailyLimit: Number(data.daily_limit) || DAILY_LIMIT_MAX,
          isPermanent: Boolean(data.is_permanent || !expiresAt),
          expiresAt,
          code: data.code || rawCode
        };

        saveUserRole(newRole);
        updateLimitUI();
        if (typeof loadAuthUser === 'function') {
          const au = loadAuthUser();
          if (au) {
            au.role = newRole.role;
            saveAuthUser(au);
            if (typeof updateHeaderUserUI === 'function') updateHeaderUserUI();
            if (au.id && !String(au.id).startsWith('local-') && typeof supabaseRpcUser === 'function') {
              supabaseRpcUser('user_sync_role', { p_user_id: au.id, p_role: newRole.role }).catch(() => {});
            }
          }
        }
        if (redeemInput) redeemInput.value = '';
        const sisaLabel = newRole.isPermanent ? 'Sisa: Permanen' : `Sisa: ${formatCountdown(new Date(expiresAt).getTime() - Date.now())}`;
        showRedeemMsg(`Berhasil! Role aktif: ${newRole.roleName} (${sisaLabel}).`, true);

        // Play Sasuke intro video when redeeming Premium, Premium Trial, or Admin
        if (newRole.role === 'premium' || newRole.role === 'premium_trial' || newRole.role === 'admin') {
          playIntroVideo(newRole.roleName, sisaLabel);
        } else {
          showToast(`Role berubah: ${newRole.roleName}`);
        }
      } catch (err) {
        showRedeemMsg(`Gagal terhubung: ${err?.message || 'cek koneksi atau cache browser'}.`, false);
      } finally {
        if (redeemSubmitBtn) redeemSubmitBtn.disabled = false;
        if (redeemBtnText) redeemBtnText.textContent = 'Redeem';
      }
    });
  }

  if (skipIntroBtn) {
    skipIntroBtn.addEventListener('click', () => {
      closeIntroVideo();
      const r = loadUserRole();
      showToast(`Role aktif: ${r.roleName}`);
    });
  }

  const letterEnv = document.getElementById('letterEnvelope');
  const letterActionBtn = document.getElementById('letterActionBtn');
  if (letterEnv) {
    letterEnv.addEventListener('click', () => {
      if (!letterEnv.classList.contains('open')) openLetterNow();
    });
  }
  if (letterActionBtn) {
    letterActionBtn.addEventListener('click', () => {
      const env = document.getElementById('letterEnvelope');
      if (env && !env.classList.contains('open')) {
        openLetterNow();
      } else {
        closeIntroVideo();
      }
    });
  }

  if (unmuteIntroBtn && introVideo) {
    unmuteIntroBtn.addEventListener('click', () => {
      introVideo.muted = false;
      introVideo.play().catch(() => {});
      unmuteIntroBtn.classList.add('hidden');
    });
  }

}
/* ==================== END ROLE SYSTEM ==================== */

const DEFAULT_API_KEY = 'zpi_9oncw7vpjs2fs756i4110u1kcd';
const ADMIN_CONFIG_KEY = 'bypasszamz_admin_api_key';
const ADMIN_PROXY_KEY = 'bypasszamz_admin_proxy_url';
let runtimeApiKey = DEFAULT_API_KEY;
let runtimeProxyUrl = '';
let runtimeSupabaseUrl = 'https://vwbbhxuyleesjtpezxet.supabase.co';
let runtimeSupabaseKey = 'sb_publishable_dVYCLmfCBNr3NG0v3POE7A_H4ZNkbr4';
let staticDatabase = {};

const ADMIN_SB_URL_KEY = 'bypasszamz_sb_url';
const ADMIN_SB_KEY_KEY = 'bypasszamz_sb_anon_key';

async function loadRuntimeApiKey() {
  // 1) Read config.json first
  try {
    const res = await fetch('/config.json', { cache: 'no-store' });
    if (res.ok) {
      const cfg = await res.json();
      if (cfg && typeof cfg.apiKey === 'string' && cfg.apiKey.trim()) {
        runtimeApiKey = cfg.apiKey.trim();
      }
      if (cfg && typeof cfg.proxyUrl === 'string') {
        runtimeProxyUrl = cfg.proxyUrl.trim().replace(/\/+$/, '');
      }
      if (cfg && typeof cfg.supabaseUrl === 'string' && cfg.supabaseUrl.trim()) {
        runtimeSupabaseUrl = cleanSupabaseUrl(cfg.supabaseUrl);
      }
      if (cfg && typeof cfg.supabaseAnonKey === 'string' && cfg.supabaseAnonKey.trim()) {
        runtimeSupabaseKey = cfg.supabaseAnonKey.trim();
      }
    }
  } catch (e) {}

  // 2) Allow browser-saved Supabase credentials if config.json leaves them blank
  try {
    if (!runtimeSupabaseUrl) {
      const lu = localStorage.getItem(ADMIN_SB_URL_KEY);
      if (lu && lu.trim()) runtimeSupabaseUrl = cleanSupabaseUrl(lu);
    }
    if (!runtimeSupabaseKey) {
      const lk = localStorage.getItem(ADMIN_SB_KEY_KEY);
      if (lk && lk.trim()) runtimeSupabaseKey = lk.trim();
    }
  } catch (e) {}

  // 3) Pull GLOBAL API key & proxy from Supabase app_config table (overrides config.json for ALL visitors)
  if (runtimeSupabaseUrl && runtimeSupabaseKey) {
    try {
      const endpoint = `${runtimeSupabaseUrl}/rest/v1/app_config?id=eq.global&select=api_key,proxy_url&limit=1`;
      const res = await fetch(endpoint, {
        method: 'GET',
        cache: 'no-store',
        headers: supabaseHeaders(runtimeSupabaseKey)
      });
      if (res.ok) {
        const rows = await res.json();
        if (Array.isArray(rows) && rows.length > 0) {
          if (rows[0].api_key && String(rows[0].api_key).trim()) {
            runtimeApiKey = String(rows[0].api_key).trim();
          }
          if (typeof rows[0].proxy_url === 'string') {
            runtimeProxyUrl = rows[0].proxy_url.trim().replace(/\/+$/, '');
          }
          return;
        }
      }
    } catch (e) {}
  }

  // 4) Fallback to local browser override if Supabase is not configured or empty
  try {
    const localKey = localStorage.getItem(ADMIN_CONFIG_KEY);
    if (localKey && localKey.trim()) {
      runtimeApiKey = localKey.trim();
    }
    const localProxy = localStorage.getItem(ADMIN_PROXY_KEY);
    if (localProxy !== null && localProxy.trim()) {
      runtimeProxyUrl = localProxy.trim().replace(/\/+$/, '');
    }
  } catch (e) {}
}
    const STORAGE_KEY = 'bypasszamz_history_v1';
const CACHE_KEY = 'bypasszamz_cache_v1';

function loadCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    return {};
  }
}

function saveCacheEntry(url, toolId, payload) {
  try {
    const cache = loadCache();
    cache[url] = {
      toolId,
      payload,
      savedAt: Date.now()
    };
    const keys = Object.keys(cache);
    if (keys.length > 200) {
      keys.sort((a, b) => cache[a].savedAt - cache[b].savedAt);
      for (let i = 0; i < keys.length - 200; i++) {
        delete cache[keys[i]];
      }
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch (e) {}
}

function getCacheEntry(url) {
  const cache = loadCache();
  return cache[url] || null;
}

function isRetryableError(status, message) {
  const m = String(message || '').toLowerCase();
  return (
    status === 429 ||
    status === 500 ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    m.includes('try again') ||
    m.includes('right now') ||
    m.includes('timeout') ||
    m.includes('busy') ||
    m.includes('failing upstream') ||
    m.includes('retry shortly')
  );
}

function normalizeDbKey(url) {
  return String(url || '').trim().replace(/\/+$/, '').toLowerCase();
}

function hashDbKey(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h) ^ str.charCodeAt(i);
  }
  return 'lnk_' + (h >>> 0).toString(16);
}

async function loadStaticDatabase() {
  try {
    const res = await fetch('./database.json', { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      if (data && typeof data === 'object') {
        staticDatabase = data;
      }
    }
  } catch (e) {}
}

async function saveToRemoteDb(inputUrl, toolId, payload) {
  if (!runtimeSupabaseUrl || !runtimeSupabaseKey) return;
  try {
    const norm = normalizeDbKey(inputUrl);
    const dataObj = payload?.data ?? payload;
    const primary = extractPrimaryResult(dataObj);
    const resultUrl = primary ? primary.value : null;

    await fetch(`${runtimeSupabaseUrl}/rest/v1/bypass_links?on_conflict=url_key`, {
      method: 'POST',
      headers: supabaseHeaders(runtimeSupabaseKey, {
        'Content-Type': 'application/json',
        'Prefer': 'resolution=merge-duplicates,return=minimal'
      }),
      body: JSON.stringify({
        url_key: norm,
        input_url: inputUrl,
        tool_id: toolId,
        result_url: resultUrl,
        payload: payload,
        updated_at: new Date().toISOString()
      })
    });
  } catch (e) {}
}

async function getFromRemoteDb(inputUrl) {
  if (!runtimeSupabaseUrl || !runtimeSupabaseKey) return null;
  try {
    const norm = normalizeDbKey(inputUrl);
    const endpoint = `${runtimeSupabaseUrl}/rest/v1/bypass_links?url_key=eq.${encodeURIComponent(norm)}&select=payload,result_url,updated_at&limit=1`;
    const res = await fetch(endpoint, {
      method: 'GET',
      cache: 'no-store',
      headers: supabaseHeaders(runtimeSupabaseKey)
    });
    if (res.ok) {
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        const row = rows[0];
        if (row.payload) return row.payload;
        if (row.result_url) {
          return {
            data: { finalUrl: row.result_url },
            timestamp: row.updated_at || new Date().toISOString()
          };
        }
      }
    }
  } catch (e) {}
  return null;
}

function getFromStaticDb(inputUrl) {
  const norm = normalizeDbKey(inputUrl);
  for (const k of Object.keys(staticDatabase)) {
    if (k.startsWith('_')) continue;
    const entry = staticDatabase[k];
    if (!entry) continue;
    if (normalizeDbKey(k) === norm || normalizeDbKey(entry.inputUrl) === norm) {
      if (entry.payload) return entry.payload;
      if (entry.resultUrl) {
        return {
          data: { finalUrl: entry.resultUrl },
          timestamp: entry.updatedAt || new Date().toISOString()
        };
      }
    }
  }
  return null;
}

    // Complete 33 Bypass Tools
    const BYPASS_TOOLS = [
      {
        id: 'safelinku',
        name: 'Safelinku Bypass',
        slug: 'safelinku',
        zap: 1,
        type: 'Shortlink',
        domains: ['safelinku.com', 'sfl.gl'],
        example: 'https://sfl.gl/abc123',
        desc: 'Bypass safelinku / sfl.gl shortlink dan ekstrak URL tujuan akhir.'
      },
      {
        id: 'move2link',
        name: 'Move2Link Bypass',
        slug: 'move2link',
        zap: 1,
        type: 'Shortlink',
        domains: ['move2link.co'],
        example: 'https://move2link.co/01b8f3a',
        desc: 'Bypass move2link.co shortlinks (Cloudflare challenge & multi-step ad pages) dan kembalikan URL tujuan.'
      },
      {
        id: 'sub4unlock',
        name: 'Sub4Unlock Bypass',
        slug: 'sub4unlock',
        zap: 1,
        type: 'Social Locker',
        domains: ['sub4unlock.com', 'sub4unlock.net', 'sub4unlock.io', 'sub4unlock.co'],
        example: 'https://sub4unlock.net/SL/1982206',
        desc: 'Bypass sub4unlock shortlink (/SL/<id>, /S/<kode>, dll) — ambil URL tujuan tanpa subscribe/like.'
      },
      {
        id: 'platoboost',
        name: 'Platoboost Bypass',
        slug: 'platoboost',
        zap: 10,
        type: 'Key Gateway',
        domains: ['auth.platorelay.com', 'platoboost.com'],
        example: 'https://auth.platorelay.com/a?d=example',
        desc: 'Ekstrak whitelist key dari link gateway Platoboost tanpa menonton iklan checkpoint.'
      },
      {
        id: 'linkvertise',
        name: 'Linkvertise',
        slug: 'linkvertise',
        zap: 10,
        type: 'Shortlink',
        domains: ['linkvertise.com', 'link-to.net', 'link-hub.net', 'direct-link.net', 'link-target.net'],
        example: 'https://linkvertise.com/12345/demo',
        desc: 'Resolve link terkunci Linkvertise (dan keluarga link-to.net / link-hub.net) ke URL tujuan.'
      },
      {
        id: 'link2unlock',
        name: 'Link2Unlock Bypass',
        slug: 'link2unlock',
        zap: 2,
        type: 'Social Locker',
        domains: ['link2unlock.com'],
        example: 'https://link2unlock.com/d07b0',
        desc: 'Bypass locker link2unlock.com — lewati semua social tasks dan langsung dapat URL tujuan.'
      },
      {
        id: 'shrinkme',
        name: 'Shrinkme Bypass',
        slug: 'shrinkme',
        zap: 1,
        type: 'Shortlink',
        domains: ['shrinkme.click', 'shrinkme.io'],
        example: 'https://shrinkme.io/sample',
        desc: 'Bypass shortlink shrinkme.click / shrinkme.io dan ekstrak URL destinasi dari metadata OG.'
      },
      {
        id: 'subs4unlock-id',
        name: 'Subs4unlock.id Bypass',
        slug: 'subs4unlock-id',
        zap: 1,
        type: 'Social Locker',
        domains: ['subs4unlock.id'],
        example: 'https://subs4unlock.id/sample',
        desc: 'Bypass shortlink subs4unlock.id (subscribe/follow to unlock) beserta daftar tugas sosialnya.'
      },
      {
        id: 'ouo',
        name: 'OUO',
        slug: 'ouo',
        zap: 1,
        type: 'Shortlink',
        domains: ['ouo.io', 'ouo.press'],
        example: 'https://ouo.io/xYz123',
        desc: 'Resolve URL tujuan dari short link OUO dan kembalikan target URL final.'
      },
      {
        id: 'vuotlink',
        name: 'Vuotlink Bypass',
        slug: 'vuotlink',
        zap: 1,
        type: 'Shortlink',
        domains: ['vuotlink.im'],
        example: 'https://vuotlink.im/sample',
        desc: 'Bypass vuotlink.im shortlinks tanpa iklan atau tunggu (link dengan captcha tidak didukung).'
      },
      {
        id: 'rekonise',
        name: 'Rekonise Bypass',
        slug: 'rekonise',
        zap: 2,
        type: 'Social Locker',
        domains: ['rekonise.com'],
        example: 'https://rekonise.com/sample',
        desc: 'Bypass link rekonise.com (social unlock) — langsung dapat link tujuan, file, atau snippet.'
      },
      {
        id: 'oklink',
        name: 'Oklink Bypass',
        slug: 'oklink',
        zap: 1,
        type: 'Shortlink',
        domains: ['oklink.cfd'],
        example: 'https://oklink.cfd/sample',
        desc: 'Bypass oklink.cfd shortlinks tanpa iklan atau tunggu (link dengan captcha tidak didukung).'
      },
      {
        id: 'bitly',
        name: 'Bitly Bypass',
        slug: 'bitly',
        zap: 1,
        type: 'Shortlink',
        domains: ['bit.ly', 'bitly.is', 'j.mp', 'amzn.to'],
        example: 'https://bit.ly/3example',
        desc: 'Resolve bit.ly / bitly.is / j.mp / amzn.to short URLs ke destinasi aslinya.'
      },
      {
        id: 'earnlinks',
        name: 'Earnlinks Bypass',
        slug: 'earnlinks',
        zap: 1,
        type: 'Shortlink',
        domains: ['earnlinks.in'],
        example: 'https://earnlinks.in/sample',
        desc: 'Bypass shortlink earnlinks.in (halaman artikel iklan & countdown) ke URL tujuan akhir.'
      },
      {
        id: 'tpi-li',
        name: 'tpi.li',
        slug: 'tpi-li',
        zap: 5,
        type: 'Shortlink',
        domains: ['tpi.li'],
        example: 'https://tpi.li/sample',
        desc: 'Resolve short link tpi.li (ShrinkEarn) ke URL tujuan.'
      },
      {
        id: 'pastebin',
        name: 'Pastebin',
        slug: 'pastebin',
        zap: 1,
        type: 'Paste & Script',
        domains: ['pastebin.com'],
        example: 'https://pastebin.com/raw/sample',
        desc: 'Ambil isi plaintext mentah dari paste publik Pastebin berdasarkan URL atau ID.'
      },
      {
        id: 'arahlink',
        name: 'Arahlink Bypass',
        slug: 'arahlink',
        zap: 1,
        type: 'Shortlink',
        domains: ['arahlink.com'],
        example: 'https://arahlink.com/sample',
        desc: 'Bypass shortlink arahlink.com (WP Safelink + AdLinkFly): lewati artikel & countdown.'
      },
      {
        id: 'clk-sh',
        name: 'Clk.sh Bypass',
        slug: 'clk-sh',
        zap: 1,
        type: 'Shortlink',
        domains: ['clk.sh', 'oko.sh', 'oii.la'],
        example: 'https://oii.la/F6v0ob',
        desc: 'Ekstrak final URL dari short link clk.sh / oko.sh / oii.la yang memakai advertiser landing page.'
      },
      {
        id: 'rentry',
        name: 'Rentry',
        slug: 'rentry',
        zap: 1,
        type: 'Paste & Script',
        domains: ['rentry.co', 'rentry.org'],
        example: 'https://rentry.co/sample',
        desc: 'Ambil konten markdown dari paste publik Rentry.'
      },
      {
        id: 'script-pastebins',
        name: 'Script Pastebins',
        slug: 'script-pastebins',
        zap: 5,
        type: 'Paste & Script',
        domains: ['scriptpastebins.com'],
        example: 'https://scriptpastebins.com/sample',
        desc: 'Resolve post Script Pastebins menjadi judul + script payload.'
      },
      {
        id: 'siendu',
        name: 'Siendu (move2link) Bypass',
        slug: 'siendu',
        zap: 1,
        type: 'Shortlink',
        domains: ['trending.siendu.com', 'knowledge.siendu.com', 'siendu.com'],
        example: 'https://trending.siendu.com/sample',
        desc: 'Bypass halaman tunggu trending.siendu.com / knowledge.siendu.com (jaringan move2link.co).'
      },
      {
        id: 'yasir252',
        name: 'Yasir252 Bypass',
        slug: 'yasir252',
        zap: 1,
        type: 'Download',
        domains: ['yasir252.com'],
        example: 'https://yasir252.com/sample',
        desc: 'Bypass Cloudflare challenge di yasir252.com — ekstrak download box + resolve link chain.'
      },
      {
        id: 'sub2unlock',
        name: 'Sub2Unlock Bypass',
        slug: 'sub2unlock',
        zap: 1,
        type: 'Social Locker',
        domains: ['subunlock.com', 'sub2unlock.com', 'sub2unlock.net'],
        example: 'https://subunlock.com/sample',
        desc: 'Bypass link terkunci subunlock.com (Sub2Unlock) tanpa iklan.'
      },
      {
        id: 'mboost',
        name: 'MBoost',
        slug: 'mboost',
        zap: 2,
        type: 'Social Locker',
        domains: ['mboost.me'],
        example: 'https://mboost.me/sample',
        desc: 'Resolve link terkunci MBoost ke URL tujuan.'
      },
      {
        id: 'ez4short',
        name: 'EZ4Short',
        slug: 'ez4short',
        zap: 10,
        type: 'Shortlink',
        domains: ['ez4short.com'],
        example: 'https://ez4short.com/sample',
        desc: 'Resolve short link EZ4Short ke URL tujuan akhir.'
      },
      {
        id: 'linkify',
        name: 'Linkify',
        slug: 'linkify',
        zap: 1,
        type: 'Shortlink',
        domains: ['linkify.ru', 'linkify.me'],
        example: 'https://linkify.ru/sample',
        desc: 'Resolve short/locked link Linkify ke URL tujuan.'
      },
      {
        id: 'gzenx',
        name: 'GZenX',
        slug: 'gzenx',
        zap: 5,
        type: 'Paste & Script',
        domains: ['gzenx.com'],
        example: 'https://gzenx.com/sample',
        desc: 'Resolve halaman script GZenX menjadi judul + loadstring payload.'
      },
      {
        id: 'pastefy',
        name: 'Pastefy',
        slug: 'pastefy',
        zap: 1,
        type: 'Paste & Script',
        domains: ['pastefy.app'],
        example: 'https://pastefy.app/sample',
        desc: 'Ambil konten + metadata paste publik Pastefy berdasarkan URL atau ID.'
      },
      {
        id: 'pastelua',
        name: 'PasteLua',
        slug: 'pastelua',
        zap: 1,
        type: 'Paste & Script',
        domains: ['pastelua.com'],
        example: 'https://pastelua.com/sample',
        desc: 'Ambil konten paste publik PasteLua berdasarkan URL atau ID.'
      },
      {
        id: 'tempel-in',
        name: 'Tempel.in Bypass',
        slug: 'tempel-in',
        zap: 1,
        type: 'Paste & Script',
        domains: ['tempel.in'],
        example: 'https://tempel.in/sample',
        desc: 'Baca isi paste dari tempel.in — title, content, author, dan views.'
      },
      {
        id: 'paster-so',
        name: 'Paster.so',
        slug: 'paster-so',
        zap: 1,
        type: 'Paste & Script',
        domains: ['paster.so'],
        example: 'https://paster.so/sample',
        desc: 'Ambil konten paste publik Paster.so berdasarkan URL atau ID.'
      },
      {
        id: 'encurtador',
        name: 'Encurtador / l1nq Unlocker',
        slug: 'encurtador',
        zap: 1,
        type: 'Shortlink',
        domains: ['encurtador.dev', 'l1nq.com'],
        example: 'https://l1nq.com/sample',
        desc: 'Resolve short link encurtador.dev / l1nq.com melewati interstitial countdown.'
      },
      {
        id: 'paste-drop',
        name: 'Paste-Drop',
        slug: 'paste-drop',
        zap: 1,
        type: 'Paste & Script',
        domains: ['paste-drop.com'],
        example: 'https://paste-drop.com/sample',
        desc: 'Ambil konten + metadata paste publik Paste-Drop berdasarkan URL atau slug.'
      }
    ];

    // App State
    let state = {
      view: 'bypass',
      filter: 'all',
      search: '',
      detectedTool: null,
      normalizedUrl: '',
      loading: false,
      history: []
    };

    // Safe localStorage helpers
    function loadHistory() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        return raw ? JSON.parse(raw) : [];
      } catch (e) {
        return [];
      }
    }

    function saveHistory() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state.history.slice(0, 12)));
      } catch (e) {}
    }

    // Elements
    const sidebarDrawer = document.getElementById('sidebarDrawer');
    const drawerBackdrop = document.getElementById('drawerBackdrop');
    const openDrawerBtn = document.getElementById('openDrawerBtn');
    const closeDrawerBtn = document.getElementById('closeDrawerBtn');
    const navButtons = document.querySelectorAll('.nav-item');

    const viewBypass = document.getElementById('viewBypass');
    const viewAllowed = document.getElementById('viewAllowed');
    const backToBypassBtn = document.getElementById('backToBypassBtn');

    const urlInput = document.getElementById('urlInput');
    const pasteBtn = document.getElementById('pasteBtn');
    const clearBtn = document.getElementById('clearBtn');
    const bypassForm = document.getElementById('bypassForm');
    const submitBypassBtn = document.getElementById('submitBypassBtn');
    const submitBtnText = document.getElementById('submitBtnText');

    const detectionPanel = document.getElementById('detectionPanel');
    const detectIconWrap = document.getElementById('detectIconWrap');
    const detectTitle = document.getElementById('detectTitle');
    const detectBadge = document.getElementById('detectBadge');
    const detectDesc = document.getElementById('detectDesc');
    const detectMeta = document.getElementById('detectMeta');
    const extraOptionsBox = document.getElementById('extraOptionsBox');
    const confirmUnlockToggle = document.getElementById('confirmUnlockToggle');

    const resultContainer = document.getElementById('resultContainer');
    const resultStatusDot = document.getElementById('resultStatusDot');
    const resultHeader = document.getElementById('resultHeader');
    const resultTimestamp = document.getElementById('resultTimestamp');
    const resultBody = document.getElementById('resultBody');


    const historySection = document.getElementById('historySection');
    const historyList = document.getElementById('historyList');
    const clearHistoryBtn = document.getElementById('clearHistoryBtn');

    const allowedSearchInput = document.getElementById('allowedSearchInput');
    const filterChips = document.querySelectorAll('.filter-chip');
    const allowedGrid = document.getElementById('allowedGrid');
    const allowedCountText = document.getElementById('allowedCountText');
    const allowedEmpty = document.getElementById('allowedEmpty');

    const toast = document.getElementById('toast');
    const toastText = document.getElementById('toastText');
    let toastTimer = null;

    function showToast(msg) {
      toastText.textContent = msg;
      toast.classList.remove('opacity-0', 'pointer-events-none');
      toast.classList.add('opacity-100');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        toast.classList.add('opacity-0', 'pointer-events-none');
        toast.classList.remove('opacity-100');
      }, 2200);
    }

    function copyText(text, msg = 'Berhasil disalin') {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast(msg)).catch(() => fallbackCopy(text, msg));
      } else {
        fallbackCopy(text, msg);
      }
    }

    function fallbackCopy(text, msg) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        showToast(msg);
      } catch (e) {
        showToast('Gagal menyalin');
      }
      document.body.removeChild(ta);
    }

    function escapeHtml(str) {
      return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    }

    function refreshIcons() {
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
      }
    }

    // Drawer controls
    function openDrawer() {
      sidebarDrawer.classList.add('open');
      drawerBackdrop.classList.add('open');
    }

    function closeDrawer() {
      sidebarDrawer.classList.remove('open');
      drawerBackdrop.classList.remove('open');
    }

    window.appSetView = setView;
    window.appState = state;
    window.appBypassForm = bypassForm;
    window.appUrlInput = urlInput;

    function setView(viewName) {
      state.view = viewName;
      if (viewName === 'bypass') {
        viewBypass.classList.remove('hidden');
        viewAllowed.classList.add('hidden');
      } else {
        viewBypass.classList.add('hidden');
        viewAllowed.classList.remove('hidden');
        renderAllowedGrid();
      }

      navButtons.forEach(btn => {
        const isActive = btn.dataset.nav === viewName;
        if (isActive) {
          btn.classList.add('bg-white/12', 'border-white/25', 'text-white');
          btn.classList.remove('bg-transparent', 'border-transparent', 'text-white/65', 'hover:bg-white/5');
        } else {
          btn.classList.remove('bg-white/12', 'border-white/25', 'text-white');
          btn.classList.add('bg-transparent', 'border-transparent', 'text-white/65', 'hover:bg-white/5');
        }
      });
      if (typeof updateFloatingNavState === 'function') updateFloatingNavState();
      closeDrawer();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    // Instant URL Parsing & Detection
    function parseUrlHostname(raw) {
      const trimmed = raw.trim();
      if (!trimmed) return { valid: false, normalized: '', host: '' };
      let candidate = trimmed;
      if (!/^https?:\/\//i.test(candidate)) {
        candidate = 'https://' + candidate;
      }
      try {
        const u = new URL(candidate);
        if (!u.hostname || !u.hostname.includes('.')) {
          return { valid: false, normalized: '', host: '' };
        }
        return {
          valid: true,
          normalized: u.toString(),
          host: u.hostname.toLowerCase().replace(/^www\./, '')
        };
      } catch (e) {
        return { valid: false, normalized: '', host: '' };
      }
    }

    function detectToolForHost(host) {
      if (!host) return null;
      // Check exact or subdomain match (prefer more specific longer domains first)
      let best = null;
      let bestLen = 0;
      for (const tool of BYPASS_TOOLS) {
        for (const d of tool.domains) {
          const dom = d.toLowerCase();
          if (host === dom || host.endsWith('.' + dom)) {
            if (dom.length > bestLen) {
              best = tool;
              bestLen = dom.length;
            }
          }
        }
      }
      return best;
    }

    function updateDetectionUI() {
      const raw = urlInput.value.trim();
      clearBtn.classList.toggle('hidden', raw.length === 0);

      if (!raw) {
        state.detectedTool = null;
        state.normalizedUrl = '';
        submitBypassBtn.disabled = true;
        extraOptionsBox.classList.add('hidden');

        detectionPanel.className = 'rounded-2xl p-4 glass-soft border border-white/10 transition-all duration-200';
        detectIconWrap.className = 'w-9 h-9 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-white/50 shrink-0 mt-0.5';
        detectIconWrap.innerHTML = '<i data-lucide="radar" class="w-4 h-4"></i>';
        detectTitle.textContent = 'Menunggu link dimasukkan';
        detectTitle.className = 'text-sm font-medium text-white/80';
        detectBadge.classList.add('hidden');
        detectDesc.textContent = 'Tempel atau ketik URL untuk langsung mengecek apakah tersedia di 33 layanan yang didukung.';
        detectMeta.classList.add('hidden');
        detectMeta.innerHTML = '';
        refreshIcons();
        return;
      }

      const parsed = parseUrlHostname(raw);
      if (!parsed.valid) {
        state.detectedTool = null;
        state.normalizedUrl = '';
        submitBypassBtn.disabled = true;
        extraOptionsBox.classList.add('hidden');

        detectionPanel.className = 'rounded-2xl p-4 bg-white/[0.03] border border-white/15 transition-all duration-200';
        detectIconWrap.className = 'w-9 h-9 rounded-xl bg-white/5 border border-white/15 flex items-center justify-center text-white/60 shrink-0 mt-0.5';
        detectIconWrap.innerHTML = '<i data-lucide="alert-circle" class="w-4 h-4"></i>';
        detectTitle.textContent = 'Format link belum valid';
        detectTitle.className = 'text-sm font-medium text-white/85';
        detectBadge.classList.add('hidden');
        detectDesc.textContent = 'Masukkan URL lengkap beserta domainnya, contoh: https://safelinku.com/abc';
        detectMeta.classList.add('hidden');
        detectMeta.innerHTML = '';
        refreshIcons();
        return;
      }

      const matched = detectToolForHost(parsed.host);
      if (matched) {
        state.detectedTool = matched;
        state.normalizedUrl = parsed.normalized;
        submitBypassBtn.disabled = state.loading;
        extraOptionsBox.classList.toggle('hidden', matched.id !== 'sub4unlock');

        detectionPanel.className = 'rounded-2xl p-4 bg-white/[0.08] border border-white/35 shadow-[0_0_24px_rgba(255,255,255,0.06)] transition-all duration-200';
        detectIconWrap.className = 'w-9 h-9 rounded-xl bg-white text-black flex items-center justify-center shrink-0 mt-0.5 shadow-[0_0_16px_rgba(255,255,255,0.25)]';
        detectIconWrap.innerHTML = '<i data-lucide="check" class="w-4 h-4"></i>';
        detectTitle.textContent = `Tersedia: ${matched.name}`;
        detectTitle.className = 'text-sm font-semibold text-white';
        detectBadge.textContent = 'Didukung';
        detectBadge.className = 'text-[10px] font-mono px-2 py-0.5 rounded-full border border-white/25 bg-white/15 text-white';
        detectDesc.textContent = matched.desc;
        detectMeta.classList.remove('hidden');
        detectMeta.innerHTML = `
          <span class="px-2 py-0.5 rounded-md bg-black/40 border border-white/10">domain: ${escapeHtml(parsed.host)}</span>
          <span class="px-2 py-0.5 rounded-md bg-black/40 border border-white/10">endpoint: /${escapeHtml(matched.slug)}/resolve</span>
          <span class="px-2 py-0.5 rounded-md bg-black/40 border border-white/10">${escapeHtml(matched.type)}</span>
        `;
        refreshIcons();
      } else {
        state.detectedTool = null;
        state.normalizedUrl = parsed.normalized;
        submitBypassBtn.disabled = true;
        extraOptionsBox.classList.add('hidden');

        detectionPanel.className = 'rounded-2xl p-4 bg-black/50 border border-white/15 transition-all duration-200';
        detectIconWrap.className = 'w-9 h-9 rounded-xl bg-white/5 border border-white/20 flex items-center justify-center text-white/55 shrink-0 mt-0.5';
        detectIconWrap.innerHTML = '<i data-lucide="ban" class="w-4 h-4"></i>';
        detectTitle.textContent = 'Link tidak ada di daftar yang diizinkan';
        detectTitle.className = 'text-sm font-medium text-white/90';
        detectBadge.textContent = 'Tidak Didukung';
        detectBadge.className = 'text-[10px] font-mono px-2 py-0.5 rounded-full border border-white/15 bg-white/5 text-white/60';
        detectDesc.textContent = `Domain "${parsed.host}" belum terdaftar di 33 layanan yang diizinkan.`;
        detectMeta.classList.remove('hidden');
        detectMeta.innerHTML = `
          <button type="button" id="openAllowedInlineBtn" class="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-white font-sans text-[11px] transition flex items-center gap-1.5">
            <i data-lucide="list-checks" class="w-3 h-3"></i>
            Lihat 33 link yang diizinkan
          </button>
        `;
        const inlineBtn = document.getElementById('openAllowedInlineBtn');
        if (inlineBtn) inlineBtn.addEventListener('click', () => setView('allowed'));
        refreshIcons();
      }
    }

    // Build Request URL
    function buildApiUrl(tool, targetUrl) {
      const params = new URLSearchParams({ url: targetUrl });
      if (tool.id === 'sub4unlock') {
        params.set('confirmUnlock', confirmUnlockToggle.checked ? 'true' : 'false');
      }
      if (runtimeProxyUrl) {
        params.set('slug', tool.slug);
        return `${runtimeProxyUrl}/?${params.toString()}`;
      }
      const base = `https://api.zapi.ink/v1/bypass-tools:${tool.slug}/resolve`;
      return `${base}?${params.toString()}`;
    }

    // Extract primary output value from JSON response
    function extractPrimaryResult(dataObj) {
      if (!dataObj) return null;
      if (typeof dataObj === 'string') return { kind: 'text', value: dataObj };

      const urlCandidates = [
        dataObj.finalUrl,
        dataObj.destination,
        dataObj.destinationUrl,
        dataObj.targetUrl,
        dataObj.redirectUrl,
        dataObj.resultUrl,
        dataObj.link,
        dataObj.url
      ];
      for (const c of urlCandidates) {
        if (typeof c === 'string' && /^https?:\/\//i.test(c)) {
          return { kind: 'url', value: c };
        }
      }
      if (Array.isArray(dataObj.links) && dataObj.links.length > 0) {
        const first = dataObj.links[0];
        if (typeof first === 'string' && /^https?:\/\//i.test(first)) {
          return { kind: 'url', value: first };
        }
        if (first && typeof first.url === 'string') {
          return { kind: 'url', value: first.url };
        }
      }
      if (typeof dataObj.key === 'string' && dataObj.key.trim()) {
        return { kind: 'key', value: dataObj.key };
      }
      if (typeof dataObj.content === 'string' && dataObj.content.trim()) {
        return { kind: 'text', value: dataObj.content };
      }
      if (typeof dataObj.script === 'string' && dataObj.script.trim()) {
        return { kind: 'text', value: dataObj.script };
      }
      if (typeof dataObj.payload === 'string' && dataObj.payload.trim()) {
        return { kind: 'text', value: dataObj.payload };
      }
      return null;
    }

    function renderSuccessResult(tool, inputUrl, payload, apiUrl) {
      resultContainer.classList.remove('hidden');
      resultStatusDot.className = 'w-2 h-2 rounded-full bg-white shadow-[0_0_10px_#fff]';
      resultHeader.textContent = `Berhasil • ${tool.name}`;
      resultTimestamp.textContent = payload?.timestamp ? new Date(payload.timestamp).toLocaleTimeString('id-ID') : new Date().toLocaleTimeString('id-ID');

      const dataObj = payload?.data ?? payload;
      const primary = extractPrimaryResult(dataObj);

      let html = '';

      if (primary && primary.kind === 'url') {
        html += `
          <div class="glass-soft rounded-2xl p-4 border border-white/25">
            <div class="text-[10px] uppercase tracking-[0.16em] text-white/45 mb-1.5">URL Tujuan Akhir</div>
            <div class="font-mono text-xs sm:text-sm text-white break-all leading-relaxed">${escapeHtml(primary.value)}</div>
            <div class="mt-3.5 flex flex-wrap gap-2">
              <a href="${escapeHtml(primary.value)}" target="_blank" rel="noopener noreferrer" class="btn-white px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5">
                <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
                Buka Link
              </a>
              <button type="button" data-copy="${escapeHtml(primary.value)}" class="copy-dynamic-btn px-4 py-2 rounded-xl glass-soft text-xs font-medium text-white hover:border-white/30 transition flex items-center gap-1.5">
                <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                Salin URL
              </button>
            </div>
          </div>
        `;
      } else if (primary && primary.kind === 'key') {
        html += `
          <div class="glass-soft rounded-2xl p-4 border border-white/25">
            <div class="text-[10px] uppercase tracking-[0.16em] text-white/45 mb-1.5">Whitelist Key</div>
            <div class="font-mono text-sm sm:text-base text-white break-all">${escapeHtml(primary.value)}</div>
            <div class="mt-3.5 flex flex-wrap gap-2">
              <button type="button" data-copy="${escapeHtml(primary.value)}" class="copy-dynamic-btn btn-white px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5">
                <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                Salin Key
              </button>
            </div>
          </div>
        `;
      } else if (primary && primary.kind === 'text') {
        html += `
          <div class="glass-soft rounded-2xl p-4 border border-white/25">
            <div class="flex items-center justify-between mb-2">
              <div class="text-[10px] uppercase tracking-[0.16em] text-white/45">Konten / Script</div>
              <button type="button" data-copy="${escapeHtml(primary.value)}" class="copy-dynamic-btn px-2.5 py-1 rounded-lg glass-soft text-[11px] text-white/80 hover:text-white transition flex items-center gap-1">
                <i data-lucide="copy" class="w-3 h-3"></i>
                Salin
              </button>
            </div>
            <pre class="font-mono text-xs text-white/90 bg-black/50 p-3 rounded-xl border border-white/10 max-h-60 overflow-auto whitespace-pre-wrap break-words">${escapeHtml(primary.value)}</pre>
          </div>
        `;
      }

      const rawJson = JSON.stringify(payload, null, 2);
      html += `
        <details class="glass-soft rounded-xl border border-white/10 overflow-hidden">
          <summary class="cursor-pointer px-4 py-2.5 text-xs text-white/55 hover:text-white/85 flex items-center justify-between select-none">
            <span>Respons JSON Lengkap</span>
            <span class="font-mono text-[10px]">JSON</span>
          </summary>
          <div class="px-4 pb-3">
            <pre class="font-mono text-[11px] text-white/75 bg-black/60 p-3 rounded-lg border border-white/10 max-h-52 overflow-auto">${escapeHtml(rawJson)}</pre>
          </div>
        </details>
      `;

      resultBody.innerHTML = html;
      attachDynamicCopyHandlers();
      refreshIcons();

      // Save to local cache for instant reuse if upstream fails later
      saveCacheEntry(inputUrl, tool.id, payload);
      saveToRemoteDb(inputUrl, tool.id, payload);

      // Save to session history
      state.history.unshift({
        id: Date.now(),
        toolName: tool.name,
        inputUrl,
        output: primary ? primary.value : 'Respons JSON berhasil diterima',
        kind: primary ? primary.kind : 'json',
        time: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
      });
      state.history = state.history.slice(0, 12);
      saveHistory();
      renderHistory();
    }

    function renderErrorResult(tool, errMessage) {
      resultContainer.classList.remove('hidden');
      resultStatusDot.className = 'w-2 h-2 rounded-full bg-white/40';
      resultHeader.textContent = `Gagal Bypass • ${tool.name}`;
      resultTimestamp.textContent = new Date().toLocaleTimeString('id-ID');

      resultBody.innerHTML = `
        <div class="rounded-2xl p-4 bg-black/55 border border-white/15 space-y-2.5">
          <div class="flex items-start gap-2.5">
            <i data-lucide="alert-triangle" class="w-4 h-4 text-white/70 shrink-0 mt-0.5"></i>
            <div class="min-w-0 flex-1">
              <div class="text-sm font-medium text-white/90">${escapeHtml(errMessage)}</div>
              <p class="text-xs text-white/45 mt-1 leading-relaxed">
                Server penyedia belum bisa memproses link ini saat ini. Silakan coba lagi beberapa saat lagi atau gunakan link lain.
              </p>
            </div>
          </div>
        </div>
      `;
      refreshIcons();
    }

    function attachDynamicCopyHandlers() {
      resultBody.querySelectorAll('.copy-dynamic-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          copyText(btn.dataset.copy, 'Berhasil disalin!');
        });
      });
    }

    function renderHistory() {
      if (state.history.length === 0) {
        historySection.classList.add('hidden');
        return;
      }
      historySection.classList.remove('hidden');
      historyList.innerHTML = state.history.map(item => `
        <div class="glass-soft rounded-xl px-4 py-3 flex items-center justify-between gap-3">
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2 text-[11px] text-white/50">
              <span class="font-medium text-white/80">${escapeHtml(item.toolName)}</span>
              <span>•</span>
              <span class="font-mono">${escapeHtml(item.time)}</span>
            </div>
            <div class="font-mono text-xs text-white/90 truncate mt-0.5">${escapeHtml(item.output)}</div>
          </div>
          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" data-copy="${escapeHtml(item.output)}" class="hist-copy w-8 h-8 rounded-lg glass-soft flex items-center justify-center text-white/65 hover:text-white transition" aria-label="Salin hasil">
              <i data-lucide="copy" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
      `).join('');

      historyList.querySelectorAll('.hist-copy').forEach(btn => {
        btn.addEventListener('click', () => copyText(btn.dataset.copy, 'Hasil disalin'));
      });
      refreshIcons();
    }

    // Handle Bypass Submission
    async function handleBypassSubmit(e) {
      e.preventDefault();
      if (!state.detectedTool || !state.normalizedUrl || state.loading) return;

      if (getRemainingLimit() <= 0) {
        const cd = formatCountdown(getNextResetMs() - Date.now());
        renderErrorResult(state.detectedTool, `Limit harian habis (0 / ${loadUserRole().dailyLimit || DAILY_LIMIT_MAX}). Reset kembali jam 04:00 WIB (${cd}), atau gunakan kode redeem.`);
        return;
      }

      const tool = state.detectedTool;
      const targetUrl = state.normalizedUrl;
      const apiKey = runtimeApiKey;
      const apiUrl = buildApiUrl(tool, targetUrl);

      state.loading = true;
      submitBypassBtn.disabled = true;

      const maxAttempts = 3;
      let lastError = 'Gagal memproses link saat ini.';

      try {
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          submitBtnText.textContent = attempt === 1 ? 'Memproses...' : `Mencoba (${attempt}/${maxAttempts})...`;

          try {
            const fetchHeaders = runtimeProxyUrl ? {} : { 'x-api-key': apiKey };
            const res = await fetch(apiUrl, {
              method: 'GET',
              headers: fetchHeaders
            });

            let payload = null;
            try {
              payload = await res.json();
            } catch (parseErr) {
              payload = null;
            }

            if (res.ok && payload) {
              consumeDailyLimit();
              renderSuccessResult(tool, targetUrl, payload, apiUrl);
              return;
            }

            const msg = payload?.message || payload?.error || `HTTP ${res.status}: gagal menghubungi server bypass.`;
            lastError = msg;

            if (!isRetryableError(res.status, msg) || attempt === maxAttempts) {
              break;
            }
          } catch (err) {
            lastError = 'Tidak dapat terhubung ke server bypass dari browser ini (jaringan/pembatasan browser).';
            if (attempt === maxAttempts) {
              break;
            }
          }

          await new Promise(resolve => setTimeout(resolve, 1200 * attempt));
        }

        // Fallback chain: 1) Remote Database (Firebase RTDB) -> 2) database.json -> 3) Browser cache
        const remotePayload = await getFromRemoteDb(targetUrl);
        if (remotePayload) {
          renderSuccessResult(tool, targetUrl, remotePayload, apiUrl);
          showToast('Diambil dari database');
          return;
        }
        const staticPayload = getFromStaticDb(targetUrl);
        if (staticPayload) {
          renderSuccessResult(tool, targetUrl, staticPayload, apiUrl);
          showToast('Diambil dari database');
          return;
        }
        const cached = getCacheEntry(targetUrl);
        if (cached && cached.payload) {
          renderSuccessResult(tool, targetUrl, cached.payload, apiUrl);
          showToast('Menampilkan hasil tersimpan');
          return;
        }

        renderErrorResult(tool, lastError);
      } finally {
        state.loading = false;
        submitBtnText.textContent = 'Bypass';
        submitBypassBtn.disabled = !state.detectedTool;
      }
    }

    // Allowed Links View Rendering
    function renderAllowedGrid() {
      const q = state.search.trim().toLowerCase();
      const filtered = BYPASS_TOOLS.filter(t => {
        const matchCat = state.filter === 'all' || t.type === state.filter;
        const matchText = !q ||
          t.name.toLowerCase().includes(q) ||
          t.slug.toLowerCase().includes(q) ||
          t.desc.toLowerCase().includes(q) ||
          t.domains.some(d => d.toLowerCase().includes(q));
        return matchCat && matchText;
      });

      filterChips.forEach(chip => {
        const active = chip.dataset.filter === state.filter;
        if (active) {
          chip.className = 'filter-chip px-3 py-1.5 rounded-full text-xs font-medium border transition bg-white text-black border-white';
        } else {
          chip.className = 'filter-chip px-3 py-1.5 rounded-full text-xs font-medium border transition bg-white/5 text-white/70 border-white/10 hover:border-white/25 hover:text-white';
        }
      });

      allowedCountText.textContent = `Menampilkan ${filtered.length} dari ${BYPASS_TOOLS.length} tools`;

      if (filtered.length === 0) {
        allowedGrid.innerHTML = '';
        allowedEmpty.classList.remove('hidden');
        return;
      }

      allowedEmpty.classList.add('hidden');
      allowedGrid.innerHTML = filtered.map(t => `
        <article class="glass-card rounded-2xl p-4 flex flex-col justify-between gap-3">
          <div>
            <div class="flex items-start justify-between gap-2">
              <h3 class="text-sm font-semibold text-white leading-snug">${escapeHtml(t.name)}</h3>
              <span class="shrink-0 text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-white/85">Aktif</span>
            </div>
            <div class="mt-1 flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-white/45">
              <span>${escapeHtml(t.type)}</span>
              <span>•</span>
              <span class="font-mono lowercase">${escapeHtml(t.slug)}</span>
            </div>
            <p class="mt-2.5 text-xs text-white/60 leading-relaxed">${escapeHtml(t.desc)}</p>
            <div class="mt-3 flex flex-wrap gap-1.5">
              ${t.domains.map(d => `<span class="text-[10px] font-mono px-2 py-0.5 rounded-md bg-black/50 border border-white/10 text-white/75">${escapeHtml(d)}</span>`).join('')}
            </div>
          </div>
          <div class="pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
            <span class="text-[10px] font-mono text-white/35 truncate">/${escapeHtml(t.slug)}/resolve</span>
            <button type="button" data-try="${escapeHtml(t.example)}" class="try-tool-btn px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white text-white hover:text-black text-[11px] font-medium transition shrink-0">
              Coba
            </button>
          </div>
        </article>
      `).join('');

      allowedGrid.querySelectorAll('.try-tool-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          urlInput.value = btn.dataset.try;
          setView('bypass');
          updateDetectionUI();
          urlInput.focus();
          showToast('Contoh link dimasukkan');
        });
      });

      refreshIcons();
    }

    // Event Listeners
    openDrawerBtn.addEventListener('click', openDrawer);
    closeDrawerBtn.addEventListener('click', closeDrawer);
    drawerBackdrop.addEventListener('click', closeDrawer);

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeDrawer();
    });

    navButtons.forEach(btn => {
      btn.addEventListener('click', () => setView(btn.dataset.nav));
    });

    backToBypassBtn.addEventListener('click', () => setView('bypass'));

    urlInput.addEventListener('input', updateDetectionUI);

    clearBtn.addEventListener('click', () => {
      urlInput.value = '';
      resultContainer.classList.add('hidden');
      updateDetectionUI();
      urlInput.focus();
    });

    pasteBtn.addEventListener('click', async () => {
      try {
        const text = await navigator.clipboard.readText();
        if (text) {
          urlInput.value = text.trim();
          updateDetectionUI();
          showToast('Link ditempel');
        }
      } catch (e) {
        urlInput.focus();
        showToast('Tekan Ctrl+V untuk menempel');
      }
    });

    bypassForm.addEventListener('submit', handleBypassSubmit);

    document.querySelectorAll('.sample-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        urlInput.value = btn.dataset.sample;
        updateDetectionUI();
        urlInput.focus();
      });
    });

    clearHistoryBtn.addEventListener('click', () => {
      state.history = [];
      saveHistory();
      renderHistory();
      showToast('Riwayat dibersihkan');
    });

    allowedSearchInput.addEventListener('input', e => {
      state.search = e.target.value;
      renderAllowedGrid();
    });

    filterChips.forEach(chip => {
      chip.addEventListener('click', () => {
        state.filter = chip.dataset.filter;
        renderAllowedGrid();
      });
    });

    // Init
    (function init() {
      loadRuntimeApiKey();
      loadStaticDatabase();
      updateLimitUI();
      setupRedeemAndIntroListeners();
      if (roleUiTimer) clearInterval(roleUiTimer);
      roleUiTimer = setInterval(updateLimitUI, 1000);
      state.history = loadHistory();
      renderHistory();
      setView('bypass');
      updateDetectionUI();
      renderAllowedGrid();
      refreshIcons();
    })();


/* ==================== AUTH, PROFIL, AVATAR BUNDAR & GREETING ==================== */
const AUTH_SESSION_KEY = 'bypasszamz_auth_user_v1';
const LOCAL_USERS_KEY = 'bypasszamz_local_users_v1';

const AVATAR_PRESETS = [{"id": "preset-1", "label": "Megumi Dark", "url": "./avatars/avatar-1.jpg"}, {"id": "preset-2", "label": "Chibi Black", "url": "./avatars/avatar-2.jpg"}, {"id": "preset-3", "label": "Retro Anime", "url": "./avatars/avatar-3.jpg"}, {"id": "preset-4", "label": "Crystal Badge", "url": "./avatars/avatar-4.jpg"}, {"id": "preset-5", "label": "Crimson Star", "url": "./avatars/avatar-5.jpg"}, {"id": "preset-6", "label": "Sunny Meme", "url": "./avatars/avatar-6.jpg"}, {"id": "preset-7", "label": "Volte'X Red", "url": "./avatars/avatar-7.jpg"}, {"id": "preset-8", "label": "Wave Z Gold", "url": "./avatars/avatar-8.jpg"}, {"id": "preset-9", "label": "Silver Evening", "url": "./avatars/avatar-9.jpg"}, {"id": "preset-10", "label": "Crimson Manga", "url": "./avatars/avatar-10.jpg"}];

let selectedAvatarDraft = { id: '', url: '' };

function loadAuthUser() {
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const u = JSON.parse(raw);
    return u && u.username ? u : null;
  } catch (e) {
    return null;
  }
}

function saveAuthUser(user) {
  try {
    if (user) {
      localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(AUTH_SESSION_KEY);
    }
  } catch (e) {}
}

function loadLocalUsers() {
  try {
    const raw = localStorage.getItem(LOCAL_USERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveLocalUsers(list) {
  try {
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(list));
  } catch (e) {}
}

async function supabaseRpcUser(fnName, body) {
  const cfg = await getPublicSupabaseConfig();
  const base = cleanSupabaseUrl(cfg.url);
  if (!base || !cfg.key) throw new Error('NO_SB');
  const res = await fetch(`${base}/rest/v1/rpc/${fnName}`, {
    method: 'POST',
    headers: supabaseHeaders(cfg.key, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(body)
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch (e) { data = null; }
  if (!res.ok) {
    const msg = (data && (data.message || data.error)) || `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return data;
}

function setAvatarPreview(url, name) {
  const img = document.getElementById('avatarPreviewImg');
  const fb = document.getElementById('avatarPreviewFallback');
  if (url) {
    if (img) { img.src = url; img.classList.remove('hidden'); }
    if (fb) fb.classList.add('hidden');
  } else {
    if (img) img.classList.add('hidden');
    if (fb) {
      fb.textContent = String(name || 'U').slice(0, 2).toUpperCase();
      fb.classList.remove('hidden');
    }
  }
}

function updateHeaderUserUI() {
  const user = loadAuthUser();
  const roleObj = loadUserRole();
  const brandWrap = document.getElementById('headerBrandWrap');
  const profBtn = document.getElementById('headerProfileBtn');
  const unameEl = document.getElementById('headerUsername');
  const avImg = document.getElementById('headerAvatarImg');
  const avFb = document.getElementById('headerAvatarFallback');
  const authBtnText = document.getElementById('headerAuthBtnText');

  if (user) {
    if (brandWrap) brandWrap.classList.add('hidden');
    if (profBtn) { profBtn.classList.remove('hidden'); profBtn.classList.add('flex'); }
    if (unameEl) unameEl.textContent = user.username || user.display_name || 'user';
    if (user.avatar_url) {
      if (avImg) { avImg.src = user.avatar_url; avImg.classList.remove('hidden'); }
      if (avFb) avFb.classList.add('hidden');
    } else {
      if (avImg) avImg.classList.add('hidden');
      if (avFb) {
        avFb.textContent = String(user.display_name || user.username || 'U').slice(0, 2).toUpperCase();
        avFb.classList.remove('hidden');
      }
    }
    if (authBtnText) authBtnText.textContent = roleObj.roleName || 'Profil';
  } else {
    if (brandWrap) brandWrap.classList.remove('hidden');
    if (profBtn) { profBtn.classList.add('hidden'); profBtn.classList.remove('flex'); }
    if (authBtnText) authBtnText.textContent = 'Masuk';
  }
}

function renderAvatarGrid() {
  const grid = document.getElementById('avatarGrid');
  if (!grid) return;
  grid.innerHTML = AVATAR_PRESETS.map(p => `
    <button type="button" data-avatar-id="${p.id}" data-avatar-url="${p.url}" title="${p.label}" class="avatar-option ${selectedAvatarDraft.id === p.id ? 'selected' : ''}">
      <img src="${p.url}" alt="${p.label}" loading="lazy" />
    </button>
  `).join('');
}

function openAvatarModal() {
  const user = loadAuthUser();
  if (!user) return;
  selectedAvatarDraft = {
    id: user.avatar_id || AVATAR_PRESETS[0].id,
    url: user.avatar_url || AVATAR_PRESETS[0].url
  };
  renderAvatarGrid();
  setAvatarPreview(selectedAvatarDraft.url, user.display_name || user.username);
  const m = document.getElementById('avatarModal');
  if (m) m.classList.remove('hidden');
  refreshIcons();
}

function closeAvatarModal() {
  const m = document.getElementById('avatarModal');
  if (m) m.classList.add('hidden');
}

function openProfileMenuModal() {
  const user = loadAuthUser();
  if (!user) {
    openAuthOverlay('login');
    return;
  }
  const roleObj = loadUserRole();
  const img = document.getElementById('pmAvatarImg');
  const fb = document.getElementById('pmAvatarFallback');
  if (user.avatar_url) {
    if (img) { img.src = user.avatar_url; img.classList.remove('hidden'); }
    if (fb) fb.classList.add('hidden');
  } else {
    if (img) img.classList.add('hidden');
    if (fb) {
      fb.textContent = String(user.display_name || user.username || 'U').slice(0, 2).toUpperCase();
      fb.classList.remove('hidden');
    }
  }
  const dn = document.getElementById('pmDisplayName');
  const un = document.getElementById('pmUsername');
  const rb = document.getElementById('pmRoleBadge');
  if (dn) dn.textContent = user.display_name || user.username;
  if (un) un.textContent = `@${user.username}`;
  if (rb) rb.textContent = roleObj.roleName || 'Gratis';
  const m = document.getElementById('profileMenuModal');
  if (m) m.classList.remove('hidden');
  refreshIcons();
}

function closeProfileMenuModal() {
  const m = document.getElementById('profileMenuModal');
  if (m) m.classList.add('hidden');
}

function openAuthOverlay(tab = 'login') {
  const ov = document.getElementById('authOverlay');
  if (!ov) return;
  ov.classList.remove('hidden');
  setAuthTab(tab);
  refreshIcons();
}

function closeAuthOverlay() {
  const ov = document.getElementById('authOverlay');
  if (ov) ov.classList.add('hidden');
}

function setAuthTab(tab) {
  const isReg = tab === 'register';
  const tLog = document.getElementById('authTabLogin');
  const tReg = document.getElementById('authTabRegister');
  const fLog = document.getElementById('loginForm');
  const fReg = document.getElementById('registerForm');
  const fb = document.getElementById('authFeedback');
  if (tLog) tLog.classList.toggle('active', !isReg);
  if (tReg) tReg.classList.toggle('active', isReg);
  if (fLog) fLog.classList.toggle('hidden', isReg);
  if (fReg) fReg.classList.toggle('hidden', !isReg);
  if (fb) fb.classList.add('hidden');
}

function showAuthFeedback(msg, ok = false) {
  const fb = document.getElementById('authFeedback');
  if (!fb) return;
  fb.classList.remove('hidden');
  fb.textContent = msg;
  fb.className = ok
    ? 'mt-3 text-xs text-white rounded-xl px-3.5 py-2.5 border border-white/50 bg-white/15'
    : 'mt-3 text-xs text-white rounded-xl px-3.5 py-2.5 border border-red-300/50 bg-red-500/20';
}

function syncRoleFromUser(user) {
  if (!user || !user.role) return;
  const r = String(user.role).toLowerCase();
  if (r === 'premium' || r === 'premium_trial' || r === 'admin') {
    const curr = loadUserRole();
    if (curr.role !== r) {
      saveUserRole({
        role: r,
        roleName: r === 'admin' ? 'Admin' : r === 'premium_trial' ? 'Premium Trial' : 'Premium',
        expiresAt: curr.expiresAt || null,
        isUnlimited: true,
        dailyLimit: 0,
        code: curr.code || 'ACCOUNT'
      });
      updateRoleUI();
    }
  }
}

function setupAuthAndProfileUI() {
  const tabLogin = document.getElementById('authTabLogin');
  const tabReg = document.getElementById('authTabRegister');
  const loginForm = document.getElementById('loginForm');
  const regForm = document.getElementById('registerForm');
  const headerAuthBtn = document.getElementById('headerAuthBtn');
  const headerProfileBtn = document.getElementById('headerProfileBtn');
  const avatarGrid = document.getElementById('avatarGrid');
  const avatarFileInput = document.getElementById('avatarFileInput');
  const saveAvatarBtn = document.getElementById('saveAvatarBtn');
  const closeAvatarBtn = document.getElementById('closeAvatarModalBtn');
  const closePmBtn = document.getElementById('closeProfileMenuBtn');
  const pmChangeAvatarBtn = document.getElementById('pmChangeAvatarBtn');
  const pmLogoutBtn = document.getElementById('pmLogoutBtn');

  if (tabLogin) tabLogin.addEventListener('click', () => setAuthTab('login'));
  if (tabReg) tabReg.addEventListener('click', () => setAuthTab('register'));



  if (headerAuthBtn) headerAuthBtn.addEventListener('click', openProfileMenuModal);
  if (headerProfileBtn) headerProfileBtn.addEventListener('click', openProfileMenuModal);
  if (closeAvatarBtn) closeAvatarBtn.addEventListener('click', closeAvatarModal);
  if (closePmBtn) closePmBtn.addEventListener('click', closeProfileMenuModal);

  if (pmChangeAvatarBtn) {
    pmChangeAvatarBtn.addEventListener('click', () => {
      closeProfileMenuModal();
      openAvatarModal();
    });
  }

  if (pmLogoutBtn) {
    pmLogoutBtn.addEventListener('click', () => {
      saveAuthUser(null);
      closeProfileMenuModal();
      updateHeaderUserUI();
      openAuthOverlay('login');
      showToast('Berhasil keluar akun');
    });
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const ident = document.getElementById('loginIdentifier').value.trim();
      const pw = document.getElementById('loginPassword').value;
      const btn = document.getElementById('loginSubmitBtn');
      btn.disabled = true;
      showAuthFeedback('Memeriksa akun...', true);
      try {
        let user = null;
        try {
          const res = await supabaseRpcUser('user_login', { p_username: ident, p_password: pw });
          if (!res || !res.ok) throw new Error((res && res.error) || 'Login gagal.');
          user = res.user;
        } catch (netErr) {
          const msg = String(netErr.message || '');
          if (msg.includes('salah') || msg.includes('tidak ditemukan') || msg.includes('dinonaktifkan')) {
            throw netErr;
          }
          const locals = loadLocalUsers();
          const hit = locals.find(u =>
            u.username.toLowerCase() === ident.toLowerCase() ||
            (u.email && u.email.toLowerCase() === ident.toLowerCase())
          );
          if (!hit || hit._pw !== pw) {
            throw new Error('Tidak dapat terhubung ke database user (atau akun tidak ditemukan). Pastikan supabase-users.sql sudah dijalankan.');
          }
          user = { ...hit };
          delete user._pw;
        }
        saveAuthUser(user);
        syncRoleFromUser(user);
        updateHeaderUserUI();
        closeAuthOverlay();
        showToast(`hai👋${user.username}`);
        if (!user.avatar_url) {
          openAvatarModal();
        }
      } catch (err) {
        showAuthFeedback(err.message || 'Gagal login.');
      } finally {
        btn.disabled = false;
      }
    });
  }

  if (regForm) {
    regForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = document.getElementById('regUsername').value.trim();
      const displayName = username;
      const email = '';
      const pw = document.getElementById('regPassword').value;
      const btn = document.getElementById('regSubmitBtn');
      btn.disabled = true;
      showAuthFeedback('Membuat akun...', true);
      try {
        let user = null;
        try {
          const res = await supabaseRpcUser('user_register', {
            p_username: username,
            p_display_name: displayName,
            p_email: email,
            p_password: pw,
            p_role: loadUserRole().role || 'gratis'
          });
          if (!res || !res.ok) throw new Error((res && res.error) || 'Registrasi gagal.');
          user = res.user;
        } catch (netErr) {
          const msg = String(netErr.message || '');
          if (msg.includes('sudah dipakai') || msg.includes('karakter') || msg.includes('minimal')) {
            throw netErr;
          }
          const locals = loadLocalUsers();
          if (locals.some(u => u.username.toLowerCase() === username.toLowerCase())) {
            throw new Error('Username sudah dipakai.');
          }
          const created = {
            id: `local-${Date.now()}`,
            username,
            display_name: displayName || username,
            email,
            role: loadUserRole().role || 'gratis',
            avatar_id: '',
            avatar_url: '',
            is_active: true,
            _pw: pw
          };
          locals.push(created);
          saveLocalUsers(locals);
          user = { ...created };
          delete user._pw;
        }
        saveAuthUser(user);
        updateHeaderUserUI();
        closeAuthOverlay();
        showToast('Akun dibuat! Pilih foto profil bundar.');
        openAvatarModal();
      } catch (err) {
        showAuthFeedback(err.message || 'Gagal daftar akun.');
      } finally {
        btn.disabled = false;
      }
    });
  }

  if (avatarGrid) {
    avatarGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-avatar-id]');
      if (!btn) return;
      selectedAvatarDraft = {
        id: btn.dataset.avatarId,
        url: btn.dataset.avatarUrl
      };
      renderAvatarGrid();
      const user = loadAuthUser();
      setAvatarPreview(selectedAvatarDraft.url, user ? (user.display_name || user.username) : 'U');
    });
  }

  if (avatarFileInput) {
    avatarFileInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = 160;
          canvas.height = 160;
          const ctx = canvas.getContext('2d');
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, 160, 160);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          selectedAvatarDraft = { id: 'custom', url: dataUrl };
          renderAvatarGrid();
          setAvatarPreview(dataUrl, 'U');
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  if (saveAvatarBtn) {
    saveAvatarBtn.addEventListener('click', async () => {
      const user = loadAuthUser();
      if (!user) return;
      user.avatar_id = selectedAvatarDraft.id || AVATAR_PRESETS[0].id;
      user.avatar_url = selectedAvatarDraft.url || AVATAR_PRESETS[0].url;
      saveAuthUser(user);
      if (user.id && !String(user.id).startsWith('local-')) {
        try {
          await supabaseRpcUser('user_update_profile', {
            p_user_id: user.id,
            p_avatar_id: user.avatar_id,
            p_avatar_url: user.avatar_url
          });
        } catch (e) {}
      }
      updateHeaderUserUI();
      closeAvatarModal();
      showToast('Foto profil tersimpan!');
    });
  }

  updateHeaderUserUI();

  const currUser = loadAuthUser();
  if (!currUser) {
    openAuthOverlay('login');
  } else if (!currUser.avatar_url) {
    openAvatarModal();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupAuthAndProfileUI);
} else {
  setupAuthAndProfileUI();
}


/* ==================== DELEGATED CLICK HANDLERS FOR SURAT & TOMBOL ==================== */
document.addEventListener('click', (e) => {
  const skipBtn = e.target.closest('#skipIntroBtn');
  if (skipBtn) {
    e.preventDefault();
    e.stopPropagation();
    closeIntroVideo();
    try {
      const r = loadUserRole();
      showToast(`Role aktif: ${r.roleName}`);
    } catch (err) {}
    return;
  }

  const actBtn = e.target.closest('#letterActionBtn');
  if (actBtn) {
    e.preventDefault();
    e.stopPropagation();
    const env = document.getElementById('letterEnvelope');
    if (env && !env.classList.contains('open')) {
      openLetterNow();
    } else {
      closeIntroVideo();
    }
    return;
  }

  const sealBtn = e.target.closest('#openLetterBtn');
  if (sealBtn) {
    e.preventDefault();
    e.stopPropagation();
    openLetterNow();
    return;
  }

  const envEl = e.target.closest('#letterEnvelope');
  if (envEl && !envEl.classList.contains('open')) {
    e.preventDefault();
    openLetterNow();
    return;
  }

  // Tapping outside the envelope on the dark backdrop also closes the letter
  if (e.target && e.target.id === 'introOverlay') {
    closeIntroVideo();
  }
});
