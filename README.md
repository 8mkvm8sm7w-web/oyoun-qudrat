# OYOUN — BEYOND LEARNING | عيون للقدرات (v9.5.0)

منصة محلية-أولًا (Local-First RTL PWA) للاستعداد لاختبار القدرات العامة (كمي ولفظي)، قابلة للنشر على GitHub Pages.

## النشر
1. ارفع جميع محتويات الحزمة إلى جذر الفرع المنشور (`main` أو `gh-pages`).
2. احتفظ بملف `.nojekyll`.
3. يستخدم Service Worker اسم الكاش `oyoun-shell-v9.5.0` ويحذف إصدارات `oyoun-shell-*` الأقدم تلقائيًا عند التفعيل.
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
```

**Build ID:** `OYOUN-9.5.0-20261217`
