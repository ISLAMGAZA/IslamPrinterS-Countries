/* لوحة تحكم الويب — Islam Printer S + Countries (نسخة النشر) */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  /* قاعدة الجسر: نسبية عند التقديم من الجسر نفسه، ومطلقة عند فتح الصفحة كملف مباشر */
  var BASE = (location.protocol === 'http:' || location.protocol === 'https:') ? '' : 'http://localhost:8080';

  /* ---------- الحالة (الجسر + تيك توك + الاسم المحفوظ) ---------- */
  var bridgePill = $('bridgePill'), ttPill = $('ttPill'), userInput = $('ttUser'), userHint = $('userHint');
  function setPill(el, state) {
    if (!el) return;
    el.classList.toggle('ok', state === 'ok');
    el.classList.toggle('bad', state === 'bad');
  }
  async function pollStatus() {
    try {
      var r = await fetch(BASE + '/api/status', { cache: 'no-store' });
      if (!r.ok) throw new Error('status ' + r.status);
      var s = await r.json();
      setPill(bridgePill, 'ok');
      var tt = (s && s.tiktok) || {};
      setPill(ttPill, tt.connected ? 'ok' : 'bad');
      var saved = (s.settings && s.settings.tiktokUser) || tt.user || '';
      if (saved && document.activeElement !== userInput) userInput.value = saved;
      if (userHint) {
        var msg;
        if (tt.connected) {
          msg = 'متصل الآن ببث @' + (tt.user || saved) + ' — الأحداث تصل للعرض مباشرة. ';
        } else if (tt.connecting) {
          msg = 'جارٍ الاتصال بالبث… ';
        } else if (tt.error && /isn't online|not online|offline/i.test(tt.error)) {
          msg = 'الحساب @' + (tt.user || saved) + ' ليس مباشرًا الآن — الجسر يحاول تلقائيًا كل ثوانٍ وسيتصل لحظة بدء البث (لا حاجة لإعادة شيء). Account is not live yet — the bridge retries automatically and connects the moment you go live. ';
        } else if (tt.error) {
          msg = 'خطأ الاتصال: ' + tt.error + ' — ';
        } else if (saved) {
          msg = 'الاسم محفوظ (@' + saved + ') — عندما تبدأ البث سيتصل الجسر تلقائيًا. ';
        } else {
          msg = 'اكتب اسم مستخدم تيك توك ثم اضغط اتصال. ';
        }
        userHint.firstChild.textContent = msg;
      }
    } catch (e) {
      setPill(bridgePill, 'bad');
      setPill(ttPill, 'bad');
    }
  }
  setInterval(pollStatus, 3000);
  pollStatus();

  /* ---------- اسم المستخدم: حفظ واتصال ---------- */
  var userForm = $('userForm');
  if (userForm) userForm.addEventListener('submit', async function (ev) {
    ev.preventDefault();
    var u = (userInput.value || '').trim().replace(/^@/, '');
    try {
      await fetch(BASE + '/api/tiktok/connect', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ user: u }),
      });
    } catch (e) { /* تظهر الحالة في الجولة التالية */ }
    setTimeout(pollStatus, 700);
  });
  var discBtn = $('disconnectBtn');
  if (discBtn) discBtn.addEventListener('click', async function () {
    try { await fetch(BASE + '/api/tiktok/disconnect', { method: 'POST' }); } catch (e) {}
    setTimeout(pollStatus, 700);
  });

  /* ---------- بث الأوامر: للجسر (SSE يصل للتطبيقات والمتصفحات) + لنفس المتصفح ---------- */
  function broadcast(cmd, value) {
    var v = (value === undefined ? true : value);
    try {
      localStorage.setItem('islam-control-cmd', JSON.stringify({ cmd: cmd, value: v, ts: Date.now() }));
    } catch (e) { /* ignore */ }
    try {
      fetch(BASE + '/api/control', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ cmd: cmd, value: v }),
      });
    } catch (e) { /* ignore */ }
  }
  var dotBtns = Array.prototype.slice.call(document.querySelectorAll('.dot-btn'));
  dotBtns.forEach(function (b) {
    b.addEventListener('click', function () {
      dotBtns.forEach(function (x) { x.classList.toggle('active', x === b); });
      broadcast('theme', b.getAttribute('data-theme'));
    });
  });
  function wireToggle(id, cmd) {
    var el = $(id);
    if (!el) return;
    var on = false;
    el.addEventListener('click', function () {
      on = !on;
      el.classList.toggle('on', on);
      broadcast(cmd, on);
    });
  }
  wireToggle('liveToggleBtn', 'live');
  wireToggle('simToggleBtn', 'simulate');
  var testBtn = $('testBtn');
  if (testBtn) testBtn.addEventListener('click', function () { broadcast('testNow', true); });
  var resetBtn = $('resetBtn');
  if (resetBtn) resetBtn.addEventListener('click', function () { broadcast('resetBoard', true); });

  /* ---------- المعاينة الحية ---------- */
  var stage = $('previewStage'), frame = $('previewFrame');
  function fitPreview() {
    if (!stage || !frame) return;
    var scale = stage.clientWidth / 1080;
    frame.style.transform = 'scale(' + scale + ')';
  }
  if (window.ResizeObserver && stage) new ResizeObserver(fitPreview).observe(stage);
  window.addEventListener('resize', fitPreview);
  fitPreview();

  /* فتح الصفحة كملف مباشر (file://): الروابط والمعاينة تذهب للجسر المحلي */
  if (location.protocol === 'file:') {
    if (frame) frame.src = BASE + '/printerS?debug=1';
    document.querySelectorAll('a[href^="/"]').forEach(function (a) { a.href = BASE + a.getAttribute('href'); });
  }

  var previewKind = 'printer';
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab[data-preview]'));
  tabs.forEach(function (t) {
    t.addEventListener('click', function () {
      previewKind = t.getAttribute('data-preview');
      tabs.forEach(function (x) { x.classList.toggle('on', x === t); });
      frame.src = previewKind === 'countries' ? BASE + '/countries?debug=1' : BASE + '/printerS?debug=1';
    });
  });
  function frameDebug() {
    try {
      var w = frame.contentWindow;
      return previewKind === 'countries' ? (w.__countriesDebug || null) : (w.__printerDebug || null);
    } catch (e) { return null; }
  }
  var pvTest = $('pvTestBtn'), pvReset = $('pvResetBtn');
  if (pvTest) pvTest.addEventListener('click', function () {
    var d = frameDebug();
    if (d && d.testNow) d.testNow();
    else if (d && d.simulateNow) d.simulateNow();
  });
  if (pvReset) pvReset.addEventListener('click', function () {
    var d = frameDebug();
    if (d && d.resetBoard) d.resetBoard();
  });
})();
