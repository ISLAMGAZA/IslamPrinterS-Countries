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
  const THEMES = ['emerald', 'blue', 'purple', 'rose', 'amber', 'snow', 'velvet', 'midnight', 'desert', 'forest'];
  const THEME_KEY = 'printerS-theme-v1';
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
    return name;
  }
  const THEME_AUTO_KEY = 'printerS-theme-auto-v1';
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
      themeDotsEl.querySelectorAll('.theme-dot').forEach((d) => d.addEventListener('click', () => { applyTheme(d.dataset.setTheme); setThemeAuto(false); }));
    }
    if (themeAutoBtnEl) {
      if ((params.has('obs') || params.has('clean') || params.has('app')) && !params.has('presenter') && !params.has('preview')) themeAutoBtnEl.style.display = 'none';
      themeAutoBtnEl.addEventListener('click', () => setThemeAuto(!themeAuto));
    }
    paintThemeAutoBtn();
    let autoSaved = '';
    try { autoSaved = localStorage.getItem(THEME_AUTO_KEY) || ''; } catch (e) {}
    if (params.has('themeAuto') || autoSaved === '1') setThemeAuto(true);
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
    'ما شاء الله تبارك الله، بارك الله لك في عمرك ورزقك',
    'جزاك الله خيراً وبارك الله فيك وفي أهلك',
    'اللهم بارك له في رزقه وصحته وعمره',
    'بارك الله لك في أيامك ورزقك، وجزاك عنا خيراً',
    'الله أكبر، بارك الله لك ولأهلك وولدك',
    'سبحان الله، حفظ الله لك أهلك وولدك من كل شر',
    'الحمد لله، رزقك الله برّ والديك وبارك في ذريتك',
    'اللهم صل وسلم على نبينا محمد ﷺ، واجعل له من كل همٍّ فرجًا ومن كل ضيقٍ مخرجًا',
    'أجرك الله خيرًا، وكتب لك به الأجر والثواب العظيم',
    'بارك الله في أهلك وولدك، وجمعكم على الخير دائمًا',
    'اللهم احفظ أهله وولده، وارزقه برّهم وحبّهم',
    'ما شاء الله، لا قوة إلا بالله، حفظكم الله جميعًا',
    'SubhanAllah — Glory be to Allah, may He protect your family',
    'Alhamdulillah — All praise is due to Allah, may He reward you',
    'May Allah bless you and your children, and grant you provision',
    'Praise be to Allah for you and your family',
    'May Allah grant you success, health, and provision',
    'سبحان الله — SubhanAllah, glory be to Allah',
    'الحمد لله — Alhamdulillah, all praise is due to Allah',
    'الله أكبر — Allahu Akbar, Allah is the Greatest',
    'ما شاء الله — Ma sha Allah, may Allah bless you and your family',
    'السلام عليكم — Peace be upon you, may Allah protect you and your children',
  ];
  /* دعاء السلام: بالرزق والحفظ والشفاء */
  const AURORA_SALAM_DUAS = [
    'وعليكم السلام ورحمة الله وبركاته، بارك الله لك في رزقك',
    'اللهم ارزقه رزقًا واسعًا طيبًا مباركًا، واحفظه من كل سوء',
    'أسأل الله أن يشفيك ويعافيك، وأن يحفظك من كل مكروه',
    'بارك الله في رزقك وصحتك، وحفظك الله بحفظه ورعايته',
    'وعليكم السلام ورحمة الله، بارك الله في أهلك وولدك ورزقك',
    'حفظ الله لك أهلك وولدك، وكتب أجرك وضاعف ثوابك',
    'اللهم اشفِ مرضانا ومرضى المسلمين، وارزق أهلنا الصحة والعافية',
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
    'مرحبًا بك، بارك الله في عمرك ورزقك وولدك',
  ];
  let auroraIdx = -1;
  let auroraSalamIdx = -1;
  let auroraVipIdx = -1;
  let auroraKindShown = null;
  let auroraTimer = null;

  /* كلمات إنجليزية شائعة يكتبها المشاهدون تلقائيًا (تشجيع وذكر) تُشغّل دعاء الأرورا الخاص */
  const AURORA_EN_WORDS = ['mashaallah', 'mashallah', 'subhanallah', 'alhamdulillah', 'allahuakbar', 'ilahaillallah', 'inshallah', 'inshaallah', 'allah', 'thankgod', 'godbless', 'thankyou', 'thanks', 'grateful', 'gratitude', 'praise', 'glory', 'hallelujah', 'peacebeuponhim', 'pray', 'amen', 'islam', 'muslim', 'quran', 'calm', 'relax', 'peaceful', 'beautiful', 'amazing', 'awesome', 'wonderful', 'blessed', 'serenity'];

  /* نوع المُشغّل: special ‏(goodlive / ما شاء الله / سبحان الله / الحمد لله / الله أكبر / لا إله إلا الله / كلمات إنجليزية) — salam ‏(السلام عليكم) — null */
  function auroraTriggerKind(text) {
    if (/@[\p{L}\p{N}_]{2,}/u.test(String(text || ''))) return 'special';
    const n = normalizeAr(text).toLowerCase().replace(/\s+/g, '');
    if (n.indexOf('goodlive') >= 0 || n.indexOf('ماشاءالله') >= 0 || n.indexOf('سبحانالله') >= 0 || n.indexOf('الحمدلله') >= 0 || n.indexOf('الحمد') >= 0 || n.indexOf('شكرا') >= 0 || n.indexOf('صليالله') >= 0 || n.indexOf('اللهاكبر') >= 0 || n.indexOf('الهالاالله') >= 0 || n.indexOf('استغفرالله') >= 0 || n.indexOf('اللهمصل') >= 0 || n.indexOf('توكلت') >= 0 || n.indexOf('حسبناالله') >= 0 || n.indexOf('انشاءالله') >= 0 || n.indexOf('باركالله') >= 0 || n.indexOf('جزاكالله') >= 0 || n.indexOf('الله') >= 0 || AURORA_EN_WORDS.some((w) => n.indexOf(w) >= 0)) return 'special';
    if (n.indexOf('سلامعليكم') >= 0 || n.indexOf('اسلامعليكم') >= 0 || n.indexOf('salamu') >= 0 || n.indexOf('peacebeuponyou') >= 0) return 'salam';
    return null;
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

  function showAurora(user, avatar, kind, levelNum) {
    if (!auroraStripEl || !auroraAvInEl || !auroraNameEl || !auroraDuaEl) return;
    const isSalam = kind === 'salam';
    const isVip = kind === 'vip' || kind === 'mid';
    const pool = isSalam ? AURORA_SALAM_DUAS : isVip ? AURORA_VIP_DUAS : AURORA_DUAS;
    const curIdx = isSalam ? auroraSalamIdx : isVip ? auroraVipIdx : auroraIdx;
    let n = curIdx;
    while (n === curIdx) n = Math.floor(Math.random() * pool.length);
    if (isSalam) auroraSalamIdx = n; else if (isVip) auroraVipIdx = n; else auroraIdx = n;
    auroraKindShown = kind || 'special';
    const wasShown = auroraStripEl.classList.contains('show');
    auroraStripEl.hidden = false;
    if (!wasShown) { void auroraStripEl.offsetWidth; }
    const duaText = pool[n];
    const kickerText = isSalam ? '✦ وعليكم السلام ورحمة الله ✦' : isVip ? ('✦ دخول مميز — ليفل ' + (Number(levelNum) || 0) + ' ✦') : '✦ دعاء خاص ✦';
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
  const SIDE_BASE = 590;        // قاع أدنى فقاعة من أسفل الحاوية (فوق سطر الذكر مباشرة)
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
      const tag = span('rc-tag' + (o.dhikr ? ' rc-tag-dhikr' : ''), o.tag || 'تعليق');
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
      t.append(span('rc-gname', cleanName(g.giftName || 'هدية')), span('rc-tag', '×' + fmt(g.count)), lvlChip(lv));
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
    comment: 'تعليق من المشاهدين',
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
    const giftName = cleanName(data.giftName || 'هدية');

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
      badge.textContent = tier === 'royal' ? '👑 هدية ملكية 👑' : '✦ هدية مميزة ✦';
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
      giftName: cleanName(raw.giftName || raw.text || 'هدية'),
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
      giftName: cleanName(msg.giftName || msg.text || 'هدية'),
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

  function handleActivity(msg) {
    const kind = msg.kind;
    const user = cleanName(msg.user);
    const avatar = msg.avatar || '';
    const userLevel = Number(msg.level) || 0;
    const fanLevel = Number(msg.fanLevel) || 0;
    const effLevel = noteUserLevel(user, userLevel);
    if (kind === 'gift') { handleGift(msg); return; }
    if (kind === 'like') { maybeVipAurora(user, effLevel, avatar); onLike(user, msg.count, avatar); return; }
    if (isDuplicate(kind, user)) return;

    /* كل حدث يُسجَّل في اللوحة ويُطبع كبطاقة ورقية من الطابعة */
    if (kind === 'comment') {
      const rawText = String(msg.text === undefined || msg.text === null ? '' : msg.text);
      const auroraKind = auroraTriggerKind(rawText);
      if (auroraKind) showAurora(user, avatar, auroraKind);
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
      maybeVipAurora(user, effLevel, avatar);
      queueOne('join', '👋', user, 'أهلاً وسهلاً', 0, avatar, { level: 0, userLevel: userLevel, fanLevel: fanLevel });
      enqueuePrint('join', { user, avatar, level: userLevel, fanLevel: fanLevel, icon: '👋', label: 'أهلاً وسهلاً' });
    }
  }

  /* أدوات اختبار اختيارية (?debug=1) */
  if (params.has('debug')) {
    window.__printerDebug = {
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
        pools: { special: AURORA_DUAS.length, salam: AURORA_SALAM_DUAS.length },
        poolText: AURORA_DUAS.concat(AURORA_SALAM_DUAS).join(' | '),
        ms: AURORA_MS,
      }),
      parseTrigger: (t) => {
        const r = parseDhikrTrigger(t);
        if (!r) return null;
        return { type: r.type, num: r.num || '', text: r.item ? r.item.t : (r.text || ''), note: r.item ? r.item.n : '' };
      },
    };
  }

  /* أوامر لوحة التحكم الويب القادمة من الجسر (SSE): ثيم/مباشر/محاكاة —
     الأدوات نفسها مخفية من العرض في وضع البث، والتشغيل من صفحة التحكم */
  function applyControlCmd(c) {
    if (!c || !c.cmd) return;
    try {
      if (c.cmd === 'theme' && c.value) setTheme(c.value);
      else if (c.cmd === 'live') setLiveMode(!!c.value);
      else if (c.cmd === 'simulate') setSimulate(!!c.value);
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
        if (msg.stats) onStats(msg.stats);
        ttConnected = !!(msg.tiktok && msg.tiktok.connected);
        refreshStatus();
        return;
      }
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
    ['أحمد الشمري', 'men/32'], ['سارة العتيبي', 'women/44'], ['John Smith', 'men/85'], ['Maria Garcia', 'women/68'],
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
    const avatar = 'https://randomuser.me/api/portraits/' + person[1] + '.jpg';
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

  /* استقبال أوامر لوحة التحكم الويب من النوافذ المفتوحة في نفس المتصفح */
  window.addEventListener('storage', (e) => {
    if (!e || e.key !== 'islam-control-cmd' || !e.newValue) return;
    try {
      const c = JSON.parse(e.newValue);
      if (!c || !c.cmd) return;
      if (c.cmd === 'theme' && c.value) setTheme(c.value);
      else if (c.cmd === 'live') setLiveMode(!!c.value);
      else if (c.cmd === 'simulate') setSimulate(!!c.value);
    } catch (err) { /* تجاهل أمر تالف */ }
  });

})();
