'use strict';
/* =========================================================
   server.js — جسر البث
   - يخدم العارض (overlay) ولوحة التحكم
   - يستقبل أحداث تيك توك ويحوّلها لأوامر للعبة
   - يقرأ حالة المباراة من اللعبة ويبثّها للعارض (SSE)
   التشغيل:  node tools/bridge/server.js
   ========================================================= */

const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const tiktok = require('./tiktok');

const ROOT = path.resolve(__dirname, '..', '..');
const OVERLAY_DIR = path.join(ROOT, 'overlay');
const IKE = path.join(ROOT, 'ikemen');
const MOD = path.join(IKE, 'external', 'mods', 'giftarena');
const EXE = path.join(IKE, 'Ikemen_GO.exe');

const P = {
  state: path.join(MOD, 'state.json'),
  inbox: path.join(MOD, 'inbox.json'),
  config: path.join(MOD, 'config.json'),
  roster: path.join(MOD, 'roster.txt'),
  debug: path.join(MOD, 'debug.txt'),
};

const PORT = Number(process.env.PORT || 8080);

/* =========================================================
   store
   ========================================================= */
const store = {
  engine: { running: false, pid: null, startedAt: 0 },
  live: {
    phase: 'idle', champion: '', championName: '', opponent: '', opponentName: '',
    match: 0, index: 0, total: 0, wins: 0, losses: 0,
    life1: 0, lifeMax1: 1, life2: 0, lifeMax2: 1,
    power1: 0, powerMax1: 1000, cycle: 0, winner: 0, updatedAt: 0,
  },
  stats: {
    diamonds: 0, gifts: 0, combo: 0, comboAt: 0, maxCombo: 0, goal: 1000,
    goalHits: 0, comments: 0, joins: 0, shares: 0, likes: 0, startedAt: Date.now(),
  },
  settings: { rounds: 1, champion: 'Scorp', roundTime: 75, aiLevel: 7, tiktokUser: 'ps4easytool', galaxyTheme: '', galaxyThemeAuto: false, adhkarMode: '', blurLevel: 70, blurNames: [], galaxyRev: 0, tasbihOn: true, tasbihTarget: 33, tasbihResetRev: 0 },
  seq: 0,
  lastRosterKey: '',
  roster: [],
  userStats: {},
};

/* اسم مستخدم تيك توك محفوظ دائماً — يتغير فقط بلصق اسم جديد والاتصال */
const BRIDGE_SETTINGS_FILE = path.join(__dirname, 'bridge-settings.json');

function loadSavedUser() {
  try {
    const j = JSON.parse(fs.readFileSync(BRIDGE_SETTINGS_FILE, 'utf8'));
    if (j && typeof j.tiktokUser === 'string' && j.tiktokUser.trim()) {
      return j.tiktokUser.trim().replace(/^@/, '');
    }
  } catch (e) { /* ignore */ }
  return '';
}

function saveUser(user) {
  const u = String(user || '').trim().replace(/^@/, '');
  if (!u) return;
  store.settings.tiktokUser = u;
  try { fs.writeFileSync(BRIDGE_SETTINGS_FILE, JSON.stringify({ tiktokUser: u }, null, 2)); } catch (e) { /* ignore */ }
}

const savedUser = loadSavedUser();
if (savedUser) store.settings.tiktokUser = savedUser;

/* إعدادات Galaxy Pro المحفوظة (ثيم/أذكار/بلور) تُحمَّل من config عند الإقلاع وتُبث للطبقات عبر SSE */
try {
  const gc = readConfig();
  if (gc && typeof gc.galaxyTheme === 'string') store.settings.galaxyTheme = gc.galaxyTheme.slice(0, 24);
  if (gc && 'galaxyThemeAuto' in gc) store.settings.galaxyThemeAuto = !!gc.galaxyThemeAuto;
  if (gc && ['general', 'morning', 'evening', 'auto'].includes(gc.adhkarMode)) store.settings.adhkarMode = gc.adhkarMode;
  if (gc && isFinite(Number(gc.blurLevel))) store.settings.blurLevel = Math.max(0, Math.min(100, Math.round(Number(gc.blurLevel))));
  if (gc && Array.isArray(gc.blurNames)) store.settings.blurNames = gc.blurNames.slice(0, 100).map((x) => String(x).slice(0, 60));
  if (gc && isFinite(Number(gc.galaxyRev))) store.settings.galaxyRev = Number(gc.galaxyRev);
  if (gc && 'tasbihOn' in gc) store.settings.tasbihOn = !!gc.tasbihOn;
  if (gc && [33, 99].includes(Number(gc.tasbihTarget))) store.settings.tasbihTarget = Number(gc.tasbihTarget);
  if (gc && isFinite(Number(gc.tasbihResetRev))) store.settings.tasbihResetRev = Number(gc.tasbihResetRev);
} catch (e) { /* ignore */ }

let engineChild = null;

/* =========================================================
   SSE hub
   ========================================================= */
const sse = new Set();

function emit(type, data) {
  const payload = `data: ${JSON.stringify({ type, ...data })}\n\n`;
  for (const res of sse) {
    try { res.write(payload); } catch (e) { sse.delete(res); }
  }
}

function snapshot() {
  return {
    engine: store.engine,
    live: store.live,
    stats: store.stats,
    settings: store.settings,
    tiktok: { ...tiktok.getState(), user: tiktok.getState().user || store.settings.tiktokUser || '' },
    leaders: leadersOf(),
    roster: store.roster,
  };
}

/* =========================================================
   file helpers
   ========================================================= */
function readJSON(file) {
  let raw;
  try { raw = fs.readFileSync(file, 'utf8'); } catch (e) { return null; }
  raw = raw.replace(/^\uFEFF/, '');
  try { return JSON.parse(raw); } catch (e) { return null; }
}

function writeJSONAtomic(file, obj) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj), 'utf8');
  try {
    fs.renameSync(tmp, file);
  } catch (e) {
    fs.writeFileSync(file, JSON.stringify(obj), 'utf8');
    try { fs.unlinkSync(tmp); } catch (_) {}
  }
}

function readConfig() {
  return readJSON(P.config) || {};
}

function saveConfig(patch) {
  const cfg = Object.assign(
    {
      autoStart: true, p1: '', roundsToWin: 1, roundTime: 75, aiLevel: 7,
      shuffle: true, restartOnLoss: true, cycleDelay: 2.0,
      maxInboxPerTick: 4, pollEvery: 6, healCap: 0,
      stage: 'stages/stage0-720.def',
    },
    readConfig(),
    patch || {}
  );
  writeJSONAtomic(P.config, cfg);
  return cfg;
}

/* =========================================================
   game inbox (commands to Lua)
   ========================================================= */
let inboxQueue = [];

function pushCommand(cmd) {
  store.seq += 1;
  inboxQueue.push(Object.assign({ id: store.seq }, cmd));
  if (inboxQueue.length > 40) inboxQueue = inboxQueue.slice(-40);
  writeInbox();
}

function writeInbox() {
  if (!fs.existsSync(MOD)) return;
  writeJSONAtomic(P.inbox, { seq: Date.now(), events: inboxQueue });
}

function resetInbox() {
  inboxQueue = [];
  writeInbox();
}

/* =========================================================
   engine control
   ========================================================= */
function enginePids() {
  try {
    const { execSync } = require('child_process');
    const out = execSync('tasklist /FI "IMAGENAME eq Ikemen_GO.exe" /FO CSV /NH', {
      windowsHide: true, encoding: 'utf8',
    });
    return out
      .split(/\r?\n/)
      .map((l) => l.match(/^"Ikemen_GO\.exe","(\d+)"/i))
      .filter(Boolean)
      .map((m) => Number(m[1]));
  } catch (e) {
    return [];
  }
}

function refreshEngineState() {
  const pids = enginePids();
  const prevRunning = !!store.engine.running;
  const prevPid = store.engine.pid || null;
  store.engine.running = pids.length > 0;
  store.engine.pid = pids[0] || null;
  /* إبلاغ العارض مباشرة عند أي تغيّر فعلي (مهم بعد إعادة التشغيل التلقائي) */
  if (prevRunning !== store.engine.running || prevPid !== store.engine.pid) {
    emit('engine', store.engine);
  }
  return store.engine;
}

function sleepSync(ms) {
  try { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }
  catch (e) { const t = Date.now(); while (Date.now() - t < ms) { /* spin */ } }
}

let intentionalStop = false;
let crashTimes = [];
let restartTimer = null;

function startEngine(opts = {}) {
  stopEngine();
  intentionalStop = false;
  if (restartTimer) { clearTimeout(restartTimer); restartTimer = null; }

  // انتظر خروج النسخة القديمة فعلياً قبل تشغيل نسخة جديدة
  const t0 = Date.now();
  while (enginePids().length && Date.now() - t0 < 6000) sleepSync(120);

  const rounds = Math.max(1, Math.min(2, Number(opts.rounds || store.settings.rounds) || 1));
  const champion = String(opts.champion || store.settings.champion || '');
  const aiLevel = Math.max(1, Math.min(8, Number(opts.aiLevel || store.settings.aiLevel) || 7));

  store.settings.rounds = rounds;
  store.settings.champion = champion;
  store.settings.aiLevel = aiLevel;

  saveConfig({
    autoStart: true,
    p1: champion,
    roundsToWin: rounds,
    aiLevel,
  });

  resetInbox();
  fs.rmSync(P.roster, { force: true });

  const child = spawn(EXE, ['-windowed', '-width', '960', '-height', '540'], {
    cwd: IKE,
    detached: false,
    stdio: 'ignore',
    windowsHide: false,
  });
  engineChild = child;
  child.on('exit', (code) => {
    if (engineChild !== child) return; // خروج نسخة قديمة مستبدَلة — تجاهل
    engineChild = null;
    refreshEngineState();
    emit('engine', store.engine);
    if (intentionalStop) return;
    if (code === 0) {
      // إغلاق يدوي من المستخدم (زر X) — لا تعيد التشغيل أبداً
      emit('log', { text: 'أُغلقت اللعبة يدوياً — لن تُعاد تلقائياً' });
      return;
    }
    // Watchdog: إعادة تشغيل تلقائي عند الانهيار (بحد أقصى 3 مرات في دقيقتين)
    const now = Date.now();
    crashTimes = crashTimes.filter((t) => now - t < 120000);
    crashTimes.push(now);
    if (crashTimes.length >= 4) {
      emit('log', { text: 'توقفت اللعبة مرات متتالية — أُوقفت إعادة التشغيل التلقائي' });
      return;
    }
    emit('log', { text: 'انهارت اللعبة — إعادة تشغيل تلقائي بعد 4 ثوانٍ' });
    restartTimer = setTimeout(() => { if (!intentionalStop) startEngine(); }, 4000);
  });
  child.on('error', (err) => {
    emit('log', { text: 'فشل تشغيل اللعبة: ' + err.message });
  });

  store.engine.startedAt = Date.now();
  setTimeout(refreshEngineState, 1200);
  emit('engine', store.engine);
  emit('settings', store.settings);
  return store.engine;
}

function stopEngine() {
  intentionalStop = true;
  if (restartTimer) { clearTimeout(restartTimer); restartTimer = null; }
  const pids = enginePids();
  for (const pid of pids) {
    try {
      spawn('taskkill', ['/PID', String(pid), '/F', '/T'], { windowsHide: true });
    } catch (e) { /* ignore */ }
  }
  if (engineChild) {
    try { engineChild.kill(); } catch (e) { /* ignore */ }
    engineChild = null;
  }
  store.engine.running = false;
  store.engine.pid = null;
  emit('engine', store.engine);
}

/* =========================================================
   roster / characters
   ========================================================= */
function parseRosterFile() {
  if (!fs.existsSync(P.roster)) return [];
  const txt = fs.readFileSync(P.roster, 'utf8');
  const out = [];
  for (const line of txt.split(/\r?\n/)) {
    const m = line.match(/^(?:champion:\s*)?(?:\d+\.\s*)?(.+?)\s*\((.*)\)\s*$/);
    if (m) out.push({ ref: m[1], name: (m[2] || m[1]).trim() });
  }
  return out;
}

function parseSelectDef() {
  const file = path.join(IKE, 'data', 'select.def');
  if (!fs.existsSync(file)) return [];
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  let inChars = false;
  const out = [];
  for (const line of lines) {
    const t = line.trim();
    if (/^\[characters\]/i.test(t)) { inChars = true; continue; }
    if (/^\[/.test(t)) { inChars = false; continue; }
    if (!inChars || !t || t.startsWith(';')) continue;
    const ref = t.split(',')[0].trim();
    if (!ref) continue;
    out.push({ ref, name: ref });
  }
  return out;
}

function refreshRoster() {
  const roster = parseRosterFile();
  const list = roster.length ? roster : parseSelectDef();
  const key = JSON.stringify(list);
  if (key !== store.lastRosterKey) {
    store.lastRosterKey = key;
    store.roster = list;
    emit('roster', { roster: list });
  }
  return list;
}

/* =========================================================
   state polling
   ========================================================= */
let lastStateRaw = '';
let lastUnstickAt = 0;

function pollState() {
  let s = null;
  try {
    const raw = fs.readFileSync(P.state, 'utf8');
    if (raw === lastStateRaw) return;
    s = JSON.parse(raw);
    lastStateRaw = raw;
  } catch (e) {
    return;
  }
  if (!s || typeof s !== 'object') return;

  const live = store.live;
  live.phase = s.phase || live.phase;
  live.champion = s.p1 || live.champion;
  live.championName = s.p1name || live.championName;
  live.opponent = s.p2 || live.opponent;
  live.opponentName = s.p2name || live.opponentName;
  live.match = Number(s.match) || 0;
  live.index = Number(s.index) || 0;
  live.total = Number(s.total) || 0;
  live.wins = Number(s.wins) || 0;
  live.losses = Number(s.losses) || 0;
  live.life1 = Number(s.life1) || 0;
  live.lifeMax1 = Number(s.lifeMax1) || 1;
  live.life2 = Number(s.life2) || 0;
  live.lifeMax2 = Number(s.lifeMax2) || 1;
  live.power1 = Number(s.power1) || 0;
  live.powerMax1 = Number(s.powerMax1) || 1000;
  live.cycle = Number(s.cycle) || 0;
  live.winner = Number(s.winner) || 0;
  live.updatedAt = Date.now();

  emit('state', live);
}

/* =========================================================
   gifts -> game
   ========================================================= */
function comboTick() {
  if (store.stats.combo > 0 && Date.now() - store.stats.comboAt > 12000) {
    store.stats.combo = 0;
    emit('stats', store.stats);
  }
}

function effectLabel(diamonds, combo) {
  if (diamonds >= 500) return 'ضربة قاضية!';
  if (diamonds >= 150) return 'دوار + ضرر كبير';
  if (diamonds >= 50) return 'ضرر للخصم';
  if (diamonds >= 10) return 'طاقة + شفاء';
  return 'طاقة';
}

function giftEffects(diamonds, combo) {
  const mult = Math.min(3, 1 + Math.max(0, combo - 1) * 0.15);
  const evts = [];
  evts.push({ action: 'power', amount: Math.round(90 + diamonds * 12) });
  if (diamonds >= 10) evts.push({ action: 'heal', amount: Math.round(30 + diamonds * 1.2) });
  if (diamonds >= 50) evts.push({ action: 'damage', amount: Math.round((60 + diamonds * 0.8) * mult) });
  if (diamonds >= 150) {
    evts.push({ action: 'dizzy' });
    evts.push({ action: 'damage', amount: Math.round(220 * mult) });
  }
  if (diamonds >= 500) evts.push({ action: 'end' });
  return evts;
}

/* عدّادات لكل مستخدم + لوحة الأوائل (هدايا/تكبيس/مشاركة) */
function countUser(user, field, amount, avatar) {
  const name = String(user || 'متابع').trim();
  if (!name) return;
  const u = (store.userStats[name] ||= { user: name, avatar: '', diamonds: 0, gifts: 0, likes: 0, shares: 0 });
  if (avatar) u.avatar = avatar;
  u[field] = (u[field] || 0) + Math.max(0, Number(amount) || 0);
}

function leadersOf() {
  const all = Object.values(store.userStats);
  const top = (key) => all
    .filter((u) => u[key] > 0)
    .sort((a, b) => b[key] - a[key])
    .slice(0, 3)
    .map((u) => ({ user: u.user, avatar: u.avatar || '', value: u[key] }));
  return { gifts: top('diamonds'), likes: top('likes'), shares: top('shares') };
}

let leadersLastEmit = 0;
let leadersTimer = null;
function emitLeaders(force) {
  const now = Date.now();
  if (!force && now - leadersLastEmit < 1500) {
    if (!leadersTimer) leadersTimer = setTimeout(() => { leadersTimer = null; emitLeaders(true); }, 1600);
    return;
  }
  leadersLastEmit = now;
  emit('leaders', leadersOf());
}

function handleGift(g) {
  const st = store.stats;
  st.gifts += 1;
  st.diamonds += Math.max(0, g.diamonds | 0);
  if (Date.now() - st.comboAt < 12000) st.combo += 1;
  else st.combo = 1;
  st.comboAt = Date.now();
  st.maxCombo = Math.max(st.maxCombo, st.combo);

  countUser(g.user, 'diamonds', g.diamonds, g.avatar);
  countUser(g.user, 'gifts', 1, g.avatar);
  emitLeaders(true);

  const events = giftEffects(g.diamonds, st.combo);
  for (const e of events) pushCommand(e);

  const activity = {
    kind: 'gift',
    user: g.user,
    text: g.giftName,
    giftName: g.giftName,
    icon: g.icon,
    count: g.count,
    diamonds: g.diamonds,
    combo: st.combo,
    avatar: g.avatar || '',
    level: Number(g.level) || 0,
    fanLevel: Number(g.fanLevel) || 0,
    effect: effectLabel(g.diamonds, st.combo),
    at: Date.now(),
  };
  emit('activity', activity);
  emit('stats', st);
}

function injectTest(kind, opts = {}) {
  if (kind === 'gift') {
    const diamonds = Number(opts.diamonds) || 1;
    handleGift({
      user: opts.user || 'متفرج تجريبي',
      giftName: opts.giftName || (diamonds >= 150 ? 'Galaxy' : diamonds >= 50 ? 'Lion' : 'Rose'),
      icon: diamonds >= 150 ? '🌌' : diamonds >= 50 ? '🦁' : '🌹',
      count: Number(opts.count) || 1,
      diamonds,
      avatar: opts.avatar || '',
      level: Number(opts.level) || 0,
      fanLevel: Number(opts.fanLevel) || 0,
    });
  } else if (kind === 'comment') {
    emit('activity', {
      kind: 'comment', user: opts.user || 'متفرج', text: opts.text || 'يلا يا بطل 🔥', level: Number(opts.level) || 0, fanLevel: Number(opts.fanLevel) || 0, at: Date.now(),
    });
    store.stats.comments += 1;
  } else if (kind === 'join') {
    emit('activity', { kind: 'join', user: opts.user || 'ضيف جديد', avatar: opts.avatar || '', level: Number(opts.level) || 0, fanLevel: Number(opts.fanLevel) || 0, at: Date.now() });
    store.stats.joins += 1;
    countUser(opts.user || 'ضيف جديد', 'likes', 0, opts.avatar);
  } else if (kind === 'share') {
    emit('activity', { kind: 'share', user: opts.user || 'متابع', avatar: opts.avatar || '', level: Number(opts.level) || 0, fanLevel: Number(opts.fanLevel) || 0, at: Date.now() });
    store.stats.shares += 1;
    countUser(opts.user || 'متابع', 'shares', 1, opts.avatar);
    emitLeaders(true);
  } else if (kind === 'follow') {
    emit('activity', { kind: 'follow', user: opts.user || 'متابع', avatar: opts.avatar || '', level: Number(opts.level) || 0, fanLevel: Number(opts.fanLevel) || 0, at: Date.now() });
  } else if (kind === 'like') {
    emit('activity', { kind: 'like', user: opts.user || 'متابع', avatar: opts.avatar || '', level: Number(opts.level) || 0, fanLevel: Number(opts.fanLevel) || 0, count: Number(opts.count) || 15, at: Date.now() });
    store.stats.likes += Number(opts.count) || 15;
    countUser(opts.user || 'متابع', 'likes', Number(opts.count) || 15, opts.avatar);
    emitLeaders(false);
  }
  emit('stats', store.stats);
}

/* =========================================================
   static files
   ========================================================= */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
  '.m4s': 'video/iso.segment',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
};

/* تقديم ملف مع دعم Range (ضروري لتشغيل فيديو الخلفية وتكراره بسلاسة في Chromium) */
function serveFile(res, file, req) {
  const ext = path.extname(file).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const isHead = !!req && req.method === 'HEAD';
  fs.stat(file, (serr, st) => {
    if (serr || !st.isFile()) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
      res.end('not found');
      return;
    }
    const size = st.size;
    const base = {
      'content-type': type,
      'accept-ranges': 'bytes',
      'cache-control': 'no-store',
    };
    const range = req && req.headers.range;
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/.exec(String(range).trim());
      let start, end;
      if (m && (m[1] !== '' || m[2] !== '')) {
        if (m[1] === '') {
          const n = parseInt(m[2], 10);
          start = Math.max(0, size - n);
          end = size - 1;
        } else {
          start = parseInt(m[1], 10);
          end = m[2] === '' ? size - 1 : Math.min(size - 1, parseInt(m[2], 10));
        }
      }
      if (start === undefined || isNaN(start) || isNaN(end) || start > end || start >= size) {
        res.writeHead(416, { 'content-range': 'bytes */' + size, 'accept-ranges': 'bytes' });
        res.end();
        return;
      }
      res.writeHead(206, Object.assign({}, base, {
        'content-range': 'bytes ' + start + '-' + end + '/' + size,
        'content-length': end - start + 1,
      }));
      if (isHead) { res.end(); return; }
      const s = fs.createReadStream(file, { start, end });
      s.on('error', () => { try { res.destroy(); } catch (e) {} });
      s.pipe(res);
      return;
    }
    res.writeHead(200, Object.assign({}, base, { 'content-length': size }));
    if (isHead) { res.end(); return; }
    const s = fs.createReadStream(file);
    s.on('error', () => { try { res.destroy(); } catch (e) {} });
    s.pipe(res);
  });
}

function serveStatic(res, urlPath, req) {
  let rel = decodeURIComponent(urlPath).replace(/^\/+/, '');
  if (rel === '') rel = 'panel.html';
  const file = path.resolve(OVERLAY_DIR, rel);
  if (!file.startsWith(OVERLAY_DIR)) {
    res.writeHead(403); res.end('forbidden'); return;
  }
  serveFile(res, file, req);
}

/* =========================================================
   HTTP
   ========================================================= */
function json(res, code, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(body);
}

function bodyOf(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 1e6) req.destroy(); });
    req.on('end', () => {
      try { resolve(data ? JSON.parse(data) : {}); } catch (e) { resolve({}); }
    });
  });
}

/* =========================================================
   وكيل صور البروفايل (/api/avatar?u=...)
   - روابط صور تيك توك موقّعة وقصيرة العمر، وقد يرفضها متصفح OBS
     (أو تنتهي صلاحيتها) فتظهر الحرف الأول بدل الصورة
   - الجسر يجلب الصورة من الخادم ويعيد تقديمها من نفس الأصل (localhost)
     مع تخزين مؤقت في الذاكرة يتجاهل التوقيع المؤقت في الرابط
   - نطاقات مسموحة فقط (نطاقات CDN الخاصة بتيك توك) لمنع أي إساءة استخدام
   ========================================================= */
const AVATAR_HOST_RE = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.tiktokcdn(-[a-z0-9]+)?\.com$/i;
const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
const AVATAR_MAX_ENTRIES = 300;
const AVATAR_TTL_MS = 6 * 60 * 60 * 1000;
const avatarCache = new Map();    // مفتاح ثابت (المسار) -> { buf, type, at }
const avatarInflight = new Map(); // طلبات قيد الجلب لنفس الصورة

function isAllowedAvatarUrl(u) {
  try {
    const x = new URL(u);
    if (x.protocol !== 'https:') return false;
    if (x.port && x.port !== '443') return false;
    return AVATAR_HOST_RE.test(x.hostname);
  } catch (e) { return false; }
}

/* مفتاح التخزين = مسار الصورة فقط (يتجاهل النطاق والتوقيع المؤقت)
   حتى تكفي نسخة واحدة مخزّنة لكل مشترك مهما تغيّر الرابط الموقّع */
function avatarCacheKey(u) {
  try { return new URL(u).pathname; } catch (e) { return ''; }
}

function rememberAvatar(key, entry) {
  avatarCache.delete(key);
  avatarCache.set(key, entry);
  while (avatarCache.size > AVATAR_MAX_ENTRIES) {
    avatarCache.delete(avatarCache.keys().next().value);
  }
}

async function fetchAvatarOnce(u, withReferer) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 9000);
  try {
    const headers = {
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Safari/537.36',
      'accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
    };
    if (withReferer) headers.referer = 'https://www.tiktok.com/';
    const r = await fetch(u, { redirect: 'follow', signal: ctl.signal, headers });
    if (!r.ok) return null;
    const type = String(r.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!/^image\/(webp|jpeg|jpg|png|gif|avif)$/.test(type)) return null;
    const declared = Number(r.headers.get('content-length') || 0);
    if (declared > AVATAR_MAX_BYTES) return null;
    const buf = Buffer.from(await r.arrayBuffer());
    if (!buf.length || buf.length > AVATAR_MAX_BYTES) return null;
    return { buf, type };
  } catch (e) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/* محاولتان: مع Referer ثم بدونه (بعض الطلبات تفشل عابراً من CDN) */
async function fetchAvatarUpstream(u) {
  const first = await fetchAvatarOnce(u, true);
  if (first) return first;
  await new Promise((r) => setTimeout(r, 150));
  return fetchAvatarOnce(u, false);
}

async function serveAvatar(req, res, rawUrl) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('method not allowed');
    return;
  }
  const u = String(rawUrl || '').trim();
  if (!isAllowedAvatarUrl(u)) {
    res.writeHead(400, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
    res.end('bad avatar url');
    return;
  }
  const key = avatarCacheKey(u);
  const hit = key ? avatarCache.get(key) : null;
  if (hit && Date.now() - hit.at < AVATAR_TTL_MS) {
    res.writeHead(200, {
      'content-type': hit.type,
      'content-length': hit.buf.length,
      'cache-control': 'public, max-age=86400, immutable',
      'x-avatar-cache': 'hit',
    });
    res.end(req.method === 'HEAD' ? undefined : hit.buf);
    return;
  }
  let job = avatarInflight.get(key);
  if (!job) {
    job = fetchAvatarUpstream(u).finally(() => avatarInflight.delete(key));
    avatarInflight.set(key, job);
  }
  const got = await job;
  if (!got) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
    res.end('avatar unavailable');
    return;
  }
  if (key) rememberAvatar(key, { buf: got.buf, type: got.type, at: Date.now() });
  res.writeHead(200, {
    'content-type': got.type,
    'content-length': got.buf.length,
    'cache-control': 'public, max-age=86400',
    'x-avatar-cache': 'miss',
  });
  res.end(req.method === 'HEAD' ? undefined : got.buf);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const p = url.pathname;
  res.setHeader('Access-Control-Allow-Origin', '*');

  /* ---- SSE ---- */
  if (p === '/events') {
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    });
    res.write('retry: 2500\n\n');
    res.write(`data: ${JSON.stringify({ type: 'snapshot', ...snapshot() })}\n\n`);
    sse.add(res);
    req.on('close', () => sse.delete(res));
    return;
  }

  /* ---- صفحة الذِّكر المستقلة ---- */
  if (p === '/dhikr') return serveFile(res, path.join(OVERLAY_DIR, 'dhikr.html'));

  /* ---- صفحة ويلكم لايف المستقلة (رولات المتابعين) ---- */
  if (p === '/welcome') return serveFile(res, path.join(OVERLAY_DIR, 'welcome.html'));

  /* ---- جزيرة الناجي التفاعلية ---- */
  if (p === '/island') return serveFile(res, path.join(OVERLAY_DIR, 'island.html'));

  /* ---- ذكر ٢ (نسخة مستقلة قيد التعديل) ---- */
  if (p === '/dhikr2') return serveFile(res, path.join(OVERLAY_DIR, 'dhikr2.html'));

  /* ---- ذِكْر ٣ — مِحْرابُ النُّور (مشروع مستقل: خلفية فيديو قابلة للتبديل + أعلى الثلثين) ---- */
  if (p === '/dhikr3') return serveFile(res, path.join(OVERLAY_DIR, 'dhikr3.html'));

  /* ---- ذِكْر ٤ (نسخة مستقلة من الذِّكر الأول + صورة البث الحرة الموضع والحجم) ---- */
  if (p === '/dhikr4') return serveFile(res, path.join(OVERLAY_DIR, 'dhikr4.html'));

  /* ---- ذكر ٥ (نسخة من ذكر ٤ + سطر لغات العالم: صوت يأخذك حيث السلام والطمأنينة والراحة والسكون) ---- */
  if (p === '/dhikr5') return serveFile(res, path.join(OVERLAY_DIR, 'dhikr5.html'));

  /* ---- طابعة الأذكار (مشهد OBS مستقل) ---- */
  if (p === '/printer') return serveFile(res, path.join(OVERLAY_DIR, 'printer.html'));

  /* ---- طابعة الأذكار 2: حفر ليزري عصري (لا يغيّر الطابعة الأولى) ---- */
  if (p === '/printer2') return serveFile(res, path.join(OVERLAY_DIR, 'printer2.html'));

  /* ---- طابعة الأبطال (بلا أذكار — بطاقات أبطال اللعبة) ---- */
  if (p === '/printer3') return serveFile(res, path.join(OVERLAY_DIR, 'printer3.html'));

  /* ---- أرورا (نسخة جديدة مستقلة من الطابعة الخاصة للعمل والتطوير عليها) ---- */
  if (p === '/aurora') return serveFile(res, path.join(OVERLAY_DIR, 'aurora.html'));

  /* ---- أرورا ٢ (نسخة ثالثة: بلا إطار للصورة + صورة بلا اسم بحركات دخول + خلفية موجة) ---- */
  if (p === '/aurora2') return serveFile(res, path.join(OVERLAY_DIR, 'aurora2.html'));

  /* ---- أرورا ٣ (المسرح السينمائي: لوحة عريضة تحت كشّاف ضوئي — أسلوب عرض جديد كليًا) ---- */
  if (p === '/aurora3') return serveFile(res, path.join(OVERLAY_DIR, 'aurora3.html'));

  /* ---- أرورا ٤ (الشاشة المفتوحة: بلا صندوق — اسم عائم + صورة بحلقة ضوء + شريط حدث صغير + موجة زمنية) ---- */
  if (p === '/aurora4') return serveFile(res, path.join(OVERLAY_DIR, 'aurora4.html'));

  /* ---- طابعة خاصة (نسخة من الطابعة ٢: ٤ ثوانٍ لكل حدث + ملاءمة الخط + أحداث جانبية بلا صناديق) ---- */
  if (p === '/printerS') return serveFile(res, path.join(OVERLAY_DIR, 'printerS.html'));

  /* ---- لوحة الدول (نسخة من الطابعة الخاصة: التعليق بالدولة/العلم يسجّل صاحبه والعمود الأيسر لوحة ترتيب بالأعلام) ---- */
  if (p === '/countries') return serveFile(res, path.join(OVERLAY_DIR, 'countries.html'));
  if (p === '/galaxypro') return serveFile(res, path.join(OVERLAY_DIR, 'galaxypro.html'));

  /* ---- لوحة تحكم الويب (حالة الجسر/تيك توك + ثيمات + معاينة حية) ---- */
  if (p === '/control') return serveFile(res, path.join(OVERLAY_DIR, 'control.html'));

  /* ---- صناديق المصير (لعبة توقعات الجمهور — فكرة مستقلة) ---- */
  if (p === '/mystery') return serveFile(res, path.join(OVERLAY_DIR, 'mystery.html'));

  /* ---- مسابقة التاريخ الإسلامي (سؤال و3 إجابات) ---- */
  if (p === '/quiz') return serveFile(res, path.join(OVERLAY_DIR, 'quiz.html'));

  /* ---- API ---- */
  if (p === '/api/status') {
    refreshEngineState();
    return json(res, 200, snapshot());
  }

  /* ---- وكيل صور البروفايل (صور تيك توك الموقّعة) ---- */
  if (p === '/api/avatar') {
    await serveAvatar(req, res, url.searchParams.get('u'));
    return;
  }

  if (p === '/api/chars') {
    return json(res, 200, { roster: refreshRoster() });
  }

  if (p === '/api/engine/start' && req.method === 'POST') {
    const body = await bodyOf(req);
    const eng = startEngine(body);
    return json(res, 200, { ok: true, engine: eng });
  }

  if (p === '/api/engine/stop' && req.method === 'POST') {
    stopEngine();
    return json(res, 200, { ok: true });
  }

  if (p === '/api/engine/restart' && req.method === 'POST') {
    const body = await bodyOf(req);
    const eng = startEngine(body);
    return json(res, 200, { ok: true, engine: eng });
  }

  if (p === '/api/settings' && req.method === 'GET') {
    return json(res, 200, { ok: true, settings: store.settings });
  }

  if (p === '/api/settings' && req.method === 'POST') {
    const body = await bodyOf(req);
    if (body.champion !== undefined) store.settings.champion = String(body.champion);
    if (body.rounds !== undefined) store.settings.rounds = Math.max(1, Math.min(2, Number(body.rounds) || 1));
    if (body.aiLevel !== undefined) store.settings.aiLevel = Math.max(1, Math.min(8, Number(body.aiLevel) || 7));
    saveConfig({ p1: store.settings.champion, roundsToWin: store.settings.rounds, aiLevel: store.settings.aiLevel });
    /* إعدادات Galaxy Pro (لوحة الويب): تُحفظ وتُبث فورًا لكل الطبقات المتصلة */
    let galaxyTouched = false;
    if (typeof body.galaxyTheme === 'string' && /^[a-z][a-z-]{1,23}$/.test(body.galaxyTheme)) { store.settings.galaxyTheme = body.galaxyTheme; galaxyTouched = true; }
    if (body.galaxyThemeAuto !== undefined) { store.settings.galaxyThemeAuto = !!body.galaxyThemeAuto; galaxyTouched = true; }
    if (['general', 'morning', 'evening', 'auto'].includes(body.adhkarMode)) { store.settings.adhkarMode = body.adhkarMode; galaxyTouched = true; }
    if (body.blurLevel !== undefined && isFinite(Number(body.blurLevel))) { store.settings.blurLevel = Math.max(0, Math.min(100, Math.round(Number(body.blurLevel)))); galaxyTouched = true; }
    if (Array.isArray(body.blurNames)) { store.settings.blurNames = body.blurNames.slice(0, 100).map((x) => String(x).trim().slice(0, 60)).filter(Boolean); galaxyTouched = true; }
    if (body.tasbihOn !== undefined) { store.settings.tasbihOn = !!body.tasbihOn; galaxyTouched = true; }
    if ([33, 99].includes(Number(body.tasbihTarget))) { store.settings.tasbihTarget = Number(body.tasbihTarget); galaxyTouched = true; }
    if (isFinite(Number(body.tasbihResetRev)) && Number(body.tasbihResetRev) > 0) { store.settings.tasbihResetRev = Number(body.tasbihResetRev); galaxyTouched = true; }
    if (galaxyTouched) {
      store.settings.galaxyRev = Date.now();
      saveConfig({ galaxyTheme: store.settings.galaxyTheme, galaxyThemeAuto: store.settings.galaxyThemeAuto, adhkarMode: store.settings.adhkarMode, blurLevel: store.settings.blurLevel, blurNames: store.settings.blurNames, galaxyRev: store.settings.galaxyRev, tasbihOn: store.settings.tasbihOn, tasbihTarget: store.settings.tasbihTarget, tasbihResetRev: store.settings.tasbihResetRev });
    }
    emit('settings', store.settings);
    return json(res, 200, { ok: true, settings: store.settings });
  }

  if (p === '/api/stats/reset' && req.method === 'POST') {
    store.stats.diamonds = 0;
    store.stats.gifts = 0;
    store.stats.combo = 0;
    store.stats.maxCombo = 0;
    store.stats.comments = 0;
    store.stats.joins = 0;
    store.stats.shares = 0;
    store.stats.likes = 0;
    store.stats.startedAt = Date.now();
    store.userStats = {};
    emit('stats', store.stats);
    emitLeaders(true);
    return json(res, 200, { ok: true, stats: store.stats });
  }

  if (p === '/api/goal' && req.method === 'POST') {
    const body = await bodyOf(req);
    store.stats.goal = Math.max(1, Number(body.goal) || 1000);
    return json(res, 200, { ok: true, goal: store.stats.goal });
  }

  if (p === '/api/tiktok/connect' && req.method === 'POST') {
    const body = await bodyOf(req);
    const reqUser = String(body.user || '').trim().replace(/^@/, '');
    if (body.ephemeral === true) {
      /* مصدر بث مؤقت (قناة أخرى مباشرة للمعاينة/العرض) دون تغيير الاسم المحفوظ */
      ttSourceUser = reqUser;
    } else {
      ttSourceUser = '';
      saveUser(reqUser);
    }
    ttManualStop = false;
    ttReconnectDelay = 5000;
    if (ttReconnectTimer) { clearTimeout(ttReconnectTimer); ttReconnectTimer = null; }
    tiktok.connect(reqUser, ttCallbacks()).then((s) => emit('tiktok', s));
    return json(res, 200, { ok: true, savedUser: store.settings.tiktokUser, source: ttSourceUser || store.settings.tiktokUser });
  }

  if (p === '/api/tiktok/disconnect' && req.method === 'POST') {
    ttManualStop = true;
    ttSourceUser = '';
    if (ttReconnectTimer) { clearTimeout(ttReconnectTimer); ttReconnectTimer = null; }
    tiktok.disconnect().then(() => emit('tiktok', tiktok.getState()));
    return json(res, 200, { ok: true });
  }

  if (p === '/api/test' && req.method === 'POST') {
    const body = await bodyOf(req);
    injectTest(body.kind, body);
    return json(res, 200, { ok: true });
  }

  /* ---- أوامر لوحة التحكم الويب: تُبث لكل العروض المتصلة عبر SSE ---- */
  if (p === '/api/control' && req.method === 'POST') {
    const body = await bodyOf(req);
    const cmd = String(body.cmd || '');
    if (cmd) emit('control', { cmd: cmd, value: body.value });
    return json(res, 200, { ok: true, cmd: cmd });
  }

  if (p === '/api/debug') {
    let txt = '';
    try { txt = fs.readFileSync(P.debug, 'utf8').split(/\r?\n/).slice(-30).join('\n'); } catch (e) {}
    return json(res, 200, { debug: txt, config: readConfig() });
  }

  /* ---- routes ---- */
  if (p === '/live' || p === '/live/') {
    return serveFile(res, path.join(OVERLAY_DIR, 'index.html'));
  }
  if (p === '/preview') {
    res.writeHead(302, { location: '/live?demo=1' });
    return res.end();
  }
  if (p === '/panel' || p === '/') {
    return serveFile(res, path.join(OVERLAY_DIR, 'panel.html'));
  }

  /* ---- static ---- */
  return serveStatic(res, p, req);
});

/* إعادة اتصال تلقائية بتيك توك: تبدأ عند بث المستخدم وتستمر بتباعد تدريجي */
let ttManualStop = false;
let ttSourceUser = ''; // مصدر بث مؤقت (ephemeral) لا يُحفظ في الإعدادات
let ttReconnectTimer = null;
let ttReconnectDelay = 5000;
let lastTtLog = '';

function ttTargetUser() {
  return ttSourceUser || store.settings.tiktokUser || '';
}

function ttScheduleReconnect() {
  if (ttManualStop || ttReconnectTimer) return;
  if (!ttTargetUser()) return;
  ttReconnectTimer = setTimeout(async () => {
    ttReconnectTimer = null;
    if (ttManualStop) return;
    const st = tiktok.getState();
    if (st.connected || st.connecting) return;
    const target = ttTargetUser();
    if (!target) return;
    let ok = false;
    try {
      const s = await tiktok.connect(target, ttCallbacks());
      emit('tiktok', s);
      ok = !!(s && s.connected);
    } catch (e) { ok = false; }
    if (ok) { ttReconnectDelay = 5000; return; }
    ttReconnectDelay = Math.min(15000, Math.round(ttReconnectDelay * 1.4));
    ttScheduleReconnect();
  }, ttReconnectDelay);
}

function ttCallbacks() {
  return {
    onEvent: (type, payload) => {
      const extra = payload && (payload.text || payload.giftName) ? (' - ' + (payload.text || payload.giftName)) : '';
      const lvExtra = payload && payload.level ? (' Lv' + payload.level + (payload.fanLevel ? '/Fan' + payload.fanLevel : '')) : '';
      console.log('[tiktok]', type, (payload && payload.user) || '', extra, lvExtra);
      if (type === 'comment') { store.stats.comments += 1; }
      if (type === 'join') { store.stats.joins += 1; countUser(payload.user, 'likes', 0, payload.avatar); }
      if (type === 'share') { store.stats.shares += 1; countUser(payload.user, 'shares', 1, payload.avatar); emitLeaders(true); }
      if (type === 'like') { store.stats.likes += payload.count || 0; countUser(payload.user, 'likes', payload.count || 1, payload.avatar); emitLeaders(false); }
      emit('activity', Object.assign({ kind: type, at: Date.now() }, payload));
      emit('stats', store.stats);
    },
    onGift: (g) => handleGift(g),
    onStatus: (s) => {
      emit('tiktok', s);
      const key = `${!!s.connected}|${!!s.connecting}|${s.error || ''}`;
      if (key !== lastTtLog) { lastTtLog = key; console.log('[tiktok-status]', key, s.user || ''); }
      if (s && s.connected) {
        ttReconnectDelay = 5000;
        if (ttReconnectTimer) { clearTimeout(ttReconnectTimer); ttReconnectTimer = null; }
      } else if (s && !s.connecting) {
        ttScheduleReconnect();
      }
    },
  };
}

/* =========================================================
   boot
   ========================================================= */
server.listen(PORT, () => {
  refreshEngineState();
  refreshRoster();
  saveConfig({});
  // اتصال تلقائي باسم المستخدم المحفوظ (يظهر في اللوحة دائماً)
  const bootUser = store.settings.tiktokUser;
  if (bootUser) {
    setTimeout(() => {
      try {
        const pr = tiktok.connect(bootUser, ttCallbacks());
        if (pr && pr.then) pr.then((s) => emit('tiktok', s)).catch(() => {});
      } catch (e) { /* ignore */ }
    }, 1500);
  }
  console.log('');
  console.log('  ╔══════════════════════════════════════════════╗');
  console.log('  ║   ISLAM ARENA — جسر البث                     ║');
  console.log('  ╚══════════════════════════════════════════════╝');
  console.log('');
  console.log(`  لوحة التحكم : http://localhost:${PORT}/panel`);
  console.log(`  العارض OBS  : http://localhost:${PORT}/live?obs=1`);
  console.log('');
});

setInterval(() => {
  pollState();
  refreshEngineState();
  if (store.engine.running && Date.now() - store.live.updatedAt > 3000) {
    emit('state', store.live);
  }
  // Watchdog شاشة الانتظار (SKIP MOVIE?): إذا تجمّدت الحالة أثناء القتال
  // أكثر من 20 ثانية، أرسل LEFT+ENTER لنافذة اللعبة لتخطي الشاشة تلقائياً.
  const staleMs = Date.now() - (store.live.updatedAt || 0);
  if (store.engine.running && store.live.phase === 'fight' && staleMs > 20000 && Date.now() - lastUnstickAt > 30000) {
    lastUnstickAt = Date.now();
    emit('log', { text: 'توقفت اللعبة عند شاشة انتظار — إرسال تخطي تلقائي' });
    const pid = Number(store.engine.pid) || 0;
    if (pid) {
      // keybd_event مباشر (SendKeys لا تصل لألعاب SDL): LEFT لاختيار YES ثم ENTER للتأكيد
      const ps = `Add-Type -TypeDefinition 'using System;using System.Runtime.InteropServices;public class K{[DllImport("user32.dll")]public static extern bool SetForegroundWindow(IntPtr h);[DllImport("user32.dll")]public static extern bool BringWindowToTop(IntPtr h);[DllImport("user32.dll")]public static extern IntPtr GetForegroundWindow();[DllImport("user32.dll")]public static extern uint GetWindowThreadProcessId(IntPtr h,IntPtr p);[DllImport("user32.dll")]public static extern bool AttachThreadInput(uint a,uint b,bool f);[DllImport("kernel32.dll")]public static extern uint GetCurrentThreadId();[DllImport("user32.dll")]public static extern void keybd_event(byte vk,byte sc,uint f,IntPtr e);public static void Go(IntPtr h){IntPtr fg=GetForegroundWindow();uint t=GetWindowThreadProcessId(fg,IntPtr.Zero);uint me=GetCurrentThreadId();bool at=(t!=me)&&AttachThreadInput(me,t,true);SetForegroundWindow(h);BringWindowToTop(h);if(at)AttachThreadInput(me,t,false);System.Threading.Thread.Sleep(400);keybd_event(0x25,0,0,IntPtr.Zero);keybd_event(0x25,0,2,IntPtr.Zero);System.Threading.Thread.Sleep(400);keybd_event(0x0D,0,0,IntPtr.Zero);keybd_event(0x0D,0,2,IntPtr.Zero);}}'; $p=Get-Process -Id ${pid} -ErrorAction SilentlyContinue; if($p){[K]::Go($p.MainWindowHandle)}`;
      try {
        const u = spawn('powershell', ['-WindowStyle', 'Hidden', '-ExecutionPolicy', 'Bypass', '-Command', ps], { windowsHide: true });
        u.on('error', () => { /* ignore */ });
      } catch (e) { /* ignore */ }
    }
  }
}, 400);

setInterval(refreshRoster, 4000);
setInterval(comboTick, 500);
setInterval(() => {
  for (const res of sse) {
    try { res.write(': ping\n\n'); } catch (e) { sse.delete(res); }
  }
}, 15000);

process.on('SIGINT', () => { stopEngine(); process.exit(0); });
process.on('SIGTERM', () => { stopEngine(); process.exit(0); });
