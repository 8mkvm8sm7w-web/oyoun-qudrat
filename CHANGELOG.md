# سجل التغييرات — OYOUN

## v9.4.1 (OYOUN-9.4.1-20261217)
- **Quarantine (Owner Decision):** Added reversible `window.OYOUN_QUARANTINE` registry excluding 6 conflicting items (`quant`: idx 3, 126, 573, 1068; `verbal`: idx 255, 556) from exams, training, FSRS, review, scoring & predictions without modifying bank files.
- **Security (17 patches):** URL scheme guard in `oyResolveImg`, strict numeric + `esc()` guard for `?oyc=` challenge data, escaped `q.img`/`x.img`/`last.id`/`q.id`/`r.id`/`it.id`/`prefs.examDate`/custom section names, unified `esc()` single-quote escaping, zero `window.open(` / `document.write(` / `eval(` / `new Function(`.
- **Lightbox Fix (carried from v9.3.2):** Unified `window.oyOpenLightbox` with visible `✕ إغلاق` button (`44px+`), backdrop click, `Esc`, and browser Back (`popstate`).
- **Storage (13 patches):** Wrapped remaining unprotected `localStorage.getItem` reads and `exp()` loop, hardened backup/restore & migration paths.
- **UX / A11y / Print (6 patches):** Raised `<44px` touch targets under `@media (pointer: coarse), (max-width: 720px)`, strengthened `@media print`, added `aria-hidden` & RTL/theme parity fixes.
- **Images (12 patches):** Added graceful `onerror` fallback and lazy-loading coverage across image render paths.
- **PWA / SW (5 patches):** Bumped `CACHE_NAME` to `oyoun-shell-v9.4.1` with atomic `cache: 'reload'` install and clean old-cache eviction.
- **Total merged:** 82 patches applied, 0 skipped.

## v9.4.2 (OYOUN-9.4.2-20261217-R2)
- **PWA cache-bypass correction:** Requests containing `?nocache` bypass cache reads and writes for HTML and static assets.
- **Quarantine hardening:** Runtime disabling of the six owner-designated quarantined items is no longer exposed; restoration requires a reviewed release.
- **Scope correction:** Tahsili and other-test sections are explicitly disabled in the shipped build, consistent with the current release scope.
- **Release metadata:** Service Worker cache identifier is `oyoun-shell-v9.4.2`.
- **Verification:** Added repeatable Node QA scripts for quarantine coverage and Service Worker cache behavior. Source-bank files remain byte-identical to v9.4.1.
- **Limitations:** A live browser interaction test and complete visual matching review of all 127 diagram questions remain unverified.

## v9.4.3 (OYOUN-9.4.3-20261217)
- **Security (8 targeted innerHTML/img patches):** Eliminated 20 live XSS executions across `#/`, `#/more`, `#/dashboard`, and `#/student-dashboard` caused by unescaped numeric/profile/history fields restored from `localStorage` or backup payloads (`st.lastTest.score`, `prefs.dailyGoal`, `prefs.weeklyGoal`, `prof.weeklyGoalDays`, `prof.targetScore`); added `oyIsSafeImgUrl()` URL scheme guards to remaining image render paths (`L4017`, `L8401`).
- **UI Bug Fix (`G()` gamification state):** Normalized partial `qv2.game` objects in `G()` (`L4288`) to fix visible `المستوى NaN` and `undefined نقطة` on the homepage for fresh profiles.
- **Zero Console/Network Errors:** Added `<link rel="icon" type="image/png" href="icon-192.png">` to eliminate `404 /favicon.ico` console and network errors.
- **PWA / Service Worker:** Bumped `CACHE_NAME` to `oyoun-shell-v9.4.3` so existing installations cleanly evict `oyoun-shell-v9.4.2` without version mixing.
- **Real-Browser Verification (Chromium 156):** Completed full E2E student journey (28/28), Security untrusted-input suite (4/4), Storage & QuotaExceededError rollback suite (7/7), PWA/SW offline & update suite (6/6), and visual inspection of all 127 `requires_diagram` images via 8 labeled Contact Sheets. Source banks remain byte-identical to v9.4.1/v9.4.2.

## v9.4.4 (OYOUN-9.4.4-20261217)
- **Mobile Bottom Navigation Fix (Root Cause):** Excluded `#oy8-bnav` from legacy `body.oy3 > nav:not(#oy3-top)` rule (`L398`, specificity `(1,1,2) !important`) which was hiding `<nav id="oy8-bnav">` on all mobile viewports (`< 960px`); strengthened `@media (max-width: 959px)` and `@media (min-width: 960px)` selectors so desktop sidebar remains unchanged while mobile bottom bar renders cleanly at `bottom: 0`.
- **Mobile Safe Area, Touch Targets & Content Clearance:** Added `calc(8px + env(safe-area-inset-bottom, 0px))` safe-area padding, `48px+` touch targets, gold top active indicator + `aria-current="page"`, expanded route matching for `#/exam`, `#/exam-result`, `#/session`, `#/verbal`, `#/errors`, `108px` bottom page clearance, `scroll-margin-bottom: 112px` for inputs, and compact height for landscape/virtual-keyboard viewports (`max-height: 460px`).
- **Quick Resume ("أكمل من حيث توقفت"):** Enhanced the existing homepage primary action to resume saved sessions or return directly to the student's last worked section (`الكمي` / `اللفظي`) without starting an exam automatically or mutating progress.
- **PWA Offline Status Pill:** Added a subtle, non-intrusive offline indicator pill (`.oy8-offline-bar`) shown only when `navigator.onLine === false` with automatic top clearance.
- **PWA / Service Worker:** Bumped `CACHE_NAME` to `oyoun-shell-v9.4.4`.
- **Verification (Chromium 156):** `test_mobile_nav.py` (12/12 across 390×844, 375×812, 430×932, 360×800, 844×390, 390×420, Desktop 1280×900), `test_browser_e2e.py` (28/28), `test_security.py` (4/4), `test_storage.py` (7/7), `test_pwa_sw.py` (6/6), `test_quarantine.js` (PASS), `test_sw.js` (PASS). Source banks remain byte-identical to v9.4.1/v9.4.2/v9.4.3.

## v9.5.0 (OYOUN-9.5.0-20261217)
- **Modular Analytics & Native SVG Charts (`window.OyAnalytics` + `window.OyCharts`):** Added a clean, zero-dependency analytics calculation layer and reusable native SVG chart library with responsive `viewBox`, RTL Arabic labels, automatic Dark/Light theme adaptation, interactive hover/tap Tooltips, `prefers-reduced-motion` support, and strict `OYOUN_QUARANTINE` filtering.
- **Next-Gen Results Screen (`#/exam-result`, `#/result/:id`, `#/full-mock-result`):**
  - Tabbed answer distribution (`Donut`, `Horizontal Bars`, `Stacked Bar`, `Question Timeline`).
  - Skill Heatmap with explicit sample-size indicator when `n < 3`.
  - Per-question Time Distribution Bar Chart with attempt-relative average line & breakdown.
  - Attempt Trend Line Chart + interactive **Two-Attempt Comparator** with comparability/fairness notice (section, question count, test mode).
  - Printable/PDF Report Header with report & attempt dates.
- **Enhanced Student Dashboard (`#/dashboard`, `#/student-dashboard`):** Added Quick Resume card (`أكمل من حيث توقفت` + due FSRS count), separate Quant vs Verbal trend lines, interactive Two-Attempt Comparator, encouraging non-punitive 30-day Activity Calendar, and verified Real-Data Achievements Hub (6 milestones with earned dates & progress).
- **Mistake Notebook Analytics (`#/errors`):** Added Error Distribution by Skill bar chart and repeated-error count without mutating FSRS or creating fake attempts.
- **Legacy Null-Safety Fix (`viewResult`):** Guarded `r.skills || {}` and `r.sections || {}` (`L3029`, `L3045`, `L3047`, `L3049`) so minimal/legacy history records never throw `TypeError`.
- **PWA / Service Worker:** Bumped `CACHE_NAME` to `oyoun-shell-v9.5.0`.
- **Verification (Chromium 156 — 8 Suites, 0 Console/Network Errors):** `test_analytics_v95.py` (11/11), `test_mobile_nav.py` (12/12), `test_browser_e2e.py` (28/28), `test_security.py` (4/4), `test_storage.py` (7/7), `test_pwa_sw.py` (6/6), `test_quarantine.js` (PASS), `test_sw.js` (PASS). Source banks remain byte-identical to v9.4.1/v9.4.2/v9.4.3/v9.4.4.
