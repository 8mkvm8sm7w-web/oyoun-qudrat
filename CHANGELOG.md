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
