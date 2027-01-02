/* =========================================================
   طابعة الأذكار — منطق المشهد
   - بطاقات الهدايا تخرج من فتحة الطابعة (خطوات تغذية) وتستقر في رزمة
   - إيصال أحداث مستمر: انضمام/متابعة/مشاركة/إعجاب مجمّع/تعليقات/هدايا
   - متصل بجسر البث عبر SSE (http://localhost:8080/events)
   ========================================================= */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const pile = $('pile');
  const printer = $('printer');
  const scene = $('scene');
  if (scene) scene.classList.add('cam');
  const tapeLines = $('tapeLines');
  const dust = $('dust');
  const scrStatus = $('scrStatus');
  const scrGifts = $('scrGifts');
  const scrDiamonds = $('scrDiamonds');
  const ledLabel = $('ledLabel');
  const led = $('led');

  const params = new URLSearchParams(location.search);
  const DEMO = params.has('demo');
  const SIMULATE = params.has('simulate');   // خيار المحاكاة: أحداث متنوعة بأسماء وصور حقيقية (?simulate=1)

  /* ---------------- ثيمات الألوان الخمس (تُحفظ محليًا، ويمكن تثبيتها بـ ?theme=blue مثلًا للبث) ---------------- */
  const THEMES = ['emerald', 'crimson', 'sakura', 'blue', 'garden', 'royal', 'desert-night', 'purple', 'rose', 'ocean', 'amber', 'snow', 'velvet', 'midnight', 'desert', 'forest', 'pearl', 'neon', 'cyberpunk', 'winter', 'aurora', 'peach', 'mint', 'lavender'];
  const THEME_KEY = 'galaxypro-theme-v1';
  const themeDotsEl = $('themeDots');
  function paintThemeDots() {
    if (!scene || !themeDotsEl) return;
    themeDotsEl.querySelectorAll('.theme-dot').forEach((d) => d.classList.toggle('active', d.dataset.setTheme === scene.dataset.theme));
  }
  function applyTheme(name, save) {
    if (THEMES.indexOf(name) < 0) name = 'emerald';
    if (scene) scene.dataset.theme = name;
    if (save !== false) { try { localStorage.setItem(THEME_KEY, name); } catch (e) {} }
    paintThemeDots();
    if (typeof updateThemeFloat === 'function') updateThemeFloat(name);
    return name;
  }
  /* زخرفة عشوائية متغيرة: نمط/كثافة/شفافية/زاوية/ميدالية ومدة كلها عشوائية (كسر بصمة التكرار) */
  function geoRandomize() {
    const el = $('geoDecor'), dust = $('geoDust');
    if (!el) return;
    const pats = ['pat-diamond', 'pat-dots', 'pat-waves', 'pat-tiles', 'pat-none'];
    const pat = pats[(Math.random() * pats.length) | 0];
    const sp = 34 + Math.random() * 42;
    el.className = 'geo-decor ' + pat + (Math.random() < 0.45 ? ' no-medal' : '');
    el.style.backgroundSize = pat === 'pat-dots' ? (sp + 14) + 'px ' + (sp + 14) + 'px'
      : pat === 'pat-waves' ? (sp * 2.4) + 'px ' + (sp * 0.95) + 'px'
      : pat === 'pat-tiles' ? sp + 'px ' + sp + 'px'
      : (pat === 'pat-diamond' ? 'auto,auto,' + (sp * 2) + 'px ' + (sp * 2) + 'px' : '');
    el.style.opacity = (0.07 + Math.random() * 0.28).toFixed(2);
    el.style.transform = 'rotate(' + (Math.random() * 20 - 10).toFixed(1) + 'deg)';
    if (dust) {
      if (pat === 'pat-none') {
        dust.style.display = '';
        if (!dust.children.length) {
          for (let i = 0; i < 16; i++) {
            const sp2 = document.createElement('i');
            const sz = 4 + Math.random() * 9;
            sp2.style.width = sz + 'px'; sp2.style.height = sz + 'px';
            sp2.style.left = (Math.random() * 97) + '%';
            sp2.style.animationDuration = (11 + Math.random() * 12) + 's';
            sp2.style.animationDelay = (-Math.random() * 16) + 's';
            dust.appendChild(sp2);
          }
        }
      } else dust.style.display = 'none';
    }
  }
  geoRandomize();
  setInterval(() => { if (!document.hidden) geoRandomize(); }, 34000 + Math.random() * 22000);
  /* عائمات الثيمات الخاصة: قلوب للكرمسون، ورود للحديقة والوردي، نجوم سينمائية للملكي */
  function updateThemeFloat(name) {
    const box = $('themeFloat');
    if (!box) return;
    const glyphs = { crimson: '♥', garden: '❀', rose: '❀', royal: '✦', sakura: '❀', 'desert-night': '✦', ocean: '✦', pearl: '♥' };
    const g = glyphs[name];
    box.innerHTML = '';
    if (!g) return;
    for (let i = 0; i < 14; i++) {
      const sp = document.createElement('span');
      sp.textContent = g;
      sp.style.left = (3 + Math.random() * 92) + '%';
      sp.style.fontSize = (20 + Math.random() * 30) + 'px';
      sp.style.animationDuration = (9 + Math.random() * 9) + 's';
      sp.style.animationDelay = (-Math.random() * 14) + 's';
      sp.style.opacity = (0.25 + Math.random() * 0.4).toFixed(2);
      box.appendChild(sp);
    }
  }
  const THEME_AUTO_KEY = 'galaxypro-theme-auto-v1';
  let themeAuto = false;
  let themeAutoTimer = null;
  const themeAutoBtnEl = $('themeAutoBtn');
  function advanceThemeStep() {
    const cur = THEMES.indexOf(scene ? scene.dataset.theme : 'emerald');
    return applyTheme(THEMES[(cur + 1) % THEMES.length]);
  }
  function paintThemeAutoBtn() {
    if (!themeAutoBtnEl) return;
    themeAutoBtnEl.classList.toggle('on', themeAuto);
    themeAutoBtnEl.textContent = themeAuto ? '⏸ تبديل الثيمات: يعمل' : '🔁 تبديل الثيمات';
  }
  function setThemeAuto(on) {
    themeAuto = !!on;
    try { localStorage.setItem(THEME_AUTO_KEY, themeAuto ? '1' : '0'); } catch (e) {}
    if (themeAuto) {
      if (!themeAutoTimer) {
        themeAutoTimer = setInterval(() => { if (!document.hidden) advanceThemeStep(); }, 40000);
      }
    } else if (themeAutoTimer) { clearInterval(themeAutoTimer); themeAutoTimer = null; }
    paintThemeAutoBtn();
  }
  (function initTheme() {
    let saved = '';
    try { saved = localStorage.getItem(THEME_KEY) || ''; } catch (e) {}
    const fromParam = params.get('theme') || '';
    applyTheme(THEMES.indexOf(fromParam) >= 0 ? fromParam : saved, false);
    if (themeDotsEl) {
      if ((params.has('obs') || params.has('clean') || params.has('app')) && !params.has('presenter') && !params.has('preview')) themeDotsEl.style.display = 'none';
      themeDotsEl.querySelectorAll('.theme-dot').forEach((d) => d.addEventListener('click', () => { applyTheme(d.dataset.setTheme); setThemeAuto(false); if (typeof galaxyPush === 'function') galaxyPush({ galaxyTheme: d.dataset.setTheme, galaxyThemeAuto: false }); }));
    }
    if (themeAutoBtnEl) {
      if ((params.has('obs') || params.has('clean') || params.has('app')) && !params.has('presenter') && !params.has('preview')) themeAutoBtnEl.style.display = 'none';
      themeAutoBtnEl.addEventListener('click', () => { setThemeAuto(!themeAuto); if (typeof galaxyPush === 'function') galaxyPush({ galaxyThemeAuto: themeAuto }); });
    }
    paintThemeAutoBtn();
    let autoSaved = '';
    try { autoSaved = localStorage.getItem(THEME_AUTO_KEY) || ''; } catch (e) {}
    /* Galaxy Pro: تبديل الثيمات تلقائي مع التشغيل افتراضيًا (لا ينطفئ إلا بإيقاف المشغّل الصريح) */
    if (params.has('themeAuto') || autoSaved !== '0') setThemeAuto(true);
  })();

  /* أصل الجسر: نفس الصفحة إن قُدِّمت من الجسر (بورت 8080) وإلا localhost:8080 */
  const BRIDGE_BASE = (location.protocol === 'http:' || location.protocol === 'https:') &&
    (location.port === '8080' || location.port === '')
    ? location.origin
    : 'http://localhost:8080';

  /* ---------------- ملء الشاشة: تحجيم المشهد 1080×1920 ---------------- */
  function fitScene() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const s = Math.min(vw / 1080, vh / 1920);
    scene.style.setProperty('--fit', String(s));
    scene.style.setProperty('--ox', ((vw - 1080 * s) / 2) + 'px');
    scene.style.setProperty('--oy', ((vh - 1920 * s) / 2) + 'px');
  }
  fitScene();
  window.addEventListener('resize', fitScene);

  /* ---------------- غبار مضيء في ضوء المصباح ---------------- */
  (function makeDust() {
    for (let i = 0; i < 18; i++) {
      const m = document.createElement('i');
      m.className = 'mote';
      const size = 4 + Math.random() * 7;
      m.style.left = (40 + Math.random() * 1000) + 'px';
      m.style.top = (130 + Math.random() * 1220) + 'px';
      m.style.width = size + 'px';
      m.style.height = size + 'px';
      m.style.setProperty('--dx', (Math.random() * 120 - 60) + 'px');
      m.style.setProperty('--dy', (-40 - Math.random() * 90) + 'px');
      m.style.setProperty('--d', (11 + Math.random() * 13) + 's');
      m.style.setProperty('--dl', (-Math.random() * 20) + 's');
      dust.appendChild(m);
    }
  })();

  /* ---------------- خلفية الفيديو: حلقة سلسة مع استعادة تلقائية ----------------
     الفيديو يدور تلقائياً (loop) بعد إعادة تغليف الملف ليكون له مدة معروفة ودعم الخادم لطلبات Range،
     وهذه الاستعادة الاحتياطية تعيد تحميله وتشغيله إن حدث خطأ قراءة. */

  /* ---------------- خلفية الطابعة الخاصة: جزيئات هولوغرافية (Canvas) ---------------- */
  (function initP2Background() {
    const cv = document.getElementById('p2bg');
    if (!cv || !cv.getContext) return;
    const ctx = cv.getContext('2d');
    const W = 1080, H = 1920;
    cv.width = W; cv.height = H;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const COLORS = ['125,240,207', '255,209,120', '170,200,255', '255,180,120'];
    const parts = [];
    for (let i = 0; i < 90; i++) {
      parts.push({
        x: rnd(0, W), y: rnd(0, H), r: rnd(1, 3.4),
        vy: rnd(-0.9, -0.25), vx: rnd(-0.25, 0.25),
        c: COLORS[(Math.random() * COLORS.length) | 0],
        tw: rnd(0, Math.PI * 2), tws: rnd(0.01, 0.035),
        trail: Math.random() < 0.18,
      });
    }
    let streak = null;
    let frame = 0;
    function draw() {
      frame++;
      ctx.clearRect(0, 0, W, H);
      for (const q of parts) {
        q.x += q.vx; q.y += q.vy; q.tw += q.tws;
        if (q.y < -12) { q.y = H + 12; q.x = rnd(0, W); }
        if (q.x < -12) q.x = W + 12; else if (q.x > W + 12) q.x = -12;
        const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(q.tw));
        ctx.beginPath();
        ctx.fillStyle = 'rgba(' + q.c + ',' + a.toFixed(3) + ')';
        ctx.shadowColor = 'rgba(' + q.c + ',0.9)';
        ctx.shadowBlur = q.r * 3;
        ctx.arc(q.x, q.y, q.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
        if (q.trail) {
          ctx.beginPath();
          ctx.strokeStyle = 'rgba(' + q.c + ',' + (a * 0.35).toFixed(3) + ')';
          ctx.lineWidth = 1.4;
          ctx.moveTo(q.x, q.y);
          ctx.lineTo(q.x - q.vx * 26, q.y - q.vy * 26);
          ctx.stroke();
        }
      }
      if (!streak && frame % 340 === 0) {
        streak = { x: rnd(80, 700), y: rnd(60, 500), life: 1 };
      }
      if (streak) {
        streak.x += 13; streak.y += 7; streak.life -= 0.035;
        const g = ctx.createLinearGradient(streak.x, streak.y, streak.x - 190, streak.y - 100);
        g.addColorStop(0, 'rgba(255,255,255,' + Math.max(0, streak.life).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(streak.x, streak.y);
        ctx.lineTo(streak.x - 190, streak.y - 100);
        ctx.stroke();
        if (streak.life <= 0) streak = null;
      }
      requestAnimationFrame(draw);
    }
    requestAnimationFrame(draw);
  })();

  (function keepDeskVideoLooping() {
    const v = $('deskVideo');
    if (!v) return;
    let busy = false;
    const play = () => {
      try { const p = v.play(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
    };
    const reload = () => {
      if (busy) return;
      busy = true;
      try { v.load(); play(); } catch (e) {}
      setTimeout(() => { busy = false; }, 1500);
    };
    v.addEventListener('error', reload);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) return;
      if (v.error) reload();
      else if (v.paused) play();
    });
  })();

  /* ---------------- أدوات ---------------- */
  const fmt = (n) => {
    const v = Math.max(0, Math.round(Number(n) || 0));
    return v.toLocaleString('en-US');
  };
  const div = (cls, txt) => {
    const d = document.createElement('div');
    if (cls) d.className = cls;
    if (txt !== undefined) d.textContent = txt;
    return d;
  };
  const span = (cls, txt) => {
    const s = document.createElement('span');
    if (cls) s.className = cls;
    if (txt !== undefined) s.textContent = txt;
    return s;
  };

  /* مصادر صورة البروفايل بالترتيب:
     1) وكيل الجسر /api/avatar (نفس الأصل) — يتجاوز حجب/انتهاء روابط CDN الموقّعة
     2) الرابط المباشر الموقّع كخطة بديلة إن فشل الوكيل
     تُجرَّب بالترتيب، وعند فشل الكل يبقى الحرف الأول ظاهراً */
  function avatarCandidates(raw) {
    let u = String(raw || '').trim();
    if (u.startsWith('//')) u = 'https:' + u;
    const out = [];
    if (!u) return out;
    if (/^https?:\/\//i.test(u)) {
      out.push({ url: BRIDGE_BASE + '/api/avatar?u=' + encodeURIComponent(u), rp: 'no-referrer' });
    }
    out.push({ url: u, rp: 'no-referrer' });
    return out;
  }
  /* يملأ حاوية صورة دائرية: الحرف الأول كخلفية، ثم الصورة الحقيقية فوقه (وكيل ← مباشر ← يبقى الحرف) */
  function fillAvatar(host, rawAvatar, name) {
    const displayName = cleanName(name).replace(/^@+/, '');
    host.appendChild(span('av-init', (Array.from(displayName)[0] || '؟').toUpperCase()));
    const sources = avatarCandidates(rawAvatar);
    if (!sources.length) return;
    const img = document.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    let attempt = 0;
    const tryNext = () => {
      if (attempt >= sources.length) { img.remove(); return; }
      const src = sources[attempt++];
      img.referrerPolicy = src.rp;
      img.src = src.url;
    };
    img.addEventListener('error', tryNext);
    tryNext();
    host.appendChild(img);
  }

  const rand = (a, b) => a + Math.random() * (b - a);

  /* حماية البث من الحظر: إخفاء الإيميلات والروابط وأرقام الجوال والأرقام الطويلة المتتالية
     من أي اسم أو كلام ظاهر على الشاشة (يبقى أول ٣ أرقام فقط والباقي بـ ***) */
  const DIGIT_CLASS = '0-9\\u0660-\\u0669\\u06F0-\\u06F9\\uFF10-\\uFF19';
  function digitsOf(s) {
    return String(s || '').replace(/[^0-9\u0660-\u0669\u06F0-\u06F9\uFF10-\uFF19]/g, '');
  }
  function maskSensitive(text) {
    let s = String(text === undefined || text === null ? '' : text);
    s = s.replace(/https?:\/\/[^\s]+/gi, '***');
    s = s.replace(/www\.[^\s]+/gi, '***');
    s = s.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '***');
    const phoneRe = new RegExp('(?:\\+?[' + DIGIT_CLASS + '][' + DIGIT_CLASS + '\\s\\-().]{6,}[' + DIGIT_CLASS + '])', 'g');
    s = s.replace(phoneRe, (m) => {
      const d = digitsOf(m);
      return d.length >= 7 ? d.slice(0, 3) + '***' : m;
    });
    const runRe = new RegExp('[' + DIGIT_CLASS + ']{4,}', 'g');
    s = s.replace(runRe, (m) => m.slice(0, 3) + '*'.repeat(Math.min(3, m.length - 3)));
    return s;
  }

  const cleanName = (u) => maskSensitive(String(u === undefined || u === null ? '' : u).replace(/\s+/g, ' ').trim()) || 'متابع';

  /* ---------------- إرشادات الطباعة: لوحة الغطاء تتنقّل بين الرسائل ---------------- */
  (function initInstructions() {
    const instrs = Array.from(document.querySelectorAll('.plaque .instr'));
    const dots = Array.from(document.querySelectorAll('#plaqueDots i'));
    if (instrs.length < 2) return;
    let cur = 0;
    let timer = null;
    const ROTATE_MS = 3600;

    function go(next) {
      if (next === cur) return;
      const prevEl = instrs[cur];
      const nextEl = instrs[next];
      prevEl.classList.remove('is-on');
      prevEl.classList.add('is-out');
      nextEl.classList.remove('is-out');
      void nextEl.offsetWidth;
      nextEl.classList.add('is-on');
      setTimeout(() => prevEl.classList.remove('is-out'), 480);
      dots.forEach((d, i) => d.classList.toggle('on', i === next));
      cur = next;
    }
    function start() {
      if (timer) return;
      timer = setInterval(() => {
        if (!document.hidden) go((cur + 1) % instrs.length);
      }, ROTATE_MS);
    }
    function stop() { clearInterval(timer); timer = null; }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop(); else start();
    });
    start();
  })();

  /* =========================================================
     أذكار الطابعة (نفس أذكار «ذكر ٢» + الإضافات المحفوظة)
     ========================================================= */
  const DEFAULT_AZKAR = [
    { id: 'd0', t: 'سُبْحَانَ ٱللَّه', n: '٣٣ مرة' },
    { id: 'd1', t: 'ٱلْحَمْدُ لِلَّه', n: '٣٣ مرة' },
    { id: 'd2', t: 'لَا إِلَٰهَ إِلَّا ٱللَّهُ', n: '١٠٠ مرة' },
    { id: 'd3', t: 'ٱللَّهُ أَكْبَرُ', n: '٣٣ مرة' },
    { id: 'd4', t: 'ٱللَّهُمَّ صَلِّ عَلَىٰ مُحَمَّدٍ وَعَلَىٰ آلِ مُحَمَّدٍ', n: '١٠ مرات' },
    { id: 'd5', t: 'سُبْحَانَ ٱللَّهِ وَبِحَمْدِهِ سُبْحَانَ ٱللَّهِ ٱلْعَظِيمِ', n: 'كلمتان خفيفتان على اللسان' },
    { id: 'd6', t: 'سُبْحَانَ ٱللَّهِ وَبِحَمْدِهِ عَدَدَ خَلْقِهِ وَرِضَا نَفْسِهِ وَزِنَةَ عَرْشِهِ وَمِدَادَ كَلِمَاتِهِ', n: '٣ مرات' },
    { id: 'd7', t: 'رَبَّنَا آتِنَا فِي ٱلدُّنْيَا حَسَنَةً وَفِي ٱلْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ ٱلنَّارِ', n: 'من القرآن الكريم' },
    { id: 'd8', t: 'سُبْحَانَ ٱللَّهِ وَبِحَمْدِهِ', n: '١٠٠ مرة' },
    { id: 'd9', t: 'أَسْتَغْفِرُ ٱللَّهَ', n: '١٠٠ مرة' },
    { id: 'd10', t: 'سُبْحَانَ ٱللَّهِ ٱلْعَظِيمِ', n: 'ذكرٌ عظيم' },
    { id: 'd11', t: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِٱللَّهِ', n: 'كنزٌ من كنوز الجنة' },
    { id: 'd12', t: 'لَا إِلَٰهَ إِلَّا ٱللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ لَهُ ٱلْمُلْكُ وَلَهُ ٱلْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ', n: '١٠٠ مرة' },
    { id: 'd13', t: 'ٱللَّهُمَّ أَنْتَ رَبِّي لَا إِلَٰهَ إِلَّا أَنْتَ خَلَقْتَنِي وَأَنَا عَبْدُكَ وَأَنَا عَلَىٰ عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ', n: 'سيد الاستغفار (١)' },
    { id: 'd14', t: 'أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ ٱلذُّنُوبَ إِلَّا أَنْتَ', n: 'سيد الاستغفار (٢)' },
    { id: 'd15', t: 'حَسْبُنَا ٱللَّهُ وَنِعْمَ ٱلْوَكِيلُ', n: 'من القرآن الكريم' },
    { id: 'd16', t: 'ٱللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ ٱلْعَفْوَ فَاعْفُ عَنِّي', n: 'دعاء ليلة القدر' },
    { id: 'd17', t: 'يَا مُقَلِّبَ ٱلْقُلُوبِ ثَبِّتْ قَلْبِي عَلَىٰ دِينِكَ', n: '١ مرة' },
    { id: 'd18', t: 'ٱللَّهُمَّ أَعِنِّي عَلَىٰ ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ', n: '١ مرة' },
    { id: 'd19', t: 'لَا إِلَٰهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ ٱلظَّالِمِينَ', n: 'دعاء يونس عليه السلام' },
    { id: 'd20', t: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ', n: '١ مرة' },
    { id: 'd21', t: 'رَضِيتُ بِٱللَّهِ رَبًّا وَبِٱلْإِسْلَامِ دِينًا وَبِمُحَمَّدٍ ﷺ نَبِيًّا', n: '٣ مرات' },
    { id: 'd22', t: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ', n: '٣ مرات — تحصين' },
    { id: 'd23', t: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ', n: '٣ مرات — تحصين' },
    { id: 'd24', t: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّةِ مِنْ كُلِّ شَيْطَانٍ وَهَامَّةٍ وَمِنْ كُلِّ عَيْنٍ لَامَّةٍ', n: 'تحصين' },
    { id: 'd25', t: 'بِسْمِ اللَّهِ أَرْقِيكَ مِنْ كُلِّ شَيْءٍ يُؤْذِيكَ مِنْ شَرِّ كُلِّ نَفْسٍ أَوْ عَيْنِ حَاسِدٍ اللَّهُ يَشْفِيكَ', n: 'رقية شرعية' },
    { id: 'd26', t: 'أَعُوذُ بِاللَّهِ السَّمِيعِ الْعَلِيمِ مِنَ الشَّيْطَانِ الرَّجِيمِ', n: '٣ مرات' },
    { id: 'd27', t: 'ٱللَّهُمَّ عَافِنِي فِي بَدَنِي ٱللَّهُمَّ عَافِنِي فِي سَمْعِي ٱللَّهُمَّ عَافِنِي فِي بَصَرِي', n: '٣ مرات' },
    { id: 'd28', t: 'رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي', n: 'من القرآن الكريم' },
    { id: 'd29', t: 'ٱللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْبَرَصِ وَالْجُنُونِ وَالْجُذَامِ وَمِنْ سَيِّئِ الْأَسْقَامِ', n: 'تحصين' },
    { id: 'd30', t: 'ٱللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ', n: '١ مرة' },
  ];
  const DHIKR_LS_KEY = 'dhikr2-settings-v1';

  function getAzkar() {
    let list = DEFAULT_AZKAR.map((a) => ({ id: a.id, t: a.t, n: a.n }));
    try {
      const raw = localStorage.getItem(DHIKR_LS_KEY);
      if (raw) {
        const s = JSON.parse(raw) || {};
        const off = new Set(Array.isArray(s.disabled) ? s.disabled : []);
        const custom = Array.isArray(s.custom) ? s.custom : [];
        const merged = DEFAULT_AZKAR.concat(
          custom.filter((a) => a && a.t).map((a, i) => ({ id: a.id || ('c' + i), t: String(a.t), n: String(a.n || '') }))
        );
        const active = merged.filter((a) => a && a.t && !off.has(a.id));
        if (active.length) list = active.map((a) => ({ id: a.id, t: String(a.t), n: String(a.n || '') }));
      }
    } catch (e) { /* التخزين غير متاح — نبقى على القائمة الافتراضية */ }
    return list;
  }

  /* تطبيع النص العربي للمطابقة: إزالة التشكيل والتطويل وتوحيد الهمزات والأرقام */
  function normalizeAr(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[\u200c-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ')
      .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
      .replace(/[أإآٱٲٳ]/g, 'ا')
      .replace(/[ىی]/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const DHIKR_START_RE = /^(سبحان|الحمد لله|الحمدلله|لا اله الا|لا اله|الله اكبر|استغفر|لا حول|حسبنا الله|حسبي الله|اللهم|بسم الله|يا حي|يا قيوم|ربنا|رب اشرح|رب اغفر|اعوذ|رضيت بالله|توكلت|سبحانك|يا الله|صلي الله|صلى الله|صلوات|اللهم صل)/;

  /* هل التعليق طلب طباعة ذكر؟ (رقم / ذكر من قائمتنا / ذكر يكتبه المشاهد) */
  function parseDhikrTrigger(rawText) {
    const raw = String(rawText === undefined || rawText === null ? '' : rawText).replace(/\s+/g, ' ').trim();
    const norm = normalizeAr(raw);
    if (!norm) return null;

    /* رقم فقط (أو «رقم 7» / «#7» / «٧») */
    const numOnly = norm.replace(/^(رقم|عدد|نمره|نمرة)\s*/, '').replace(/\s+/g, '');
    if (/^\d{1,4}$/.test(numOnly)) {
      return { type: 'number', num: String(parseInt(numOnly, 10)) };
    }

    /* ذكر من قائمتنا: مطابقة تامة أولاً ثم أطول ذكر مذكور داخل التعليق */
    const azkar = getAzkar();
    let best = null;
    for (let i = 0; i < azkar.length; i++) {
      const item = azkar[i];
      const nt = normalizeAr(item.t);
      if (!nt) continue;
      if (norm === nt) return { type: 'list', item, idx: i };
      if (nt.length >= 6 && norm.includes(nt) && (!best || nt.length > best.len)) {
        best = { item, idx: i, len: nt.length };
      }
    }
    if (best) return { type: 'list', item: best.item, idx: best.idx };

    /* ذكر عام يكتبه المشاهد (قصير ويبدأ بصيغة ذكر) */
    if (norm.length >= 4 && norm.length <= 150 && !/[?؟]/.test(raw) && DHIKR_START_RE.test(norm)) {
      const chars = Array.from(raw);
      const txt = chars.length > 150 ? chars.slice(0, 148).join('') + '…' : raw;
      return { type: 'custom', text: txt };
    }
    return null;
  }

  /* اختيار ذكر عشوائي من أذكارنا مع تجنّب تكرار آخر الاختيارات */
  const recentDhikr = [];
  function pickRandomDhikr() {
    const list = getAzkar();
    if (!list.length) return null;
    const pool = list.filter((a) => !recentDhikr.includes(a.id));
    const use = pool.length ? pool : list;
    const item = use[Math.floor(Math.random() * use.length)];
    recentDhikr.push(item.id);
    const keep = Math.max(0, Math.min(8, list.length - 1));
    while (recentDhikr.length > keep) recentDhikr.shift();
    return { text: item.t, note: item.n || '', origin: 'list', id: item.id };
  }

  function dhikrSize(text) {
    const len = Array.from(text).length;
    if (len <= 15) return 64;
    if (len <= 24) return 56;
    if (len <= 38) return 49;
    if (len <= 58) return 43;
    if (len <= 84) return 37;
    if (len <= 118) return 32;
    return 28;
  }

  /* ملاءمة الخط تلقائياً: يُصغَّر الخط درجةً درجةً حتى يحتويه الإطار (عرضاً وارتفاعاً)
     فلا يُقصّ الاسم الطويل ولا الكلام المرسَل مهما طالا */
  /* tolFrac: سماحية ارتفاع نسبية لحجم الخط (تجاوز متري طبيعي لحروف الخط العربي عن صندوق السطر) */
  function fitTextEl(elm, startPx, minPx, tolFrac) {
    if (!elm) return 0;
    let px = Math.round(Number(startPx) || parseFloat(elm.style.fontSize) || 28);
    const min = Math.max(10, Math.round(Number(minPx) || 16));
    elm.style.fontSize = px + 'px';
    let guard = 0;
    while (px > min && guard++ < 90) {
      const slack = Math.max(1, Math.round(px * (tolFrac || 0)));
      const overH = elm.scrollHeight - elm.clientHeight;
      const overW = elm.scrollWidth - elm.clientWidth;
      if (overH <= slack && overW <= 1) break;
      px -= 1;
      elm.style.fontSize = px + 'px';
    }
    elm._fitPx = px;
    return px;
  }

  /* يلائم كل نصوص بطاقة الحدث داخل إطارها بعد إلحاقها بالصفحة (قياس حقيقي) */
  function fitCardText(cardEl) {
    const nameEl = cardEl.querySelector('.gc-name');
    if (nameEl) fitTextEl(nameEl, parseFloat(nameEl.style.fontSize) || 56, 24, 0.14);
    const gName = cardEl.querySelector('.gc-gname');
    if (gName) fitTextEl(gName, parseFloat(gName.style.fontSize) || 38, 16);
    const comment = cardEl.querySelector('.gc-comment');
    if (comment) fitTextEl(comment, parseFloat(comment.style.fontSize) || 39, 19);
    const dzText = cardEl.querySelector('.dz-text');
    if (dzText) fitTextEl(dzText, parseFloat(dzText.style.fontSize) || 64, 20);
    const dzName = cardEl.querySelector('.dz-name');
    if (dzName) fitTextEl(dzName, 28, 18);
    const duaEl = cardEl.querySelector('.gc-dua');
    if (duaEl) fitTextEl(duaEl, parseFloat(getComputedStyle(duaEl).fontSize) || 34, 20, 0.12);
  }

  /* يلائم نصوص فقاعة الحدث الجانبية (اسم + كلام مرسل) داخل عرضها */
  function fitSideBubble(el) {
    const nm = el.querySelector('.rc-name');
    if (nm) fitTextEl(nm, 42, 24);
    const tx = el.querySelector('.rc-text');
    if (tx) fitTextEl(tx, 38, 19);
    const gn = el.querySelector('.rc-gname');
    if (gn) fitTextEl(gn, 38, 20);
    const pt = el.querySelector('.rc-print-txt');
    if (pt) fitTextEl(pt, 30, 18);
  }

  /* ---------------- شاشة الطابعة ---------------- */
  function setLcdStatus(kind, text) {
    if (!scrStatus) return;
    scrStatus.classList.toggle('on', kind === 'live');
    const sp = scrStatus.querySelector('span');
    if (sp) sp.textContent = text;
  }
  function setLed(text) {
    if (!ledLabel) return;
    ledLabel.textContent = text;
  }
  function setScreen(gifts, diamonds) {
    if (scrGifts) scrGifts.textContent = fmt(gifts);
    if (scrDiamonds) scrDiamonds.textContent = fmt(diamonds);
  }

  /* أُزيل سطر الذكر السفلي نهائيًا (كان يدور كل ٧ ثوانٍ بذكر قصير) — لا محرك له ولا عناصر في الصفحة */

  /* ---------------- شريط الأرورا المميز: صورة ودعاء خاص لمن يكتب goodlive أو ما شاء الله أو سبحان الله أو الحمد لله أو السلام عليكم ---------------- */
  const AURORA_MS = 4000;
  const auroraStripEl = $('auroraStrip');
  const auroraAvInEl = $('auroraAvIn');
  const auroraNameEl = $('auroraName');
  const auroraDuaEl = $('auroraDua');
  const auroraKickerEl = $('auroraKicker');
  const AURORA_DUAS = [
    'ما شاء الله تبارك الله، بارك الله لك في عمرك وحالك',
    'جزاك الله خيراً وبارك الله فيك وفي أهلك',
    'اللهم بارك له في صحته وعمره وحاله',
    'بارك الله لك في أيامك وحالك، وجزاك عنا خيراً',
    'الله أكبر، بارك الله لك ولأهلك وولدك',
    'سبحان الله، حفظ الله لك أهلك وولدك من كل شر',
    'الحمد لله، أحسن الله إليك وبارك في ذريتك',
    'اللهم صل وسلم على نبينا محمد ﷺ، واجعل له من كل همٍّ فرجًا ومن كل ضيقٍ مخرجًا',
    'أجرك الله خيرًا، وكتب لك به الأجر والثواب العظيم',
    'بارك الله في أهلك وولدك، وجمعكم على الخير دائمًا',
    'اللهم احفظ أهله وولده، وألّف بينهم بالمحبة',
    'ما شاء الله، لا قوة إلا بالله، حفظكم الله جميعًا',
    'SubhanAllah — Glory be to Allah, may He protect your family',
    'Alhamdulillah — All praise is due to Allah, may He reward you',
    'May Allah bless you and your children, and grant you blessings',
    'Praise be to Allah for you and your family',
    'May Allah grant you success, health, and blessings',
    'سبحان الله — SubhanAllah, glory be to Allah',
    'الحمد لله — Alhamdulillah, all praise is due to Allah',
    'الله أكبر — Allahu Akbar, Allah is the Greatest',
    'ما شاء الله — Ma sha Allah, may Allah bless you and your family',
    'السلام عليكم — Peace be upon you, may Allah protect you and your children',
  ];
  /* دعاء السلام: بالحفظ والشفاء */
  const AURORA_SALAM_DUAS = [
    'وعليكم السلام ورحمة الله وبركاته، بارك الله لك في حالك',
    'اللهم وفقه للخير كله، واحفظه من كل سوء',
    'أسأل الله أن يشفيك ويعافيك، وأن يحفظك من كل مكروه',
    'بارك الله في صحتك وحالك، وحفظك الله بحفظه ورعايته',
    'وعليكم السلام ورحمة الله، بارك الله في أهلك وولدك وحالك',
    'حفظ الله لك أهلك وولدك، وكتب أجرك وضاعف ثوابك',
    'اللهم اشفِ مرضانا ومرضى المسلمين، وعافِ أهلنا ومتعهم بالصحة والعافية',
    'بارك الله في والديك وأهلك، وجعلك قرة عينٍ لهم',
    'Peace be upon you — may Allah bless you and your family',
    'May Allah provide for you, protect you, and heal you',
    'Peace be upon you, may Allah reward you abundantly',
    'وعليكم السلام — Peace be upon you, may Allah reward you and your family',
  ];
  /* دعاء الدخول المميز: ترحيب ودعاء لمن ليفله أعلى من ١٥ عند دخوله */
  const AURORA_VIP_DUAS = [
    'أهلاً وسهلاً بك، نور البث بوجودك، بارك الله فيك',
    'حيّاك الله وبيّاك، سعدنا بقدومك، بارك الله لك وفي أهلك',
    'أهلاً بأهل الخير، زاد البث نورًا بقدومك المبارك',
    'مرحبًا بك، بارك الله في عمرك وحالك وولدك',
  ];
  let auroraIdx = -1;
  let auroraSalamIdx = -1;
  let auroraVipIdx = -1;
  let auroraKindShown = null;
  let auroraTimer = null;
  let lastReplyText = '';
  const auroraBags = {};
  const userAuroraLang = new Map(); /* لغة آخر تعليق لكل مستخدم (لردود الهدايا والدخول بنفس لغته) */

  /* ===== محرك الردود الذكي: نية الرسالة (سلام/صباح/مساء/ترحيب/صلاة على النبي/ذكر/شكر)
     × لغة التعليق (عربي/إنجليزي) — الرد دائمًا بنفس لغة المُعلّق وبصيغ متعددة ===== */
  const AURORA_REPLIES = {
    salam: {
      ar: [
        'وعليكم السلام ورحمة الله وبركاته، أسعد الله يومك وبارك في حالك',
        'وعليكم السلام ورحمة الله، حيّاك الله وبيّاك وجعل يومك مباركًا',
        'وعليكم السلام، بارك الله فيك وفي أهلك وفتح لك أبواب الخير',
        'وعليكم السلام ورحمة الله وبركاته، حفظك الله ورعاك وأسعد قلبك',
        'وعليكم السلام، جزاك الله خيرًا على السلام، وجعل يومك نورًا وبركة',
        'وعليكم السلام ورحمة الله، أسعد الله قلبك سعادة لا تنتهي وعافية لا تزول',
      ],
      en: [
        'Peace be upon you too, may Allah bless your day and your blessings',
        'Wa alaikum assalam, welcome — may Allah protect you and your family',
        'Peace be upon you, may Allah grant you happiness and abundant blessings',
        'Wa alaikum assalam wa rahmatullah, may your day be filled with blessings',
      ],
    },
    morning: {
      ar: [
        'صباح النور والسرور، أسعد الله صباحك وجعله يومًا مباركًا',
        'صباح الخير والبركة، جعل الله صباحك نورًا وبركة واسعة',
        'أسعد الله صباحك، وفتح لك أبواب الخير والبركة',
        'صباحك مبارك، جعل الله لك فيه كل خير وبركة',
      ],
      en: [
        'Good morning! May Allah bless your morning and grant you blessings',
        'Good morning, may your day be full of light and blessings',
        'May Allah make your morning bright and your blessings abundant',
      ],
    },
    evening: {
      ar: [
        'مساء النور والبركة، أسعد الله مساءك وملأه راحة البال',
        'مساء الخير، جعل الله مساءك سكينة وبركة طيبة مباركة',
        'أسعد الله مساءك، وبارك لك في أهلك وحالك',
        'مساؤك مبارك، حفظك الله وأسعد قلبك',
      ],
      en: [
        'Good evening! May Allah bless your evening and your family',
        'May Allah make your evening calm and your blessings abundant',
        'Good afternoon, may Allah fill your day with blessings',
      ],
    },
    hello: {
      ar: [
        'أهلًا وسهلًا، نور البث بوجودك، بارك الله فيك',
        'هلا وغلا، حيّاك الله وبيّاك',
        'مرحبًا بك، أسعد الله يومك وبارك فيك',
        'أهلًا بأهل الخير، نورتنا بوجودك',
      ],
      en: [
        'Hello and welcome, may Allah bless you',
        'Hey there, welcome to the stream — may Allah bless you and your family',
        'Hello! May Allah grant you a blessed day',
      ],
    },
    salawat: {
      ar: [
        'صلى الله عليه وسلم، اللهم وفقه للخير كله وبارك له',
        'صلى الله عليه وسلم، وبارك الله لك في حالك وعمرك وأهلك',
        'اللهم صل وسلم على نبينا محمد ﷺ، واكتب لقائلها الخير من حيث لا يحتسب',
        'صلى الله عليه وسلم، فرّج الله همك وفتح لك أبواب الخير',
        'صلى الله عليه وسلم، أسعد الله قلبك سعادة لا تنتهي وراحة لا تنقطع',
      ],
      en: [
        'Peace be upon him, may Allah grant you abundant blessings',
        'Peace and blessings upon him, may Allah bless you and your family',
        'Peace be upon him, may Allah reward you and expand your blessings',
      ],
    },
    thanks: {
      ar: [
        'جزاك الله خيرًا، وبارك الله فيك وفي حالك',
        'الشكر لله وحده، بارك الله لك وعليك',
        'وجزاك الله خيرًا، أحسن الله إليك من فضله الواسع',
      ],
      en: [
        'Thank you too, may Allah bless you and your blessings',
        'All thanks to Allah, may He reward you abundantly',
      ],
    },
    dhikr: {
      ar: [
        'ما شاء الله تبارك الله، بارك الله لك في عمرك وحالك',
        'جزاك الله خيراً وبارك الله فيك وفي أهلك',
        'اللهم بارك له في صحته وعمره وحاله',
        'بارك الله لك في أيامك وحالك، وجزاك عنا خيراً',
        'الله أكبر، بارك الله لك ولأهلك وولدك',
        'سبحان الله، حفظ الله لك أهلك وولدك من كل شر',
        'الحمد لله، أحسن الله إليك وبارك في ذريتك',
        'بارك الله في أهلك وولدك، وجمعكم على الخير دائمًا',
      ],
      en: [
        'SubhanAllah — Glory be to Allah, may He protect your family',
        'Alhamdulillah — All praise is due to Allah, may He reward you',
        'May Allah bless you and your children, and grant you blessings',
        'May Allah grant you success, health, and blessings',
        'MashaAllah, may Allah bless you and your family',
      ],
    },
    vip: {
      ar: [
        'أهلاً وسهلاً بك، نور البث بوجودك، بارك الله فيك',
        'حيّاك الله وبيّاك، سعدنا بقدومك، بارك الله لك وفي أهلك',
        'أهلاً بأهل الخير، زاد البث نورًا بقدومك المبارك',
        'مرحبًا بك، بارك الله في عمرك وحالك وولدك',
      ],
      en: [
        'Welcome, your presence lights up the stream — may Allah bless you',
        'Hello and welcome, may Allah bless you and your family',
      ],
    },
  };
  /* أدعية عامة متنوعة (تُخلط مع أدعية الذكر والهدايا بنظام أكياس بلا تكرار) */
  const AURORA_GENERAL = {
    ar: [
      'جزاك الله خيرًا',
      'أحسن الله إليك',
      'أسعد الله قلبك',
      'بارك الله فيك',
      'أصلح الله حالك',
      'اللهم وفقه للخير كله من حيث لا يحتسب',
      'اللهم اشفه وعافه واشف مرضانا ومرضى المسلمين',
      'اللهم احفظه وأهله وولده بحفظك ورعايتك',
      'اللهم وفقه لما تحب وترضى وسدد خطاه',
      'اللهم اغفر ذنبه واقبل عمله وبارك في عمره',
      'بارك الله في ماله وأهله وولده وحاله',
      'اللهم اجعل حياته سعادة وراحة بال وطمأنينة',
      'اللهم فرج همه واكشف غمه ويسر أمره',
      'اللهم نور قلبه وثبت قلبه على دينك',
      'اللهم وفقه لبر والديه ورضاهما ودعاءهما',
      'اللهم احفظه من كل سوء ومكروه ومن شر خلقك',
      'اللهم اجعل له من كل ضيق مخرجًا ومن كل هم فرجًا',
      'اللهم تقبل منه صالح الأعمال وضاعف له الأجر',
      'اللهم بارك له في صحته وعافيته وأيامه',
      'اللهم اجعل القرآن ربيع قلبه ونور صدره',
      'اللهم اسق قلبه من حوض نبيك محمد ﷺ شربة لا يظمأ بعدها',
    ],
    en: [
      'May Allah grant you abundant lawful blessings from where you do not expect',
      'May Allah heal you and all the sick among the Muslims',
      'May Allah protect you, your family and your children',
      'May Allah guide you to success and straighten your path',
      'May Allah forgive your sins and bless your life',
      'May Allah bless your wealth, family and children',
      'May Allah fill your life with happiness and peace of mind',
      'May Allah relieve your worry and ease your affairs',
      'May Allah light your heart and keep it firm upon His religion',
      'May Allah grant you the devotion and prayers of your parents',
    ],
  };
  function commentLangOf(text) {
    const raw = String(text || '');
    const arN = (raw.match(/[؀-ۿ]/g) || []).length;
    const enN = (raw.match(/[A-Za-z]/g) || []).length;
    if (enN > arN) return 'en';
    if (arN > 0) return 'ar';
    return null;
  }

  /* كلمات إنجليزية شائعة يكتبها المشاهدون تلقائيًا (تشجيع وذكر) تُشغّل دعاء الأرورا الخاص */
  const AURORA_EN_WORDS = ['mashaallah', 'mashallah', 'subhanallah', 'alhamdulillah', 'allahuakbar', 'ilahaillallah', 'inshallah', 'inshaallah', 'allah', 'thankgod', 'godbless', 'thankyou', 'thanks', 'grateful', 'gratitude', 'praise', 'glory', 'hallelujah', 'peacebeuponhim', 'pray', 'amen', 'islam', 'muslim', 'quran', 'calm', 'relax', 'peaceful', 'beautiful', 'amazing', 'awesome', 'wonderful', 'blessed', 'serenity'];

  /* نية التعليق + لغته: الأولوية للصلاة على النبي ثم السلام ثم الصباح/المساء ثم الترحيب ثم الشكر ثم الذكر.
     (الترتيب مهم: «السلام عليكم ورحمة الله» مثلًا سلامٌ لا ذكر رغم احتوائها على لفظ الله) */
  function auroraIntentOf(text) {
    const raw = String(text || '');
    const lang = commentLangOf(raw) || 'ar';
    const txt = normalizeAr(raw).toLowerCase();
    const n = txt.replace(/\s+/g, '');
    const tokens = txt.split(' ').filter(Boolean);
    const hasTok = (w) => tokens.indexOf(w) >= 0;
    /* الصلاة على النبي بكل أشكالها */
    if (n.indexOf('صلياللهعليهوسلم') >= 0 || n.indexOf('اللهمصل') >= 0 || n.indexOf('صلعليالنبي') >= 0 || n.indexOf('صليعليالنبي') >= 0 || n.indexOf('صلواعلىالنبي') >= 0 || n.indexOf('عليهالصلاهوالسلام') >= 0 || n.indexOf('عليهالصلاةوالسلام') >= 0 || n.indexOf('pbuh') >= 0 || n.indexOf('peacebeuponhim') >= 0 || n.indexOf('sallallahu') >= 0 || n.indexOf('prayersupon') >= 0) return { kind: 'salawat', lang: lang };
    /* السلام */
    if (n.indexOf('سلامعليكم') >= 0 || n.indexOf('اسلامعليكم') >= 0 || n.indexOf('salamualaikum') >= 0 || n.indexOf('assalamu') >= 0 || n.indexOf('salamu') >= 0 || n.indexOf('peacebeuponyou') >= 0 || n.indexOf('peaceuponyou') >= 0 || hasTok('salam') || hasTok('salaam') || hasTok('سلام')) return { kind: 'salam', lang: lang };
    /* الصباح والمساء */
    if (n.indexOf('صباحالخير') >= 0 || n.indexOf('صباحالنور') >= 0 || n.indexOf('صباحالفل') >= 0 || n.indexOf('اسعداللهصباحك') >= 0 || n.indexOf('goodmorning') >= 0) return { kind: 'morning', lang: lang };
    if (n.indexOf('مساءالخير') >= 0 || n.indexOf('مساءالنور') >= 0 || n.indexOf('اسعداللهمساءك') >= 0 || n.indexOf('goodevening') >= 0 || n.indexOf('goodnight') >= 0 || n.indexOf('goodafternoon') >= 0) return { kind: 'evening', lang: lang };
    /* الترحيب */
    if (hasTok('مرحبا') || hasTok('اهلا') || hasTok('هلا') || hasTok('hello') || hasTok('hi') || hasTok('hey')) return { kind: 'hello', lang: lang };
    /* الشكر */
    if (n.indexOf('شكرا') >= 0 || n.indexOf('جزاكالله') >= 0 || n.indexOf('مشكور') >= 0 || n.indexOf('thankyou') >= 0 || n.indexOf('thanks') >= 0) return { kind: 'thanks', lang: lang };
    /* الذكر والمشغلات العامة */
    if (/@[\p{L}\p{N}_]{2,}/u.test(raw) || n.indexOf('goodlive') >= 0 || n.indexOf('ماشاءالله') >= 0 || n.indexOf('سبحانالله') >= 0 || n.indexOf('الحمد') >= 0 || n.indexOf('اللهاكبر') >= 0 || n.indexOf('الهالاالله') >= 0 || n.indexOf('استغفرالله') >= 0 || n.indexOf('توكلت') >= 0 || n.indexOf('حسبناالله') >= 0 || n.indexOf('انشاءالله') >= 0 || n.indexOf('باركالله') >= 0 || n.indexOf('الله') >= 0 || AURORA_EN_WORDS.some((w) => n.indexOf(w) >= 0)) return { kind: 'dhikr', lang: lang };
    return null;
  }
  function auroraTriggerKind(text) {
    const it = auroraIntentOf(text);
    return it ? it.kind : null;
  }
  function isAuroraTrigger(text) {
    return !!auroraTriggerKind(text);
  }

  /* صندوق الأرورا للأحداث المطلوبة فقط: مخفي افتراضيًا، يظهر عند مشغّل (كلمة/دخول مميز/هدية) لمدة ٤ ثوانٍ ثم يختفي تمامًا */
  let auroraSwapToken = 0;

  function auroraSwapTo(applyFn) {
    if (!auroraStripEl) return;
    const tok = ++auroraSwapToken;
    auroraStripEl.classList.add('swap');
    setTimeout(() => {
      if (tok !== auroraSwapToken || !auroraStripEl.isConnected) return;
      applyFn();
      auroraStripEl.classList.remove('swap');
    }, 190);
  }

  function hideAurora() {
    if (!auroraStripEl) return;
    auroraStripEl.classList.remove('show');
    setTimeout(() => {
      if (!auroraStripEl.classList.contains('show')) auroraStripEl.hidden = true;
    }, 650);
  }

  /* وضع الصورة فقط في الأرورا: هالة دائرية بالصورة بلا اسم ولا نص */
  function showAuroraPhoto(user, avatar) {
    if (!auroraStripEl || !auroraAvInEl) return;
    auroraStripEl.classList.add('photo-only');
    auroraStripEl.hidden = false;
    fillAvatar(auroraAvInEl, avatar || '', cleanName(user));
    requestAnimationFrame(() => auroraStripEl.classList.add('show'));
  }
  function hideAuroraPhoto() {
    if (!auroraStripEl) return;
    auroraStripEl.classList.remove('show');
    setTimeout(() => { if (!auroraStripEl.classList.contains('show')) { auroraStripEl.hidden = true; auroraStripEl.classList.remove('photo-only'); } }, 650);
  }
  function showAurora(user, avatar, kind, levelNum, langHint) {
    return; /* الأرورا النصية موقوفة للاختبار — التفاعل بالصورة والشريط فقط */
    if (!auroraStripEl || !auroraAvInEl || !auroraNameEl || !auroraDuaEl) return;
    const isVip = kind === 'vip' || kind === 'mid';
    /* لغة الرد: من التعليق نفسه أو آخر لغة للمستخدم أو العربية افتراضيًا */
    const lang = (langHint === 'en' || langHint === 'ar') ? langHint : (userAuroraLang.get(cleanName(user).toLowerCase()) || 'ar');
    const replyPool = AURORA_REPLIES[isVip ? 'vip' : (kind || 'dhikr')] || AURORA_REPLIES.dhikr;
    const pool = (replyPool[lang] && replyPool[lang].length) ? replyPool[lang] : replyPool.ar;
    const poolKey = (isVip ? 'vip' : (kind || 'dhikr')) + ':' + lang;
    let usePool = pool;
    if (!isVip && (kind === 'dhikr' || kind === 'special' || !kind) && AURORA_GENERAL[lang] && Math.random() < 0.45) usePool = AURORA_GENERAL[lang];
    const bagKey = usePool === pool ? poolKey : 'general:' + lang;
    if (!auroraBags[bagKey] || !auroraBags[bagKey].length) {
      auroraBags[bagKey] = usePool.map((_, bi) => bi);
      for (let bi = auroraBags[bagKey].length - 1; bi > 0; bi--) { const bj = Math.floor(Math.random() * (bi + 1)); const tmpB = auroraBags[bagKey][bi]; auroraBags[bagKey][bi] = auroraBags[bagKey][bj]; auroraBags[bagKey][bj] = tmpB; }
      if (auroraBags[bagKey].length > 1 && usePool[auroraBags[bagKey][0]] === lastReplyText) { const t0 = auroraBags[bagKey][0]; auroraBags[bagKey][0] = auroraBags[bagKey][1]; auroraBags[bagKey][1] = t0; }
    }
    let duaText = usePool[auroraBags[bagKey].shift()];
    lastReplyText = duaText;
    auroraKindShown = kind || 'special';
    const wasShown = auroraStripEl.classList.contains('show');
    auroraStripEl.hidden = false;
    if (!wasShown) { void auroraStripEl.offsetWidth; }
    const kickers = {
      salam: { ar: '✦ وعليكم السلام ورحمة الله وبركاته ✦', en: '✦ Peace be upon you ✦' },
      morning: { ar: '✦ صباح النور ✦', en: '✦ Good morning ✦' },
      evening: { ar: '✦ مساء النور ✦', en: '✦ Good evening ✦' },
      hello: { ar: '✦ أهلًا وسهلًا ✦', en: '✦ Hello & welcome ✦' },
      salawat: { ar: '✦ اللهم صلِّ على نبينا محمد ﷺ ✦', en: '✦ Peace be upon him ﷺ ✦' },
      thanks: { ar: '✦ جزاك الله خيرًا ✦', en: '✦ Thank you ✦' },
      dhikr: { ar: '✦ ✦ ✦', en: '✦ A special dua for you ✦' },
      special: { ar: '✦ ✦ ✦', en: '✦ A special dua for you ✦' },
    };
    const kickerText = isVip
      ? (lang === 'en' ? '✦ Special entry — level ' + (Number(levelNum) || 0) + ' ✦' : '✦ دخول مميز — ليفل ' + (Number(levelNum) || 0) + ' ✦')
      : ((kickers[kind] || kickers.dhikr)[lang]);
    auroraSwapTo(() => {
      auroraStripEl.dataset.kind = auroraKindShown;
      auroraStripEl.classList.add('show');
      auroraStripEl.setAttribute('aria-hidden', 'false');
      if (auroraKickerEl) auroraKickerEl.textContent = kickerText;
      auroraAvInEl.innerHTML = '';
      fillAvatar(auroraAvInEl, avatar || '', cleanName(user));
      auroraNameEl.textContent = cleanName(user);
      auroraDuaEl.textContent = duaText;
      fitTextEl(auroraNameEl, 36, 20, 0.12);
      fitTextEl(auroraDuaEl, 34, 20, 0.12);
    });
    clearTimeout(auroraTimer);
    auroraTimer = setTimeout(hideAurora, AURORA_MS);
  }

  if (auroraStripEl) {
    auroraStripEl.hidden = true;
    auroraStripEl.classList.remove('show');
    auroraStripEl.setAttribute('aria-hidden', 'true');
    auroraKindShown = null;
  }

  /* =========================================================
     لوحة سجلّ البث (بطاقات أحداث عصرية: صورة + اسم + نوع + تفاصيل)
     كل الأحداث تُطبع، لكن بأولوية ووتيرة منظّمة حتى لا تدفن
     الانضماماتُ الهدايا والمتابعات:
       0 هدية ← 1 متابعة ← 2 مشاركة ← 3 تفاعل (أول لايك ثم كل 50)
       ← 4 تعليق ← 5 انضمام
     ========================================================= */
  const MAX_RECEIPT_LINES = 36;
  const FEED_PRIORITY = { gift: 0, follow: 1, share: 2, like: 3, comment: 4, join: 5 };
  const FEED_TICK_MS = 620;        // سطر واحد كل ~0.6 ثانية
  const FEED_MAX_PENDING = 40;     // أقصى أحداث منتظرة (تُسقَط الأقل أولوية عند الامتلاء)
  const LIKE_STEP = 50;            // بعد أول لايك: سطر تفاعل كل 50 لايك تراكمي

  const feedQueue = [];
  let feedSeq = 0;
  let feedTimer = null;

  /* منع تكرار نفس الحدث لنفس المشاهد خلال فترة قصيرة (تيك توك يكرّر حدث المشاركة مثلاً) */
  const recentKeys = new Map();
  const DEDUPE_MS = { share: 6000, follow: 12000, join: 30000 };
  function isDuplicate(kind, user) {
    const win = DEDUPE_MS[kind] || 0;
    if (!win) return false;
    const key = kind + '::' + user;
    const now = Date.now();
    if (now - (recentKeys.get(key) || 0) < win) return true;
    recentKeys.set(key, now);
    if (recentKeys.size > 400) {
      for (const [k, t] of recentKeys) if (now - t > 60000) recentKeys.delete(k);
    }
    return false;
  }

  /* شدة الحدث: 0 هادئ ← 1 تفاعل ← 2 قوي ← 3 مميز ← 4 ملحمي */
  const LEVEL_LABEL = ['هادئ', 'خفيف', 'قوي', 'مميز', 'ملحمي'];
  function lvlChip(level) {
    const lv = Math.max(0, Math.min(4, Number(level) || 0));
    const c = span('rc-lvl lvl-' + lv);
    const meter = span('rc-meter');
    for (let i = 0; i < 5; i++) {
      const bar = document.createElement('i');
      if (i <= lv) bar.className = 'on';
      meter.appendChild(bar);
    }
    c.appendChild(meter);
    c.appendChild(document.createTextNode(LEVEL_LABEL[lv]));
    return c;
  }

  function printNote(prefix, text) {
    const n = div('rc-print');
    n.append(span('rc-print-lbl', '🖨 ' + prefix + ':'), span('rc-print-txt', text));
    return n;
  }

  /* شارة الداعم: نادي المعجبين أولًا (💎 نادي X)، وإلا ليفل الشرف (Lv X) */
  function supChip(fanLevel, userLevel) {
    if (fanLevel > 0) return span('rc-sup', '💎 نادي ' + fanLevel);
    if (userLevel > 0) return span('rc-sup-lvl', 'Lv ' + userLevel);
    return null;
  }

  /* ذاكرة مستويات المشاهدين: ليفل الشرف قد يصل في التعليق/الهدية ولا يصل في حدث الدخول —
     نحفظ الأعلى لكل مستخدم، وأي حدث منه (بعد أول مرة خلال ٤ دقائق) يُشغّل دخوله المميز في الأرورا */
  const userLevelCache = new Map();
  const vipShownAt = new Map();
  function noteUserLevel(user, lv) {
    const eff = Math.max(Number(lv) || 0, userLevelCache.get(user) || 0);
    if (eff > 0) userLevelCache.set(user, eff);
    return eff;
  }
  function maybeVipAurora(user, effLevel, avatar) {
    if (!effLevel || effLevel < 6) return false;
    const key = String(user).toLowerCase();
    const now = Date.now();
    if (vipShownAt.has(key) && now - vipShownAt.get(key) < 240000) return false;
    vipShownAt.set(key, now);
    if (effLevel > 15) showAurora(user, avatar, 'vip', effLevel);
    else showAurora(user, avatar, 'mid', effLevel);
    return true;
  }

  /* مكدّس جانبي ملاصق للصورة المطبوعة: فقاعات متراصة بارتفاعاتها الحقيقية وفجوة صغيرة ثابتة بينها
     (بلا فراغات بعيدة وبلا تداخل)، وعند اختفاء فقاعة ينزل الباقي بانسياب ليغلق مكانها. */
  const SIDE_LIFE_MS = (DEMO || SIMULATE) ? 9000 : 60000;   // عمر كل حدث جانبي (التجريبي/المحاكاة ٩ ثوانٍ، اللايف دقيقة)
  const SIDE_BASE = 510;        // قاع أدنى صف من القائمة اليمنى (ينتهي فوق صندوق الأرورا مباشرة)
  const SIDE_GAP = 18;          // فجوة ثابتة صغيرة بين الفقاعات المتراصة
  const SIDE_MAX = 4;           // أقصى فقاعات ظاهرة معًا (٤ لتناسق الشكل)
  const SIDE_TOP_MAX = 1460;    // أقصى امتداد رأسي للمكدس (يبقي قمته أسفل اللوحة العلوية)
  const sideStack = [];         // { el, h } من الأسفل للأعلى

  function layoutSideStack() {
    let y = SIDE_BASE;
    for (const it of sideStack) {
      if (it.el.isConnected) {
        const nh = it.el.offsetHeight;
        if (nh > 0) it.h = nh;
        it.el.style.bottom = y + 'px';
      }
      y += it.h + SIDE_GAP;
    }
  }

  /* كل سطر: [صورة المشاهد] [النص] [أيقونة الحدث الملوّنة] — مع درجة الشدة */
  function addLine(kind, avatar, user, build, level, attempt) {
    /* نسخة الدول: العمود الأيسر مخصص للوحة ترتيب الدول فقط (انظر لوحة الدول أسفل) —
       فقاعات الأحداث العابرة معطّلة هنا حتى لا تزاحم اللوحة أبدًا. */
    return;
    const retry = () => {
      if ((attempt || 0) > 450) return;  // انتظار طويل لدور المكدس (الحدث يعيش دقيقة كاملة في اللايف)
      setTimeout(() => addLine(kind, avatar, user, build, level, (attempt || 0) + 1), 400);
    };
    if (sideStack.length >= SIDE_MAX) { retry(); return; }
    const empty = $('tapeEmpty');
    if (empty) empty.remove();
    const lv = Math.max(0, Math.min(4, Number(level) || 0));
    const el = div('rc ev-' + kind + ' lvl-' + lv + ' lane-l');
    const av = span('rc-av');
    const avIn = span('rc-av-in');
    fillAvatar(avIn, avatar, user);
    av.appendChild(avIn);
    el.appendChild(av);
    const body = div('rc-body');
    el.appendChild(body);
    build(el, body);
    /* يبدأ من القاع ثم يصعد لموضعه في المكدّس بجانب الصورة المطبوعة */
    el.style.bottom = SIDE_BASE + 'px';
    if (DEMO || SIMULATE) el.style.animationDuration = '9s';
    el.style.setProperty('--jx', '0px');
    el.style.setProperty('--rot', '0deg');
    tapeLines.appendChild(el);
    fitSideBubble(el);
    let h = el.offsetHeight || 120;
    let top = SIDE_BASE + h;
    for (const it of sideStack) top += it.h + SIDE_GAP;
    if (top > SIDE_TOP_MAX) {
      /* الفقاعة أطول من المساحة المتبقية: صغّر نصّها درجةً درجةً ليلائم بدل رفضها */
      let stackSoFar = SIDE_BASE;
      for (const it of sideStack) stackSoFar += it.h + SIDE_GAP;
      let guardN = 0;
      while (top > SIDE_TOP_MAX && guardN++ < 3) {
        const txEl = el.querySelector('.rc-text');
        if (!txEl) break;
        const curMH = parseFloat(getComputedStyle(txEl).maxHeight) || 185;
        const nextMH = Math.max(55, curMH - (top - SIDE_TOP_MAX) - 8);
        if (nextMH >= curMH) break;
        txEl.style.maxHeight = nextMH + 'px';
        fitTextEl(txEl, parseFloat(getComputedStyle(txEl).fontSize) || 38, 17);
        h = el.offsetHeight || h;
        top = stackSoFar + h;
      }
    }
    if (top > SIDE_TOP_MAX) { el.remove(); retry(); return; }
    const item = { el: el, h: h };
    sideStack.push(item);
    el.style.transition = 'none';
    layoutSideStack();
    void el.offsetWidth;
    el.style.transition = '';
    setTimeout(() => {
      const plq = document.getElementById('plaque');
      if (plq) { plq.classList.remove('arrive'); void plq.offsetWidth; plq.classList.add('arrive'); setTimeout(() => plq.classList.remove('arrive'), 650); }
      if (el.isConnected) el.remove();
      const ix = sideStack.indexOf(item);
      if (ix >= 0) sideStack.splice(ix, 1);
      layoutSideStack();
    }, SIDE_LIFE_MS);
  }

  /* ================= لوحة الدول (العمود الأيسر) =================
     المتابع يذكر بلده (عربي/إنجليزي/رمز/علم) في تعليق فيُسجَّل ونقاطه وتفاعله
     (لايك/مشاركة/متابعة/هدية) ترفع رصيد دولته في الترتيب. الهدية أقوى تأثيرًا. */
  const COUNTRY_DEFS = [
    ['EG','مصر',['مصر','المصري','مصري','egypt','eg']],
    ['SA','السعودية',['السعوديه','المملكه العربيه السعوديه','سعودي','السعودي','saudi arabia','saudi','ksa','sa']],
    ['AE','الإمارات',['الامارات','الاماراتيه','الامارتي','uae','emirates','دبي','ابوظبي','ae']],
    ['QA','قطر',['القطري','قطري','qatar','qa']],
    ['KW','الكويت',['الكويتي','كويتي','kuwait','kw']],
    ['BH','البحرين',['البحريني','بحريني','bahrain','bh']],
    ['OM','عمان',['العماني','عماني','oman','om']],
    ['JO','الأردن',['الاردن','الاردني','اردني','jordan','jo']],
    ['LB','لبنان',['اللبناني','لبناني','lebanon','lb']],
    ['SY','سوريا',['السوري','سوري','سوريا','syria','sy']],
    ['IQ','العراق',['العراقي','عراقي','iraq','iq']],
    ['YE','اليمن',['اليمني','يمني','yemen','ye']],
    ['PS','فلسطين',['الفلسطيني','فلسطيني','palestine','ps']],
    ['MA','المغرب',['المغربي','مغربي','morocco','ma']],
    ['DZ','الجزائر',['الجزايري','جزايري','algeria','dz']],
    ['TN','تونس',['التونسي','تونسي','tunisia','tn']],
    ['LY','ليبيا',['الليبي','ليبي','libya','ly']],
    ['SD','السودان',['السوداني','سوداني','sudan','sd']],
    ['MR','موريتانيا',['الموريتاني','موريتاني','mauritania','mr']],
    ['SO','الصومال',['الصومالي','صومالي','somalia','so']],
    ['DJ','جيبوتي',['الجيبوتي','djibouti','dj']],
    ['KM','جزر القمر',['القمر','comoros','km']],
    ['US','أمريكا',['الولايات المتحده','الولايات المتحده الامريكيه','امريكا','امريكي','usa','america','united states','us']],
    ['GB','بريطانيا',['بريطانيا','انجلترا','المملكه المتحده','بريطاني','britain','england','uk','great britain','gb']],
    ['FR','فرنسا',['الفرنسي','فرنسي','فرنسا','france','fr']],
    ['DE','ألمانيا',['الالماني','الماني','المانيا','germany','de']],
    ['TR','تركيا',['التركي','تركي','turkey','turkiye','tr']],
    ['IR','إيران',['الايراني','ايراني','ايران','iran','ir']],
    ['PK','باكستان',['الباكستاني','باكستاني','pakistan','pk']],
    ['IN','الهند',['الهندي','هندي','الهند','india','in']],
    ['BD','بنغلاديش',['البنغلاديشي','bangladesh','bd']],
    ['ID','إندونيسيا',['الاندونيسي','اندونيسيا','indonesia','id']],
    ['MY','ماليزيا',['الماليزي','ماليزيا','malaysia','my']],
    ['PH','الفلبين',['الفلبيني','فلبيني','philippines','ph']],
    ['CN','الصين',['الصيني','صيني','الصين','china','cn']],
    ['JP','اليابان',['الياباني','ياباني','اليابان','japan','jp']],
    ['KR','كوريا',['كوريا الجنوبيه','كوريا','korea','south korea','kr']],
    ['CA','كندا',['الكندي','كندي','كندا','canada','ca']],
    ['AU','أستراليا',['الاسترالي','استرالي','استراليا','australia','au']],
    ['BR','البرازيل',['البرازيلي','برازيلي','brazil','br']],
    ['AR','الأرجنتين',['الارجنتيني','ارجنتيني','الارجنتين','argentina','ar']],
    ['ES','إسبانيا',['الاسباني','اسباني','اسبانيا','spain','es']],
    ['IT','إيطاليا',['الايطالي','ايطالي','ايطاليا','italy','it']],
    ['NL','هولندا',['الهولندي','هولندا','netherlands','holland','nl']],
    ['SE','السويد',['السويدي','سويدي','السويد','sweden','se']],
    ['NO','النرويج',['النرويجي','نرويجي','النرويج','norway','no']],
    ['DK','الدنمارك',['الدنماركي','دنماركي','denmark','dk']],
    ['FI','فنلندا',['الفنلندي','فنلندا','finland','fi']],
    ['PL','بولندا',['البولندي','بولندا','poland','pl']],
    ['UA','أوكرانيا',['الاوكراني','اوكرانيا','ukraine','ua']],
    ['RU','روسيا',['الروسي','روسي','روسيا','russia','ru']],
    ['GR','اليونان',['اليوناني','يوناني','اليونان','greece','gr']],
    ['PT','البرتغال',['البرتغالي','برتغالي','portugal','pt']],
    ['MX','المكسيك',['المكسيكي','مكسيكي','المكسيك','mexico','mx']],
    ['ZA','جنوب أفريقيا',['جنوب افريقيا','south africa','za']],
    ['NG','نيجيريا',['النيجيري','نيجيريا','nigeria','ng']],
    ['KE','كينيا',['الكيني','كينيا','kenya','ke']],
    ['ET','إثيوبيا',['الاثيوبي','اثيوبيا','ethiopia','et']],
    ['GH','غانا',['الغاني','غانا','ghana','gh']],
    ['CH','سويسرا',['السويسري','سويسرا','switzerland','ch']],
    ['AT','النمسا',['النمساوي','النمسا','austria','at']],
    ['BE','بلجيكا',['البلجيكي','بلجيكا','belgium','be']],
    ['AF','أفغانستان',['الافغاني','افغانستان','afghanistan','af']],
    ['LK','سريلانكا',['سريلانكا','sri lanka','lk']],
    ['NP','نيبال',['النيبالي','نيبال','nepal','np']],
    ['TH','تايلاند',['التايلندي','تايلاند','thailand','th']],
    ['VN','فيتنام',['الفيتنامي','فيتنام','vietnam','vn']],
    ['SG','سنغافورة',['سنغافوره','singapore','sg']],
    ['NZ','نيوزيلندا',['نيوزيلندا','new zealand','nz']],
    ['IE','أيرلندا',['ايرلندا','ireland','ie']],
    ['CZ','التشيك',['التشيك','czech','cz']],
    ['RO','رومانيا',['الروماني','رومانيا','romania','ro']],
    ['HU','المجر',['المجري','المجر','hungary','hu']],
    ['HR','كرواتيا',['الكرواتي','كرواتيا','croatia','hr']],
    ['RS','صربيا',['الصربي','صربيا','serbia','rs']],
    ['BG','بلغاريا',['البلغاري','بلغاريا','bulgaria','bg']],
  ];
  function normCountryText(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/[\u064B-\u065F\u0670]/g, '').replace(/\u0640/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .toLowerCase();
  }
  const COUNTRY_MAP = {};
  COUNTRY_DEFS.forEach((d) => {
    COUNTRY_MAP[d[0]] = { code: d[0], ar: d[1], aliases: d[2].concat([d[1]]).map((a) => normCountryText(a)) };
  });
  function flagOf(code) {
    return String(code).toUpperCase().split('').map((ch) => String.fromCodePoint(127397 + ch.charCodeAt(0))).join('');
  }
  function detectCountry(text) {
    const raw = String(text === undefined || text === null ? '' : text);
    let m;
    const flagRe = /[\u{1F1E6}-\u{1F1FF}]{2}/gu;
    while ((m = flagRe.exec(raw))) {
      const cps = Array.from(m[0]).map((ch) => ch.codePointAt(0) - 127397);
      const code = String.fromCharCode(cps[0], cps[1]);
      if (COUNTRY_MAP[code]) return code;
    }
    const clean = normCountryText(raw).replace(/[^\u0600-\u06FFa-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!clean) return null;
    const tokens = clean.split(' ');
    /* رموز الدول القصيرة (EG/US/IN) لا تُقبل إلا بأحرف كبيرة في النص الأصلي
       حتى لا تلتبس بكلمات إنجليزية عادية مثل in/us/no */
    const upperTokens = raw.split(/[^A-Za-z]+/).filter(Boolean);
    let best = null, bestLen = -1;
    for (const code in COUNTRY_MAP) {
      const aliases = COUNTRY_MAP[code].aliases;
      for (let i = 0; i < aliases.length; i++) {
        const a = aliases[i];
        let hit = false;
        if (/^[a-z]{2}$/.test(a)) hit = upperTokens.indexOf(a.toUpperCase()) >= 0;
        else if (a.indexOf(' ') >= 0) hit = (' ' + clean + ' ').indexOf(' ' + a + ' ') >= 0;
        else if (/[a-z]/.test(a)) hit = tokens.indexOf(a) >= 0;
        else hit = clean.indexOf(a) >= 0;
        if (hit && a.length > bestLen) { best = code; bestLen = a.length; }
      }
    }
    return best;
  }

  /* ===== لوحة الأبرز: الأشخاص لا الدول (بلا أعلام) ===== */
  const BOARD_KEY = 'galaxypro-board-v1';
  const OLD_BOARD_KEY = 'galaxypro-old-v1';
  const BOARD_TOP_N = 5;
  const PTS = { comment: 5, follow: 8, share: 10, likePer: 5, giftDiamond: 2, join: 1 };
  let persons = {}; /* key -> {name, avatar, score, carry, lastC, lastF, lastS, lastAt} */
  const boardEls = {};
  let boardSaveT = null;
  function boardKeyOf(u) { return cleanName(u).toLowerCase(); }
  function personEntry(user, avatar) {
    const k = boardKeyOf(user);
    let p = persons[k];
    if (!p) {
      p = { name: cleanName(user), avatar: avatar || '', score: 0, carry: 0, lastC: 0, lastF: 0, lastS: 0, lastAt: Date.now() };
      persons[k] = p; sortedCache = null;
    } else {
      p.name = cleanName(user);
      if (avatar) p.avatar = avatar;
    }
    return p;
  }
  function personAward(p, add) {
    if (!add) return 0;
    p.score += add;
    sortedCache = null;
    p.lastAt = Date.now();
    renderBoard();
    saveBoardSoon();
    return add;
  }
  /* أي حدث من شخص يرفع رصيده ويدخله مجرة الصور ـ الهدية الأقوى تأثيرًا */
  /* قائمة شكر الصورة العلوية: كل شخص مرة واحدة في كل جولة (بلا تكرار للصورة نفسها) */
  const archThankQueue = [];
  const archShownAt = {};
  const likeCredit = {};
  let sessionLikeTotal = 0;
  function enqueueArchThank(user, kind, lvl) {
    const priOf = (k) => ({ gift: 0, welcome: 1, share: 2, like: 3 })[k];
    if (priOf(kind) === undefined) return;
    const key = boardKeyOf(user);
    const now = Date.now();
    const lv = Math.max(0, Number(lvl) || 0);
    const existing = archThankQueue.find((q) => q.userKey === key);
    if (existing) { if (lv > (existing.lvl || 0)) existing.lvl = lv; if (priOf(kind) < priOf(existing.kind)) { existing.kind = kind; archThankQueue.sort((a, b) => priOf(a.kind) - priOf(b.kind)); } return; }
    if (kind !== 'gift' && now - (archShownAt[key] || 0) < 25000) return;
    archThankQueue.push({ userKey: key, kind: kind, lvl: lv });
    archThankQueue.sort((a, b) => priOf(a.kind) - priOf(b.kind)); /* الأولوية حسب النوع */
    if (archThankQueue.length > 12) archThankQueue.length = 12;
  }
  function personTouch(user, avatar, kind, msg) {
    msg = msg || {};
    const isNewPerson = !persons[boardKeyOf(user)];
    const p = personEntry(user, avatar);
    if (typeof ensureGalaxyOrb === 'function') { const touchOrb = ensureGalaxyOrb(p, kind, isNewPerson); if (touchOrb) touchOrb.lastKind = kind; }
    const now = Date.now();
    if (kind === 'comment') {
      if (now - (p.lastC || 0) < 20000) { renderBoard(); return 0; }
      p.lastC = now;
      return personAward(p, PTS.comment);
    }
    if (kind === 'follow') {
      if (now - (p.lastF || 0) < 15000) return 0;
      p.lastF = now;
      return personAward(p, PTS.follow);
    }
    if (kind === 'share') {
      if (now - (p.lastS || 0) < 15000) return 0;
      p.lastS = now;
      enqueueArchThank(user, 'share', Number(msg.fanLevel) || 0);
      return personAward(p, PTS.share);
    }
    if (kind === 'join') { enqueueArchThank(user, 'welcome', Number(msg.fanLevel) || 0); return personAward(p, PTS.join); }
    if (kind === 'gift') {
      const per = Math.max(2, (Number(msg.diamonds) || 0) * PTS.giftDiamond);
      enqueueArchThank(user, 'gift', Number(msg.fanLevel) || 0);
      return personAward(p, per * Math.max(1, Number(msg.count) || 1));
    }
    if (kind === 'like') {
      const beforeLike = sessionLikeTotal;
      sessionLikeTotal += Math.max(0, Number(msg.count) || 0);
      if (Math.floor(sessionLikeTotal / 100) > Math.floor(beforeLike / 100)) enqueueArchThank(user, 'like', Number(msg.fanLevel) || 0);
      p.carry = (p.carry || 0) + Math.max(0, Number(msg.count) || 0);
      const add = Math.floor(p.carry / PTS.likePer);
      p.carry = p.carry % PTS.likePer;
      return personAward(p, add);
    }
    return 0;
  }
  let sortedCache = null;
  function sortedPersons() {
    if (!sortedCache) sortedCache = Object.keys(persons).map((k) => persons[k]).sort((a, b) => b.score - a.score);
    return sortedCache;
  }
  /* القائمة اليمنى: صفوف أشخاص عائمة بلا صناديق (صورة + اسم + نقاط فقط،
     بلا خلفية ولا حدود ولا ظل صندوق) فوق مجرة الصور */
  /* القائمة اليمنى بلا صناديق ولا فقاعات إطلاقًا: الأشخاص يعيشون داخل مجرة الصور فقط
     (الأبرز في المنتصف، والثلاثة الأوائل بأسمائهم فوق صورهم) — البيانات تبقى محفوظة لقيادة المجرة */
  function renderBoard() {
    for (const key in boardEls) { boardEls[key].el.remove(); delete boardEls[key]; }
    updateGalaxy();
    updateLeaderFx();
  }
  function saveBoardSoon() {
    if (boardSaveT) return;
    boardSaveT = setTimeout(() => {
      boardSaveT = null;
      try { localStorage.setItem(BOARD_KEY, JSON.stringify(persons)); } catch (e) {}
    }, 250);
  }
  function loadBoard() { sortedCache = null;
    try {
      const raw = localStorage.getItem(BOARD_KEY);
      if (raw) { persons = JSON.parse(raw) || {}; return; }
    } catch (e) { persons = {}; }
    /* هجرة أولى من لوحة الدول القديمة: مجموع نقاط كل عضو يصبح رصيده الشخصي */
    try {
      const oldRaw = localStorage.getItem(OLD_BOARD_KEY);
      if (oldRaw) {
        const old = JSON.parse(oldRaw) || {};
        for (const code in old) {
          const e = old[code];
          if (!e || !e.members) continue;
          for (const k in e.members) {
            const m = e.members[k];
            if (!m || !m.name) continue;
            const p = personEntry(m.name, m.avatar || '');
            p.score += (Number(m.pts) || 0);
          }
        }
        if (Object.keys(persons).length) saveBoardSoon();
      }
    } catch (e) { /* تجاهل بيانات قديمة تالفة */ }
  }
  function resetBoard() {
    persons = {}; sortedCache = null;
    try { localStorage.removeItem(BOARD_KEY); } catch (e) {}
    renderBoard();
    clearGalaxyOrbs();
  }

  /* ===== مجرة المتفاعلين: صور المشاركين تدور بمدارات إهليجية بالخلفية،
     والأبرز في المنتصف الأكبر الأوضح — وتذوب جزئيًا خلف اللوحة ===== */
  const galaxyEl = $('countryGalaxy');
  const galaxyGoalEl = $('galaxyGoal');
  /* أهداف وضع الثعبان تتناوب كل دورة: الصدارة تقف عند الهدف وبقية الصور تشق طريقها إليه */
  const SNAKE_WAYPOINTS = [
    { x: 420, y: 170, dx: -0.55, dy: 0.83 },
    { x: 100, y: 660, dx: 0.55, dy: -0.83 },
    { x: 420, y: 640, dx: -0.55, dy: -0.83 },
    { x: 100, y: 210, dx: 0.83, dy: 0.55 },
  ];
  let cycleShift = 48000, snakeTriggeredCycle = -1, snakeReactAt = 0; /* يبدأ العرض من الكاروسيل مباشرة حتى تظهر الحركات فورًا بدل انتظار المدار الطويل */
  const galaxyOrbs = [];
  const dyingOrbs = []; /* صور مخلاة تخرج للأعلى متلاشية ثم تُزال، وتحل الجديدة محلها بانزلاقها */
  /* مسرح انتظار الداخلين الجدد فوق صندوق الأرورا: لا يقتحمون التشكيل الحالي،
     ويندمجون في المجرة عند انتقالة الحركة التالية (أو فور تفاعلهم) */
  const stagingOrbs = [];
  const galaxyByUser = new Map();
  /* بلور الصور المخلة: قائمة دائمة (تُحفظ لكل شخص) + شدة ٧٠٪ افتراضيًا، والاسترجاع من لوحة التحكم في أي وقت */
  const BLUR_KEY = 'galaxypro-blurred-v1';
  const BLUR_LEVEL_KEY = 'galaxypro-blurlevel-v1';
  const blurredSet = new Set();
  try { const bl = JSON.parse(localStorage.getItem(BLUR_KEY) || '[]'); if (Array.isArray(bl)) bl.forEach((k) => blurredSet.add(String(k))); } catch (e) {}
  let blurLevel = 70;
  try { const bvRaw = localStorage.getItem(BLUR_LEVEL_KEY); if (bvRaw !== null && bvRaw !== '') { const bv = Number(bvRaw); if (isFinite(bv)) blurLevel = Math.max(0, Math.min(100, bv)); } } catch (e) {}
  function saveBlurred() { try { localStorage.setItem(BLUR_KEY, JSON.stringify([...blurredSet])); } catch (e) {} }
  function applyBlurredClass(o) { if (o && o.el) o.el.classList.toggle('orb-blurred', blurredSet.has(o.userKey)); }

  /* ===== السبحة الذكية: عدّ جماعي من المشاهدين (تعليق ذكر اللحظة مرة لكل مستخدم بالدورة + دخول + كل ١٠٠ إعجاب) ===== */
  const TASBIH_KEY = 'galaxypro-tasbih-v1';
  let tasbihOn = true, tasbihTarget = 33, tasbihProgress = 0, tasbihTotal = 0, tasbihRound = 0, tasbihLikeCarry = 0, tasbihDhikrAr = '';
  const tasbihCounted = new Set();
  let tasbihMinuteWin = 0, tasbihMinuteCount = 0;
  try {
    const tj = JSON.parse(localStorage.getItem(TASBIH_KEY) || 'null');
    if (tj) {
      tasbihOn = tj.on !== false;
      if ([33, 99].includes(Number(tj.target))) tasbihTarget = Number(tj.target);
      tasbihProgress = Math.max(0, Math.floor(Number(tj.progress) || 0));
      tasbihTotal = Math.max(0, Math.floor(Number(tj.total) || 0));
      tasbihRound = Math.max(0, Math.floor(Number(tj.round) || 0));
      if (Array.isArray(tj.counted)) tj.counted.slice(-300).forEach((k) => tasbihCounted.add(String(k)));
    }
  } catch (e) {}
  function tasbihSave() { try { localStorage.setItem(TASBIH_KEY, JSON.stringify({ on: tasbihOn, target: tasbihTarget, progress: tasbihProgress, total: tasbihTotal, round: tasbihRound, counted: [...tasbihCounted].slice(-300) })); } catch (e) {} }
  function tasbihNorm(s) { return String(s || '').replace(/[\u064B-\u0652\u0670]/g, '').replace(/[\u0625\u0623\u0622]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ').trim(); }
  function tasbihRender() {
    const box = $('tasbihBox');
    if (!box) return;
    box.style.display = tasbihOn ? '' : 'none';
    if (!tasbihOn) return;
    const beadsBox = box.querySelector('.tasbih-beads');
    if (beadsBox && !beadsBox.children.length) {
      for (let i = 0; i < 33; i++) { const sp = document.createElement('span'); sp.className = 'tasbih-bead'; beadsBox.appendChild(sp); }
    }
    const filled = Math.round((tasbihProgress / Math.max(1, tasbihTarget)) * 33);
    box.querySelectorAll('.tasbih-bead').forEach((el, i) => {
      el.classList.toggle('done', i < filled);
      el.classList.toggle('current', i === filled && tasbihProgress < tasbihTarget);
    });
    const medal = $('tasbihMedal');
    if (medal) medal.textContent = String(tasbihProgress);
  }
  function tasbihReset() {
    tasbihProgress = 0; tasbihTotal = 0; tasbihRound++; tasbihCounted.clear(); tasbihLikeCarry = 0;
    tasbihSave(); tasbihRender();
  }
  function tasbihAdvance(userKey) {
    if (!tasbihOn) return;
    const nowMin = Math.floor(Date.now() / 60000);
    if (nowMin !== tasbihMinuteWin) { tasbihMinuteWin = nowMin; tasbihMinuteCount = 0; }
    if (userKey) {
      const ck = userKey + ':' + tasbihRound;
      if (tasbihCounted.has(ck) || tasbihMinuteCount >= 30) return;
      tasbihCounted.add(ck);
      if (tasbihCounted.size > 400) tasbihCounted.delete(tasbihCounted.values().next().value);
    }
    tasbihMinuteCount++;
    tasbihProgress++; tasbihTotal++;
    if (tasbihProgress >= tasbihTarget) {
      tasbihProgress = 0; tasbihRound++; tasbihCounted.clear();
      if (scene) { scene.classList.add('tasbih-complete'); setTimeout(() => scene.classList.remove('tasbih-complete'), 1900); }
    }
    tasbihSave(); tasbihRender();
  }
  function tasbihOnComment(msg, user) {
    if (!tasbihOn) return;
    const raw = tasbihNorm(msg.text || '');
    const cur = tasbihNorm(tasbihDhikrAr);
    if (!raw || !cur) return;
    const wordsOk = raw.split(' ').filter(Boolean).length >= 2 || raw.length >= 8;
    if (wordsOk && (cur.indexOf(raw) >= 0 || raw.indexOf(cur) >= 0)) tasbihAdvance(boardKeyOf(user));
  }
  tasbihRender();
  let galaxySeq = 0;
  let galaxyFlashT = null;
  function updateGalaxy() {
    /* بلا قائمة بعد الآن: المجرة تبقى كاملة الوضوح دائمًا (لا ذوبان خلف شيء) */
    if (!galaxyEl) return;
    galaxyEl.classList.remove('galaxy-dim', 'galaxy-flash');
  }
  /* وضوح أعلى للصور باحترام كامل لسياسة تيك توك: نأخذ الصورة بالرابط كما ورد من حدث البث تمامًا
     (عبر وكيل الجسر المحلي الموجود أصلًا /api/avatar لنطاقات تيك توك فقط)، ونعالجها محليًا في الذاكرة
     بحِدّة خفيفة (Unsharp) — بلا أي تعديل على الروابط الموقعة، بلا تخزين على القرص، وبلا أي نشر خارجي.
     عند أي فشل تبقى الصورة الأصلية المعروضة فورًا كما هي (المعالجة خلفية متسلسلة بلا أي تأخير عرض) */
  const avatarSharpCache = new Map();
  /* طابور معالجة متسلسل خفيف: صورة واحدة في كل مرة وبينها فواصل قصيرة حتى لا تتأثر الفريمات أبدًا */
  const avatarSharpQueue = [];
  let avatarSharpBusy = false;
  function pumpSharpQueue() {
    if (avatarSharpBusy) return;
    const job = avatarSharpQueue.shift();
    if (!job) return;
    avatarSharpBusy = true;
    const finish = (v) => { avatarSharpBusy = false; job.done(v); setTimeout(pumpSharpQueue, 90); };
    sharpenAvatarNow(job.src, finish);
  }
  function sharpenAvatar(src, done) {
    if (avatarSharpCache.has(src)) { done(avatarSharpCache.get(src)); return; }
    avatarSharpQueue.push({ src: src, done: done });
    pumpSharpQueue();
  }
  function sharpenAvatarNow(src, done) {
    if (avatarSharpCache.has(src)) { done(avatarSharpCache.get(src)); return; }
    /* عبر وكيل الجسر المحلي (/api/avatar) لنفس الأصل فتُقرأ الصورة في Canvas بلا مشكلة CORS؛
       الرابط نفسه كما هو دون أي تعديل. وإن كان أصلًا وكيلًا أو فشل الوكيل نرجع للرابط المباشر ثم للأصل المعروض */
    const viaProxy = (u) => '/api/avatar?u=' + encodeURIComponent(u);
    const candidates = (src.indexOf('/api/avatar') >= 0) ? [src] : [viaProxy(src), src];
    let ci = 0;
    const tryNext = () => {
      if (ci >= candidates.length) { done(null); return; }
      const url = candidates[ci++];
      const probe = new Image();
      probe.crossOrigin = 'anonymous';
      const to = setTimeout(() => tryNext(), 5000);
      probe.onload = () => {
        clearTimeout(to);
        try {
          const S = 320, cv = document.createElement('canvas');
          cv.width = S; cv.height = S;
          const cx = cv.getContext('2d', { willReadFrequently: true });
          cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
          cx.filter = 'contrast(1.10) saturate(1.16) brightness(1.03)';
          const sc = Math.max(S / probe.naturalWidth, S / probe.naturalHeight);
          const dw = probe.naturalWidth * sc, dh = probe.naturalHeight * sc;
          cx.drawImage(probe, (S - dw) / 2, (S - dh) / 2, dw, dh);
          cx.filter = 'none';
          /* حِدّة Unsharp خفيفة (نواة التفاف) مرة واحدة عند التحميل فقط */
          const idd = cx.getImageData(0, 0, S, S), d8 = idd.data, src8 = new Uint8ClampedArray(d8);
          const amt = 0.42;
          for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) {
            const pi = (y * S + x) * 4;
            for (let ch = 0; ch < 3; ch++) {
              const c0 = src8[pi + ch];
              d8[pi + ch] = c0 + amt * (4 * c0 - src8[pi - 4 + ch] - src8[pi + 4 + ch] - src8[pi - S * 4 + ch] - src8[pi + S * 4 + ch]);
            }
          }
          cx.putImageData(idd, 0, 0);
          const out = cv.toDataURL('image/jpeg', 0.88);
          avatarSharpCache.set(src, out);
          if (avatarSharpCache.size > 60) avatarSharpCache.delete(avatarSharpCache.keys().next().value);
          done(out);
        } catch (e) { tryNext(); }
      };
      probe.onerror = () => { clearTimeout(to); tryNext(); };
      probe.src = url;
    };
    tryNext();
  }
  function setOrbPhoto(o, avatar) {
    const old = o.clip.querySelector('img');
    if (old) old.remove();
    o.img = null;
    if (avatar) {
      const img = document.createElement('img');
      img.alt = o.name;
      img.src = avatar;
      img.addEventListener('error', () => img.remove());
      o.clip.appendChild(img);
      o.img = img;
      sharpenAvatar(avatar, (sharpSrc) => {
        if (sharpSrc && o.img === img && img.isConnected) img.src = sharpSrc;
      });
    }
  }
  /* حد صور المجرة: 16 صورة (تشكيلات مقروءة بلا ازدحام: القلب والهرم 15 + الصدارة) مع تدوير عادل */
  const GALAXY_CAP = 16;
  let galaxyRotateAt = performance.now();
  function evictLowestGalaxyOrb() {
    if (!galaxyOrbs.length) return -1;
    /* إخلاء عادل: الأقدم بقاءً في المجرة يخرج أولًا (خارج التوب 3، وبعد minimum بقاء ٢٠ ثانية وبلا نبضة حديثة)؛ الأدنى نقاطًا عند التساوي */
    const now = performance.now();
    const top3 = new Set(sortedPersons().slice(0, 3).map((p) => boardKeyOf(p.name)));
    let mi = -1, bestAge = -1, bestScore = Infinity;
    for (let i = 0; i < galaxyOrbs.length; i++) {
      const o = galaxyOrbs[i];
      if (top3.has(o.userKey)) continue;
      const age = now - (o.enteredAt || 0);
      if (age < 20000) continue;
      if (o.pulseAt && now - o.pulseAt < 6000) continue;
      const sc = persons[o.userKey] ? persons[o.userKey].score : 0;
      if (age > bestAge || (age === bestAge && sc < bestScore)) { mi = i; bestAge = age; bestScore = sc; }
    }
    if (mi < 0) { /* الكل محمي حديثًا أو توب3: أقدم غير التوب3 على أي حال */
      let oldest = Infinity;
      for (let i = 0; i < galaxyOrbs.length; i++) {
        const o = galaxyOrbs[i];
        if (top3.has(o.userKey)) continue;
        if ((o.enteredAt || 0) < oldest) { oldest = o.enteredAt || 0; mi = i; }
      }
    }
    if (mi < 0) mi = 0;
    const ev = galaxyOrbs.splice(mi, 1)[0];
    galaxyByUser.delete(ev.userKey);
    /* خروج للأعلى متلاشيًا بدل الاختفاء الفوري، والجديدة تحل محلها في اللحظة نفسها بانزلاقها */
    ev.el.style.zIndex = '25';
    dyingOrbs.push({ el: ev.el, x: (ev.x !== undefined ? ev.x : 540), y: (ev.y !== undefined ? ev.y : 440), sc: (ev._sc || 1), vx: (ev.vx || 0), vy: (ev.vy || 0), born: performance.now() });
    return mi; /* خانة الفراغ: الصورة الجديدة تحل هنا بالضبط فلا تنزاح بقية الصور خانة */
  }
  /* تدوير المجرة بفواصل عشوائية ٧-١١ ثانية: يدخل الأعلى نقاطًا ممن خارجها ويخرج الأقدم، فيرى المشاهدون صور الجميع بالتناوب بلا إيقاع ثابت */
  let galaxyRotateGap = 7000 + Math.random() * 4000;
  function rotateGalaxyFair(t) {
    if (t - galaxyRotateAt < galaxyRotateGap) return;
    galaxyRotateAt = t;
    galaxyRotateGap = 7000 + Math.random() * 4000;
    /* لا إعادة ترقيم للصور الحالية: ترتيب المصفوفة ثابت حتى لا تقفز الصور لأماكن مجاورة أثناء التشكيل الجاري؛
       التبديل يكون بإدخال المرشح وإخلاء الأقدم فقط */
    const cand = sortedPersons().find((p) => p.score > 0 && !galaxyByUser.has(boardKeyOf(p.name)));
    if (!cand) return;
    const wasFull = galaxyOrbs.length >= GALAXY_CAP;
    const o = addGalaxyOrb(cand, false);
    if (!o) return;
    if (wasFull) {
      const sx = 120 + Math.random() * 840, sy = 900 + Math.random() * 420;
      o.x = sx; o.y = sy; o._sc = 0.9;
      o.joinAt = performance.now();
      o.joinFrom = { x: sx, y: sy, sc: 0.9 };
      o.vx = 0; o.vy = 0;
    }
    if (typeof updateLeaderFx === 'function') updateLeaderFx();
  }
  /* نقل صورة من مسرح الانتظار إلى المجرة: تنساب من مكانها الحالي إلى تشكيلها */
  function promoteStagedOrb(o) {
    const i = stagingOrbs.indexOf(o);
    if (i < 0) return;
    stagingOrbs.splice(i, 1);
    let insertIdx = -1;
    if (galaxyOrbs.length >= GALAXY_CAP) insertIdx = evictLowestGalaxyOrb();
    o.enteredAt = performance.now();
    /* اندماج طبيعي: نقطة البداية مكان الانتظار الحالي، والانزلاق ممتد ٢.٢ ثانية ثم يتسلم النابض بسرعته المشتقة */
    o.joinAt = performance.now();
    o.joinFrom = (o.x !== undefined) ? { x: o.x, y: o.y, sc: o._sc || 1.2 } : null;
    o.vx = 0; o.vy = 0;
    o.staged = false;
    o.el.classList.remove('galaxy-staged');
    /* تحل في خانة المخلاة نفسها (بلا إزاحة للبقية)، وإلا تُضاف للنهاية */
    if (insertIdx >= 0) galaxyOrbs.splice(insertIdx, 0, o); else galaxyOrbs.push(o);
    o.pulseAt = performance.now();
    if (typeof updateLeaderFx === 'function') updateLeaderFx();
  }
  function addGalaxyOrb(person, staged) {
    const key = boardKeyOf(person.name);
    let o = galaxyByUser.get(key);
    if (o) return o;
    let insertIdx = -1;
    if (!staged && galaxyOrbs.length >= GALAXY_CAP) insertIdx = evictLowestGalaxyOrb();
    const orb = div(staged ? 'galaxy-orb galaxy-photo galaxy-staged' : 'galaxy-orb galaxy-photo');
    const clip = span('galaxy-photo-clip');
    const init = span('av-init');
    init.textContent = (String(person.name || '').trim().charAt(0) || '?');
    clip.appendChild(init);
    orb.appendChild(clip);
    const nm = span('galaxy-orb-name');
    nm.textContent = person.name;
    nm.style.display = 'none';
    orb.appendChild(nm);
    const rankBadge = span('galaxy-rank');
    rankBadge.innerHTML = '<i>♛</i><b></b>';
    orb.appendChild(rankBadge);
    galaxyEl.appendChild(orb);
    const idx = galaxySeq++;
    const rx = 70 + (idx % 5) * 34 + (idx % 3) * 8;
    o = { el: orb, clip: clip, img: null, userKey: key, name: person.name, nameEl: nm, rankEl: rankBadge, rankNumEl: rankBadge.querySelector('b'), idx: idx, cx: 260, cy: 425, rx: rx, ry: Math.round(rx * 0.8), speed: 0.00009 * (1 + (idx % 4) * 0.18), phase: idx * (Math.PI * 2 / 24), enteredAt: performance.now() };
    applyBlurredClass(o);
    if (person.avatar) setOrbPhoto(o, person.avatar);
    if (staged) {
      o.staged = true;
      o.stagedAt = performance.now();
      /* منطقة الانتظار في الثلث الأسفل حصرًا (إحداثيات محلية: الشاشة = +480): توزيع عشوائي بعيد عن المنتظرين الحاليين */
      let hx = 90 + Math.random() * 900, hy = 880 + Math.random() * 460;
      for (let tr = 0; tr < 8; tr++) {
        let ok = true;
        for (const q of stagingOrbs) { const dx = (q.stHX || 540) - hx, dy = (q.stHY || 1100) - hy; if (dx * dx + dy * dy < 170 * 170) { ok = false; break; } }
        if (ok) break;
        hx = 90 + Math.random() * 900; hy = 880 + Math.random() * 460;
      }
      /* الولادة من ثقب الثلث الأسفل (مركز محلي 540,1120 = شاشة 540,1600): يبدأ عند حافة الثقب
         ويلتف للخارج حتى نقطة انتظاره العشوائية (stHX/stHY) خلال ١.٤ ثانية */
      const bAng0 = Math.atan2(hy - 1120, hx - 540);
      o.stHX = hx; o.stHY = hy; o.stAng0 = bAng0;
      o.x = 540 + Math.cos(bAng0) * 78; o.y = 1120 + Math.sin(bAng0) * 78;
      o.stVx = -Math.sin(bAng0) * 46; o.stVy = Math.cos(bAng0) * 46;
      stagingOrbs.push(o);
    } else if (insertIdx >= 0) {
      galaxyOrbs.splice(insertIdx, 0, o); /* تحل في خانة الفراغ: بقية الصور لا تنزاح */
    } else {
      galaxyOrbs.push(o);
    }
    galaxyByUser.set(key, o);
    return o;
  }
  function ensureGalaxyOrb(person, kind, isNewPerson) {
    /* الداخل الجديد (join لأول مرة) ينتظر في منطقة الاستقبال السفلية، ويدخل المجرة عند انتهاء
       الحركة الجارية (واحد كل نهاية تشكيل) حتى لو تفاعل أثناء انتظاره — تفاعله يظهر كنبضة في مكانه */
    const wantStaged = kind === 'join' && isNewPerson;
    let o = addGalaxyOrb(person, wantStaged);
    if (!o) return null;
    o.pulseAt = performance.now(); /* نبضة تفاعل فورية عند كل حدث من هذا الشخص (نفس ساعة rAF) */
    o.name = person.name;
    if (o.nameEl) o.nameEl.textContent = person.name;
    if (person.avatar && (!o.img || o.img.getAttribute('src') !== person.avatar)) setOrbPhoto(o, person.avatar);
    return o;
  }
  function clearGalaxyOrbs() {
    for (const o of galaxyOrbs) o.el.remove();
    galaxyOrbs.length = 0;
    for (const d of dyingOrbs) d.el.remove();
    dyingOrbs.length = 0;
    galaxyByUser.clear();
  }
  function seedGalaxyFromBoard() {
    sortedPersons().slice(0, 15).reverse().forEach((p) => { if (p.score > 0) addGalaxyOrb(p); });
    updateLeaderFx();
  }
  function initGalaxy() {
    if (!galaxyEl) return;
    [170, 270, 355].forEach((rx) => {
      const ring = div('galaxy-ring');
      ring.style.width = rx * 2 + 'px';
      ring.style.height = Math.round(rx * 1.16) + 'px';
      galaxyEl.appendChild(ring);
    });
    const contW = galaxyEl.clientWidth || 1080;
    const contH = galaxyEl.clientHeight || 1280;
    for (let i = 0; i < 30; i++) {
      const st = div('galaxy-star');
      st.style.left = (20 + Math.random() * (contW - 40)) + 'px';
      st.style.top = (16 + Math.random() * (contH - 32)) + 'px';
      st.style.animationDelay = (-Math.random() * 2.6).toFixed(2) + 's';
      const sc = 0.6 + Math.random() * 1.1;
      st.style.transform = 'scale(' + sc.toFixed(2) + ')';
      galaxyEl.appendChild(st);
    }
    /* فراشات مشهد القلب الدوّار: تدور حول نواة المجرة وجناحاها يرفرفان */
    const butterflies = [];
    const bfColors = ['#ffb3d9', '#ffd76a', '#9be7ff', '#c3b2ff', '#a7f3c9', '#ffb59e'];
    for (let bi = 0; bi < 6; bi++) {
      const bEl = div('galaxy-butterfly');
      bEl.innerHTML = '<i class="bf-wing bf-l"></i><i class="bf-wing bf-r"></i><i class="bf-body"></i>';
      bEl.style.setProperty('--bf', bfColors[bi]);
      galaxyEl.appendChild(bEl);
      butterflies.push({ el: bEl, phase: bi * (Math.PI * 2 / 6), radius: 112 + (bi % 3) * 24, speed: 0.00042 + (bi % 2) * 0.00013 });
    }
    /* نقاط منحنى القلب موزعة بالتساوي على طول القوس (تباعد مريح حتى عند قمة القلب) */
    const heartPts = [], heartCum = [0];
    for (let hi = 0; hi < 360; hi++) {
      const ht2 = (hi / 360) * Math.PI * 2 - Math.PI / 2;
      const hx2 = 260 + (16 * Math.pow(Math.sin(ht2), 3)) * 14.2;
      /* القلب موسّع ومعاد توسيطه حول المركز (كان صغيرًا ومزاحًا للأسفل): يملأ الثلث الأوسط كاملًا بلا تغيير شكله */
      const hy2 = 286.3 - (13 * Math.cos(ht2) - 5 * Math.cos(2 * ht2) - 2 * Math.cos(3 * ht2) - Math.cos(4 * ht2)) * 23.0;
      heartPts.push([hx2, hy2]);
      if (hi > 0) heartCum.push(heartCum[hi - 1] + Math.hypot(hx2 - heartPts[hi - 1][0], hy2 - heartPts[hi - 1][1]));
    }
    const heartTotal = heartCum[heartCum.length - 1] + Math.hypot(heartPts[0][0] - heartPts[359][0], heartPts[0][1] - heartPts[359][1]);
    function heartPointAt(dist) {
      let d = ((dist % heartTotal) + heartTotal) % heartTotal;
      let lo = 0, hi2 = heartCum.length - 1;
      while (lo < hi2 - 1) { const mid = (lo + hi2) >> 1; if (heartCum[mid] <= d) lo = mid; else hi2 = mid; }
      const segLen = Math.max(1, heartCum[lo + 1] - heartCum[lo]);
      const fr = Math.max(0, Math.min(1, (d - heartCum[lo]) / segLen));
      const p1 = heartPts[lo], p2 = heartPts[(lo + 1) % 360];
      return [p1[0] + (p2[0] - p1[0]) * fr, p1[1] + (p2[1] - p1[1]) * fr];
    }
    /* وردة رباعية البتلات: منحنى وردة قطبي موزع بالتساوي على محيطه */
    const rosePts = [];
    for (let ri = 0; ri < 360; ri++) {
      const rth = (ri / 360) * Math.PI * 2;
      const rr2 = 215 * Math.sin(2 * rth);
      rosePts.push([260 + rr2 * Math.cos(rth) * 1.05, 425 + rr2 * Math.sin(rth) * 0.8]);
    }
    /* نقاط زهرة الحياة: شبكة سداسية (محاور) مرتبة من المركز للخارج */
    const FLOWER_PTS = [];
    {
      const fSize = 92;
      for (let fq = -3; fq <= 3; fq++) for (let fr = -3; fr <= 3; fr++) {
        const fx = 260 + fSize * (Math.sqrt(3) * fq + Math.sqrt(3) / 2 * fr);
        const fy = 425 + fSize * 1.5 * fr;
        const fd = Math.hypot(fx - 260, fy - 425);
        if (fd < 265) FLOWER_PTS.push([fx, fy, fd]);
      }
      FLOWER_PTS.sort((a, b) => a[2] - b[2]);
    }
    /* نقطة على مضلع مغلق بكسور طول القوس (للأشكال الهندسية السائرة) */
    function pathPointFromVerts(verts, frac) {
      let total = 0; const cum = [0];
      for (let i = 1; i <= verts.length; i++) {
        const p0 = verts[i - 1], p1 = verts[i % verts.length];
        total += Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); cum.push(total);
      }
      let d = ((frac % 1) + 1) % 1 * total;
      for (let i = 1; i < cum.length; i++) {
        if (d <= cum[i]) {
          const seg = Math.max(1, cum[i] - cum[i - 1]);
          const f2 = (d - cum[i - 1]) / seg;
          const a2 = verts[(i - 1) % verts.length], b2 = verts[i % verts.length];
          return [a2[0] + (b2[0] - a2[0]) * f2, a2[1] + (b2[1] - a2[1]) * f2];
        }
      }
      return verts[0];
    }
    /* رسم الأسماء بالصور: عينة بكسلات النص العربي من لوحة رسم مؤقتة ثم توزيع الصور عليها */
    function textShapePoints(word) {
      try {
        const tcv = document.createElement('canvas'); tcv.width = 640; tcv.height = 300;
        const tcx = tcv.getContext('2d', { willReadFrequently: true });
        tcx.font = '700 170px Amiri, serif'; tcx.textAlign = 'center'; tcx.textBaseline = 'middle';
        tcx.fillStyle = '#fff'; tcx.fillText(word, 320, 155);
        const timg = tcx.getImageData(0, 0, 640, 300).data;
        const tpts = [];
        for (let py2 = 0; py2 < 300; py2 += 7) {
          for (let px2 = 0; px2 < 640; px2 += 7) {
            if (timg[(py2 * 640 + px2) * 4 + 3] > 128) tpts.push([260 + (px2 - 320) * (430 / 640), 425 + (py2 - 150) * (210 / 300)]);
          }
        }
        return tpts;
      } catch (e) { return []; }
    }
    const allahPts = textShapePoints('الله');
    const mohPts = textShapePoints('محمد');
    /* الثعبان: لفة بيضاوية كاملة في المكان أولًا ثم اتجاه مباشر للتوب ون،
       وأول لمسة له تنقل الدورة فورًا لمشهد تسليط الضوء التالي (بإزاحة زمن الدورة) */
    const snakeTourPts = [], snakeTourCum = [0];
    for (let si = 0; si <= 240; si++) {
      const sa = -Math.PI / 2 + (si / 240) * Math.PI * 2;
      const sx3 = 260 + Math.cos(sa) * 175, sy3 = 425 + Math.sin(sa) * 265;
      snakeTourPts.push([sx3, sy3]);
      if (si > 0) snakeTourCum.push(snakeTourCum[si - 1] + Math.hypot(sx3 - snakeTourPts[si - 1][0], sy3 - snakeTourPts[si - 1][1]));
    }
    const snakeTourLen = snakeTourCum[snakeTourCum.length - 1];
    const snakeSpeed = snakeTourLen / 12500; /* بكسل/مللي ثانية: اللفة الكاملة في 12.5 ثانية */
    function pathPointAt(cum, pts, dist) {
      if (dist <= 0) return pts[0];
      const total = cum[cum.length - 1];
      if (dist >= total) return pts[pts.length - 1];
      let lo = 0, hi2 = cum.length - 1;
      while (lo < hi2 - 1) { const mid = (lo + hi2) >> 1; if (cum[mid] <= dist) lo = mid; else hi2 = mid; }
      const segLen = Math.max(1, cum[lo + 1] - cum[lo]);
      const fr = Math.max(0, Math.min(1, (dist - cum[lo]) / segLen));
      const p1 = pts[lo], p2 = pts[lo + 1];
      return [p1[0] + (p2[0] - p1[0]) * fr, p1[1] + (p2[1] - p1[1]) * fr];
    }
    function snakePathPoint(cum, pts, dist) {
      /* الذيل خلف الرأس: المسافات السالبة تلف حول اللفة البيضاوية المغلقة */
      if (dist < 0) { const d = ((dist % snakeTourLen) + snakeTourLen) % snakeTourLen; return pathPointAt(cum, pts, d); }
      return pathPointAt(cum, pts, dist);
    }
    /* حدود انتقالات الحركات: عند كل انتقالة يندمج منتظرو مسرح الدخول في المجرة */
    const SEG_BOUNDS = [0, 10500, 12000, 19500, 21000, 28500, 30000, 37500, 39000, 46500, 48000, 57000, 58500, 67500, 69000, 78000, 79500, 88500, 90000, 99000, 100500, 109500, 111000, 132000, 133500, 136500, 138000, 143500, 144700, 150500, 151700, 155700, 156900, 159900, 161100, 163500, 164700, 170700, 171900, 193900, 195100, 205900, 207100, 337300, 343500, 461300, 467500, 473700, 498500, 504700, 505900];
    for (let sb = 1; sb < 47; sb++) SEG_BOUNDS.push(207100 + sb * 6200);
    /* خلط القديم والجديد في كتلة المفاجآت: تناوب حركات جديدة (١٠-١٩) وقديمة (٠-٩) */
    const SURPRISE_ORDER = [10, 0, 11, 1, 12, 2, 13, 3, 14, 4, 15, 5, 16, 6, 17, 7, 18, 8, 19, 9];
    SEG_BOUNDS.sort((a, b) => a - b);
    let loopSegmentIdx = -1;
    const gpEls = { arch: $('gpArch'), photo: $('gpPhoto'), name: $('gpName'), label: $('gpLabel'), rank: $('gpRank'), rankNum: document.querySelector('#gpRank b'), adhkarBox: $('gpAdhkar'), dhkrAr: $('gpDhkrAr'), dhkrEn: $('gpDhkrEn'), dhkrDots: $('gpDhkrDots'), top5Box: $('gpTop5'), top5List: $('gpTop5List'), safaa: $('gpSafaa'), fan: $('fanEntry'), fanIc: $('fanEntryBadge'), fanName: $('fanEntryName'), fanTag: $('fanEntryLvl') };
    const _top10Cache = { t: -1, rank: new Map() }; /* ذاكرة التوب ١٠ لكل فريم (عرض خاص) */
    let gpHeroKey = '', gpLastPulse = 0, gpDhkrIdx = -1, gpTop5Sig = '', archKindShown = '';
    let archCurrent = null, archCurrentUntil = 0;
    let welShownKey = '';
    /* أذكار متناوبة عربي/إنجليزي في الثلث العلوي الأيسر (بلا خلفية) */
    const GP_ADHKAR = [
      { ar: 'سُبْحَانَ اللَّه وَبِحَمْدِهِ', en: 'SubhanAllahi wa bihamdih — Glory be to Allah and praise Him' },
      { ar: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ ﷺ', en: 'Allahumma salli ‘ala Muhammad ﷺ — O Allah, bless Muhammad ﷺ' },
      { ar: 'لَا إِلَهَ إِلَّا اللَّهُ', en: 'La ilaha illallah — There is no god but Allah' },
      { ar: 'سُبْحَانَ اللَّه وَبِحَمْدِهِ، سُبْحَانَ اللَّه الْعَظِيمِ', en: 'SubhanAllahi wa bihamdih, SubhanAllahil-‘Azim — words light on the tongue, heavy on the Scale' },
      { ar: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ', en: 'Astaghfirullaha al-‘Azim — I seek Allah’s forgiveness' },
      { ar: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّه', en: 'La hawla wa la quwwata illa billah — There is no power except with Allah' },
      { ar: 'سُبْحَانَ اللَّه', en: 'SubhanAllah — Glory be to Allah' },
      { ar: 'الْحَمْدُ لِلَّه', en: 'Alhamdulillah — Praise be to Allah' },
      { ar: 'اللَّهُ أَكْبَرُ', en: 'Allahu Akbar — Allah is the Greatest' },
      { ar: 'مُحَمَّدٌ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ', en: 'Muhammad ﷺ — peace and blessings be upon him' },
      { ar: 'أَسْتَغْفِرُ اللَّهَ', en: 'Astaghfirullah — I seek Allah’s forgiveness' },
      { ar: 'حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ', en: 'Hasbunallahu wa ni‘mal wakeel — Allah is sufficient for us' },
      { ar: 'لَا إِلَهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ', en: 'La ilaha illa anta, Subhanaka inni kuntu minaz-zalimin' },
      { ar: 'اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ', en: 'O Allah, help me to remember You, thank You and worship You well' },
      { ar: 'يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَى دِينِكَ', en: 'O Turner of hearts, keep my heart firm upon Your religion' },
      { ar: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْهُدَى وَالتُّقَى وَالْعَفَافَ وَالْغِنَى', en: 'O Allah, I ask You for guidance, piety, chastity and contentment' },
      { ar: 'أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ الَّذِي لَا إِلَهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ', en: 'Astaghfirullahal-Azim — there is no god but He, the Ever-Living' },
      { ar: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ عَدَدَ خَلْقِهِ وَرِضَا نَفْسِهِ', en: 'SubhanAllahi wa bihamdih, number of His creation and His pleasure' },
    ];
    /* أذكار الصباح والمساء: قصيرة محفوظة قريبة من الأدعية المأثورة (لا تُطيل على المنظر) */
    const GP_ADHKAR_MORNING = [
      { ar: 'أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ', en: 'We have entered the morning, and sovereignty is Allah’s' },
      { ar: 'اللَّهُمَّ بِكَ أَصْبَحْنَا وَبِكَ أَمْسَيْنَا', en: 'O Allah, by You we enter morning and evening' },
      { ar: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', en: 'SubhanAllahi wa bihamdih — Glory be to Allah and praise Him' },
      { ar: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ', en: 'In Allah’s name, with whose name nothing can harm' },
      { ar: 'رَضِيتُ بِاللَّهِ رَبًّا وَبِالْإِسْلَامِ دِينًا', en: 'I am pleased with Allah as Lord and Islam as religion' },
      { ar: 'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ، عَلَيْهِ تَوَكَّلْتُ', en: 'Allah is sufficient for me; upon Him I rely' },
      { ar: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ', en: 'La ilaha illallah wahdahu la shareeka lah' },
      { ar: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ', en: 'O Ever-Living, O Self-Subsisting, by Your mercy I seek help' },
      { ar: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ', en: 'O Allah, I ask You for well-being in this world and the next' },
      { ar: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا وَعَمَلًا مُتَقَبَّلًا', en: 'O Allah, I ask You for beneficial knowledge and accepted deeds' },
      { ar: 'أَصْبَحْنَا عَلَى فِطْرَةِ الْإِسْلَامِ وَكَلِمَةِ الْإِخْلَاصِ', en: 'We enter morning upon Islam and the word of sincerity' },
      { ar: 'اللَّهُمَّ مَا أَصْبَحَ بِي مِنْ نِعْمَةٍ فَمِنْكَ وَحْدَكَ', en: 'O Allah, whatever blessing I have this morning is from You alone' },
      { ar: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ عَدَدَ خَلْقِهِ وَرِضَا نَفْسِهِ', en: 'SubhanAllahi wa bihamdih, number of His creation and His pleasure' },
      { ar: 'اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي', en: 'O Allah, grant me well-being in my body and my hearing' },
      { ar: 'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ', en: 'Allah is sufficient for me; He is Lord of the Mighty Throne' },
    ];
    const GP_ADHKAR_EVENING = [
      { ar: 'أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ', en: 'We have entered the evening, and sovereignty is Allah’s' },
      { ar: 'اللَّهُمَّ بِكَ أَمْسَيْنَا وَبِكَ أَصْبَحْنَا', en: 'O Allah, by You we enter evening and morning' },
      { ar: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ', en: 'SubhanAllahi wa bihamdih — Glory be to Allah and praise Him' },
      { ar: 'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ', en: 'In Allah’s name, with whose name nothing can harm' },
      { ar: 'رَضِيتُ بِاللَّهِ رَبًّا وَبِالْإِسْلَامِ دِينًا', en: 'I am pleased with Allah as Lord and Islam as religion' },
      { ar: 'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ، عَلَيْهِ تَوَكَّلْتُ', en: 'Allah is sufficient for me; upon Him I rely' },
      { ar: 'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ', en: 'I seek refuge in Allah’s perfect words from the evil He created' },
      { ar: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ', en: 'La ilaha illallah wahdahu la shareeka lah' },
      { ar: 'يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ', en: 'O Ever-Living, O Self-Subsisting, by Your mercy I seek help' },
      { ar: 'اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَافِيَةَ فِي الدُّنْيَا وَالْآخِرَةِ', en: 'O Allah, I ask You for well-being in this world and the next' },
      { ar: 'أَمْسَيْنَا عَلَى فِطْرَةِ الْإِسْلَامِ وَكَلِمَةِ الْإِخْلَاصِ', en: 'We enter evening upon Islam and the word of sincerity' },
      { ar: 'اللَّهُمَّ مَا أَمْسَى بِي مِنْ نِعْمَةٍ فَمِنْكَ وَحْدَكَ', en: 'O Allah, whatever blessing I have this evening is from You alone' },
      { ar: 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ عَدَدَ خَلْقِهِ وَرِضَا نَفْسِهِ', en: 'SubhanAllahi wa bihamdih, number of His creation and His pleasure' },
      { ar: 'اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي', en: 'O Allah, grant me well-being in my body and my hearing' },
      { ar: 'اللَّهُمَّ إِنِّي أَمْسَيْتُ أُشْهِدُكَ وَأُشْهِدُ حَمَلَةَ عَرْشِكَ', en: 'O Allah, I enter evening calling You and Your Throne bearers to witness' },
    ];
    let gpDhkrPoolKey = '';
    function activeAdhkarPool() {
      const mode = (typeof adhkarMode !== 'undefined') ? adhkarMode : 'general';
      if (mode === 'morning') return { pool: GP_ADHKAR_MORNING, key: 'morning' };
      if (mode === 'evening') return { pool: GP_ADHKAR_EVENING, key: 'evening' };
      if (mode === 'auto') {
        const hh = new Date().getHours();
        if (hh >= 4 && hh < 12) return { pool: GP_ADHKAR_MORNING, key: 'auto-morning' };
        if (hh >= 15 || hh < 4) return { pool: GP_ADHKAR_EVENING, key: 'auto-evening' };
      }
      return { pool: GP_ADHKAR, key: 'general' };
    }
    function segmentIndexAt(cm) { let idx = 0; while (idx < SEG_BOUNDS.length && cm >= SEG_BOUNDS[idx]) idx++; return idx; }
    const loop = (t) => {
      if (!document.hidden) {
        const ss = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
        /* عشوائية ضد البصمة: إزاحة زمنية ثابتة لكل جلسة + تمايل بطيء عشوائي الأطوار (لا دورة مكررة بالمللي) */
        const _jit = (loop._jitSeed = (loop._jitSeed || (Math.random() * 4000 - 2000)));
        const _sway = Math.sin(t * 0.000021 + _jit * 0.001) * 650 + Math.sin(t * 0.0000073 + _jit * 0.002) * 900;
        /* تشكيلات هندسية هادئة متزامنة (دورة 280 ثانية):
           مدار ← حلقة ← شبكة ← نجمة ← أذرع ← كاروسيل دوّار ← أزواج متسلسلة ← ربعة ← قلب ← هلال ← زهرة لوتس ← ثعبان ← تسليط الضوء ←
           مشهد الفراشات (ابتعاد ← قلب دوّار ← تجمّع للمركز ← ثماني ← سداسي) ←
           عرض الكل مكبّرًا في القائمة اليمنى ← شريط عرض متسلسل (صورة تكبر ثم التالية) ← رول حلزوني أحادي ← عودة */
        const tt = t + cycleShift + _jit + _sway;
        const cycM = tt % 505900;
        /* دخول الجدد عند انتهاء الحركة فقط: مع كل نهاية تشكيل يصعد واحد (الأقدم انتظارًا) بانسياب،
           والباقي ينتظرون بالأسفل بحركتهم الهادئة المنسابة حتى دورهم عند نهاية الحركة التالية */
        const segNow = segmentIndexAt(cycM);
        if (loopSegmentIdx >= 0 && segNow !== loopSegmentIdx) {
          if (stagingOrbs.length) promoteStagedOrb(stagingOrbs[0]);
        }
        loopSegmentIdx = segNow;
        while (stagingOrbs.length > 8) promoteStagedOrb(stagingOrbs[0]);
        let wO = 0, wRing = 0, wDia = 0, wStar = 0, wSpiral = 0, wCarousel = 0, wPairs = 0, wRub = 0, wHeart = 0, wCres = 0, wLotus = 0, wSnake = 0, wSpot = 0, wExpand = 0, wHeartSpin = 0, wGather = 0, wOct = 0, wHex = 0, wGrid = 0, wShow = 0, wRoll = 0, wSurprise = 0, wSafaa = 0;
        if (cycM < 10500) wO = 1;
        else if (cycM < 12000) { const f = ss((cycM - 10500) / 1500); wO = 1 - f; wRing = f; }
        else if (cycM < 19500) wRing = 1;
        else if (cycM < 21000) { const f = ss((cycM - 19500) / 1500); wRing = 1 - f; wSurprise = f; }
        else if (cycM < 28500) wSurprise = 1; /* نافذة المعينة تعرض حركة مفاجآت مخلوطة (انفجار الشرارات) */
        else if (cycM < 30000) { const f = ss((cycM - 28500) / 1500); wSurprise = 1 - f; wStar = f; }
        else if (cycM < 37500) wStar = 1;
        else if (cycM < 39000) { const f = ss((cycM - 37500) / 1500); wStar = 1 - f; wSpiral = f; }
        else if (cycM < 46500) wSpiral = 1;
        else if (cycM < 48000) { const f = ss((cycM - 46500) / 1500); wSpiral = 1 - f; wCarousel = f; }
        else if (cycM < 57000) wCarousel = 1;
        else if (cycM < 58500) { const f = ss((cycM - 57000) / 1500); wCarousel = 1 - f; wPairs = f; }
        else if (cycM < 67500) wPairs = 1;
        else if (cycM < 69000) { const f = ss((cycM - 67500) / 1500); wPairs = 1 - f; wRub = f; }
        else if (cycM < 78000) wRub = 1;
        else if (cycM < 79500) { const f = ss((cycM - 78000) / 1500); wRub = 1 - f; wHeart = f; }
        else if (cycM < 88500) wHeart = 1;
        else if (cycM < 90000) { const f = ss((cycM - 88500) / 1500); wHeart = 1 - f; wCres = f; }
        else if (cycM < 99000) wCres = 1;
        else if (cycM < 100500) { const f = ss((cycM - 99000) / 1500); wCres = 1 - f; wLotus = f; }
        else if (cycM < 109500) wLotus = 1;
        else if (cycM < 111000) { const f = ss((cycM - 109500) / 1500); wLotus = 1 - f; wSnake = f; }
        else if (cycM < 132000) wSnake = 1;
        else if (cycM < 133500) { const f = ss((cycM - 132000) / 1500); wSnake = 1 - f; wSpot = f; }
        else if (cycM < 136500) wSpot = 1; /* عرض التوب 3 في المجرة: 3 ثوانٍ فقط */
        else if (cycM < 138000) { const f = ss((cycM - 136500) / 1500); wSpot = 1 - f; wExpand = f; }
        else if (cycM < 143500) wExpand = 1;
        else if (cycM < 144700) { const f = ss((cycM - 143500) / 1200); wExpand = 1 - f; wHeartSpin = f; }
        else if (cycM < 150500) wHeartSpin = 1;
        else if (cycM < 151700) { const f = ss((cycM - 150500) / 1200); wHeartSpin = 1 - f; wGather = f; }
        else if (cycM < 155700) wGather = 1;
        else if (cycM < 156900) { const f = ss((cycM - 155700) / 1200); wGather = 1 - f; wOct = f; }
        else if (cycM < 159900) wOct = 1;
        else if (cycM < 161100) { const f = ss((cycM - 159900) / 1200); wOct = 1 - f; wHex = f; }
        else if (cycM < 163500) wHex = 1;
        else if (cycM < 164700) { const f = ss((cycM - 163500) / 1200); wHex = 1 - f; wSurprise = f; }
        else if (cycM < 170700) wSurprise = 1; /* نافذة الشبكة تعرض الحلقات الثلاثية المخلوطة */
        else if (cycM < 171900) { const f = ss((cycM - 170700) / 1200); wSurprise = 1 - f; wShow = f; }
        else if (cycM < 193900) wShow = 1;
        else if (cycM < 195100) { const f = ss((cycM - 193900) / 1200); wShow = 1 - f; wRoll = f; }
        else if (cycM < 205900) wRoll = 1;
        else if (cycM < 207100) { const f = ss((cycM - 205900) / 1200); wRoll = 1 - f; wSurprise = f; }
        else if (cycM < 504700) wSurprise = 1;
        /* ختام الدورة: الثقب الأسود (٢٠) ثم عرض التوب ١٠ (٢١) ثم عشرون شكلًا جديدًا (٢٢-٤١) ثم I ♥ U (٤٢) ثم خمسة أشكال هندسية (٤٣-٤٧) ثم عودة للمدار (الدورة ٥٠٥.٩ ثانية) */
        else if (cycM < 505900) { const f = ss((cycM - 504700) / 1200); wSurprise = 1 - f; wO = f; }
        else wO = 1;
        /* هدف الثعبان الحالي وحلقة الهدف */
        const wpNow = SNAKE_WAYPOINTS[Math.floor(tt / 505900) % SNAKE_WAYPOINTS.length];
        /* التوب 3 الحاضرون لحركة تسليط الضوء */
        let spotCount = 0;
        if (wSpot > 0) {
          for (const so of galaxyOrbs) {
            if (so.el.classList.contains('galaxy-orb-leader') || so.el.classList.contains('galaxy-orb-top2') || so.el.classList.contains('galaxy-orb-top3')) spotCount++;
          }
          if (!spotCount) spotCount = 1;
        }
        if (galaxyGoalEl) {
          galaxyGoalEl.style.left = (540 + (wpNow.x - 260) * 1.62) + 'px';
          galaxyGoalEl.style.top = (440 + (wpNow.y - 425) * 1.05) + 'px';
          galaxyGoalEl.style.opacity = wSnake > 0.05 ? (0.3 + 0.7 * wSnake).toFixed(2) : '0';
        }
        /* مسار الثعبان الكامل: اللفة البيضاوية ثم خط مستقيم من قمة اللفة إلى التوب ون */
        let snakePathPts = null, snakePathCum = null, snakeHeadDist = 0, snakeSeqMap = null;
        if (wSnake > 0) {
          snakePathPts = snakeTourPts.slice();
          const tourTop = snakeTourPts[0];
          for (let li = 1; li <= 40; li++) {
            const fr3 = li / 40;
            snakePathPts.push([tourTop[0] + (wpNow.x - tourTop[0]) * fr3, tourTop[1] + (wpNow.y - tourTop[1]) * fr3]);
          }
          snakePathCum = [0];
          for (let li = 1; li < snakePathPts.length; li++) {
            snakePathCum.push(snakePathCum[li - 1] + Math.hypot(snakePathPts[li][0] - snakePathPts[li - 1][0], snakePathPts[li][1] - snakePathPts[li - 1][1]));
          }
          const snakeRawDist = snakeSpeed * Math.max(0, cycM - 111000);
          const snakeTotalLen = snakePathCum[snakePathCum.length - 1];
          const snakeSlowStart = Math.max(0, snakeTotalLen - 350);
          if (snakeRawDist <= snakeSlowStart) snakeHeadDist = snakeRawDist;
          else { const sp2 = Math.min(1, (snakeRawDist - snakeSlowStart) / 350); snakeHeadDist = snakeSlowStart + 350 * (1 - Math.pow(1 - sp2, 2)); } /* خاتمة الثعبان: تباطؤ ناعم عند الاقتراب من التوب ون قبل اللمسة */
          snakeSeqMap = new Map();
          let seqCounter = 0;
          for (const so of galaxyOrbs) {
            if (!so.el.classList.contains('galaxy-orb-leader')) snakeSeqMap.set(so, seqCounter++);
          }
          /* أول لمسة بين رأس الثعبان والتوب ون = بدء مشهد التسليط التالي فورًا */
          const cycId = Math.floor(tt / 505900);
          if (cycM >= 111000 && cycM < 132000 && snakeSeqMap.size > 0 && snakeTriggeredCycle !== cycId) {
            const hp = snakePathPoint(snakePathCum, snakePathPts, snakeHeadDist);
            if (Math.hypot(hp[0] - wpNow.x, hp[1] - wpNow.y) < 58) {
              snakeTriggeredCycle = cycId;
              /* قفزة سلسة لبداية الانتقال (132000) لا لمنتصفه: المشهد التالي يذوب بسلاسة بعد اللمسة */
              cycleShift += (132000 - cycM);
              snakeReactAt = t;
            }
          }
        }
        /* محيط الربعة الإسلامية: مربعان متداخلان (0° و45°) */
        const rubPts = [];
        for (let sq = 0; sq < 2; sq++) {
          const rot = sq * Math.PI / 4, half = 168;
          const corners = [[-half, -half], [half, -half], [half, half], [-half, half]];
          for (let e = 0; e < 4; e++) {
            const c1 = corners[e], c2 = corners[(e + 1) % 4];
            for (let k2 = 0; k2 < 15; k2++) {
              const fr2 = k2 / 15;
              const lx = c1[0] + (c2[0] - c1[0]) * fr2, ly = c1[1] + (c2[1] - c1[1]) * fr2;
              rubPts.push([260 + lx * Math.cos(rot) - ly * Math.sin(rot), 425 + lx * Math.sin(rot) + ly * Math.cos(rot)]);
            }
          }
        }
        /* محيط النجمة الخماسية (لتشكيل النجمة) */
        const starPts = [];
        for (let vi = 0; vi < 10; vi++) {
          const va = -Math.PI / 2 + vi * Math.PI / 5;
          const vr = (vi % 2 === 0) ? 245 : 105;
          starPts.push([260 + Math.cos(va) * vr, 425 + Math.sin(va) * vr * 0.78]);
        }
        const starCum = [0];
        for (let vi = 0; vi < 10; vi++) {
          const p1 = starPts[vi], p2 = starPts[(vi + 1) % 10];
          starCum.push(starCum[vi] + Math.hypot(p2[0] - p1[0], p2[1] - p1[1]));
        }
        const starTotal = starCum[10];
        /* محيطا الثماني والسداسي لعودة مشهد الفراشات (توزيع بالتساوي على الطول) */
        function polyPerimeter(sides, off, rx, ry) {
          const pts = [], cum = [0];
          const verts = [];
          for (let vi = 0; vi < sides; vi++) {
            const va = off + vi * (Math.PI * 2 / sides);
            verts.push([260 + Math.cos(va) * rx, 425 + Math.sin(va) * ry]);
          }
          for (let vi = 0; vi < sides; vi++) {
            const p1 = verts[vi], p2 = verts[(vi + 1) % sides];
            for (let k3 = 0; k3 < 24; k3++) {
              const fr4 = k3 / 24;
              const px = p1[0] + (p2[0] - p1[0]) * fr4, py = p1[1] + (p2[1] - p1[1]) * fr4;
              pts.push([px, py]);
              if (pts.length > 1) cum.push(cum[cum.length - 1] + Math.hypot(px - pts[pts.length - 2][0], py - pts[pts.length - 2][1]));
            }
          }
          const total = cum[cum.length - 1] + Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]);
          return { pts, cum, total };
        }
        const octPer = (wOct > 0) ? polyPerimeter(8, -Math.PI / 2, 205, 322) : null;
        const hexPer = (wHex > 0) ? polyPerimeter(6, -Math.PI / 2, 205, 322) : null;
        /* تناغم الانتقالات: في بداية كل حركة من المفاجآت تبطئ حركة الصور مؤقتًا فتنساب بسلاسة من التشكيل السابق */
        const surpriseSlotAge = wSurprise > 0 ? (((cycM - 207100) % 6200) + 6200) % 6200 : 99999;
        /* حركة طبيعية للعين: نابض مخمّد (Spring-Damper) مستقل عن معدل الإطارات بدل معامل ثابت لكل فريم */
        const dtL = (loop._lastT === undefined) ? 0.016 : Math.min(0.05, Math.max(0.001, (t - loop._lastT) / 1000));
        loop._lastT = t;
        const springStiff = surpriseSlotAge < 1400 ? 18 + 16 * ss(surpriseSlotAge / 1400) : 34;
        const springDamp = 2 * Math.sqrt(springStiff) * 1.08;
        /* بلا أي نزول للأسفل بعد الآن: المجرة تبقى في مكانها باليمين وتتنوع حركتها فيه فقط */
        rotateGalaxyFair(t);
        if (galaxyEl) galaxyEl.classList.toggle('blackhole-on', cycM >= 331100 && cycM < 337300);
        for (let oi = 0; oi < galaxyOrbs.length; oi++) {
          const o = galaxyOrbs[oi];
          if (!o.el.isConnected) continue;
          const a = t * o.speed + o.phase;
          const front = (Math.sin(a) + 1) / 2;
          const isL = o.el.classList.contains('galaxy-orb-leader');
          const breathe = 1 + 0.045 * Math.sin(t * 0.0009 + o.phase * 2);
          const bob = Math.sin(t * 0.0018 + o.phase * 3) * 4;
          const ex = Math.cos(a) * o.rx * breathe;
          const ey = Math.sin(a) * o.ry * breathe;
          const orbitX = o.cx + ex, orbitY = o.cy + ey + bob;
          const nOrbs = galaxyOrbs.length;
          /* حلقة هندسية متساوية */
          const ringA = oi * (Math.PI * 2 / Math.max(1, nOrbs)) - Math.PI / 2;
          const ringX = o.cx + Math.cos(ringA) * 240, ringY = o.cy + Math.sin(ringA) * 205;
          /* شبكة معينة منتظمة (٦ أعمدة) */
          const gCols = 6, gRows = Math.max(1, Math.ceil(nOrbs / gCols));
          const gCol = oi % gCols, gRow = Math.floor(oi / gCols);
          const rowCount = (gRow === gRows - 1) ? Math.max(1, nOrbs - (gRows - 1) * gCols) : gCols;
          const diaX = o.cx + (gCol - (rowCount - 1) / 2) * 104;
          const diaY = o.cy + (gRow - (gRows - 1) / 2) * (gRows <= 2 ? 175 : 152);
          /* نجمة خماسية: توزيع الصور على محيطها بالتساوي */
          let starX = ringX, starY = ringY;
          {
            let dist = (oi / Math.max(1, nOrbs)) * starTotal;
            for (let vi = 0; vi < 10; vi++) {
              if (dist <= starCum[vi + 1] || vi === 9) {
                const p1 = starPts[vi], p2 = starPts[(vi + 1) % 10];
                const segLen = Math.max(1, starCum[vi + 1] - starCum[vi]);
                const fr = Math.max(0, Math.min(1, (dist - starCum[vi]) / segLen));
                starX = p1[0] + (p2[0] - p1[0]) * fr;
                starY = p1[1] + (p2[1] - p1[1]) * fr;
                break;
              }
            }
          }
          /* أذرع حلزونية ثلاثية */
          const armId = oi % 3, armRank = Math.floor(oi / 3);
          const armRad = 24 + armRank * 38, armAng = armId * (Math.PI * 2 / 3) + armRank * 0.55;
          const spiralX = o.cx + Math.cos(armAng) * armRad * 1.05;
          const spiralY = o.cy + Math.sin(armAng) * armRad * 0.95;
          /* أُزيلت تشكيلات الأعلام من المجرة: التلوين الذهبي يبقى للربعة الإسلامية فقط */
          let zone = '';
          if (wRub > 0.05) zone = 'zone-gold';
          else if (wRoll > 0.05) zone = 'zone-roll';
          const wantZone = zone || 'none';
          if (o._zone !== wantZone) {
            o.clip.classList.remove('zone-black', 'zone-white', 'zone-green', 'zone-red', 'zone-gold', 'zone-roll');
            if (zone) o.clip.classList.add(zone);
            o._zone = wantZone;
          }
          /* ربعة إسلامية: توزيع الصور على محيطي المربعين */
          const rubIdx = Math.floor((oi / Math.max(1, nOrbs)) * rubPts.length) % rubPts.length;
          const rubX = rubPts[rubIdx][0], rubY = rubPts[rubIdx][1];
          /* قلب: توزيع بالتساوي على طول قوس منحنى القلب */
          const heartPt = heartPointAt((oi / Math.max(1, nOrbs)) * heartTotal);
          const heartX = heartPt[0], heartY = heartPt[1];
          /* هلال: قوسان دائريان متعاكسان */
          const cresSplit = Math.max(1, Math.ceil(nOrbs * 0.6));
          let cresX, cresY;
          if (oi < cresSplit) {
            const ca = (-60 + 300 * (oi / Math.max(1, cresSplit - 1))) * Math.PI / 180;
            cresX = o.cx + Math.cos(ca) * 205; cresY = o.cy + Math.sin(ca) * 205 * 0.92;
          } else {
            const cj = oi - cresSplit;
            const ca = (240 - 300 * (cj / Math.max(1, nOrbs - cresSplit - 1))) * Math.PI / 180;
            cresX = o.cx + 70 + Math.cos(ca) * 160; cresY = o.cy + Math.sin(ca) * 160 * 0.92;
          }
          /* زهرة لوتس: وردة قطبية خماسية البتلات */
          const lotTh = (oi / Math.max(1, nOrbs)) * Math.PI * 2;
          const lotR = 235 * Math.sin(5 * lotTh);
          const lotusX = o.cx + Math.cos(lotTh) * lotR * 1.05;
          const lotusY = o.cy + Math.sin(lotTh) * lotR * 0.85;
          /* مشهد الفراشات: ابتعاد واسع ← قلب يدور دورة كاملة متناسقة ← تجمّع حول النواة ← ثماني ← سداسي */
          const expA = oi * (Math.PI * 2 / Math.max(1, nOrbs)) - Math.PI / 2;
          const expandX = o.cx + Math.cos(expA) * 205, expandY = o.cy + Math.sin(expA) * 325;
          const hsP = ss((cycM - 144700) / 5800);
          const spinAng = (1 - hsP) * Math.PI * 2;
          const dhx = heartX - o.cx, dhy = heartY - o.cy;
          const heartSpinX = o.cx + dhx * Math.cos(spinAng) - dhy * Math.sin(spinAng);
          const heartSpinY = o.cy + dhx * Math.sin(spinAng) + dhy * Math.cos(spinAng);
          const gatA = oi * (Math.PI * 2 / Math.max(1, nOrbs)) - Math.PI / 2 + t * 0.0003;
          const gatherX = o.cx + Math.cos(gatA) * 165, gatherY = o.cy + Math.sin(gatA) * 135;
          let octX = expandX, octY = expandY, hexX = expandX, hexY = expandY;
          if (octPer) { const op = pathPointAt(octPer.cum, octPer.pts, (oi / Math.max(1, nOrbs)) * octPer.total); octX = op[0]; octY = op[1]; }
          if (hexPer) { const hp2 = pathPointAt(hexPer.cum, hexPer.pts, (oi / Math.max(1, nOrbs)) * hexPer.total); hexX = hp2[0]; hexY = hp2[1]; }
          /* عرض الكل بحجم أكبر محصورين في شبكة منظمة داخل القائمة اليمنى */
          const gAllCols = nOrbs <= 6 ? 2 : (nOrbs <= 12 ? 3 : 4);
          const gAllRows = Math.max(1, Math.ceil(nOrbs / gAllCols));
          const gAllRow = Math.floor(oi / gAllCols), gAllCol = oi % gAllCols;
          const gAllRowCount = (gAllRow === gAllRows - 1) ? Math.max(1, nOrbs - (gAllRows - 1) * gAllCols) : gAllCols;
          const gAllSpX = gAllCols === 4 ? 150 : 165, gAllSpY = gAllRows <= 4 ? 175 : 150;
          const gridX = 260 + (gAllCol - (gAllRowCount - 1) / 2) * gAllSpX;
          const gridY = 425 + (gAllRow - (gAllRows - 1) / 2) * gAllSpY;
          const gridScale = 1.28;
          /* شريط العرض المتسلسل: صورة واحدة تكبر بحجم واضح في المنتصف، ثم تتنحى وتكبر التالية مكانها */
          let focusFull = false;
          let showX = gridX, showY = gridY, showScale = gridScale * 0.62, rawShowFade = 0.3;
          if (nOrbs > 0) {
            const seqMs = Math.max(0, cycM - 171900);
            const slotFloat = seqMs / 1000;
            const slot = Math.floor(slotFloat), frac = slotFloat - slot;
            const idx = ((slot % nOrbs) + nOrbs) % nOrbs;
            const prevIdx = ((idx - 1) % nOrbs + nOrbs) % nOrbs;
            const inf = ss(frac / 0.32);
            if (oi === idx) {
              showX = 260; showY = 425;
              showScale = gridScale + (2.15 - gridScale) * inf;
              rawShowFade = 1;
              focusFull = inf > 0.35 && wShow > 0.5; /* صورة الشريط بكامل الوضوح (أثناء مرحلتها فقط) */
            } else if (slot > 0 && oi === prevIdx) {
              showX = 260 + (gridX - 260) * inf;
              showY = 425 + (gridY - 425) * inf;
              showScale = 2.15 + (gridScale - 2.15) * inf;
              rawShowFade = 1 - 0.7 * inf;
            }
          }
          let showFade = 1;
          /* كاروسيل دوّار: الصور تدور حول المركز والصورة الأمامية (أسفل الدائرة) تكبر بوضوح أثناء مرورها */
          const carA = oi * (Math.PI * 2 / Math.max(1, nOrbs)) - Math.PI / 2 + t * 0.00022;
          const carFront = (Math.sin(carA) + 1) / 2;
          const carouselX = o.cx + Math.cos(carA) * 192, carouselY = o.cy + Math.sin(carA) * 302;
          const carScale = 0.95 + 0.95 * carFront;
          const rawCarFade = 0.5 + 0.5 * carFront;
          /* أزواج متسلسلة: صورتان تكبران معًا بالمنتصف ثم تتنحيان وتكبر التاليتان مكانهما */
          let pairsX = gridX, pairsY = gridY, pairsScale = gridScale * 0.62, rawPairsFade = 0.3;
          let carFade = 1, pairsFade = 1;
          if (nOrbs > 0) {
            const pairCount = Math.max(1, Math.ceil(nOrbs / 2));
            const pSeqMs = Math.max(0, cycM - 58500);
            const pSlotFloat = pSeqMs / 900;
            const pSlot = Math.floor(pSlotFloat), pFrac = pSlotFloat - pSlot;
            const pIdx = ((pSlot % pairCount) + pairCount) % pairCount;
            const pPrev = ((pIdx - 1) % pairCount + pairCount) % pairCount;
            const myPair = Math.floor(oi / 2);
            const pInf = ss(pFrac / 0.3);
            const isSinglePair = nOrbs % 2 === 1 && myPair === pairCount - 1;
            if (myPair === pIdx) {
              pairsX = isSinglePair ? 260 : 260 + (oi % 2 === 0 ? -92 : 92);
              pairsY = 425;
              pairsScale = gridScale + (1.95 - gridScale) * pInf;
              rawPairsFade = 1;
              focusFull = pInf > 0.35 && wPairs > 0.5; /* صورتا الأزواج بكامل الوضوح (أثناء مرحلتهما فقط) */
            } else if (pSlot > 0 && myPair === pPrev) {
              const pFromX = isSinglePair ? 260 : 260 + (oi % 2 === 0 ? -92 : 92);
              pairsX = pFromX + (gridX - pFromX) * pInf;
              pairsY = 425 + (gridY - 425) * pInf;
              pairsScale = 1.95 + (gridScale - 1.95) * pInf;
              rawPairsFade = 1 - 0.7 * pInf;
            }
          }
          /* رول حلزوني أحادي الخط: الصور في خط واحد ملتف على شكل رول يدور ببطء بلون موحّد هادئ */
          const rollTh = oi * 0.85 + t * 0.0002;
          const rollRMax = Math.min(310, 90 + nOrbs * 13);
          const rollR = 28 + (oi / Math.max(1, nOrbs - 1)) * (rollRMax - 28);
          const rollX = o.cx + Math.cos(rollTh) * rollR * 0.62;
          const rollY = o.cy + Math.sin(rollTh) * rollR;
          const rollScale = 1.12 - (oi / Math.max(1, nOrbs)) * 0.3;
          /* كتلة المفاجآت: 10 حركات عرض مختلفة متسلسلة (6.2 ثوانٍ لكل حركة) لكسر الملل */
          let sX = o.cx, sY = o.cy, sScale = 1, sFade = 1, surpriseFade = 1;
          {
            o._bhRot = 0;
            if (o.clip) o.clip.style.transform = '';
            let sSlot = cycM < 207100 ? 0 : Math.min(47, Math.floor((cycM - 207100) / 6200));
            /* خلط الحركات: نافذتا المعينة والشبكة تعرضان حركتين مخلوطتين، وكتلة المفاجآت متناوبة جديد/قديم */
            if (cycM >= 19500 && cycM < 28500) sSlot = 16;
            else if (cycM >= 163500 && cycM < 170700) sSlot = 10;
            else if (sSlot >= 10 && sSlot <= 19) sSlot = SURPRISE_ORDER[sSlot];
            if (sSlot === 0) { /* نفق النجوم: حلقة تتموّج كأنها تتقدم نحو المشاهد */
              const sa2 = oi * (Math.PI * 2 / Math.max(1, nOrbs)) - Math.PI / 2 + t * 0.00018;
              const srad = 1 + 0.18 * Math.sin(t * 0.002 + oi * 0.7);
              sX = o.cx + Math.cos(sa2) * 205 * srad; sY = o.cy + Math.sin(sa2) * 325 * srad;
              sScale = 1.02 + 0.28 * ((Math.sin(sa2) + 1) / 2);
            } else if (sSlot === 1) { /* شلال: أعمدة تنهمر لأسفل وتعود من الأعلى بتلاشٍ تدريجي عند الحافتين فلا تُرى قفزة الالتفاف */
              const wCol = oi % 4, wRow = Math.floor(oi / 4);
              sX = o.cx + (wCol - 1.5) * 128 + Math.sin(t * 0.002 + oi) * 6;
              const wy1 = (wRow * 170 + t * 0.07) % 680;
              sY = (o.cy - 340) + wy1;
              sFade = Math.min(ss(wy1 / 80), ss((680 - wy1) / 80));
              sScale = 0.7 + 0.32 * sFade;
            } else if (sSlot === 2) { /* دوّامة: خط واحد يلتف ويدور حول المركز */
              const va2 = oi * 0.85 - t * 0.0005;
              const vr2 = 30 + (oi / Math.max(1, nOrbs - 1)) * 265;
              sX = o.cx + Math.cos(va2) * vr2 * 0.72; sY = o.cy + Math.sin(va2) * vr2;
              sScale = 1.1 - (oi / Math.max(1, nOrbs)) * 0.25;
            } else if (sSlot === 3) { /* بندول: صف يتأرجح كموجة متتابعة */
              const pSp = Math.min(80, 460 / Math.max(1, nOrbs - 1));
              const pPh = t * 0.0018 - oi * 0.4;
              sX = o.cx + (oi - (nOrbs - 1) / 2) * pSp + Math.sin(pPh) * 18;
              sY = o.cy - 170 + (1 - Math.cos(pPh)) * 58;
              sScale = 1.06;
            } else if (sSlot === 4) { /* موجة: شبكة تتموّج بموجة سفرية */
              sX = gridX; sY = gridY + Math.sin(gAllCol * 0.9 - t * 0.0022) * 42;
              sScale = 1.18;
            } else if (sSlot === 5) { /* وردة: الصور على منحنى وردة رباعي البتلات */
              const rosePt = rosePts[Math.floor((oi / Math.max(1, nOrbs)) * rosePts.length) % rosePts.length];
              sX = rosePt[0]; sY = rosePt[1];
              sScale = 1.08;
            } else if (sSlot === 6) { /* اسم الله: الصور ترسم الاسم بخط عربي */
              const allahPt = allahPts.length ? allahPts[Math.floor((oi / Math.max(1, nOrbs)) * allahPts.length) % allahPts.length] : [o.cx, o.cy];
              sX = allahPt[0]; sY = allahPt[1];
              sScale = 0.92;
            } else if (sSlot === 7) { /* منصة منزلقة: بطلة المنتصف تنزلق يسارًا وتدخل التالية من اليمين */
              const subMs = Math.max(0, (cycM - 207100) % 6200);
              const subSlot = Math.floor(subMs / 1100), subFrac = (subMs % 1100) / 1100;
              const subCur = nOrbs ? ((subSlot % nOrbs) + nOrbs) % nOrbs : 0;
              const subPrev = nOrbs ? ((subCur - 1) % nOrbs + nOrbs) % nOrbs : 0;
              const subInf = ss(subFrac / 0.3);
              if (oi === subCur) {
                sX = 260; sY = 425; sScale = gridScale + (1.95 - gridScale) * subInf; sFade = 1;
              } else if (subSlot > 0 && oi === subPrev) {
                sX = 260 - 175 * subInf; sY = 425 + 95 * subInf;
                sScale = 1.95 + (0.8 - 1.95) * subInf; sFade = 1 - 0.7 * subInf;
              } else { sX = gridX; sY = gridY; sScale = gridScale * 0.62; sFade = 0.3; }
            } else if (sSlot === 8) { /* محمد: الصور ترسم الاسم بخط عربي */
              const mohPt = mohPts.length ? mohPts[Math.floor((oi / Math.max(1, nOrbs)) * mohPts.length) % mohPts.length] : [o.cx, o.cy];
              sX = mohPt[0]; sY = mohPt[1];
              sScale = 0.92;
            } else if (sSlot >= 10 && sSlot <= 19) { /* حركات المفاجآت ١٠-١٩ في المنتصف كالمجرة (بعد تأكيد المستخدم: الثلث الأسفل للاستقبال/الانتظار فقط) */
              const midY = o.cy;
              if (sSlot === 10) { /* حلقات متداخلة ثلاثية تدور ببطء */
                const ringId10 = oi % 3;
                const perRing10 = Math.max(1, Math.ceil(nOrbs / 3));
                const rA10 = (Math.floor(oi / 3) / perRing10) * Math.PI * 2 - Math.PI / 2 + t * 0.00035;
                const rR10 = 80 + ringId10 * 75;
                sX = o.cx + Math.cos(rA10) * rR10 * 1.05; sY = midY + Math.sin(rA10) * rR10 * 0.8;
                sScale = 1.05;
              } else if (sSlot === 11) { /* حلزون مزدوج عمودي يملأ ارتفاع المنتصف */
                const hx11 = (oi % 2 === 0 ? 1 : -1);
                const hy11 = -230 + (oi / Math.max(1, nOrbs - 1)) * 460;
                const hw11 = Math.sin(hy11 * 0.02 + t * 0.002) * 70;
                sX = o.cx + hx11 * 85 + hw11 * 0.35; sY = midY + hy11;
                sScale = 1.05;
              } else if (sSlot === 12) { /* موجة جيبية أفقية مسافرة عبر المنتصف */
                const wFr12 = oi / Math.max(1, nOrbs - 1);
                sX = o.cx + (wFr12 * 2 - 1) * 240;
                sY = midY + Math.sin(wFr12 * 9 - t * 0.0022) * 105;
                sScale = 1.08;
              } else if (sSlot === 13) { /* شبكة سداسية مائلة في المنتصف */
                const hCols13 = 5, hCol13 = oi % hCols13, hRow13 = Math.floor(oi / hCols13);
                const hRows13 = Math.max(1, Math.ceil(nOrbs / hCols13));
                sX = o.cx + (hCol13 - (hCols13 - 1) / 2) * 104 + (hRow13 % 2 ? 52 : 0);
                sY = midY + (hRow13 - (hRows13 - 1) / 2) * 92;
                sScale = 1.02;
              } else if (sSlot === 14) { /* قوس قزح مفتوح يستقر في المنتصف */
                const arcA14 = Math.PI - (oi / Math.max(1, nOrbs - 1)) * Math.PI;
                sX = o.cx + Math.cos(arcA14) * 235; sY = midY - Math.sin(arcA14) * 220 + 110;
                sScale = 1.08;
              } else if (sSlot === 15) { /* نجمة دوّارة بلفّ ثلاثي في المنتصف */
                const stA15 = (oi / Math.max(1, nOrbs)) * Math.PI * 6 + t * 0.0004;
                const stR15 = 145 + Math.sin(oi * 2.4) * 50;
                sX = o.cx + Math.cos(stA15) * stR15 * 1.05; sY = midY + Math.sin(stA15) * stR15 * 0.8;
                sScale = 1.0;
              } else if (sSlot === 16) { /* انفجار شرارات نابض من مركز المنتصف بالزاوية الذهبية */
                const bA16 = oi * 2.39996;
                const bPulse16 = 0.55 + 0.45 * Math.sin(t * 0.0022 - oi * 0.55);
                const bR16 = (40 + (oi % 7) * 32) * bPulse16;
                sX = o.cx + Math.cos(bA16) * bR16 * 1.05; sY = midY + Math.sin(bA16) * bR16 * 0.8;
                sScale = 0.85 + 0.35 * bPulse16;
              } else if (sSlot === 17) { /* صفّان متوازيان متموّجان في المنتصف */
                const rowId17 = oi % 2, colId17 = Math.floor(oi / 2);
                const cols17 = Math.max(1, Math.ceil(nOrbs / 2));
                sX = o.cx + ((colId17 / Math.max(1, cols17 - 1)) - 0.5) * 470;
                sY = midY + (rowId17 === 0 ? -85 : 85) + Math.sin(t * 0.0022 - colId17 * 0.85) * 16;
                sScale = 1.05;
              } else if (sSlot === 18) { /* دوّامة مزدوجة الأذرع في المنتصف */
                const arm18 = oi % 2;
                const rank18 = Math.floor(oi / 2);
                const ang18 = arm18 * Math.PI + t * 0.00035 + rank18 * 0.62;
                const rad18 = 30 + rank18 * 26;
                sX = o.cx + Math.cos(ang18) * rad18 * 1.05; sY = midY + Math.sin(ang18) * rad18 * 0.8;
                sScale = Math.max(0.85, 1.1 - rank18 * 0.02);
              } else { /* إطار مستطيل كامل محيط بالمنتصف */
                const hw19 = 235, hh19 = 235, per19 = 2 * (2 * hw19 + 2 * hh19);
              let pd19 = (oi / Math.max(1, nOrbs)) * per19;
              let fx19, fy19;
              if (pd19 < 2 * hw19) { fx19 = -hw19 + pd19; fy19 = -hh19; }
              else if ((pd19 -= 2 * hw19) < 2 * hh19) { fx19 = hw19; fy19 = -hh19 + pd19; }
              else if ((pd19 -= 2 * hh19) < 2 * hw19) { fx19 = hw19 - pd19; fy19 = hh19; }
              else { fy19 = hh19 - (pd19 - 2 * hw19); fx19 = -hw19; }
                sX = o.cx + fx19; sY = midY + fy19;
                sScale = 1.05;
              }
            } else if (sSlot === 20) { /* ثقب أسود ختامي: ابتلاع حلزوني متسارع نحو المركز ثم انفجار للخارج */
              const bhSub = ((cycM - 207100) % 6200 + 6200) % 6200;
              const bhBase = 95 + (oi % 5) * 36;
              /* التفاف متسارع: الزاوية تزداد سرعتها كلما صغُر نصف القطر (سقوط حلزوني كأقراص التراكم) ثم تتباطأ عند الانفجار */
              const bhBaseAng = oi * (Math.PI * 2 / Math.max(1, nOrbs));
              let bhAng;
              if (bhSub < 2600) { const u4 = bhSub / 2600; bhAng = bhBaseAng + bhSub * 0.0016 + 3.4 * u4 * u4 * u4; }
              else if (bhSub < 3400) { bhAng = bhBaseAng + 7.56 + (bhSub - 2600) * 0.004; }
              else { const u5 = Math.min(1, (bhSub - 3400) / 2800); bhAng = bhBaseAng + 10.76 + 3.4 * (1 - Math.pow(1 - u5, 3)); }
              o._bhRot = bhAng;
              /* تدوير الصورة داخل إطارها بنصف زاوية المدار: التفاف محسوس بلا دوران عنيف للوجوه، والاسم/الشارة يبقيان مستقيمين */
              if (o.clip) o.clip.style.transform = 'rotate(' + (bhAng * 0.5 * 180 / Math.PI).toFixed(1) + 'deg)';
              let bhR, bhFade2;
              if (bhSub < 2600) { const u2 = bhSub / 2600; const pp2 = u2 * u2; bhR = bhBase * (1 - pp2) + 16 * pp2; bhFade2 = 1 - 0.8 * ss((bhSub - 2100) / 500); }
              else if (bhSub < 3400) { bhR = 16 + (oi % 3) * 5; bhFade2 = 0.2; }
              else { const u3 = Math.min(1, (bhSub - 3400) / 2800); const e3 = 1 - Math.pow(1 - u3, 3); bhR = 16 + (bhBase - 16) * e3; bhFade2 = 0.2 + 0.8 * ss(Math.min(1, u3 * 1.5)); }
              sX = o.cx + Math.cos(bhAng) * bhR * 1.05; sY = o.cy + Math.sin(bhAng) * bhR * 0.82;
              sScale = Math.max(0.22, Math.min(1.05, bhR / bhBase));
              sFade = bhFade2;
            } else if (sSlot === 21) { /* عرض التوب ١٠: الكل يتجمع أولًا بكتلة تحت المنتصف، ثم الأنشط١٠ مكبرين بالمنتصف والباقي متجمع صغير ثم يعودون */
              if (_top10Cache.t !== t) { _top10Cache.t = t; _top10Cache.rank = new Map(); sortedPersons().slice(0, 10).forEach((p, pi2) => _top10Cache.rank.set(boardKeyOf(p.name), pi2)); }
              const gU = Math.min(1, Math.max(0, (cycM - 337300) / 6200));
              const gCol = oi % 4, gRow = Math.floor(oi / 4);
              const clX = o.cx + (gCol - 1.5) * 58, clY = o.cy + 175 + (gRow - 1.5) * 58;
              const rk = _top10Cache.rank.get(o.userKey);
              if (rk !== undefined) {
                const dCol = rk % 5, dRow = Math.floor(rk / 5);
                const upF = ss((gU - 0.30) / 0.18), downF = ss((gU - 0.78) / 0.18), fF = upF * (1 - downF);
                const dspX = o.cx + (dCol - 2) * 150, dspY = o.cy + (dRow - 0.5) * 170;
                const dspS = rk === 0 ? 1.9 : (rk === 1 ? 1.75 : (rk === 2 ? 1.65 : 1.45));
                sX = clX + (dspX - clX) * fF; sY = clY + (dspY - clY) * fF;
                sScale = 0.72 + (dspS - 0.72) * fF; sFade = 1;
              } else { sX = clX; sY = clY; sScale = 0.72; sFade = 0.6; }
            } else if (sSlot === 22) { /* هلال ونجمة: قوس هلال والصدارة نجمة عند فتحته */
              if (isL) { sX = o.cx + 155; sY = o.cy - 135; sScale = 1.5; }
              else { const ca22 = -1.25 + (oi / Math.max(1, nOrbs - 1)) * 4.5; sX = o.cx + Math.cos(ca22) * 205; sY = o.cy + Math.sin(ca22) * 205; sScale = 1.02; }
            } else if (sSlot === 23) { /* قبة مسجد: نصف دائرة وجدران جانبية نازلة */
              const u23 = oi / Math.max(1, nOrbs - 1);
              if (u23 < 0.72) { const da23 = Math.PI * (1 - u23 / 0.72); sX = o.cx + Math.cos(da23) * 232; sY = o.cy + 70 - Math.sin(da23) * 215; }
              else { const side23 = (oi % 2 === 0) ? -1 : 1; const dn23 = (u23 - 0.72) / 0.28; sX = o.cx + side23 * 232; sY = o.cy + 70 + dn23 * 150; }
              sScale = 1.02;
            } else if (sSlot === 24) { /* بوابة فارسية مدببة */
              const th24 = (oi / Math.max(1, nOrbs)) * Math.PI * 2;
              const c24 = Math.cos(th24), s24 = Math.sin(th24);
              sX = o.cx + Math.sign(c24) * Math.pow(Math.abs(c24), 0.55) * 232;
              sY = o.cy - Math.sign(s24) * Math.pow(Math.abs(s24), 1.35) * 255;
              sScale = 1.02;
            } else if (sSlot === 25) { /* مئذنة: عمود تصاعدي بشرفات (صور أصغر حتى لا تتراكب كليًا) */
              const u25 = oi / Math.max(1, nOrbs - 1);
              sY = o.cy + 250 - u25 * 500;
              sX = o.cx + Math.sin(oi * 1.7) * (oi % 5 === 2 ? 54 : 18);
              sScale = 0.68 - u25 * 0.1;
            } else if (sSlot === 26) { /* شمس الفجر: أشعة مروحية من أسفل المنتصف */
              const a26 = -1.35 + (oi / Math.max(1, nOrbs - 1)) * 2.7;
              const r26 = (170 + (oi % 3) * 62) * (1 + 0.07 * Math.sin(t * 0.0016 + oi));
              sX = o.cx + Math.sin(a26) * r26 * 1.05; sY = o.cy + 285 - Math.cos(a26) * r26;
              sScale = 1.0;
            } else if (sSlot === 27) { /* دوار الشمس: بذور فيبوناتشي */
              const ga27 = oi * 2.39996;
              const gr27 = 26 * Math.sqrt(oi + 1) * 1.85;
              sX = o.cx + Math.cos(ga27) * gr27 * 1.05; sY = o.cy + Math.sin(ga27) * gr27 * 0.82;
              sScale = oi < 8 ? 0.95 : 1.12;
            } else if (sSlot === 28) { /* زهرة الحياة: نقاط الشبكة السداسية */
              const fp28 = FLOWER_PTS[oi % Math.max(1, FLOWER_PTS.length)];
              sX = fp28[0]; sY = fp28[1];
              sScale = 1.0;
            } else if (sSlot === 29) { /* مروحة طاووس: أقواس متحدة المركز */
              const band29 = oi % 3, rank29 = Math.floor(oi / 3);
              const ranks29 = Math.max(1, Math.ceil(nOrbs / 3));
              const a29 = -1.35 + (ranks29 <= 1 ? 0 : (rank29 / (ranks29 - 1)) * 2.7);
              const r29 = 105 + band29 * 68;
              sX = o.cx + Math.sin(a29) * r29 * 1.1; sY = o.cy + 130 - Math.cos(a29) * r29 * 0.88;
              sScale = 1.05;
            } else if (sSlot === 30) { /* فراشة متماثلة ترفرف */
              const side30 = (oi % 2 === 0) ? -1 : 1;
              const rank30 = Math.floor(oi / 2);
              const flap30 = 0.82 + 0.18 * Math.sin(t * 0.006);
              sX = o.cx + side30 * (42 + rank30 * 23) * flap30 * 1.05;
              sY = o.cy + Math.sin(rank30 * 0.95) * (95 - rank30 * 7) - rank30 * 6;
              sScale = 1.02;
            } else if (sSlot === 31) { /* حمامة سلام: جناحان مقوسان متموّجان */
              const side31 = (oi % 2 === 0) ? -1 : 1;
              const rank31 = Math.floor(oi / 2);
              sX = o.cx + side31 * (26 + rank31 * 27) * 1.05;
              sY = o.cy - rank31 * 13 + Math.sin(rank31 * 1.15) * 20 - Math.sin(t * 0.003 + rank31 * 0.7) * 9;
              sScale = 1.02;
            } else if (sSlot === 32) { /* نخلة: جذع منحني وسعف متموج */
              const trunkN32 = Math.max(2, Math.ceil(nOrbs * 0.4));
              if (oi < trunkN32) { const u32 = oi / Math.max(1, trunkN32 - 1); sX = o.cx + Math.sin(u32 * 2.2) * 26; sY = o.cy + 235 - u32 * 320; sScale = 1.05; }
              else {
                const fi32 = oi - trunkN32, fn32 = Math.max(1, nOrbs - trunkN32);
                const fu32 = fi32 / Math.max(1, fn32 - 1);
                const fa32 = -2.5 + fu32 * 5, fr32 = 60 + fu32 * 150;
                sX = o.cx + Math.sin(2.2) * 26 + Math.sin(fa32) * fr32 * 1.05;
                sY = o.cy - 85 - Math.cos(fa32) * fr32 * 0.55 + fu32 * fu32 * 70;
                sScale = 0.98;
              }
            } else if (sSlot === 33) { /* موجات بحر طبقية */
              const row33 = oi % 3, col33 = Math.floor(oi / 3);
              const cols33 = Math.max(1, Math.ceil(nOrbs / 3));
              sX = o.cx + ((col33 / Math.max(1, cols33 - 1)) - 0.5) * 470;
              sY = o.cy + (row33 - 1) * 98 + Math.sin(col33 * 1.15 - t * 0.0022 + row33 * 1.4) * 27;
              sScale = 1.04;
            } else if (sSlot === 34) { /* كثبان صحراء وهلال: طبقات رملية والصدارة هلال أعلى */
              if (isL) { sX = o.cx + 165; sY = o.cy - 195; sScale = 1.45; }
              else {
                const row34 = oi % 3, col34 = Math.floor(oi / 3);
                const cols34 = Math.max(1, Math.ceil(nOrbs / 3));
                sX = o.cx + ((col34 / Math.max(1, cols34 - 1)) - 0.5) * 480;
                sY = o.cy + 150 - row34 * 74 + Math.sin(col34 * 0.9 + row34 * 1.7) * 24;
                sScale = 1.0;
              }
            } else if (sSlot === 35) { /* جبل وقمر: قمم مسننة والصدارة قمر أعلى اليمين */
              if (isL) { sX = o.cx + 175; sY = o.cy - 205; sScale = 1.35; }
              else {
                const u35 = oi / Math.max(1, nOrbs - 1);
                const tri35 = Math.abs(((u35 * 6) % 1) - 0.5) * 2;
                sX = o.cx + (u35 - 0.5) * 490;
                sY = o.cy + 185 - tri35 * 165;
                sScale = 1.0;
              }
            } else if (sSlot === 36) { /* قلب مزدوج نابض */
              const h36 = heartPointAt(((oi % 8) / 8) * heartTotal);
              const pulse36 = 1 + 0.06 * Math.sin(t * 0.003 + (oi < 8 ? 0 : 1.2));
              sX = o.cx + (h36[0] - 260) * 0.55 * pulse36 + (oi < 8 ? -98 : 98);
              sY = o.cy + (h36[1] - 425) * 0.55 * pulse36 + 24;
              sScale = 1.02;
            } else if (sSlot === 37) { /* وردة شامية: فيبوناتشي متموّج البتلات */
              const ga37 = oi * 2.39996 + t * 0.00012;
              const gr37 = (26 + oi * 12) * (0.82 + 0.3 * Math.sin(5 * ga37));
              sX = o.cx + Math.cos(ga37) * gr37 * 1.08; sY = o.cy + Math.sin(ga37) * gr37 * 0.8;
              sScale = 1.02;
            } else if (sSlot === 38) { /* لوتس ملكي: طبقات بتلات مروحية */
              const ring38 = oi % 3, rank38 = Math.floor(oi / 3);
              const ranks38 = Math.max(1, Math.ceil(nOrbs / 3));
              const a38 = -1.15 + (ranks38 <= 1 ? 0 : (rank38 / (ranks38 - 1)) * 2.3);
              const r38 = 85 + ring38 * 62;
              sX = o.cx + Math.sin(a38) * r38 * 1.08; sY = o.cy + 105 - Math.cos(a38) * r38 * 0.82;
              sScale = 1.05;
            } else if (sSlot === 39) { /* مجرة حلزونية: ذراعان كثيفان حول نواة */
              const arm39 = oi % 2, rank39 = Math.floor(oi / 2);
              const ang39 = arm39 * Math.PI + rank39 * 0.55 + t * 0.0003;
              const rad39 = 24 + rank39 * 31;
              sX = o.cx + Math.cos(ang39) * rad39 * 1.18; sY = o.cy + Math.sin(ang39) * rad39 * 0.74;
              sScale = rank39 < 2 ? 1.2 : Math.max(0.85, 1.08 - rank39 * 0.02);
            } else if (sSlot === 40) { /* قوسا قزح مزدوجان */
              const band40 = oi % 2, rank40 = Math.floor(oi / 2);
              const ranks40 = Math.max(1, Math.ceil(nOrbs / 2));
              const a40 = Math.PI - (ranks40 <= 1 ? 0.5 : (rank40 / (ranks40 - 1)) * Math.PI);
              const r40 = band40 === 0 ? 150 : 218;
              sX = o.cx + Math.cos(a40) * r40 * 1.08; sY = o.cy + 130 - Math.sin(a40) * r40 * 0.92;
              sScale = 1 + 0.16 * Math.sin(oi * 0.9 - t * 0.0024);
            } else if (sSlot === 41) { /* مدارات كوكبية مائلة */
              const ring41 = oi % 3, rank41 = Math.floor(oi / 3);
              const ranks41 = Math.max(1, Math.ceil(nOrbs / 3));
              const a41 = (ranks41 <= 1 ? 0 : (rank41 / (ranks41 - 1)) * Math.PI * 2) + t * 0.0004 * (ring41 + 1);
              const r41 = 105 + ring41 * 58;
              sX = o.cx + Math.cos(a41) * r41 * 1.12; sY = o.cy + Math.sin(a41) * r41 * 0.6;
              sScale = 1.0;
            } else if (sSlot === 42) { /* I ♥ U: حرفا I وU وقلب نابض في المنتصف */
              const fr42 = oi / Math.max(1, nOrbs);
              if (fr42 < 0.2) {
                const u42 = fr42 / 0.2;
                if (u42 < 0.25) { sX = o.cx - 215 + u42 / 0.25 * 34; sY = o.cy - 122; }
                else if (u42 < 0.75) { sX = o.cx - 198; sY = o.cy - 122 + (u42 - 0.25) / 0.5 * 244; }
                else { sX = o.cx - 215 + (u42 - 0.75) / 0.25 * 34; sY = o.cy + 122; }
                sScale = 1.08;
              } else if (fr42 < 0.7) {
                const h42 = heartPointAt(((fr42 - 0.2) / 0.5) * heartTotal);
                const pu42 = 1 + 0.07 * Math.sin(t * 0.004);
                sX = o.cx + (h42[0] - 260) * 0.58 * pu42;
                sY = o.cy + (h42[1] - 425) * 0.58 * pu42 + 8;
                sScale = 1.12;
              } else {
                const u42 = (fr42 - 0.7) / 0.3;
                if (u42 < 0.35) { sX = o.cx + 172; sY = o.cy - 122 + (u42 / 0.35) * 182; }
                else if (u42 < 0.65) { const a42 = Math.PI * (1 - (u42 - 0.35) / 0.3); sX = o.cx + 200 + Math.cos(a42) * 28; sY = o.cy + 60 + Math.sin(a42) * 62; }
                else { sX = o.cx + 228; sY = o.cy + 122 - ((u42 - 0.65) / 0.35) * 244; }
                sScale = 1.08;
              }
            } else if (sSlot === 43) { /* نجمة ثمانية {8/3}: الصور تسير على خطوط النجمة ببطء */
              const verts43 = [];
              const ord43 = [0, 3, 6, 1, 4, 7, 2, 5];
              for (let vi43 = 0; vi43 < 8; vi43++) { const va43 = ord43[vi43] * Math.PI / 4 - Math.PI / 2; verts43.push([o.cx + Math.cos(va43) * 218, o.cy + Math.sin(va43) * 205]); }
              const pt43 = pathPointFromVerts(verts43, (oi / Math.max(1, nOrbs)) + t * 0.00002);
              sX = pt43[0]; sY = pt43[1];
              sScale = 1.02;
            } else if (sSlot === 44) { /* سداسي متداخل: مثلثان متقابلان يسيران عكسيًا */
              const up44 = (oi % 2 === 0);
              const verts44 = [];
              for (let vi44 = 0; vi44 < 3; vi44++) { const va44 = -Math.PI / 2 + vi44 * Math.PI * 2 / 3 + (up44 ? 0 : Math.PI); verts44.push([o.cx + Math.cos(va44) * 222, o.cy + Math.sin(va44) * 215]); }
              const half44 = Math.max(1, Math.ceil(nOrbs / 2));
              const frac44 = ((Math.floor(oi / 2) / half44) + (up44 ? t * 0.000016 : -t * 0.000016) + 1) % 1;
              const pt44 = pathPointFromVerts(verts44, frac44);
              sX = pt44[0]; sY = pt44[1];
              sScale = 1.02;
            } else if (sSlot === 45) { /* ماندالا: أطراف بتلات ثلاث حلقات متعاكسة الدوران */
              const ring45 = oi % 3, rank45 = Math.floor(oi / 3);
              const ranks45 = Math.max(1, Math.ceil(nOrbs / 3));
              const dir45 = (ring45 % 2 === 0) ? 1 : -1;
              const a45 = (ranks45 <= 1 ? 0 : (rank45 / (ranks45 - 1)) * Math.PI * 2) + ring45 * 0.4 + dir45 * t * 0.00021;
              const r45 = 78 + ring45 * 68;
              sX = o.cx + Math.cos(a45) * r45 * 1.08; sY = o.cy + Math.sin(a45) * r45 * 0.84;
              sScale = 1.0;
            } else if (sSlot === 46) { /* مكعب أيزومتريك: الصور تسير على حواف المكعب */
              const iso46 = (X, Y, Z) => [o.cx + (X - Z) * 92, o.cy + (X + Z) * 53 - Y * 92];
              const c46 = [iso46(-1, -1, -1), iso46(1, -1, -1), iso46(1, -1, 1), iso46(-1, -1, 1), iso46(-1, 1, -1), iso46(1, 1, -1), iso46(1, 1, 1), iso46(-1, 1, 1)];
              const edges46 = [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]];
              /* توزيع ثابت على طول الحواف الاثني عشر (إطار سلكي نظيف) */
              sX = o.cx; sY = o.cy;
              const seg46 = []; let tot46 = 0;
              edges46.forEach((e46) => { const a46 = c46[e46[0]], b46 = c46[e46[1]]; const L46 = Math.hypot(b46[0] - a46[0], b46[1] - a46[1]); seg46.push({ a: a46, b: b46, L: L46 }); tot46 += L46; });
              let d46 = (oi / Math.max(1, nOrbs)) * tot46;
              for (const sg46 of seg46) { if (d46 <= sg46.L) { const f46 = sg46.L ? d46 / sg46.L : 0; sX = sg46.a[0] + (sg46.b[0] - sg46.a[0]) * f46; sY = sg46.a[1] + (sg46.b[1] - sg46.a[1]) * f46; break; } d46 -= sg46.L; }
              sScale = 0.98;
            } else if (sSlot === 47) { /* أرابيسك: حلزونان متعاكسا الدوران بنبض مسافر */
              const arm47 = oi % 2, rank47 = Math.floor(oi / 2);
              const dir47 = arm47 === 0 ? 1 : -1;
              const ang47 = arm47 * Math.PI + dir47 * t * 0.00045 + rank47 * 0.62;
              const rad47 = 26 + rank47 * 30;
              sX = o.cx + Math.cos(ang47) * rad47 * 1.12; sY = o.cy + Math.sin(ang47) * rad47 * 0.8;
              sScale = 1.0 + 0.15 * Math.sin(rank47 * 1.3 - t * 0.003);
            } else { /* تاج هرمي مكتمل بـ15 صورة (1+2+3+4+5)؛ ما زاد عنها خلفية خافتة أسفل الهرم */
              if (oi >= 15) {
                const extraN = Math.max(1, nOrbs - 15);
                sX = o.cx + ((oi - 15) - (extraN - 1) / 2) * 120;
                sY = o.cy + 330;
                sScale = 0.62; sFade = 0.35;
              } else {
                let rem2 = oi, prow = 0;
                while (rem2 >= prow + 1 && prow < 12) { rem2 -= prow + 1; prow++; }
                const pCount = prow + 1;
                sX = o.cx + (rem2 - (pCount - 1) / 2) * 150;
                sY = o.cy - 260 + prow * 145;
                sScale = Math.max(0.78, 1.5 - prow * 0.13);
              }
            }
          }
          let tx = orbitX * (wO + wSafaa) + ringX * wRing + diaX * wDia + starX * wStar + spiralX * wSpiral + rubX * wRub + heartX * wHeart + cresX * wCres + lotusX * wLotus;
          let ty = orbitY * (wO + wSafaa) + ringY * wRing + diaY * wDia + starY * wStar + spiralY * wSpiral + rubY * wRub + heartY * wHeart + cresY * wCres + lotusY * wLotus;
          let sc = (0.85 + front * 0.35) * ((wO + wSafaa) + wRing * 1.05 + wDia + wStar * 1.08 + wSpiral * 1.03 + wRub * 1.05 + wHeart * 1.05 + wCres + wLotus * 1.05);
          if (o.el.classList.contains('galaxy-orb-top2')) sc *= 1.14;
          else if (o.el.classList.contains('galaxy-orb-top3')) sc *= 1.08;
          /* الأبرز: بين الصور في تشكيله كغيره (لا فوقهم في المنتصف)،
             مميزًا بحلقة ذهبية واسم فوق صورته ونبض خفيف وأكبر قليلًا من أقرانه */
          if (isL) { sc = 1.18 * (1 + 0.05 * Math.sin(t * 0.004)); }
          /* مشهد الفراشات والقلب الدوّار والثماني/السداسي وعرض الكل/الشريط المتسلسل: مزج حسب أوزان المراحل */
          const bfSum = wExpand + wHeartSpin + wGather + wOct + wHex + wGrid + wShow + wCarousel + wPairs + wRoll + wSurprise;
          if (bfSum > 0) {
            const bInv = 1 / Math.max(0.001, bfSum);
            const avgX = (expandX * wExpand + heartSpinX * wHeartSpin + gatherX * wGather + octX * wOct + hexX * wHex + gridX * wGrid + showX * wShow + carouselX * wCarousel + pairsX * wPairs + rollX * wRoll + sX * wSurprise) * bInv;
            const avgY = (expandY * wExpand + heartSpinY * wHeartSpin + gatherY * wGather + octY * wOct + hexY * wHex + gridY * wGrid + showY * wShow + carouselY * wCarousel + pairsY * wPairs + rollY * wRoll + sY * wSurprise) * bInv;
            const avgSc = (1.12 * wExpand + 1.08 * wHeartSpin + 0.95 * wGather + 1.1 * wOct + 1.1 * wHex + gridScale * wGrid + showScale * wShow + carScale * wCarousel + pairsScale * wPairs + rollScale * wRoll + sScale * wSurprise) * bInv;
            tx = tx + (avgX - tx) * bfSum;
            ty = ty + (avgY - ty) * bfSum;
            sc = sc * (1 - bfSum) + avgSc * bfSum;
            if (wShow > 0) showFade = (1 - wShow) + rawShowFade * wShow;
            if (wCarousel > 0) carFade = (1 - wCarousel) + rawCarFade * wCarousel;
            if (wPairs > 0) pairsFade = (1 - wPairs) + rawPairsFade * wPairs;
            if (wSurprise > 0) surpriseFade = (1 - wSurprise) + sFade * wSurprise;
          }
          /* وضع الثعبان (لعبة نوكيا): الصدارة هي الهدف في مكانه، وبقية الصور
             تصطف كثعبان يشق طريقه إليه ببطء ثم يعاد ترتيبها مجرة */
          if (wSnake > 0) {
            if (isL) {
              tx = tx + (wpNow.x - tx) * wSnake;
              ty = ty + (wpNow.y - ty) * wSnake;
            } else if (snakePathPts && snakeSeqMap) {
              /* كل صورة تتبع رأس الثعبان على المسار نفسه بمسافة خلفه (جسم الحية) */
              const seq = snakeSeqMap.has(o) ? snakeSeqMap.get(o) : oi;
              const gi = ss(Math.min(1, (cycM - 111000) / 2500 - seq * 0.06)) * wSnake;
              if (gi > 0) {
                const pt = snakePathPoint(snakePathCum, snakePathPts, snakeHeadDist - seq * 60);
                const sway = seq > 0 ? Math.sin(seq * 0.9 - t * 0.006) * 8 : 0;
                tx = tx + (pt[0] - tx) * gi;
                ty = ty + (pt[1] + sway - ty) * gi;
                sc = sc * (1 - gi) + 1.12 * gi;
              }
            }
          }
          /* تسليط الضوء: بقية الصور تندثر تدريجيًا، والتوب 3 يبقون في صف متناسق
             بالمنتصف بحجم أكبر (نصف الضعف) ثم تعود البقية عند انتهاء الحركة */
          let spotFade = 1;
          if (wSpot > 0) {
            const isTop2 = o.el.classList.contains('galaxy-orb-top2');
            const isTop3 = o.el.classList.contains('galaxy-orb-top3');
            const spotRank = isL ? 1 : (isTop2 ? 2 : (isTop3 ? 3 : 0));
            if (spotRank > 0) {
              /* ترتيب الصف من اليسار لليمين: الثاني - الأول (الصدارة بالمنتصف) - الثالث */
              const rowPos = spotCount >= 3
                ? { 2: [110, 425], 1: [260, 415], 3: [410, 425] }
                : (spotCount === 2 ? { 2: [185, 420], 1: [335, 420] } : { 1: [260, 420] });
              let sp = rowPos[spotRank];
              if (!sp) sp = [260, 420];
              /* تناسق الصف: الصدارة بالمنتصف أعلى قليلًا وأكبر قليلًا من الثاني والثالث */
              const spotScale = spotRank === 1 ? 1.62 : (spotRank === 2 ? 1.52 : 1.46);
              tx = tx + (sp[0] - tx) * wSpot;
              ty = ty + (sp[1] + Math.sin(t * 0.003 + spotRank * 1.7) * 6 - ty) * wSpot;
              sc = sc * (1 - wSpot) + spotScale * (1 + 0.045 * Math.sin(t * 0.004 + spotRank)) * wSpot;
            } else {
              /* تندثر في مكانها بانكماش خفيف نحو النواة ثم تختفي تمامًا */
              spotFade = Math.max(0, 1 - wSpot);
              tx = tx + (o.cx - tx) * 0.25 * wSpot;
              ty = ty + (o.cy - ty) * 0.25 * wSpot;
              sc *= (1 - 0.35 * wSpot);
            }
          }
          /* رد فعل الصدارة عند لمسة الحية: نبضة ترحيبية ناعمة (تكبر وتنحني بعيدًا عن القادم ثم تستقر) */
          if (isL && snakeReactAt) {
            const rage = t - snakeReactAt;
            if (rage >= 0 && rage < 1000) {
              const bump = Math.sin((rage / 1000) * Math.PI);
              sc *= 1 + 0.32 * bump;
              tx += wpNow.dx * bump * 14;
              ty += wpNow.dy * bump * 14;
            }
          }
          /* نبضة التفاعل: تكبر صورة الفاعل لحظيًا عند حدثه ثم تعود */
          if (o.pulseAt) { const pp = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - o.pulseAt) / 700))); sc *= 1 + 0.22 * pp * pp; }
          if (wSafaa > 0) sc *= 1 - 0.35 * wSafaa; /* حدث الصفاء: الصور تنكمش وتذوب في مكانها */
          /* Galaxy Pro: تحويل إحداثيات التشكيلات من النظام العمودي الأصلي إلى نطاق المجرة العريض (الثلث الأوسط) */
          tx = 540 + (tx - 260) * 1.62;
          ty = 440 + (ty - 425) * 1.05;
          if (o.x === undefined) { o.x = tx; o.y = ty; }
          if (o._sc === undefined) o._sc = sc;
          /* دخول القادمين: انزلاق ممتد ٢.٢ ثانية نحو الهدف المتحرك بسرعة جرسية (Smoothstep)،
             وسرعة الاشتقاق تُحفظ للنابض عند التسليم فلا قفزة سرعة عند الوصول */
          if (o.vx === undefined) { o.vx = 0; o.vy = 0; }
          if (o.joinFrom && o.joinAt && t - o.joinAt < 2200) {
            const ju = Math.min(1, Math.max(0, (t - o.joinAt) / 2200));
            const jf = ss(ju);
            o.x = o.joinFrom.x + (tx - o.joinFrom.x) * jf;
            o.y = o.joinFrom.y + (ty - o.joinFrom.y) * jf;
            o._sc = o.joinFrom.sc + (sc - o.joinFrom.sc) * jf;
            const dF = (6 * ju * (1 - ju)) / 2.2;
            o.vx = dF * (tx - o.joinFrom.x);
            o.vy = dF * (ty - o.joinFrom.y);
            o._joinFrac = jf;
          } else {
            o.joinFrom = null;
            /* تكامل النابض المخمّد للتشكيلات: تسارع نحو الهدف مع تخميد شبه حرج — وصول طبيعي بلا تجاوز،
               وسرعة زمنية مستقلة عن معدل الإطارات (٦٠/١٢٠ هرتز تعطي نفس الحركة) */
            o.vx += ((tx - o.x) * springStiff - o.vx * springDamp) * dtL;
            o.vy += ((ty - o.y) * springStiff - o.vy * springDamp) * dtL;
            o.x += o.vx * dtL;
            o.y += o.vy * dtL;
            /* تنعيم الحجم أيضًا بمعامل زمني مستقل عن الإطارات: لا قفزات حجمية عند تبدل الحركات */
            o._sc += (sc - o._sc) * (1 - Math.exp(-dtL * 10));
            if (o.joinAt) {
              o._joinFrac = undefined;
              if (t - o.joinAt >= 2200) o.joinAt = 0;
            }
          }
          o.el.style.transform = 'translate(' + o.x.toFixed(1) + 'px,' + o.y.toFixed(1) + 'px) scale(' + o._sc.toFixed(3) + ')';
          /* صورة الشريط وصورتا الأزواج بكامل الوضوح وفي المقدمة دائمًا أثناء عرضهما */
          const baseOp = focusFull ? 1 : (isL ? 1 : (0.88 + front * 0.12)) * spotFade * showFade * carFade * pairsFade * surpriseFade * (1 - wSafaa);
          /* أثناء الاندماج: الشفافية تذوب من وضوح المسرح (1) إلى شفافية التشكيل بهدوء */
          o.el.style.opacity = (o._joinFrac === undefined ? baseOp : (1 - o._joinFrac) + o._joinFrac * baseOp).toFixed(2);
          o.el.style.zIndex = focusFull ? '30' : (isL ? '20' : String(1 + Math.round(front * 10)));
        }
        /* خروج المخلاة للأعلى متلاشية: تسارع للأعلى وذوبان شفافية خلال ٠.٩ ثانية ثم إزالة من الـDOM */
        if (dyingOrbs.length) {
          const nowMs = performance.now();
          for (let di2 = dyingOrbs.length - 1; di2 >= 0; di2--) {
            const d = dyingOrbs[di2];
            const age = (nowMs - d.born) / 1000;
            d.vy -= 650 * dtL;
            d.x += d.vx * dtL; d.y += d.vy * dtL;
            const fade = Math.max(0, 1 - age / 0.9);
            d.el.style.transform = 'translate(' + d.x.toFixed(1) + 'px,' + d.y.toFixed(1) + 'px) scale(' + (d.sc * (0.85 + 0.15 * fade)).toFixed(3) + ')';
            d.el.style.opacity = fade.toFixed(2);
            if (age >= 0.9) { d.el.remove(); dyingOrbs.splice(di2, 1); }
          }
        }
        /* منطقة انتظار الداخلين الجدد في الثلث الأسفل حصرًا: توزيع عشوائي متحرك بانسيابية (بلا تنافر)،
           ثم يندمجون للأعلى إلى تشكيل المجرة بالمنتصف عند انتهاء الحركة حتى لا يُمسّ جو الكتابة في الأعلى */
        if (stagingOrbs.length) {
          /* لا ترقية زمنية هنا: الدخول للمجرة مرتبط بنهاية الحركة (انظر segmentIndexAt أعلاه) */
          const dtS = (loop._stLastT === undefined) ? 0.016 : Math.min(0.05, Math.max(0, (t - loop._stLastT) / 1000));
          loop._stLastT = t;
          const BX = [80, 1000], BY = [870, 1362]; /* حدود الثلث الأسفل على الشاشة: x ضمن العرض، y مراكز 1350..1842 */
          /* قوى ناعمة متراكمة عبر الزمن: انحراف لطيف + دفع جدران ناعم فقط (بلا تنافر بين الصور)،
             ثم تكامل المواضع مرة واحدة — بلا أي نقل موضعي فوري أو قلب سرعة لحظي */
          for (const so of stagingOrbs) {
            if (!so.el.isConnected || so.x === undefined || so.stVx === undefined) continue;
            /* ولادة من الثقب: أول ١.٤ ثانية خروج حلزوني من حافة الثقب (مركز محلي 540,1120) لنقطة الانتظار */
            if (t - so.stagedAt < 1400 && so.stHX !== undefined) {
              so._birthing = true;
              const bu = Math.min(1, (t - so.stagedAt) / 1400);
              const eOut = 1 - Math.pow(1 - bu, 3);
              const bAng = so.stAng0 + 2.2 * ss(bu);
              const bDist = Math.hypot(so.stHX - 540, so.stHY - 1120);
              const bR = 78 + (bDist - 78) * eOut;
              const bx = 540 + Math.cos(bAng) * bR, by = 1120 + Math.sin(bAng) * bR;
              const bl = ss(Math.min(1, Math.max(0, (bu - 0.65) / 0.35)));
              so.x = bx + (so.stHX - bx) * bl; so.y = by + (so.stHY - by) * bl;
              so.stVx = -Math.sin(bAng) * 46; so.stVy = Math.cos(bAng) * 46;
              continue;
            }
            so._birthing = false;
            so.stVx += Math.sin(t * 0.0011 + so.phase * 7) * 5 * dtS;
            so.stVy += Math.cos(t * 0.0009 + so.phase * 5) * 4 * dtS;
            /* جدران ناعمة: تسارع للداخل يشتد قرب الحد بدل الارتداد الفوري */
            const wM = 46, wK = 22;
            if (so.x < BX[0] + wM) so.stVx += (BX[0] + wM - so.x) * wK * dtS;
            if (so.x > BX[1] - wM) so.stVx -= (so.x - (BX[1] - wM)) * wK * dtS;
            if (so.y < BY[0] + wM) so.stVy += (BY[0] + wM - so.y) * wK * dtS;
            if (so.y > BY[1] - wM) so.stVy -= (so.y - (BY[1] - wM)) * wK * dtS;
            /* سرعة مبحرة ناعمة: تسريع لطيف تحت الحد الأدنى وكبح لطيف فوق الأقصى (بلا إعادة ضبط فورية) */
            const spd = Math.hypot(so.stVx, so.stVy);
            if (spd > 0.01 && spd < 22) { so.stVx += (so.stVx / spd) * 70 * dtS; so.stVy += (so.stVy / spd) * 70 * dtS; }
            else if (spd > 72) { const f0 = 1 - Math.min(1, 4 * dtS); so.stVx *= f0; so.stVy *= f0; }
          }
          /* بلا تنافر بين المنتظرين (ملغي بطلب المستخدم): انحراف لطيف وجدران ناعمة فقط، وتكامل سلس للمواضع */
          for (const so of stagingOrbs) {
            if (!so.el.isConnected || so.x === undefined || so.stVx === undefined || so._birthing) continue;
            so.x += so.stVx * dtS; so.y += so.stVy * dtS;
          }
          for (let si = 0; si < stagingOrbs.length; si++) {
            const so = stagingOrbs[si];
            if (!so.el.isConnected || so.x === undefined) continue;
            so.x = Math.max(BX[0], Math.min(BX[1], so.x));
            so.y = Math.max(BY[0], Math.min(BY[1], so.y));
            /* دخول هادئ متدرج منذ لحظة الظهور (١.٥ ثانية) كما في الاندماج */
            const gIn = ss(Math.min(1, (t - so.stagedAt) / 1500));
            const stScale = (si === 0 ? 1.35 : 1.02) * (0.68 + 0.32 * gIn) * (t - so.stagedAt < 1400 ? (0.55 + 0.45 * Math.min(1, (t - so.stagedAt) / 1400)) : 1) * (1 + 0.18 * Math.pow(so.pulseAt ? Math.sin(Math.PI * Math.min(1, Math.max(0, (t - so.pulseAt) / 700))) : 0, 2));
            so._sc = stScale;
            so.el.style.transform = 'translate(' + so.x.toFixed(1) + 'px,' + so.y.toFixed(1) + 'px) scale(' + stScale.toFixed(3) + ')';
            so.el.style.opacity = gIn.toFixed(2);
            so.el.style.zIndex = String(26 - si);
            if (so.nameEl) { so.nameEl.style.display = si === 0 ? '' : 'none'; if (si === 0) so.nameEl.textContent = so.name; }
          }
        } else { loop._stLastT = t; }
        /* مسرح الصورة: بطل اللحظة ببورتريه مقوّس كبير — ثعبان (الصدارة) ← شريط ← أزواج ← توب3 ← آخر متفاعل ← تناوب التوب3 */
        if (gpEls.arch && gpEls.photo && galaxyOrbs.length) {
          let hero = null;
          const heroByRank = (r) => {
            const srt = sortedPersons();
            for (let i = 0; i < srt.length; i++) {
              if (i + 1 === r) { const ho = galaxyByUser.get(boardKeyOf(srt[i].name)); if (ho && !ho.staged) return ho; }
            }
            return null;
          };
          /* الصورة العلوية: شكر التكبيس/الهدايا/المشاركة أولًا (مرة واحدة لكل شخص)، ثم التوب 3 بالترتيب وقت الفراغ — بلا أي مما يحدث في حركات المجرة */
          if (archCurrent && t >= archCurrentUntil) { archShownAt[archCurrent.userKey] = archCurrentUntil; archCurrent = null; }
          if (archCurrent && (!archCurrent.o.el.isConnected || (archCurrent.o.staged && archCurrent.kind !== 'welcome'))) archCurrent = null;
          if (archCurrent && archCurrent.kind !== 'gift' && archThankQueue.length && archThankQueue[0].kind === 'gift') {
            /* الهدية تظهر فورًا: العرض الحالي يعود للطابور ليكمل بعدها */
            const backQ = { userKey: archCurrent.userKey, kind: archCurrent.kind };
            archCurrent = null;
            archThankQueue.push(backQ);
            archThankQueue.sort((a, b) => ({ gift: 0, welcome: 1, share: 2, like: 3 })[a.kind] - ({ gift: 0, welcome: 1, share: 2, like: 3 })[b.kind]);
          }
          if (!archCurrent) {
            for (let qi = 0; qi < archThankQueue.length && qi < 3; qi++) {
              const q0 = archThankQueue[qi];
              const ho = galaxyByUser.get(q0.userKey);
              if (ho && (q0.kind === 'welcome' || !ho.staged) && ho.el.isConnected) {
                archThankQueue.splice(qi, 1);
                archCurrent = { o: ho, kind: q0.kind, userKey: q0.userKey, lvl: q0.lvl || 0 };
                archCurrentUntil = t + 2500;
                break;
              }
            }
          }
          if (archCurrent) hero = archCurrent.o;
          if (!hero) hero = heroByRank((Math.floor(t / 5000) % 3) + 1) || galaxyOrbs[0];
          /* بطاقة الدخول اليسرى (أسلوب تيك توك): تظهر صاحب الحدث الحالي بلونه وأيقونته */
          if (gpEls.fan) {
            if (archCurrent && hero === archCurrent.o) {
              const fk = archCurrent.userKey + '|' + archCurrent.kind;
              if (welShownKey !== fk) {
                welShownKey = fk;
                const fanIcons = { welcome: '👋', like: '❤️', share: '↗', gift: '🎁' };
                gpEls.fan.hidden = false;
                showAuroraPhoto(archCurrent.o.name, archCurrent.o.img ? archCurrent.o.img.getAttribute('src') : '');
                gpEls.fan.dataset.kind = archCurrent.kind;
                if (gpEls.fanIc) gpEls.fanIc.textContent = fanIcons[archCurrent.kind] || '✦';
                if (gpEls.fanName) gpEls.fanName.textContent = archCurrent.o.name;
                if (gpEls.fanTag) gpEls.fanTag.textContent = archCurrent.kind === 'welcome' ? 'أهلاً بك' : (archCurrent.lvl > 0 ? 'عضو النادي' : '');
                requestAnimationFrame(() => gpEls.fan.classList.add('show'));
              }
            } else if (welShownKey) { welShownKey = ''; gpEls.fan.classList.remove('show'); hideAuroraPhoto(); }
          }
          /* تفاعل فوري: حتى لو البطل نفسه، أي حدث جديد منه يُحدّث البطاقة ويعيد نبضتها فورًا */
          const heroPulse = hero ? (hero.pulseAt || 0) : 0;
          if (hero && (hero.userKey !== gpHeroKey || heroPulse !== gpLastPulse || archKindShown !== (archCurrent ? archCurrent.kind : 'idle'))) {
            gpHeroKey = hero.userKey;
            gpLastPulse = heroPulse;
            archKindShown = archCurrent ? archCurrent.kind : 'idle';
            const src = hero.img ? hero.img.getAttribute('src') : '';
            gpEls.photo.innerHTML = '';
            const initEl = document.createElement('span');
            initEl.className = 'gp-init';
            initEl.textContent = (String(hero.name || '').trim().charAt(0) || '?');
            gpEls.photo.appendChild(initEl);
            if (src) {
              const im = document.createElement('img');
              im.alt = hero.name;
              im.src = src;
              im.addEventListener('error', () => im.remove());
              gpEls.photo.appendChild(im);
            }
            if (gpEls.name) gpEls.name.textContent = hero.name;
            const LAB = { gift: 'جزاك الله خيرًا ✦', welcome: 'أهلاً وسهلاً بك 👋', share: 'أحسن الله إليك', like: 'أسعد الله قلبك' };
            if (gpEls.label) gpEls.label.textContent = (archCurrent && hero === archCurrent.o) ? (LAB[archCurrent.kind] || 'شكراً لك') : 'نجم اليوم';
            let hrank = 99;
            const srt2 = sortedPersons();
            for (let i = 0; i < srt2.length; i++) if (boardKeyOf(srt2[i].name) === hero.userKey) { hrank = i + 1; break; }
            if (gpEls.rank) {
              gpEls.rank.classList.toggle('show', hrank <= 3);
              gpEls.rank.classList.toggle('rb1', hrank === 1);
              gpEls.rank.classList.toggle('rb2', hrank === 2);
              gpEls.rank.classList.toggle('rb3', hrank === 3);
              if (gpEls.rankNum) gpEls.rankNum.textContent = ''; /* تيجان فقط */
            }
            gpEls.photo.classList.remove('kb-on');
            void gpEls.photo.offsetWidth;
            gpEls.photo.classList.add('kb-on');
            if (gpEls.arch.animate) gpEls.arch.animate([{ transform: 'scale(.96)', opacity: .55 }, { transform: 'scale(1)', opacity: 1 }], { duration: 480, easing: 'cubic-bezier(.2,1.3,.3,1)' });
          }
        }
        /* لوحة الأذكار الشفافة: أذكار عربي/إنجليزي متناوبة، وكل فترة احتفال قصير بالتوب 5 ثم تعود الأذكار */
        if (gpEls.dhkrAr && gpEls.top5Box) {
          const ph = t % 72000; /* مكان الذكر: أذكار فقط — أُلغي احتفال التوب 3 هنا */
          if (ph < 72000) {
            if (!gpEls.top5Box.hidden) { gpEls.top5Box.hidden = true; gpEls.adhkarBox.hidden = false; gpDhkrIdx = -1; gpTop5Sig = ''; }
            const adh = activeAdhkarPool();
            if (adh.key !== gpDhkrPoolKey) { gpDhkrPoolKey = adh.key; gpDhkrIdx = -1; if (gpEls.dhkrDots) gpEls.dhkrDots.innerHTML = ''; }
            const di = Math.floor(ph / 6000) % adh.pool.length;
            if (di !== gpDhkrIdx) {
              gpDhkrIdx = di;
              const it = adh.pool[di];
              gpEls.dhkrAr.textContent = it.ar;
              tasbihDhikrAr = it.ar;
              gpEls.dhkrEn.textContent = it.en;
              if (gpEls.dhkrDots && gpEls.dhkrDots.children.length !== adh.pool.length) {
                gpEls.dhkrDots.innerHTML = '';
                for (let dI = 0; dI < adh.pool.length; dI++) gpEls.dhkrDots.appendChild(document.createElement('i'));
              }
              if (gpEls.dhkrDots) {
                for (let dI = 0; dI < gpEls.dhkrDots.children.length; dI++) gpEls.dhkrDots.children[dI].classList.toggle('on', dI === di);
              }
              gpEls.adhkarBox.classList.remove('gp-fade');
              void gpEls.adhkarBox.offsetWidth;
              gpEls.adhkarBox.classList.add('gp-fade');
            }
          } else if (ph < 75000) { /* احتفال التوب 3: 3 ثوانٍ فقط (72–75s) */
            if (gpEls.top5Box.hidden) { gpEls.top5Box.hidden = false; gpEls.top5Box.style.opacity = ''; gpEls.adhkarBox.hidden = true; }
            const srt5 = sortedPersons().slice(0, 3);
            const sig5 = srt5.map((p) => boardKeyOf(p.name) + ':' + p.score).join('|');
            if (sig5 && sig5 !== gpTop5Sig) {
              gpTop5Sig = sig5;
              gpEls.top5List.innerHTML = '';
              /* عرض احتفالي مختلف: ثلاث صور كبيرة — الصدارة أكبر وأعلى بالمنتصف، الثاني يسارًا، الثالث يمينًا */
              [1, 0, 2].forEach((idx, vi) => {
                const p = srt5[idx];
                if (!p) return;
                const rank = idx + 1;
                const po = galaxyByUser.get(boardKeyOf(p.name));
                const item = document.createElement('div');
                item.className = 'gp-cel-item cel' + rank;
                item.style.animationDelay = (vi * 0.3) + 's';
                const av = document.createElement('span');
                av.className = 'gp-cel-av';
                const src3 = po && po.img ? po.img.getAttribute('src') : '';
                if (src3) {
                  const im = document.createElement('img');
                  im.src = src3; im.alt = p.name;
                  im.addEventListener('error', () => im.remove());
                  av.appendChild(im);
                } else {
                  const sInit = document.createElement('span');
                  sInit.className = 'gp-r5-init';
                  sInit.textContent = (String(p.name || '').trim().charAt(0) || '?');
                  av.appendChild(sInit);
                }
                const bd = document.createElement('span');
                bd.className = 'gp-pod-badge rb' + rank;
                bd.innerHTML = '<i>♛</i><b>' + rank + '</b>';
                av.appendChild(bd);
                item.appendChild(av);
                const nmEl = document.createElement('span');
                nmEl.className = 'gp-cel-name';
                nmEl.textContent = p.name;
                item.appendChild(nmEl);
                const scEl = document.createElement('span');
                scEl.className = 'gp-cel-score';
                scEl.textContent = p.score + ' ✦';
                item.appendChild(scEl);
                gpEls.top5List.appendChild(item);
              });
            }
          } else if (!gpEls.top5Box.hidden) {
            /* خروج ناعم للاحتفال خلال ثانية ثم عودة الأذكار */
            gpEls.top5Box.style.opacity = String(Math.max(0, 1 - (ph - 75000) / 1000));
            if (ph >= 76000) {
              gpEls.top5Box.hidden = true;
              gpEls.top5Box.style.opacity = '';
              gpEls.adhkarBox.hidden = false;
              gpDhkrIdx = -1;
              gpTop5Sig = '';
            }
          }
        }
        /* الفراشات تدور حول النواة طوال مراحل الابتعاد/القلب/التجمّع ثم تختفي مع الثماني */
        const bfShow = wExpand + wHeartSpin + wGather;
        for (const bf of butterflies) {
          const ba = bf.phase + t * bf.speed;
          const bx = 540 + Math.cos(ba) * bf.radius * 1.62;
          const by = 440 + Math.sin(ba) * bf.radius * 0.72 * 1.05 + Math.sin(t * 0.004 + bf.phase * 3) * 10;
          bf.el.style.transform = 'translate(' + bx.toFixed(1) + 'px,' + by.toFixed(1) + 'px) rotate(' + (ba * 180 / Math.PI + 90).toFixed(1) + 'deg)';
          bf.el.style.opacity = (bfShow * 0.95).toFixed(2);
        }
        /* حدث الصفاء: المجرة تذوب ويظهر الذكر بخط مميز بالتسلسل ثم نعود للمجرة */
        if (gpEls.safaa) {
          if (wSafaa > 0.02) {
            const sfTexts = ['اللَّهُ', 'لَا إِلَهَ إِلَّا اللَّهُ', 'مُحَمَّد', 'صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ'];
            const sfPh = Math.max(0, cycM - 337300);
            const sfIdx = Math.max(0, Math.min(3, Math.floor(sfPh / 4000)));
            const sfLoc = sfPh - sfIdx * 4000;
            const sfFade = Math.min(ss(sfLoc / 700), ss((4000 - sfLoc) / 700)) * Math.min(1, wSafaa * 1.5);
            if (gpEls.safaa.textContent !== sfTexts[sfIdx]) gpEls.safaa.textContent = sfTexts[sfIdx];
            gpEls.safaa.style.opacity = sfFade.toFixed(2);
            gpEls.safaa.style.transform = 'translate(-50%,-50%) scale(' + (0.92 + 0.08 * sfFade).toFixed(3) + ')';
          } else if (gpEls.safaa.style.opacity !== '0') gpEls.safaa.style.opacity = '0';
        }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  /* تأثير الأبرز في المجرة: صورته أكبر بحلقة ذهبية واسمه معروض تحتها في المنتصف */
  function updateLeaderFx() {
    const sorted = sortedPersons();
    const rankMap = new Map();
    sorted.forEach((p, i) => { const rk = boardKeyOf(p.name); if (!rankMap.has(rk)) rankMap.set(rk, i + 1); });
    for (const o of galaxyOrbs) {
      const rank = rankMap.get(o.userKey) || 99;
      o.el.classList.toggle('galaxy-orb-leader', rank === 1);
      o.el.classList.toggle('galaxy-orb-top2', rank === 2);
      o.el.classList.toggle('galaxy-orb-top3', rank === 3);
      if (o.nameEl) {
        o.nameEl.style.display = rank <= 3 ? '' : 'none';
        if (rank <= 3) o.nameEl.textContent = o.name;
      }
      /* شارة الصدارة: رقم التوب 3 مع تاج ذهبي/فضي/برونزي حسب المركز */
      if (o.rankEl) {
        o.rankEl.classList.toggle('show', rank <= 3);
        o.rankEl.classList.toggle('rb1', rank === 1);
        o.rankEl.classList.toggle('rb2', rank === 2);
        o.rankEl.classList.toggle('rb3', rank === 3);
        if (o.rankNumEl) o.rankNumEl.textContent = ''; /* تيجان فقط بلا أرقام */
      }
    }
  }
  initGalaxy();
  loadBoard();
  seedGalaxyFromBoard();
  renderBoard();
  /* زر التيست: جولة كاملة للّوحة بضغطة واحدة (تعليقات دول + هدية + لايك + مشاركة + متابعة) */
  function testCountriesBoard() {
    const acts = [
      [0, { kind: 'comment', user: 'أحمد المصري', avatar: 'https://randomuser.me/api/portraits/men/32.jpg', text: 'أنا من مصر' }],
      [450, { kind: 'comment', user: 'سارة', avatar: '', text: 'I live in Saudi Arabia' }],
      [900, { kind: 'comment', user: 'ليلى', avatar: '', text: 'أنا فلسطينية 🇵🇸' }],
      [1350, { kind: 'gift', user: 'أحمد المصري', avatar: 'https://randomuser.me/api/portraits/men/32.jpg', icon: '🦁', giftName: 'أسد', count: 1, diamonds: 10 }],
      [1800, { kind: 'like', user: 'سارة', avatar: '', count: 10 }],
      [2250, { kind: 'share', user: 'ليلى', avatar: '' }],
      [2700, { kind: 'follow', user: 'سارة', avatar: '' }],
    ];
    acts.forEach(([ms, obj]) => setTimeout(() => handleActivity(obj), ms));
  }
  const countriesResetBtn = $('countriesResetBtn');
  const countriesTestBtn = $('countriesTestBtn');
  if ((params.has('obs') || params.has('clean') || params.has('app')) && !params.has('presenter') && !params.has('preview')) {
    if (countriesResetBtn) countriesResetBtn.style.display = 'none';
    if (countriesTestBtn) countriesTestBtn.style.display = 'none';
  } else {
    if (countriesResetBtn) countriesResetBtn.addEventListener('click', () => resetBoard());
    if (countriesTestBtn) countriesTestBtn.addEventListener('click', () => testCountriesBoard());
  }

  function addOne(kind, icon, user, verb, amount, avatar, opts) {
    const o = opts || {};
    const level = o.level !== undefined ? o.level : 0;
    const name = cleanName(user);
    addLine(kind, avatar, name, (el, body) => {
      const one = div('rc-one');
      one.append(span('rc-name', name), span('rc-verb', verb));
      if (amount) one.append(span('rc-amt', '+' + fmt(amount)));
      const sup = supChip(o.fanLevel, o.userLevel);
      if (sup) one.appendChild(sup);
      one.append(lvlChip(level));
      body.appendChild(one);
      if (o.printText) body.appendChild(printNote(o.printPrefix || 'طُبع ذكر', o.printText));
      el.appendChild(span('rc-ico', icon));
    }, level);
  }

  function addComment(user, text, avatar, opts) {
    const o = opts || {};
    const level = o.level !== undefined ? o.level : 1;
    const name = cleanName(user);
    const body = maskSensitive(String(text === undefined || text === null ? '' : text).replace(/\s+/g, ' ').trim());
    if (!body) return;
    addLine('comment', avatar, name, (el, b) => {
      const top = div('rc-top');
      const tag = span('rc-tag' + (o.dhikr ? ' rc-tag-dhikr' : ''), o.tag || 'رسالة');
      top.append(span('rc-name', name), tag);
      const sup = supChip(o.fanLevel, o.userLevel);
      if (sup) top.appendChild(sup);
      top.appendChild(lvlChip(level));
      const t = div('rc-text');
      t.textContent = body;
      b.append(top, t);
      if (o.printText) b.appendChild(printNote(o.printPrefix || 'طُبع ذكر', o.printText));
      el.appendChild(span('rc-ico', o.icon || '💬'));
    }, level);
  }

  function addGiftReceipt(g) {
    const name = cleanName(g.user);
    const lv = g.diamonds >= 500 ? 4 : g.diamonds >= 150 ? 3 : 2;
    addLine('gift', g.avatar, name, (el, b) => {
      const top = div('rc-top');
      top.append(span('rc-name', name));
      const sup = supChip(g.fanLevel, g.level);
      if (sup) top.appendChild(sup);
      if (g.diamonds > 0) top.append(span('rc-dia', '💎 ' + fmt(g.diamonds)));
      const t = div('rc-text rc-giftline');
      t.append(span('rc-gname', cleanName(g.giftName || '✦')), span('rc-tag', '×' + fmt(g.count)), lvlChip(lv));
      b.append(top, t);
      el.appendChild(span('rc-ico', g.icon || '🎁'));
    }, lv);
  }

  /* ---------------- طابور العرض حسب الأولوية ---------------- */
  function pickNextFeed() {
    let best = 0;
    for (let i = 1; i < feedQueue.length; i++) {
      const a = feedQueue[i], b = feedQueue[best];
      if (a.pri < b.pri || (a.pri === b.pri && a.seq < b.seq)) best = i;
    }
    return feedQueue.splice(best, 1)[0];
  }

  function drainFeed() {
    feedTimer = null;
    const job = pickNextFeed();
    if (!job) return;
    try { job.run(); } catch (e) { /* لا نوقف السجل بسبب حدث تالف */ }
    if (feedQueue.length) feedTimer = setTimeout(drainFeed, FEED_TICK_MS);
  }

  function enqueueFeed(kind, run) {
    const pri = FEED_PRIORITY[kind] !== undefined ? FEED_PRIORITY[kind] : 9;
    feedQueue.push({ pri, seq: feedSeq++, run });
    /* عند الامتلاء: أسقِط أقدم حدث من أقل أولوية (الانضمامات أولاً) */
    while (feedQueue.length > FEED_MAX_PENDING) {
      let drop = 0;
      for (let i = 1; i < feedQueue.length; i++) {
        if (feedQueue[i].pri > feedQueue[drop].pri) drop = i;
      }
      feedQueue.splice(drop, 1);
    }
    if (!feedTimer) feedTimer = setTimeout(drainFeed, 0);
  }

  /* جدولة الأحداث حسب النوع (تُنفَّذ عند دورها حسب الأولوية) */
  function queueOne(kind, icon, user, verb, amount, avatar, opts) {
    enqueueFeed(kind, () => addOne(kind, icon, user, verb, amount, avatar, opts));
  }
  function queueComment(user, text, avatar, opts) {
    enqueueFeed('comment', () => addComment(user, text, avatar, opts));
  }
  function queueGiftReceipt(g) {
    enqueueFeed('gift', () => addGiftReceipt(g));
  }

  /* ---- الإعجابات: أول لايك يُطبع فوراً، ثم كل 50 لايك تراكمي يُطبع سطر إنجاز ---- */
  let likeTotal = 0;
  let likeSynced = false;
  let likeFirstPrinted = false;

  function addLikeLine(user, avatar, verb, amountText) {
    const name = cleanName(user);
    addLine('like', avatar, name, (el, body) => {
      const one = div('rc-one');
      one.append(span('rc-name', name), span('rc-verb', verb), span('rc-amt', amountText), lvlChip(1));
      body.appendChild(one);
      el.appendChild(span('rc-ico', '❤️'));
    }, 1);
  }

  function onLike(user, count, avatar) {
    const c = Math.max(1, Number(count) || 1);
    const before = likeTotal;
    likeTotal += c;
    const u = cleanName(user);
    const av = avatar || '';

    /* أول لايك في الجلسة: سطر فوري + بطاقة مطبوعة */
    if (!likeFirstPrinted) {
      likeFirstPrinted = true;
      enqueueFeed('like', () => addLikeLine(u, av, 'أهلاً بك', '+' + fmt(c)));
      enqueuePrint('like', { user: u, avatar: av, verb: 'أهلاً بك', amountText: '+' + fmt(c) });
    }

    /* كل 50 لايك تراكمي: سطر إنجاز + بطاقة مطبوعة (قد يعبر أكثر من عتبة إذا وصلت دفعة كبيرة) */
    let next = (Math.floor(before / LIKE_STEP) + 1) * LIKE_STEP;
    while (likeTotal >= next) {
      const target = next;
      enqueueFeed('like', () => addLikeLine(u, av, 'بلغنا', fmt(target) + ' ❤️'));
      enqueuePrint('like', { user: u, avatar: av, verb: 'بلغنا', amountText: fmt(target) + ' ❤️' });
      next += LIKE_STEP;
    }
  }

  /* =========================================================
     بطاقات الطابعة — كل حدث يخرج كبطاقة ورقية:
     هدية (والكبيرة أولاً) ← متابعة ← مشاركة ← تفاعل ← تعليق ← انضمام
     ========================================================= */
  const MAX_CARDS = 5;
  const EVENT_SHOW_MS = 3700;    // وقت ظهور الصورة المطبوعة: ٣.٧ ثانية لكل حدث من بدء الطباعة حتى الحدث التالي
  const CARD_PRIORITY = { gift: 0, follow: 1, share: 2, like: 3, comment: 4, join: 5 };
  const CARD_KIND_CAP = { gift: Infinity, follow: 6, share: 5, like: 5, comment: 6, join: 5, dhikr: 6 }; // سقف انتظار لكل نوع
  const CARD_AGING_MS = 3000;  // كل 3 ثوانٍ انتظار ترفع أولوية البطاقة درجة (حتى لا تُجوَّع الأقل أولوية)
  const queue = [];            // بطاقات تنتظر الطباعة (أولوية + ترتيب وصول + وقت الوصول)
  let queueSeq = 0;
  let queueReplaced = 0;       // كم بطاقة قديمة استُبدلت بحدث أحدث لصاحبها
  let pileBursts = 0;          // كم بطاقة مطبوعة قديمة انفجرت وحلّت الجديدة محلها
  const cards = [];            // الأقدم أولاً، الأحدث آخراً
  let printing = false;
  let printStartedAt = 0;        // وقت بدء طباعة الحدث الحالي (لحساب زمن الإظهار الكامل)
  let topCard = null;          // آخر بطاقة (لدمج الهدايا المتكررة)
  let liveSlot = null;         // خانة البطاقة الأمامية في وضع المباشر (تُستبدل بلا تراكم)

  /* مواضع رزمة البطاقات: الأحدث في المقدمة، والأقدم ينزل للأسفل ويصغر ويشفّ */
  const SPOTS = [
    { x: 0, y: 36, r: -1.2, s: 1.00, o: 1.00 },
    { x: -16, y: 138, r: 2.2, s: 0.95, o: 0.88 },
    { x: 14, y: 238, r: -2.6, s: 0.89, o: 0.72 },
    { x: -10, y: 334, r: 1.6, s: 0.83, o: 0.56 },
    { x: 16, y: 424, r: 3.0, s: 0.77, o: 0.40 },
  ];

  /* مفتاح المشاهد لمقارنة الأسماء (بدون حساسية لحالة الأحرف أو المسافات) */
  function userKey(u) {
    return String(u === undefined || u === null ? '' : u).replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function sameUser(a, b) {
    return userKey(a) === userKey(b);
  }

  function tierOf(diamonds) {
    if (diamonds >= 500) return 'royal';
    if (diamonds >= 150) return 'gold';
    return '';
  }

  function nameSize(name) {
    const len = Array.from(name).length;
    if (len <= 13) return 56;
    if (len <= 19) return 50;
    if (len <= 27) return 43;
    if (len <= 36) return 37;
    return 32;
  }

  function giftNameSize(name) {
    const len = Array.from(name).length;
    if (len <= 9) return 40;
    if (len <= 15) return 35;
    if (len <= 22) return 30;
    return 26;
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function commentSize(text) {
    const len = Array.from(text).length;
    if (len <= 28) return 39;
    if (len <= 60) return 34;
    if (len <= 110) return 29;
    return 25;
  }

  const CARD_HEAD = {
    gift: 'شكراً لدعمك',
    share: 'شكراً لك',
    follow: 'مرحباً بك بيننا',
    like: 'شكراً لك',
    comment: 'من المشاهدين',
    join: 'أهلاً وسهلاً بك',
  };

  /* الدعاء أسفل البطاقة يتبدّل بالتناوب: دعاء بسيط لصاحب الحدث ثم صلاة على النبي ﷺ */
  const DUA_LINES = [
    'جزاك الله خيراً',
    'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ ﷺ',
    'بارك الله فيك',
    'صَلَّى اللهُ عَلَيْهِ وَسَلَّمَ',
  ];
  let duaLineIdx = -1;
  function nextDuaLine(royal) {
    duaLineIdx = (duaLineIdx + 1) % DUA_LINES.length;
    const t = DUA_LINES[duaLineIdx];
    return royal && duaLineIdx % 2 === 0 ? t + ' 🌙' : t;
  }

  /* بطاقة الذكر: نص الذكر بخط أميري + فضله/عدده + اسم صاحب الطلب */
  function buildDhikrCard(data) {
    const card = div('gift-card kind-dhikr');
    card.appendChild(div('gc-frame'));
    for (let i = 1; i <= 4; i++) card.appendChild(div('gc-c c' + i));
    card.appendChild(div('dz-pattern'));
    card.appendChild(div('gc-shine'));

    const inner = div('gc-inner dz-inner');
    inner.appendChild(div('dz-orn', '✦ ❖ ✦'));
    inner.appendChild(div('dz-kicker', data.origin === 'custom' ? 'ذِكْرٌ مِنَ الْمُشَاهِدِينَ' : 'ذِكْرٌ مِنْ أَذْكَارِنَا'));

    const text = String(data.dhikrText || '').replace(/\s+/g, ' ').trim();
    const tEl = div('dz-text');
    tEl.textContent = text;
    tEl.style.fontSize = dhikrSize(text) + 'px';
    inner.appendChild(tEl);

    if (data.dhikrNote) inner.appendChild(div('dz-note', data.dhikrNote));
    inner.appendChild(div('dz-rule', '✦'));

    const src = data.source || 'comment';
    const displayName = cleanName(data.user).replace(/^@+/, '');
    let reason = '';
    if (src === 'share') reason = 'بارك الله فيه';
    else if (src === 'comment') reason = 'ذكرٌ مبارك';
    else if (src === 'number') reason = 'ذكرٌ مبارك';

    const from = div('dz-from');
    const av = div('dz-av');
    const avIn = div('dz-av-in');
    fillAvatar(avIn, data.avatar, displayName);
    av.appendChild(avIn);
    from.appendChild(av);
    const who = div('dz-who');
    who.append(div('dz-name', displayName));
    if (Number(data.fanLevel) > 0) who.append(div('dz-sup', '⭐ نادي ' + Number(data.fanLevel)));
    if (reason) who.append(div('dz-reason', reason));
    from.appendChild(who);
    inner.appendChild(from);

    const dua = div('gc-dua dz-dua', nextDuaLine(false));
    inner.appendChild(dua);

    card.appendChild(inner);
    return { card, countEl: null, diaEl: null, nameEl: null, giftRow: null, gIcon: null, gName: null };
  }

  function buildCard(data) {
    const kind = data.kind || 'gift';
    if (kind === 'dhikr') return buildDhikrCard(data);
    const isGift = kind === 'gift';
    const tier = isGift ? tierOf(data.diamonds) : '';
    const name = cleanName(data.user);
    const giftName = cleanName(data.giftName || '✦');

    let cls = 'gift-card kind-' + kind;
    if (tier) cls += ' tier-' + tier;
    const card = div(cls);

    /* الإطار والزوايا */
    card.appendChild(div('gc-frame'));
    for (let i = 1; i <= 4; i++) card.appendChild(div('gc-c c' + i));

    /* لمعة تمرّ عند الهبوط */
    const shine = div('gc-shine');
    card.appendChild(shine);

    const inner = div('gc-inner');

    if (tier) {
      const badge = div('gc-badge');
      badge.textContent = tier === 'royal' ? '👑 جزاك الله خيرًا 👑' : '✦ أحسن الله إليك ✦';
      inner.appendChild(badge);
    }

    /* العنوان العلوي حسب نوع الحدث */
    inner.appendChild(div('gc-thanks', CARD_HEAD[kind] || 'شكراً لك'));

    /* الصورة الرمزية: صورة حقيقية (وكيل الجسر ← الرابط المباشر ← الحرف الأول) */
    const av = div('gc-avatar');
    const avIn = div('gc-av-in');
    const displayName = name.replace(/^@+/, '');
    fillAvatar(avIn, data.avatar, displayName);
    av.appendChild(avIn);
    inner.appendChild(av);

    /* الاسم */
    const nameEl = div('gc-name');
    nameEl.style.fontSize = nameSize(displayName) + 'px';
    nameEl.textContent = displayName;
    inner.appendChild(nameEl);
    if (Number(data.fanLevel) > 0) inner.appendChild(div('gc-supbadge', '⭐ داعم — نادي مستوى ' + Number(data.fanLevel)));

    let countEl = null, diaEl = null, giftRow = null, gIcon = null, gName = null;

    if (isGift) {
      /* الهدية */
      giftRow = div('gc-gift');
      gIcon = span('gc-gicon', data.icon || '🎁');
      gName = span('gc-gname', giftName);
      gName.style.fontSize = giftNameSize(giftName) + 'px';
      countEl = span('gc-gcount', '×' + fmt(data.count));
      giftRow.append(gIcon, gName, countEl);
      inner.appendChild(giftRow);

      /* الماسات */
      diaEl = div('gc-dia');
      diaEl.textContent = '💎 ' + fmt(data.diamonds);
      if (!(data.diamonds > 0)) diaEl.style.display = 'none';
      inner.appendChild(diaEl);
    } else if (kind === 'comment') {
      /* نص التعليق داخل فقاعة ورقية */
      const bubble = div('gc-comment');
      const text = maskSensitive(String(data.text || '').replace(/\s+/g, ' ').trim()) || '…';
      bubble.textContent = text;
      bubble.style.fontSize = commentSize(text) + 'px';
      inner.appendChild(bubble);
    } else {
      /* سطر الحدث: أيقونة + وصف (+ شارة مقدار للتفعيل) */
      const row = div('gc-gift gc-event');
      const icon = span('gc-gicon', data.icon || '✨');
      const label = span('gc-gname', data.label || '');
      label.style.fontSize = giftNameSize(data.label || '') + 'px';
      row.append(icon, label);
      if (data.amountText) row.appendChild(span('gc-eamt', data.amountText));
      inner.appendChild(row);
    }

    /* فاصل وزخرفة */
    const rule = div('gc-rule');
    rule.textContent = '✦';
    inner.appendChild(rule);

    /* الدعاء */
    const dua = div('gc-dua', nextDuaLine(tier === 'royal'));
    inner.appendChild(dua);

    card.appendChild(inner);

    return { card, countEl, diaEl, nameEl, giftRow, gIcon, gName };
  }

  function updateCardNumbers(card) {
    const g = card.data;
    card.ui.countEl.textContent = '×' + fmt(g.count);
    card.ui.diaEl.textContent = '💎 ' + fmt(g.diamonds);
    card.ui.diaEl.style.display = g.diamonds > 0 ? '' : 'none';
  }

  function popCounter(card) {
    const c = card.ui.countEl;
    c.classList.remove('pop');
    void c.offsetWidth;
    c.classList.add('pop');
  }

  function enqueuePrint(kind, data) {
    const base = CARD_PRIORITY[kind] !== undefined ? CARD_PRIORITY[kind] : 9;
    /* الهدايا الكبيرة (≥150💎) تتقدّم حتى على بقية الهدايا */
    let pri = (kind === 'gift' && Number(data.diamonds) >= 150) ? -1 : base;
    /* بطاقات الذكر: ذكر المشاركة بأولوية المشاركة، وذكر التعليق/الرقم بأولوية التعليق */
    if (kind === 'dhikr') pri = data.source === 'share' ? 2 : 4;
    /* سقف لكل نوع: عند امتلاء نوعٍ يُتجاهل الوافد الجديد حتى لا تتكدّس بطاقاته وتُجوّع البقية،
       والهدايا لا تُسقَط ولا يُتجاهل منها شيء (الحدث القديم لنفس المشاهد سيُستبدل بالجديد فلا يُحسب ضده) */
    const uKey = userKey(data.user);
    const willReplace = (i) => uKey && queue[i].kind !== 'gift' && userKey(queue[i].data.user) === uKey;
    const cap = CARD_KIND_CAP[kind] !== undefined ? CARD_KIND_CAP[kind] : 6;
    if (Number.isFinite(cap)) {
      let count = 0;
      for (let i = 0; i < queue.length; i++) if (queue[i].kind === kind && !willReplace(i)) count++;
      if (count >= cap) return;
    }

    /* ذكر الجديد يحلّ محل قديم صاحبه في قائمة الانتظار:
       إذا كان للمشاهد حدث سابق (غير هدية) ينتظر، يُستبعد ويبقى الأحدث فقط.
       بطاقات الهدايا لا تُستبعد (حقّ المشاهد المدفوع) وتُدمج هداياه المتكررة كما هو. */
    if (uKey) {
      for (let i = queue.length - 1; i >= 0; i--) {
        if (!willReplace(i)) continue;
        queue.splice(i, 1);
        queueReplaced++;
      }
    }
    queue.push({ kind, pri, seq: queueSeq++, at: Date.now(), data: Object.assign({}, data, { kind }) });
    if (liveMode && enqueueLive(kind, data)) return;
    pump();
  }

  function enqueueGift(raw) {
    const data = {
      kind: 'gift',
      user: cleanName(raw.user),
      avatar: raw.avatar || '',
      giftName: cleanName(raw.giftName || raw.text || '✦'),
      icon: raw.icon || '🎁',
      count: Math.max(1, Number(raw.count) || 1),
      diamonds: Math.max(0, Number(raw.diamonds) || 0),
      level: Number(raw.level) || 0,
      fanLevel: Number(raw.fanLevel) || 0,
    };

    if (liveMode && enqueueLive('gift', data)) return;

    /* دمج نفس الهدية لنفس المشاهد خلال 8 ثوانٍ على بطاقة الهدية نفسها */
    if (topCard && topCard.data.kind === 'gift' && topCard.data.user === data.user &&
        topCard.data.giftName === data.giftName && Date.now() - topCard.touchedAt < 8000) {
      topCard.data.count += data.count;
      topCard.data.diamonds += data.diamonds;
      topCard.touchedAt = Date.now();
      updateCardNumbers(topCard);
      popCounter(topCard);
      return;
    }

    enqueuePrint('gift', data);
  }

  /* الأولوية الفعلية = الأولوية الأساسية − مكافأة انتظار (كل 6 ثوانٍ درجة) */
  function effPri(item, now) {
    return item.pri - (now - item.at) / CARD_AGING_MS;
  }

  function pickNextCard() {
    if (!queue.length) return null;
    const now = Date.now();
    let best = 0;
    let bestScore = effPri(queue[0], now);
    for (let i = 1; i < queue.length; i++) {
      const s = effPri(queue[i], now);
      if (s < bestScore - 1e-9 || (Math.abs(s - bestScore) <= 1e-9 && queue[i].seq < queue[best].seq)) {
        best = i;
        bestScore = s;
      }
    }
    return queue.splice(best, 1)[0];
  }

  /* وضع المباشر: بطاقة الحدث الجديد تظهر فور وصولها (تتجاوز طابور الانتظار) دون كسر دورة العرض ٣.٧ ثانية */
  let liveMode = false;
  function pump() {
    if (printing) return;
    const job = pickNextCard();
    if (!job) {
      setLed('جاهزة');
      return;
    }
    printing = true;
    startPrint(job.data);
  }

  function enqueueLive(kind, data) {
    const slot = liveSlot;
    if (!liveMode || !slot || !slot.card || !slot.card.el || !slot.card.el.isConnected) return false;
    const built = buildCard(Object.assign({}, data, { kind: kind }));
    const oldEl = slot.card.el;
    const parent = oldEl.parentNode;
    if (!parent) return false;
    const newCard = {
      el: built.card,
      ui: built,
      data: Object.assign({}, data, { kind: kind }),
      touchedAt: Date.now(),
      startedAt: Date.now(),
      landedAt: 0,
      jx: slot.card.jx,
      jy: slot.card.jy,
      jr: slot.card.jr,
    };
    parent.replaceChild(newCard.el, oldEl);
    fitCardText(newCard.el);
    newCard.el.style.zIndex = oldEl.style.zIndex || '40';
    newCard.el.classList.add('landing');
    newCard.el.style.transform = 'translate3d(' + newCard.jx + 'px,' + (36 + newCard.jy) + 'px,0) rotate(' + newCard.jr + 'deg) scale(1)';
    newCard.el.style.opacity = '1';
    slot.card = newCard;
    const ci = cards.indexOf(oldEl ? slot.card : null);
    const oi = cards.findIndex((c) => c.el === oldEl);
    if (oi >= 0) cards[oi] = newCard;
    topCard = newCard;
    try {
      const a = newCard.el.animate([
        { transform: 'scale(.97)', opacity: 0, filter: 'blur(5px) brightness(1.2)' },
        { transform: 'scale(1.015)', opacity: 1, filter: 'blur(0) brightness(1.08)', offset: .6 },
        { transform: 'scale(1)', opacity: 1, filter: 'blur(0) brightness(1)' },
      ], { duration: 380, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both', composite: 'add' });
      if (a && a.finished) a.finished.catch(() => {});
    } catch (e) { /* البوب لمسة جمالية — لا تعطل التبديل أبدًا */ }
    return true;
  }

  function startPrint(g) {
    const built = buildCard(g);
    const card = {
      el: built.card,
      ui: built,
      data: g,
      touchedAt: Date.now(),
      startedAt: Date.now(),
      landedAt: 0,
      jx: rand(-5, 5),
      jy: rand(-4, 4),
      jr: rand(-1.1, 1.1),
    };

    const kind = g.kind || 'gift';
    const isGift = kind === 'gift';
    const tier = isGift ? tierOf(g.diamonds) : '';
    const big = !!tier;
    const fast = !isGift;                 // بطاقات الأحداث الأخرى أسرع من بطاقات الهدايا
    const feedMs = big ? 2700 : fast ? 1600 : 2200;

    /* اللوحة المعدنية تصل تحت رأس الليزر ثم تُنقش حيّاً (كشف من اليمين لليسار) */
    card.el.style.transform = 'translate3d(0,0,0)';
    card.el.style.zIndex = '1';
    pile.appendChild(card.el);
    fitCardText(card.el);
    printStartedAt = card.startedAt;

    if (printer) printer.classList.add('working');
    if (printer) printer.classList.toggle('big', big);
    setLed(kind === 'dhikr' ? 'تطبع ذكراً…' : 'تطبع…');

    void card.el.offsetWidth;
    card.el.classList.add('laser-in');
    const ulv = Number(g.level) || 0;
    if (ulv >= 6 && ulv <= 15) card.el.classList.add('entry-mid');
    else if (ulv >= 1 && ulv < 6) card.el.classList.add('entry-low');
    if (big) card.el.classList.add('big');
    if (fast) card.el.classList.add('fast');
    /* بلا ليزر: البطاقة تصل بسلاسة ثم تستقر (لا شنق ولا دخان ولا شعاع) */

    let finished = false;
    const finishFeed = () => {
      if (finished) return;
      finished = true;
      landCard(card, tier);
    };
    card.el.addEventListener('animationend', (e) => {
      if (e.animationName === 'laserIn' || e.animationName === 'midIn' || e.animationName === 'lowIn') finishFeed();
    });
    /* شبكة أمان إن لم يُطلق حدث animationend */
    setTimeout(finishFeed, feedMs + 180);
  }

  function cardTransform(sp, card, dy, sMul) {
    const x = sp.x + card.jx;
    const y = sp.y + card.jy + (dy || 0);
    const rot = sp.r + card.jr;
    const sc = (sp.s === undefined ? 1 : sp.s) * (sMul || 1);
    return 'translate3d(' + x + 'px,' + y + 'px,0) rotate(' + rot + 'deg) scale(' + sc + ')';
  }

  function cardPoint(card) {
    const el = card.el;
    const pr = pile.getBoundingClientRect();
    const er = el.getBoundingClientRect();
    const k = pile.offsetWidth ? pr.width / pile.offsetWidth : 1;
    return {
      x: ((er.left + er.width / 2) - pr.left) / (k || 1),
      y: ((er.top + er.height / 2) - pr.top) / (k || 1),
    };
  }

  /* بطاقة قديمة لصاحب الحدث نفسه «تنفجر» بومضة وشرارات ثم تختفي */
  function burstCard(card) {
    if (!card.el || !card.el.isConnected) return;
    const p = cardPoint(card);
    pileBursts++;
    const ring = document.createElement('span');
    ring.className = 'burst-ring';
    ring.style.left = p.x + 'px';
    ring.style.top = p.y + 'px';
    pile.appendChild(ring);
    setTimeout(() => ring.remove(), 680);
    spawnSparks(10, p.x, p.y, 1.35);
    card.el.classList.add('bursting');
    setTimeout(() => card.el.remove(), 620);
  }

  /* بطاقة تجاوزت سعة الرزمة: تنزل وتتلاشى بهدوء */
  function dismissCard(old) {
    old.el.classList.add('leaving');
    old.el.style.transform = cardTransform(SPOTS[SPOTS.length - 1], old, 62, 0.9);
    old.el.style.opacity = '0';
    setTimeout(() => old.el.remove(), 850);
  }

  function landCard(card, tier) {
    if (printer) printer.classList.remove('working', 'big');

    const c = card.el;
    c.style.transform = 'translate3d(0,0,0)';
    c.classList.remove('laser-in', 'big', 'fast', 'entry-mid', 'entry-low');
    void c.offsetWidth;
    c.classList.add('landing');

    /* الجديد يحلّ محل قديم صاحبه: بطاقات غير الهدايا القديمة لنفس المشاهد تنفجر وتفسح المكان */
    for (let i = cards.length - 1; i >= 0; i--) {
      const old = cards[i];
      if (old.data.kind === 'gift') continue;
      if (!sameUser(old.data.user, card.data.user)) continue;
      cards.splice(i, 1);
      burstCard(old);
    }

    /* تبديل ورقة بورقة: البطاقة العليا القديمة تنقلب للأسفل لحظة استقرار الجديدة مكانها */
    const prevTop = cards[cards.length - 1];
    if (prevTop && prevTop !== card && prevTop.el && prevTop.el.animate) {
      try {
        prevTop.el.animate([
          { transform: 'rotateX(0deg)' },
          { transform: 'rotateX(16deg) translateY(12px)', offset: .45 },
          { transform: 'rotateX(0deg)' },
        ], { duration: 480, easing: 'cubic-bezier(.3,1.2,.4,1)', composite: 'add' });
      } catch (e) { /* الرفرفة لمسة جمالية — لا تُعطّل الاستقرار أبدًا */ }
    }

    /* رتّب الرزمة: الأحدث في الأعلى (مكان البطاقة الأولى) والأقدم ينزل ويصغر ويشفّ */
    cards.push(card);
    if (topCard !== card) topCard = card;
    topCard.landedAt = Date.now();
    liveSlot = { card: card };

    while (cards.length > MAX_CARDS) dismissCard(cards.shift());

    layoutPile();
    /* اللمعة حدثت أثناء الهبوط الحالم — عند الاستقرار شرارات احتفالية خفيفة لكل الأنواع */
    const landedKind = card.data.kind || 'gift';
    if (landedKind === 'dhikr') spawnSparks(5);
    else if (tier) spawnSparks(tier === 'royal' ? 11 : 7);
    else spawnSparks(3);

    /* إظهار الحدث ٤ ثوانٍ كاملة: من بدء الطباعة حتى انطلاق الحدث التالي */
    const elapsed = Date.now() - (card.startedAt || Date.now());
    const hold = Math.max(500, EVENT_SHOW_MS - elapsed);
    setTimeout(() => {
      printing = false;
      pump();
    }, hold);
  }

  function layoutPile() {
    const n = cards.length;
    for (let i = 0; i < n; i++) {
      const c = cards[i];
      const idx = Math.min(n - 1 - i, SPOTS.length - 1);
      const sp = SPOTS[idx];
      c.el.style.zIndex = String(10 + i * 2);
      c.el.style.transform = cardTransform(sp, c);
      c.el.style.opacity = String(sp.o);
    }
  }

  function spawnSparks(n, ox, oy, spread) {
    const glyphs = ['✦', '✧', '✶', '⋆'];
    const cx = ox === undefined ? 350 : ox;
    const cy = oy === undefined ? 330 : oy;
    const sp = spread || 1;
    for (let i = 0; i < n; i++) {
      const s = document.createElement('span');
      s.className = 'spark';
      s.textContent = glyphs[i % glyphs.length];
      s.style.left = (cx + rand(-150, 150) * (0.6 + 0.4 * sp)) + 'px';
      s.style.top = (cy + rand(-100, 100) * (0.6 + 0.4 * sp)) + 'px';
      s.style.fontSize = rand(18, 34) + 'px';
      const ang = (Math.PI * 2 * i) / n + rand(-0.3, 0.3);
      const dist = rand(100, 210) * (0.75 + 0.25 * sp);
      s.style.setProperty('--sx', Math.cos(ang) * dist + 'px');
      s.style.setProperty('--sy', Math.sin(ang) * dist + 'px');
      s.style.setProperty('--sr', rand(-160, 160) + 'deg');
      s.style.animationDelay = (i * 22) + 'ms';
      pile.appendChild(s);
      setTimeout(() => s.remove(), 1150 + i * 22);
    }
  }


  function spawnSmoke(ox, oy) {
    const sm = document.createElement('span');
    sm.className = 'smoke';
    sm.style.left = (ox + rand(-16, 16)) + 'px';
    sm.style.top = (oy + rand(-8, 8)) + 'px';
    const sz = rand(18, 38);
    sm.style.width = sz + 'px';
    sm.style.height = sz + 'px';
    sm.style.setProperty('--mx', rand(-46, 46) + 'px');
    pile.appendChild(sm);
    setTimeout(() => sm.remove(), 1550);
  }

  /* =========================================================
     الجسر (SSE)
     ========================================================= */
  let bridgeOpen = false;
  let ttConnected = false;
  let localGifts = 0;
  let localDiamonds = 0;

  function refreshStatus() {
    if (DEMO && !bridgeOpen) {
      setLcdStatus('live', 'وضع العرض');
      return;
    }
    if (!bridgeOpen) { setLcdStatus('idle', 'غير متصل'); return; }
    if (ttConnected) { setLcdStatus('live', 'مباشر الآن'); return; }
    setLcdStatus('idle', 'بانتظار البث');
  }

  function onStats(s) {
    if (!s) return;
    localGifts = Number(s.gifts) || 0;
    localDiamonds = Number(s.diamonds) || 0;
    setScreen(localGifts, localDiamonds);
    /* مزامنة عدّاد التفاعل مع إجمالي الجلسة في الجسر (لتبقى عتبات الـ50 منتظمة) */
    if (!likeSynced && s.likes !== undefined) {
      likeSynced = true;
      likeTotal = Math.max(likeTotal, Number(s.likes) || 0);
    }
  }

  function handleGift(msg) {
    const g = {
      user: cleanName(msg.user),
      avatar: msg.avatar || '',
      giftName: cleanName(msg.giftName || msg.text || '✦'),
      icon: msg.icon || '🎁',
      count: Math.max(1, Number(msg.count) || 1),
      diamonds: Math.max(0, Number(msg.diamonds) || 0),
      level: Number(msg.level) || 0,
      fanLevel: Number(msg.fanLevel) || 0,
    };
    localGifts += 1;
    localDiamonds += g.diamonds;
    setScreen(localGifts, localDiamonds);
    const shownEntry = maybeVipAurora(g.user, noteUserLevel(g.user, g.level), g.avatar);
    if (!shownEntry && (g.diamonds || 0) >= 1) showAurora(g.user, g.avatar, 'special');
    queueGiftReceipt(g);
    enqueueGift(g);
  }

  /* =========================================================
     المسابقة الدينية: 10 أشخاص يكتبون «مسابقة» فتتلاشى المجرة،
     والمشرف يبدأ/يوقف/ينهي، والسؤال بـ3 إجابات مرقمة، وأول صحيحة تفوز
     ========================================================= */
  const CONTEST_QUESTIONS = [
    { q: 'كم عدد أركان الإسلام؟', opts: ['أربعة', 'خمسة', 'ستة'], correct: 1 },
    { q: 'من هو أول الأنبياء عليهم السلام؟', opts: ['نوح عليه السلام', 'آدم عليه السلام', 'إبراهيم عليه السلام'], correct: 1 },
    { q: 'كم عدد سور القرآن الكريم؟', opts: ['110 سور', '114 سورة', '120 سورة'], correct: 1 },
    { q: 'في أي شهر نزل القرآن الكريم؟', opts: ['شعبان', 'رمضان', 'ذو الحجة'], correct: 1 },
    { q: 'من هو أول الخلفاء الراشدين؟', opts: ['عمر بن الخطاب', 'عثمان بن عفان', 'أبو بكر الصديق'], correct: 2 },
    { q: 'كم عدد أشهر السنة الهجرية؟', opts: ['10 أشهر', '11 شهرًا', '12 شهرًا'], correct: 2 },
    { q: 'من هو النبي الذي ابتلعه الحوت؟', opts: ['موسى عليه السلام', 'يونس عليه السلام', 'أيوب عليه السلام'], correct: 1 },
    { q: 'ما أطول سورة في القرآن الكريم؟', opts: ['سورة آل عمران', 'سورة النساء', 'سورة البقرة'], correct: 2 },
    { q: 'في أي مدينة وُلد النبي محمد ﷺ؟', opts: ['المدينة المنورة', 'مكة المكرمة', 'الطائف'], correct: 1 },
    { q: 'كم كان عمر النبي ﷺ عندما نزل عليه الوحي؟', opts: ['33 سنة', '40 سنة', '45 سنة'], correct: 1 },
    { q: 'من هي أول امرأة أسلمت؟', opts: ['خديجة بنت خويلد', 'عائشة بنت أبي بكر', 'فاطمة بنت محمد'], correct: 0 },
    { q: 'ما هي القبلة الأولى للمسلمين؟', opts: ['الكعبة', 'المسجد الأقصى', 'المسجد النبوي'], correct: 1 },
  ];
  let contestState = 'idle'; /* idle | waiting | running | paused | done */
  const contestVoters = new Set();
  let contestQ = null, contestLastQ = -1, contestCounts = [0, 0, 0], contestWinnerUser = null;
  const contestAnswered = new Set();
  const contestEls = { box: $('contestBox'), wait: $('contestWait'), main: $('contestMain'), q: $('contestQ'), winner: $('contestWinner'), winnerAv: $('contestWinnerAv'), winnerName: $('contestWinnerName'), controls: $('contestControls'), btnStart: $('contestBtnStart'), btnPause: $('contestBtnPause'), btnNext: $('contestBtnNext'), btnEnd: $('contestBtnEnd') };
  const contestOptEls = Array.from(document.querySelectorAll('.contest-opt'));
  const contestControlsHidden = (params.has('obs') || params.has('clean') || params.has('app')) && !params.has('presenter') && !params.has('preview');
  function contestUpdateControls() {
    if (!contestEls.controls) return;
    contestEls.controls.style.display = (contestState === 'idle' || contestControlsHidden) ? 'none' : 'flex';
    if (contestEls.btnStart) { contestEls.btnStart.hidden = !(contestState === 'waiting' || contestState === 'paused'); contestEls.btnStart.textContent = contestState === 'paused' ? '▶ استئناف' : '▶ بدء المسابقة'; }
    if (contestEls.btnPause) contestEls.btnPause.hidden = contestState !== 'running';
    if (contestEls.btnNext) contestEls.btnNext.hidden = contestState !== 'done';
    if (contestEls.btnEnd) contestEls.btnEnd.hidden = contestState === 'idle';
  }
  function contestActivate() {
    contestState = 'waiting';
    if (scene) scene.classList.add('contest-on');
    if (contestEls.box) contestEls.box.hidden = false;
    if (contestEls.wait) { contestEls.wait.hidden = false; contestEls.wait.textContent = 'وصلنا ' + contestVoters.size + ' مشاركًا طلبوا المسابقة! بانتظار بدء المشرف...'; }
    if (contestEls.main) contestEls.main.hidden = true;
    if (contestEls.winner) contestEls.winner.hidden = true;
    contestUpdateControls();
  }
  function contestPickQuestion() {
    let ni = contestLastQ;
    while (ni === contestLastQ) ni = Math.floor(Math.random() * CONTEST_QUESTIONS.length);
    contestLastQ = ni;
    contestQ = CONTEST_QUESTIONS[ni];
    contestCounts = [0, 0, 0];
    contestAnswered.clear();
    contestWinnerUser = null;
    if (contestEls.winner) contestEls.winner.hidden = true;
    if (contestEls.q) contestEls.q.textContent = contestQ.q;
    contestOptEls.forEach((el, i) => {
      el.classList.remove('is-correct', 'is-dim');
      const t = el.querySelector('.contest-opt-t'); if (t) t.textContent = contestQ.opts[i];
      const c = el.querySelector('.contest-opt-c'); if (c) c.textContent = '0';
    });
  }
  function contestStart() {
    if (contestState === 'idle') return;
    if (contestState === 'paused') { contestState = 'running'; if (contestEls.wait) contestEls.wait.hidden = true; contestUpdateControls(); return; }
    if (contestState !== 'waiting') return;
    contestPickQuestion();
    contestState = 'running';
    if (contestEls.wait) contestEls.wait.hidden = true;
    if (contestEls.main) contestEls.main.hidden = false;
    contestUpdateControls();
  }
  function contestPause() {
    if (contestState !== 'running') return;
    contestState = 'paused';
    if (contestEls.wait) { contestEls.wait.hidden = false; contestEls.wait.textContent = '⏸ متوقف مؤقتًا — بانتظار المشرف'; }
    contestUpdateControls();
  }
  function contestNext() {
    if (contestState !== 'done' && contestState !== 'running' && contestState !== 'paused') return;
    contestPickQuestion();
    contestState = 'running';
    if (contestEls.wait) contestEls.wait.hidden = true;
    if (contestEls.main) contestEls.main.hidden = false;
    contestUpdateControls();
  }
  function contestEnd() {
    contestState = 'idle';
    contestVoters.clear();
    contestAnswered.clear();
    contestWinnerUser = null;
    contestQ = null;
    if (scene) scene.classList.remove('contest-on');
    if (contestEls.box) contestEls.box.hidden = true;
    if (contestEls.winner) contestEls.winner.hidden = true;
    contestUpdateControls();
  }
  function contestCommand(cmd) {
    if (cmd === 'start') contestStart();
    else if (cmd === 'pause') contestPause();
    else if (cmd === 'resume') contestStart();
    else if (cmd === 'next') contestNext();
    else if (cmd === 'end') contestEnd();
    return contestState;
  }
  function contestVoteCheck(rawText, user) {
    return; /* المسابقة ملغاة نهائيًا — لا إطلاق ولا صندوق */
    if (contestState !== 'idle') return;
    const norm = normalizeAr(rawText);
    if (norm.indexOf('مسابقه') < 0 && norm.indexOf('مسابقة') < 0) return;
    contestVoters.add(boardKeyOf(user));
    if (contestVoters.size >= 10) contestActivate();
  }
  function contestAnswerOf(rawText) {
    const txt = normalizeAr(rawText).trim();
    const m = txt.match(/(^|\s)([123])(\s|$)/);
    return m ? parseInt(m[2], 10) : 0;
  }
  function contestSubmitAnswer(user, avatar, ans) {
    if (contestState !== 'running' || !contestQ) return;
    const key = boardKeyOf(user);
    if (contestAnswered.has(key)) return;
    contestAnswered.add(key);
    contestCounts[ans - 1]++;
    const cEl = contestOptEls[ans - 1];
    if (cEl) { const c = cEl.querySelector('.contest-opt-c'); if (c) c.textContent = String(contestCounts[ans - 1]); }
    if (ans - 1 === contestQ.correct && !contestWinnerUser) {
      contestWinnerUser = cleanName(user);
      contestState = 'done';
      contestOptEls.forEach((el, i) => { el.classList.toggle('is-correct', i === contestQ.correct); el.classList.toggle('is-dim', i !== contestQ.correct); });
      if (contestEls.winnerName) contestEls.winnerName.textContent = contestWinnerUser;
      if (contestEls.winnerAv) { contestEls.winnerAv.innerHTML = ''; fillAvatar(contestEls.winnerAv, avatar || '', contestWinnerUser); }
      if (contestEls.winner) contestEls.winner.hidden = false;
      contestUpdateControls();
    }
  }
  if (contestEls.btnStart) contestEls.btnStart.addEventListener('click', () => contestStart());
  if (contestEls.btnPause) contestEls.btnPause.addEventListener('click', () => contestPause());
  if (contestEls.btnNext) contestEls.btnNext.addEventListener('click', () => contestNext());
  if (contestEls.btnEnd) contestEls.btnEnd.addEventListener('click', () => contestEnd());
  document.addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    const k = String(e.key || '').toLowerCase();
    if (k === 'c') { if (contestState === 'waiting' || contestState === 'paused') contestStart(); else if (contestState === 'running') contestPause(); }
    else if (k === 'n' && contestState === 'done') contestNext();
    else if (k === 'x' && contestState !== 'idle') contestEnd();
  });

  /* (بطاقة الدخول اليسرى تُقاد الآن من طابور أحداث الصورة العلوية) */

  if ((params.has('obs') || params.has('clean') || params.has('app')) && !params.has('presenter') && !params.has('preview')) {
    const bc = $('bgControls'); if (bc) bc.style.display = 'none';
  }
  /* وضع الأذكار العلوية: عام / صباح / مساء / تلقائي (محفوظ) — أعيد بعد حذف نظام الخلفية */
  const ADHKAR_MODE_KEY = 'galaxypro-adhkar-mode-v1';
  let adhkarMode = 'general';
  try { const am = localStorage.getItem(ADHKAR_MODE_KEY); if (['general', 'morning', 'evening', 'auto'].includes(am)) adhkarMode = am; } catch (e) {}
  function setAdhkarMode(m) {
    if (!['general', 'morning', 'evening', 'auto'].includes(m)) return adhkarMode;
    adhkarMode = m;
    try { localStorage.setItem(ADHKAR_MODE_KEY, m); } catch (e) {}
    const sel = $('adhkarModeSel'); if (sel) sel.value = m;
    if (!applyingRemoteGalaxy && typeof galaxyPush === 'function') galaxyPush({ adhkarMode: m });
    return adhkarMode;
  }
  const adhSel = $('adhkarModeSel');
  if (adhSel) { adhSel.value = adhkarMode; adhSel.addEventListener('change', () => setAdhkarMode(adhSel.value)); }

  /* ===== بلور الصور المخلة: اختيار من القائمة أو بالنقر على الصورة (معاينة فقط)، حفظ دائم واسترجاع فوري ===== */
  let blurSelectedKey = '';
  const blurSelEl = $('blurPersonSel'), blurBtnEl = $('blurToggleBtn'), blurRangeEl = $('blurLevel'), blurValEl = $('blurLevelVal'), blurChipsEl = $('blurChips');
  function blurApplyLevel() {
    if (scene) scene.style.setProperty('--blur-px', (blurLevel / 10).toFixed(1) + 'px');
    if (blurValEl) blurValEl.textContent = Math.round(blurLevel) + '%';
    if (blurRangeEl && document.activeElement !== blurRangeEl) blurRangeEl.value = String(Math.round(blurLevel));
  }
  function blurMarkSelected() {
    for (const o of galaxyByUser.values()) o.el.classList.toggle('orb-selected', o.userKey === blurSelectedKey);
    if (blurBtnEl) {
      const on = blurSelectedKey && blurredSet.has(blurSelectedKey);
      blurBtnEl.textContent = on ? '↩ إرجاع الصورة' : '🌫 بلور';
      blurBtnEl.classList.toggle('on', !!on);
      blurBtnEl.disabled = !blurSelectedKey;
    }
    if (blurSelEl && blurSelEl.value !== blurSelectedKey) blurSelEl.value = blurSelectedKey || '';
  }
  function blurRefreshUI() {
    if (blurSelEl && document.activeElement !== blurSelEl) {
      const shown = [...galaxyByUser.values()].sort((a, b) => ((persons[b.userKey] || {}).score || 0) - ((persons[a.userKey] || {}).score || 0));
      if (!shown.some((o) => o.userKey === blurSelectedKey)) blurSelectedKey = '';
      blurSelEl.innerHTML = '<option value="">اختر صورة…</option>' + shown.map((o) => '<option value="' + o.userKey + '">' + (blurredSet.has(o.userKey) ? '🌫 ' : '') + o.name + '</option>').join('');
      blurSelEl.value = blurSelectedKey || '';
    }
    if (blurChipsEl) {
      blurChipsEl.innerHTML = '';
      for (const k of blurredSet) {
        const chip = document.createElement('button');
        chip.type = 'button'; chip.className = 'blur-chip'; chip.dataset.unblur = k;
        chip.textContent = '🌫 ' + ((persons[k] || {}).name || k) + ' ✕';
        chip.title = 'إرجاع الصورة';
        blurChipsEl.appendChild(chip);
      }
    }
    blurMarkSelected();
  }
  function blurSelect(key) { blurSelectedKey = key || ''; blurMarkSelected(); }
  function blurSetPerson(key, on) {
    if (!key) return;
    if (on) blurredSet.add(key); else blurredSet.delete(key);
    saveBlurred();
    applyBlurredClass(galaxyByUser.get(key));
    blurRefreshUI();
    if (!applyingRemoteGalaxy && typeof galaxyPush === 'function') galaxyPush({ blurNames: [...blurredSet].map((k) => ((persons[k] || {}).name || k)) });
  }
  if (blurSelEl) blurSelEl.addEventListener('change', () => blurSelect(blurSelEl.value));
  if (blurBtnEl) blurBtnEl.addEventListener('click', () => { if (blurSelectedKey) blurSetPerson(blurSelectedKey, !blurredSet.has(blurSelectedKey)); });
  if (blurRangeEl) blurRangeEl.addEventListener('input', () => {
    blurLevel = Number(blurRangeEl.value);
    try { localStorage.setItem(BLUR_LEVEL_KEY, String(Math.round(blurLevel))); } catch (e) {}
    blurApplyLevel();
    if (window._blurPushT) clearTimeout(window._blurPushT);
    window._blurPushT = setTimeout(() => { if (!applyingRemoteGalaxy && typeof galaxyPush === 'function') galaxyPush({ blurLevel: Math.round(blurLevel) }); }, 600);
  });
  if (blurChipsEl) blurChipsEl.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-unblur]');
    if (chip) blurSetPerson(chip.dataset.unblur, false);
  });
  if (galaxyEl) galaxyEl.addEventListener('click', (e) => {
    const orbEl = e.target.closest ? e.target.closest('.galaxy-orb') : null;
    if (!orbEl) return;
    for (const o of galaxyByUser.values()) if (o.el === orbEl) { blurSelect(o.userKey); break; }
  });
  if (scene && !((params.has('obs') || params.has('clean') || params.has('app')) && !params.has('presenter') && !params.has('preview'))) scene.classList.add('preview-pick');
  blurApplyLevel();
  blurRefreshUI();
  setInterval(() => { if (!document.hidden && document.activeElement !== blurSelEl) blurRefreshUI(); }, 5000);

  function handleActivity(msg) {
    const kind = msg.kind;
    const user = cleanName(msg.user);
    const avatar = msg.avatar || '';
    const userLevel = Number(msg.level) || 0;
    const fanLevel = Number(msg.fanLevel) || 0;
    const effLevel = noteUserLevel(user, userLevel);
    /* السبحة الذكية: عدّ جماعي (تعليق ذكر اللحظة مرة لكل مستخدم بالدورة + دخول + كل ١٠٠ إعجاب) */
    try {
      if (kind === 'comment') tasbihOnComment(msg, user);
      else if (kind === 'join') tasbihAdvance(boardKeyOf(user));
      else if (kind === 'like') { tasbihLikeCarry += Number(msg.count) || 0; while (tasbihLikeCarry >= 100) { tasbihLikeCarry -= 100; tasbihAdvance(null); } }
    } catch (e) {}
    if (kind === 'gift') { personTouch(user, avatar, 'gift', msg); handleGift(msg); return; }
    if (kind === 'like') { maybeVipAurora(user, effLevel, avatar); onLike(user, msg.count, avatar); personTouch(user, avatar, 'like', msg); return; }
    /* لوحة الدول: التعليق بالدولة يسجّل صاحبه، والمتابعة/المشاركة ترفع دولته الأخيرة */
    if (kind === 'comment') personTouch(user, avatar, 'comment', msg);
    else if (kind === 'follow' || kind === 'share') personTouch(user, avatar, kind, msg);
    if (isDuplicate(kind, user)) return;

    /* كل حدث يُسجَّل في اللوحة ويُطبع كبطاقة ورقية من الطابعة */
    if (kind === 'comment') {
      const rawText = String(msg.text === undefined || msg.text === null ? '' : msg.text);
      contestVoteCheck(rawText, user);
      if (contestState === 'running') {
        const cAns = contestAnswerOf(rawText);
        if (cAns > 0) { contestSubmitAnswer(user, avatar, cAns); return; }
      }
      /* تعلّم لغة صاحب التعليق من كل تعليقاته (حتى بلا ذكر) لتلائم ردود الهدايا والدخول لاحقًا */
      const __userLang = commentLangOf(rawText);
      if (__userLang) {
        userAuroraLang.set(cleanName(user).toLowerCase(), __userLang);
        if (userAuroraLang.size > 500) userAuroraLang.delete(userAuroraLang.keys().next().value);
      }
      const auroraIntent = auroraIntentOf(rawText);
      if (auroraIntent) {
        userAuroraLang.set(cleanName(user).toLowerCase(), auroraIntent.lang);
        if (userAuroraLang.size > 500) userAuroraLang.delete(userAuroraLang.keys().next().value);
        showAurora(user, avatar, auroraIntent.kind, 0, auroraIntent.lang);
      }
      else maybeVipAurora(user, effLevel, avatar);
      const trig = parseDhikrTrigger(rawText);

      /* تعليق بذكر أو برقم → بطاقة ذكر بدل بطاقة التعليق العادية */
      if (trig) {
        let pick = null;
        if (trig.type === 'list') {
          pick = { text: trig.item.t, note: trig.item.n || '', origin: 'list' };
        } else if (trig.type === 'custom') {
          pick = { text: trig.text, note: '', origin: 'custom' };
        } else if (trig.type === 'number') {
          const r = pickRandomDhikr();
          if (r) pick = { text: r.text, note: r.note, origin: 'list' };
        }
        if (pick) {
          const isNum = trig.type === 'number';
          queueComment(user, rawText, avatar, {
            level: 2,
            userLevel: userLevel,
            fanLevel: fanLevel,
            tag: isNum ? 'ذكر برقم' : 'ذكر',
            dhikr: true,
            printText: pick.text,
            printPrefix: isNum ? 'ذكر عشوائي' : 'طُبع ذكر',
            icon: isNum ? '🔢' : '📿',
          });
          enqueuePrint('dhikr', {
            user,
            avatar,
            level: userLevel,
            fanLevel: fanLevel,
            source: isNum ? 'number' : 'comment',
            num: isNum ? trig.num : '',
            origin: pick.origin,
            dhikrText: pick.text,
            dhikrNote: pick.note,
          });
          return;
        }
      }

      queueComment(user, rawText, avatar, { userLevel: userLevel, fanLevel: fanLevel });
      enqueuePrint('comment', { user, avatar, level: userLevel, fanLevel: fanLevel, text: rawText || '' });
    } else if (kind === 'follow') {
      maybeVipAurora(user, effLevel, avatar);
      queueOne('follow', '⭐', user, 'أهلاً بك', 0, avatar, { level: 2, userLevel: userLevel, fanLevel: fanLevel });
      enqueuePrint('follow', { user, avatar, level: userLevel, fanLevel: fanLevel, icon: '⭐', label: 'أهلاً بك' });
    } else if (kind === 'share') {
      maybeVipAurora(user, effLevel, avatar);
      /* شارك للطباعة: كل مشاركة تطبع ذكراً عشوائياً من أذكارنا باسم صاحب المشاركة */
      const pick = pickRandomDhikr();
      if (pick) {
        queueOne('share', '🔁', user, 'بارك الله فيه', 0, avatar, { level: 2, userLevel: userLevel, fanLevel: fanLevel, printText: pick.text });
        enqueuePrint('dhikr', { user, avatar, level: userLevel, fanLevel: fanLevel, source: 'share', origin: 'list', dhikrText: pick.text, dhikrNote: pick.note });
      } else {
        queueOne('share', '🔁', user, 'بارك الله فيه', 0, avatar, { level: 2, userLevel: userLevel, fanLevel: fanLevel });
        enqueuePrint('share', { user, avatar, level: userLevel, fanLevel: fanLevel, icon: '🔁', label: 'بارك الله فيه' });
      }
    } else if (kind === 'join') {
      personTouch(user, avatar, 'join', msg);
      maybeVipAurora(user, effLevel, avatar);
      queueOne('join', '👋', user, 'أهلاً وسهلاً', 0, avatar, { level: 0, userLevel: userLevel, fanLevel: fanLevel });
      enqueuePrint('join', { user, avatar, level: userLevel, fanLevel: fanLevel, icon: '👋', label: 'أهلاً وسهلاً' });
    }
  }

  /* أدوات اختبار اختيارية (?debug=1) */
  if (params.has('debug')) {
    window.__countriesDebug = {
      activity: handleActivity,
      state: () => ({
        queue: queue.map((q) => q.kind + ':' + ((q.data && q.data.source) || '') + ':' + cleanName(q.data && q.data.user)),
        printing,
        eventMs: EVENT_SHOW_MS,
        sideLifeMs: SIDE_LIFE_MS,
        sideStack: sideStack.map((it) => Math.round(it.h)),
        simulate: simOn,
        simulateParam: SIMULATE,
        theme: scene ? (scene.dataset.theme || 'emerald') : '',
        themeAuto: themeAuto,
        printStartedAt,
        cards: cards.map((c) => c.data.kind + ':' + (c.data.source || '') + ':' + cleanName(c.data.user) + ':' + String(c.data.dhikrText || c.data.text || '').slice(0, 24)),
        feed: feedQueue.length,
        lines: tapeLines.children.length,
        azkar: getAzkar().length,
        replaced: queueReplaced,
        bursts: pileBursts,
      }),
      board: () => sortedPersons().map((p) => ({ name: p.name, points: p.score, avatar: p.avatar || '' })),
      countryOf: (t) => detectCountry(t),
      resetBoard: () => { resetBoard(); return true; },
      testNow: () => { testCountriesBoard(); return true; },
      galaxyMode: () => { const c = (performance.now() + cycleShift) % 505900; return c < 12000 ? 'orbit' : c < 21000 ? 'ring' : c < 28500 ? 'diamond-sparkle' : c < 39000 ? 'star' : c < 48000 ? 'spiral' : c < 57000 ? 'carousel' : c < 67500 ? 'pairs' : c < 79500 ? 'rub' : c < 90000 ? 'heart' : c < 100500 ? 'crescent' : c < 111000 ? 'lotus' : c < 133500 ? 'snake' : c < 138000 ? 'spotlight' : c < 144700 ? 'expand' : c < 151700 ? 'heartspin' : c < 156900 ? 'gather' : c < 161100 ? 'octagon' : c < 164700 ? 'hexagon' : c < 171900 ? 'gridall-rings' : c < 195100 ? 'showcase' : c < 207100 ? 'roll' : c < 331100 ? 'surprise' : c < 337300 ? 'blackhole' : c < 343500 ? 'topshow' : c < 504700 ? 'newshapes' : 'orbit'; },
      contest: (cmd) => contestCommand(cmd),
      contestState: () => ({ state: contestState, voters: contestVoters.size, winner: contestWinnerUser, counts: contestCounts.slice(), q: contestQ ? contestQ.q : '' }),
      adhkar: (m) => { if (m) setAdhkarMode(m); const el = document.getElementById('gpDhkrAr'); const txt = el ? el.textContent : ''; return { mode: adhkarMode, current: txt, arWords: txt.trim() ? txt.trim().split(/\s+/).length : 0 }; },
      blur: (key, on) => { if (key) { blurSelect(key); if (on !== undefined) blurSetPerson(key, !!on); } const o = key ? galaxyByUser.get(key) : null; const img = o && o.clip ? o.clip.querySelector('img') : null; return { blurred: [...blurredSet], level: blurLevel, selected: blurSelectedKey, orbBlurred: o ? o.el.classList.contains('orb-blurred') : false, imgFilter: img ? getComputedStyle(img).filter : '' }; },
      tasbih: (a) => { if (a === 'reset') tasbihReset(); else if (a === 'advance') tasbihAdvance(null); const box = $('tasbihBox'); return { on: tasbihOn, progress: tasbihProgress, target: tasbihTarget, total: tasbihTotal, round: tasbihRound, filled: box ? box.querySelectorAll('.tasbih-bead.done').length : 0, visible: box ? getComputedStyle(box).display !== 'none' : false, dhikr: tasbihDhikrAr }; },
      jumpCycle: (targetMs) => { const cur = (performance.now() + cycleShift) % 505900; cycleShift += (Number(targetMs) || 0) - cur; return true; },
      maskName: (t) => maskSensitive(t),
      auroraTrigger: (t) => isAuroraTrigger(t),
      auroraKind: (t) => auroraTriggerKind(t),
      showAuroraNow: (u, a, k) => { showAurora(u || 'متابع', a || '', k || 'special'); return true; },
      simulateNow: () => { simFire(); return true; },
      toggleSimulate: () => { setSimulate(!simOn); return simOn; },
      setTheme: (n) => applyTheme(n),
      toggleThemeAuto: () => { setThemeAuto(!themeAuto); return themeAuto; },
      toggleLive: () => { setLiveMode(!liveMode); return liveMode; },
      liveNow: () => liveMode,
      cycleThemeNow: () => advanceThemeStep(),
      auroraState: () => ({
        hidden: auroraStripEl ? auroraStripEl.hidden : null,
        shown: auroraStripEl ? auroraStripEl.classList.contains('show') : null,
        name: auroraNameEl ? auroraNameEl.textContent : '',
        kind: auroraKindShown,
        kicker: auroraKickerEl ? auroraKickerEl.textContent : '',
        dua: auroraDuaEl ? auroraDuaEl.textContent : '',
        pools: Object.keys(AURORA_REPLIES).reduce((acc, k) => { acc[k] = { ar: AURORA_REPLIES[k].ar.length, en: AURORA_REPLIES[k].en.length }; return acc; }, {}),
        poolText: Object.keys(AURORA_REPLIES).map((k) => AURORA_REPLIES[k].ar.concat(AURORA_REPLIES[k].en).join(' | ')).join(' | '),
        ms: AURORA_MS,
      }),
      parseTrigger: (t) => {
        const r = parseDhikrTrigger(t);
        if (!r) return null;
        return { type: r.type, num: r.num || '', text: r.item ? r.item.t : (r.text || ''), note: r.item ? r.item.n : '' };
      },
    };
  }

  /* مزامنة إعدادات Galaxy مع لوحة الويب عبر الجسر: إرسال تغييرات المعاينة، واستقبال إعدادات اللوحة (SSE settings) */
  let lastGalaxyRev = 0;
  let lastTasbihResetRev = 0;
  let applyingRemoteGalaxy = false;
  function galaxyPush(patch) {
    if (params.has('nobridge') || params.has('debug')) return;
    try { fetch(BRIDGE_BASE + '/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) }).catch(() => {}); } catch (e) {}
  }
  function applyRemoteGalaxy(s) {
    if (!s) return;
    const rev = Number(s.galaxyRev || 0);
    if (!rev || rev === lastGalaxyRev) return;
    lastGalaxyRev = rev;
    applyingRemoteGalaxy = true;
    try {
      if (typeof s.galaxyTheme === 'string' && s.galaxyTheme && scene && scene.dataset.theme !== s.galaxyTheme) applyTheme(s.galaxyTheme, false);
      if (typeof s.galaxyThemeAuto === 'boolean' && s.galaxyThemeAuto !== themeAuto) setThemeAuto(s.galaxyThemeAuto);
      if (s.adhkarMode && s.adhkarMode !== adhkarMode && typeof setAdhkarMode === 'function') setAdhkarMode(s.adhkarMode);
      if (isFinite(Number(s.blurLevel)) && Number(s.blurLevel) !== blurLevel) {
        blurLevel = Math.max(0, Math.min(100, Number(s.blurLevel)));
        try { localStorage.setItem(BLUR_LEVEL_KEY, String(Math.round(blurLevel))); } catch (e) {}
        if (typeof blurApplyLevel === 'function') blurApplyLevel();
      }
      if (Array.isArray(s.blurNames)) {
        const ns = new Set(s.blurNames.map((n) => boardKeyOf(String(n))));
        const diff = ns.size !== blurredSet.size || [...ns].some((k) => !blurredSet.has(k));
        if (diff) {
          blurredSet.clear(); ns.forEach((k) => blurredSet.add(k)); saveBlurred();
          for (const o of galaxyByUser.values()) applyBlurredClass(o);
          if (typeof blurRefreshUI === 'function') blurRefreshUI();
        }
      }
      if (typeof s.tasbihOn === 'boolean' && s.tasbihOn !== tasbihOn) { tasbihOn = s.tasbihOn; tasbihSave(); tasbihRender(); }
      if ([33, 99].includes(Number(s.tasbihTarget)) && Number(s.tasbihTarget) !== tasbihTarget) {
        tasbihTarget = Number(s.tasbihTarget);
        if (tasbihProgress > tasbihTarget) tasbihProgress = tasbihTarget;
        tasbihSave(); tasbihRender();
      }
      const rrRev = Number(s.tasbihResetRev || 0);
      if (rrRev && rrRev !== lastTasbihResetRev) { lastTasbihResetRev = rrRev; tasbihReset(); }
    } finally { applyingRemoteGalaxy = false; }
  }

  /* أوامر لوحة التحكم الويب القادمة من الجسر (SSE): ثيم/مباشر/محاكاة/تصفير/تيست —
     الأدوات نفسها مخفية من العرض في وضع البث، والتشغيل من صفحة التحكم */
  function applyControlCmd(c) {
    if (!c || !c.cmd) return;
    try {
      if (c.cmd === 'theme' && c.value) setTheme(c.value);
      else if (c.cmd === 'live') setLiveMode(!!c.value);
      else if (c.cmd === 'simulate') setSimulate(!!c.value);
      else if (c.cmd === 'resetBoard' && typeof resetBoard === 'function') resetBoard();
      else if (c.cmd === 'testNow' && typeof testCountriesBoard === 'function') testCountriesBoard();
    } catch (e) { /* ignore */ }
  }

  function connectBridge() {
    let es;
    try { es = new EventSource(BRIDGE_BASE + '/events'); } catch (e) { refreshStatus(); return; }
    es.onopen = () => { bridgeOpen = true; refreshStatus(); };
    es.onerror = () => { bridgeOpen = false; refreshStatus(); };
    es.onmessage = (e) => {
      let msg;
      try { msg = JSON.parse(e.data); } catch (err) { return; }
      if (msg.type === 'snapshot') {
        if (msg.settings) applyRemoteGalaxy(msg.settings);
        if (msg.stats) onStats(msg.stats);
        ttConnected = !!(msg.tiktok && msg.tiktok.connected);
        refreshStatus();
        return;
      }
      if (msg.type === 'settings') { applyRemoteGalaxy(msg); return; }
      if (msg.type === 'stats') { onStats(msg); return; }
      if (msg.type === 'tiktok') { ttConnected = !!msg.connected; refreshStatus(); return; }
      if (msg.type === 'control') { applyControlCmd(msg); return; }
      if (msg.type === 'activity' || msg.kind) handleActivity(msg);
    };
  }

  refreshStatus();
  if (!params.has('nobridge')) connectBridge();

  /* =========================================================
     وضع العرض (?demo=1) — أحداث محلية بدون بث
     ========================================================= */
  if (DEMO) {
    const demo = [
      [600, () => handleActivity({ kind: 'join', user: 'أبو يوسف' })],
      [1500, () => handleActivity({ kind: 'gift', user: 'نور الهدى', icon: '🌹', giftName: 'وردة', count: 3, diamonds: 3 })],
      [3200, () => handleActivity({ kind: 'comment', user: 'سارة', text: 'ما شاء الله تبارك الله، بث جميل جداً جزاكم الله خيراً' })],
      [4200, () => handleActivity({ kind: 'like', user: 'محمد', count: 18 })],
      [4500, () => handleActivity({ kind: 'like', user: 'محمد', count: 18 })],
      [4700, () => handleActivity({ kind: 'like', user: 'محمد', count: 14 })],
      [5400, () => handleActivity({ kind: 'follow', user: 'عبد الرحمن' })],
      [6400, () => handleActivity({ kind: 'gift', user: 'خالد بن الوليد', icon: '🦁', giftName: 'أسد', count: 1, diamonds: 60 })],
      [8000, () => handleActivity({ kind: 'share', user: 'فاطمة' })],
      [9400, () => handleActivity({ kind: 'comment', user: 'ISLAM JAMEL🍉', text: 'سبحان الله وبحمده سبحان الله العظيم' })],
      [11100, () => handleActivity({ kind: 'comment', user: 'أبو يوسف', text: '٧' })],
      [12700, () => handleActivity({ kind: 'gift', user: 'أمير المؤمنين', icon: '🚀', giftName: 'صاروخ', count: 1, diamonds: 150 })],
      [14100, () => handleActivity({ kind: 'comment', user: 'نور', text: 'اللهم صل على محمد' })],
      [15500, () => handleActivity({ kind: 'gift', user: 'سلطان', icon: '🌌', giftName: 'مجرة', count: 1, diamonds: 600 })],
      [17000, () => handleActivity({ kind: 'comment', user: 'متابع', text: 'ما شاء الله، بث مبارك' })],
    ];
    for (const [t, fn] of demo) setTimeout(fn, t);
  }

  /* =========================================================
     خيار المحاكاة (?simulate=1): أحداث متنوعة مستمرة بأسماء حقيقية وصور بروفايل حقيقية للفحص
     ========================================================= */
  const SIM_PEOPLE = [
    ['أحمد الشمري', 'men/32'], ['سارة العتيبي', ''], ['John Smith', 'men/85'], ['Maria Garcia', 'women/68'],
    ['محمد حسن', 'men/22'], ['Fatima Noor', 'women/12'], ['خالد المنصور', 'men/45'], ['Layla Hassan', 'women/33'],
    ['عمر فاروق', 'men/56'], ['Nour Eldin', 'women/21'], ['يوسف حمدان', 'men/77'], ['Sara Mohamed', 'women/50'],
    ['Khalil Omar', 'men/11'], ['ريم السبيعي', 'women/8'], ['Karim Adel', 'men/64'], ['Hana Khalil', 'women/29'],
  ];
  const SIM_COMMENTS = [
    'ما شاء الله، بث مبارك', 'سبحان الله وبحمده سبحان الله العظيم', 'اللهم صل وسلم على نبينا محمد',
    'جزاكم الله خيراً على هذا الذكر', 'goodlive', 'بارك الله فيكم جميعاً', 'لا إله إلا الله', 'السلام عليكم ورحمة الله',
  ];
  const SIM_GIFTS = [
    ['وردة', '🌹', 3, 3], ['أسد', '🦁', 1, 60], ['صاروخ', '🚀', 1, 150], ['تاج', '👑', 1, 300],
  ];
  const SIM_TYPES = ['gift', 'comment', 'follow', 'comment', 'share', 'like', 'join', 'comment'];
  let simPerson = 0, simType = 0, simComment = 0, simGift = 0, simTimer = null;

  function simFire() {
    const person = SIM_PEOPLE[simPerson++ % SIM_PEOPLE.length];
    const name = person[0];
    const avatar = person[1] ? 'https://randomuser.me/api/portraits/' + person[1] + '.jpg' : '';
    const fanLevel = (simPerson % 4 === 3) ? (2 + (simPerson % 6)) : 0;
    const userLevel = 8 + ((simPerson * 7) % 40);
    const type = SIM_TYPES[simType++ % SIM_TYPES.length];
    if (type === 'gift') {
      const g = SIM_GIFTS[simGift++ % SIM_GIFTS.length];
      handleActivity({ kind: 'gift', user: name, avatar: avatar, level: userLevel, fanLevel: fanLevel, icon: g[1], giftName: g[0], count: g[2], diamonds: g[3] });
    } else if (type === 'comment') {
      handleActivity({ kind: 'comment', user: name, avatar: avatar, level: userLevel, fanLevel: fanLevel, text: SIM_COMMENTS[simComment++ % SIM_COMMENTS.length] });
    } else if (type === 'like') {
      handleActivity({ kind: 'like', user: name, avatar: avatar, level: userLevel, fanLevel: fanLevel, count: 25 });
    } else {
      handleActivity({ kind: type, user: name, avatar: avatar, level: userLevel, fanLevel: fanLevel });
    }
  }

  let simOn = false;
  const simBtnEl = $('simBtn');
  function paintSimBtn() {
    if (!simBtnEl) return;
    simBtnEl.classList.toggle('on', simOn);
    simBtnEl.textContent = simOn ? '⏸ إيقاف المحاكاة' : '▶ محاكاة الأحداث';
  }
  function setSimulate(on) {
    if (on) {
      if (simTimer) return;
      simFire();
      simTimer = setInterval(() => { if (!document.hidden) simFire(); }, 2800);
      simOn = true;
    } else {
      if (simTimer) { clearInterval(simTimer); simTimer = null; }
      simOn = false;
    }
    paintSimBtn();
  }
  if (simBtnEl) {
    if ((params.has('obs') || params.has('clean') || params.has('app')) && !params.has('presenter') && !params.has('preview')) simBtnEl.style.display = 'none';
    else simBtnEl.addEventListener('click', () => setSimulate(!simOn));
  }
  paintSimBtn();
  if (SIMULATE) setTimeout(() => setSimulate(true), 600);

  /* وضع المباشر: زر فوري للاستجابة بلا انتظار طابور (يُفعَّل أيضًا بـ ?live=1 للبث النظيف) */
  const liveBtnEl = $('liveBtn');
  function paintLiveBtn() {
    if (!liveBtnEl) return;
    liveBtnEl.classList.toggle('on', liveMode);
    liveBtnEl.textContent = liveMode ? '⚡ المباشر: يعمل' : '⚡ الوضع المباشر';
  }
  function setLiveMode(on) {
    liveMode = !!on;
    paintLiveBtn();
    if (liveMode) pump();
  }
  if (liveBtnEl) {
    if ((params.has('obs') || params.has('clean') || params.has('app')) && !params.has('presenter') && !params.has('preview')) liveBtnEl.style.display = 'none';
    else liveBtnEl.addEventListener('click', () => setLiveMode(!liveMode));
  }
  paintLiveBtn();
  if (params.has('live')) setLiveMode(true);
})();
