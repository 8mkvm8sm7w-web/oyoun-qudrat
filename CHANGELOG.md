# CHANGELOG — OYOUN v9.3.1

## [9.3.1] — 2026-12-17
### Fixed
- **Icons / PWA:** Converted `icon-192.png` (192×192, 33,651 B) and `icon-512.png` (512×512, 121,213 B) from mislabeled JPEG (`ffd8ffe0`) to true lossless PNG (`89504e47`).
- **Cache Version:** Bumped `sw.js` cache to `oyoun-shell-v9.3.1`.

### Verified / Audited (Read-Only)
- Confirmed Verbal bank conflict between `idx=255` (`الأعم`) and `idx=556` (`أخف`) — held intact pending owner decision.
- Confirmed `0` `eval()` and `0` `new Function()` calls, `0` remaining `CAT.start(` calls.
- Verified `quant-bank.js` and `verbal-bank.js` byte-for-byte SHA-256 identical to `v9.3` baseline.
- Generated 5 independent `v9.3.1` audit reports (Architecture, Verbal, Visual WCAG, Security/Storage, QA Gate).
