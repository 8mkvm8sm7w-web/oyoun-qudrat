# OYOUN v9.3.1 — Final Integration & Quality Release

منصة تعليمية تكيّفية للقدرات العامة (الكمي واللفظي) تعمل محليًا بالكامل (PWA) وجاهزة للنشر على GitHub Pages.

## إصدار `v9.3.1`
- تحويل `icon-192.png` و`icon-512.png` من JPEG مموه بامتداد `.png` إلى **ملفات PNG حقيقية** (`89504e47`) مطابقة لـ `manifest.webmanifest`.
- رفع `sw.js` إلى `oyoun-shell-v9.3.1`.
- توثيق تعارض بنك اللفظي المؤكد بين `idx=255` (`الأعم`) و`idx=556` (`أخف`) دون تعديل أي مفتاح تلقائيًا.
- الاحتفاظ الكامل بجميع الرقع البرمجية الـ **22/22** المطبقة في `v9.3` (`FSRS`, `BKT`, `OyAnalysis`, `Oy9Intel`, `CAT.newSession`, `openPreExamModal`, `OySync.importCode`, `Store.resetAll`).
- تشغيل 5 تقارير تدقيق مستقلة جديدة لـ `v9.3.1` (البنية، اللفظي، WCAG، الأمان، وبوابة الجودة).

## التشغيل على GitHub Pages
فك الضغط عن `OYOUN-v9.3.1-github.zip` وارفع جميع الملفات في جذر الفرع `main` (مع **Replace**)، ثم اعمل تحديثًا قويًا (`Ctrl+Shift+R`).
