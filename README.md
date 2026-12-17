# OYOUN 9.3 — Full Agent-Led Repair, Rebuild & Quality Elevation

منصة تعليمية تكيّفية للقدرات (الكمي واللفظي) تعمل محليًا بالكامل (PWA) وجاهزة للنشر عبر GitHub Pages.

## أبرز إصلاحات الإصدار v9.3 (22 / 22 رقعة برمجية مطبّقة من الوكلاء)
- **إصلاح P0 في الاختبارات (`Agent 3` — 6 رقع):** تحويل `startRealSession` إلى العقد الحقيقي `CAT.newSession(...)` بدل `CAT.start` غير الموجودة، وتمرير وتطبيق جميع خيارات `openPreExamModal` (العدد، الصعوبة، المؤقت، النمط)، وحماية مؤقت السؤال.
- **إصلاح أنظمة التعلم (`Agent 2` — 10 رقع):** إزالة ازدواج العد في `FSRS` / `__oy1.reviewNow`، تقوية `OyAnalysis` و`BKT`، إصلاح حساب `stale` مع التواريخ بصيغة ISO، وإصلاح استرجاع `skill/sec` عبر `CAT.byId` داخل `summarizeAttempt` و`collectSkillMap`.
- **الأمان والتخزين (`Agent 11` — 6 رقع):** منع `OySync.importCode` من ابتلاع الأخطاء وإرجاع نتيجة مهيكلة، وتأمين `Store.resetAll` وحماية `localStorage` من `QuotaExceededError` والبيانات التالفة.
- **تحديث الكاش:** `oyoun-shell-v9.3.0`.
