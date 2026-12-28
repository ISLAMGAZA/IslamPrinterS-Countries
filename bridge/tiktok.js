'use strict';
/* =========================================================
   tiktok.js — اتصال ببث تيك توك وقراءة الشات والهدايا
   يعمل بدون أي مفاتيح: يحاول الاتصال، وإذا فشل يُبلّغ اللوحة
   بالخطأ بدل أن يتعطل التطبيق.
   ========================================================= */

let lib = null;
let libError = null;
try {
  lib = require('tiktok-live-connector');
} catch (e) {
  libError = e.message;
}

const { TikTokLiveConnection, WebcastEvent, ControlEvent } = lib || {};

let conn = null;
let currentUser = '';

/* ---------------- state ---------------- */
const state = {
  connected: false,
  connecting: false,
  user: '',
  roomId: '',
  viewers: 0,
  error: libError || '',
  since: 0,
};

/* ---------------- gift streak buffer ---------------- */
const pending = new Map();

/* صورة المستخدم:
   - مكتبة v3 ترسل الصورة داخل avatarThumb/avatarMedium/avatarLarge ككائن { urlList: [...] }
   - الروابط قد تكون بلا بروتوكول (//p16-...) أو http — نوحّدها إلى https
   - في بث تيك توك الحقيقي تكون avatarMedium/avatarLarge فارغة غالباً، والموجود
     avatarThumb بقائمة روابط (webp/jpeg) موقّعة قصيرة العمر على عدة نطاقات CDN
   - نفضّل صيغة jpeg إن وُجدت (توافق أوسع مع OBS/المتصفحات) ثم أول رابط صالح */
function normalizeAvatarUrl(u) {
  let s = String(u || '').trim();
  if (!s) return '';
  if (s.startsWith('//')) s = 'https:' + s;
  else if (/^http:\/\//i.test(s)) s = 'https://' + s.slice(7);
  return /^https:\/\//i.test(s) ? s : '';
}

function imageUrlList(img) {
  if (!img) return [];
  if (typeof img === 'string') return [normalizeAvatarUrl(img)].filter(Boolean);
  const raw = Array.isArray(img.urlList) ? img.urlList
    : Array.isArray(img.url) ? img.url
    : img.url ? [img.url] : [];
  return raw.map(normalizeAvatarUrl).filter(Boolean);
}

function avatarOf(m) {
  const u = m && m.user;
  if (!u) return '';
  const candidates = [u.avatarLarge, u.avatarMedium, u.avatarThumb, u.profilePicture];
  for (const c of candidates) {
    const list = imageUrlList(c);
    if (!list.length) continue;
    const jpg = list.find((x) => /\.jpe?g(\?|$)/i.test(x));
    return jpg || list[0];
  }
  return '';
}

/* مستويات المستخدم: ليفل الشرف (payGrade.level) وليفل نادي المعجبين بهذا البث (fansClub) — للتمييز بين الداعمين والعاديين */
function collectImageUrls(img, out) {
  if (!img) return;
  if (typeof img === 'string') { out.push(img); return; }
  const raw = Array.isArray(img.urlList) ? img.urlList
    : Array.isArray(img.url) ? img.url
    : img.url ? [img.url] : [];
  raw.forEach((x) => out.push(String(x || '')));
}
function levelFromImages(u) {
  const urls = [];
  [u?.badgeImageList, u?.realTimeIcons, u?.newRealTimeIcons, u?.mediaBadgeImageList].forEach((arr) => {
    if (Array.isArray(arr)) arr.forEach((im) => collectImageUrls(im, urls));
  });
  collectImageUrls(u?.payGrade?.icon, urls);
  collectImageUrls(u?.payGrade?.diamondIcon, urls);
  (u?.payGrade?.gradeIconList || []).forEach((g) => collectImageUrls(g && (g.icon || g.image), urls));
  collectImageUrls(u?.fansClubInfo?.badge, urls);
  let best = 0;
  for (const url of urls) {
    const m = /level[_-]?(\d{1,2})\b/i.exec(url || '');
    if (m) best = Math.max(best, Number(m[1]) || 0);
  }
  return best;
}
function levelOf(m) {
  const u = (m && m.user) || {};
  let pay = u.payGrade && Number(u.payGrade.level) > 0 ? Number(u.payGrade.level) : 0;
  if (!pay) pay = levelFromImages(u);
  let fan = 0;
  const fc = u.fansClub;
  if (fc && fc.data && Number(fc.data.level) > 0) fan = Number(fc.data.level);
  else if (fc && fc.preferData) {
    for (const k in fc.preferData) {
      const v = Number(fc.preferData[k] && fc.preferData[k].level) || 0;
      if (v > fan) fan = v;
    }
  }
  if (!fan && u.fansClubInfo && Number(u.fansClubInfo.fansLevel) > 0) fan = Number(u.fansClubInfo.fansLevel);
  return { level: pay, fanLevel: fan };
}

function giftNameOf(m) {
  return (
    m?.giftName ||
    m?.gift?.name ||
    m?.extendedGiftInfo?.name ||
    m?.giftDetails?.giftName ||
    'هدية'
  );
}

function diamondsOf(m) {
  const v =
    m?.diamondCount ??
    m?.gift?.diamondCount ??
    m?.extendedGiftInfo?.diamondCount ??
    m?.giftDetails?.diamondCount ??
    0;
  return Math.max(0, Number(v) || 0);
}

function giftIconOf(name, diamonds) {
  const n = String(name || '').toLowerCase();
  if (/rose|وردة|ورده/.test(n)) return '🌹';
  if (/galaxy|مجرة/.test(n)) return '🌌';
  if (/universe|كون/.test(n)) return '🪐';
  if (/lion|أسد|اسد/.test(n)) return '🦁';
  if (/rocket|صاروخ/.test(n)) return '🚀';
  if (/diamond|ألماس|الماس/.test(n)) return '💎';
  if (/heart|قلب/.test(n)) return '💖';
  if (/finger.?heart|إعجاب/.test(n)) return '🫰';
  if (/tiktok/.test(n)) return '🎵';
  if (/crown|تاج/.test(n)) return '👑';
  if (/fire|نار/.test(n)) return '🔥';
  if (/star|نجم|نجوم/.test(n)) return '⭐';
  if (diamonds >= 500) return '🌌';
  if (diamonds >= 100) return '👑';
  if (diamonds >= 20) return '🎁';
  return '🌹';
}

/* ---------------- connect ---------------- */
function emitSafe(hooks, type, payload) {
  try { hooks.onEvent(type, payload); } catch (e) { /* ignore */ }
}

async function connect(user, hooks) {
  if (!lib) {
    state.error = 'مكتبة تيك توك غير مثبتة: ' + (libError || 'unknown');
    hooks.onStatus(state);
    return state;
  }
  if (conn) await disconnect();

  currentUser = String(user || '').replace(/^@+/, '').trim();
  if (!currentUser) {
    state.error = 'اكتب اسم المستخدم أولاً';
    hooks.onStatus(state);
    return state;
  }

  state.connecting = true;
  state.error = '';
  state.user = currentUser;
  hooks.onStatus(state);

  try {
    conn = new TikTokLiveConnection(currentUser, {
      fetchRoomInfoOnConnect: true,
      enableExtendedGiftInfo: true,
      processInitialData: true,
    });

    conn.on(ControlEvent.CONNECTED, (s) => {
      state.connected = true;
      state.connecting = false;
      state.roomId = String(s?.roomId || '');
      state.since = Date.now();
      state.error = '';
      hooks.onStatus(state);
    });

    conn.on(ControlEvent.DISCONNECTED, () => {
      state.connected = false;
      state.connecting = false;
      hooks.onStatus(state);
    });

    conn.on(ControlEvent.ERROR, (err) => {
      state.error = String(err?.message || err || 'خطأ غير معروف');
      state.connecting = false;
      hooks.onStatus(state);
    });

    /* ---- chat ---- */
    conn.on(WebcastEvent.CHAT, (m) => {
      const user = m?.user?.nickname || m?.user?.uniqueId || 'متابع';
      /* مكتبة v3: نص التعليق في content (مع comment كاحتياط للنسخ الأقدم) */
      const text = m?.content || m?.comment || '';
      if (!text) return;
      emitSafe(hooks, 'comment', {
        user,
        avatar: avatarOf(m),
        ...levelOf(m),
        text: String(text).slice(0, 300),
      });
    });

    /* ---- join ---- */
    conn.on(WebcastEvent.MEMBER, (m) => {
      const user = m?.user?.nickname || m?.user?.uniqueId;
      if (!user) return;
      emitSafe(hooks, 'join', {
        user,
        avatar: avatarOf(m),
        ...levelOf(m),
      });
    });

    /* ---- gift (streak aggregated) ---- */
    conn.on(WebcastEvent.GIFT, (m) => {
      if (!m) return;
      if (m.gift?.giftType === 1 && m.gift?.repeatEnd === false) {
        // streak in progress — buffer
      }
      const uid = String(m?.user?.uniqueId || m?.user?.nickname || 'x');
      const gid = String(m?.giftId || m?.gift?.giftId || giftNameOf(m));
      const key = uid + '::' + gid;

      let slot = pending.get(key);
      if (!slot) {
        slot = {
          user: m?.user?.nickname || m?.user?.uniqueId || 'متابع',
          avatar: avatarOf(m),
          level: levelOf(m).level,
          fanLevel: levelOf(m).fanLevel,
          giftId: gid,
          giftName: giftNameOf(m),
          count: 0,
          diamonds: 0,
          timer: null,
        };
        pending.set(key, slot);
      }

      slot.count = Math.max(slot.count, Number(m?.repeatCount) || 1);
      slot.diamonds = Math.max(slot.diamonds, (Number(m?.repeatCount) || 1) * diamondsOf(m));

      clearTimeout(slot.timer);
      /* مكتبة v3: repeatEnd رقم (1 = نهاية السلسلة) */
      const ended = m?.repeatEnd === true || Number(m?.repeatEnd) === 1;
      if (ended) {
        flushGift(key, hooks);
      } else {
        const flushAfter = (m?.repeatEnd === false || Number(m?.repeatEnd) === 0) ? 1600 : 550;
        slot.timer = setTimeout(() => flushGift(key, hooks), flushAfter);
      }
    });

    /* ---- share / repost ---- */
    conn.on(WebcastEvent.SHARE, (m) => {
      emitSafe(hooks, 'share', {
        user: m?.user?.nickname || m?.user?.uniqueId || 'متابع',
        avatar: avatarOf(m),
        ...levelOf(m),
      });
    });

    /* ---- follow ---- */
    conn.on(WebcastEvent.FOLLOW, (m) => {
      emitSafe(hooks, 'follow', {
        user: m?.user?.nickname || m?.user?.uniqueId || 'متابع',
        avatar: avatarOf(m),
        ...levelOf(m),
      });
    });

    /* ---- likes ---- */
    conn.on(WebcastEvent.LIKE, (m) => {
      emitSafe(hooks, 'like', {
        user: m?.user?.nickname || m?.user?.uniqueId || 'متابع',
        avatar: avatarOf(m),
        ...levelOf(m),
        count: Number(m?.count) || 1,
        total: Number(m?.total) || 0,
      });
    });

    /* ---- viewers ---- */
    conn.on(WebcastEvent.ROOM_USER, (m) => {
      const v = Number(m?.totalUser ?? m?.total ?? 0);
      if (v > 0) {
        state.viewers = v;
        hooks.onStatus(state);
      }
    });

    await conn.connect();
  } catch (err) {
    state.connected = false;
    state.connecting = false;
    state.error = String(err?.message || err || 'فشل الاتصال');
    hooks.onStatus(state);
  }

  return state;
}

function flushGift(key, hooks) {
  const slot = pending.get(key);
  if (!slot) return;
  pending.delete(key);
  clearTimeout(slot.timer);

  const icon = giftIconOf(slot.giftName, slot.diamonds);
  hooks.onGift({
    user: slot.user,
    avatar: slot.avatar,
    level: slot.level || 0,
    fanLevel: slot.fanLevel || 0,
    giftName: slot.giftName,
    icon,
    count: slot.count,
    diamonds: slot.diamonds,
  });
}

async function disconnect() {
  for (const slot of pending.values()) clearTimeout(slot.timer);
  pending.clear();
  if (conn) {
    try { await conn.disconnect(); } catch (e) { /* ignore */ }
    conn = null;
  }
  state.connected = false;
  state.connecting = false;
  state.viewers = 0;
}

function getState() { return { ...state }; }

module.exports = { connect, disconnect, getState, levelOf };
