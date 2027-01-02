
// === Dukungan Full CSS Block (@keyframes, ::before, ::after) untuk item toko ===
const _injectedShopCssMap = new Set();

function isFullCssBlock(code) {
  const s = String(code || '');
  return s.includes('{') && s.includes('}');
}

function sanitizeFullCssBlock(raw) {
  return String(raw || '')
    .replace(/<\/?style[^>]*>/gi, '')
    .replace(/<\/?script[^>]*>/gi, '')
    .replace(/@import\b[^;]*;?/gi, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/expression\s*\(/gi, '')
    .replace(/behavior\s*:/gi, '')
    .replace(/url\s*\(/gi, '')
    .replace(/[<>]/g, '')
    .trim();
}

function extractPrimaryCssClass(raw) {
  const cleaned = String(raw || '').replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/gi, '');
  const m = cleaned.match(/\.([a-zA-Z_-][a-zA-Z0-9_-]*)/);
  return m ? m[1] : '';
}

function ensureShopCssInjected(rawCss) {
  if (!isFullCssBlock(rawCss)) return '';
  const safe = sanitizeFullCssBlock(rawCss);
  if (!safe) return '';
  const cls = extractPrimaryCssClass(safe);
  const key = 'bz-dyn-' + (cls || String(safe.length));
  if (!_injectedShopCssMap.has(key) && typeof document !== 'undefined' && document.head) {
    const st = document.createElement('style');
    st.setAttribute('data-bz-shop-css', key);
    st.textContent = safe;
    document.head.appendChild(st);
    _injectedShopCssMap.add(key);
  }
  return cls;
}


function getBorderImgUrl(code) {
  const s = String(code || '').trim();
  if (!s.toLowerCase().startsWith('img:')) return '';
  const url = s.slice(4).trim();
  if (/^data:image\/(png|webp|gif|jpeg|jpg);base64,/i.test(url)) return url;
  if (/^https?:\/\//i.test(url)) return url;
  const clean = url.replace(/^\/+/, '');
  if (/^borders\/[a-zA-Z0-9_.-]+\.(png|webp|gif)$/i.test(clean)) return '/' + clean;
  return '';
}

// Ukur lubang transparan border agar bingkai pas dengan sisi foto profil
const _borderFitCache = new Map();
function borderFitKey(url) {
  const s = String(url || '');
  return s.length + '|' + s.slice(0, 80) + '|' + s.slice(-80);
}
function applyBorderFitToImg(img, fit) {
  if (!img) return;
  img.style.setProperty('--bz-img-fit', String(fit));
}
function refreshBorderOverlays(url, fit) {
  if (typeof document === 'undefined') return;
  const key = borderFitKey(url);
  document.querySelectorAll('img.bz-frame-overlay').forEach(img => {
    if (img.dataset.bzFitKey === key || img.getAttribute('src') === url) {
      img.dataset.bzFitKey = key;
      applyBorderFitToImg(img, fit);
    }
  });
  if (typeof updateProfileAvatarSpacing === 'function') updateProfileAvatarSpacing();
}
function measureBorderFit(url) {
  const key = borderFitKey(url);
  if (_borderFitCache.has(key)) return _borderFitCache.get(key);
  _borderFitCache.set(key, 1.65);
  try {
    const probe = new Image();
    probe.crossOrigin = 'anonymous';
    probe.onload = () => {
      let fit = 1.65;
      try {
        const size = 64;
        const cv = document.createElement('canvas');
        cv.width = size;
        cv.height = size;
        const ctx = cv.getContext('2d', { willReadFrequently: true });
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(probe, 0, 0, size, size);
        const data = ctx.getImageData(0, 0, size, size).data;
        const alphaAt = (x, y) => {
          const cx = Math.max(0, Math.min(size - 1, x));
          const cy = Math.max(0, Math.min(size - 1, y));
          return data[(cy * size + cx) * 4 + 3];
        };
        const c = size / 2;
        if (alphaAt(Math.floor(c), Math.floor(c)) <= 24) {
          const dists = [];
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            let d = 0;
            for (let i = 1; i < c; i++) {
              if (alphaAt(Math.floor(c + dx * i), Math.floor(c + dy * i)) > 24) { d = i; break; }
            }
            if (d > 0) dists.push(d);
          }
          if (dists.length) {
            const holeRatio = (dists.reduce((a, b) => a + b, 0) / dists.length) / c;
            if (holeRatio >= 0.25 && holeRatio <= 0.95) fit = Math.max(1, Math.min(2.5, 1 / holeRatio));
          }
        } else {
          fit = 1;
        }
      } catch (e) {}
      _borderFitCache.set(key, fit);
      refreshBorderOverlays(url, fit);
    };
    probe.src = url;
  } catch (e) {}
  return 1.65;
}
function fitBorderOverlay(img) {
  if (!img) return;
  const src = img.getAttribute('src') || '';
  if (!src) return;
  const key = borderFitKey(src);
  img.dataset.bzFitKey = key;
  const cached = _borderFitCache.get(key);
  if (cached != null) {
    applyBorderFitToImg(img, cached);
    return;
  }
  applyBorderFitToImg(img, measureBorderFit(src));
}
function fitBorderOverlaysIn(root) {
  if (!root || typeof root.querySelectorAll !== 'function') return;
  root.querySelectorAll('img.bz-frame-overlay').forEach(fitBorderOverlay);
}

// Beri ruang di kartu profil agar bingkai border besar tidak menimpa nama & role
function updateProfileAvatarSpacing() {
  const wrap = document.getElementById('pmAvatarWrap');
  if (!wrap) return;
  wrap.style.removeProperty('margin-top');
  wrap.style.removeProperty('margin-bottom');
  const size = wrap.getBoundingClientRect().width || 80;
  const overlay = wrap.querySelector(':scope > img.bz-frame-overlay');
  if (overlay) {
    const fit = parseFloat(overlay.style.getPropertyValue('--bz-img-fit')) || 1.65;
    let scale = 100;
    try {
      const s = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bz-frame-scale'));
      if (isFinite(s) && s > 0) scale = s;
    } catch (e) {}
    const px = Math.ceil(Math.max(0, ((fit * scale / 100) - 1) * size / 2) + 10) + 'px';
    wrap.style.marginTop = px;
    wrap.style.marginBottom = px;
    return;
  }
  const hasFrame = wrap.classList.contains('bz-frame') || !!(wrap.dataset.bzBorderClasses && wrap.dataset.bzBorderClasses.trim());
  if (hasFrame) {
    wrap.style.marginTop = '30px';
    wrap.style.marginBottom = '30px';
  }
}


const BZ_BORDER_PRESETS = {
  'tengkorak-neon': { top: '💀', bl: '🦴', br: '🦴', dots: true },
  'royal-crown': { top: '👑', bl: '✦', br: '✦', dots: true },
  'inferno-flame': { top: '🔥', bl: '⚡', br: '⚡', dots: true },
  'frost-cyber': { top: '❄️', bl: '💎', br: '💎', dots: true },
  'void-galaxy': { top: '🪐', bl: '✨', br: '✨', dots: true }
};

function getPresetSlug(code) {
  const s = String(code || '').trim().toLowerCase();
  if (!s.startsWith('preset:')) return '';
  const slug = s.slice(7).trim();
  return BZ_BORDER_PRESETS[slug] ? slug : '';
}

function renderPresetOrnaments(slug) {
  const p = BZ_BORDER_PRESETS[slug];
  if (!p) return '';
  return `<i class="bz-orn bz-orn-top">${p.top}</i><i class="bz-orn bz-orn-bl">${p.bl}</i><i class="bz-orn bz-orn-br">${p.br}</i>${p.dots ? '<i class="bz-dot-l"></i><i class="bz-dot-b"></i>' : ''}`;
}

window.walletState = window.walletState || { saldo: 0, bonus_limit: 0, owned_items: [], equipped_border: '', equipped_bubble: '', equipped_other: '' };
var walletState = window.walletState;
function refreshIcons() {
  try {
    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  } catch (e) {}
}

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
const VERIFIED_USERS_KEY = 'bypasszamz_verified_users_v1';

const UI_THEME_KEY = 'bypasszamz_ui_theme_v1';

let verifiedUsersCache = null;
function loadVerifiedUsers() {
  if (verifiedUsersCache) return verifiedUsersCache;
  const set = new Set(['zam']);
  try {
    const arr = JSON.parse(localStorage.getItem(VERIFIED_USERS_KEY) || '[]');
    if (Array.isArray(arr)) arr.forEach(u => { const s = String(u || '').toLowerCase().trim(); if (s) set.add(s); });
  } catch (e) {}
  verifiedUsersCache = set;
  return set;
}
function isVerifiedUsername(name, flag) {
  if (flag === true) return true;
  const s = String(name || '').trim().replace(/^@+/, '').toLowerCase();
  if (!s) return false;
  if (s === 'zam') return true;
  return loadVerifiedUsers().has(s);
}
function verifiedBadgeHtml(name, flag) {
  if (!isVerifiedUsername(name, flag)) return '';
  return `<span class="bz-verified" title="Terverifikasi" aria-label="Terverifikasi"><svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="#1d9bf0" d="M12 1.6l2.5 1.9 3.1-.4 1.3 2.9 2.8 1.4-.4 3.1 1.9 2.5-1.9 2.5.4 3.1-2.8 1.4-1.3 2.9-3.1-.4L12 22.4l-2.5-1.9-3.1.4-1.3-2.9-2.8-1.4.4-3.1L.8 12l1.9-2.5-.4-3.1 2.8-1.4 1.3-2.9 3.1.4L12 1.6z"/><path fill="#fff" d="M10.6 15.8l-3-3 1.4-1.4 1.6 1.6 4.4-4.4 1.4 1.4-5.8 5.8z"/></svg></span>`;
}
async function refreshVerifiedUsers() {
  try {
    const rows = await supabaseRpcUser('public_list_verified_users', {});
    const set = new Set(['zam']);
    (Array.isArray(rows) ? rows : []).forEach(u => { const s = String(u || '').toLowerCase().trim(); if (s) set.add(s); });
    verifiedUsersCache = set;
    try { localStorage.setItem(VERIFIED_USERS_KEY, JSON.stringify([...set])); } catch (e) {}
    try { updateHeaderUserUI(); } catch (e) {}
    try { if (typeof renderChatMessages === 'function') renderChatMessages(); } catch (e) {}
  } catch (e) {}
}

function canUseLiquidGlass(roleObj) {
  const r = roleObj || loadUserRole();
  return ['premium', 'premium_trial', 'vip', 'legend', 'mythic', 'admin', 'developer'].includes(r.role);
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
        if (targetView === 'profile') {
          if (typeof openProfileMenuModal === 'function') openProfileMenuModal();
          return;
        }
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
        if (typeof window.appSetView === 'function') {
          window.appSetView('tools');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
    });
  }
  applyUiTheme();
  updateFloatingNavState();
}

function updateFloatingNavState() {
  const activeView = (window.appState && window.appState.view) || 'bypass';
  document.querySelectorAll('.fnav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.fnav === activeView);
  });
  const cBtn = document.getElementById('centerActionBtn');
  if (cBtn) cBtn.classList.toggle('is-active', activeView === 'tools');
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
    if (normalizeRoleSlug(r.role) !== 'gratis' && typeof getRoleDisplayLabel === 'function') {
      r.roleName = getRoleDisplayLabel(r.role);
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
  const bonus = (typeof getWalletBonusLimit === 'function') ? getWalletBonusLimit() : 0;
  return Math.max(0, maxLim - info.used) + Math.max(0, bonus);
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
  } else if (typeof consumeWalletBonusLimit === 'function') {
    consumeWalletBonusLimit();
  }
  updateLimitUI();
}

function getRoleIconName(role) {
  if (role === 'developer') return 'terminal';
  if (role === 'admin') return 'shield-check';
  if (role === 'mythic') return 'flame';
  if (role === 'legend') return 'gem';
  if (role === 'vip') return 'star';
  if (role === 'premium_trial') return 'sparkles';
  if (role === 'premium') return 'crown';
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
  const isUnl = r.isUnlimited || ['developer', 'admin', 'mythic', 'legend', 'vip', 'premium_trial', 'premium'].includes(r.role);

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
      roleAccessBadge.textContent = 'Unlimited Fortunzy';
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

  if (typeof setupThemeSwitcher === 'function') setupThemeSwitcher();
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
        const curAu = (typeof loadAuthUser === 'function') ? loadAuthUser() : null;
        const pUid = (curAu && curAu.id && !String(curAu.id).startsWith('local-')) ? curAu.id : null;
        const res = await fetch(`${runtimeSupabaseUrl}/rest/v1/rpc/user_redeem_code`, {
          method: 'POST',
          headers: supabaseHeaders(runtimeSupabaseKey, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({ p_code: rawCode, p_user_id: pUid, p_token: (curAu && curAu.token) ? curAu.token : null })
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

        if (data.reward_type === 'saldo') {
          if (typeof applyWalletSaldoUpdate === 'function') {
            applyWalletSaldoUpdate(Number(data.new_saldo));
          }
          if (redeemInput) redeemInput.value = '';
          showRedeemMsg(`Berhasil! +Rp ${Number(data.saldo_amount || 0).toLocaleString('id-ID')} masuk ke saldo. Total: Rp ${Number(data.new_saldo || 0).toLocaleString('id-ID')}.`, true);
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
          }
        }
        if (redeemInput) redeemInput.value = '';
        const sisaLabel = newRole.isPermanent ? 'Sisa: Permanen' : `Sisa: ${formatCountdown(new Date(expiresAt).getTime() - Date.now())}`;
        showRedeemMsg(`Berhasil! Role aktif: ${newRole.roleName} (${sisaLabel}).`, true);

        // Play Sasuke intro video when redeeming Premium, Fortunzy, or Admin
        if (['developer', 'admin', 'mythic', 'legend', 'vip', 'premium_trial', 'premium'].includes(newRole.role)) {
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

const ADMIN_CONFIG_KEY = 'bypasszamz_admin_api_key';
const ADMIN_PROXY_KEY = 'bypasszamz_admin_proxy_url';
let runtimeProxyUrl = '';
let runtimeApiKey = '';
let runtimeSupabaseUrl = 'https://vwbbhxuyleesjtpezxet.supabase.co';
let runtimeSupabaseKey = 'sb_publishable_DKiD1lsB5PIsUfZmZhfrWg_hTxexCL0';
let staticDatabase = {};
const BORDER_SCALE_KEY = 'bypasszamz_avatar_border_scale';

function applyAvatarBorderScale(value) {
  const n = Number(value);
  const scale = (isFinite(n) && n >= 60 && n <= 160) ? Math.round(n) : 100;
  document.documentElement.style.setProperty('--bz-frame-scale', String(scale));
}
try {
  const savedScale = localStorage.getItem(BORDER_SCALE_KEY);
  if (savedScale) applyAvatarBorderScale(savedScale);
} catch (e) {}

const ADMIN_SB_URL_KEY = 'bypasszamz_sb_url';
const ADMIN_SB_KEY_KEY = 'bypasszamz_sb_anon_key';

async function loadRuntimeApiKey() {
  // 1) Read config.json first
  try {
    const res = await fetch('/config.json', { cache: 'no-store' });
    if (res.ok) {
      const cfg = await res.json();
      if (cfg && typeof cfg.proxyUrl === 'string') {
        runtimeProxyUrl = cfg.proxyUrl.trim().replace(/\/+$/, '');
      }
      if (cfg && typeof cfg.apiKey === 'string' && cfg.apiKey.trim()) {
        runtimeApiKey = cfg.apiKey.trim();
      }
      if (cfg && typeof cfg.supabaseUrl === 'string' && cfg.supabaseUrl.trim()) {
        runtimeSupabaseUrl = cleanSupabaseUrl(cfg.supabaseUrl);
      }
      if (cfg && typeof cfg.supabaseAnonKey === 'string' && cfg.supabaseAnonKey.trim()) {
        runtimeSupabaseKey = cfg.supabaseAnonKey.trim();
      }
    }
  } catch (e) {}

  // Ambil konfigurasi terbaru dari database (hasil /setapikey dan /setproxy di bot)
  try {
    const dbUrl = cleanSupabaseUrl(runtimeSupabaseUrl);
    if (dbUrl && runtimeSupabaseKey) {
      const r = await fetch(`${dbUrl}/rest/v1/rpc/public_get_config`, {
        method: 'POST',
        headers: supabaseHeaders(runtimeSupabaseKey, { 'Content-Type': 'application/json' }),
        body: '{}'
      });
      if (r.ok) {
        const dbCfg = await r.json();
        if (dbCfg && typeof dbCfg.api_key === 'string' && dbCfg.api_key.trim()) {
          runtimeApiKey = dbCfg.api_key.trim();
        }
        if (dbCfg && typeof dbCfg.proxy_url === 'string') {
          runtimeProxyUrl = dbCfg.proxy_url.trim().replace(/\/+$/, '');
        }
        if (dbCfg && dbCfg.avatar_border_scale != null) {
          applyAvatarBorderScale(dbCfg.avatar_border_scale);
        }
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

  // 3) Fallback proxy dari browser (API key TIDAK lagi disimpan di browser/situs)
  try {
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
      const viewChatEl = document.getElementById('viewChat');
      const viewToolsEl = document.getElementById('viewTools');
      if (viewName === 'bypass') {
        viewBypass.classList.remove('hidden');
        viewAllowed.classList.add('hidden');
        viewChatEl?.classList.add('hidden');
        viewToolsEl?.classList.add('hidden');
        if (typeof stopChatPolling === 'function') stopChatPolling();
      } else if (viewName === 'chat') {
        viewBypass.classList.add('hidden');
        viewAllowed.classList.add('hidden');
        viewToolsEl?.classList.add('hidden');
        viewChatEl?.classList.remove('hidden');
        if (typeof startChatPolling === 'function') startChatPolling();
      } else if (viewName === 'tools') {
        viewBypass.classList.add('hidden');
        viewAllowed.classList.add('hidden');
        viewChatEl?.classList.add('hidden');
        viewToolsEl?.classList.remove('hidden');
        if (typeof stopChatPolling === 'function') stopChatPolling();
        if (typeof renderToolsGrid === 'function') renderToolsGrid();
      } else {
        viewBypass.classList.add('hidden');
        viewChatEl?.classList.add('hidden');
        viewToolsEl?.classList.add('hidden');
        viewAllowed.classList.remove('hidden');
        renderAllowedGrid();
        if (typeof stopChatPolling === 'function') stopChatPolling();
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
      if (runtimeApiKey) {
        return `https://api.zapi.ink/v1/bypass-tools:${tool.slug}/resolve?${params.toString()}`;
      }
      return '';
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
      const apiUrl = buildApiUrl(tool, targetUrl);
      if (!apiUrl) {
        renderErrorResult(tool, 'Server proxy belum diatur. Hubungi admin untuk mengisi proxyUrl di config.json.');
        return;
      }

      state.loading = true;
      submitBypassBtn.disabled = true;

      const maxAttempts = 3;
      let lastError = 'Gagal memproses link saat ini.';

      try {
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          submitBtnText.textContent = attempt === 1 ? 'Memproses...' : `Mencoba (${attempt}/${maxAttempts})...`;

          try {
            const res = await fetch(apiUrl, {
              method: 'GET',
              headers: runtimeProxyUrl ? {} : { 'x-api-key': runtimeApiKey }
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
const AUTH_COOKIE_KEY = 'bypasszamz_auth_v1';
const LOCAL_USERS_KEY = 'bypasszamz_local_users_v1';

const TG_LINK_PARAMS = (function () {
  try {
    const q = new URLSearchParams(String(location.search || ''));
    const tg = (q.get('tg') || '').trim();
    const ts = (q.get('ts') || '').trim();
    const sig = (q.get('sig') || '').trim();
    if (!/^[0-9-]{3,30}$/.test(tg) || !/^\d{9,12}$/.test(ts) || !/^[0-9a-f]{64}$/i.test(sig)) return null;
    return { tg: tg, ts: Number(ts), sig: sig };
  } catch (e) { return null; }
})();
window.__bzTgGatePending = false;

async function tryTgAutoLogin() {
  if (!TG_LINK_PARAMS) return null;
  try {
    const res = await supabaseRpcUser('tg_link_login', {
      p_chat_id: TG_LINK_PARAMS.tg,
      p_ts: TG_LINK_PARAMS.ts,
      p_sig: TG_LINK_PARAMS.sig
    });
    if (res && res.ok && res.user && res.user.username) return res.user;
  } catch (e) {}
  return null;
}

function bindTgLink(user) {
  if (!TG_LINK_PARAMS || !user || !user.id || String(user.id).startsWith('local-')) return;
  supabaseRpcUser('tg_link_account', {
    p_user_id: user.id,
    p_token: authSessionToken(user),
    p_chat_id: TG_LINK_PARAMS.tg,
    p_ts: TG_LINK_PARAMS.ts,
    p_sig: TG_LINK_PARAMS.sig
  }).catch(() => {});
}

const AVATAR_PRESETS = [{"id": "preset-1", "label": "Megumi Dark", "url": "data:image/jpeg;base64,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"}, {"id": "preset-2", "label": "Chibi Black", "url": "data:image/jpeg;base64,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"}, {"id": "preset-3", "label": "Retro Anime", "url": "data:image/jpeg;base64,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"}, {"id": "preset-4", "label": "Crystal Badge", "url": "data:image/jpeg;base64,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"}, {"id": "preset-5", "label": "Crimson Star", "url": "data:image/jpeg;base64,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"}, {"id": "preset-6", "label": "Sunny Meme", "url": "data:image/jpeg;base64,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"}, {"id": "preset-7", "label": "Volte'X Red", "url": "data:image/jpeg;base64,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"}, {"id": "preset-8", "label": "Wave Z Gold", "url": "data:image/jpeg;base64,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"}, {"id": "preset-9", "label": "Silver Evening", "url": "data:image/jpeg;base64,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"}, {"id": "preset-10", "label": "Crimson Manga", "url": "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAYEBAUEBAYFBQUGBgYHCQ4JCQgICRINDQoOFRIWFhUSFBQXGiEcFxgfGRQUHScdHyIjJSUlFhwpLCgkKyEkJST/2wBDAQYGBgkICREJCREkGBQYJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCQkJCT/wAARCACgAKADASIAAhEBAxEB/8QAHAAAAgIDAQEAAAAAAAAAAAAAAAYFBwIDBAEI/8QAPRAAAQMDAgQEAwYFAwMFAAAAAQIDBAAFEQYhEjFBUQcTImEycYEUI1KRobFCYsHR8BVy4QgWgiQlM1OS/8QAGwEAAgMBAQEAAAAAAAAAAAAAAAQBAgMFBgf/xAAyEQACAgEDAgQDBgcBAAAAAAABAgADEQQSMSFBBRMiUWGBwQYUIzJxkSQzQlKhsfDR/9oADAMBAAIRAxEAPwCkLhcG2ApsOeYUFXCE7cQ6nPQe9KVyuCprudggDAx1onTFrWtsKHCccWBgHHQe1cVZV1BeI/q9fZf6WPSFFFFaxCFFFFEIUUUUQnoFB2FeZoohCu223BUJ0ZJ8snfHMe4/t1rioqCM9DLI5Q7l5lhQJvoSQoKbIzhJzt+Ie3+dKlAQRkHIqv7JeDBWG3CfLzlJH8J/tTlHuLK0AjjSlW4BHwnqK4+s0pB3LPo/2e8cV6xTc3Wd1eKNc3+osfiJ+leG4sDf1/8A5pEVN7T1R1lA67xNU8fetn+U1zjlH+n7VskSESHAUZ2T1FYI5MfT9qbUEKAZw3sWy12Q5HT6TRH+JXzV+9bHgCgn8PqrQh5LHGpecDiJPbel+5XVya4UpJQyOSe/zpuuss2ROHq/EKqKCjdScjEi1KKlFSiSTuSeteUUV0Z4SFFFFEIUUUUQhRRRRCFFFFEIUUUUQhTNYLo0pryHjwqQMpVSzWTaglQ4vh61R0DjBjOk1TaezzFj4ZkcY9aT7jFH21g7cQ/Mf3pMbjqfVwtIKjjPpTmsXWFMrKFoKSOihg0odImeZ3x9pdSFzsGPnHIuNuLJQU/D0I7+1Zp+Fj6ftUPpxlAjOujPGo8JHTAx/ephPwsfT9qXtUKcCd3wzUNqKza4wT/7ON5KVx5DSsZWlQGcd6VFbc6m7vKfjLb8p1TeSrOPnUG4SVFROcnJNPUj05nk/F7g9u3uJpooopicaFFFFEIUUUUQhRRRRCFFFFEIUUUUQhRRRRCT9glItzan1sqcLg4QQQMY5isL5KTMLchLCm85TkkHNZ2mSy0oCUjzG0749+Va71IjvFIjI4GwTgZ69aWI/FzidwXMfD/LLjGeMdf1kta432WIkcKhxjiyoYzmu1J9LH0/asW8CNH2IPlDYq4sVmBsx9P2pK05OTPW+H1hK9q8YH0kXPgImlKlvpa4eLn13qBLP3q20rSoJOOIcjTfHbK1KAVjAJ+EHO/vWp6Glp0qUEO+aORbAxjrt863rv29DOPq/BzeBcvT3P8AxiRRRRT88dCiisg390VnlnAohMcZoretvyoqCfjdPF8kjl+Zz+VepinhZKgQHMkfSiSATOeisggnl3xXvlZe8tO++KJEwrY2wpwHHRJV88VuEFxQdUAfQtLYHdRJ2/SmmLp1yPGtjriUhLz6m+NWwIPpP6kVRnCzamhrDgRMoruu8H7FMdbR8CTtjfH1rhqwORmZspUlTAAnlRjFOvhwppDslqXFYfiS+GM7x/EgK2Ch9SKWHraWbu9b3DgtOrbUf9uf7VUPliPaavQVRX95NacYbW8StCVJ8scxkZo1RFShtlxpCEoBIVwgDfpXXp+3cLT5dRkNqDfPrjNY6ljNNwFOIQArI37b0i1g+8YnqaNKx8HYkDuc94WxXFAYPXgwfzruTyY+n7VojISmKwEjA8pJxW8cmPp+1Y2HJnc0Kla9p9h9JrbebjkqWspyO2etDq1LebWFcbBSoFQ24OW+e1ZRw6SfLKBsQeIZ61rebfQrDq2y2UnZIxjlmpG3Mr+L5Y/t/wC+P0iNRRRXWnzWFd4i+c7HjAhICQVE7YJ3P9BXNEYMiQhvYZO5NMSLJev9Gk6gZQGoTSvLBPxKHLIGOXvVScTRELdpGXBhL05DbJBQrCUduEbZ/rTBqOzNxfsKYx40MxCSoAj1AZPP3NQdodmz7pHaYVHQ+r0IU64G0JA33UdhyposiL5eIX2tu0OOQnONnzGwSOLGDgdD+We9Y27hhvaOaXY+5COpirHtyg4yhY2SpbqyeiUgb1jaY3nyfOI24/8Ak/oP1pnuFpchs3h9aOFDTaGFcXMLPqKPzxn5VMaf0DMMRHmNlC8Ib4MepTjmCR8wMfKoa9QuTNa9A7WBAItriNwbfbzJV9nckOrmrW4nbhxhIA5nnn61netTW5+OxFhtyZQZVlC5KspHfCfhAPyPzq8Y3g9Auc+XNuyfPYcjfZY7YOzQxgq9ldu1JsD/AKbdUougEePFuEfzPu3xIShKU91pO4PyBrMXoRkzSzTWVsQDgcSJV4b3K9268TJUuGF24+WgW1CFMPAthY4VDnzx7HNVM62Wl8J+dfU+ppcDRNhhaC0/Kaul/lSOKfIjpBRHUoYx8wnknpjJxXzrqKyPW9ttxxOOFSms9+FZGf2rSmzPMV1NQKhl+ZkvoZoTYYgoCg89KCQpPNKcDJ+nP6VHS3W7nrC4SYyFhpbzhTwkEnJ4c799z9a79KXFiw6Xut14j9ucX9kjJzskqTur6A1B2mULSpuW4hKy5kpBOeRxnHzzVgvqYyXdfLrVvnGCMZkUyGUoW22p4rSAhJJ2xuc1zXli4S4vlpQopJyeJKU/rmo6VqaS7nyUJbP4uZqLflvvq4nnXFnrxKzWK0Nv3nE69/imnWj7vUWI/aMsaayyw0iW+00tKAkjiB/bNervlubDXC+pZTjOGyOlLDMZ+QrDLK1n2Fdren57nCShCOL8Sqs1FecsZTTeKa1lxSmflmSsbUUJoK4vM3zyT70SdQwH8AFzHCQcp58qgpluXD4A4tJKs/D7VzcB/CfzoGmrJ3CZ2eO6ytfJYD9oONcLwHQmtJGDip2+JW+pLnkNoIUcrbHp3+VQriSDxYOFdf3ppTkTguu04EldONOKkOKZHE8pHlNjupWwq7rXIgQ9ON6d1FDVbW3WfJ8xQyy9nqFjYHrg1T+j3E2u7W6e8jjZCypwdk8iR7gb19VWmxWvUUJ6BPb8xtxIUMKICk/5g1ztZcUYAjpPQ+FacNQ756jt8DKitX/S/eb3LCod/tRt5Xu4eJTqU/7QME498Vc4tem9JwIOkLM0/IdhtHifS1lCFDdXG5y4lEnYZqV0t4fWPS8gv29p1KwMJ41lXD8s1N/6OJU3jUMNjc+9KXak2dO0nTUpTbvzjEo2bocSdQWqyqTxM+Yu6z1fiORwp+ROB8hVq2bSbSGYs9xvBU8p8AjryBP5mum/26LbW5EgJSHpHpUvrwjkKnrJMTNsKFHBLbmPpWJ9Qwe0euvZa/MQcnE0uWiFcGTHkNKAUchTS1IUD3ykg1Fag0Kq9W8W9E6Ww2FZLgeJUodjyyPnmmZkJ487V1A7VCuRxOa7nMQ7P4Z2TSMNx5pCnpKhjzXMZGe2AAB8gK+fPFKzIt1ud4uEKXcJKmkkfw4Cs/rX1JqSYlpoIzvjNfMHi1KN91Oq2tHDUWKpKfdxYKj+iRTGnYtZkxpq/wCEJbvxKTLq+AI4lcAOQnO2e9etJcdUEpSpR6AV7HZL8htsfxKA+W9OdojsNf8AqFJGyiWioDkevyxXeVczyhbE2WXwwly2hKu81u2xQkqUccakgDJz0FOVn8Ao89kyXrvNjMrI8pKmUBwgjYq3PCT25jr0BVp0lZQqKeLgWApYJ2I5gf1q53tSN6c0y5Pc4iUshwlRzk4GBufeoJXJUdpsamFa2HhuJXFy8PdM6aTJaa1k1HnsttqdbmoBRlWcDKd+h5A7EHlUJJgvQ2WXVORpMZWOGVFcDjStup5pPsoCl2RId1TcZcqUoBx1ZdK8ZO/QduVb4dnVCUhcac+0pexKNs/PvStvlk4PM73hJ1yrupGV9jI6+D1M/JX71FgFXIE/IUxTrk7DShoRbfIcdzlx2KgqG/Lt+lbLaXI7AW02j0+nKtuLqcVbcFXpErNM+p1J3DH6de0tty52aevz5Om0FR5uIcSnPv079aj5UDQU9IiSoD0NbquFtwuApbWrqCDgE467Gvbz9vfUY4hAvLGUoeQlhpI/Eo4zj2AH0qS0h4cWt1z/AFC6wn9QLG/lNp+zW9vHcn4vnvSpwo5xJJZjwD8opwNCR7denrM9arheA4lS2JVoWVrZH87eeFP1/UU+6DuGotNxXolw09qF9i3L9EoxUhSWcZwU8WVEDPw52qyrHE1DdoKVQI9lsFkSPunG0lXGjulAA27EkZ54rZdRphqKYU+6XSXMWApBYcLTqenElKfhHudqwe3f6WGZrTcaTmsyX07fIl7gR7lAfS9GfTlKwCM/MHcH2NMafhynlVU6T0XrHTTkmVEnwmrO6tTgjXYKU+rO4V93sk5yPcYyBiudOrdTXbUsKxs3Zhxlx0JeNuZ8lPDn1YcUVKOBtkYzWAoySFPSS928ZxGPxDU+G1BA6ZHv1x9arS2+Ll4t8GXFRbmEuOuDgSsqKm1cthyVn6YPOmbxJcuelbcbnb7hJmoL6I64E5RfbWFHHElRPGgjnsSD2rjk6BZj2xd2k3ZceRwB1QDCfKBI+HHxb8udUWvb1951a9TW1QqccSxvD6Tcp2mYUm7LC5akkrUBsfUcfpU87PYZeDCnEBwpK+HO+B1x2qtrT4owlwW4TMi12RMdAbU5PkcRWRt90kf/ACfmD7Vvj6jsf2yWyzOceuy2w4+ZTamnlNjkUpUB6P8Abt3qGQgEkRJEFtmB3hra+oS64tSwlCQd88gOtfPESY1etWMSpQJbnSVrwRySfQjPtg5pn8RdSu3qcqywCtZV6pRRuUo58Ax1PX2pa08hvyrndHJLEbgbMRhLw2yRkk/hHLfnyFM6WshSx7x3W2p6aE4WITcFUG+SYrv3fkvLQon+HCiKZ7eyh53iWeFloca9ug3p90h4WueLV+utxhSBboK2WnJDzzXGTIUndKE5GRkEknHPaobUvh5dNF3RuySprEmI+nzFPMtKSpWD8JyTjOOddirV1L0J6zx2q0tjkqnGf8SAj2y43Vt+ZGgyZCSST5LSlkfQDkBTHe70m9PwLew4lcaHGbde7+YRhKT8sE4+XLlVz20RtHaCQ62w3GDUYLKUjGVkbZPU5I3NUtb9KSNVzJEhNvEry0F50JHqUnO3bJO5x2pFL924+87GqG4Ig4HAnPZ9DzNW3FT1njFTY9D8kuBpgH/cQeJXsAfemlvwD1a6ylxiXZXig7N+atJ+WeHGabtLan03c/sllWpNjmNgNJYU3wMuKAx6DyB9jg/PnVhWyyXi2OKdjPNEjYtuqyhwe/UEd6XstM20970D8NjPlLWfhnqvTHkv3SySW2kr4Q+zh1pRPTiTnH1xS9GuAebaZaafLuMcKW+Ik+wr7NvGp37NHS1dIiobj5IbeZcDqMjfqOY5469Kr6y2KVOvT12sFrhIeUvLykN8MeSeqiMegn8Sce4NaLduT1CSl7rZvB55kCwpnScZF11opMq6PjijWdjCik91nqe6jsOQBqY0Wu/+KFyelXlxNt0vbSDJjxzhLqhuGSrmroVe22BmueH4VvybmxHkznLhepQDklZyUx287uLVzwNwEjHEdhtmuzxF1hb9L25rRWlQpDUJI85aNzxK743U4onP1+WKFt/pXn/UVsJHTiSGsvESVdbmnTWnUPfaXFCOyiOB6D2A5ZA5k7J98YpxslgsXhpZxNuRaXcCON+QtRWpbmN+Eq3UenEf0G1Lnh/Y4nhxYk3q+NJTqK4IKkMuHK4zROyPZR24vfbpShr27XK6vB6e6pCHN0JI34egCf271kRu9Ccf7giFhubidur/ABJmajdUxHdU1HJ4UsNHcjuo/wBKm/CGxPqnyL3IbLceE3woUU+lxagdgfYc/mKU9EaamXS7nha+7AwmMhICGie6ualHqSdu/a772uHonRyWOIcDCDvy4l8yfzyfkKlnWpSi8mD5ZwuJWOsnndU62tOnGD5jMd77XLwNs/wp+gzXN4hXKXetQQ9I2nLj7jwbVwbgK6k/yoGSfrWnTN4RYLNddTPkC43BRRHKjlSRzKiPbYfPNPHhXohdihPaiuyVKulwHEhLnNho7geylcz9B3qhO3qe03d9v5e85rZ4e6e0W2JBbblzWW+J2dJSCpOPwA7IHsPqTVcXO2zfFDW8NmJIXCVGK3zKQklTbYGAjI+EHO/PfHvTx4gT37pNTZ4K1OhxY8xLe6nVZ2T+f7V7cYx8ONOriQC3/r9xSON3HF5Q5bDrjJwOqsmr1MwGe54mdhAIX26yD8HdPRo+r9S2VVpt8iNCwHJbqfMdcdz6vWc5B7bYxSNqTw2hjXdwg2dt77Gl/wBKXFlSUE44uEcuZIHar38OdNN6H0q8/LT5cyTl55a1ZVjnufqSfc/QQdtjvXi5pUlrjlTVqcwRshB5qPYY2/P2oFp3kiU6ctGbwqsEbTemFrjoAS+5kL6u424/fJz9MUh6shOa61+hthIFvt6Q2+4BsrfJHzzsPrVj6ruqrZbmrTAXmStAQFYx5aeRWQOXt70ry5cPQmmVPOJU4664EpbHxOuHkP3J7AHtWC5LbveaVj+oxO8WpkmYuBp+AkLU6tJU0k7uKPwIx2xkn2+dd8tyL4VaL4uNLtyeUP8AdIfI5D+UfsPeuRl6JpJEjVmozxXSSCWmOamEK5JA/Gvb5DA5A1X0253LWl4VeLqvym2xwMMDdEdHYd1nqf2ApsJkBRwIFsHPczYqFI1ZKdl3MIU69gvKSn0oHQY6nsO+9O1o13qLw/8AKZltv3vT4UG0LdXmQwPwpXyXjsr6GoqxRnpy0IisL8pPwAb57nPUnqr8tqerfpZd7SY0vCorY4XOHZKf5U+/c1FzjhpZKiRkTbqB6Jra2ovFtmJm24cOUoGFx1A59STyNafD152wyFsyFjyJDqWk78iTgGkvVcQ+Gl/iS9Py3gh1BU+ypYKXwk+pK+mCMDOKn9TSYkvw9lXu0OrSy8hD7YBwplXEAUnsUnasSvQBeDJDchuRGIXpGmNITri6sKky8vPSAPW7gbYHRIGyU9BjqahdEaNh2GOjWWqkpcukxf26NExgRjvwlR6qwR8j3NZaplNTr1bNNpUkIWpLslWMlLaTxYA98fnimq/qRLv9sZfSlLaiFeSr+FI3AP5Vm1hUenvDylLbTIa5SRIlG5S4inpUpXGy04CcADAUR0SM7J7nuaUtRQn1TzIkqUuTg5PPye//AJY+iR787mn26M825LbH36khCTseHGeXvuaVmbTHeS64UB3hVwBPMZ5knvj9TufaK3wOk1BBnd4QWQQ7Oqctvh81Z4Sc5IG2f3/53NLPjfqL7TKh2NpZys8bmP4Ujcn8hVqW1r7Dp2M2lIRhsAAVTULStw15rCfMWlX2V2UqN5wGzbKPiIPuQfzFTVg2bm7RbdklzOrwz0WvU8xi6Tmv/aYCstpI9L7oOwHdKevc/KnLxC1yzZGhEj5dkOelKUbn3/fn745kV36nv9v0fZEW6EEsNMoDSEIIBSAPhHv3NUpMvM9+cbkl4MupUFIWdgjHw4+XMe+/PlcA3NuPEKwfznntLHtkePomAL7fEBV4kg/ZYWfU3kdeyiOZ/hG3PNR9mXCud1cvupJgW4VDy4rYKio9EgdAO3M0kQE3XU08NW1iTcZq8JLq1EhPcqUeXfH5463Norw9j6XQJswpk3Ij4zulnuE569zV7SK16nrMSBnr1mi/y3H7eoy2FsB4hLMMbrWOgVjlnbYVthpY0haly5fAq4yR8I79EjskbVt1LdbdZXxdJqg4tlJDDI+JSu//AD03pFta7nr26OTnXvLhIOFOJ5JHRCPfHM/lgbnGtfR14mhUuwEmba3Jvcl2Y6pSGs/fP5wTj+BP9/4fnyW9aaqsUd9BlNNPmKQIbRHEEqBzxhPfYY9hW7xD1ki1WtdqtB4AhHBxJ6Y7VTEeM7Jfy645MlkfCTnAzsVH/BnvTFVW71txNHcJ6FnVc7nN1XeFSp+URGVEoCsqUSevuo96btLaRl6mkBTrQjQGduHHpQPc9Se359hJaU8O1NMIul/WY0QbhsbOO/ygdB78zTDedRpZiojRWRHjD7tiK0MFZ6DbnVrbwBtSRVUSdzSVtlvituC22pPoAy/J649q7NS6giadhJhRgPM4cNspOPqo/rXJJu7Wk7C3xBImuoBUOfrPM/IcgKqi4Xh25TlrLhWpSvUsnP0/uf6ClUQu2TxGGfaMTrv0Zd5QuQ4rLgBPmY5nsB27fU8zWvTc8yfDrV9oUQowwmSjbHpUd/1TQqY44wgDICjhAPbv9f2Ne6DhNrGrGicfaYQZPbAUcH9TThwE/SKDq0a/C+2f9x6imajuagW2PWSdgOoH7frUVqfWKpmtm5BURHDoTzx6cj/im6wQ/wDR/BlyaUlMiYlcxYIwQCSEj8gPzqmLxJ+1tMvozx8B4sd/8FYV1+Y3wHSWFmMtPpbTUxF1ZURIwl1IDaxvhJ5ke5rbLtE1maY0K38MPZKXArbfmaqDwo1wmTaIsIuES4zYbUk/xAbZFXhZdQomRCoklbY9Q6ilXQodpmtmf5iTsuja1MNx2jwnh4QcctsCtMeJE0jp50tJShDKCv8A3K9/ma7PtjS1tnHFxDiSfat82FGukNyLJbDjDqcKTnmKzHPWKMxChTxPmC+6nVdLs4uQ6p5xSyG0jfO/QUw2nwouuq/KTcfOiMqIUtCfT5Q6cR/F/KPr2qy4GiNE+Hq5F3eCEPuqKjJmucbg/lT2+gqC1H4/6dsqFNWxv7UUZGVqDaAfYcz+ldDzyRtqWQXZzntH7Tel7bpO2NW62shDaBgqO6lnuTSpr3xcsml23I0V1NwuA9PlsniQ2f5lDbPsN++Ko/U/jLq7VaHCFuQ7eTwJZjJKQ4T0z8Th9geHvUzoXwlul+bbu2oPNhRFeptgn7xxPv0H0GPnVfu4HruMhVycCeWy33vxLuRlz5jjcTj4n1j4QnmEDp9B8z3p3u9yjWK1JtNpSmPGZQdgdz1JJ578yeZr2+XmJp6KLXbmUM+WnAQkbI9z3JpRtbb98uwa3dJOTn4Qe574qrWbz8J0Er2j4xdb03qTXFwS41GdjwlHPnup4EpGdsA89sH5nrin+1afsGhGQkJRNuHPB3AV+JXv896l79c02qMlplZKYzY/8ldKq1u9LduL6Vrz6ylRJ3Ktjn9asztYMcCV2KhyeY2XvU6lpcmT3yQgbDokdgKjdJz2pindTXI8LTKy1FaPfvile4B2/wBxZhNEqRxYSnotXc+w515rGUiwoj2WIo8aU8bqs7gf3NWFPTb3Mqbe/YSR1Vql28yXOFZCR6cjoOw/z+tQ8FtUkgDCW+fF1I9v8/51QLaXWkSZYIbWeFtrkXT/AESKmUMlKFAYBJA5YAA/z9BWnRRgSgyxyZm2lUhwJbTleyUDnkk4H65/KpDTcRVovepeJ1P2WHEAdHUq4jg/Xh/WmXQum0cIuMlGcKHlJV09/wAsfUmkHUN9LStQNoyFXK5b4/8AqaTy+qj+hqF9eVEl8IATP//Z"}];

let selectedAvatarDraft = { id: '', url: '' };

function readAuthCookie() {
  try {
    const parts = String(document.cookie || '').split(';');
    for (let i = 0; i < parts.length; i++) {
      const item = parts[i].trim();
      if (item.indexOf(AUTH_COOKIE_KEY + '=') === 0) {
        return decodeURIComponent(item.slice(AUTH_COOKIE_KEY.length + 1));
      }
    }
  } catch (e) {}
  return '';
}

function writeAuthCookie(user) {
  try {
    if (!user || !user.username) {
      document.cookie = AUTH_COOKIE_KEY + '=; Max-Age=0; Path=/; SameSite=Lax; Secure';
      return;
    }
    const small = { id: user.id || '', username: user.username, token: user.token || '' };
    document.cookie = AUTH_COOKIE_KEY + '=' + encodeURIComponent(JSON.stringify(small)) + '; Max-Age=2592000; Path=/; SameSite=Lax; Secure';
  } catch (e) {}
}

function loadAuthUser() {
  let local = null;
  let cookie = null;
  try {
    const raw = localStorage.getItem(AUTH_SESSION_KEY);
    if (raw) {
      const u = JSON.parse(raw);
      if (u && u.username) local = u;
    }
  } catch (e) {}
  try {
    const rawCookie = readAuthCookie();
    if (rawCookie) {
      const c = JSON.parse(rawCookie);
      if (c && c.username) cookie = c;
    }
  } catch (e) {}
  if (local && cookie) {
    if (cookie.token && cookie.token !== local.token) {
      local = Object.assign({}, local, {
        id: cookie.id || local.id,
        username: cookie.username || local.username,
        token: cookie.token
      });
      try { localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(local)); } catch (e2) {}
    }
    return local;
  }
  if (local) return local;
  if (cookie) {
    try { localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(cookie)); } catch (e2) {}
    return cookie;
  }
  return null;
}

function authSessionToken(au) {
  return (au && typeof au.token === 'string' && au.token) ? au.token : '';
}

function saveAuthUser(user) {
  if (user) {
    try { localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(user)); } catch (e) {}
    writeAuthCookie(user);
    try { if (user.username) trackUserIp(String(user.username).toLowerCase()); } catch (e2) {}
  } else {
    try { localStorage.removeItem(AUTH_SESSION_KEY); } catch (e) {}
    writeAuthCookie(null);
  }
}

function trackUserIp(username) {
  if (!username) return;
  const done = (ip) => {
    if (!ip) return;
    supabaseRpcUser('public_track_user', { p_username: username, p_ip: ip }).catch(() => {});
  };
  fetch('https://api.ipify.org?format=json', { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => {
      if (d && d.ip) return done(String(d.ip));
      return fetch('https://api64.ipify.org?format=json', { cache: 'no-store' })
        .then((r) => (r.ok ? r.json() : null))
        .then((d2) => {
          if (d2 && d2.ip) return done(String(d2.ip));
          return fetch('https://ipwho.is/', { cache: 'no-store' })
            .then((r) => (r.ok ? r.json() : null))
            .then((d3) => done(d3 && d3.ip ? String(d3.ip) : ''));
        });
    })
    .catch(() => {});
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
  const url = cleanSupabaseUrl(
    (typeof runtimeSupabaseUrl === 'string' && runtimeSupabaseUrl) || 'https://vwbbhxuyleesjtpezxet.supabase.co'
  );
  const key = (typeof runtimeSupabaseKey === 'string' && runtimeSupabaseKey) || 'sb_publishable_DKiD1lsB5PIsUfZmZhfrWg_hTxexCL0';
  if (!url || !key) throw new Error('Konfigurasi Supabase belum tersedia.');
  const payload = Object.assign({}, body || {});
  if (Object.prototype.hasOwnProperty.call(payload, 'p_token') && !payload.p_token) delete payload.p_token;
  const res = await fetch(`${url}/rest/v1/rpc/${fnName}`, {
    method: 'POST',
    headers: supabaseHeaders(key, { 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload)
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

function applyAvatarBorder(wrapId, imgId, fbId) {
  const wrap = document.getElementById(wrapId);
  if (!wrap) return;
  const inner = document.getElementById(imgId);
  const fb = document.getElementById(fbId);
  wrap.classList.remove('bz-img-frame');
  if (wrap.dataset.bzBorderClasses) {
    wrap.classList.remove(...wrap.dataset.bzBorderClasses.split(' ').filter(Boolean));
    delete wrap.dataset.bzBorderClasses;
  }
  wrap.querySelectorAll(':scope > .bz-frame-overlay, :scope > .bz-orn, :scope > .bz-dot-l, :scope > .bz-dot-b').forEach(n => n.remove());
  wrap.removeAttribute('style');
  if (inner) inner.classList.remove('bz-av-inner');
  if (fb) fb.classList.remove('bz-fb');

  const code = (typeof getEquippedShopCode === 'function') ? getEquippedShopCode('border') : '';
  if (!code) return;
  const imgUrl = getBorderImgUrl(code);
  if (imgUrl) {
    wrap.classList.add('bz-img-frame');
    if (inner) inner.classList.add('bz-av-inner');
    if (fb) fb.classList.add('bz-fb');
    const ov = document.createElement('img');
    ov.src = imgUrl;
    ov.alt = '';
    ov.className = 'bz-frame-overlay';
    wrap.appendChild(ov);
    fitBorderOverlay(ov);
    return;
  }
  const pSlug = getPresetSlug(code);
  if (pSlug) {
    const cls = `bz-frame bz-frame-${pSlug}`;
    cls.split(' ').forEach(c => wrap.classList.add(c));
    wrap.dataset.bzBorderClasses = cls;
    wrap.insertAdjacentHTML('beforeend', renderPresetOrnaments(pSlug));
    return;
  }
  if (typeof isFullCssBlock === 'function' && isFullCssBlock(code)) {
    const dyn = ensureShopCssInjected(code);
    if (dyn) {
      wrap.classList.add(dyn);
      wrap.dataset.bzBorderClasses = dyn;
    }
    return;
  }
  if (typeof sanitizeCssCode === 'function') {
    const css = sanitizeCssCode(code);
    if (css) wrap.setAttribute('style', css);
  }
}

function updateAvatarBorders() {
  applyAvatarBorder('headerAvatarWrap', 'headerAvatarImg', 'headerAvatarFallback');
  applyAvatarBorder('pmAvatarWrap', 'pmAvatarImg', 'pmAvatarFallback');
  applyAvatarBorder('avatarPreviewWrap', 'avatarPreviewImg', 'avatarPreviewFallback');
  fitBorderOverlaysIn(document);
  if (typeof updateProfileAvatarSpacing === 'function') updateProfileAvatarSpacing();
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
    if (unameEl) {
      const uname = user.username || user.display_name || 'user';
      unameEl.innerHTML = escapeChatHtml(uname) + verifiedBadgeHtml(user.username || uname, user.verified);
    }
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
  updateAvatarBorders();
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
  updateAvatarBorders();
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
  if (dn) dn.innerHTML = escapeChatHtml(user.display_name || user.username) + verifiedBadgeHtml(user.username, user.verified);
  if (un) un.innerHTML = `@${escapeChatHtml(user.username)}` + verifiedBadgeHtml(user.username, user.verified);
  if (rb) rb.textContent = roleObj.roleName || 'Gratis';
  updateAvatarBorders();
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
  ov.style.display = '';
  try { setAuthTab(tab); } catch (e) {}
  try { refreshIcons(); } catch (e) {}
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
  if (!user) return;
  const r = String(user.role || 'gratis').toLowerCase();
  if (['developer', 'admin', 'mythic', 'legend', 'vip', 'premium_trial', 'premium'].includes(r)) {
    const curr = loadUserRole();
    saveUserRole({
      role: r,
      roleName: getRoleDisplayLabel(r),
      expiresAt: curr.role === r ? (curr.expiresAt || null) : null,
      isUnlimited: true,
      dailyLimit: 0,
      code: curr.code || 'ACCOUNT'
    });
  } else {
    saveUserRole(getDefaultRole());
  }
  updateLimitUI();
}

async function setupAuthAndProfileUI() {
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
      const logoutUser = loadAuthUser();
      if (logoutUser && logoutUser.id && !String(logoutUser.id).startsWith('local-')) {
        supabaseRpcUser('user_logout', { p_user_id: logoutUser.id, p_token: authSessionToken(logoutUser) }).catch(() => {});
      }
      saveAuthUser(null);
      saveUserRole(getDefaultRole());
      updateLimitUI();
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
          if (!user) throw new Error('Login gagal.');
        } catch (netErr) {
          throw new Error(netErr.message || 'Gagal terhubung ke Supabase.');
        }
        saveAuthUser(user);
        bindTgLink(user);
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
            p_role: 'gratis'
          });
          if (!res || !res.ok) throw new Error((res && res.error) || 'Registrasi gagal.');
          user = res.user;
          if (!user) throw new Error('Registrasi gagal.');
        } catch (netErr) {
          throw new Error(`Supabase error: ${netErr.message || 'tidak bisa terhubung'}`);
        }
        saveAuthUser(user);
        bindTgLink(user);
        saveUserRole(getDefaultRole());
        updateLimitUI();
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
      const isGif = file.type === 'image/gif' || /\.gif$/i.test(file.name || '');
      if (isGif) {
        if (file.size > 850 * 1024) {
          showToast('Ukuran GIF maksimal 850 KB.');
          e.target.value = '';
          return;
        }
        const gifReader = new FileReader();
        gifReader.onload = () => {
          const dataUrl = String(gifReader.result || '');
          selectedAvatarDraft = { id: 'custom', url: dataUrl };
          renderAvatarGrid();
          setAvatarPreview(dataUrl, 'U');
          showToast('GIF animasi siap disimpan sebagai foto profil!');
        };
        gifReader.readAsDataURL(file);
        e.target.value = '';
        return;
      }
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
            p_avatar_url: user.avatar_url,
            p_token: authSessionToken(user)
          });
        } catch (e) {}
      }
      updateHeaderUserUI();
      closeAvatarModal();
      showToast('Foto profil tersimpan!');
    });
  }

  updateHeaderUserUI();
  refreshVerifiedUsers();

  let currUser = loadAuthUser();
  if (!currUser && TG_LINK_PARAMS) {
    window.__bzTgGatePending = true;
    try {
      const tgUser = await tryTgAutoLogin();
      if (tgUser) {
        saveAuthUser(tgUser);
        currUser = tgUser;
      }
    } catch (e) {}
    window.__bzTgGatePending = false;
  }
  updateHeaderUserUI();
  if (!currUser) {
    openAuthOverlay('login');
    return;
  }
  closeAuthOverlay();
  if (currUser) {
    bindTgLink(currUser);
    syncRoleFromUser(currUser);
    if (currUser.id && !String(currUser.id).startsWith('local-')) {
      supabaseRpcUser('user_get_by_id', { p_user_id: currUser.id, p_token: authSessionToken(currUser) }).then(res => {
        if (res && res.ok && res.user) {
          if (!res.user.token) res.user.token = currUser.token;
          const prevRole = currUser.role;
          saveAuthUser(res.user);
          syncRoleFromUser(res.user);
          updateHeaderUserUI();
          if (res.user.role && res.user.role !== prevRole) {
            showToast(`Role diperbarui admin: ${loadUserRole().roleName}`);
          }
        } else if (res && !res.ok && /sesi/i.test(String(res.error || ''))) {
          tryTgAutoLogin().then((tgUser) => {
            if (tgUser) {
              saveAuthUser(tgUser);
              syncRoleFromUser(tgUser);
              updateHeaderUserUI();
              closeAuthOverlay();
              return;
            }
            syncRoleFromUser(currUser);
            updateHeaderUserUI();
            closeAuthOverlay();
          });
        } else if (res && res.error === 'Akun dinonaktifkan') {
          saveAuthUser(null);
          saveUserRole(getDefaultRole());
          updateLimitUI();
          updateHeaderUserUI();
          openAuthOverlay('login');
        }
      }).catch(() => {});
    }
    if (!currUser.avatar_url) {
      openAvatarModal();
    }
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


if (typeof setupThemeSwitcher === 'function') {
  setupThemeSwitcher();
}


/* ==================== CHAT GLOBAL (GAMBAR, VOICE CHAT, REPLY, TIERED ROLE) ==================== */
const LOCAL_CHAT_KEY = 'bypasszamz_local_chat_v1';
var chatPollTimer = null;
var chatMessagesData = [];
var chatRefsMap = {};
var chatLastCreatedAt = '';
var chatRenderSig = '';
var chatFetching = false;
var chatLastFullSync = 0;
var chatV2Supported = null;

function resolveChatMedia(v) {
  if (typeof v === 'string' && v.startsWith('ref:')) return chatRefsMap[v] || '';
  return v || '';
}

function chatMessagesSignature(list) {
  if (!Array.isArray(list) || !list.length) return '0';
  const f = list[0] || {};
  const l = list[list.length - 1] || {};
  return `${list.length}|${f.id || ''}|${l.id || ''}|${l.created_at || ''}`;
}
var chatReplyTarget = null;
var chatPendingImage = '';
var chatMediaRecorder = null;
var chatAudioChunks = [];
var chatRecInterval = null;
var chatRecSeconds = 0;

function normalizeRoleSlug(r) {
  const s = String(r || 'gratis').toLowerCase().trim();
  if (s === 'developer' || s === 'dev') return 'developer';
  if (s === 'admin') return 'admin';
  if (s === 'mythic') return 'mythic';
  if (s === 'legend') return 'legend';
  if (s === 'vip') return 'vip';
  if (s === 'fortunzy' || s === 'premium_trial') return 'premium_trial';
  if (s === 'premium') return 'premium';
  return 'gratis';
}

function getRoleDisplayLabel(r) {
  const slug = normalizeRoleSlug(r);
  if (slug === 'developer') return 'Developer';
  if (slug === 'admin') return 'Admin';
  if (slug === 'mythic') return 'Mythic';
  if (slug === 'legend') return 'Legend';
  if (slug === 'vip') return 'VIP';
  if (slug === 'premium_trial') return 'Fortunzy';
  if (slug === 'premium') return 'Premium';
  return 'Free';
}

function escapeChatHtml(s) {
  return String(s || '').replace(/[&<>"']/g, m => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }[m]));
}

function formatChatTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
  } catch (e) { return ''; }
}

function loadLocalChat() {
  try {
    const raw = localStorage.getItem(LOCAL_CHAT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) { return []; }
}

function saveLocalChat(list) {
  try {
    localStorage.setItem(LOCAL_CHAT_KEY, JSON.stringify(list.slice(-60)));
  } catch (e) {}
}

function renderChatMessages() {
  const box = document.getElementById('chatMessages');
  if (!box) return;
  const me = loadAuthUser();
  const myRole = normalizeRoleSlug(loadUserRole().role);
  const wasNearBottom = box.scrollHeight - box.scrollTop - box.clientHeight < 120;

  if (!chatMessagesData.length) {
    box.innerHTML = `<div class="text-center text-xs text-white/60 py-12">Belum ada pesan. Mulai obrolan pertama di Chat Global!</div>`;
    return;
  }

  box.innerHTML = chatMessagesData.map(raw => {
    const m = {
      ...raw,
      avatar_url: resolveChatMedia(raw.avatar_url),
      image_url: resolveChatMedia(raw.image_url),
      audio_url: resolveChatMedia(raw.audio_url),
      border_code: resolveChatMedia(raw.border_code),
      bubble_code: resolveChatMedia(raw.bubble_code),
      badge_text: resolveChatMedia(raw.badge_text)
    };
    const isMe = me && (m.user_id === me.id || m.username === me.username);
    const rSlug = String(m.username || '').toLowerCase() === 'zam' ? 'developer' : normalizeRoleSlug(m.role);
    const rLabel = getRoleDisplayLabel(rSlug);
    const avHtml = m.avatar_url
      ? `<img src="${escapeChatHtml(m.avatar_url)}" alt="${escapeChatHtml(m.username)}" loading="lazy" />`
      : `<div class="role-avatar-fb">${escapeChatHtml((m.username || '?').slice(0,2).toUpperCase())}</div>`;

    const replyHtml = m.reply_sender
      ? `<div class="mb-2 px-2.5 py-1.5 rounded-xl bg-black/30 border-l-2 border-white/70 text-[11px]">
           <span class="font-bold text-white">@${escapeChatHtml(m.reply_sender)}${verifiedBadgeHtml(m.reply_sender)}</span>
           <div class="text-white/75 truncate">${escapeChatHtml(m.reply_snippet || 'Lampiran')}</div>
         </div>`
      : '';

    const isStickerMsg = !m.message && !m.audio_url && m.image_url && (m.image_url.startsWith('data:image/svg+xml') || m.image_url.includes('sticker.ly') || m.image_url.includes('stickerly') || m.image_url.includes('klipy.com') || m.image_url.includes('giphy.com') || m.image_url.startsWith('data:image/gif') || m.image_url.startsWith('data:image/webp') || m.image_url.startsWith('data:image/png;base64,iVBOR') && m.image_url.length < 320000);
    const imgHtml = m.image_url
      ? (isStickerMsg
          ? `<img src="${escapeChatHtml(m.image_url)}" alt="Stiker" class="chat-sticker-img" loading="lazy" />`
          : `<button type="button" data-zoom-img="${escapeChatHtml(m.image_url)}" class="block mt-2 rounded-2xl overflow-hidden border border-white/25 max-w-[260px]">
               <img src="${escapeChatHtml(m.image_url)}" alt="Gambar" class="w-full h-auto block object-cover" loading="lazy" />
             </button>`)
      : '';

    const audioHtml = m.audio_url
      ? `<div class="mt-2">
           <audio controls preload="metadata" src="${escapeChatHtml(m.audio_url)}" class="chat-audio"></audio>
         </div>`
      : '';

    const textHtml = m.message
      ? `<div class="text-sm text-white leading-relaxed whitespace-pre-wrap">${escapeChatHtml(m.message)}</div>`
      : '';

    const canDelete = isMe || myRole === 'admin';
    const crownPrefix = rSlug === 'developer' ? '💻 ' : rSlug === 'admin' ? '👑 ' : rSlug === 'mythic' ? '🔥 ' : rSlug === 'legend' ? '💎 ' : rSlug === 'vip' ? '⭐ ' : rSlug === 'premium_trial' ? '✦ ' : rSlug === 'premium' ? '◆ ' : '';

    const pSlug = getPresetSlug(m.border_code);
    const imgBorderUrl = getBorderImgUrl(m.border_code);
    const imgBubbleUrl = (!isStickerMsg && typeof getBorderImgUrl === 'function') ? getBorderImgUrl(m.bubble_code) : '';
    const dynBorderCls = (!pSlug && !imgBorderUrl && isFullCssBlock(m.border_code)) ? ensureShopCssInjected(m.border_code) : '';
    const dynBubbleCls = (!isStickerMsg && !imgBubbleUrl && isFullCssBlock(m.bubble_code)) ? ensureShopCssInjected(m.bubble_code) : '';
    const cBorder = (!pSlug && !imgBorderUrl && !dynBorderCls && m.border_code && !String(m.border_code).trim().toLowerCase().startsWith('img:')) ? sanitizeCssCode(m.border_code) : '';
    const cBubble = (!isStickerMsg && !imgBubbleUrl && !dynBubbleCls && m.bubble_code && !String(m.bubble_code).trim().toLowerCase().startsWith('img:')) ? sanitizeCssCode(m.bubble_code) : '';
    const badgeRaw = String(m.badge_text || '').trim();
    const badgeFakeRole = /(developer|admin|owner|moderator|moder|staff|founder|official|pemilik|zam)/i.test(badgeRaw);
    const badgeText = badgeFakeRole ? '' : badgeRaw;
    const imgBadgeUrl = badgeText ? getBorderImgUrl(badgeText) : '';
    const cBadge = imgBadgeUrl
      ? `<img src="${escapeChatHtml(imgBadgeUrl)}" alt="" class="custom-badge-img" />`
      : (badgeText ? `<span class="custom-badge-pill">${escapeChatHtml(String(badgeText).slice(0, 24))}</span>` : '');
    const avWrapCls = imgBorderUrl
      ? 'role-avatar-wrap bz-img-frame'
      : (dynBorderCls ? `role-avatar-wrap ${escapeChatHtml(dynBorderCls)}` : (pSlug ? `role-avatar-wrap bz-frame bz-frame-${pSlug}` : `role-avatar-wrap role-ring-${rSlug}`));
    const avInner = imgBorderUrl
      ? `${avHtml.replace('<img ', '<img class="bz-av-inner" ')}<img src="${escapeChatHtml(imgBorderUrl)}" alt="" class="bz-frame-overlay" />`
      : `${avHtml}${pSlug ? renderPresetOrnaments(pSlug) : ''}`;

    return `
      <div class="flex items-start gap-2.5 ${isMe ? 'flex-row-reverse' : ''}">
        <div class="${avWrapCls}" ${cBorder ? `style="${escapeChatHtml(cBorder)}"` : ''}>
          ${avInner}
        </div>
        <div class="min-w-0 max-w-[82%] flex flex-col ${isMe ? 'items-end' : 'items-start'}">
          <div class="flex items-center gap-1.5 mb-1 flex-wrap ${isMe ? 'justify-end' : ''}">
            <span class="chat-user-line text-xs font-bold text-white"><span>${escapeChatHtml(m.username)}</span>${verifiedBadgeHtml(m.username, m.verified)}</span>
            <span class="chat-role-badge rbadge-${rSlug}">${crownPrefix}${rLabel}</span>
            ${cBadge}
            <span class="text-[10px] text-white/55">${formatChatTime(m.created_at)}</span>
          </div>
          <div class="chat-bubble bubble-${rSlug} ${imgBubbleUrl ? 'bz-bubble-img' : ''} ${dynBubbleCls ? escapeChatHtml(dynBubbleCls) : ''} ${isStickerMsg ? 'is-sticker' : ''}" ${imgBubbleUrl ? `style="background-image:url('${escapeChatHtml(imgBubbleUrl)}');"` : (cBubble ? `style="${escapeChatHtml(cBubble)}"` : '')}>
            ${replyHtml}
            ${textHtml}
            ${imgHtml}
            ${audioHtml}
          </div>
          <div class="flex items-center gap-3 mt-1 px-1">
            <button type="button" data-reply-id="${escapeChatHtml(m.id)}" data-reply-user="${escapeChatHtml(m.username)}" data-reply-text="${escapeChatHtml(m.message || (m.image_url ? '[Gambar]' : m.audio_url ? '[Voice Note]' : 'Pesan'))}" class="text-[10px] font-semibold text-white/65 hover:text-white transition">Balas</button>
            ${canDelete ? `<button type="button" data-del-chat="${escapeChatHtml(m.id)}" class="text-[10px] font-semibold text-red-300/80 hover:text-red-200 transition">Hapus</button>` : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');

  fitBorderOverlaysIn(box);
  chatRenderSig = chatMessagesSignature(chatMessagesData);
  if (wasNearBottom) {
    box.scrollTop = box.scrollHeight;
  }
}

async function fetchGlobalChat(scrollToBottom = false) {
  const statusEl = document.getElementById('chatStatusSub');
  if (chatFetching) return;
  chatFetching = true;
  try {
    const now = Date.now();
    const hasData = chatMessagesData.length > 0 && !!chatLastCreatedAt;
    const wantIncremental = chatV2Supported !== false && hasData && !scrollToBottom && (now - chatLastFullSync < 60000);
    let changed = false;
    let loaded = false;
    if (wantIncremental) {
      const res = await supabaseRpcUser('chat_list_messages_v2', { p_limit: 60, p_after: chatLastCreatedAt });
      if (res && Array.isArray(res.messages)) {
        if (res.refs) chatRefsMap = Object.assign({}, res.refs, chatRefsMap);
        const seen = new Set(chatMessagesData.map(x => String(x.id)));
        const fresh = res.messages.filter(x => !seen.has(String(x.id)));
        if (fresh.length) {
          chatMessagesData = chatMessagesData.concat(fresh);
          changed = true;
        }
        loaded = true;
      }
    }
    if (!loaded) {
      if (chatV2Supported === false) {
        if (!scrollToBottom && hasData && (now - chatLastFullSync < 12000)) {
          return;
        }
        const res = await supabaseRpcUser('chat_list_messages', { p_limit: 60 });
        if (Array.isArray(res)) {
          chatMessagesData = res;
          chatLastFullSync = now;
          changed = chatMessagesSignature(chatMessagesData) !== chatRenderSig;
          loaded = true;
        }
      } else {
        try {
          const res = await supabaseRpcUser('chat_list_messages_v2', { p_limit: 60 });
          if (res && Array.isArray(res.messages)) {
            chatV2Supported = true;
            chatRefsMap = res.refs || {};
            chatMessagesData = res.messages;
            chatLastFullSync = now;
            changed = chatMessagesSignature(chatMessagesData) !== chatRenderSig;
            loaded = true;
          }
        } catch (e) {
          const msg = String((e && e.message) || '');
          if (/could not find|does not exist|PGRST202|chat_list_messages_v2/i.test(msg)) {
            chatV2Supported = false;
            const res = await supabaseRpcUser('chat_list_messages', { p_limit: 60 });
            if (Array.isArray(res)) {
              chatMessagesData = res;
              chatLastFullSync = now;
              changed = chatMessagesSignature(chatMessagesData) !== chatRenderSig;
              loaded = true;
            }
          } else {
            throw e;
          }
        }
      }
    }
    if (!loaded) throw new Error('Gagal memuat chat');
    const last = chatMessagesData[chatMessagesData.length - 1];
    if (last && last.created_at) chatLastCreatedAt = last.created_at;
    if (changed) renderChatMessages();
    if (statusEl) statusEl.textContent = `Online • ${chatMessagesData.length} pesan`;
    if (scrollToBottom) {
      const box = document.getElementById('chatMessages');
      if (box) box.scrollTop = box.scrollHeight;
    }
  } catch (e) {
    if (!chatMessagesData.length) {
      chatMessagesData = loadLocalChat();
      renderChatMessages();
    }
    if (statusEl) statusEl.textContent = chatMessagesData.length ? `${chatMessagesData.length} pesan` : 'Teks, gambar, voice & balas pesan';
  } finally {
    chatFetching = false;
  }
}

function startChatPolling() {
  fetchGlobalChat(true);
  if (chatPollTimer) clearInterval(chatPollTimer);
  chatPollTimer = setInterval(() => {
    const st = window.appState || {};
    if (st.view === 'chat') fetchGlobalChat(false);
  }, 2000);
}

function stopChatPolling() {
  if (chatPollTimer) {
    clearInterval(chatPollTimer);
    chatPollTimer = null;
  }
}

function clearChatReply() {
  chatReplyTarget = null;
  document.getElementById('chatReplyBar')?.classList.add('hidden');
}

function clearChatImage() {
  chatPendingImage = '';
  document.getElementById('chatImgPreviewBar')?.classList.add('hidden');
  const inp = document.getElementById('chatImgInput');
  if (inp) inp.value = '';
}

async function sendGlobalChatMessage(audioUrl = '') {
  const me = loadAuthUser();
  if (!me) {
    openAuthOverlay('login');
    return;
  }
  const input = document.getElementById('chatInput');
  const text = (input ? input.value : '').trim();
  if (!text && !chatPendingImage && !audioUrl) return;

  const roleObj = loadUserRole();
  const roleSlug = normalizeRoleSlug(roleObj.role || me.role);
  const payload = {
    p_user_id: String(me.id || '00000000-0000-0000-0000-000000000000'),
    p_token: authSessionToken(me),
    p_username: me.username,
    p_role: roleSlug,
    p_avatar_url: me.avatar_url || '',
    p_message: text,
    p_image_url: chatPendingImage || '',
    p_audio_url: audioUrl || '',
    p_reply_to_id: chatReplyTarget ? chatReplyTarget.id : null,
    p_reply_sender: chatReplyTarget ? chatReplyTarget.user : '',
    p_reply_snippet: chatReplyTarget ? chatReplyTarget.snippet : '',
    p_border_code: (typeof getEquippedShopCode === 'function') ? getEquippedShopCode('border') : '',
    p_bubble_code: (typeof getEquippedShopCode === 'function') ? getEquippedShopCode('bubble') : '',
    p_badge_text: (() => { const b = (typeof getEquippedShopCode === 'function') ? getEquippedShopCode('lainnya') : ''; return /(developer|admin|owner|moderator|moder|staff|founder|official|pemilik|zam)/i.test(String(b || '')) ? '' : b; })()
  };

  const sendBtn = document.getElementById('chatSendBtn');
  if (sendBtn) sendBtn.disabled = true;

  let failed = false;
  try {
    const res = await supabaseRpcUser('chat_send_message', payload);
    if (res && res.ok && res.row) {
      chatMessagesData.push(res.row);
      if (res.row.created_at) chatLastCreatedAt = res.row.created_at;
      if (res.row.created_at && Date.now() - chatLastFullSync > 60000) chatLastFullSync = Date.now();
    } else {
      failed = true;
      if (typeof showToast === 'function') showToast((res && res.error) || 'Gagal kirim pesan. Coba lagi.');
    }
  } catch (e) {
    failed = true;
    if (typeof showToast === 'function') showToast('Gagal kirim pesan. Coba lagi.');
  } finally {
    if (sendBtn) sendBtn.disabled = false;
  }

  if (failed) return;
  if (input) input.value = '';
  clearChatReply();
  clearChatImage();
  renderChatMessages();
  const box = document.getElementById('chatMessages');
  if (box) box.scrollTop = box.scrollHeight;
}

function stopVoiceRecording(discard = false) {
  if (chatRecInterval) {
    clearInterval(chatRecInterval);
    chatRecInterval = null;
  }
  document.getElementById('chatRecBar')?.classList.add('hidden');
  if (chatMediaRecorder && chatMediaRecorder.state !== 'inactive') {
    chatMediaRecorder._discard = discard;
    try { chatMediaRecorder.stop(); } catch (e) {}
  }
}

function setupGlobalChatUI() {
  const form = document.getElementById('chatForm');
  const refreshBtn = document.getElementById('chatRefreshBtn');
  const msgBox = document.getElementById('chatMessages');
  const cancelReply = document.getElementById('chatCancelReplyBtn');
  const imgInput = document.getElementById('chatImgInput');
  const cancelImg = document.getElementById('chatCancelImgBtn');
  const emojiToggle = document.getElementById('chatEmojiToggleBtn');
  const emojiBar = document.getElementById('chatEmojiBar');
  const micBtn = document.getElementById('chatMicBtn');
  const recCancel = document.getElementById('chatRecCancelBtn');
  const recSend = document.getElementById('chatRecSendBtn');
  const lb = document.getElementById('chatLightbox');
  const closeLb = document.getElementById('closeLightboxBtn');

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      sendGlobalChatMessage('');
    });
  }
  if (refreshBtn) refreshBtn.addEventListener('click', () => fetchGlobalChat(true));
  if (cancelReply) cancelReply.addEventListener('click', clearChatReply);
  if (cancelImg) cancelImg.addEventListener('click', clearChatImage);
  if (emojiToggle && emojiBar) {
    emojiToggle.addEventListener('click', () => emojiBar.classList.toggle('hidden'));
    emojiBar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-emoji]');
      if (!btn) return;
      const inp = document.getElementById('chatInput');
      if (inp) {
        inp.value += btn.dataset.emoji;
        inp.focus();
      }
    });
  }

  if (imgInput) {
    imgInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const isGif = file.type === 'image/gif' || /\.gif$/i.test(file.name || '');
      if (isGif) {
        if (file.size > 850 * 1024) {
          showToast('Ukuran GIF maksimal 850 KB.');
          e.target.value = '';
          return;
        }
        const gifReader = new FileReader();
        gifReader.onload = () => {
          chatPendingImage = String(gifReader.result || '');
          const th = document.getElementById('chatImgPreviewThumb');
          if (th) th.src = chatPendingImage;
          document.getElementById('chatImgPreviewBar')?.classList.remove('hidden');
        };
        gifReader.readAsDataURL(file);
        e.target.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const maxW = 760;
          const scale = img.width > maxW ? (maxW / img.width) : 1;
          const cw = Math.round(img.width * scale);
          const ch = Math.round(img.height * scale);
          const canvas = document.createElement('canvas');
          canvas.width = cw;
          canvas.height = ch;
          canvas.getContext('2d').drawImage(img, 0, 0, cw, ch);
          chatPendingImage = canvas.toDataURL('image/jpeg', 0.72);
          const th = document.getElementById('chatImgPreviewThumb');
          if (th) th.src = chatPendingImage;
          document.getElementById('chatImgPreviewBar')?.classList.remove('hidden');
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  if (micBtn) {
    micBtn.addEventListener('click', async () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        showToast('Browser tidak mendukung rekaman suara');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        chatAudioChunks = [];
        chatRecSeconds = 0;
        const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? 'audio/webm;codecs=opus' : '';
        chatMediaRecorder = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        chatMediaRecorder._discard = false;

        chatMediaRecorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chatAudioChunks.push(ev.data);
        };
        chatMediaRecorder.onstop = () => {
          stream.getTracks().forEach(t => t.stop());
          if (chatMediaRecorder._discard || !chatAudioChunks.length) return;
          const blob = new Blob(chatAudioChunks, { type: chatMediaRecorder.mimeType || 'audio/webm' });
          const fr = new FileReader();
          fr.onloadend = () => sendGlobalChatMessage(fr.result);
          fr.readAsDataURL(blob);
        };

        chatMediaRecorder.start();
        document.getElementById('chatRecBar')?.classList.remove('hidden');
        const tEl = document.getElementById('chatRecTimer');
        if (tEl) tEl.textContent = '0:00';
        chatRecInterval = setInterval(() => {
          chatRecSeconds++;
          const m = Math.floor(chatRecSeconds / 60);
          const s = String(chatRecSeconds % 60).padStart(2, '0');
          if (tEl) tEl.textContent = `${m}:${s}`;
          if (chatRecSeconds >= 45) stopVoiceRecording(false);
        }, 1000);
      } catch (err) {
        showToast('Izin mikrofon ditolak');
      }
    });
  }
  if (recCancel) recCancel.addEventListener('click', () => stopVoiceRecording(true));
  if (recSend) recSend.addEventListener('click', () => stopVoiceRecording(false));

  if (msgBox) {
    msgBox.addEventListener('click', async (e) => {
      const rep = e.target.closest('[data-reply-id]');
      if (rep) {
        chatReplyTarget = {
          id: rep.dataset.replyId,
          user: rep.dataset.replyUser,
          snippet: rep.dataset.replyText
        };
        const uEl = document.getElementById('chatReplyUser');
        const sEl = document.getElementById('chatReplySnippet');
        if (uEl) uEl.textContent = chatReplyTarget.user;
        if (sEl) sEl.textContent = chatReplyTarget.snippet;
        document.getElementById('chatReplyBar')?.classList.remove('hidden');
        document.getElementById('chatInput')?.focus();
        return;
      }

      const zoom = e.target.closest('[data-zoom-img]');
      if (zoom && lb) {
        const lImg = document.getElementById('chatLightboxImg');
        if (lImg) lImg.src = zoom.dataset.zoomImg;
        lb.classList.remove('hidden');
        return;
      }

      const del = e.target.closest('[data-del-chat]');
      if (del) {
        const mid = del.dataset.delChat;
        const me = loadAuthUser();
        const myRole = normalizeRoleSlug(loadUserRole().role);
        try {
          await supabaseRpcUser('chat_delete_message', {
            p_id: mid,
            p_user_id: me ? String(me.id) : '',
            p_is_admin: myRole === 'admin',
            p_token: me ? authSessionToken(me) : ''
          });
        } catch (err) {}
        chatMessagesData = chatMessagesData.filter(x => String(x.id) !== String(mid));
        saveLocalChat(chatMessagesData);
        const lastRow = chatMessagesData[chatMessagesData.length - 1];
        if (lastRow && lastRow.created_at) chatLastCreatedAt = lastRow.created_at;
        renderChatMessages();
      }
    });
  }

  if (closeLb && lb) closeLb.addEventListener('click', () => lb.classList.add('hidden'));
  if (lb) lb.addEventListener('click', (e) => { if (e.target === lb) lb.classList.add('hidden'); });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupGlobalChatUI);
} else {
  setupGlobalChatUI();
}


/* ==================== WA STICKER PICKER (STIKER GLOBAL ADMIN + STIKER SAYA) ==================== */
const CUSTOM_STICKERS_KEY = 'bypasszamz_my_stickers_v1';
var activeStickerCat = 'global';
var globalStickersCache = [];
var globalStickersLoaded = false;
var stickerSearchTimer = null;

function loadCustomStickers() {
  try {
    const raw = localStorage.getItem(CUSTOM_STICKERS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) { return []; }
}

function saveCustomStickers(list) {
  try {
    localStorage.setItem(CUSTOM_STICKERS_KEY, JSON.stringify(list.slice(-30)));
  } catch (e) {}
}

async function fetchGlobalStickers(force = false) {
  if (globalStickersLoaded && !force) return globalStickersCache;
  try {
    const url = (typeof runtimeSupabaseUrl !== 'undefined' && runtimeSupabaseUrl) || 'https://vwbbhxuyleesjtpezxet.supabase.co';
    const key = (typeof runtimeSupabaseKey !== 'undefined' && runtimeSupabaseKey) || 'sb_publishable_DKiD1lsB5PIsUfZmZhfrWg_hTxexCL0';
    const clean = String(url).trim().replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
    const headers = { 'apikey': key, 'Content-Type': 'application/json' };
    if (String(key).startsWith('eyJ')) headers['Authorization'] = `Bearer ${key}`;
    const res = await fetch(`${clean}/rest/v1/rpc/sticker_list_global`, {
      method: 'POST',
      headers,
      body: '{}'
    });
    if (!res.ok) return globalStickersCache;
    const data = await res.json();
    if (Array.isArray(data)) {
      globalStickersCache = data;
      globalStickersLoaded = true;
    }
  } catch (e) {}
  return globalStickersCache;
}

async function sendWaStickerUrl(url) {
  if (!url) return;
  const prevImg = chatPendingImage;
  chatPendingImage = url;
  const prevInput = document.getElementById('chatInput');
  const prevText = prevInput ? prevInput.value : '';
  if (prevInput) prevInput.value = '';
  document.getElementById('chatStickerPanel')?.classList.add('hidden');
  await sendGlobalChatMessage('');
  if (prevInput) prevInput.value = prevText;
  chatPendingImage = prevImg || '';
}

async function renderStickerGrid(forceRefresh = false) {
  const grid = document.getElementById('stickerGrid');
  if (!grid) return;
  const q = (document.getElementById('stickerSearchInput')?.value || '').trim().toLowerCase();

  if (activeStickerCat === 'mine') {
    const mine = loadCustomStickers().filter(s => !q || String(s.name || '').toLowerCase().includes(q));
    if (!mine.length) {
      grid.innerHTML = `<div class="col-span-full text-center text-[11px] text-white/65 py-6">Belum ada stiker pribadi. Klik <b>+ Stiker</b> untuk bikin dari foto!</div>`;
      return;
    }
    grid.innerHTML = mine.map(s => `
      <button type="button" data-send-sticker="${escapeChatHtml(s.url)}" class="sticker-tile" title="${escapeChatHtml(s.name || 'Stiker Saya')}">
        <img src="${escapeChatHtml(s.url)}" alt="${escapeChatHtml(s.name || 'Stiker')}" loading="lazy" />
      </button>
    `).join('');
    return;
  }

  if (!globalStickersLoaded || forceRefresh) {
    grid.innerHTML = `<div class="col-span-full text-center text-[11px] text-white/70 py-5">Memuat stiker...</div>`;
    await fetchGlobalStickers(forceRefresh);
  }

  const globals = globalStickersCache
    .filter(s => !q || String(s.name || '').toLowerCase().includes(q))
    .map(s => ({ url: s.image_url, name: s.name || 'Stiker' }));
  const mine = loadCustomStickers()
    .filter(s => !q || String(s.name || '').toLowerCase().includes(q))
    .map(s => ({ url: s.url, name: s.name || 'Stiker Saya' }));
  const items = [...globals, ...mine];

  if (!items.length) {
    grid.innerHTML = q
      ? `<div class="col-span-full text-center text-[11px] text-white/70 py-5">Stiker "${escapeChatHtml(q)}" belum tersedia.</div>`
      : `<div class="col-span-full text-center text-[11px] text-white/65 py-5">Belum ada stiker. Tambahkan lewat menu <b>+ Stiker</b>.</div>`;
    return;
  }

  grid.innerHTML = items.map(s => `
    <button type="button" data-send-sticker="${escapeChatHtml(s.url)}" class="sticker-tile" title="${escapeChatHtml(s.name)}">
      <img src="${escapeChatHtml(s.url)}" alt="${escapeChatHtml(s.name)}" loading="lazy" />
    </button>
  `).join('');
}

function setupWaStickerPicker() {
  const toggleBtn = document.getElementById('chatStickerToggleBtn');
  const panel = document.getElementById('chatStickerPanel');
  const searchInp = document.getElementById('stickerSearchInput');
  const customInp = document.getElementById('customStickerInput');

  if (toggleBtn && panel) {
    toggleBtn.addEventListener('click', () => {
      const hidden = panel.classList.toggle('hidden');
      if (!hidden) renderStickerGrid(true);
    });
  }

  if (searchInp) {
    searchInp.addEventListener('input', () => {
      if (stickerSearchTimer) clearTimeout(stickerSearchTimer);
      stickerSearchTimer = setTimeout(() => renderStickerGrid(false), 180);
    });
  }

  if (panel) {
    panel.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-stcat]');
      if (tab) {
        activeStickerCat = tab.dataset.stcat;
        panel.querySelectorAll('.st-tab').forEach(b => b.classList.toggle('active', b === tab));
        renderStickerGrid(false);
        return;
      }
      const sendBtn = e.target.closest('[data-send-sticker]');
      if (sendBtn) {
        sendWaStickerUrl(sendBtn.dataset.sendSticker);
      }
    });
  }

  if (customInp) {
    customInp.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const isGif = file.type === 'image/gif' || /\.gif$/i.test(file.name || '');
      if (isGif) {
        if (file.size > 850 * 1024) {
          showToast('Ukuran GIF stiker maksimal 850 KB.');
          e.target.value = '';
          return;
        }
        const gifReader = new FileReader();
        gifReader.onload = () => {
          const url = String(gifReader.result || '');
          const mine = loadCustomStickers();
          mine.push({ id: 'my-' + Date.now(), name: file.name.replace(/\.[^.]+$/, ''), url });
          saveCustomStickers(mine);
          activeStickerCat = 'mine';
          panel?.querySelectorAll('.st-tab').forEach(b => b.classList.toggle('active', b.dataset.stcat === 'mine'));
          renderStickerGrid(false);
          showToast('Stiker GIF animasi berhasil dibuat!');
        };
        gifReader.readAsDataURL(file);
        e.target.value = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const size = 192;
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, size, size);
          const pad = 12;
          const box = size - pad * 2;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(pad - 6, pad - 6, box + 12, box + 12, 28);
          else ctx.rect(pad - 6, pad - 6, box + 12, box + 12);
          ctx.fill();
          ctx.save();
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(pad, pad, box, box, 22);
          else ctx.rect(pad, pad, box, box);
          ctx.clip();
          const scale = Math.max(box / img.width, box / img.height);
          const w = img.width * scale;
          const h = img.height * scale;
          ctx.drawImage(img, pad + (box - w) / 2, pad + (box - h) / 2, w, h);
          ctx.restore();
          const webp = canvas.toDataURL('image/webp', 0.82);
          const url = webp.startsWith('data:image/webp') ? webp : canvas.toDataURL('image/png');
          const mine = loadCustomStickers();
          mine.push({ id: 'my-' + Date.now(), name: file.name.replace(/\.[^.]+$/, ''), url });
          saveCustomStickers(mine);
          activeStickerCat = 'mine';
          panel?.querySelectorAll('.st-tab').forEach(b => b.classList.toggle('active', b.dataset.stcat === 'mine'));
          renderStickerGrid(false);
          showToast('Stiker pribadi berhasil dibuat!');
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupWaStickerPicker);
} else {
  setupWaStickerPicker();
}


/* ==================== ZAM FREE TOOLS HUB (27 TOOLS) ==================== */
const _ZAM_TOOLS_BASE = atob('aHR0cHM6Ly9hcGkubmV4YWRldi5teS5pZA==');
const _ZAM_MAKER_BASE = atob('aHR0cHM6Ly9nZW50bGUtc25vd2ZsYWtlLTAyMWIuemFtei53b3JrZXJzLmRldg==');
const ZAM_MAKER_KEY_STORAGE = 'bypasszamz_maker_key_v1';
// Opsional: isi key Maker kamu di sini agar semua pengguna langsung bisa pakai 50 Maker otomatis
const DEFAULT_ZAM_MAKER_KEY = '';

function getZamMakerKey() {
  try {
    const s = (localStorage.getItem(ZAM_MAKER_KEY_STORAGE) || '').trim();
    return s || DEFAULT_ZAM_MAKER_KEY;
  } catch (e) { return DEFAULT_ZAM_MAKER_KEY; }
}

const ZAM_TOOLS = [
  // Gambar & AI (10)
  { id: 'removebg', mediaType: 'image', name: 'Remove Background', cat: 'gambar', catLabel: 'Gambar & AI', icon: 'eraser', desc: 'Hapus background gambar otomatis dengan AI.', endpoint: _ZAM_TOOLS_BASE + '/tools/remove/', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }] },
  { id: 'removebgv2', mediaType: 'image', name: 'RemoveBG V2', cat: 'gambar', catLabel: 'Gambar & AI', icon: 'scissors', desc: 'Hapus latar belakang foto versi 2.', endpoint: _ZAM_TOOLS_BASE + '/api/removebgv2', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }] },
  { id: 'hd', mediaType: 'image', name: 'HD Gambar', cat: 'gambar', catLabel: 'Gambar & AI', icon: 'sparkles', desc: 'Tingkatkan resolusi & kualitas gambar otomatis.', endpoint: _ZAM_TOOLS_BASE + '/tools/hd/', params: [{ key: 'image', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }] },
  { id: 'upscale', mediaType: 'image', name: 'Upscale Gambar', cat: 'gambar', catLabel: 'Gambar & AI', icon: 'maximize-2', desc: 'Memperjelas & menjernihkan resolusi foto.', endpoint: _ZAM_TOOLS_BASE + '/api/upscale', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }] },
  { id: 'upscale1', mediaType: 'image', name: 'Upscale V1', cat: 'gambar', catLabel: 'Gambar & AI', icon: 'zoom-in', desc: 'Upscale foto dengan pilihan pembesaran 2x / 4x.', endpoint: _ZAM_TOOLS_BASE + '/api/upscale1', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }, { key: 'resolusi', label: 'Resolusi', type: 'select', options: [{ value: '2', label: '2x HD' }, { value: '4', label: '4x Ultra HD' }], default: '4' }] },
  { id: 'remini', mediaType: 'image', name: 'Remini AI', cat: 'gambar', catLabel: 'Gambar & AI', icon: 'wand-2', desc: 'Perjelas foto buram menjadi tajam dengan AI Remini.', endpoint: _ZAM_TOOLS_BASE + '/api/remini', params: [{ key: 'url', label: 'URL Foto', placeholder: 'https://.../foto.jpg', required: true }] },
  { id: 'wink', mediaType: 'image', name: 'Wink AI', cat: 'gambar', catLabel: 'Gambar & AI', icon: 'smile', desc: 'Animasi foto wajah & perjelas detail otomatis.', endpoint: _ZAM_TOOLS_BASE + '/api/wink', params: [{ key: 'url', label: 'URL Foto Wajah', placeholder: 'https://.../wajah.jpg', required: true }] },
  { id: 'autotrace', mediaType: 'image', name: 'Autotrace Vector', cat: 'gambar', catLabel: 'Gambar & AI', icon: 'pen-tool', desc: 'Ubah logo atau gambar raster jadi vektor otomatis.', endpoint: _ZAM_TOOLS_BASE + '/api/autotrace/', params: [{ key: 'url', label: 'URL Gambar / Logo', placeholder: 'https://.../logo.png', required: true }] },
  { id: 'pngtojpg', mediaType: 'image', name: 'PNG to JPG', cat: 'gambar', catLabel: 'Gambar & AI', icon: 'file-image', desc: 'Konversi gambar format PNG menjadi JPG.', endpoint: _ZAM_TOOLS_BASE + '/api/pngtojpg/', params: [{ key: 'url', label: 'URL Gambar PNG', placeholder: 'https://.../gambar.png', required: true }] },
  { id: 'fotolive', mediaType: 'video', name: 'MP4 to Foto Live', cat: 'gambar', catLabel: 'Gambar & AI', icon: 'film', desc: 'Ubah video MP4 menjadi foto live bergerak.', endpoint: _ZAM_TOOLS_BASE + '/api/fotolive/', params: [{ key: 'url', label: 'URL Video MP4', placeholder: 'https://.../video.mp4', required: true }] },

  // Stalker (10)
  { id: 'ff', name: 'Stalker FF', cat: 'stalker', catLabel: 'Stalker', icon: 'crosshair', desc: 'Cek nickname akun Free Fire dari User ID.', endpoint: _ZAM_TOOLS_BASE + '/api/ff', params: [{ key: 'id', label: 'ID Free Fire', placeholder: '7606762852', required: true }] },
  { id: 'ml', name: 'Stalker ML', cat: 'stalker', catLabel: 'Stalker', icon: 'swords', desc: 'Cek nickname Mobile Legends dari ID & Zone.', endpoint: _ZAM_TOOLS_BASE + '/api/ml', params: [{ key: 'id', label: 'User ID ML', placeholder: '134972929', required: true }, { key: 'zone', label: 'Zone / Server ID', placeholder: '2687', required: true }] },
  { id: 'pubg', name: 'Stalker PUBG', cat: 'stalker', catLabel: 'Stalker', icon: 'target', desc: 'Cek nickname PUBG Mobile dari Character ID.', endpoint: _ZAM_TOOLS_BASE + '/api/pubg', params: [{ key: 'id', label: 'ID PUBG Mobile', placeholder: '5119961143', required: true }] },
  { id: 'supersus', name: 'Super Sus Stalker', cat: 'stalker', catLabel: 'Stalker', icon: 'gamepad-2', desc: 'Cek username akun Super Sus berdasarkan ID.', endpoint: _ZAM_TOOLS_BASE + '/api/supersusstalk', params: [{ key: 'id', label: 'ID Super Sus', placeholder: '20183587', required: true }] },
  { id: 'coc', name: 'Cek Clan CoC', cat: 'stalker', catLabel: 'Stalker', icon: 'shield', desc: 'Cari detail informasi Clan Clash of Clans.', endpoint: _ZAM_TOOLS_BASE + '/api/coc', params: [{ key: 'name', label: 'Nama Clan CoC', placeholder: 'perjuangan', required: true }] },
  { id: 'roblox', name: 'Roblox Stalker', cat: 'stalker', catLabel: 'Stalker', icon: 'box', desc: 'Cek profil lengkap Roblox (ID, avatar, bio, status).', endpoint: _ZAM_TOOLS_BASE + '/api/roblox', params: [{ key: 'username', label: 'Username Roblox', placeholder: 'Linkmon99', required: true }] },
  { id: 'tiktokstalker', name: 'TikTok Stalker', cat: 'stalker', catLabel: 'Stalker', icon: 'video', desc: 'Cek profil TikTok (followers, likes, bio, avatar).', endpoint: _ZAM_TOOLS_BASE + '/api/tiktokstalker', params: [{ key: 'username', label: 'Username TikTok', placeholder: 'zam', required: true }] },
  { id: 'instagramstalker', name: 'Instagram Stalker', cat: 'stalker', catLabel: 'Stalker', icon: 'instagram', desc: 'Cek profil Instagram (HD avatar, followers, bio).', endpoint: _ZAM_TOOLS_BASE + '/api/instagramstalker', params: [{ key: 'username', label: 'Username Instagram', placeholder: 'Kyzeee48', required: true }] },
  { id: 'stalkertwiter', name: 'Twitter / X Stalker', cat: 'stalker', catLabel: 'Stalker', icon: 'at-sign', desc: 'Cek profil Twitter/X (banner, tweet, followers).', endpoint: _ZAM_TOOLS_BASE + '/api/stalkertwiter', params: [{ key: 'username', label: 'Username Twitter/X', placeholder: 'jack', required: true }] },
  { id: 'githubstalker', name: 'GitHub Stalker', cat: 'stalker', catLabel: 'Stalker', icon: 'github', desc: 'Cek profil GitHub (repo, gists, followers, bio).', endpoint: _ZAM_TOOLS_BASE + '/api/githubstalker', params: [{ key: 'username', label: 'Username GitHub', placeholder: 'torvalds', required: true }] },

  // Screenshot (3)
  { id: 'ss-desktop', name: 'Screenshot Desktop', cat: 'ss', catLabel: 'Screenshot', icon: 'monitor', desc: 'Tangkap screenshot halaman website versi desktop.', endpoint: _ZAM_TOOLS_BASE + '/api/ss', fixedParams: { device: 'desktop' }, params: [{ key: 'url', label: 'URL Website', placeholder: 'https://bypasszam.web.id', required: true }] },
  { id: 'ss-tablet', name: 'Screenshot Tablet', cat: 'ss', catLabel: 'Screenshot', icon: 'tablet', desc: 'Tangkap screenshot halaman website versi tablet.', endpoint: _ZAM_TOOLS_BASE + '/api/ss', fixedParams: { device: 'tablet' }, params: [{ key: 'url', label: 'URL Website', placeholder: 'https://bypasszam.web.id', required: true }] },
  { id: 'ss-phone', name: 'Screenshot Phone', cat: 'ss', catLabel: 'Screenshot', icon: 'smartphone', desc: 'Tangkap screenshot halaman website versi HP.', endpoint: _ZAM_TOOLS_BASE + '/api/ss', fixedParams: { device: 'phone' }, params: [{ key: 'url', label: 'URL Website', placeholder: 'https://bypasszam.web.id', required: true }] },


  // Maker (50 tools dari /docs)
  { id: 'mk-brat', name: 'Brat Generator', cat: 'maker', catLabel: 'Maker', icon: 'type', method: 'GET', needsKey: true, desc: 'Generate Brat gambar statis atau animasi/video stiker.', endpoint: _ZAM_MAKER_BASE + '/api/maker/brat', params: [{ key: 'text', label: 'Teks Brat', placeholder: 'halah nyocot', required: true }, { key: 'type', label: 'Tipe', type: 'select', options: [{ value: 'image', label: 'Gambar' }, { value: 'video', label: 'Video / GIF' }], default: 'image' }] },
  { id: 'mk-bratvid', name: 'Brat Vid V2', cat: 'maker', catLabel: 'Maker', icon: 'clapperboard', method: 'POST', needsKey: true, desc: 'Buat video/GIF/WebP stiker animasi Brat.', endpoint: _ZAM_MAKER_BASE + '/api/maker/bratvid-v2', params: [{ key: 'text', label: 'Teks Brat', placeholder: 'zam ganteng', required: true }, { key: 'theme', label: 'Tema', type: 'select', options: [{ value: 'white', label: 'Putih' }, { value: 'black', label: 'Hitam' }, { value: 'green', label: 'Hijau' }], default: 'white' }, { key: 'format', label: 'Format', type: 'select', options: [{ value: 'gif', label: 'GIF' }, { value: 'webp', label: 'WebP' }, { value: 'mp4', label: 'MP4' }], default: 'gif' }, { key: 'blur', label: 'Blur (0-3)', placeholder: '0' }, { key: 'hold_duration', label: 'Durasi Hold (dtk)', placeholder: '1.5' }] },
  { id: 'mk-audiosticker', name: 'Audio Sticker WA', cat: 'maker', catLabel: 'Maker', icon: 'volume-2', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Konversi gambar/GIF/video + audio ke Audio Sticker WA.', endpoint: _ZAM_MAKER_BASE + '/api/maker/audiosticker', params: [{ key: 'media', label: 'URL Media (Gambar/GIF/Video)', placeholder: 'https://...', required: true }, { key: 'audio', label: 'URL Audio (opsional)', placeholder: 'https://.../suara.mp3' }, { key: 'pack', label: 'Nama Pack', placeholder: 'Zam Pack' }, { key: 'author', label: 'Author', placeholder: 'Zam' }, { key: 'max_duration', label: 'Durasi Maks (1-25)', placeholder: '25' }] },
  { id: 'mk-smeme', name: 'Sticker Meme (SMeme)', cat: 'maker', catLabel: 'Maker', icon: 'laugh', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Buat meme teks atas/bawah dari gambar.', endpoint: _ZAM_MAKER_BASE + '/api/maker/smeme', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }, { key: 'atas', label: 'Teks Atas', placeholder: 'KETIKA', required: true }, { key: 'bawah', label: 'Teks Bawah', placeholder: 'BYPASS BERHASIL', required: true }] },
  { id: 'mk-beautiful', name: 'Beautiful Meme', cat: 'maker', catLabel: 'Maker', icon: 'image', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Buat meme Beautiful dengan dua gambar.', endpoint: _ZAM_MAKER_BASE + '/api/maker/beautifulmeme', params: [{ key: 'image1', label: 'URL Gambar 1', placeholder: 'https://...', required: true }, { key: 'image2', label: 'URL Gambar 2', placeholder: 'https://...', required: true }] },
  { id: 'mk-drake', name: 'Drake Meme', cat: 'maker', catLabel: 'Maker', icon: 'columns', method: 'GET', needsKey: true, desc: 'Buat meme Drake dua pilihan.', endpoint: _ZAM_MAKER_BASE + '/api/maker/drakememe', params: [{ key: 'text1', label: 'Pilihan Ditolak (Atas)', placeholder: 'Ribet', required: true }, { key: 'text2', label: 'Pilihan Diterima (Bawah)', placeholder: 'Pakai bypasszamz', required: true }] },
  { id: 'mk-jarvis', name: 'Jarvis Meme', cat: 'maker', catLabel: 'Maker', icon: 'cpu', method: 'GET', needsKey: true, desc: 'Buat meme Jarvis kustom.', endpoint: _ZAM_MAKER_BASE + '/api/maker/jarvismeme', params: [{ key: 'text', label: 'Teks', placeholder: 'Jarvis, bypass link ini', required: true }] },
  { id: 'mk-twobuttons', name: 'Two Buttons Meme', cat: 'maker', catLabel: 'Maker', icon: 'toggle-left', method: 'GET', needsKey: true, desc: 'Buat meme Two Buttons kustom.', endpoint: _ZAM_MAKER_BASE + '/api/maker/twobuttonsmeme', params: [{ key: 'teks1', label: 'Tombol 1', placeholder: 'Tidur', required: true }, { key: 'teks2', label: 'Tombol 2', placeholder: 'Ngoding', required: true }, { key: 'teks3', label: 'Teks Bawah', placeholder: 'Gw', required: true }] },
  { id: 'mk-iqc', name: 'iPhone Quoted Chat (IQC)', cat: 'maker', catLabel: 'Maker', icon: 'message-square', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Buat fake chat iPhone Quoted dengan Apple Emoji.', endpoint: _ZAM_MAKER_BASE + '/api/maker/iqc', params: [{ key: 'text', label: 'Teks Pesan', placeholder: 'Halo ges', required: true }, { key: 'time', label: 'Jam', placeholder: '16:34' }, { key: 'theme', label: 'Tema', type: 'select', options: [{ value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }], default: 'dark' }, { key: 'url', label: 'URL Gambar (opsional)', placeholder: 'https://...' }, { key: 'caption', label: 'Caption (opsional)', placeholder: '' }] },
  { id: 'mk-iqcdark', name: 'IQC Dark', cat: 'maker', catLabel: 'Maker', icon: 'moon', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Buat gambar quote IQC tema gelap.', endpoint: _ZAM_MAKER_BASE + '/api/maker/iqcdark', params: [{ key: 'txt', label: 'Teks Quote', placeholder: 'Tetap semangat', required: true }, { key: 'imgUrl', label: 'URL Gambar (opsional)', placeholder: 'https://...' }, { key: 'timeStr', label: 'Jam', placeholder: '16:34' }] },
  { id: 'mk-iqcpink', name: 'IQC Pink Style', cat: 'maker', catLabel: 'Maker', icon: 'heart', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Fake chat iPhone WhatsApp Pink Style.', endpoint: _ZAM_MAKER_BASE + '/api/maker/iqc-pink', params: [{ key: 'text', label: 'Teks Pesan', placeholder: 'Hai', required: true }, { key: 'time', label: 'Jam', placeholder: '13.45' }, { key: 'network', label: 'Jaringan', type: 'select', options: [{ value: '4G', label: '4G' }, { value: '5G', label: '5G' }, { value: 'LTE', label: 'LTE' }, { value: 'wifi', label: 'WiFi' }], default: '4G' }, { key: 'battery', label: 'Baterai (0-100)', placeholder: '80' }, { key: 'reactions', label: 'Reaksi (pisah koma)', placeholder: '👍,❤,😂' }, { key: 'image', label: 'URL Gambar (opsional)', placeholder: 'https://...' }] },
  { id: 'mk-qcwa', name: 'Quote WA (QCWA)', cat: 'maker', catLabel: 'Maker', icon: 'quote', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Buat gambar bubble Quote WhatsApp kustom.', endpoint: _ZAM_MAKER_BASE + '/api/maker/qcwa', params: [{ key: 'text', label: 'Teks Quote', placeholder: 'Halo semua', required: true }, { key: 'username', label: 'Nama (opsional)', placeholder: 'Zam' }, { key: 'pp', label: 'URL PP (opsional)', placeholder: 'https://...' }] },
  { id: 'mk-ttqc', name: 'Quote TikTok (TTQC)', cat: 'maker', catLabel: 'Maker', icon: 'video', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Buat gambar Quote TikTok kustom.', endpoint: _ZAM_MAKER_BASE + '/api/maker/ttqc', params: [{ key: 'text', label: 'Teks Quote', placeholder: 'Keren banget', required: true }, { key: 'username', label: 'Username', placeholder: 'zam', required: true }, { key: 'pp', label: 'URL PP (opsional)', placeholder: 'https://...' }] },
  { id: 'mk-igqc', name: 'Quote Instagram (IGQC)', cat: 'maker', catLabel: 'Maker', icon: 'instagram', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Buat gambar Quote Instagram kustom.', endpoint: _ZAM_MAKER_BASE + '/api/maker/igqc', params: [{ key: 'txt', label: 'Teks Quote', placeholder: 'Santuy aja', required: true }, { key: 'imgUrl', label: 'URL PP (opsional)', placeholder: 'https://...' }, { key: 'menuTimeStr', label: 'Jam', placeholder: '18:30' }] },
  { id: 'mk-quote', name: 'Quote Aesthetic', cat: 'maker', catLabel: 'Maker', icon: 'sparkles', method: 'POST', needsKey: true, desc: 'Generator gambar quote estetik efek distorsi.', endpoint: _ZAM_MAKER_BASE + '/api/maker/quote', params: [{ key: 'text', label: 'Teks Quote', placeholder: 'Jangan lupa bahagia', required: true }] },
  { id: 'mk-qoute1', name: 'Quote Anime B&W', cat: 'maker', catLabel: 'Maker', icon: 'contrast', method: 'POST', needsKey: true, desc: 'Buat gambar quote anime hitam-putih.', endpoint: _ZAM_MAKER_BASE + '/api/maker/qoute1', params: [{ key: 'text', label: 'Teks Quote', placeholder: 'Tidak ada yang mustahil', required: true }, { key: 'username', label: 'Nama (opsional)', placeholder: 'Zam' }] },
  { id: 'mk-quoteanime', name: 'Quote Anime', cat: 'maker', catLabel: 'Maker', icon: 'star', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Buat gambar Quote Anime kustom.', endpoint: _ZAM_MAKER_BASE + '/api/maker/quoteanime', params: [{ key: 'text', label: 'Teks Quote', placeholder: 'Gas terus', required: true }, { key: 'username', label: 'Nama Karakter', placeholder: 'Sasuke', required: true }, { key: 'background', label: 'URL Background (opsional)', placeholder: 'https://...' }] },
  { id: 'mk-timpateks', name: 'Timpa Teks di Gambar', cat: 'maker', catLabel: 'Maker', icon: 'file-text', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Menimpa teks di atas gambar kustom.', endpoint: _ZAM_MAKER_BASE + '/api/maker/timpateks', params: [{ key: 'bg', label: 'URL Gambar Background', placeholder: 'https://...', required: true }, { key: 'text', label: 'Teks', placeholder: 'Teks keren', required: true }] },
  { id: 'mk-fakewa', name: 'Fake Profil WA', cat: 'maker', catLabel: 'Maker', icon: 'user', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Buat screenshot fake profil WhatsApp.', endpoint: _ZAM_MAKER_BASE + '/api/maker/fakewa', params: [{ key: 'pp', label: 'URL PP', placeholder: 'https://...', required: true }, { key: 'nama', label: 'Nama', placeholder: 'Zam', required: true }, { key: 'tentang', label: 'Info / Bio', placeholder: 'Sibuk', required: true }, { key: 'telepon', label: 'Nomor HP', placeholder: '+62 812-3456-7890', required: true }] },
  { id: 'mk-fakenotifwa', name: 'Fake Notif WA', cat: 'maker', catLabel: 'Maker', icon: 'bell', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Buat fake notifikasi pesan WhatsApp.', endpoint: _ZAM_MAKER_BASE + '/api/maker/fakenotifwa', params: [{ key: 'pp', label: 'URL PP', placeholder: 'https://...', required: true }, { key: 'username', label: 'Nama Pengirim', placeholder: 'Zam', required: true }, { key: 'chat', label: 'Isi Pesan', placeholder: 'Woy online', required: true }, { key: 'tanggal', label: 'Tanggal', placeholder: '26/12/2026', required: true }, { key: 'jam', label: 'Jam', placeholder: '16:30', required: true }] },
  { id: 'mk-fakechwa', name: 'Fake Channel WA', cat: 'maker', catLabel: 'Maker', icon: 'radio', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Buat fake screenshot WhatsApp Channel.', endpoint: _ZAM_MAKER_BASE + '/api/maker/fakechwa', params: [{ key: 'nama', label: 'Nama Channel', placeholder: 'Zam Info' }, { key: 'teks', label: 'Isi Pesan', placeholder: 'Update terbaru!', required: true }, { key: 'pengikut', label: 'Pengikut', placeholder: '10K pengikut' }, { key: 'pp', label: 'URL PP (opsional)', placeholder: 'https://...' }, { key: 'gambar', label: 'URL Gambar (opsional)', placeholder: 'https://...' }, { key: 'style', label: 'Gaya', type: 'select', options: [{ value: 'iphone', label: 'iPhone' }, { value: 'android', label: 'Android' }], default: 'iphone' }, { key: 'jam', label: 'Jam', placeholder: '16.30' }, { key: 'baterai', label: 'Baterai', placeholder: '85' }] },
  { id: 'mk-fakecallandro', name: 'Fake Call WA Android', cat: 'maker', catLabel: 'Maker', icon: 'phone-call', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Buat Fake WhatsApp Call Android.', endpoint: _ZAM_MAKER_BASE + '/api/maker/fakecallandro', params: [{ key: 'nama', label: 'Nama', placeholder: 'Zam', required: true }, { key: 'durasi', label: 'Durasi', placeholder: '01:32:04', required: true }, { key: 'url', label: 'URL PP (opsional)', placeholder: 'https://...' }] },
  { id: 'mk-fakecallios', name: 'Fake Call WA iOS', cat: 'maker', catLabel: 'Maker', icon: 'phone', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Buat Fake WhatsApp Call iOS.', endpoint: _ZAM_MAKER_BASE + '/api/maker/fakecallios', params: [{ key: 'nama', label: 'Nama', placeholder: 'Zam', required: true }, { key: 'durasi', label: 'Durasi', placeholder: '01:00:39', required: true }, { key: 'url', label: 'URL PP (opsional)', placeholder: 'https://...' }] },
  { id: 'mk-fakewafat', name: 'Fake Wafat WA', cat: 'maker', catLabel: 'Maker', icon: 'calendar', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Buat gambar meme fake wafat WhatsApp.', endpoint: _ZAM_MAKER_BASE + '/api/maker/fakewafat', params: [{ key: 'pp', label: 'URL PP', placeholder: 'https://...', required: true }, { key: 'nama', label: 'Nama', placeholder: 'Ucup', required: true }, { key: 'lahir', label: 'Tahun Lahir', placeholder: '2005', required: true }, { key: 'wafat', label: 'Tahun Wafat', placeholder: '2026', required: true }] },
  { id: 'mk-fakedana', name: 'Fake Saldo DANA', cat: 'maker', catLabel: 'Maker', icon: 'wallet', method: 'POST', needsKey: true, desc: 'Buat gambar Fake Saldo DANA kustom.', endpoint: _ZAM_MAKER_BASE + '/api/maker/fakedana', params: [{ key: 'nominal', label: 'Nominal Saldo', placeholder: '50.000.000', required: true }] },
  { id: 'mk-struk', name: 'Struk Pembayaran', cat: 'maker', catLabel: 'Maker', icon: 'receipt', method: 'POST', needsKey: true, desc: 'Buat gambar struk / nota transaksi kustom.', endpoint: _ZAM_MAKER_BASE + '/api/maker/struk', params: [{ key: 'toko', label: 'Nama Toko', placeholder: 'ZAM STORE' }, { key: 'alamat', label: 'Alamat', placeholder: 'Jl. Merdeka No. 1' }, { key: 'items', label: 'Items (Nama:Qty:Harga,...)', placeholder: 'Kopi:2:15000,Roti:1:10000', required: true }, { key: 'payment', label: 'Pembayaran', type: 'select', options: [{ value: 'QRIS', label: 'QRIS' }, { value: 'DANA', label: 'DANA' }, { value: 'CASH', label: 'CASH' }, { value: 'BCA', label: 'BCA' }], default: 'QRIS' }, { key: 'total', label: 'Total (opsional)', placeholder: '40000' }, { key: 'bayar', label: 'Bayar (opsional)', placeholder: '50000' }] },
  { id: 'mk-qris', name: 'Border / Poster QRIS', cat: 'maker', catLabel: 'Maker', icon: 'qr-code', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Buat desain poster / border QRIS unik.', endpoint: _ZAM_MAKER_BASE + '/api/maker/qris', params: [{ key: 'image', label: 'URL Gambar QR / QRIS', placeholder: 'https://...', required: true }] },
  { id: 'mk-photoqr', name: 'AI Photo QR Code', cat: 'maker', catLabel: 'Maker', icon: 'scan', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Ubah foto jadi AI Photo QR Code.', endpoint: _ZAM_MAKER_BASE + '/api/maker/photoqr', params: [{ key: 'qr_text', label: 'Teks / Link QR', placeholder: 'https://bypasszam.web.id', required: true }, { key: 'prompt', label: 'Prompt AI', placeholder: 'anime aesthetic, neon lights' }, { key: 'image_url', label: 'URL Gambar (opsional)', placeholder: 'https://...' }] },
  { id: 'mk-faketele', name: 'Fake Profil Telegram', cat: 'maker', catLabel: 'Maker', icon: 'send', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Buat Fake Telegram Profile kustom.', endpoint: _ZAM_MAKER_BASE + '/api/maker/faketele', params: [{ key: 'nama', label: 'Nama', placeholder: 'Zam', required: true }, { key: 'username', label: 'Username', placeholder: '@zam', required: true }, { key: 'ponsel', label: 'No. HP', placeholder: '+62 812...', required: true }, { key: 'bio', label: 'Bio', placeholder: 'Developer', required: true }, { key: 'url', label: 'URL PP (opsional)', placeholder: 'https://...' }] },
  { id: 'mk-fakediscord', name: 'Fake Profil Discord', cat: 'maker', catLabel: 'Maker', icon: 'headphones', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Buat Fake Profile Discord gaya screenshot HP.', endpoint: _ZAM_MAKER_BASE + '/api/maker/fakediscord', params: [{ key: 'name', label: 'Display Name', placeholder: 'Zam', required: true }, { key: 'username', label: 'Username', placeholder: 'zamdev', required: true }, { key: 'bio', label: 'Bio (opsional)', placeholder: 'Halo' }, { key: 'status', label: 'Status', type: 'select', options: [{ value: 'online', label: 'Online' }, { value: 'idle', label: 'Idle' }, { value: 'dnd', label: 'DND' }, { value: 'offline', label: 'Offline' }], default: 'online' }, { key: 'pp', label: 'URL PP (opsional)', placeholder: 'https://...' }, { key: 'banner', label: 'Banner URL/Hex (opsional)', placeholder: '#111114' }] },
  { id: 'mk-fakeigprofile', name: 'Fake Profil Instagram', cat: 'maker', catLabel: 'Maker', icon: 'user-check', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Buat fake profil Instagram kustom.', endpoint: _ZAM_MAKER_BASE + '/api/maker/fakeigprofile', params: [{ key: 'username', label: 'Username', placeholder: 'zam', required: true }, { key: 'bio', label: 'Bio', placeholder: 'Creator', required: true }, { key: 'pengikut', label: 'Pengikut', placeholder: '12K', required: true }, { key: 'mengikuti', label: 'Mengikuti', placeholder: '150', required: true }, { key: 'postingan', label: 'Postingan', placeholder: '24', required: true }, { key: 'pp', label: 'URL PP (opsional)', placeholder: 'https://...' }] },
  { id: 'mk-igpost', name: 'IG Post / Story Maker', cat: 'maker', catLabel: 'Maker', icon: 'camera', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Buat gambar kustom Instagram post/story.', endpoint: _ZAM_MAKER_BASE + '/api/maker/igpost', params: [{ key: 'username', label: 'Username', placeholder: 'zam' }, { key: 'profilePhoto', label: 'URL Foto Profil', placeholder: 'https://...', required: true }, { key: 'mainPhoto', label: 'URL Foto Utama', placeholder: 'https://...', required: true }, { key: 'like', label: 'Jumlah Like', placeholder: '1.2K' }, { key: 'comment', label: 'Jumlah Komen', placeholder: '45' }] },
  { id: 'mk-igstoryimg', name: 'IG Story Image', cat: 'maker', catLabel: 'Maker', icon: 'circle-dot', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Buat gambar story Instagram kustom.', endpoint: _ZAM_MAKER_BASE + '/api/maker/igstoryimg', params: [{ key: 'username', label: 'Username', placeholder: 'zam', required: true }, { key: 'pp', label: 'URL PP', placeholder: 'https://...', required: true }, { key: 'photo', label: 'URL Foto Utama', placeholder: 'https://...', required: true }, { key: 'caption', label: 'Caption (opsional)', placeholder: '' }, { key: 'timeStr', label: 'Jam', placeholder: '16:34' }] },
  { id: 'mk-ignote', name: 'IG Note Canvas', cat: 'maker', catLabel: 'Maker', icon: 'sticky-note', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Buat canvas Instagram Note kustom.', endpoint: _ZAM_MAKER_BASE + '/api/maker/ignote', params: [{ key: 'text', label: 'Teks Note', placeholder: 'Lagi gabut', required: true }, { key: 'title', label: 'Judul Lagu (opsional)', placeholder: '' }, { key: 'artist', label: 'Artis (opsional)', placeholder: '' }, { key: 'avatar', label: 'URL Avatar (opsional)', placeholder: 'https://...' }] },
  { id: 'mk-igreply', name: 'Fake Reply IG Story', cat: 'maker', catLabel: 'Maker', icon: 'reply', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Buat gambar fake reply Instagram Story.', endpoint: _ZAM_MAKER_BASE + '/api/maker/igreply', params: [{ key: 'photo', label: 'URL Foto Story', placeholder: 'https://...', required: true }, { key: 'caption', label: 'Teks Reply', placeholder: 'Keren banget!', required: true }, { key: 'react', label: 'Reaksi Emoji', placeholder: '❤' }, { key: 'time', label: 'Waktu', placeholder: 'Today 10:44 am' }] },
  { id: 'mk-fakelobbyff', name: 'Fake Lobby FF', cat: 'maker', catLabel: 'Maker', icon: 'crosshair', method: 'GET', needsKey: true, desc: 'Fake Lobby Free Fire (Cowo & Cewe).', endpoint: _ZAM_MAKER_BASE + '/api/maker/fakelobbyff', params: [{ key: 'nama', label: 'Nama Player', placeholder: 'ZAM', required: true }] },
  { id: 'mk-fakeduoff', name: 'Fake Duo FF', cat: 'maker', catLabel: 'Maker', icon: 'users', method: 'POST', needsKey: true, desc: 'Fake Lobby Free Fire versi Duo.', endpoint: _ZAM_MAKER_BASE + '/api/maker/fakeduoff', params: [{ key: 'nama1', label: 'Nama 1 (Kiri)', placeholder: 'ZAM', required: true }, { key: 'nama2', label: 'Nama 2 (Kanan)', placeholder: 'BRO', required: true }, { key: 'lobby', label: 'Lobby (1-15)', placeholder: '1' }] },
  { id: 'mk-fakesquadff', name: 'Fake Squad FF', cat: 'maker', catLabel: 'Maker', icon: 'shield', method: 'POST', needsKey: true, desc: 'Fake Lobby Free Fire Squad 4 orang.', endpoint: _ZAM_MAKER_BASE + '/api/maker/fakesquadff', params: [{ key: 'nama1', label: 'Nama 1', placeholder: 'ZAM', required: true }, { key: 'nama2', label: 'Nama 2', placeholder: 'P2', required: true }, { key: 'nama3', label: 'Nama 3', placeholder: 'P3', required: true }, { key: 'nama4', label: 'Nama 4', placeholder: 'P4', required: true }] },
  { id: 'mk-fakeml', name: 'Fake Lobby ML', cat: 'maker', catLabel: 'Maker', icon: 'swords', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Fake Mobile Legends Lobby Card kustom.', endpoint: _ZAM_MAKER_BASE + '/api/maker/fakeml', params: [{ key: 'username', label: 'Username ML', placeholder: 'Zam', required: true }, { key: 'rank', label: 'Rank', type: 'select', options: [{ value: 'glory', label: 'Mythical Glory' }, { value: 'imo', label: 'Mythical Immortal' }, { value: 'honor', label: 'Mythical Honor' }, { value: 'legend', label: 'Legend' }, { value: 'epic', label: 'Epic' }, { value: 'gm', label: 'Grandmaster' }], default: 'glory' }, { key: 'border', label: 'Border (0-16)', placeholder: '0' }, { key: 'avatar', label: 'URL Avatar (opsional)', placeholder: 'https://...' }] },
  { id: 'mk-fakeafinitasml', name: 'Fake Afinitas ML', cat: 'maker', catLabel: 'Maker', icon: 'heart-handshake', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Buat gambar fake afinitas Mobile Legends.', endpoint: _ZAM_MAKER_BASE + '/api/maker/fakeafinitasml', params: [{ key: 'url', label: 'URL Foto / Link Target', placeholder: 'https://...', required: true }] },
  { id: 'mk-welcome', name: 'Welcome Banner', cat: 'maker', catLabel: 'Maker', icon: 'user-plus', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Banner Welcome kekinian dengan avatar user.', endpoint: _ZAM_MAKER_BASE + '/api/maker/welcome', params: [{ key: 'username', label: 'Username', placeholder: 'Zam', required: true }, { key: 'groupname', label: 'Nama Grup', placeholder: 'Grup Zam', required: true }, { key: 'memberCount', label: 'Jumlah Member', placeholder: '120' }, { key: 'desc', label: 'Deskripsi', placeholder: 'Selamat datang!' }, { key: 'avatar', label: 'URL Avatar (opsional)', placeholder: 'https://...' }] },
  { id: 'mk-welcome-v1', name: 'Welcome Banner V1', cat: 'maker', catLabel: 'Maker', icon: 'sparkles', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Welcome banner V1 procedural Canvas.', endpoint: _ZAM_MAKER_BASE + '/api/maker/welcome-v1', params: [{ key: 'username', label: 'Username', placeholder: 'Zam', required: true }, { key: 'groupname', label: 'Nama Grup', placeholder: 'Grup Zam', required: true }, { key: 'theme', label: 'Tema', type: 'select', options: [{ value: 'cyber', label: 'Cyber' }, { value: 'nature', label: 'Nature' }, { value: 'neobrutal', label: 'Neobrutal' }, { value: 'typo', label: 'Typo' }], default: 'cyber' }, { key: 'avatar', label: 'URL Avatar (opsional)', placeholder: 'https://...' }] },
  { id: 'mk-goodbye', name: 'Goodbye Banner', cat: 'maker', catLabel: 'Maker', icon: 'user-minus', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Banner Goodbye elegan dengan avatar user.', endpoint: _ZAM_MAKER_BASE + '/api/maker/goodbye', params: [{ key: 'username', label: 'Username', placeholder: 'Zam', required: true }, { key: 'groupname', label: 'Nama Grup', placeholder: 'Grup Zam', required: true }, { key: 'desc', label: 'Pesan', placeholder: 'Sampai jumpa!' }, { key: 'avatar', label: 'URL Avatar (opsional)', placeholder: 'https://...' }] },
  { id: 'mk-goodbye-v1', name: 'Goodbye Banner V1', cat: 'maker', catLabel: 'Maker', icon: 'log-out', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Goodbye banner V1 procedural Canvas.', endpoint: _ZAM_MAKER_BASE + '/api/maker/goodbye-v1', params: [{ key: 'username', label: 'Username', placeholder: 'Zam', required: true }, { key: 'groupname', label: 'Nama Grup', placeholder: 'Grup Zam', required: true }, { key: 'theme', label: 'Tema', type: 'select', options: [{ value: 'cyber', label: 'Cyber' }, { value: 'nature', label: 'Nature' }, { value: 'neobrutal', label: 'Neobrutal' }, { value: 'typo', label: 'Typo' }], default: 'cyber' }, { key: 'avatar', label: 'URL Avatar (opsional)', placeholder: 'https://...' }] },
  { id: 'mk-infouser', name: 'Kartu Info User', cat: 'maker', catLabel: 'Maker', icon: 'id-card', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Kartu profil user / info gamer modern.', endpoint: _ZAM_MAKER_BASE + '/api/maker/infouser', params: [{ key: 'username', label: 'Username', placeholder: 'Zam', required: true }, { key: 'role', label: 'Role', placeholder: 'Premium' }, { key: 'balance', label: 'Saldo', placeholder: '50000' }, { key: 'limit', label: 'Limit', placeholder: '1000' }, { key: 'exp', label: 'EXP', placeholder: '8500' }, { key: 'avatar', label: 'URL Avatar (opsional)', placeholder: 'https://...' }] },
  { id: 'mk-kompas', name: 'Berita Kompas Canvas', cat: 'maker', catLabel: 'Maker', icon: 'newspaper', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Buat gambar berita gaya Kompas kustom.', endpoint: _ZAM_MAKER_BASE + '/api/maker/kompascanvas', params: [{ key: 'judul', label: 'Judul Berita', placeholder: 'Viral! Zam Rilis Fitur Baru', required: true }, { key: 'isi', label: 'Isi Berita', placeholder: 'Kabar gembira hari ini...', required: true }, { key: 'photo', label: 'URL Foto Berita (opsional)', placeholder: 'https://...' }] },
  { id: 'mk-music3d', name: 'Music 3D Poster/Video', cat: 'maker', catLabel: 'Maker', icon: 'disc-3', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Poster/video 3D music cards di belakang subjek.', endpoint: _ZAM_MAKER_BASE + '/api/maker/music3d', params: [{ key: 'image', label: 'URL Foto Subjek', placeholder: 'https://...', required: true }, { key: 'q', label: 'Judul Lagu / Artis', placeholder: 'blue yung kai', required: true }, { key: 'theme', label: 'Tema', type: 'select', options: [{ value: 'v1', label: 'V1' }, { value: 'v2', label: 'V2' }], default: 'v1' }, { key: 'format', label: 'Format', type: 'select', options: [{ value: 'image', label: 'Gambar PNG' }, { value: 'video', label: 'Video MP4' }], default: 'image' }, { key: 'ratio', label: 'Rasio', type: 'select', options: [{ value: '9:16', label: '9:16' }, { value: '4:5', label: '4:5' }], default: '9:16' }] },
  { id: 'mk-ytmusic', name: 'YouTube Music Card', cat: 'maker', catLabel: 'Maker', icon: 'music', method: 'GET', needsKey: true, desc: 'Kartu YouTube Music Player realistis otomatis.', endpoint: _ZAM_MAKER_BASE + '/api/maker/ytmusic', params: [{ key: 'query', label: 'Judul Lagu', placeholder: 'Hindia Secukupnya' }, { key: 'url', label: 'Atau URL YouTube', placeholder: 'https://youtu.be/...' }, { key: 'title', label: 'Judul Custom (opsional)', placeholder: '' }, { key: 'artist', label: 'Artis Custom (opsional)', placeholder: '' }, { key: 'mode', label: 'Mode', type: 'select', options: [{ value: 'image', label: 'Gambar' }, { value: 'json', label: 'JSON' }], default: 'image' }] },
  { id: 'mk-nasaname', name: 'NASA Name Tiles', cat: 'maker', catLabel: 'Maker', icon: 'globe', method: 'GET', needsKey: true, desc: 'Ubah nama menjadi ubin surat Landsat NASA.', endpoint: _ZAM_MAKER_BASE + '/api/maker/nasa-name', params: [{ key: 'name', label: 'Nama (A-Z, maks 18)', placeholder: 'ZAM', required: true }, { key: 'mode', label: 'Mode', type: 'select', options: [{ value: 'image', label: 'Gambar' }, { value: 'url', label: 'URL' }], default: 'image' }] },
  { id: 'mk-sysinfo', name: 'System Info Image', cat: 'maker', catLabel: 'Maker', icon: 'server', method: 'GET', needsKey: true, desc: 'Tampilkan info sistem server dalam bentuk gambar.', endpoint: _ZAM_MAKER_BASE + '/api/maker/systeminfo', params: [] },


  // PDF Tools (19 tools)
  { id: 'jt-compress-pdf', name: 'Compress PDF', cat: 'pdf', catLabel: 'PDF', icon: 'minimize-2', method: 'POST', needsKey: true, mediaType: 'file', desc: 'Kompres & perkecil ukuran file PDF.', endpoint: _ZAM_MAKER_BASE + '/api/tools/compress-pdf', params: [{ key: 'url', label: 'URL File PDF', placeholder: 'https://.../file.pdf', required: true }, { key: 'level', label: 'Level', type: 'select', options: [{ value: 'recommended', label: 'Recommended' }, { value: 'extreme', label: 'Extreme' }, { value: 'low', label: 'Low' }], default: 'recommended' }] },
  { id: 'jt-merge-pdf', name: 'Merge PDF', cat: 'pdf', catLabel: 'PDF', icon: 'layers', method: 'POST', needsKey: true, desc: 'Gabungkan beberapa file PDF jadi satu.', endpoint: _ZAM_MAKER_BASE + '/api/tools/merge-pdf', params: [{ key: 'urls', label: 'Daftar URL PDF (pisah koma)', placeholder: 'https://.../a.pdf,https://.../b.pdf', required: true }] },
  { id: 'jt-split-pdf', name: 'Split PDF', cat: 'pdf', catLabel: 'PDF', icon: 'scissors', method: 'POST', needsKey: true, mediaType: 'file', desc: 'Pisahkan halaman tertentu pada PDF.', endpoint: _ZAM_MAKER_BASE + '/api/tools/split-pdf', params: [{ key: 'url', label: 'URL File PDF', placeholder: 'https://.../file.pdf', required: true }, { key: 'ranges', label: 'Rentang Halaman', placeholder: '1-3 atau 1,3,5', required: true }] },
  { id: 'jt-crop-pdf', name: 'Crop PDF', cat: 'pdf', catLabel: 'PDF', icon: 'crop', method: 'POST', needsKey: true, mediaType: 'file', desc: 'Potong margin/area tertentu pada PDF.', endpoint: _ZAM_MAKER_BASE + '/api/tools/crop-pdf', params: [{ key: 'url', label: 'URL File PDF', placeholder: 'https://.../file.pdf', required: true }, { key: 'x', label: 'X (opsional)', placeholder: '0' }, { key: 'y', label: 'Y (opsional)', placeholder: '0' }, { key: 'width', label: 'Lebar px', placeholder: '' }, { key: 'height', label: 'Tinggi px', placeholder: '' }] },
  { id: 'jt-rotate-pdf', name: 'Rotate PDF', cat: 'pdf', catLabel: 'PDF', icon: 'rotate-cw', method: 'POST', needsKey: true, mediaType: 'file', desc: 'Putar orientasi halaman PDF.', endpoint: _ZAM_MAKER_BASE + '/api/tools/rotate-pdf', params: [{ key: 'url', label: 'URL File PDF', placeholder: 'https://.../file.pdf', required: true }, { key: 'rotation', label: 'Rotasi', type: 'select', options: [{ value: '90', label: '90°' }, { value: '180', label: '180°' }, { value: '270', label: '270°' }], default: '90' }] },
  { id: 'jt-pagenum-pdf', name: 'Page Numbers PDF', cat: 'pdf', catLabel: 'PDF', icon: 'hash', method: 'POST', needsKey: true, mediaType: 'file', desc: 'Tambah nomor halaman otomatis di PDF.', endpoint: _ZAM_MAKER_BASE + '/api/tools/page-numbers-pdf', params: [{ key: 'url', label: 'URL File PDF', placeholder: 'https://.../file.pdf', required: true }, { key: 'starting_number', label: 'Mulai Nomor', placeholder: '1' }, { key: 'vertical_position', label: 'Posisi Vertikal', type: 'select', options: [{ value: 'bottom', label: 'Bawah' }, { value: 'top', label: 'Atas' }], default: 'bottom' }, { key: 'horizontal_position', label: 'Posisi Horizontal', type: 'select', options: [{ value: 'center', label: 'Tengah' }, { value: 'left', label: 'Kiri' }, { value: 'right', label: 'Kanan' }], default: 'center' }] },
  { id: 'jt-watermark-pdf', name: 'Watermark PDF', cat: 'pdf', catLabel: 'PDF', icon: 'stamp', method: 'POST', needsKey: true, mediaType: 'file', desc: 'Tambah stempel watermark teks di PDF.', endpoint: _ZAM_MAKER_BASE + '/api/tools/watermark-pdf', params: [{ key: 'url', label: 'URL File PDF', placeholder: 'https://.../file.pdf', required: true }, { key: 'text', label: 'Teks Watermark', placeholder: 'ZAM', required: true }] },
  { id: 'jt-protect-pdf', name: 'Protect PDF', cat: 'pdf', catLabel: 'PDF', icon: 'lock', method: 'POST', needsKey: true, mediaType: 'file', desc: 'Kunci dokumen PDF dengan password.', endpoint: _ZAM_MAKER_BASE + '/api/tools/protect-pdf', params: [{ key: 'url', label: 'URL File PDF', placeholder: 'https://.../file.pdf', required: true }, { key: 'password', label: 'Password PDF', placeholder: 'rahasia123', required: true }] },
  { id: 'jt-unlock-pdf', name: 'Unlock PDF', cat: 'pdf', catLabel: 'PDF', icon: 'unlock', method: 'POST', needsKey: true, mediaType: 'file', desc: 'Buka proteksi password dari dokumen PDF.', endpoint: _ZAM_MAKER_BASE + '/api/tools/unlock-pdf', params: [{ key: 'url', label: 'URL File PDF', placeholder: 'https://.../file.pdf', required: true }, { key: 'password', label: 'Password PDF', placeholder: 'password', required: true }] },
  { id: 'jt-repair-pdf', name: 'Repair PDF', cat: 'pdf', catLabel: 'PDF', icon: 'wrench', method: 'POST', needsKey: true, mediaType: 'file', desc: 'Pulihkan & perbaiki file PDF yang rusak.', endpoint: _ZAM_MAKER_BASE + '/api/tools/repair-pdf', params: [{ key: 'url', label: 'URL File PDF', placeholder: 'https://.../file.pdf', required: true }] },
  { id: 'jt-pdf-word', name: 'PDF to Word', cat: 'pdf', catLabel: 'PDF', icon: 'file-text', method: 'POST', needsKey: true, mediaType: 'file', desc: 'Konversi PDF menjadi Word (.docx).', endpoint: _ZAM_MAKER_BASE + '/api/tools/pdf-to-word', params: [{ key: 'url', label: 'URL File PDF', placeholder: 'https://.../file.pdf', required: true }] },
  { id: 'jt-word-pdf', name: 'Word to PDF', cat: 'pdf', catLabel: 'PDF', icon: 'file-output', method: 'POST', needsKey: true, mediaType: 'file', desc: 'Konversi Word (.doc/.docx) menjadi PDF.', endpoint: _ZAM_MAKER_BASE + '/api/tools/word-to-pdf', params: [{ key: 'url', label: 'URL File Word', placeholder: 'https://.../file.docx', required: true }] },
  { id: 'jt-pdf-excel', name: 'PDF to Excel', cat: 'pdf', catLabel: 'PDF', icon: 'table', method: 'POST', needsKey: true, mediaType: 'file', desc: 'Konversi tabel PDF menjadi Excel (.xlsx).', endpoint: _ZAM_MAKER_BASE + '/api/tools/pdf-to-excel', params: [{ key: 'url', label: 'URL File PDF', placeholder: 'https://.../file.pdf', required: true }] },
  { id: 'jt-excel-pdf', name: 'Excel to PDF', cat: 'pdf', catLabel: 'PDF', icon: 'sheet', method: 'POST', needsKey: true, mediaType: 'file', desc: 'Konversi Excel (.xls/.xlsx) menjadi PDF.', endpoint: _ZAM_MAKER_BASE + '/api/tools/excel-to-pdf', params: [{ key: 'url', label: 'URL File Excel', placeholder: 'https://.../file.xlsx', required: true }] },
  { id: 'jt-pdf-ppt', name: 'PDF to PowerPoint', cat: 'pdf', catLabel: 'PDF', icon: 'presentation', method: 'POST', needsKey: true, mediaType: 'file', desc: 'Konversi PDF menjadi PowerPoint (.pptx).', endpoint: _ZAM_MAKER_BASE + '/api/tools/pdf-to-powerpoint', params: [{ key: 'url', label: 'URL File PDF', placeholder: 'https://.../file.pdf', required: true }] },
  { id: 'jt-ppt-pdf', name: 'PowerPoint to PDF', cat: 'pdf', catLabel: 'PDF', icon: 'file-up', method: 'POST', needsKey: true, mediaType: 'file', desc: 'Konversi PowerPoint (.ppt/.pptx) ke PDF.', endpoint: _ZAM_MAKER_BASE + '/api/tools/powerpoint-to-pdf', params: [{ key: 'url', label: 'URL File PPT', placeholder: 'https://.../file.pptx', required: true }] },
  { id: 'jt-pdf-jpg', name: 'PDF to JPG', cat: 'pdf', catLabel: 'PDF', icon: 'images', method: 'POST', needsKey: true, mediaType: 'file', desc: 'Konversi halaman PDF menjadi gambar JPG.', endpoint: _ZAM_MAKER_BASE + '/api/tools/pdf2jpg', params: [{ key: 'url', label: 'URL File PDF', placeholder: 'https://.../file.pdf', required: true }, { key: 'dpi', label: 'DPI', type: 'select', options: [{ value: '150', label: '150 DPI' }, { value: '300', label: '300 DPI' }], default: '150' }] },
  { id: 'jt-jpg-pdf', name: 'JPG to PDF', cat: 'pdf', catLabel: 'PDF', icon: 'file-plus', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Ubah gambar JPG/PNG/WEBP menjadi PDF.', endpoint: _ZAM_MAKER_BASE + '/api/tools/jpg-to-pdf', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }, { key: 'orientation', label: 'Orientasi', type: 'select', options: [{ value: 'portrait', label: 'Portrait' }, { value: 'landscape', label: 'Landscape' }], default: 'portrait' }, { key: 'pagesize', label: 'Ukuran', type: 'select', options: [{ value: 'A4', label: 'A4' }, { value: 'fit', label: 'Fit' }, { value: 'letter', label: 'Letter' }], default: 'A4' }] },
  { id: 'jt-pdf-pdfa', name: 'PDF to PDF/A', cat: 'pdf', catLabel: 'PDF', icon: 'archive', method: 'POST', needsKey: true, mediaType: 'file', desc: 'Konversi PDF ke format arsip ISO PDF/A.', endpoint: _ZAM_MAKER_BASE + '/api/tools/pdf-to-pdfa', params: [{ key: 'url', label: 'URL File PDF', placeholder: 'https://.../file.pdf', required: true }] },

  // Audio & AI (13 unique tools)
  { id: 'jt-audioedit', name: 'Edit Audio (FFmpeg)', cat: 'audio', catLabel: 'Audio & AI', icon: 'sliders', method: 'POST', needsKey: true, mediaType: 'file', desc: 'Convert, trim, speed, pitch, bass, denoise, reverse audio.', endpoint: _ZAM_MAKER_BASE + '/api/tools/audioedit', params: [{ key: 'url', label: 'URL Audio', placeholder: 'https://.../suara.mp3', required: true }, { key: 'mode', label: 'Mode', type: 'select', options: [{ value: 'convert', label: 'Convert' }, { value: 'trim', label: 'Trim' }, { value: 'speed', label: 'Speed' }, { value: 'pitch', label: 'Pitch' }, { value: 'volume', label: 'Volume' }, { value: 'denoise', label: 'Denoise' }, { value: 'reverse', label: 'Reverse' }, { value: 'bass', label: 'Bass Boost' }, { value: 'treble', label: 'Treble Boost' }, { value: 'removesilence', label: 'Hapus Silence' }], default: 'convert' }, { key: 'format', label: 'Format', type: 'select', options: [{ value: 'mp3', label: 'MP3' }, { value: 'wav', label: 'WAV' }, { value: 'm4a', label: 'M4A' }, { value: 'ogg', label: 'OGG' }, { value: 'flac', label: 'FLAC' }], default: 'mp3' }] },
  { id: 'jt-tts', name: 'Text to Speech', cat: 'audio', catLabel: 'Audio & AI', icon: 'volume-2', method: 'POST', needsKey: true, desc: 'Ubah teks menjadi suara otomatis.', endpoint: _ZAM_MAKER_BASE + '/api/tools/text-to-speech', params: [{ key: 'text', label: 'Teks', placeholder: 'Halo selamat datang di Zam', required: true }, { key: 'lang', label: 'Bahasa', placeholder: 'id' }] },
  { id: 'jt-transcribe', name: 'Audio Transcribe (STT)', cat: 'audio', catLabel: 'Audio & AI', icon: 'mic', method: 'GET', needsKey: true, mediaType: 'file', desc: 'Ubah rekaman MP3/WAV menjadi teks otomatis.', endpoint: _ZAM_MAKER_BASE + '/api/tools/transcribe', params: [{ key: 'audio_url', label: 'URL Audio MP3/WAV', placeholder: 'https://.../suara.mp3', required: true }] },
  { id: 'jt-whatmusic', name: 'WhatMusic (Cari Lagu)', cat: 'audio', catLabel: 'Audio & AI', icon: 'disc-3', method: 'POST', needsKey: true, mediaType: 'file', desc: 'Kenali judul lagu & lirik dari potongan audio.', endpoint: _ZAM_MAKER_BASE + '/api/tools/whatmusic', params: [{ key: 'url', label: 'URL Audio', placeholder: 'https://.../klip.mp3', required: true }] },
  { id: 'jt-ytsummary', name: 'YouTube Summary AI', cat: 'audio', catLabel: 'Audio & AI', icon: 'youtube', method: 'GET', needsKey: true, desc: 'Ringkasan AI atau transkrip video YouTube.', endpoint: _ZAM_MAKER_BASE + '/api/tools/ytsummary', params: [{ key: 'url', label: 'URL YouTube', placeholder: 'https://youtu.be/...', required: true }, { key: 'mode', label: 'Mode', type: 'select', options: [{ value: 'summary', label: 'Ringkasan' }, { value: 'transcript', label: 'Transkrip' }], default: 'summary' }] },
  { id: 'jt-ocr', name: 'OCR (Gambar ke Teks)', cat: 'audio', catLabel: 'Audio & AI', icon: 'scan-text', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Ekstrak teks dari foto/gambar otomatis.', endpoint: _ZAM_MAKER_BASE + '/api/tools/ocr', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../teks.jpg', required: true }, { key: 'language', label: 'Bahasa', placeholder: 'eng' }] },
  { id: 'jt-facedetect', name: 'Deteksi Umur & Gender', cat: 'audio', catLabel: 'Audio & AI', icon: 'scan-face', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Deteksi perkiraan umur dan gender dari foto wajah.', endpoint: _ZAM_MAKER_BASE + '/api/tools/facedetect', params: [{ key: 'url', label: 'URL Foto Wajah', placeholder: 'https://.../wajah.jpg', required: true }] },
  { id: 'jt-exif', name: 'EXIF Metadata Reader', cat: 'audio', catLabel: 'Audio & AI', icon: 'info', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Baca metadata kamera, GPS & info file gambar.', endpoint: _ZAM_MAKER_BASE + '/api/tools/exif', params: [{ key: 'image', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }] },
  { id: 'jt-hd2', name: 'HD PicsArt V2', cat: 'gambar', catLabel: 'Gambar & AI', icon: 'sparkles', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Perjernih foto menjadi ultra HD (AI PicsArt).', endpoint: _ZAM_MAKER_BASE + '/api/tools/hd2', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }, { key: 'scale', label: 'Scale', type: 'select', options: [{ value: '2', label: '2x' }, { value: '4', label: '4x' }], default: '2' }] },
  { id: 'jt-hd3', name: 'HD Multi Engine V3', cat: 'gambar', catLabel: 'Gambar & AI', icon: 'zap', method: 'POST', needsKey: true, mediaType: 'image', desc: 'AI Super HD Upscaler v3 multi engine.', endpoint: _ZAM_MAKER_BASE + '/api/tools/hd3', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }, { key: 'scale', label: 'Scale', type: 'select', options: [{ value: '2', label: '2x' }, { value: '4', label: '4x' }], default: '4' }] },
  { id: 'jt-qrread', name: 'Baca / Scan QR Code', cat: 'utilitas', catLabel: 'Utilitas', icon: 'scan', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Pindai isi teks/link dari gambar QR Code.', endpoint: _ZAM_MAKER_BASE + '/api/tools/qrcode', fixedParams: { action: 'read' }, params: [{ key: 'image_url', label: 'URL Gambar QR', placeholder: 'https://.../qr.png', required: true }] },

  // Cek & Info (9 unique tools)
  { id: 'jt-cekresi', name: 'Cek Resi Paket', cat: 'cek', catLabel: 'Cek & Info', icon: 'package', method: 'POST', needsKey: true, desc: 'Lacak resi J&T, JNE, SPX, SiCepat, AnterAja, POS, TIKI, dll.', endpoint: _ZAM_MAKER_BASE + '/api/tools/cekresi', params: [{ key: 'resi', label: 'Nomor Resi', placeholder: 'SPXID0123456789', required: true }, { key: 'kurir', label: 'Kurir (opsional, auto-detect)', placeholder: 'spx / jnt / jne / sicepat' }] },
  { id: 'jt-cekaxis', name: 'Cek Nomor Axis / XL', cat: 'cek', catLabel: 'Cek & Info', icon: 'smartphone', method: 'GET', needsKey: true, desc: 'Cek status paket & masa aktif nomor Axis/XL.', endpoint: _ZAM_MAKER_BASE + '/api/tools/cekaxis', params: [{ key: 'nomor', label: 'Nomor (awalan 62)', placeholder: '62838xxxxxxx', required: true }] },
  { id: 'jt-cektri', name: 'Cek Nomor Kartu Tri', cat: 'cek', catLabel: 'Cek & Info', icon: 'signal', method: 'GET', needsKey: true, desc: 'Cek status nomor kartu SIM 3 (Tri).', endpoint: _ZAM_MAKER_BASE + '/api/tools/cekkartutri', params: [{ key: 'nomor', label: 'Nomor Tri', placeholder: '0895xxxxxxx', required: true }] },
  { id: 'jt-urlscan', name: 'URL Security Scan', cat: 'cek', catLabel: 'Cek & Info', icon: 'shield-check', method: 'POST', needsKey: true, desc: 'Pindai keamanan & info analitik sebuah URL.', endpoint: _ZAM_MAKER_BASE + '/api/tools/urlscan', params: [{ key: 'url', label: 'URL Website', placeholder: 'https://contoh.com', required: true }] },
  { id: 'jt-cekaislop', name: 'Cek AI Slop Website', cat: 'cek', catLabel: 'Cek & Info', icon: 'bot', method: 'GET', needsKey: true, desc: 'Deteksi indikasi konten AI & skor keaslian website.', endpoint: _ZAM_MAKER_BASE + '/api/tools/cekaislop', params: [{ key: 'url', label: 'URL Website', placeholder: 'https://contoh.com', required: true }] },
  { id: 'jt-google', name: 'Google Search + AI', cat: 'cek', catLabel: 'Cek & Info', icon: 'globe', method: 'GET', needsKey: true, desc: 'Cari web, gambar & AI Overview.', endpoint: _ZAM_MAKER_BASE + '/api/tools/google', params: [{ key: 'query', label: 'Kata Kunci', placeholder: 'berita hari ini', required: true }, { key: 'type', label: 'Tipe', type: 'select', options: [{ value: 'web', label: 'Web' }, { value: 'image', label: 'Gambar' }, { value: 'all', label: 'Semua' }], default: 'web' }] },
  { id: 'jt-genius', name: 'Cari Lirik (Genius)', cat: 'cek', catLabel: 'Cek & Info', icon: 'music', method: 'GET', needsKey: true, desc: 'Cari lirik lagu lengkap via Genius.', endpoint: _ZAM_MAKER_BASE + '/api/tools/genius', params: [{ key: 'query', label: 'Judul Lagu / Artis', placeholder: 'Hindia Evaluasi', required: true }] },
  { id: 'jt-tempmail', name: 'Temp Mail', cat: 'cek', catLabel: 'Cek & Info', icon: 'mail', method: 'GET', needsKey: true, desc: 'Buat email sementara & cek inbox.', endpoint: _ZAM_MAKER_BASE + '/api/tools/tempmail', params: [{ key: 'action', label: 'Aksi', type: 'select', options: [{ value: 'create', label: 'Buat Email Baru' }, { value: 'inbox', label: 'Cek Inbox' }], default: 'create' }, { key: 'email', label: 'Email (khusus cek inbox)', placeholder: '' }] },
  { id: 'jt-receivesms', name: 'Receive SMS (OTP)', cat: 'cek', catLabel: 'Cek & Info', icon: 'message-circle', method: 'POST', needsKey: true, desc: 'Nomor virtual sementara untuk terima SMS OTP.', endpoint: _ZAM_MAKER_BASE + '/api/tools/receivesms', params: [{ key: 'action', label: 'Aksi', type: 'select', options: [{ value: 'list', label: 'Daftar Nomor' }, { value: 'messages', label: 'Baca Pesan' }], default: 'list' }, { key: 'number', label: 'Nomor (khusus baca pesan)', placeholder: '+13026187675' }, { key: 'country', label: 'Filter Negara (opsional)', placeholder: '' }] },

  // Dev & APK (4 unique tools)
  { id: 'jt-web2apk', name: 'Web to APK', cat: 'utilitas', catLabel: 'Utilitas', icon: 'smartphone', method: 'POST', needsKey: true, desc: 'Ubah link website menjadi APK Android.', endpoint: _ZAM_MAKER_BASE + '/api/tools/web2apk', params: [{ key: 'url', label: 'URL Website', placeholder: 'https://bypasszam.web.id', required: true }, { key: 'name', label: 'Nama Aplikasi', placeholder: 'BypassZam', required: true }] },
  { id: 'jt-web2apk-v2', name: 'Web to APK V2', cat: 'utilitas', catLabel: 'Utilitas', icon: 'cpu', method: 'POST', needsKey: true, desc: 'Pembuat APK Android versi cepat.', endpoint: _ZAM_MAKER_BASE + '/api/tools/web2apk_v2', params: [{ key: 'url', label: 'URL Website', placeholder: 'https://bypasszam.web.id', required: true }, { key: 'name', label: 'Nama Aplikasi', placeholder: 'BypassZam', required: true }] },
  { id: 'jt-web2apk-dl', name: 'Cek / Download Build APK', cat: 'utilitas', catLabel: 'Utilitas', icon: 'download', method: 'GET', needsKey: true, desc: 'Cek status & download APK dari Build ID.', endpoint: _ZAM_MAKER_BASE + '/api/tools/web2apk_download', params: [{ key: 'build_id', label: 'Build ID', placeholder: 'id build', required: true }] },
  { id: 'jt-luac', name: 'Lua Compiler / Decompile', cat: 'utilitas', catLabel: 'Utilitas', icon: 'code', method: 'POST', needsKey: true, desc: 'Compile atau decompile source code Lua.', endpoint: _ZAM_MAKER_BASE + '/api/tools/luac', params: [{ key: 'script', label: 'Source Code Lua', placeholder: 'print("hello")', required: true }, { key: 'mode', label: 'Mode', type: 'select', options: [{ value: 'c64', label: 'Compile 64-bit' }, { value: 'c32', label: 'Compile 32-bit' }, { value: 'c51', label: 'Lua 5.1' }, { value: 'decompile', label: 'Decompile' }], default: 'c64' }] },


  // Premium Tools (10 safe endpoints, non-Enterprise)
  { id: 'prem-cf-session', name: 'CF Session Bypass', cat: 'premium', catLabel: 'Premium', icon: 'cookie', method: 'GET', needsKey: true, desc: 'Bypass Cloudflare WAF IUAM untuk dapat cookies & headers valid.', endpoint: _ZAM_MAKER_BASE + '/api/tools/cf-session', params: [{ key: 'url', label: 'URL Website', placeholder: 'https://contoh.com', required: true }] },
  { id: 'prem-cf-source', name: 'CF Source HTML', cat: 'premium', catLabel: 'Premium', icon: 'code-2', method: 'GET', needsKey: true, desc: 'Bypass Cloudflare dan ambil source code HTML utuh.', endpoint: _ZAM_MAKER_BASE + '/api/tools/cf-source', params: [{ key: 'url', label: 'URL Website', placeholder: 'https://contoh.com', required: true }] },
  { id: 'prem-cf-stats', name: 'CF Engine Stats', cat: 'premium', catLabel: 'Premium', icon: 'activity', method: 'GET', needsKey: true, desc: 'Cek kondisi real-time engine Cloudflare Bypass.', endpoint: _ZAM_MAKER_BASE + '/api/tools/cf-stats', params: [] },
  { id: 'prem-cf-ts-fast', name: 'CF Turnstile Fast', cat: 'premium', catLabel: 'Premium', icon: 'zap', method: 'GET', needsKey: true, desc: 'Bypass Cloudflare Turnstile mode cepat.', endpoint: _ZAM_MAKER_BASE + '/api/tools/cf-turnstile-fast', params: [{ key: 'url', label: 'URL Website', placeholder: 'https://contoh.com', required: true }, { key: 'sitekey', label: 'Sitekey', placeholder: '0x4AAA...', required: true }] },
  { id: 'prem-cf-ts-full', name: 'CF Turnstile Full', cat: 'premium', catLabel: 'Premium', icon: 'shield', method: 'GET', needsKey: true, desc: 'Bypass Cloudflare Turnstile (Full Browser Render).', endpoint: _ZAM_MAKER_BASE + '/api/tools/cf-turnstile-full', params: [{ key: 'url', label: 'URL Website', placeholder: 'https://contoh.com', required: true }] },
  { id: 'prem-cfturnstile', name: 'Turnstile Solver', cat: 'premium', catLabel: 'Premium', icon: 'key-round', method: 'POST', needsKey: true, desc: 'Solve Cloudflare Turnstile mode min / max.', endpoint: _ZAM_MAKER_BASE + '/api/tools/cfturnstile', params: [{ key: 'url', label: 'URL Website', placeholder: 'https://contoh.com', required: true }, { key: 'sitekey', label: 'Sitekey (opsional)', placeholder: '' }, { key: 'mode', label: 'Mode', type: 'select', options: [{ value: 'min', label: 'Min' }, { value: 'max', label: 'Max' }], default: 'min' }] },
  { id: 'prem-cfwaf', name: 'CF WAF Challenge', cat: 'premium', catLabel: 'Premium', icon: 'shield-alert', method: 'POST', needsKey: true, desc: 'Bypass tantangan Cloudflare WAF / Captcha.', endpoint: _ZAM_MAKER_BASE + '/api/tools/cfwaf', params: [{ key: 'url', label: 'URL Website', placeholder: 'https://contoh.com', required: true }, { key: 'mode', label: 'Mode', placeholder: 'waf' }] },
  { id: 'prem-sitekey', name: 'Extract Sitekey', cat: 'premium', catLabel: 'Premium', icon: 'search-code', method: 'GET', needsKey: true, desc: 'Ambil Sitekey Cloudflare / Turnstile / reCaptcha dari URL.', endpoint: _ZAM_MAKER_BASE + '/api/tools/sitekey', params: [{ key: 'url', label: 'URL Website', placeholder: 'https://contoh.com', required: true }] },
  { id: 'prem-swhd', name: 'Status WA HD (SWHD)', cat: 'premium', catLabel: 'Premium', icon: 'film', method: 'POST', needsKey: true, mediaType: 'video', desc: 'Tingkatkan video jadi kualitas HD Status WhatsApp.', endpoint: _ZAM_MAKER_BASE + '/api/tools/swhd', params: [{ key: 'url', label: 'URL Video', placeholder: 'https://.../video.mp4', required: true }] },
  { id: 'prem-webbuilder', name: 'Web Builder Source', cat: 'premium', catLabel: 'Premium', icon: 'layout', method: 'GET', needsKey: true, desc: 'Generate source code website (Portfolio / Downloader) 5 tema.', endpoint: _ZAM_MAKER_BASE + '/api/tools/webbuilder', params: [{ key: 'type', label: 'Tipe Website', type: 'select', options: [{ value: 'portfolio', label: 'Portfolio' }, { value: 'downloader', label: 'Downloader' }], default: 'portfolio' }, { key: 'theme', label: 'Tema (1-5)', type: 'select', options: [{ value: '1', label: 'Tema 1' }, { value: '2', label: 'Tema 2' }, { value: '3', label: 'Tema 3' }, { value: '4', label: 'Tema 4' }, { value: '5', label: 'Tema 5' }], default: '1' }] },

  // AI Tools (63 safe endpoints; 47 regular + 16 Premium non-Enterprise)
  { id: 'ai-aichat', name: 'AI Chat', cat: 'ai', catLabel: 'AI', icon: 'message-square', method: 'POST', needsKey: true, desc: 'Obrolan AI serbaguna dengan pilihan model & sesi.', endpoint: _ZAM_MAKER_BASE + '/api/ai/aichat', params: [{ key: 'prompt', label: 'Prompt / Pesan', placeholder: 'Jelaskan cara kerja DNS secara singkat', required: true }, { key: 'model', label: 'Model (opsional)', placeholder: 'gpt-4o-mini' }, { key: 'session_id', label: 'Session ID (opsional)', placeholder: '' }, { key: 'reset', label: 'Reset Sesi', type: 'select', options: [{ value: 'false', label: 'Tidak' }, { value: 'true', label: 'Ya' }], default: 'false' }] },
  { id: 'ai-aiw3', name: 'AI W3', cat: 'ai', catLabel: 'AI', icon: 'bot', method: 'POST', needsKey: true, desc: 'Asisten AI W3 cepat untuk tanya jawab.', endpoint: _ZAM_MAKER_BASE + '/api/ai/aiw3', params: [{ key: 'prompt', label: 'Prompt', placeholder: 'Halo, bantu aku buat ide konten', required: true }] },
  { id: 'ai-artikel', name: 'Generator Artikel AI', cat: 'ai', catLabel: 'AI', icon: 'file-text', method: 'GET', needsKey: true, desc: 'Buat artikel otomatis berdasarkan topik & bahasa.', endpoint: _ZAM_MAKER_BASE + '/api/ai/artikel', params: [{ key: 'query', label: 'Topik Artikel', placeholder: 'Tips produktivitas kerja', required: true }, { key: 'lang', label: 'Bahasa', type: 'select', options: [{ value: 'id', label: 'Indonesia' }, { value: 'en', label: 'English' }], default: 'id' }] },
  { id: 'ai-beautyplus', name: 'BeautyPlus AI Foto', cat: 'ai', catLabel: 'AI', icon: 'sparkles', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Percantik & edit gaya foto otomatis dengan AI.', endpoint: _ZAM_MAKER_BASE + '/api/ai/beautyplus', params: [{ key: 'url', label: 'URL Foto', placeholder: 'https://.../foto.jpg', required: true }, { key: 'action', label: 'Aksi (opsional)', placeholder: 'enhance' }, { key: 'style', label: 'Gaya (opsional)', placeholder: '' }, { key: 'plus', label: 'Plus (opsional)', placeholder: '' }] },
  { id: 'ai-beautyplus-vid', name: 'BeautyPlus AI Video', cat: 'ai', catLabel: 'AI', icon: 'video', method: 'POST', needsKey: true, mediaType: 'video', desc: 'Tingkatkan & percantik kualitas video dengan AI.', endpoint: _ZAM_MAKER_BASE + '/api/ai/beautyplus-video', params: [{ key: 'url', label: 'URL Video', placeholder: 'https://.../video.mp4', required: true }, { key: 'quality', label: 'Kualitas (opsional)', placeholder: 'hd' }, { key: 'scene', label: 'Scene (opsional)', placeholder: '' }] },
  { id: 'ai-chatai', name: 'Chat AI Simple', cat: 'ai', catLabel: 'AI', icon: 'message-circle', method: 'POST', needsKey: true, desc: 'Chat AI ringan & cepat tanpa ribet.', endpoint: _ZAM_MAKER_BASE + '/api/ai/chatai', params: [{ key: 'prompt', label: 'Pertanyaan / Prompt', placeholder: 'Apa itu Cloudflare Worker?', required: true }] },
  { id: 'ai-chatcompletion', name: 'Chat Completion', cat: 'ai', catLabel: 'AI', icon: 'cpu', method: 'POST', needsKey: true, desc: 'Completion AI dengan role sistem & pilihan model.', endpoint: _ZAM_MAKER_BASE + '/api/ai/chatcompletion', params: [{ key: 'query', label: 'Pertanyaan / Query', placeholder: 'Buat ringkasan tentang AI', required: true }, { key: 'role', label: 'Role Sistem (opsional)', placeholder: 'Kamu adalah asisten ramah' }, { key: 'model', label: 'Model (opsional)', placeholder: '' }] },
  { id: 'ai-chatvision', name: 'Chat Vision AI', cat: 'ai', catLabel: 'AI', icon: 'eye', method: 'POST', needsKey: true, desc: 'Tanya jawab AI berbasis prompt & model vision.', endpoint: _ZAM_MAKER_BASE + '/api/ai/chatvision', params: [{ key: 'prompt', label: 'Prompt', placeholder: 'Jelaskan isi gambar ini', required: true }, { key: 'model', label: 'Model (opsional)', placeholder: '' }] },
  { id: 'ai-chatvision-v2', name: 'Chat Vision V2', cat: 'ai', catLabel: 'AI', icon: 'scan-eye', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Analisis gambar dengan AI Vision V2.', endpoint: _ZAM_MAKER_BASE + '/api/ai/chatvision-v2', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }, { key: 'prompt', label: 'Pertanyaan', placeholder: 'Apa yang ada di foto ini?', required: true }] },
  { id: 'ai-chatx', name: 'ChatX AI', cat: 'ai', catLabel: 'AI', icon: 'zap', method: 'POST', needsKey: true, desc: 'Model chat AI alternatif ChatX.', endpoint: _ZAM_MAKER_BASE + '/api/ai/chatx', params: [{ key: 'prompt', label: 'Prompt', placeholder: 'Tulis puisi singkat', required: true }, { key: 'model', label: 'Model (opsional)', placeholder: '' }] },
  { id: 'ai-colorize', name: 'Colorize Foto B&W', cat: 'ai', catLabel: 'AI', icon: 'palette', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Warnai foto hitam-putih jadi berwarna otomatis.', endpoint: _ZAM_MAKER_BASE + '/api/ai/colorize', params: [{ key: 'url', label: 'URL Foto', placeholder: 'https://.../foto.jpg', required: true }] },
  { id: 'ai-contentdetect', name: 'Deteksi Konten AI', cat: 'ai', catLabel: 'AI', icon: 'shield-check', method: 'POST', needsKey: true, desc: 'Cek apakah teks/konten dibuat oleh AI.', endpoint: _ZAM_MAKER_BASE + '/api/ai/contentdetect', params: [{ key: 'input', label: 'Teks / URL Input', placeholder: 'Tempel teks di sini...', required: true }, { key: 'type', label: 'Tipe', type: 'select', options: [{ value: 'text', label: 'Teks' }, { value: 'url', label: 'URL' }], default: 'text' }] },
  { id: 'ai-copilot', name: 'Copilot AI', cat: 'ai', catLabel: 'AI', icon: 'compass', method: 'POST', needsKey: true, desc: 'Tanya jawab cepat dengan AI Copilot.', endpoint: _ZAM_MAKER_BASE + '/api/ai/copilot', params: [{ key: 'query', label: 'Pertanyaan', placeholder: 'Tips belajar coding', required: true }] },
  { id: 'ai-deepseek', name: 'DeepSeek AI', cat: 'ai', catLabel: 'AI', icon: 'brain', method: 'POST', needsKey: true, desc: 'Obrolan DeepSeek AI dengan mode thinking & search.', endpoint: _ZAM_MAKER_BASE + '/api/ai/deepseek', params: [{ key: 'prompt', label: 'Prompt', placeholder: 'Jelaskan konsep rekursi', required: true }, { key: 'thinking', label: 'Thinking Mode', type: 'select', options: [{ value: 'false', label: 'Mati' }, { value: 'true', label: 'Aktif' }], default: 'false' }, { key: 'search', label: 'Web Search', type: 'select', options: [{ value: 'false', label: 'Mati' }, { value: 'true', label: 'Aktif' }], default: 'false' }, { key: 'url', label: 'URL Lampiran (opsional)', placeholder: '' }, { key: 'chatId', label: 'Chat ID (opsional)', placeholder: '' }] },
  { id: 'ai-editimage', name: 'Edit Gambar AI', cat: 'ai', catLabel: 'AI', icon: 'wand-2', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Edit gambar sesuai instruksi prompt AI.', endpoint: _ZAM_MAKER_BASE + '/api/ai/editimage', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }, { key: 'prompt', label: 'Instruksi Edit', placeholder: 'Ubah background jadi pantai sore', required: true }, { key: 'output_type', label: 'Output (opsional)', placeholder: 'url' }] },
  { id: 'ai-editimagev5', name: 'Edit Gambar AI V5', cat: 'ai', catLabel: 'AI', icon: 'brush', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Edit foto dengan prompt AI versi V5.', endpoint: _ZAM_MAKER_BASE + '/api/ai/editimagev5', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }, { key: 'prompt', label: 'Instruksi Edit', placeholder: 'Tambahkan kacamata hitam', required: true }] },
  { id: 'ai-enlarger', name: 'Image Enlarger AI', cat: 'ai', catLabel: 'AI', icon: 'maximize-2', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Perbesar resolusi foto tanpa pecah.', endpoint: _ZAM_MAKER_BASE + '/api/ai/enlarger', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }, { key: 'scale', label: 'Skala', type: 'select', options: [{ value: '2', label: '2x' }, { value: '4', label: '4x' }], default: '2' }] },
  { id: 'ai-faceswap', name: 'Face Swap AI', cat: 'ai', catLabel: 'AI', icon: 'repeat', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Tukar wajah dari foto sumber ke foto target.', endpoint: _ZAM_MAKER_BASE + '/api/ai/faceswap', params: [{ key: 'source', label: 'URL Wajah Sumber', placeholder: 'https://.../sumber.jpg', required: true }, { key: 'target', label: 'URL Foto Target', placeholder: 'https://.../target.jpg', required: true }] },
  { id: 'ai-gemini', name: 'Gemini AI Chat', cat: 'ai', catLabel: 'AI', icon: 'sparkle', method: 'POST', needsKey: true, desc: 'Tanya jawab dengan model Gemini AI.', endpoint: _ZAM_MAKER_BASE + '/api/ai/gemini', params: [{ key: 'prompt', label: 'Prompt', placeholder: 'Buatkan caption keren', required: true }, { key: 'url', label: 'URL Gambar (opsional)', placeholder: '' }, { key: 'model', label: 'Model (opsional)', placeholder: '' }, { key: 'chatId', label: 'Chat ID (opsional)', placeholder: '' }] },
  { id: 'ai-glm', name: 'GLM AI', cat: 'ai', catLabel: 'AI', icon: 'terminal', method: 'POST', needsKey: true, desc: 'Asisten chat GLM AI dengan dukungan sesi.', endpoint: _ZAM_MAKER_BASE + '/api/ai/glm-ai', params: [{ key: 'text', label: 'Teks / Pertanyaan', placeholder: 'Halo!', required: true }, { key: 'prompt', label: 'System Prompt (opsional)', placeholder: '' }, { key: 'session', label: 'Session ID (opsional)', placeholder: '' }] },
  { id: 'ai-grok', name: 'Grok AI', cat: 'ai', catLabel: 'AI', icon: 'zap', method: 'POST', needsKey: true, desc: 'Obrolan santai & cepat dengan Grok AI.', endpoint: _ZAM_MAKER_BASE + '/api/ai/grokai', params: [{ key: 'text', label: 'Pesan', placeholder: 'Kasih fakta unik hari ini', required: true }] },
  { id: 'ai-hdvideo', name: 'HD Video Enhancer', cat: 'ai', catLabel: 'AI', icon: 'film', method: 'POST', needsKey: true, mediaType: 'video', desc: 'Tingkatkan ketajaman & resolusi video.', endpoint: _ZAM_MAKER_BASE + '/api/ai/hdvideo', params: [{ key: 'url', label: 'URL Video', placeholder: 'https://.../video.mp4', required: true }, { key: 'mode', label: 'Mode (opsional)', placeholder: 'hd' }, { key: 'quality', label: 'Kualitas (opsional)', placeholder: '1080p' }] },
  { id: 'ai-iloveimg', name: 'iLoveIMG Upscale', cat: 'ai', catLabel: 'AI', icon: 'image-plus', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Perbesar gambar otomatis via engine iLoveIMG.', endpoint: _ZAM_MAKER_BASE + '/api/ai/iloveimg', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }, { key: 'scale', label: 'Skala', type: 'select', options: [{ value: '2', label: '2x' }, { value: '4', label: '4x' }], default: '2' }] },
  { id: 'ai-imgtoprompt', name: 'Image to Prompt', cat: 'ai', catLabel: 'AI', icon: 'file-search', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Ubah gambar menjadi prompt deskripsi AI.', endpoint: _ZAM_MAKER_BASE + '/api/ai/imgtoprompt', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }] },
  { id: 'ai-manus', name: 'Manus AI', cat: 'ai', catLabel: 'AI', icon: 'bot', method: 'POST', needsKey: true, desc: 'Asisten AI tugas & riset Manus.', endpoint: _ZAM_MAKER_BASE + '/api/ai/manus', params: [{ key: 'prompt', label: 'Prompt / Tugas', placeholder: 'Riset tren web 2026', required: true }, { key: 'token', label: 'Token (opsional)', placeholder: '' }] },
  { id: 'ai-mateai', name: 'Mate AI Character', cat: 'ai', catLabel: 'AI', icon: 'users', method: 'POST', needsKey: true, desc: 'Chat karakter & roleplay dengan Mate AI.', endpoint: _ZAM_MAKER_BASE + '/api/ai/mateai', params: [{ key: 'prompt', label: 'Pesan', placeholder: 'Halo!', required: true }, { key: 'character', label: 'Karakter (opsional)', placeholder: '' }, { key: 'model', label: 'Model (opsional)', placeholder: '' }, { key: 'action', label: 'Aksi (opsional)', placeholder: '' }] },
  { id: 'ai-pixa-rmbg', name: 'Pixa RemoveBG', cat: 'ai', catLabel: 'AI', icon: 'eraser', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Hapus background gambar cepat via Pixa AI.', endpoint: _ZAM_MAKER_BASE + '/api/ai/pixa-removebg', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }] },
  { id: 'ai-recolor', name: 'Recolor Foto AI', cat: 'ai', catLabel: 'AI', icon: 'droplet', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Pewarnaan ulang foto otomatis dengan AI.', endpoint: _ZAM_MAKER_BASE + '/api/ai/recolor', params: [{ key: 'image_url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }] },
  { id: 'ai-remotion', name: 'Remotion Prompt', cat: 'ai', catLabel: 'AI', icon: 'clapperboard', method: 'POST', needsKey: true, desc: 'Cari atau buat prompt video Remotion.', endpoint: _ZAM_MAKER_BASE + '/api/ai/remotion-prompt', params: [{ key: 'q', label: 'Kata Kunci', placeholder: 'intro', required: true }, { key: 'slug', label: 'Slug (opsional)', placeholder: '' }] },
  { id: 'ai-removal', name: 'Removal BG AI', cat: 'ai', catLabel: 'AI', icon: 'scissors', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Hapus latar belakang objek atau foto.', endpoint: _ZAM_MAKER_BASE + '/api/ai/removal', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }] },
  { id: 'ai-sakana', name: 'Sakana AI', cat: 'ai', catLabel: 'AI', icon: 'fish', method: 'POST', needsKey: true, desc: 'Model chat kreatif Sakana AI.', endpoint: _ZAM_MAKER_BASE + '/api/ai/sakana', params: [{ key: 'prompt', label: 'Prompt', placeholder: 'Ceritakan kisah singkat', required: true }] },
  { id: 'ai-sharpify', name: 'Sharpify AI', cat: 'ai', catLabel: 'AI', icon: 'sun', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Pertajam detail gambar buram dengan AI.', endpoint: _ZAM_MAKER_BASE + '/api/ai/sharpify', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }, { key: 'model', label: 'Model (opsional)', placeholder: '' }] },
  { id: 'ai-t2m-create', name: 'Text to Music (Buat)', cat: 'ai', catLabel: 'AI', icon: 'music', method: 'POST', needsKey: true, desc: 'Buat lagu/musik AI dari deskripsi teks.', endpoint: _ZAM_MAKER_BASE + '/api/ai/text2music-create', params: [{ key: 'prompt', label: 'Deskripsi Musik', placeholder: 'lo-fi chill beats relaxing', required: true }, { key: 'duration', label: 'Durasi (dtk, opsional)', placeholder: '30' }] },
  { id: 'ai-t2m-get', name: 'Text to Music (Cek)', cat: 'ai', catLabel: 'AI', icon: 'headphones', method: 'POST', needsKey: true, desc: 'Cek hasil lagu AI berdasarkan Task ID.', endpoint: _ZAM_MAKER_BASE + '/api/ai/text2music-get', params: [{ key: 'task_id', label: 'Task ID', placeholder: 'Masukkan task_id', required: true }] },
  { id: 'ai-tts', name: 'Text to Speech AI', cat: 'ai', catLabel: 'AI', icon: 'volume-2', method: 'GET', needsKey: true, desc: 'Ubah teks menjadi suara AI natural.', endpoint: _ZAM_MAKER_BASE + '/api/ai/text2speech', params: [{ key: 'text', label: 'Teks', placeholder: 'Halo semua, selamat datang!', required: true }, { key: 'voice', label: 'Voice (opsional)', placeholder: 'id-ID-ArdiNeural' }] },
  { id: 'ai-textreplace', name: 'Ganti Teks di Gambar', cat: 'ai', catLabel: 'AI', icon: 'replace', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Ganti teks di dalam foto secara otomatis dengan AI.', endpoint: _ZAM_MAKER_BASE + '/api/ai/textreplace', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }, { key: 'original', label: 'Teks Asli', placeholder: 'Hello', required: true }, { key: 'replace', label: 'Teks Pengganti', placeholder: 'Halo', required: true }] },
  { id: 'ai-toghibli', name: 'Foto to Ghibli AI', cat: 'ai', catLabel: 'AI', icon: 'palette', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Ubah foto biasa jadi ilustrasi gaya anime Ghibli.', endpoint: _ZAM_MAKER_BASE + '/api/ai/toghibli', params: [{ key: 'url', label: 'URL Foto', placeholder: 'https://.../foto.jpg', required: true }, { key: 'mood', label: 'Mood (opsional)', placeholder: 'warm sunset' }, { key: 'prompt', label: 'Prompt (opsional)', placeholder: '' }, { key: 'intensity', label: 'Intensitas (opsional)', placeholder: '' }] },
  { id: 'ai-turnitin', name: 'Cek Plagiarisme / Turnitin', cat: 'ai', catLabel: 'AI', icon: 'check-square', method: 'POST', needsKey: true, desc: 'Analisis skor kemiripan & kualitas teks.', endpoint: _ZAM_MAKER_BASE + '/api/ai/turnitin', params: [{ key: 'prompt', label: 'Teks untuk Dicek', placeholder: 'Tempel paragraf di sini...', required: true }] },
  { id: 'ai-txt2img', name: 'Text to Image AI', cat: 'ai', catLabel: 'AI', icon: 'image', method: 'POST', needsKey: true, desc: 'Buat gambar AI dari teks prompt.', endpoint: _ZAM_MAKER_BASE + '/api/ai/txt2img', params: [{ key: 'prompt', label: 'Prompt Gambar', placeholder: 'futuristic city at night, neon', required: true }] },
  { id: 'ai-txt2imgv2', name: 'Text to Image V2', cat: 'ai', catLabel: 'AI', icon: 'images', method: 'POST', needsKey: true, desc: 'Generate gambar AI dengan pilihan gaya & rasio.', endpoint: _ZAM_MAKER_BASE + '/api/ai/txt2imgv2', params: [{ key: 'prompt', label: 'Prompt Gambar', placeholder: 'cute cat astronaut', required: true }, { key: 'style', label: 'Gaya (opsional)', placeholder: 'anime' }, { key: 'shape', label: 'Bentuk / Rasio (opsional)', placeholder: '1:1' }, { key: 'negative_prompt', label: 'Negative Prompt (opsional)', placeholder: '' }] },
  { id: 'ai-txt2video', name: 'Text to Video AI', cat: 'ai', catLabel: 'AI', icon: 'clapperboard', method: 'POST', needsKey: true, desc: 'Generate video AI pendek dari teks prompt.', endpoint: _ZAM_MAKER_BASE + '/api/ai/txt2video', params: [{ key: 'prompt', label: 'Prompt Video', placeholder: 'waves crashing on a sunset beach', required: true }, { key: 'model', label: 'Model (opsional)', placeholder: '' }] },
  { id: 'ai-unblur', name: 'Unblur Foto AI', cat: 'ai', catLabel: 'AI', icon: 'focus', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Hilangkan efek buram / gerak pada foto.', endpoint: _ZAM_MAKER_BASE + '/api/ai/unblur', params: [{ key: 'url', label: 'URL Foto', placeholder: 'https://.../foto.jpg', required: true }, { key: 'upscale', label: 'Upscale (opsional)', type: 'select', options: [{ value: 'true', label: 'Ya' }, { value: 'false', label: 'Tidak' }], default: 'true' }] },
  { id: 'ai-unlimited', name: 'Unlimited AI Chat', cat: 'ai', catLabel: 'AI', icon: 'infinity', method: 'POST', needsKey: true, desc: 'Obrolan AI tanpa batas panjang prompt.', endpoint: _ZAM_MAKER_BASE + '/api/ai/unlimitedai', params: [{ key: 'prompt', label: 'Prompt', placeholder: 'Bantu aku brainstorming nama brand', required: true }] },
  { id: 'ai-unwm', name: 'Remove Watermark AI', cat: 'ai', catLabel: 'AI', icon: 'eraser', method: 'GET', needsKey: true, mediaType: 'image', desc: 'Hapus watermark dari foto otomatis.', endpoint: _ZAM_MAKER_BASE + '/api/ai/unwatermark', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }] },
  { id: 'ai-videnhance', name: 'Video Enhancer AI', cat: 'ai', catLabel: 'AI', icon: 'sparkles', method: 'POST', needsKey: true, mediaType: 'video', desc: 'Tingkatkan resolusi & kualitas video AI.', endpoint: _ZAM_MAKER_BASE + '/api/ai/videoenhancer', params: [{ key: 'url', label: 'URL Video', placeholder: 'https://.../video.mp4', required: true }, { key: 'resolution', label: 'Resolusi (opsional)', placeholder: '1080p' }] },
  { id: 'ai-wink', name: 'Wink Video AI', cat: 'ai', catLabel: 'AI', icon: 'smile', method: 'POST', needsKey: true, mediaType: 'video', desc: 'Perbaiki & HD-kan video dengan Wink AI.', endpoint: _ZAM_MAKER_BASE + '/api/ai/wink', params: [{ key: 'url', label: 'URL Video', placeholder: 'https://.../video.mp4', required: true }, { key: 'mode', label: 'Mode (opsional)', placeholder: 'hd' }, { key: 'quality', label: 'Kualitas (opsional)', placeholder: 'high' }] },
  { id: 'ai-zai', name: 'Z-AI Completion', cat: 'ai', catLabel: 'AI', icon: 'cpu', method: 'POST', needsKey: true, desc: 'Chat AI dengan dukungan role & model kustom.', endpoint: _ZAM_MAKER_BASE + '/api/ai/zai', params: [{ key: 'query', label: 'Pertanyaan', placeholder: 'Halo, siapa kamu?', required: true }, { key: 'role', label: 'Role (opsional)', placeholder: '' }, { key: 'model', label: 'Model (opsional)', placeholder: '' }] },

  // AI Premium (16 safe non-Enterprise endpoints)
  { id: 'prem-ai-agent', name: 'AI Agent', cat: 'ai', catLabel: 'AI • Premium', isPremium: true, icon: 'bot', method: 'POST', needsKey: true, desc: 'Asisten AI Agent pintar dengan sesi & model pilihan.', endpoint: _ZAM_MAKER_BASE + '/api/ai/agent', params: [{ key: 'prompt', label: 'Prompt / Instruksi', placeholder: 'Rencanakan jadwal belajar 7 hari', required: true }, { key: 'text', label: 'Teks Tambahan (opsional)', placeholder: '' }, { key: 'model', label: 'Model (opsional)', placeholder: '' }, { key: 'session_id', label: 'Session ID (opsional)', placeholder: '' }] },
  { id: 'prem-ai-editv3', name: 'Edit Gambar AI V3', cat: 'ai', catLabel: 'AI • Premium', isPremium: true, icon: 'wand-2', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Edit foto presisi tinggi dengan AI V3.', endpoint: _ZAM_MAKER_BASE + '/api/ai/editimagev3', params: [{ key: 'image_url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }, { key: 'prompt', label: 'Instruksi Edit', placeholder: 'Ubah langit jadi malam berbintang', required: true }, { key: 'output_type', label: 'Output (opsional)', placeholder: 'url' }] },
  { id: 'prem-ai-editv4', name: 'Edit Gambar AI V4', cat: 'ai', catLabel: 'AI • Premium', isPremium: true, icon: 'sparkles', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Edit gambar AI V4 multi-model.', endpoint: _ZAM_MAKER_BASE + '/api/ai/editimagev4', params: [{ key: 'url', label: 'URL Gambar', placeholder: 'https://.../foto.jpg', required: true }, { key: 'prompt', label: 'Instruksi Edit', placeholder: 'Ganti baju jadi jas hitam', required: true }, { key: 'model', label: 'Model (opsional)', placeholder: '' }, { key: 'output_type', label: 'Output (opsional)', placeholder: 'url' }] },
  { id: 'prem-ai-fixcode', name: 'AI Fix Code', cat: 'ai', catLabel: 'AI • Premium', isPremium: true, icon: 'code-2', method: 'POST', needsKey: true, desc: 'Perbaiki bug & rapikan kode otomatis.', endpoint: _ZAM_MAKER_BASE + '/api/ai/fixcode', params: [{ key: 'code', label: 'Kode Program', placeholder: 'function add(a,b){return a+c}', required: true }, { key: 'model', label: 'Model (opsional)', placeholder: '' }] },
  { id: 'prem-ai-genmusic', name: 'Gen Music AI', cat: 'ai', catLabel: 'AI • Premium', isPremium: true, icon: 'music', method: 'POST', needsKey: true, desc: 'Generate lagu/musik AI lengkap dengan gaya & judul.', endpoint: _ZAM_MAKER_BASE + '/api/ai/genmusic', params: [{ key: 'prompt', label: 'Prompt / Lirik', placeholder: 'lagu akustik santai tentang senja', required: true }, { key: 'style', label: 'Gaya Musik (opsional)', placeholder: 'acoustic pop' }, { key: 'title', label: 'Judul (opsional)', placeholder: 'Senja' }, { key: 'instrumental', label: 'Instrumental', type: 'select', options: [{ value: 'false', label: 'Dengan Vokal' }, { value: 'true', label: 'Instrumental' }], default: 'false' }, { key: 'task_id', label: 'Task ID (cek hasil)', placeholder: '' }] },
  { id: 'prem-ai-livephoto', name: 'Live Photo AI', cat: 'ai', catLabel: 'AI • Premium', isPremium: true, icon: 'play-circle', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Hidupkan foto statis jadi video bergerak.', endpoint: _ZAM_MAKER_BASE + '/api/ai/livephoto', params: [{ key: 'url', label: 'URL Foto', placeholder: 'https://.../foto.jpg', required: true }, { key: 'prompt', label: 'Prompt Gerakan', placeholder: 'gentle breeze, blinking softly', required: true }, { key: 'motion', label: 'Motion (opsional)', placeholder: '' }, { key: 'duration', label: 'Durasi (opsional)', placeholder: '5' }, { key: 'task_id', label: 'Task ID (cek hasil)', placeholder: '' }] },
  { id: 'prem-ai-sora2', name: 'Sora2 Video AI', cat: 'ai', catLabel: 'AI • Premium', isPremium: true, icon: 'clapperboard', method: 'GET', needsKey: true, desc: 'Generate video sinematik dengan Sora2.', endpoint: _ZAM_MAKER_BASE + '/api/ai/sora2-video', params: [{ key: 'prompt', label: 'Prompt Video', placeholder: 'drone shot over misty mountains', required: true }, { key: 'url', label: 'URL Gambar Referensi (opsional)', placeholder: '' }, { key: 'model', label: 'Model (opsional)', placeholder: '' }] },
  { id: 'prem-ai-tocartoon', name: 'Foto to Cartoon AI', cat: 'ai', catLabel: 'AI • Premium', isPremium: true, icon: 'palette', method: 'POST', needsKey: true, mediaType: 'image', desc: 'Ubah foto wajah jadi kartun dengan pilihan gaya.', endpoint: _ZAM_MAKER_BASE + '/api/ai/tocartoon', params: [{ key: 'image_url', label: 'URL Foto', placeholder: 'https://.../foto.jpg', required: true }, { key: 'style', label: 'Gaya (opsional)', placeholder: '3d pixar' }, { key: 'prompt', label: 'Prompt (opsional)', placeholder: '' }] },
  { id: 'prem-ai-t2v-v2', name: 'Text to Video V2', cat: 'ai', catLabel: 'AI • Premium', isPremium: true, icon: 'video', method: 'GET', needsKey: true, desc: 'Generate video AI dengan rasio & suara AI.', endpoint: _ZAM_MAKER_BASE + '/api/ai/txt2video-v2', params: [{ key: 'prompt', label: 'Prompt Video', placeholder: 'cozy coffee shop in rain', required: true }, { key: 'aspect_ratio', label: 'Rasio', type: 'select', options: [{ value: '16:9', label: '16:9' }, { value: '9:16', label: '9:16' }, { value: '1:1', label: '1:1' }], default: '16:9' }, { key: 'ai_sound', label: 'Suara AI', type: 'select', options: [{ value: 'true', label: 'Aktif' }, { value: 'false', label: 'Mati' }], default: 'true' }] },
  { id: 'prem-ai-t2v-v3', name: 'Text to Video V3', cat: 'ai', catLabel: 'AI • Premium', isPremium: true, icon: 'film', method: 'POST', needsKey: true, desc: 'Generate video AI generasi V3.', endpoint: _ZAM_MAKER_BASE + '/api/ai/txt2video-v3', params: [{ key: 'prompt', label: 'Prompt Video', placeholder: 'cyberpunk street at night', required: true }, { key: 'aspect_ratio', label: 'Rasio', type: 'select', options: [{ value: '16:9', label: '16:9' }, { value: '9:16', label: '9:16' }, { value: '1:1', label: '1:1' }], default: '16:9' }] },
  { id: 'prem-ai-vc', name: 'Voice Clone (Buat)', cat: 'ai', catLabel: 'AI • Premium', isPremium: true, icon: 'mic', method: 'POST', needsKey: true, desc: 'Proses voice clone dari Voice ID & sampel audio.', endpoint: _ZAM_MAKER_BASE + '/api/ai/voice-clone', params: [{ key: 'voice_id', label: 'Voice ID', placeholder: 'id voice', required: true }, { key: 'audio_url', label: 'URL Audio Sampel', placeholder: 'https://.../suara.mp3', required: true }] },
  { id: 'prem-ai-vc-get', name: 'Voice Clone (Cek)', cat: 'ai', catLabel: 'AI • Premium', isPremium: true, icon: 'audio-lines', method: 'POST', needsKey: true, desc: 'Cek status & hasil task Voice Clone.', endpoint: _ZAM_MAKER_BASE + '/api/ai/voice-clone-get', params: [{ key: 'task_id', label: 'Task ID', placeholder: 'id task', required: true }, { key: 'id', label: 'ID (opsional)', placeholder: '' }] },
  { id: 'prem-ai-vc-list', name: 'Voice Clone (Daftar)', cat: 'ai', catLabel: 'AI • Premium', isPremium: true, icon: 'list-music', method: 'POST', needsKey: true, desc: 'Lihat daftar hasil Voice Clone.', endpoint: _ZAM_MAKER_BASE + '/api/ai/voice-clone-list', params: [{ key: 'page', label: 'Halaman', placeholder: '1' }] },
  { id: 'prem-ai-voice-list', name: 'Daftar Voice AI', cat: 'ai', catLabel: 'AI • Premium', isPremium: true, icon: 'library', method: 'GET', needsKey: true, desc: 'Cari daftar suara AI yang tersedia.', endpoint: _ZAM_MAKER_BASE + '/api/ai/voice-list', params: [{ key: 'q', label: 'Cari Voice (opsional)', placeholder: 'indonesia' }, { key: 'limit', label: 'Limit (opsional)', placeholder: '20' }] },
  { id: 'prem-ai-voice', name: 'Voice TTS Premium', cat: 'ai', catLabel: 'AI • Premium', isPremium: true, icon: 'volume-2', method: 'POST', needsKey: true, desc: 'Konversi teks jadi suara dengan voice pilihan.', endpoint: _ZAM_MAKER_BASE + '/api/ai/voice', params: [{ key: 'text', label: 'Teks', placeholder: 'Halo semua!', required: true }, { key: 'voice', label: 'Voice ID / Nama', placeholder: 'aria', required: true }] },
  { id: 'prem-ai-voiceclone', name: 'Voice Clone All-in-One', cat: 'ai', catLabel: 'AI • Premium', isPremium: true, icon: 'waveform', method: 'POST', needsKey: true, desc: 'Menu lengkap voice clone (aksi, daftar, audio).', endpoint: _ZAM_MAKER_BASE + '/api/ai/voiceclone', params: [{ key: 'action', label: 'Aksi', placeholder: 'list / create / tts', required: true }, { key: 'voice_id', label: 'Voice ID (opsional)', placeholder: '' }, { key: 'audio_url', label: 'URL Audio (opsional)', placeholder: '' }, { key: 'text', label: 'Teks (opsional)', placeholder: '' }, { key: 'q', label: 'Cari (opsional)', placeholder: '' }, { key: 'page', label: 'Page (opsional)', placeholder: '1' }] },

  // Downloader Tools (53 free endpoints)
  { id: 'dl-aio', name: 'All-in-One Downloader', cat: 'downloader', catLabel: 'Downloader', icon: 'download', method: 'GET', needsKey: true, desc: 'Download video/media dari berbagai platform sekaligus.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/aio', params: [{ key: 'url', label: 'URL Media', placeholder: 'https://...', required: true }] },
  { id: 'dl-aiov2', name: 'AIO Downloader V2', cat: 'downloader', catLabel: 'Downloader', icon: 'download-cloud', method: 'GET', needsKey: true, desc: 'Downloader multi-platform versi 2.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/aiov2', params: [{ key: 'url', label: 'URL Media', placeholder: 'https://...', required: true }] },
  { id: 'dl-applemusic', name: 'Apple Music DL', cat: 'downloader', catLabel: 'Downloader', icon: 'music', method: 'GET', needsKey: true, desc: 'Download lagu dari link Apple Music.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/applemusicdl', params: [{ key: 'url', label: 'URL Apple Music', placeholder: 'https://music.apple.com/...', required: true }] },
  { id: 'dl-capcut', name: 'CapCut Downloader', cat: 'downloader', catLabel: 'Downloader', icon: 'scissors', method: 'GET', needsKey: true, desc: 'Download video template CapCut tanpa watermark.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/capcut', params: [{ key: 'url', label: 'URL CapCut', placeholder: 'https://www.capcut.com/...', required: true }] },
  { id: 'dl-cnvmp3', name: 'CNV MP3/MP4', cat: 'downloader', catLabel: 'Downloader', icon: 'disc', method: 'GET', needsKey: true, desc: 'Konversi & download YouTube ke MP3 atau MP4.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/cnvmp3', params: [{ key: 'url', label: 'URL Video', placeholder: 'https://youtube.com/...', required: true }, { key: 'format', label: 'Format', type: 'select', options: [{ value: 'mp3', label: 'MP3' }, { value: 'mp4', label: 'MP4' }], default: 'mp3' }, { key: 'quality', label: 'Kualitas (opsional)', placeholder: '128' }] },
  { id: 'dl-curseforge', name: 'CurseForge DL', cat: 'downloader', catLabel: 'Downloader', icon: 'package', method: 'POST', needsKey: true, desc: 'Cari & download mod/addon dari CurseForge.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/curseforge', params: [{ key: 'url', label: 'URL CurseForge (opsional)', placeholder: '' }, { key: 'query', label: 'Kata Kunci (opsional)', placeholder: 'jei' }, { key: 'file_id', label: 'File ID (opsional)', placeholder: '' }, { key: 'game', label: 'Game (opsional)', placeholder: 'minecraft' }, { key: 'version', label: 'Versi (opsional)', placeholder: '' }, { key: 'loader', label: 'Loader (opsional)', placeholder: 'fabric' }] },
  { id: 'dl-douyin', name: 'Douyin Downloader', cat: 'downloader', catLabel: 'Downloader', icon: 'video', method: 'GET', needsKey: true, desc: 'Download video Douyin tanpa watermark.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/douyin', params: [{ key: 'url', label: 'URL Douyin', placeholder: 'https://v.douyin.com/...', required: true }] },
  { id: 'dl-facebook', name: 'Facebook Downloader', cat: 'downloader', catLabel: 'Downloader', icon: 'facebook', method: 'POST', needsKey: true, desc: 'Download video / Reels Facebook HD.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/facebook', params: [{ key: 'url', label: 'URL Facebook', placeholder: 'https://www.facebook.com/...', required: true }] },
  { id: 'dl-fastdl', name: 'FastDL Instagram', cat: 'downloader', catLabel: 'Downloader', icon: 'zap', method: 'GET', needsKey: true, desc: 'Download cepat Reels, post & story IG.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/fastdl', params: [{ key: 'url', label: 'URL Instagram', placeholder: 'https://www.instagram.com/...', required: true }] },
  { id: 'dl-instagram', name: 'Instagram Downloader', cat: 'downloader', catLabel: 'Downloader', icon: 'instagram', method: 'POST', needsKey: true, desc: 'Download foto, video & Reels Instagram.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/instagram', params: [{ key: 'url', label: 'URL Instagram', placeholder: 'https://www.instagram.com/...', required: true }] },
  { id: 'dl-instagram-v2', name: 'Instagram DL V2', cat: 'downloader', catLabel: 'Downloader', icon: 'camera', method: 'POST', needsKey: true, desc: 'Downloader Instagram versi 2 dengan opsi aksi.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/instagram-v2', params: [{ key: 'url', label: 'URL Instagram', placeholder: 'https://www.instagram.com/...', required: true }, { key: 'action', label: 'Aksi (opsional)', placeholder: '' }] },
  { id: 'dl-mediafire', name: 'MediaFire DL', cat: 'downloader', catLabel: 'Downloader', icon: 'hard-drive', method: 'GET', needsKey: true, desc: 'Ambil link download langsung dari MediaFire.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/mediafire', params: [{ key: 'url', label: 'URL MediaFire', placeholder: 'https://www.mediafire.com/...', required: true }] },
  { id: 'dl-mediafiredl', name: 'MediaFire DL V2', cat: 'downloader', catLabel: 'Downloader', icon: 'folder-down', method: 'GET', needsKey: true, desc: 'Alternatif extractor file MediaFire.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/mediafiredl', params: [{ key: 'url', label: 'URL MediaFire', placeholder: 'https://www.mediafire.com/...', required: true }] },
  { id: 'dl-mp4upload', name: 'MP4Upload DL', cat: 'downloader', catLabel: 'Downloader', icon: 'file-video', method: 'GET', needsKey: true, desc: 'Ambil direct link video dari MP4Upload.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/mp4upload', params: [{ key: 'url', label: 'URL MP4Upload', placeholder: 'https://www.mp4upload.com/...', required: true }] },
  { id: 'dl-npm', name: 'NPM Package DL', cat: 'downloader', catLabel: 'Downloader', icon: 'box', method: 'GET', needsKey: true, desc: 'Ambil file tarball/info paket NPM.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/npm', params: [{ key: 'url', label: 'URL / Nama Paket', placeholder: 'https://www.npmjs.com/package/...', required: true }, { key: 'output_type', label: 'Output (opsional)', placeholder: '' }] },
  { id: 'dl-pin', name: 'Pinterest DL', cat: 'downloader', catLabel: 'Downloader', icon: 'pin', method: 'GET', needsKey: true, desc: 'Download gambar atau video dari Pinterest.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/pin', params: [{ key: 'url', label: 'URL Pinterest', placeholder: 'https://pin.it/...', required: true }] },
  { id: 'dl-pin-dl', name: 'Pinterest DL V2', cat: 'downloader', catLabel: 'Downloader', icon: 'image-down', method: 'GET', needsKey: true, desc: 'Alternatif downloader foto/video Pinterest.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/pinterest-downloader', params: [{ key: 'url', label: 'URL Pinterest', placeholder: 'https://www.pinterest.com/...', required: true }] },
  { id: 'dl-pinvid', name: 'Pinterest Video Search', cat: 'downloader', catLabel: 'Downloader', icon: 'search', method: 'GET', needsKey: true, desc: 'Cari & download video dari Pinterest.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/pinvid', params: [{ key: 'query', label: 'Kata Kunci', placeholder: 'aesthetic sunset', required: true }, { key: 'limit', label: 'Limit (opsional)', placeholder: '10' }] },
  { id: 'dl-pixiv', name: 'Pixiv Downloader', cat: 'downloader', catLabel: 'Downloader', icon: 'palette', method: 'GET', needsKey: true, desc: 'Download ilustrasi & karya dari Pixiv.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/pixiv', params: [{ key: 'url', label: 'URL Pixiv', placeholder: 'https://www.pixiv.net/artworks/...', required: true }] },
  { id: 'dl-play', name: 'Play / Cari Lagu', cat: 'downloader', catLabel: 'Downloader', icon: 'play', method: 'GET', needsKey: true, desc: 'Cari & download lagu langsung dari judul.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/play', params: [{ key: 'q', label: 'Judul Lagu / Artis', placeholder: 'Hindia Secukupnya', required: true }] },
  { id: 'dl-rednote', name: 'RedNote (Xiaohongshu)', cat: 'downloader', catLabel: 'Downloader', icon: 'bookmark', method: 'GET', needsKey: true, desc: 'Download video & gambar RedNote tanpa watermark.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/rednote', params: [{ key: 'url', label: 'URL RedNote', placeholder: 'https://xhslink.com/...', required: true }] },
  { id: 'dl-reelsvideo', name: 'ReelsVideo IG', cat: 'downloader', catLabel: 'Downloader', icon: 'clapperboard', method: 'GET', needsKey: true, desc: 'Download video Reels Instagram HD.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/reelsvideo', params: [{ key: 'url', label: 'URL Reels IG', placeholder: 'https://www.instagram.com/reel/...', required: true }] },
  { id: 'dl-savefromins', name: 'SaveFrom IG', cat: 'downloader', catLabel: 'Downloader', icon: 'instagram', method: 'POST', needsKey: true, desc: 'Download media Instagram via SaveFrom.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/savefromins', params: [{ key: 'url', label: 'URL Instagram', placeholder: 'https://www.instagram.com/...', required: true }, { key: 'action', label: 'Aksi (opsional)', placeholder: '' }] },
  { id: 'dl-savett', name: 'SaveTT TikTok', cat: 'downloader', catLabel: 'Downloader', icon: 'film', method: 'GET', needsKey: true, desc: 'Download video TikTok HD tanpa watermark.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/savett', params: [{ key: 'url', label: 'URL TikTok', placeholder: 'https://vt.tiktok.com/...', required: true }] },
  { id: 'dl-savetube', name: 'SaveTube YouTube', cat: 'downloader', catLabel: 'Downloader', icon: 'youtube', method: 'GET', needsKey: true, desc: 'Download video & audio YouTube via SaveTube.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/savetube', params: [{ key: 'url', label: 'URL YouTube', placeholder: 'https://youtu.be/...', required: true }] },
  { id: 'dl-sfile', name: 'Sfile.mobi DL', cat: 'downloader', catLabel: 'Downloader', icon: 'file-down', method: 'GET', needsKey: true, desc: 'Ambil link download langsung dari Sfile.mobi.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/sfilemobidl', params: [{ key: 'url', label: 'URL Sfile.mobi', placeholder: 'https://sfile.mobi/...', required: true }] },
  { id: 'dl-snackvideo', name: 'SnackVideo DL', cat: 'downloader', catLabel: 'Downloader', icon: 'video', method: 'GET', needsKey: true, desc: 'Download video SnackVideo tanpa watermark.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/snackvideo', params: [{ key: 'url', label: 'URL SnackVideo', placeholder: 'https://s.snackvideo.com/...', required: true }] },
  { id: 'dl-soundcloud', name: 'SoundCloud DL', cat: 'downloader', catLabel: 'Downloader', icon: 'headphones', method: 'GET', needsKey: true, desc: 'Download audio/track dari SoundCloud.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/soundcloud', params: [{ key: 'url', label: 'URL SoundCloud', placeholder: 'https://soundcloud.com/...', required: true }] },
  { id: 'dl-spotidl', name: 'SpotiDownloader', cat: 'downloader', catLabel: 'Downloader', icon: 'music', method: 'POST', needsKey: true, desc: 'Download lagu/playlist Spotify ke MP3.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/spotidownloader', params: [{ key: 'url', label: 'URL Spotify', placeholder: 'https://open.spotify.com/track/...', required: true }] },
  { id: 'dl-spotify', name: 'Spotify Downloader', cat: 'downloader', catLabel: 'Downloader', icon: 'disc-3', method: 'POST', needsKey: true, desc: 'Download lagu dari link Spotify.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/spotify', params: [{ key: 'url', label: 'URL Spotify', placeholder: 'https://open.spotify.com/track/...', required: true }] },
  { id: 'dl-spotifyv2', name: 'Spotify DL V2', cat: 'downloader', catLabel: 'Downloader', icon: 'radio', method: 'POST', needsKey: true, desc: 'Downloader Spotify alternatif V2.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/spotifyv2', params: [{ key: 'url', label: 'URL Spotify', placeholder: 'https://open.spotify.com/track/...', required: true }] },
  { id: 'dl-spotifyv3', name: 'Spotify DL & Search V3', cat: 'downloader', catLabel: 'Downloader', icon: 'music-2', method: 'POST', needsKey: true, desc: 'Cari judul lagu atau tempel link Spotify.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/spotifyv3', params: [{ key: 'url', label: 'URL Spotify (opsional)', placeholder: '' }, { key: 'q', label: 'Judul Lagu (opsional)', placeholder: 'Evaluasi Hindia' }] },
  { id: 'dl-spotmate', name: 'SpotMate DL', cat: 'downloader', catLabel: 'Downloader', icon: 'audio-lines', method: 'GET', needsKey: true, desc: 'Download track Spotify via SpotMate.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/spotmate', params: [{ key: 'url', label: 'URL Spotify', placeholder: 'https://open.spotify.com/track/...', required: true }] },
  { id: 'dl-sssthreads', name: 'SSSThreads DL', cat: 'downloader', catLabel: 'Downloader', icon: 'at-sign', method: 'GET', needsKey: true, desc: 'Download foto/video dari Threads.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/sssthreads', params: [{ key: 'url', label: 'URL Threads', placeholder: 'https://www.threads.net/...', required: true }] },
  { id: 'dl-ssstweet', name: 'SSSTweet (X) DL', cat: 'downloader', catLabel: 'Downloader', icon: 'twitter', method: 'GET', needsKey: true, desc: 'Download video dari Twitter / X.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/ssstweet', params: [{ key: 'url', label: 'URL Tweet / X', placeholder: 'https://x.com/...', required: true }] },
  { id: 'dl-ssyt', name: 'SSYouTube DL', cat: 'downloader', catLabel: 'Downloader', icon: 'tv', method: 'GET', needsKey: true, desc: 'Download video YouTube dengan pilihan resolusi.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/ssyoutube-ytdl', params: [{ key: 'url', label: 'URL YouTube', placeholder: 'https://youtu.be/...', required: true }, { key: 'resolusi', label: 'Resolusi', type: 'select', options: [{ value: '360', label: '360p' }, { value: '480', label: '480p' }, { value: '720', label: '720p' }, { value: '1080', label: '1080p' }], default: '720' }] },
  { id: 'dl-starmax', name: 'StarmaxFilm DL', cat: 'downloader', catLabel: 'Downloader', icon: 'film', method: 'GET', needsKey: true, desc: 'Ambil link download video StarmaxFilm.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/starmaxfilm-dl', params: [{ key: 'url', label: 'URL StarmaxFilm', placeholder: 'https://...', required: true }] },
  { id: 'dl-stickertele', name: 'Sticker Telegram DL', cat: 'downloader', catLabel: 'Downloader', icon: 'smile', method: 'GET', needsKey: true, desc: 'Download pack stiker dari link Telegram.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/stickertele', params: [{ key: 'url', label: 'URL Pack Stiker Telegram', placeholder: 'https://t.me/addstickers/...', required: true }] },
  { id: 'dl-terabox', name: 'Terabox DL', cat: 'downloader', catLabel: 'Downloader', icon: 'cloud-download', method: 'GET', needsKey: true, desc: 'Download file/video dari link Terabox.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/terabox', params: [{ key: 'url', label: 'URL Terabox', placeholder: 'https://terabox.com/s/...', required: true }] },
  { id: 'dl-terabox-dl', name: 'Terabox DL V2', cat: 'downloader', catLabel: 'Downloader', icon: 'hard-drive-download', method: 'GET', needsKey: true, desc: 'Alternatif extractor file Terabox.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/terabox-dl', params: [{ key: 'url', label: 'URL Terabox', placeholder: 'https://terabox.com/s/...', required: true }] },
  { id: 'dl-threads', name: 'Threads Downloader', cat: 'downloader', catLabel: 'Downloader', icon: 'message-circle', method: 'GET', needsKey: true, desc: 'Download media dari postingan Threads.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/threads', params: [{ key: 'url', label: 'URL Threads', placeholder: 'https://www.threads.net/...', required: true }] },
  { id: 'dl-threadsv2', name: 'Threads DL V2', cat: 'downloader', catLabel: 'Downloader', icon: 'share-2', method: 'GET', needsKey: true, desc: 'Downloader Threads alternatif V2.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/threadsv2', params: [{ key: 'url', label: 'URL Threads', placeholder: 'https://www.threads.net/...', required: true }] },
  { id: 'dl-tiktok', name: 'TikTok Downloader', cat: 'downloader', catLabel: 'Downloader', icon: 'video', method: 'GET', needsKey: true, desc: 'Download video & audio TikTok tanpa watermark.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/tiktok', params: [{ key: 'url', label: 'URL TikTok', placeholder: 'https://vt.tiktok.com/...', required: true }] },
  { id: 'dl-ttstiker', name: 'TikTok Stiker DL', cat: 'downloader', catLabel: 'Downloader', icon: 'sticker', method: 'GET', needsKey: true, desc: 'Download stiker dari komentar/video TikTok.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/tiktokstiker', params: [{ key: 'url', label: 'URL TikTok', placeholder: 'https://vt.tiktok.com/...', required: true }] },
  { id: 'dl-vidssave', name: 'VidsSave DL', cat: 'downloader', catLabel: 'Downloader', icon: 'save', method: 'GET', needsKey: true, desc: 'Download video multi-situs via VidsSave.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/vidssave', params: [{ key: 'url', label: 'URL Video', placeholder: 'https://...', required: true }] },
  { id: 'dl-x', name: 'X / Twitter DL', cat: 'downloader', catLabel: 'Downloader', icon: 'at-sign', method: 'GET', needsKey: true, desc: 'Download video & GIF dari X (Twitter).', endpoint: _ZAM_MAKER_BASE + '/api/downloader/x', params: [{ key: 'url', label: 'URL X / Twitter', placeholder: 'https://x.com/...', required: true }] },
  { id: 'dl-y2mate', name: 'Y2Mate YouTube', cat: 'downloader', catLabel: 'Downloader', icon: 'youtube', method: 'GET', needsKey: true, desc: 'Download YouTube MP3 / MP4 via Y2Mate.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/y2mate', params: [{ key: 'url', label: 'URL YouTube', placeholder: 'https://youtu.be/...', required: true }, { key: 'format', label: 'Format', type: 'select', options: [{ value: 'mp3', label: 'MP3' }, { value: 'mp4', label: 'MP4' }], default: 'mp4' }] },
  { id: 'dl-youtube', name: 'YouTube Downloader', cat: 'downloader', catLabel: 'Downloader', icon: 'play-square', method: 'GET', needsKey: true, desc: 'Download video atau audio YouTube.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/youtube', params: [{ key: 'url', label: 'URL YouTube', placeholder: 'https://youtu.be/...', required: true }, { key: 'format', label: 'Format', type: 'select', options: [{ value: 'mp4', label: 'MP4' }, { value: 'mp3', label: 'MP3' }], default: 'mp4' }] },
  { id: 'dl-ytmp3', name: 'YouTube to MP3', cat: 'downloader', catLabel: 'Downloader', icon: 'music', method: 'GET', needsKey: true, desc: 'Konversi video YouTube ke audio MP3.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/ytmp3', params: [{ key: 'url', label: 'URL YouTube', placeholder: 'https://youtu.be/...', required: true }] },
  { id: 'dl-ytmp3v2', name: 'YT MP3 V2', cat: 'downloader', catLabel: 'Downloader', icon: 'headphones', method: 'GET', needsKey: true, desc: 'Download audio YouTube MP3 versi 2.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/ytmp3v2', params: [{ key: 'url', label: 'URL YouTube', placeholder: 'https://youtu.be/...', required: true }, { key: 'format', label: 'Format', type: 'select', options: [{ value: 'mp3', label: 'MP3' }, { value: 'm4a', label: 'M4A' }], default: 'mp3' }] },
  { id: 'dl-ytmp4', name: 'YouTube to MP4', cat: 'downloader', catLabel: 'Downloader', icon: 'film', method: 'GET', needsKey: true, desc: 'Download video YouTube MP4 dengan pilihan kualitas.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/ytmp4', params: [{ key: 'url', label: 'URL YouTube', placeholder: 'https://youtu.be/...', required: true }, { key: 'quality', label: 'Kualitas', type: 'select', options: [{ value: '360', label: '360p' }, { value: '480', label: '480p' }, { value: '720', label: '720p' }, { value: '1080', label: '1080p' }], default: '720' }] },
  { id: 'dl-ytmp4is', name: 'YT MP4 Instant', cat: 'downloader', catLabel: 'Downloader', icon: 'zap', method: 'GET', needsKey: true, desc: 'Download video YouTube cepat dengan pilihan format.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/ytmp4is', params: [{ key: 'url', label: 'URL YouTube', placeholder: 'https://youtu.be/...', required: true }, { key: 'format', label: 'Format', type: 'select', options: [{ value: 'mp4', label: 'MP4' }, { value: '720', label: '720p' }, { value: '1080', label: '1080p' }], default: 'mp4' }] },
  { id: 'dl-ytmp4v2', name: 'YT MP4 V2', cat: 'downloader', catLabel: 'Downloader', icon: 'video', method: 'GET', needsKey: true, desc: 'Alternatif downloader video YouTube MP4.', endpoint: _ZAM_MAKER_BASE + '/api/downloader/ytmp4v2', params: [{ key: 'url', label: 'URL YouTube', placeholder: 'https://youtu.be/...', required: true }] },

  // Utilitas (4)
  { id: 'toqr', name: 'To QR Code', cat: 'utilitas', catLabel: 'Utilitas', icon: 'qr-code', desc: 'Ubah URL atau link gambar menjadi QR Code instan.', endpoint: _ZAM_TOOLS_BASE + '/tools/toqr', params: [{ key: 'url', label: 'URL / Link', placeholder: 'https://bypasszam.web.id', required: true }] },
  { id: 'ampreset', name: 'AM Preset TikTok', cat: 'utilitas', catLabel: 'Utilitas', icon: 'music', desc: 'Ambil URL preset Alight Motion dari link TikTok.', endpoint: _ZAM_TOOLS_BASE + '/api/ampreset', params: [{ key: 'url', label: 'URL Video TikTok', placeholder: 'https://vt.tiktok.com/...', required: true }] },
  { id: 'chords', name: 'Chords Search', cat: 'utilitas', catLabel: 'Utilitas', icon: 'search', desc: 'Cari chord / kunci gitar lagu berdasarkan judul.', endpoint: _ZAM_TOOLS_BASE + '/api/chords', params: [{ key: 'q', label: 'Judul Lagu', placeholder: 'amnesia', required: true }] },
  { id: 'chordsdetail', name: 'Chords Detail', cat: 'utilitas', catLabel: 'Utilitas', icon: 'file-text', desc: 'Ambil lirik & chord lengkap dari URL tab hasil search.', endpoint: _ZAM_TOOLS_BASE + '/api/chordsdetail', params: [{ key: 'detail', label: 'URL Tab Chord', placeholder: 'https://tabs.ultimate-guitar.com/tab/...', required: true }] }
];

var activeToolCat = 'all';
var activeToolObj = null;
var lastToolCopyText = '';


function sanitizeZamText(str) {
  return String(str || '').replace(/n\s*e\s*x\s*a\s*d\s*e\s*v/gi, 'Zam').replace(/n\s*e\s*x\s*a/gi, 'Zam').replace(/@?jerexd[0-9a-z_.-]*|jereapi|barzcodex/gi, 'Zam');
}

function sanitizeZamData(val) {
  if (typeof val === 'string') return sanitizeZamText(val);
  if (Array.isArray(val)) return val.map(sanitizeZamData);
  if (val && typeof val === 'object') {
    const out = {};
    Object.keys(val).forEach(k => {
      out[k] = sanitizeZamData(val[k]);
    });
    return out;
  }
  return val;
}

async function uploadMediaForTool(file) {
  // Primary: tmpfiles.org (supports images & MP4 videos, returns direct CORS-friendly URL)
  try {
    const fd = new FormData();
    fd.append('file', file);
    const res = await fetch('https://tmpfiles.org/api/v1/upload', { method: 'POST', body: fd });
    const data = await res.json();
    if (res.ok && data && data.data && data.data.url) {
      return String(data.data.url).replace('tmpfiles.org/', 'tmpfiles.org/dl/');
    }
  } catch (e) {}

  // Fallback: litterbox.catbox.moe (1h temporary direct link)
  const fd2 = new FormData();
  fd2.append('reqtype', 'fileupload');
  fd2.append('time', '1h');
  fd2.append('fileToUpload', file);
  const res2 = await fetch('https://litterbox.catbox.moe/resources/internals/api.php', { method: 'POST', body: fd2 });
  const text2 = (await res2.text()).trim();
  if (res2.ok && /^https?:\/\//i.test(text2)) {
    return text2;
  }
  throw new Error('Gagal upload file dari perangkat.');
}

function renderToolsGrid() {
  const grid = document.getElementById('toolsGrid');
  if (!grid) return;
  const q = (document.getElementById('toolSearchInput')?.value || '').trim().toLowerCase();
  const filtered = ZAM_TOOLS.filter(t => {
    if (activeToolCat === 'premium') { if (t.cat !== 'premium' && !t.isPremium) return false; } else if (activeToolCat !== 'all' && t.cat !== activeToolCat) return false;
    if (!q) return true;
    return t.name.toLowerCase().includes(q) || t.desc.toLowerCase().includes(q) || t.catLabel.toLowerCase().includes(q);
  });
  const badge = document.getElementById('toolsCountBadge');
  if (badge) badge.textContent = `${filtered.length} Tools`;
  const allTabBtn = document.querySelector('#toolCatTabs [data-toolcat="all"]');
  if (allTabBtn) allTabBtn.textContent = `Semua (${ZAM_TOOLS.length})`;

  if (!filtered.length) {
    grid.innerHTML = `<div class="col-span-full text-center text-xs text-white/65 py-8">Tool "${escapeChatHtml(q)}" tidak ditemukan.</div>`;
    return;
  }

  grid.innerHTML = filtered.map(t => `
    <button type="button" data-open-tool="${t.id}" class="tool-card">
      <div class="tool-card-icon">
        <i data-lucide="${t.icon}" class="w-4 h-4"></i>
      </div>
      <div class="min-w-0 flex-1">
        <div class="flex items-center justify-between gap-2">
          <div class="text-xs sm:text-sm font-bold text-white truncate">${escapeChatHtml(t.name)}</div>
          <span class="px-1.5 py-0.5 rounded-full bg-white/10 text-[9px] font-semibold text-white/80 shrink-0">${escapeChatHtml(t.catLabel)}</span>
        </div>
        <div class="text-[11px] text-white/65 mt-1 line-clamp-2 leading-snug">${escapeChatHtml(t.desc)}</div>
      </div>
    </button>
  `).join('');
  if (window.lucide) lucide.createIcons();
}

function openToolRunner(toolId) {
  const tool = ZAM_TOOLS.find(t => t.id === toolId);
  if (!tool) return;
  activeToolObj = tool;
  document.getElementById('toolListBox')?.classList.add('hidden');
  document.getElementById('toolRunnerBox')?.classList.remove('hidden');
  document.getElementById('toolResultWrap')?.classList.add('hidden');

  document.getElementById('runnerTitle').textContent = tool.name;
  document.getElementById('runnerCatBadge').textContent = tool.catLabel;
  document.getElementById('runnerDesc').textContent = tool.desc;
  const iconWrap = document.getElementById('runnerIconWrap');
  if (iconWrap) iconWrap.innerHTML = `<i data-lucide="${tool.icon}" class="w-5 h-5"></i>`;

  const fields = document.getElementById('runnerFields');
  const keyBoxHtml = '';
  fields.innerHTML = keyBoxHtml + tool.params.map(p => {
    if (p.type === 'select') {
      return `<div>
        <label class="block text-[11px] font-semibold text-white/85 mb-1">${escapeChatHtml(p.label)}</label>
        <select name="${escapeChatHtml(p.key)}" class="auth-input w-full h-11 px-3.5 rounded-2xl text-xs sm:text-sm text-white">
          ${p.options.map(o => `<option value="${escapeChatHtml(o.value)}" ${o.value === p.default ? 'selected' : ''} style="background:#111114;color:#fff;">${escapeChatHtml(o.label)}</option>`).join('')}
        </select>
      </div>`;
    }
    const showUpload = tool.mediaType && /^(url|image|image1|image2|media|pp|avatar|photo|gambar|bg|profilePhoto|mainPhoto|imgUrl|background|image_url|audio_url)$/i.test(p.key);
    const acceptAttr = tool.mediaType === 'video' ? 'video/*' : (tool.mediaType === 'file' ? '*/*' : 'image/*');
    const uploadLabel = tool.mediaType === 'video' ? 'Upload Video dari Galeri / Internal' : (tool.mediaType === 'file' ? 'Upload File dari Internal (PDF/Doc/Audio)' : 'Upload Foto dari Galeri / Internal');
    return `<div class="space-y-2">
      <label class="block text-[11px] font-semibold text-white/85">${escapeChatHtml(p.label)}${p.required ? ' *' : ''}</label>
      ${showUpload ? `
        <label class="w-full h-11 px-4 rounded-2xl glass-soft border border-dashed border-white/35 flex items-center justify-center gap-2 text-xs font-semibold text-white cursor-pointer hover:bg-white/15 transition">
          <i data-lucide="${tool.mediaType === 'video' ? 'video' : 'image-plus'}" class="w-4 h-4"></i>
          <span class="tool-upload-label">${uploadLabel}</span>
          <input type="file" accept="${acceptAttr}" data-tool-upload-target="${escapeChatHtml(p.key)}" class="hidden" />
        </label>
        <div class="text-[10px] text-white/55 text-center">atau tempel URL langsung di bawah</div>
      ` : ''}
      <input name="${escapeChatHtml(p.key)}" type="text" ${p.required ? 'required' : ''} placeholder="${escapeChatHtml(p.placeholder || '')}" class="auth-input w-full h-11 px-4 rounded-2xl text-xs sm:text-sm text-white" />
    </div>`;
  }).join('');
  if (window.lucide) lucide.createIcons();
}

function renderJsonSmartly(data, container) {
  const rows = [];
  const images = [];

  function walk(obj, prefix = '') {
    if (obj === null || obj === undefined) return;
    if (typeof obj === 'string' || typeof obj === 'number' || typeof obj === 'boolean') {
      const valStr = String(obj);
      if (/^https?:\/\/.+\.(png|jpg|jpeg|webp|gif)(\?.*)?$/i.test(valStr) || (/(avatar|image|photo|banner|screenshot|url_image|result_url)/i.test(prefix) && /^https?:\/\//i.test(valStr))) {
        images.push({ label: prefix || 'Gambar', url: valStr });
      } else {
        rows.push({ k: prefix.replace(/[._]/g, ' '), v: valStr });
      }
      return;
    }
    if (Array.isArray(obj)) {
      if (obj.length <= 12) {
        obj.forEach((item, i) => walk(item, `${prefix}[${i + 1}]`));
      } else {
        rows.push({ k: prefix, v: `${obj.length} item` });
      }
      return;
    }
    Object.keys(obj).forEach(k => {
      const nextKey = prefix ? `${prefix}.${k}` : k;
      if (rows.length + images.length < 40) walk(obj[k], nextKey);
    });
  }

  walk(data, '');
  let html = '';
  if (images.length) {
    html += `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">` +
      images.map(im => `<a href="${escapeChatHtml(im.url)}" target="_blank" rel="noopener noreferrer" class="block rounded-2xl overflow-hidden border border-white/20 bg-black/30"><img src="${escapeChatHtml(im.url)}" alt="${escapeChatHtml(im.label)}" class="w-full max-h-64 object-contain" /></a>`).join('') +
      `</div>`;
  }
  if (rows.length) {
    html += `<div class="space-y-1.5">` +
      rows.map(r => `<div class="tool-kv-row"><span class="tool-kv-key">${escapeChatHtml(r.k || 'hasil')}</span><span class="tool-kv-val">${escapeChatHtml(r.v)}</span></div>`).join('') +
      `</div>`;
  }
  html += `<details class="mt-2"><summary class="cursor-pointer text-[11px] text-white/60 hover:text-white">Lihat JSON Mentah</summary><pre class="mt-2 p-3 rounded-xl bg-black/45 border border-white/15 text-[10px] overflow-x-auto text-white/85 whitespace-pre-wrap break-all">${escapeChatHtml(JSON.stringify(data, null, 2))}</pre></details>`;
  container.innerHTML = html;
}

function setupToolsHub() {
  const searchInp = document.getElementById('toolSearchInput');
  const catTabs = document.getElementById('toolCatTabs');
  const grid = document.getElementById('toolsGrid');
  const backBtn = document.getElementById('toolBackBtn');
  const form = document.getElementById('toolRunForm');
  const copyBtn = document.getElementById('toolCopyResultBtn');

  searchInp?.addEventListener('input', renderToolsGrid);

  catTabs?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-toolcat]');
    if (!b) return;
    activeToolCat = b.dataset.toolcat;
    catTabs.querySelectorAll('.st-tab').forEach(el => el.classList.toggle('active', el === b));
    renderToolsGrid();
  });

  grid?.addEventListener('click', (e) => {
    const card = e.target.closest('[data-open-tool]');
    if (card) openToolRunner(card.dataset.openTool);
  });

  document.getElementById('runnerFields')?.addEventListener('change', async (e) => {
    const fileInp = e.target.closest('[data-tool-upload-target]');
    if (!fileInp) return;
    const file = fileInp.files && fileInp.files[0];
    if (!file) return;
    const targetKey = fileInp.dataset.toolUploadTarget;
    const textInp = form?.querySelector(`input[name="${targetKey}"]`);
    const labelSpan = fileInp.closest('label')?.querySelector('.tool-upload-label');
    const origText = labelSpan ? labelSpan.textContent : '';
    if (labelSpan) labelSpan.textContent = 'Mengupload file...';
    const submitBtn = document.getElementById('toolSubmitBtn');
    if (submitBtn) submitBtn.disabled = true;
    try {
      const publicUrl = await uploadMediaForTool(file);
      if (textInp) textInp.value = publicUrl;
      if (labelSpan) labelSpan.textContent = `Siap: ${file.name.slice(0, 22)}`;
      showToast('File berhasil diupload! Klik Jalankan Tool.');
    } catch (err) {
      if (labelSpan) labelSpan.textContent = origText || 'Upload ulang';
      showToast('Gagal upload file. Coba file lebih kecil atau tempel URL.');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  backBtn?.addEventListener('click', () => {
    document.getElementById('toolRunnerBox')?.classList.add('hidden');
    document.getElementById('toolListBox')?.classList.remove('hidden');
    activeToolObj = null;
  });

  copyBtn?.addEventListener('click', () => {
    if (!lastToolCopyText) return;
    try {
      navigator.clipboard.writeText(lastToolCopyText);
      showToast('Hasil berhasil disalin!');
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = lastToolCopyText;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast('Hasil berhasil disalin!');
    }
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!activeToolObj) return;
    const btn = document.getElementById('toolSubmitBtn');
    const wrap = document.getElementById('toolResultWrap');
    const body = document.getElementById('toolResultBody');
    const label = document.getElementById('toolResultLabel');
    const openBtn = document.getElementById('toolOpenResultBtn');

    const fd = new FormData(form);
    const payload = {};
    if (activeToolObj.fixedParams) {
      Object.entries(activeToolObj.fixedParams).forEach(([k, v]) => { payload[k] = v; });
    }
    // apikey disuntikkan otomatis oleh Cloudflare Worker (aman untuk publik)
    activeToolObj.params.forEach(p => {
      const val = String(fd.get(p.key) || '').trim();
      if (val) payload[p.key] = val;
    });

    const isPost = activeToolObj.method === 'POST';
    const qs = new URLSearchParams(payload);
    const fullUrl = isPost ? activeToolObj.endpoint : `${activeToolObj.endpoint}?${qs.toString()}`;
    const fetchOpts = isPost
      ? { method: 'POST', body: new URLSearchParams(payload) }
      : { method: 'GET' };

    btn.disabled = true;
    btn.innerHTML = `<span>Memproses...</span>`;
    wrap.classList.remove('hidden');
    label.textContent = 'Memproses permintaan...';
    openBtn.classList.add('hidden');
    body.innerHTML = `<div class="text-white/70 text-xs py-3">Memproses permintaan...</div>`;

    try {
      const res = await fetch(fullUrl, fetchOpts);
      const ctype = (res.headers.get('content-type') || '').toLowerCase();
      if (ctype.startsWith('image/')) {
        const blob = await res.blob();
        const objUrl = URL.createObjectURL(blob);
        lastToolCopyText = objUrl;
        label.textContent = 'Gambar Berhasil';
        openBtn.href = objUrl;
        openBtn.download = `${activeToolObj.id || 'zam-hasil'}`;
        openBtn.classList.remove('hidden');
        body.innerHTML = `<div class="rounded-2xl overflow-hidden border border-white/20 bg-black/30 p-2 text-center"><img src="${objUrl}" alt="Hasil" class="max-h-80 mx-auto object-contain rounded-xl" /></div>`;
      } else if (ctype.startsWith('audio/')) {
        const blob = await res.blob();
        const objUrl = URL.createObjectURL(blob);
        lastToolCopyText = objUrl;
        label.textContent = 'Audio Berhasil';
        openBtn.href = objUrl;
        openBtn.download = `${activeToolObj.id || 'zam-audio'}.mp3`;
        openBtn.classList.remove('hidden');
        body.innerHTML = `<audio src="${objUrl}" controls class="w-full"></audio>`;
      } else if (ctype.includes('pdf') || ctype.includes('octet-stream') || ctype.includes('officedocument')) {
        const blob = await res.blob();
        const objUrl = URL.createObjectURL(blob);
        lastToolCopyText = objUrl;
        label.textContent = 'File Siap Diunduh';
        openBtn.href = objUrl;
        openBtn.download = `${activeToolObj.id || 'zam-file'}`;
        openBtn.classList.remove('hidden');
        body.innerHTML = `<div class="py-3 text-center"><a href="${objUrl}" download="${activeToolObj.id || 'zam-file'}" class="btn-white inline-flex items-center gap-2 px-5 h-10 rounded-full text-xs font-bold">Download Hasil File</a></div>`;
      } else if (ctype.startsWith('video/')) {
        const blob = await res.blob();
        const objUrl = URL.createObjectURL(blob);
        lastToolCopyText = objUrl;
        label.textContent = 'Video Berhasil';
        openBtn.href = objUrl;
        openBtn.download = `${activeToolObj.id || 'zam-hasil'}.mp4`;
        openBtn.classList.remove('hidden');
        body.innerHTML = `<div class="rounded-2xl overflow-hidden border border-white/20 bg-black/30 p-2 text-center"><video src="${objUrl}" controls playsinline class="max-h-80 mx-auto rounded-xl"></video></div>`;
      } else {
        const text = await res.text();
        let parsed = null;
        try { parsed = JSON.parse(text); } catch (err) {}
        if (parsed !== null) {
          const cleanParsed = sanitizeZamData(parsed);
          lastToolCopyText = JSON.stringify(cleanParsed, null, 2);
          label.textContent = res.ok ? 'Hasil Berhasil' : `Respon (${res.status})`;
          openBtn.classList.add('hidden');
          renderJsonSmartly(cleanParsed, body);
        } else {
          const cleanText = sanitizeZamText(text);
          lastToolCopyText = cleanText;
          label.textContent = res.ok ? 'Hasil' : `Gagal (${res.status})`;
          openBtn.classList.add('hidden');
          body.innerHTML = `<pre class="p-3 rounded-xl bg-black/45 border border-white/15 text-[11px] whitespace-pre-wrap break-all">${escapeChatHtml(cleanText.slice(0, 4000))}</pre>`;
        }
      }
    } catch (err) {
      lastToolCopyText = '';
      label.textContent = 'Gagal Memproses';
      openBtn.href = '#';
      openBtn.classList.add('hidden');
      body.innerHTML = `<div class="text-red-200 text-xs leading-relaxed">Permintaan tidak dapat diproses saat ini. Pastikan koneksi internet aktif atau coba file/link lain, lalu tekan <b>Jalankan Tool</b> kembali.</div>`;
    } finally {
      btn.disabled = false;
      btn.innerHTML = `<i data-lucide="play" class="w-4 h-4"></i><span>Jalankan Tool</span>`;
      if (window.lucide) lucide.createIcons();
    }
  });

  renderToolsGrid();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupToolsHub);
} else {
  setupToolsHub();
}


// =========================================================================
// SALDO, TUKAR LIMIT, TUKAR ROLE (MURNI), TOKO BORDER & BUBBLE CHAT
// =========================================================================
const WALLET_LOCAL_KEY = 'bypasszamz_wallet_v1';
const SHOP_LIMIT_PACKAGES = [
  { id: 'lim-10', limit: 10, price: 2000, title: '+10 Limit Bypass', desc: 'Tambahan 10 limit permanen (tidak hangus jam 04:00 WIB).' },
  { id: 'lim-25', limit: 25, price: 4500, title: '+25 Limit Bypass', desc: 'Hemat Rp 500 • Bonus limit permanen di akunmu.' },
  { id: 'lim-50', limit: 50, price: 8000, title: '+50 Limit Bypass', desc: 'Hemat Rp 2.000 • Cocok untuk pemakaian rutin.' },
  { id: 'lim-100', limit: 100, price: 15000, title: '+100 Limit Bypass', desc: 'Paling hemat • Bonus 100 limit permanen.' }
];
const SHOP_ROLE_PACKAGES = [
  { id: 'role-premium', role: 'premium', roleName: 'Premium', price: 15000, title: 'Role Premium (Murni)', desc: 'Akses Liquid Glass, floating dock & unlimited bypass. Tanpa border/bubble.' },
  { id: 'role-fortunzy', role: 'premium_trial', roleName: 'Fortunzy', price: 30000, title: 'Role Fortunzy (Murni)', desc: 'Di atas Premium — prioritas akses & badge Fortunzy. Tanpa border/bubble.' },
  { id: 'role-vip', role: 'vip', roleName: 'VIP', price: 45000, title: 'Role VIP (Murni)', desc: 'Tier elite dengan badge VIP emas-putih & akses penuh. Tanpa border/bubble.' },
  { id: 'role-legend', role: 'legend', roleName: 'Legend', price: 75000, title: 'Role Legend (Murni)', desc: 'Tier tinggi dengan badge Legend ungu-biru & akses penuh. Tanpa border/bubble.' },
  { id: 'role-mythic', role: 'mythic', roleName: 'Mythic', price: 110000, title: 'Role Mythic (Murni)', desc: 'Tier langka di atas Legend sebelum Admin. Tanpa border/bubble.' },
  { id: 'role-admin', role: 'admin', roleName: 'Admin', price: 250000, title: 'Role Admin (Murni)', desc: 'Role tertinggi yang bisa dibeli + badge mahkota Admin. Tanpa border/bubble.' }
];

if (!window.walletState) window.walletState = {
  saldo: 0, bonus_limit: 0, owned_items: [], equipped_border: '', equipped_bubble: '', equipped_other: ''
};
var walletState = window.walletState;
/* walletState initialized above */
var shopItemsCache = [];
var activeShopCat = 'limit';

function sanitizeCssCode(raw) {
  return String(raw || '').replace(/expression\s*\(|javascript:|url\s*\(|<|>|}/gi, '').trim();
}

function formatRupiah(n) {
  return 'Rp ' + Math.max(0, Number(n) || 0).toLocaleString('id-ID');
}

function loadWalletLocal() {
  try {
    const raw = localStorage.getItem(WALLET_LOCAL_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      walletState = Object.assign(walletState, p || {});
    }
  } catch (e) {}
}

function saveWalletLocal() {
  try {
    localStorage.setItem(WALLET_LOCAL_KEY, JSON.stringify(walletState));
  } catch (e) {}
}

function getWalletBonusLimit() {
  return Math.max(0, Number((typeof walletState !== 'undefined' && walletState) ? walletState.bonus_limit : 0) || 0);
}

function consumeWalletBonusLimit() {
  if (walletState.bonus_limit > 0) {
    walletState.bonus_limit -= 1;
    saveWalletLocal();
    updateSaldoUI();
    const au = (typeof loadAuthUser === 'function') ? loadAuthUser() : null;
    if (au && au.id && !String(au.id).startsWith('local-') && typeof supabaseRpcUser === 'function') {
      supabaseRpcUser('user_consume_bonus_limit', { p_user_id: au.id, p_token: authSessionToken(au) }).catch(() => {});
    }
  }
}

function applyWalletSaldoUpdate(newSaldo) {
  if (Number.isFinite(newSaldo)) {
    walletState.saldo = Math.max(0, newSaldo);
    saveWalletLocal();
    updateSaldoUI();
  }
}

function getEquippedShopCode(cat) {
  const id = cat === 'border' ? walletState.equipped_border
    : cat === 'bubble' ? walletState.equipped_bubble
    : walletState.equipped_other;
  if (!id) return '';
  const item = shopItemsCache.find(it => String(it.id) === String(id));
  if (!item) return '';
  return (cat === 'lainnya' || (isFullCssBlock(item.code) || String(item.code || '').trim().toLowerCase().startsWith('preset:') || String(item.code || '').trim().toLowerCase().startsWith('img:'))) ? String(item.code || '').trim() : sanitizeCssCode(item.code);
}

function updateSaldoUI() {
  const rp = formatRupiah((typeof walletState !== 'undefined' && walletState) ? walletState.saldo : 0);
  const bl = `${getWalletBonusLimit()}`;
  const hTxt = document.getElementById('headerSaldoText');
  const dBadge = document.getElementById('drawerSaldoBadge');
  const pmSaldo = document.getElementById('pmSaldoText');
  const pmBonus = document.getElementById('pmBonusLimitText');
  const sVal = document.getElementById('shopSaldoValue');
  const sBonus = document.getElementById('shopBonusLimitValue');
  if (hTxt) hTxt.textContent = rp;
  if (dBadge) dBadge.textContent = rp;
  if (pmSaldo) pmSaldo.textContent = rp;
  if (pmBonus) pmBonus.textContent = bl;
  if (sVal) sVal.textContent = rp;
  if (sBonus) sBonus.textContent = `${bl} Limit`;
}

function showShopFeedback(msg, ok = true) {
  const el = document.getElementById('shopFeedback');
  if (!el) return;
  el.classList.remove('hidden');
  el.className = ok
    ? 'mb-3 text-xs px-3.5 py-2.5 rounded-xl border border-emerald-400/35 bg-emerald-500/15 text-emerald-100 shrink-0'
    : 'mb-3 text-xs px-3.5 py-2.5 rounded-xl border border-red-400/35 bg-red-500/15 text-red-100 shrink-0';
  el.textContent = msg;
}

async function fetchWalletAndShop() {
  loadWalletLocal();
  updateSaldoUI();
  if (typeof supabaseRpcUser !== 'function') return;
  try {
    const items = await supabaseRpcUser('shop_list_items', {});
    if (Array.isArray(items)) shopItemsCache = items;
  } catch (e) {}

  const au = (typeof loadAuthUser === 'function') ? loadAuthUser() : null;
  if (au && au.id && !String(au.id).startsWith('local-')) {
    try {
      const w = await supabaseRpcUser('user_get_wallet', { p_user_id: au.id, p_token: authSessionToken(au) });
      if (w && w.ok) {
        if (au.username && String(au.username).toLowerCase() === 'zam' && au.role !== 'developer') {
          au.role = 'developer';
          saveAuthUser(au);
          saveUserRole({ role: 'developer', roleName: 'Developer', isUnlimited: true, dailyLimit: 0, isPermanent: true, expiresAt: null, code: 'DEV' });
          if (typeof updateHeaderUserUI === 'function') updateHeaderUserUI();
        }
        walletState.saldo = Number(w.saldo) || 0;
        walletState.bonus_limit = Number(w.bonus_limit) || 0;
        walletState.owned_items = Array.isArray(w.owned_items) ? w.owned_items : [];
        walletState.equipped_border = w.equipped_border || '';
        walletState.equipped_bubble = w.equipped_bubble || '';
        walletState.equipped_other = w.equipped_other || '';
        saveWalletLocal();
        updateSaldoUI();
        if (typeof updateLimitUI === 'function') updateLimitUI();
      }
    } catch (e) {}
  }
  renderShopItems();
  updateAvatarBorders();
}

function renderShopItems() {
  const grid = document.getElementById('shopItemsGrid');
  if (!grid) return;

  if (activeShopCat === 'limit') {
    grid.innerHTML = SHOP_LIMIT_PACKAGES.map(p => `
      <div class="shop-item-card">
        <div>
          <div class="flex items-center justify-between gap-2">
            <div class="text-sm font-bold text-white">${escapeChatHtml(p.title)}</div>
            <span class="text-[11px] font-mono font-bold text-emerald-300">${formatRupiah(p.price)}</span>
          </div>
          <p class="text-[11px] text-white/65 mt-1 leading-snug">${escapeChatHtml(p.desc)}</p>
        </div>
        <button type="button" data-buy-limit="${p.limit}" data-buy-price="${p.price}" class="btn-white w-full h-9 rounded-xl text-xs font-bold">Tukar Saldo</button>
      </div>
    `).join('');
    return;
  }

  if (activeShopCat === 'role') {
    grid.innerHTML = SHOP_ROLE_PACKAGES.map(p => `
      <div class="shop-item-card">
        <div>
          <div class="flex items-center justify-between gap-2">
            <div class="text-sm font-bold text-white">${escapeChatHtml(p.title)}</div>
            <span class="text-[11px] font-mono font-bold text-emerald-300">${formatRupiah(p.price)}</span>
          </div>
          <p class="text-[11px] text-white/65 mt-1 leading-snug">${escapeChatHtml(p.desc)}</p>
        </div>
        <button type="button" data-buy-role="${p.role}" data-buy-rolename="${escapeChatHtml(p.roleName)}" data-buy-price="${p.price}" class="btn-white w-full h-9 rounded-xl text-xs font-bold">Tukar ke ${escapeChatHtml(p.roleName)}</button>
      </div>
    `).join('');
    return;
  }

  const list = shopItemsCache.filter(it => it.category === activeShopCat);
  if (!list.length) {
    grid.innerHTML = `<div class="col-span-full text-center text-xs text-white/60 py-10">Belum ada item ${activeShopCat} yang ditambahkan admin.</div>`;
    return;
  }

  const owned = Array.isArray(walletState.owned_items) ? walletState.owned_items.map(String) : [];
  const equippedId = activeShopCat === 'border' ? walletState.equipped_border
    : activeShopCat === 'bubble' ? walletState.equipped_bubble
    : walletState.equipped_other;

  grid.innerHTML = list.map(it => {
    const isOwned = owned.includes(String(it.id));
    const isEquipped = String(equippedId) === String(it.id);
    const safe = sanitizeCssCode(it.code);
    const bpSlug = it.category === 'border' ? getPresetSlug(it.code) : '';
    const bpImg = it.category === 'border' ? getBorderImgUrl(it.code) : '';
    const bpDyn = (it.category === 'border' && !bpSlug && !bpImg && isFullCssBlock(it.code)) ? ensureShopCssInjected(it.code) : '';
    const bbImg = it.category === 'bubble' ? getBorderImgUrl(it.code) : '';
    const bbDyn = (it.category === 'bubble' && !bbImg && isFullCssBlock(it.code)) ? ensureShopCssInjected(it.code) : '';
    const othImg = it.category === 'lainnya' ? getBorderImgUrl(it.code) : '';
    const previewHtml = it.category === 'border'
      ? (bpImg
          ? `<div class="w-12 h-12 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0 mx-1 my-1 bz-img-frame"><span class="bz-fb bg-black/90 rounded-full flex items-center justify-center">ZA</span><img src="${escapeChatHtml(bpImg)}" alt="" class="bz-frame-overlay" /></div>`
          : bpDyn
            ? `<div class="w-12 h-12 rounded-full bg-black/80 flex items-center justify-center text-xs font-bold text-white shrink-0 mx-1 my-1 ${escapeChatHtml(bpDyn)}"><span class="relative z-10 w-full h-full bg-black/90 rounded-full flex items-center justify-center">ZA</span></div>`
          : bpSlug
            ? `<div class="w-12 h-12 rounded-full bg-black/80 flex items-center justify-center text-xs font-bold text-white shrink-0 mx-1 my-1 bz-frame bz-frame-${bpSlug}"><span class="bz-fb w-full h-full flex items-center justify-center bg-black/90 rounded-full">ZA</span>${renderPresetOrnaments(bpSlug)}</div>`
          : `<div class="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center text-xs font-bold text-white shrink-0" style="${escapeChatHtml(safe)}">ZA</div>`)
      : it.category === 'bubble'
        ? (bbImg
            ? `<div class="px-3 py-1.5 rounded-2xl text-[11px] text-white max-w-full truncate bz-bubble-img" style="background-image:url('${escapeChatHtml(bbImg)}');">Halo chat!</div>`
            : bbDyn
              ? `<div class="px-3 py-1.5 rounded-2xl text-[11px] text-white max-w-full truncate ${escapeChatHtml(bbDyn)}">Halo chat!</div>`
              : `<div class="px-3 py-1.5 rounded-2xl text-[11px] text-white max-w-full truncate" style="${escapeChatHtml(safe)}">Halo chat!</div>`)
        : othImg
          ? `<img src="${escapeChatHtml(othImg)}" alt="" class="custom-badge-img" />`
          : `<span class="custom-badge-pill">${escapeChatHtml(String(it.code || '').slice(0, 22))}</span>`;

    const btnHtml = isEquipped
      ? `<button type="button" data-equip-cat="${it.category}" data-equip-id="" class="w-full h-9 rounded-xl bg-white/15 border border-white/30 text-white text-xs font-bold hover:bg-white/25 transition">Lepas</button>`
      : isOwned
        ? `<button type="button" data-equip-cat="${it.category}" data-equip-id="${escapeChatHtml(it.id)}" class="btn-white w-full h-9 rounded-xl text-xs font-bold">Pakai</button>`
        : `<button type="button" data-buy-item="${escapeChatHtml(it.id)}" data-buy-name="${escapeChatHtml(it.name)}" data-buy-price="${it.price}" class="btn-white w-full h-9 rounded-xl text-xs font-bold">Beli • ${formatRupiah(it.price)}</button>`;

    return `
      <div class="shop-item-card">
        <div class="flex items-center gap-3 min-w-0">
          ${previewHtml}
          <div class="min-w-0">
            <div class="text-sm font-bold text-white truncate">${escapeChatHtml(it.name)}</div>
            <div class="text-[11px] font-mono ${isOwned ? 'text-white/60' : 'text-emerald-300'}">${isOwned ? (isEquipped ? 'Sedang dipakai' : 'Dimiliki') : formatRupiah(it.price)}</div>
          </div>
        </div>
        ${it.description ? `<p class="text-[11px] text-white/65 leading-snug">${escapeChatHtml(it.description)}</p>` : ''}
        ${btnHtml}
      </div>
    `;
  }).join('');
  fitBorderOverlaysIn(grid);
}

function openShopModal(cat = 'limit') {
  activeShopCat = cat;
  const modal = document.getElementById('shopModal');
  if (!modal) return;
  document.getElementById('profileMenuModal')?.classList.add('hidden');
  document.getElementById('shopFeedback')?.classList.add('hidden');
  document.querySelectorAll('#shopCatTabs [data-shopcat]').forEach(el => {
    el.classList.toggle('active', el.dataset.shopcat === activeShopCat);
  });
  modal.classList.remove('hidden');
  fetchWalletAndShop();
  if (window.lucide) lucide.createIcons();
}

function setupSaldoShop() {
  loadWalletLocal();
  updateSaldoUI();

  document.getElementById('headerSaldoBtn')?.addEventListener('click', () => openShopModal('limit'));
  document.getElementById('navShopBtn')?.addEventListener('click', () => {
    if (typeof closeDrawer === 'function') closeDrawer();
    openShopModal('limit');
  });
  document.getElementById('pmOpenShopBtn')?.addEventListener('click', () => openShopModal('limit'));
  document.getElementById('closeShopModalBtn')?.addEventListener('click', () => {
    document.getElementById('shopModal')?.classList.add('hidden');
  });
  document.getElementById('shopModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'shopModal') e.currentTarget.classList.add('hidden');
  });

  document.getElementById('shopCatTabs')?.addEventListener('click', (e) => {
    const b = e.target.closest('[data-shopcat]');
    if (!b) return;
    activeShopCat = b.dataset.shopcat;
    document.querySelectorAll('#shopCatTabs [data-shopcat]').forEach(el => el.classList.toggle('active', el === b));
    renderShopItems();
  });

  document.getElementById('shopItemsGrid')?.addEventListener('click', async (e) => {
    const au = (typeof loadAuthUser === 'function') ? loadAuthUser() : null;
    if (!au || !au.id || String(au.id).startsWith('local-')) {
      showShopFeedback('Login akun dulu untuk memakai saldo & toko.', false);
      return;
    }

    const limBtn = e.target.closest('[data-buy-limit]');
    if (limBtn) {
      const limitAmt = Number(limBtn.dataset.buyLimit);
      const price = Number(limBtn.dataset.buyPrice);
      limBtn.disabled = true;
      try {
        const res = await supabaseRpcUser('user_exchange_limit', { p_user_id: au.id, p_limit_amount: limitAmt, p_price: price, p_token: authSessionToken(au) });
        if (res && res.ok) {
          walletState.saldo = Number(res.saldo) || 0;
          walletState.bonus_limit = Number(res.bonus_limit) || 0;
          saveWalletLocal();
          updateSaldoUI();
          if (typeof updateLimitUI === 'function') updateLimitUI();
          showShopFeedback(`Berhasil! +${limitAmt} limit ditambahkan. Sisa saldo: ${formatRupiah(walletState.saldo)}.`, true);
        } else {
          showShopFeedback(res?.error || 'Gagal menukar limit.', false);
        }
      } catch (err) {
        showShopFeedback('Gagal konek server saldo.', false);
      } finally {
        limBtn.disabled = false;
      }
      return;
    }

    const roleBtn = e.target.closest('[data-buy-role]');
    if (roleBtn) {
      const roleSlug = roleBtn.dataset.buyRole;
      const roleName = roleBtn.dataset.buyRolename;
      const price = Number(roleBtn.dataset.buyPrice);
      roleBtn.disabled = true;
      try {
        const res = await supabaseRpcUser('user_exchange_role', { p_user_id: au.id, p_role: roleSlug, p_price: price, p_token: authSessionToken(au) });
        if (res && res.ok) {
          walletState.saldo = Number(res.saldo) || 0;
          saveWalletLocal();
          updateSaldoUI();
          saveUserRole({
            role: roleSlug,
            roleName,
            isUnlimited: true,
            dailyLimit: 0,
            isPermanent: true,
            expiresAt: null,
            code: 'SALDO'
          });
          au.role = roleSlug;
          saveAuthUser(au);
          if (typeof updateHeaderUserUI === 'function') updateHeaderUserUI();
          if (typeof updateLimitUI === 'function') updateLimitUI();
          if (typeof applyThemeByRole === 'function') applyThemeByRole(roleSlug);
          showShopFeedback(`Berhasil! Role ${roleName} aktif (murni tanpa border/bubble).`, true);
        } else {
          showShopFeedback(res?.error || 'Gagal menukar role.', false);
        }
      } catch (err) {
        showShopFeedback('Gagal konek server saldo.', false);
      } finally {
        roleBtn.disabled = false;
      }
      return;
    }

    const buyBtn = e.target.closest('[data-buy-item]');
    if (buyBtn) {
      const itemId = buyBtn.dataset.buyItem;
      const itemName = buyBtn.dataset.buyName;
      buyBtn.disabled = true;
      try {
        const res = await supabaseRpcUser('user_buy_item', { p_user_id: au.id, p_item_id: itemId, p_token: authSessionToken(au) });
        if (res && res.ok) {
          walletState.saldo = Number(res.saldo) || 0;
          walletState.owned_items = Array.isArray(res.owned_items) ? res.owned_items : walletState.owned_items;
          saveWalletLocal();
          updateSaldoUI();
          renderShopItems();
          showShopFeedback(`Berhasil membeli "${itemName}"! Klik Pakai untuk mengaktifkannya di chat.`, true);
        } else {
          showShopFeedback(res?.error || 'Gagal membeli item.', false);
        }
      } catch (err) {
        showShopFeedback('Gagal konek server toko.', false);
      } finally {
        buyBtn.disabled = false;
      }
      return;
    }

    const eqBtn = e.target.closest('[data-equip-cat]');
    if (eqBtn) {
      const cat = eqBtn.dataset.equipCat;
      const itemId = eqBtn.dataset.equipId || '';
      eqBtn.disabled = true;
      try {
        const res = await supabaseRpcUser('user_equip_item', { p_user_id: au.id, p_category: cat, p_item_id: itemId, p_token: authSessionToken(au) });
        if (res && res.ok) {
          walletState.equipped_border = res.equipped_border || '';
          walletState.equipped_bubble = res.equipped_bubble || '';
          walletState.equipped_other = res.equipped_other || '';
          saveWalletLocal();
          renderShopItems();
          updateAvatarBorders();
          showShopFeedback(itemId ? 'Item berhasil dipakai di Chat Global!' : 'Item dilepas.', true);
        } else {
          showShopFeedback(res?.error || 'Gagal memperbarui item.', false);
        }
      } catch (err) {
        showShopFeedback('Gagal konek server.', false);
      } finally {
        eqBtn.disabled = false;
      }
    }
  });

  setTimeout(fetchWalletAndShop, 800);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupSaldoShop);
} else {
  setupSaldoShop();
}

// Safety guard: pastikan menu login selalu muncul jika belum login
(function enforceLoginGate() {
  function check() {
    try {
      if (window.__bzTgGatePending) return;
      if (typeof loadAuthUser === 'function' && !loadAuthUser()) {
        if (typeof openAuthOverlay === 'function') openAuthOverlay('login');
        else {
          const ov = document.getElementById('authOverlay');
          if (ov) ov.classList.remove('hidden');
        }
      }
    } catch (e) {}
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(check, 50));
  } else {
    setTimeout(check, 50);
  }
})();
