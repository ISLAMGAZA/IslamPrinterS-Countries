# Islam Printer S + مجرة المتفاعلين — Islam Printer S & Galaxy

عرضان عموديان (1080×1920) لبث تيك توك المباشر يشتغلان من جهازك: الطابعة تطبع أحداث البث (تعليقات/هدايا/متابعات) كبطاقات حية مع صندوق أرورا للدعاء الخاص وثيمات متعددة، ومجرّة المتفاعلين تعرض **الأشخاص الأكثر تفاعلًا** بصورهم الدائرة بالخلفية وأسماءهم عائمة بلا صناديق ولا أعلام.

Two vertical (1080×1920) TikTok LIVE overlays running locally on your PC: **Printer S** prints stream events (comments/gifts/follows) as live cards with a special-dua aurora strip and themes, and **Galaxy** shows the most-interactive **people** as a rotating photo galaxy in the background (no list boxes, no flags).

## الدعم — Support ☕

هذا العمل **مجاني بالكامل وبلا أي حقوق نشر — للجميع**، تُشاركه وتعدّله وتنشره كما تشاء.
إن أعجبك العمل وانتفعـتَ به، يمكنك دعم استمراره وتطويره باختيارك الكريم عبر Ko-fi (لا يوجد أي مقابل أو التزام):

**<https://ko-fi.com/islamjamel>**

This project is **completely free with no copyright — for everyone**. If it benefited you, you may kindly support its continuation via Ko-fi (entirely optional): **<https://ko-fi.com/islamjamel>**

![Printer S](images/printerS.png)
![Countries board](images/countries-board.png)

---

## العربية — الإعداد خطوة بخطوة

### المتطلبات
- ويندوز + **Node.js (إصدار LTS)** من <https://nodejs.org>
- متصفح Chrome أو Edge (للمعاينة)، وحساب تيك توك تبث منه مباشرة
- اتصال إنترنت (لصور أعلام الدول وملفات البروفايل)

### التشغيل (أسهل طريقة)
1. فكّ ضغط المجلد أي مكان (مثال: `C:\IslamPrinterS-Countries`) — **لا يوجد أي اسم مستخدم مضبوط مسبقًا**، الحقل فارغ لك.
2. شغّل **`START.bat`** — عند أول مرة يثبّت تبعيات الجسر تلقائيًا (`npm install`) ثم يفتح لوحة التحكم: <http://localhost:8080/control>
3. في لوحة التحكم اكتب **اسم مستخدم تيك توك الخاص بك** (بدون `@`) واضغط **اتصال**. سيُحفظ محليًا في `bridge/bridge-settings.json` ويتصل تلقائيًا في كل تشغيل قادم. (يمكنك أيضًا كتابة `"tiktokUser": "your_name"` في ذلك الملف يدويًا.)
4. ابدأ البث من تيك توك، ثم أضف العرض في أداة البث (الخطوة التالية).

### إضافة العرض إلى البث (على الكمبيوتر — جودة أصلية)
**الطريقة الموصى بها — تطبيقات سطح المكتب (جودة كاملة بلا ضغط متصفح):**
1. شغّل **`IslamCountries.exe`** أو **`IslamPrinterS.exe`** (الجاهزان في جذر الحزمة، أو ابنِهما من `apps/`) — يفتح مباشرة **بوضع الالتقاط**: نافذة **1080×1920** كاملة الدقة بلا شريط عنوان، جاهزة للالتقاط.
   - في **وضع الالتقاط الافتراضي أدوات التحكم مخفية أصلًا** عن النافذة الملتقطة (لا تظهر للبث أبدًا) وتتحكم بها من **صفحة التحكم الويب** (`/control`) التي تصل أوامرها للتطبيق عبر الجسر. (وسيط `--clean` اختياري لمن يريد إخفاءها أيضًا في المعاينة.)
   - للمعاينة المصغّرة بأزرار ظاهرة أمامك: شغّله بـ `--preview` (الأزرار تبقى مرئية لك في نافذة المعاينة غير الملتقطة).
2. في TikTok LIVE Studio أو OBS أضف **Window Capture (التقاط نافذة)** واختر نافذة التطبيق — ستحصل على صورة الأصل بكسل-بكسل، بينما مصدر المتصفح يُصغّر الصورة ويضغطها فتضعف الجودة.

**بديل أسرع — مصدر متصفح (Browser Source) في LIVE Studio/OBS:**
- أضف مصدر متصفح جديدًا بالمقاس **1080×1920** واكتب أحد الرابطين:
  - الطابعة الخاصة: `http://localhost:8080/printerS?clean=1&live=1`
  - لوحة الدول: `http://localhost:8080/countries?clean=1&live=1`
- روابط `?clean=1` تخفي أزرار التحكم عن المشاهدين، و`live=1` تفعّل **الوضع المباشر** (استجابة فورية بلا انتظار طابور).

**بدون كمبيوتر — من الموبايل فقط:** طريقتان كاملتان بالصور في دليل [`MOBILE.md`](MOBILE.md):
١) أندرويد: كل شيء على الهاتف نفسه عبر Termux (بلا أي سيرفر) — `mobile/termux/install-termux.sh`
٢) أي هاتف (أندرويد/آيفون): سيرفر سحابي مجاني (Render عبر `render.yaml`) + صفحة بكامل الشاشة + بث الشاشة

### التحكم أثناء البث وبعده
في كل نافذة عرض أزرار ظاهرة أسفل اليسار (تختفي مع `?clean=1`):
- **نقاط الثيمات الخمس** + زر **تبديل الثيمات** (تبديل تلقائي بطيء) — يُحفظ اختيارك لكل عرض على حدة
- **⚡ الوضع المباشر**، **▶ محاكاة الأحداث** (تجربة كاملة بلا بث)
- في لوحة الدول فقط: **🧪 تيست الدول** (جولة كاملة: تعليقات دول + هدية + لايكات) و**🏳️ تصفير الدول**

**لوحة التحكم الويب** (`/control`) تتحكم بجميع العروض المتصلة بالجسر — تطبيقات سطح المكتب والمتصفحات معًا (ثيمات/مباشر/محاكاة/تيست/تصفير عبر الجسر)، وتعرض حالة الجسر واتصال تيك توك (بما فيه سبب عدم الاتصال عند غياب البث)، وفيها معاينة حية للعرضين. أزرار العرض نفسه تختفي في البث النظيف، وتبقى ظاهرة أمامك فقط في المعاينة أو مع `presenter=1` على رابط لا يُبث.

### كيف تعمل مجرة المتفاعلين وترتيب الأشخاص؟
- **أي حدث** من أي متفاعل (تعليق/هدية/لايك/متابعة/مشاركة/دخول) يُدخل **صورته** في المجرة ويرفع رصيده الشخصي
- النقاط الشخصية: تعليق **٥** (بتهدئة ٢٠ ثانية ضد التكرار)، متابعة **٨**، مشاركة **١٠**، لايك **نقطة كل ٥**، وهدية **ألماساتها ×٢**
- **لا قائمة ولا صناديق بعد الآن**: الترتيب كله داخل المجرة — صورتك تتسلق بمدارك كلما تفاعلتَ أكثر، والثلاثة الأوائل تُعرض أسماؤهم **فوق صورهم** بحلقات ذهبية/فضية/برونزية، والأول 👑 في المنتصف الأكبر الأوضح
- **مجرة صور واحدة** يمين الشاشة بصور أكبر (حتى ٢٤ متفاعلًا) حول نواة عليها رمز **ﷺ**، بتشكيلات هندسية متجددة في مكانها: مدار متنفس، حلقة، شبكة معينة، نجمة خماسية، أذرع حلزونية، و**أعلام تُصنع بالصور الملوّنة** (فلسطين ومصر) و**الربعة الإسلامية** و**قلب** و**هلال** و**زهرة لوتس** — بتباعد مريح بين الصور
- المجرة لا تنزل للأسفل أبدًا: تبقى يمينًا في مكانها وتتنوع تشكيلاتها الهندسية فقط، مع نبضة فورية لصورة كل متفاعل عند حدثه
- صندوق الأرورا يردّ بذكاء على التحيات والصلاة على النبي **بنفس لغة التعليق** عربي/إنجليزي وبصيغ متعددة

### بناء تطبيقات سطح المكتب (الطريقة الموصى بها للكمبيوتر)
من مجلد `apps/printerS-app` أو `apps/countries-app` شغّل في PowerShell:
```powershell
powershell -ExecutionPolicy Bypass -File .\build.ps1
```
ينتج `IslamPrinterS.exe` / `IslamCountries.exe` في جذر المجلد مع اختصار على سطح المكتب. تحتاج .NET Framework المدمجة في ويندوز (لا حاجة لأي SDK).

### استكشاف الأخطاء
| المشكلة | الحل |
|---|---|
| صفحة بيضاء / لا تعمل الروابط | الجسر غير شغال — شغّل `START.bat` واترك نافذته مفتوحة |
| لا أحداث من تيك توك | تحقق من اسم المستخدم في لوحة التحكم ومن أن البث مباشر فعليًا |
| صور المتفاعلين تظهر حروفًا فقط | طبيعي لمن لا صورة بروفايل له — يظهر حرفه الأول تلقائيًا |
| الأزرار ظاهرة على البث | استخدم رابط `?clean=1` كمصدر متصفح |
| منفذ 8080 مشغول | أغلق أي جسر آخر شغال ثم أعد التشغيل |

---

## English — Setup Guide

### Requirements
- Windows + **Node.js (LTS)** from <https://nodejs.org>
- Chrome or Edge (for preview), a TikTok account you stream from
- Internet connection (country flag images + profile avatars)

### Quick start (easiest way)
1. Unzip the folder anywhere (e.g. `C:\IslamPrinterS-Countries`) — **no username is preset**, the field is empty for you.
2. Run **`START.bat`** — on first run it installs bridge dependencies automatically (`npm install`), then opens the control panel: <http://localhost:8080/control>
3. In the control panel enter **your TikTok username** (without `@`) and press **Connect**. It is saved locally in `bridge/bridge-settings.json` and auto-connects on future launches. (Or edit `"tiktokUser": "your_name"` in that file manually.)
4. Start your TikTok live, then add the overlay in your streaming tool (next step).

### Adding the overlay to your stream
**Recommended — desktop apps (full quality, no browser compression):**
1. Run **`IslamCountries.exe`** or **`IslamPrinterS.exe`** (prebuilt in the package root, or build from `apps/`) — it opens directly in **capture mode**: a full-resolution **1080×1920** window with no title bar, ready to capture.
   - In the **default capture mode the control buttons are already hidden** from the captured window (never shown on stream); operate everything from the **web control panel** (`/control`), whose commands reach the app through the bridge. (`--clean` is optional if you also want them hidden in preview.)
   - For a small preview window with on-screen buttons for yourself: launch with `--preview` (buttons stay visible in that preview window, which you don't capture).
2. In TikTok LIVE Studio or OBS add a **Window Capture** source and pick the app window — you get pixel-perfect source quality, while a browser source downscales and compresses the picture.

**Quicker alternative — Browser Source in LIVE Studio/OBS:**
- Add a new Browser Source sized **1080×1920** with one of:
  - Printer S: `http://localhost:8080/printerS?clean=1&live=1`
  - Countries: `http://localhost:8080/countries?clean=1&live=1`
- `?clean=1` hides control buttons from viewers; `live=1` enables **Live Mode** (instant responses, no queue wait).

**No PC — phone only:** two complete illustrated methods in [`MOBILE.md`](MOBILE.md):
1) Android: everything on the phone itself via Termux (no server) — `mobile/termux/install-termux.sh`
2) Any phone (Android/iPhone): free cloud server (Render via `render.yaml`) + fullscreen page + screen broadcast

### Controls
Every overlay window has on-screen controls at the bottom-left (hidden with `?clean=1`):
- **5 theme dots** + **auto-cycle button** — saved per overlay
- **⚡ Live mode**, **▶ Simulate events** (full demo without going live)
- Countries only: **🧪 Test countries** (full tour) and **🏳️ Reset board**

The **web control panel** (`/control`) shows bridge/TikTok status (including the exact offline reason), remote-controls **all** connected overlays — desktop apps and browsers alike — via the bridge (theme/live/simulate/test/reset), and includes a live preview of both overlays. On-screen overlay buttons stay hidden on clean streams and show only in preview or with `presenter=1` on a non-streamed preview link.

### How the people galaxy & leaderboard work
- **Any event** from any viewer (comment/gift/like/follow/share/join) puts **their photo** into the galaxy and raises their personal score
- Personal points: comment **5** (20s anti-spam cooldown), follow **8**, share **10**, likes **1 per 5**, gifts **diamonds ×2**
- **No list and no boxes anymore**: the ranking lives inside the galaxy — your photo climbs its orbit as you interact more, and the **top 3 show their names above their photos** with gold/silver/bronze rings, the leader 👑 pinned largest at the center
- One **photo galaxy** on the right side with bigger photos (up to 24 interactors) around a core bearing the **ﷺ** ligature, with renewing geometric formations in place: breathing orbit, ring, diamond grid, five-point star, spiral arms, **flags made of tinted photos** (Palestine & Egypt), an **Islamic Rub el Hizb**, a **heart**, a **crescent**, and a **lotus flower** — with comfortable spacing between photos
- The galaxy **never descends**: it stays on the right side and only varies its geometric formations in place, with an instant pulse on the photo of whoever just interacted
- The aurora box replies intelligently to greetings and blessings on the Prophet **in the commenter's own language** (Arabic/English), with varied wordings

### Building the desktop apps (recommended on PC)
From `apps/printerS-app` or `apps/countries-app` run in PowerShell:
```powershell
powershell -ExecutionPolicy Bypass -File .\build.ps1
```
Produces `IslamPrinterS.exe` / `IslamCountries.exe` in the folder root plus a desktop shortcut. Uses Windows' built-in .NET Framework (no SDK needed).

### Troubleshooting
| Problem | Fix |
|---|---|
| Blank page / links don't load | Bridge isn't running — launch `START.bat` and keep its window open |
| No TikTok events | Check your username in the control panel and that you are actually live |
| People show as initials only | Normal for viewers without a profile photo — their initial shows automatically |
| Buttons visible on stream | Use the `?clean=1` URL as your browser source |
| Port 8080 busy | Close any other running bridge, then relaunch |

---

## هيكل الملفات / Structure

```
IslamPrinterS-Countries/
├─ START.bat                  ← شغّل هذا أولًا / Run this first
├─ README.md                  ← هذا الدليل / This guide
├─ bridge/                    ← خادم الجسر (تيك توك ← ويب) / Bridge server (TikTok → web)
│  ├─ server.js  tiktok.js  package.json  bridge-settings.json (username = "" فارغ لك)
├─ MOBILE.md                  ← البث من الموبايل (Termux / سحابة) / Mobile-only streaming guide
├─ render.yaml                ← نشر سحابي مجاني بضغطة / One-click free cloud deploy (Render)
├─ mobile/termux/             ← سكربتات أندرويد Termux / Android scripts
├─ overlay/
│  ├─ printerS.html           ← الطابعة الخاصة / Printer S
│  ├─ galaxypro.html          ← Galaxy Pro (المجرة الاحترافية)
│  ├─ countries.html          ← لوحة الدول / Countries board
│  ├─ control.html            ← لوحة التحكم الويب / Web control panel
│  └─ assets/ (printerS.*, countries.*, control.*, fonts/)
├─ apps/
│  ├─ printerS-app/           ← مصدر IslamPrinterS.exe
│  ├─ countries-app/          ← مصدر IslamCountries.exe
│  └─ galaxypro-app/          ← مصدر IslamGalaxyPro.exe
└─ images/                    ← صور التوثيق / Documentation screenshots
```

![Countries galaxies](images/countries-galaxies.png)
![Ribbon wave mode](images/countries-ribbon.png)
![Palestine flag made of photos](images/countries-flag.png)
![Heart formation around the ﷺ core](images/countries-heart.png)
![Flag train crossing the aurora area](images/countries-snake.png)
![Controls + themes](images/countries-controls.png)
