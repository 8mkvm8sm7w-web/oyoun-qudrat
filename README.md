# OYOUN — BEYOND LEARNING | عيون للقدرات (v10.0.0)

منصة محلية-أولًا (Local-First RTL PWA) للاستعداد لاختبار القدرات العامة (كمي ولفظي)، قابلة للنشر على GitHub Pages.

## النشر
1. ارفع جميع محتويات الحزمة إلى جذر الفرع المنشور (`main` أو `gh-pages`).
2. احتفظ بملف `.nojekyll`.
3. يستخدم Service Worker اسم الكاش `oyoun-shell-v10.0.0` ويحذف إصدارات `oyoun-shell-*` الأقدم تلقائيًا عند التفعيل.
4. الطلب الذي يحتوي `?nocache` يتجاوز قراءة الكاش والكتابة إليه.

## نطاق الإصدار
- البنك الكمي: 1,272 سؤالًا، والبنك اللفظي: 1,172 سؤالًا (مطابقة بايتًا ببايت لنسخة v9.4.1/v9.4.2 الأصلية).
- الأسئلة الستة المعتمدة للعزل (`Quant: 3, 126, 573, 1068` | `Verbal: 255, 556`) مستبعدة من التشغيل والنتائج ولا يمكن تعطيل عزلها من الواجهة.
- التحصيلي والاختبارات الأخرى معطّلة في هذا الإصدار.
- لا يتضمن الإصدار ميزات تعليمية جديدة.

## اختبارات قابلة لإعادة التشغيل
اختبارات Node (18+):
```bash
node qa/test_quarantine.js
node qa/test_sw.js
```

اختبارات المتصفح الحقيقي (Chromium + Selenium + Python 3):
```bash
python3 qa/test_browser_e2e.py . ./qa_out 8773
python3 qa/test_security.py . ./qa_out 8775
python3 qa/test_storage.py . ./qa_out 8776
python3 qa/test_pwa_sw.py . ./qa_out 8777
python3 qa/test_mobile_nav.py . ./qa_out ./qa_out 8793
python3 qa/test_analytics_v95.py . ./qa_out ./qa_out 8796
python3 qa/test_adaptive_planner.py . ./qa_out ./qa_out 8797
python3 qa/test_five_systems.py . ./qa_out ./qa_out 8799
```

**Build ID:** `OYOUN-10.0.0-20261217`

- `psychometrics-engine.js` — محرك القياس النفسي والإحصائي ومحاكاة الـ 40 طالبًا افتراضيًا (v10.0.0).

- `oyoun-core.js` — طبقة OYOUN Intelligence Core الموحّدة وبصمة السؤال ومنحنيات ICC/TIF (v10.0.0).
- `oyoun-learning-intel.js` — خريطة ترابط المهارات، تشخيص الأخطاء، التحقق من الإتقان، التنبؤ بالنسيان، وتطور القدرة.
- `oyoun-testing-twin.js` — CAT 2.0، مختبر جودة الاختبارات، التوأم الرقمي، ربط التخطيط، وBenchmark Lab.
- `oyoun-v10-ui.js` — واجهة مركز الذكاء `#/intelligence`.
