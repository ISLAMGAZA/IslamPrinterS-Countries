/* Galaxy Pro — لوحة التحكم الويب المحدثة (تتزامن مع الطبقة عبر الجسر SSE/REST) */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const THEMES = [
    ['emerald', 'زمردي'], ['crimson', 'كرمسون قلوب'], ['sakura', 'ساكورا'], ['blue', 'أزرق'],
    ['garden', 'حديقة ورود'], ['royal', 'ملكي سينمائي'], ['desert-night', 'ليل الصحراء'], ['purple', 'بنفسجي'],
    ['rose', 'وردي'], ['ocean', 'محيط'], ['amber', 'كهرماني'], ['snow', 'ثلجي'],
    ['velvet', 'مخملي'], ['midnight', 'منتصف الليل'], ['desert', 'صحراوي'], ['forest', 'غابة'],
    ['pearl', 'لؤلؤي'], ['neon', 'نيون'], ['cyberpunk', 'سايبربانك'], ['winter', 'شتوي'],
    ['aurora', 'شفق قطبي'], ['peach', 'خوخي'], ['mint', 'نعناعي'], ['lavender', 'لافندر'],
  ];
  const themeSel = $('themeSel');
  THEMES.forEach((t) => {
    const op = document.createElement('option');
    op.value = t[0]; op.textContent = t[1];
    themeSel.appendChild(op);
  });

  let blurNames = [];
  let lastRev = 0;
  let editingBlur = false;

  function toast(msg) {
    const el = $('saveMsg');
    el.textContent = msg;
    setTimeout(() => { if (el.textContent === msg) el.textContent = ''; }, 4000);
  }

  function renderBlurChips() {
    const box = $('blurChips');
    box.innerHTML = '';
    blurNames.forEach((nm) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip';
      b.textContent = '🌫 ' + nm + ' ✕';
      b.title = 'إرجاع الصورة';
      b.addEventListener('click', () => {
        blurNames = blurNames.filter((x) => x !== nm);
        renderBlurChips();
        saveGalaxy({ blurNames: blurNames });
      });
      box.appendChild(b);
    });
  }

  async function postSettings(patch) {
    const r = await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
    return r.json();
  }

  async function saveGalaxy(patch) {
    try {
      const out = await postSettings(patch);
      if (out && out.settings) { lastRev = out.settings.galaxyRev || lastRev; }
      toast('تم الحفظ ✓ تم التزامن مع الطبقة');
      return out;
    } catch (e) {
      toast('تعذر الحفظ — تأكد أن الجسر يعمل');
      return null;
    }
  }

  function collectGalaxy() {
    return {
      galaxyTheme: themeSel.value,
      galaxyThemeAuto: $('themeAutoChk').checked,
      adhkarMode: $('adhkarSel').value,
      blurLevel: Number($('blurRange').value),
      blurNames: blurNames.slice(),
      tasbihOn: $('tasbihOnChk').checked,
      tasbihTarget: Number($('tasbihTargetSel').value),
    };
  }

  function fillFromSettings(s, force) {
    if (!s) return;
    const rev = Number(s.galaxyRev || 0);
    if (!force && rev && rev === lastRev) return;
    if (rev) lastRev = rev;
    if (document.activeElement !== themeSel && s.galaxyTheme) themeSel.value = s.galaxyTheme;
    if (document.activeElement !== $('themeAutoChk')) $('themeAutoChk').checked = !!s.galaxyThemeAuto;
    if (document.activeElement !== $('adhkarSel') && s.adhkarMode) $('adhkarSel').value = s.adhkarMode;
    if (document.activeElement !== $('blurRange') && isFinite(Number(s.blurLevel))) {
      $('blurRange').value = String(s.blurLevel);
      $('blurVal').textContent = Math.round(Number(s.blurLevel)) + '%';
    }
    if (document.activeElement !== $('tasbihOnChk') && typeof s.tasbihOn === 'boolean') $('tasbihOnChk').checked = s.tasbihOn;
    if (document.activeElement !== $('tasbihTargetSel') && [33, 99].includes(Number(s.tasbihTarget))) $('tasbihTargetSel').value = String(s.tasbihTarget);
    if (!editingBlur && Array.isArray(s.blurNames)) {
      const incoming = s.blurNames.slice(0, 100);
      if (incoming.join('|') !== blurNames.join('|')) { blurNames = incoming; renderBlurChips(); }
    }
  }

  async function pollStatus() {
    let st;
    try {
      const r = await fetch('/api/status', { cache: 'no-store' });
      st = await r.json();
    } catch (e) {
      $('bridgeState').textContent = 'غير متصل';
      $('ttState').textContent = '—';
      return;
    }
    $('bridgeState').textContent = 'متصل';
    const tt = st.tiktok || {};
    const user = tt.user || (st.settings && st.settings.tiktokUser) || '';
    $('ttState').textContent = tt.connected ? 'متصل ✓' : (tt.connecting ? 'جارٍ الاتصال…' : 'غير متصل');
    $('ttUserStat').textContent = user ? '@' + user : '—';
    $('ttViewers').textContent = tt.viewers != null ? tt.viewers : '—';
    $('ttError').textContent = tt.error || '';
    const inp = $('ttUserInput');
    if (document.activeElement !== inp && user) inp.value = user;
    const stats = st.stats || {};
    $('stComments').textContent = stats.comments || 0;
    $('stLikes').textContent = stats.likes || 0;
    $('stGifts').textContent = stats.gifts || 0;
    $('stShares').textContent = stats.shares || 0;
    $('stJoins').textContent = stats.joins || 0;
    if (st.settings) fillFromSettings(st.settings, false);
  }

  $('ttConnectBtn').addEventListener('click', async () => {
    const user = $('ttUserInput').value.trim().replace(/^@/, '');
    if (!user) { toast('اكتب اسم المستخدم أولًا'); return; }
    try {
      await fetch('/api/tiktok/connect', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ user: user }) });
      toast('جارٍ الاتصال بـ @' + user + ' …');
    } catch (e) { toast('تعذر الاتصال بالجسر'); }
    setTimeout(pollStatus, 800);
  });
  $('ttDisconnectBtn').addEventListener('click', async () => {
    try { await fetch('/api/tiktok/disconnect', { method: 'POST' }); } catch (e) {}
    setTimeout(pollStatus, 800);
  });

  $('blurRange').addEventListener('input', () => {
    $('blurVal').textContent = $('blurRange').value + '%';
  });
  $('blurNameInput').addEventListener('focus', () => { editingBlur = true; });
  $('blurNameInput').addEventListener('blur', () => { editingBlur = false; });
  function addBlurName() {
    const nm = $('blurNameInput').value.trim();
    if (!nm) return;
    if (!blurNames.includes(nm)) blurNames.push(nm);
    $('blurNameInput').value = '';
    renderBlurChips();
    saveGalaxy({ blurNames: blurNames.slice() });
  }
  $('blurAddBtn').addEventListener('click', addBlurName);
  $('blurNameInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') addBlurName(); });

  $('saveAllBtn').addEventListener('click', () => saveGalaxy(collectGalaxy()));
  $('tasbihResetBtn').addEventListener('click', () => saveGalaxy({ tasbihResetRev: Date.now() }));

  /* ===== اختبار المجرة: حقن أحداث تجريبية عبر الجسر + تصفير ===== */
  const TEST_PORTRAITS = [
    'https://randomuser.me/api/portraits/men/32.jpg', 'https://randomuser.me/api/portraits/women/44.jpg',
    'https://randomuser.me/api/portraits/men/75.jpg', 'https://randomuser.me/api/portraits/women/68.jpg',
    'https://randomuser.me/api/portraits/men/41.jpg', 'https://randomuser.me/api/portraits/women/12.jpg',
  ];
  function testUser() {
    const nm = $('testUserInput').value.trim() || 'متفرج تجريبي';
    let h = 0; for (let i = 0; i < nm.length; i++) h = (h * 31 + nm.charCodeAt(i)) >>> 0;
    return { user: nm, avatar: TEST_PORTRAITS[h % TEST_PORTRAITS.length] };
  }
  function testMsg(m) { $('testMsg').textContent = m; }
  async function inject(kind, extra) {
    const u = testUser();
    const body = Object.assign({ kind: kind, user: u.user, avatar: u.avatar }, extra || {});
    try {
      await fetch('/api/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      testMsg('تم حقن: ' + kind + ' — ' + u.user);
    } catch (e) { testMsg('تعذر الحقن — تأكد أن الجسر يعمل'); }
    setTimeout(pollStatus, 600);
  }
  const testActions = {
    join: () => inject('join'),
    comment: () => inject('comment', { text: ($('testTextInput').value.trim() || 'سبحان الله') }),
    like15: () => inject('like', { count: 15 }),
    like100: () => inject('like', { count: 100 }),
    giftRose: () => inject('gift', { giftName: 'Rose', icon: '🌹', diamonds: 1, count: 1 }),
    giftLion: () => inject('gift', { giftName: 'Lion', icon: '🦁', diamonds: 50, count: 1 }),
    follow: () => inject('follow'),
    share: () => inject('share'),
  };
  document.querySelectorAll('[data-test]').forEach((b) => {
    b.addEventListener('click', () => { const fn = testActions[b.dataset.test]; if (fn) fn(); });
  });
  $('testSeqBtn').addEventListener('click', async () => {
    testMsg('اختبار شامل جارٍ…');
    await testActions.join(); await new Promise((r) => setTimeout(r, 1100));
    await testActions.comment(); await new Promise((r) => setTimeout(r, 1100));
    await testActions.like100(); await new Promise((r) => setTimeout(r, 1100));
    await testActions.giftRose();
    testMsg('اكتمل الاختبار الشامل ✓');
  });
  $('resetStatsBtn').addEventListener('click', async () => {
    try { await fetch('/api/stats/reset', { method: 'POST' }); testMsg('تم تصفير إحصائيات الجسر ✓'); } catch (e) { testMsg('تعذر التصفير'); }
    setTimeout(pollStatus, 600);
  });
  async function controlCmd(cmd) {
    try { await fetch('/api/control', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cmd: cmd }) }); }
    catch (e) { testMsg('تعذر إرسال الأمر'); }
  }
  $('resetBoardBtn').addEventListener('click', async () => { await controlCmd('resetBoard'); testMsg('تم إرسال تصفير لوحة المجرة للطبقة ✓'); });
  $('testBoardBtn').addEventListener('click', async () => { await controlCmd('testNow'); testMsg('تم تشغيل اختبار الدول بالطبقة ✓'); });

  const cleanUrl = location.origin + '/galaxypro?clean=1';
  $('cleanUrl').textContent = cleanUrl;
  $('copyCleanBtn').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(cleanUrl); toast('تم نسخ رابط الالتقاط ✓'); }
    catch (e) { window.prompt('انسخ الرابط:', cleanUrl); }
  });

  pollStatus();
  setInterval(pollStatus, 3000);
})();
