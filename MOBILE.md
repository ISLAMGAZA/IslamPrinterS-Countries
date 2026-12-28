# البث من الموبايل فقط — Mobile-Only Streaming

طريقتان لتشغيل العرضين (Printer S + لوحة الدول) **بدون كمبيوتر** — اختر ما يناسب هاتفك:

Two ways to run both overlays **without a PC** — pick what fits your phone:

| | الطريقة ١: Termux على نفس الهاتف | الطريقة ٢: سيرفر سحابي مجاني + شاشة الهاتف |
|---|---|---|
| **Method 1: Termux on the same phone** | **Method 2: Free cloud server + phone screen** |
| الجهاز | أندرويد فقط | أندرويد وآيفون |
| Device | Android only | Android & iPhone |
| السيرفر | على الهاتف نفسه (Termux) | Render (مجاني) / أي VPS |
| Server | On the phone itself (Termux) | Render (free) / any VPS |
| البث | شاشة الهاتف ← تيك توك | شاشة الهاتف ← تيك توك |
| Stream | Phone screen → TikTok | Phone screen → TikTok |
| التكلفة | مجانًا تمامًا | مجانًا (خطة Render المجانية) |
| Cost | Completely free | Free (Render free plan) |

---

## الطريقة ١ — أندرويد: كل شيء على الهاتف نفسه (Termux)

### الخطوات
1. ثبّت **Termux** من F-Droid (تجنّب نسخة Play Store القديمة): <https://f-droid.org>
2. نزّل حزمة الإصدار المضغوطة من صفحة Releases في GitHub إلى مجلد التنزيلات بالهاتف.
3. في Termux نفّذ:
   ```bash
   termux-setup-storage
   cd ~/storage/downloads
   unzip IslamPrinterS-Countries-v1.1.0.zip
   cd IslamPrinterS-Countries
   bash mobile/termux/install-termux.sh
   ```
   ![Terminal example](images/termux-terminal.png)
   <sub>شكل توضيحي لمخرجات الطرفية عند التثبيت / Illustrative terminal output during install.</sub>
4. شغّل الجسر:
   ```bash
   bash mobile/termux/start-termux.sh
   ```
5. افتح متصفح الهاتف على `http://localhost:8080/control` واكتب **اسم مستخدم تيك توك** واضغط اتصال.
6. افتح العرض بملء الشاشة: `http://localhost:8080/countries` (أو `/printerS`) — فعّل «ملء الشاشة» من قائمة المتصفح إن وُجد.
7. من تطبيق تيك توك ابدأ بثًا واختر **بث شاشة الهاتف (Mobile Gaming / Screen Capture)** وشارك شاشة المتصفح.
8. لإيقاف الجسر: عد إلى Termux واضغط `Ctrl+C`.

### إعدادات مهمة على أندرويد
- استثنِ Termux من توفير البطارية: **الإعدادات ← التطبيقات ← Termux ← البطارية ← غير مقيد (Unrestricted)**
- أبقِ الهاتف موصولًا بالشاحن أثناء البث الطويل (السيرفر + المتصفح + ترميز الشاشة يستهلكون الطاقة والحرارة)
- فعّل **عدم الإزعاج (Do Not Disturb)** حتى لا تقطع الإشعارات والمكالمات البث
- لا تغلق شاشة الهاتف أثناء البث — الشاشة هي مصدر البث نفسه

![Countries overlay on a phone screen](images/mobile-countries.png)
<sub>العرض على شاشة هاتف (بعد ضغطة «تيست الدول») / The overlay on a phone screen (after pressing Test).</sub>

---

## الطريقة ٢ — سيرفر سحابي مجاني + شاشة الهاتف (أندرويد وآيفون)

### الخطوات
1. أنشئ حسابًا مجانيًا على **Render**: <https://render.com>
2. من لوحة التحكم: **New ← Blueprint** واربط مستودع GitHub هذا (`IslamPrinterS-Countries`) — ملف `render.yaml` الجاهز في جذر المشروع سيُنشئ الخدمة تلقائيًا.
   - بديلًا عن ذلك (خدمة ويب يدوية): Build Command ‏`cd bridge && npm install --no-audit --no-fund` — Start Command ‏`cd bridge && node server.js`
3. في متغيرات البيئة (Environment) عيّن **`TIKTOK_USER`** على اسم مستخدم تيك توك الخاص بك (بدون `@`). (المنفذ `PORT` يُضبط تلقائيًا من Render.)
4. انتظر اكتمال النشر وأنسخ رابط الخدمة، مثال: `https://islam-printers-bridge.onrender.com`
5. على الهاتف افتح الرابط بملء الشاشة في المتصفح:
   - لوحة الدول: `https://…onrender.com/countries?clean=1&live=1`
   - الطابعة الخاصة: `https://…onrender.com/printerS?clean=1&live=1`
6. ابدأ بثًا في تيك توك بمشاركة شاشة الهاتف (Mobile Gaming / Screen Capture) تمامًا كما في الطريقة الأولى.

### ملاحظات الخطة المجانية
- خدمة Render المجانية «تنام» بعد ~٥٥ دقيقة من الخمول؛ أول طلب بعد النوم يأخذ ~٣٠–٦٠ ثانية للإيقاظ. لتقليل ذلك فعّل **خدمة Ping مجانية** (مثل UptimeRobot) تنادي `https://…/api/status` كل ٥ دقائق.
- نظام ملفات الخادم مؤقت: الاسم المحفوظ من صفحة التحكم قد يُفقد عند إعادة النشر — لهذا الأفضل ضبط `TIKTOK_USER` في متغيرات البيئة (يبقى دائمًا).
- بدائل مجانية/رخيصة أخرى بنفس الخطوات: Railway (تجربة مجانية)، Fly.io، أو أي VPS صغير — المهم تشغيل `node bridge/server.js` بمتغير بيئة `PORT` و`TIKTOK_USER`.

![Control panel on a phone](images/mobile-control.png)
<sub>صفحة التحكم الويب على الهاتف / The web control panel on a phone.</sub>

---

## الصوت (تشغيل القرآن وغيره) — Audio

- بث شاشة الهاتف ينقل الصورة، ويُلتقط الصوت من **ميكروفون الهاتف**. الطريقة النظيفة والمعتادة: شغّل التلاوة من **سماعة قريبة من الهاتف** (أو من الهاتف نفسه بصوت مسموع) بميزان منخفض تحت صوتك.
- فعّل «عدم الإزعاج»، وأغلق أي تطبيق يصدر أصواتًا مفاجئة.
- ملحوظة حقوق: بعض التسجيلات التجارية تُكتم في إعادة المشاهدة (VOD) — اختر تلاوات مفتوحة الترخيص أو من مصادر رسمية مأذونة.
- على الكمبيوتر (LIVE Studio) يمكنك إضافة مصدر صوت مستقل بجودة أعلى — هذا هو الخيار الأفضل للبث الطويل.

The screen share carries the picture; audio is picked up by the phone **microphone**. The normal, open way: play the recitation from a speaker close to the phone at a moderate level under your voice. License note: some commercial recordings get muted in VOD replays — prefer openly licensed/official recitations.

---

## استكشاف الأخطاء — Troubleshooting

| المشكلة | الحل |
|---|---|
| Termux توقف أثناء البث | استثنِه من توفير البطارية وأبقِ الشاشة مفتوحة والهاتف بالشاحن |
| `localhost:8080` لا يفتح في Termux | تأكد أن `start-termux.sh` شغال في نافذة Termux ولم تُغلقها |
| أحداث تيك توك لا تصل (سحابة) | تحقق من `TIKTOK_USER` ومن أن الخدمة مستيقظة (افتح `/api/status` مرة) |
| الأعلام رموز (EG) بدل صور | لا إنترنت على الجهاز المعروض — الأعلام تُجلب من FlagCDN |
| الصفحة صغيرة على الشاشة | طبيعي: العرض مصمم 1080×1920 ويُصغّر لعرض الهاتف كاملًا |
| آيفون: لا خيار بث شاشة | حدّث تيك توك وتأكد من تفعيل البث من الألعاب/الشاشة في إعدادات حسابك |
