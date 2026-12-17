## v10.1.0 (2026-12-17) — Full Completion Polish (All 21 Sections)
- Added Live Interactive CAT 2.0 session inside `#/intelligence` (real eligible bank items, live θ ± SE updates, exposure tracking, isolated real-response logging, automatic SE stopping rule).
- Added Targeted Challenges card driven by Student Digital Twin, Forgetting Predictor table (`R(t)` retention & schedule impact), and Item DNA (`subskill`, `cognitive_steps`, `Infit/Outfit`) in `#/psychometrics` Item Inspector.
- Exported full 40x2,438 simulated response matrix (`response_matrix_40x2438_seed202601.json`) and formal mathematical documentation (`EQUATIONS_MODELS_AND_LIMITATIONS_v10.md`).
- Updated Service Worker cache to `oyoun-shell-v10.1.0` and re-verified 14/14 automated QA suites in Chromium 156 + Node.js.

## v10.0.0 (2026-12-17) — Next Generation Intelligence Core
- Completed Phase 0 Engineering Audit & Architectural Map (`ARCHITECTURE_AUDIT_v10.md`).
- Phase A & B (`oyoun-core.js`): Unified `window.OyCore` with Schema Versioning (`10.0.0`) & safe Rollback snapshots, full Item DNA for all 2,438 eligible items (subskills + cognitive steps + provenance), EAP/MAP/MLE estimators, ICC/IIF/TIF curves, exploratory Infit/Outfit fit, and Sensitivity Analysis.
- Phase C (`oyoun-learning-intel.js`): 14-edge Skill Dependency Graph + common root-cause finder, 10-cause Error Intelligence Engine (multi-evidence, single-miss guard), Multi-Dimensional Mastery Verification linked to FSRS without replacing it, Forgetting Predictor, and Ability Growth Tracker separating true improvement from natural noise.
- Phase D, E & F (`oyoun-testing-twin.js`): Multi-criteria CAT 2.0 (info + skill coverage + exposure control + SE stopping rules) parallel to 1PL CAT, Exam Quality Lab (decomposed 0-100 score + TIF + equating caveat), Student Digital Twin with isolated Virtual Clone What-If, Planner Bridge (`What Should I Study Now?` + one-click replan preview/apply/rollback), and `OYOUN Benchmark Lab` (8/8 PASSED, `IMPROVED` vs v9.8.0).
- UI & PWA (`oyoun-v10-ui.js`, `sw.js`): Dedicated `#/intelligence` center (RTL, Dark/Light, Desktop + Mobile 390x844), Service Worker `oyoun-shell-v10.0.0`.
- Verified 14/14 automated QA suites in Chromium 156 + Node.js (0 SEVERE console errors, 0 network errors, byte-identical question banks).

## v9.8.0 (2026-12-17) — Advanced Psychometric Engine
- Added modular local-first `psychometrics-engine.js` (`window.OyPsychometrics` / CommonJS) with strict separation of 3 data sources (`content_estimate`, `synthetic_simulation`, `real_response_data`).
- Analyzed & simulated all 2,438 eligible items (1,268 Quant + 1,170 Verbal; 6 quarantined items excluded; banks byte-identical).
- Built 40 distinct synthetic student personas (`SYN-01`..`SYN-40`) covering 14 behavioral/ability archetypes with seeded reproducible PRNG (`202601` & `202602`, 97,520 responses/seed).
- Added 1PL/2PL/3PL comparison study, EAP ability estimator (with `n >= 5` reliability guard), and independent ground-truth parameter-recovery validation (`r_theta=0.9837`, `r_b=0.9833`, `rho_a=0.7586`).
- Added Synthetic Standardized Scoring (`T = 60 + 10Z`, `Synthetic OYOUN Score`) and independent Results Screen section (`التحليل الإحصائي لتوزيع الدرجات`) with SVG distribution histogram, student marker, and mandatory disclaimer.
- Added Balanced Exam Blueprint Builder, Exploratory Form Comparator, Read-Only Anomaly Detector (209 flagged items for review, 0 bank edits), Psychometrics-to-Planning signals in `#/plan`, and dedicated `#/psychometrics` Dashboard with interactive Item Inspector.
- Updated Service Worker (`oyoun-shell-v9.8.0`) to precache `psychometrics-engine.js`.
- Verified 12/12 automated suites in Chromium 156 + Node.js (0 SEVERE console errors, 0 network errors).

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

## v9.6.0 (OYOUN-9.6.0-20261217)
- **Adaptive Intelligent Study Planning Engine (`window.OyPlanEngine` + `#/plan`, `#/plan7`):**
  - Pure, deterministic, local-first statistical engine supporting **3 to 180-day** plans with zero external APIs.
  - **Setup & Edit Wizard:** Auto-imports existing student level and exam date from OYOUN history/profile; editing date, target, or daily minutes dynamically recalculates the plan while preserving completed progress.
  - **Recency-Weighted Diagnostic Engine:** Uses exponential recency decay (`exp(-daysAgo/21)`), separates full simulations from daily practice, enforces `OYOUN_QUARANTINE`, and requests a diagnostic test when data is insufficient.
  - **Dynamic 6-Phase Long-Term Planning:** Non-equal phase durations calculated from level, target gap, weak skills, and days remaining, with measurable goals, exit criteria, and unique non-repetitive daily tasks across up to 180 days.
  - **Multi-Level Views:** Daily, Weekly, Phases/Monthly, and Full Calendar (30-day paginated up to 180 days) with day inspector, task completion, `إعادة جدولة اليوم`, and `عادي / جدولي مزدحم / وقت إضافي` load modes.
  - **Statistical Score Forecaster & Anti-Inflation Readiness Index:** Strictly separates Current Level, Projected Range, Target, and Readiness Tier; returns honest insufficient-data notice when `< 10` questions and dampens erratic/outlier attempts.
  - **Adaptive Replanning + Transparent Decision Log:** Detects missed days (non-punitive redistribution), skill improvement/regression, and repeated errors with anti-oscillation guard, approval banner, and immutable decision log stored under `qv2.adaptivePlan` (automatically backed up by `OyBackup`/`OySync`).
- **PWA / Service Worker:** Bumped `CACHE_NAME` to `oyoun-shell-v9.6.0`.
- **Verification (Chromium 156 — 9 Suites, 0 Console/Network Errors):** `test_adaptive_planner.py` (10/10), `test_analytics_v95.py` (11/11), `test_mobile_nav.py` (12/12), `test_browser_e2e.py` (28/28), `test_security.py` (4/4), `test_storage.py` (7/7), `test_pwa_sw.py` (6/6), `test_quarantine.js` (PASS), `test_sw.js` (PASS). Source banks remain byte-identical.

## v9.7.0 (OYOUN-9.7.0-20261217)
- **Five Integrated Intelligent Learning Systems + Real Impact Hub (`window.OyIntelligence`):**
  1. **Intelligent What-If Simulator (`simulateWhatIf`):** Pure non-destructive virtual simulation of daily study time, Quant/Verbal focus balance, skill accuracy boost, extra weekly mock, pause days, exam date shift, and baseline offset with explicit assumptions and reliability label.
  2. **Adaptive Mastery Map (`buildMasteryMap`):** Strict 6-tier mastery classification across all 12 core bank skills (`لم يتم قياسها` / `تحتاج إلى تشخيص` / `في مرحلة التأسيس` / `قيد التطور` / `متقنة مبدئيًا` / `إتقان مستقر`), bottleneck detection, interactive detail drawer, and direct link to training/planning.
  3. **One-Click Adaptive Replanning (`previewReplan` / `applyReplan` / `undoLastReplan`):** Side-by-side preview of what changes vs what is preserved, plus 1-click Undo stored safely under `qv2.intelligenceState` without wiping history or progress.
  4. **Prediction Confidence & Reliability (`evaluateForecastReliability`):** Strict 3-part separation (Measured Level / Conditional Projected Range / Descriptive Reliability Tier), explicit verdict on evidence sufficiency, and persistent timestamped Prediction History Log.
  5. **Intelligent Next Best Action (`nextBestAction` — «ماذا أذاكر الآن؟»):** Prominent button in Student Dashboard and Planner hub combining plan, mastery bottleneck, repeated errors, FSRS due reviews, time, and recent activity (including Smart Rest when daily load is exceeded).
  6. **Real Impact Panel (`computeRealImpact`):** 7 / 30 / 90 / 180-day real outcome tracking with explicit correlation-vs-causation notice.
- **Legacy Null-Safety Fix (`viewHome` L2895):** Guarded `last && last.score` to prevent `TypeError` on minimal history records.
- **PWA / Service Worker:** Bumped `CACHE_NAME` to `oyoun-shell-v9.7.0`.
- **Verification (Chromium 156 — 10 Suites, 0 Console/Network Errors):** `test_five_systems.py` (13/13), `test_adaptive_planner.py` (10/10), `test_analytics_v95.py` (11/11), `test_mobile_nav.py` (12/12), `test_browser_e2e.py` (28/28), `test_security.py` (4/4), `test_storage.py` (7/7), `test_pwa_sw.py` (6/6), `test_quarantine.js` (PASS), `test_sw.js` (PASS). Source banks remain byte-identical.
