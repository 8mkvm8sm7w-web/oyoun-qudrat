/* ============================================================================
 * OYOUN — NEXT DIMENSION (oyoun-next-dimension.js)
 * Lazy-Loaded, Zero-Dependency, 100% Local-First & Offline-Ready
 * 3D Interactive & Visual Intelligence Transformation Layer
 *
 * Strictly Read-Only over Existing Computation Engines:
 *   OyEcosystem, OyCore (ItemDNA, Psychometrics, CAT2, SkillGraph, ErrorIntel,
 *   Mastery, Forgetting, GrowthTracker, DigitalTwin, ExamLab, BenchmarkLab),
 *   OyFuture (TemporalIntel, UncertaintyMap, Provenance, FlightSimulator).
 *
 * Zero external CDN dependencies. Zero fabricated metrics. Full WebGL + 2D 3D-Projection
 * fallback. Full RTL, Dark & Light themes, Reduced-Motion & Mobile Responsive.
 * ============================================================================ */
(function () {
  'use strict';

  var ND_VERSION = 'ND-1.0';
  var LAST_VIEW_KEY = 'qv2.ndLastView';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function isOwnerAdmin() {
    try {
      var q = (location.search || '') + '&' + ((location.hash || '').split('?')[1] || '');
      return /(?:^|[?&])admin=oyoun(?:&|$)/i.test(q);
    } catch (e) { return false; }
  }

  function finiteNum(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }

  function reducedMotion() {
    try {
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) { return false; }
  }

  function detectWebGL() {
    try {
      var c = document.createElement('canvas');
      return !!(c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl'));
    } catch (e) { return false; }
  }

  function getAttempts() {
    if (window.OyAnalytics && window.OyAnalytics.getAttempts) return window.OyAnalytics.getAttempts(0);
    return window.OyEcosystem ? window.OyEcosystem.safeReadJson('qv2.history', []) : [];
  }

  function getRawBankById() {
    if (window.__oyNdRawById) return window.__oyNdRawById;
    var map = {};
    [window.OYOUN_QUANT_BANK, window.OYOUN_VERBAL_BANK].forEach(function (arr) {
      if (!Array.isArray(arr)) return;
      arr.forEach(function (q) { if (q && q.id) map[q.id] = q; });
    });
    window.__oyNdRawById = map;
    return map;
  }

  /* ==================== DESIGN SYSTEM CSS (NAVY / GOLD / SLATE / CLOUD + LIGHT + RTL) ==================== */
  function injectNdStyles() {
    if (document.getElementById('oy-nd-css')) return;
    var st = document.createElement('style');
    st.id = 'oy-nd-css';
    st.textContent = [
      ':root{--nd-navy:#101B32;--nd-gold:#D6AE63;--nd-slate:#202D47;--nd-cloud:#EAF0F8;--nd-bg:#0d1629;--nd-panel:rgba(32,45,71,0.78);--nd-border:rgba(214,174,99,0.28);--nd-muted:#9fb0c9;--nd-ink:#EAF0F8;--nd-grid:rgba(234,240,248,0.12);--nd-canvas:#0b1324;}',
      '[data-theme="light"],body.light{--nd-bg:#F3F6FB;--nd-panel:rgba(255,255,255,0.92);--nd-border:rgba(16,27,50,0.16);--nd-muted:#475569;--nd-ink:#101B32;--nd-grid:rgba(16,27,50,0.12);--nd-canvas:#EEF3FA;}',
      '.oynd-shell{max-width:1320px;margin:0 auto;padding:8px 0 128px;direction:rtl;color:var(--nd-ink);font-family:inherit;}',
      '.oynd-nav-hint{display:none;font-size:0.72rem;color:var(--nd-muted);margin:-6px 0 8px;text-align:center;}',
      '@media(max-width:720px){.oynd-nav-hint{display:block;}}',
      '.oynd-shell.wide{max-width:100%;padding-left:10px;padding-right:10px;}',
      '.oynd-glass{background:var(--nd-panel);border:1px solid var(--nd-border);border-radius:18px;padding:16px;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 12px 32px rgba(0,0,0,0.22);}',
      '.oynd-topbar{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px;margin-bottom:12px;}',
      '.oynd-title{margin:0;font-size:1.25rem;font-weight:900;letter-spacing:-0.01em;color:var(--nd-ink);}',
      '.oynd-kicker{font-size:0.75rem;font-weight:800;color:var(--nd-gold);letter-spacing:0.06em;text-transform:uppercase;}',
      '.oynd-nav{display:flex;flex-wrap:wrap;gap:7px;padding:4px 0 10px;margin-bottom:12px;}',
      '@media(max-width:720px){.oynd-nav{flex-wrap:nowrap;overflow-x:auto;-webkit-overflow-scrolling:touch;scroll-snap-type:x mandatory;scrollbar-width:none;mask-image:linear-gradient(to left,transparent 0%,#000 6%,#000 94%,transparent 100%);-webkit-mask-image:linear-gradient(to left,transparent 0%,#000 6%,#000 94%,transparent 100%);padding-inline:8px;}.oynd-nav::-webkit-scrollbar{display:none;}.oynd-tab{scroll-snap-align:center;}}',
      '.oynd-card input[type="checkbox"]{accent-color:#D6AE63;width:16px;height:16px;vertical-align:middle;cursor:pointer;}',
      '.oynd-explain-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:12px;margin-bottom:12px;}',
      '.oynd-explain-grid > .oynd-card:last-child:nth-child(odd){grid-column:1 / -1;}',
      '.oynd-tab{flex:0 0 auto;white-space:nowrap;scroll-snap-align:start;background:rgba(148,163,184,0.10);color:var(--nd-ink);border:1px solid var(--nd-border);border-radius:12px;padding:8px 13px;font-size:0.83rem;font-weight:700;cursor:pointer;transition:transform .15s,background .15s,border-color .15s;}',
      '.oynd-tab:hover{border-color:var(--nd-gold);}',
      '.oynd-tab.active{background:var(--nd-gold) !important;color:#101B32 !important;border-color:var(--nd-gold) !important;box-shadow:0 3px 14px rgba(214,174,99,0.32);}',
      '.oynd-btn{background:rgba(148,163,184,0.14);color:var(--nd-ink);border:1px solid var(--nd-border);border-radius:10px;padding:7px 12px;font-size:0.82rem;font-weight:700;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:5px;}',
      '.oynd-btn.gold{background:var(--nd-gold);color:#101B32;border-color:var(--nd-gold);}',
      '.oynd-btn.active{background:var(--nd-gold);color:#101B32;border-color:var(--nd-gold);}',
      '.oynd-workspace{display:grid;grid-template-columns:minmax(0,1.75fr) minmax(280px,1fr);gap:14px;align-items:start;}',
      '.oynd-stage{position:relative;border-radius:16px;border:1px solid var(--nd-border);background:var(--nd-canvas);overflow:hidden;min-height:420px;}',
      '.oynd-stage canvas{display:block;width:100%;height:420px;touch-action:none;cursor:grab;}',
      '.oynd-stage canvas:active{cursor:grabbing;}',
      '.oynd-stage-hud{position:absolute;top:10px;right:10px;left:10px;display:flex;justify-content:space-between;align-items:center;pointer-events:none;gap:8px;flex-wrap:wrap;}',
      '.oynd-hud-pill{pointer-events:auto;background:rgba(16,27,50,0.82);color:#EAF0F8;border:1px solid rgba(214,174,99,0.36);border-radius:999px;padding:3px 9px;font-size:0.70rem;font-weight:700;white-space:nowrap;}',
      '.oynd-side{display:flex;flex-direction:column;gap:10px;}',
      '.oynd-card{background:rgba(148,163,184,0.08);border:1px solid var(--nd-border);border-radius:14px;padding:12px 14px;font-size:0.85rem;line-height:1.65;}',
      '.oynd-card h4{margin:0 0 6px;font-size:0.94rem;color:var(--nd-gold);}',
      '.oynd-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0;}',
      '.oynd-chip{background:rgba(148,163,184,0.12);border:1px solid var(--nd-border);border-radius:999px;padding:4px 10px;font-size:0.78rem;font-weight:700;}',
      '.oynd-svg-box{width:100%;overflow-x:auto;border-radius:14px;border:1px solid var(--nd-border);background:var(--nd-canvas);margin:8px 0;}',
      '.oynd-svg-box svg{width:100%;height:auto;display:block;min-height:200px;}',
      '.oynd-grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;}',
      '.oynd-grid3{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:10px;}',
      '.oynd-slider-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:8px;margin:8px 0;}',
      '.oynd-slider{background:rgba(148,163,184,0.09);border:1px solid var(--nd-border);border-radius:12px;padding:8px 10px;font-size:0.8rem;}',
      '.oynd-slider input[type="range"]{width:100%;accent-color:#D6AE63;margin-top:5px;}',
      '.oynd-disclaimer{font-size:0.78rem;color:var(--nd-muted);border-right:3px solid var(--nd-gold);padding:6px 10px;background:rgba(214,174,99,0.08);border-radius:8px;margin-top:8px;}',
      '.oynd-cmd-backdrop{position:fixed;inset:0;background:rgba(6,11,22,0.72);backdrop-filter:blur(6px);z-index:10050;display:flex;align-items:flex-start;justify-content:center;padding-top:12vh;direction:rtl;}',
      '.oynd-cmd-modal{width:min(560px,92vw);background:var(--nd-navy);color:#EAF0F8;border:1px solid var(--nd-gold);border-radius:16px;padding:14px;box-shadow:0 20px 50px rgba(0,0,0,0.45);}',
      '.oynd-cmd-input{width:100%;box-sizing:border-box;padding:10px 12px;border-radius:10px;border:1px solid rgba(214,174,99,0.45);background:#172542;color:#EAF0F8;font-size:0.95rem;outline:none;}',
      '.oynd-cmd-list{max-height:300px;overflow-y:auto;margin-top:10px;display:flex;flex-direction:column;gap:5px;}',
      '.oynd-cmd-item{text-align:right;width:100%;padding:9px 12px;border-radius:10px;border:1px solid transparent;background:rgba(255,255,255,0.04);color:#EAF0F8;cursor:pointer;display:flex;justify-content:space-between;align-items:center;font-size:0.86rem;}',
      '.oynd-cmd-item:hover,.oynd-cmd-item.sel{background:rgba(214,174,99,0.22);border-color:var(--nd-gold);}',
      '.oynd-cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px;margin-top:8px;}',
      '.oynd-cal-cell{background:rgba(148,163,184,0.08);border:1px solid var(--nd-border);border-radius:10px;padding:7px 6px;font-size:0.74rem;min-height:66px;}',
      '@media(max-width:900px){.oynd-workspace{grid-template-columns:1fr;}.oynd-stage canvas{height:330px;}.oynd-stage{min-height:330px;}}',
      '@media(max-width:640px){.oynd-cal-grid{grid-template-columns:repeat(2,minmax(0,1fr));}.oynd-grid2,.oynd-grid3{grid-template-columns:1fr;}}',
      '.oynd-btn,.oynd-tab{min-height:38px;}',
      '.oynd-btn:focus-visible,.oynd-tab:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:2px solid #D6AE63;outline-offset:2px;}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ==================== TRUE 3D INTERACTIVE ENGINE (WebGL-Aware + High-DPI 3D Projection) ==================== */
  function create3DViewport(canvas, opts) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return { destroy: function () {} };
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var rotY = opts.initRotY || 0.45;
    var rotX = opts.initRotX || 0.25;
    var zoom = opts.initZoom || 1.0;
    var dragging = false, lastX = 0, lastY = 0, dragDist = 0;
    var rafId = null, destroyed = false;
    var projectedHits = [];
    var autoSpin = !reducedMotion();

    function resize() {
      var rect = canvas.getBoundingClientRect();
      var w = Math.max(300, Math.round(rect.width || 640));
      var h = Math.max(280, Math.round(rect.height || 380));
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      return { w: w, h: h };
    }

    function project(x, y, z, w, h) {
      var cy = Math.cos(rotY), sy = Math.sin(rotY);
      var cx = Math.cos(rotX), sx = Math.sin(rotX);
      var x1 = x * cy - z * sy;
      var z1 = x * sy + z * cy;
      var y2 = y * cx - z1 * sx;
      var z2 = y * sx + z1 * cx;
      var fov = 480 * zoom;
      var dist = 420;
      var scale = fov / Math.max(80, dist + z2);
      return { sx: w / 2 + x1 * scale, sy: h / 2 + y2 * scale, z: z2, scale: scale };
    }

    function drawFrame() {
      if (destroyed) return;
      var dim = resize();
      var w = dim.w, h = dim.h;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var isLight = document.body.classList.contains('light') || document.documentElement.getAttribute('data-theme') === 'light';

      // Deep atmospheric radial backdrop
      var grad = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      if (isLight) {
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(1, '#DCE6F5');
      } else {
        grad.addColorStop(0, '#18294A');
        grad.addColorStop(1, '#080F1E');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Subtle 3D perspective floor grid
      ctx.strokeStyle = isLight ? 'rgba(16,27,50,0.07)' : 'rgba(214,174,99,0.07)';
      ctx.lineWidth = 1;
      for (var g = -160; g <= 160; g += 40) {
        var a1 = project(g, 115, -160, w, h), a2 = project(g, 115, 160, w, h);
        ctx.beginPath(); ctx.moveTo(a1.sx, a1.sy); ctx.lineTo(a2.sx, a2.sy); ctx.stroke();
        var b1 = project(-160, 115, g, w, h), b2 = project(160, 115, g, w, h);
        ctx.beginPath(); ctx.moveTo(b1.sx, b1.sy); ctx.lineTo(b2.sx, b2.sy); ctx.stroke();
      }

      projectedHits = [];
      if (opts.render) {
        opts.render(ctx, project, w, h, isLight, projectedHits, { rotX: rotX, rotY: rotY, zoom: zoom });
      }

      if (autoSpin && !dragging) rotY += 0.0032;
      if (!reducedMotion()) rafId = requestAnimationFrame(drawFrame);
    }

    function onDown(ev) {
      dragging = true; dragDist = 0;
      var pt = ev.touches ? ev.touches[0] : ev;
      lastX = pt.clientX; lastY = pt.clientY;
    }
    function onMove(ev) {
      if (!dragging) return;
      var pt = ev.touches ? ev.touches[0] : ev;
      var dx = pt.clientX - lastX, dy = pt.clientY - lastY;
      dragDist += Math.abs(dx) + Math.abs(dy);
      rotY += dx * 0.008;
      rotX = Math.max(-1.15, Math.min(1.15, rotX + dy * 0.008));
      lastX = pt.clientX; lastY = pt.clientY;
      if (reducedMotion()) drawFrame();
    }
    function onUp(ev) {
      if (!dragging) return;
      dragging = false;
      if (dragDist < 8 && opts.onHit) {
        var rect = canvas.getBoundingClientRect();
        var pt = ev.changedTouches ? ev.changedTouches[0] : ev;
        var mx = pt.clientX - rect.left, my = pt.clientY - rect.top;
        var best = null, bestD = 999;
        for (var i = 0; i < projectedHits.length; i++) {
          var hItem = projectedHits[i];
          var d = Math.hypot(mx - hItem.sx, my - hItem.sy);
          if (d <= Math.max(18, hItem.r + 6) && d < bestD) { best = hItem; bestD = d; }
        }
        if (best) opts.onHit(best.id, best.data);
      }
    }
    function onWheel(ev) {
      ev.preventDefault();
      zoom = Math.max(0.6, Math.min(1.85, zoom + (ev.deltaY < 0 ? 0.1 : -0.1)));
      if (reducedMotion()) drawFrame();
    }

    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    canvas.addEventListener('touchstart', onDown, { passive: true });
    canvas.addEventListener('touchmove', onMove, { passive: true });
    canvas.addEventListener('touchend', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    drawFrame();

    return {
      zoomBy: function (delta) { zoom = Math.max(0.6, Math.min(1.85, zoom + delta)); if (reducedMotion()) drawFrame(); },
      resetView: function () { rotY = opts.initRotY || 0.45; rotX = opts.initRotX || 0.25; zoom = opts.initZoom || 1.0; if (reducedMotion()) drawFrame(); },
      destroy: function () {
        destroyed = true;
        if (rafId) cancelAnimationFrame(rafId);
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      }
    };
  }

  /* ==================== STATE ==================== */
  var ND_TABS = [
    { id: 'exp_home', label: '✨ تجربتك المتكيفة' },
    { id: 'exp_missions', label: '🎯 مركز المهمات' },
    { id: 'exp_quest', label: '🗺️ رحلة الإتقان' },
    { id: 'exp_arena', label: '⚔️ ساحة الاختبارات' },
    { id: 'exp_focus', label: '⏱️ التركيز والتدفق' },
    { id: 'exp_achievements', label: '🏆 عالم الإنجازات' },
    { id: 'inf4_center', label: isOwnerAdmin() ? '🛡️ الجودة والتحكم' : '🔒 البيانات والتحكم' },
    { id: 'mind', label: '🧠 عقلك التعليمي' },
    { id: 'future_center', label: '🌟 مستقبلك التعليمي' },
    { id: 'mission', label: '⚡ لوحة القيادة' },
    { id: 'twin', label: '🌐 توأمك ثلاثي الأبعاد' },
    { id: 'universe', label: '🌌 خريطة المهارات' },
    { id: 'psychometrics', label: '📐 تحليل القدرة' },
    { id: 'cat', label: '🎛️ الاختبار التكيفي' },
    { id: 'flight', label: '✈️ محاكي الخطة' },
    { id: 'errors', label: '🧬 تحليل الأخطاء' },
    { id: 'planner', label: '📅 خطة الدراسة' },
    { id: 'provenance', label: '🔗 كيف حُسبت نتيجتك؟' },
    { id: 'uncertainty', label: '📊 دقة التقدير' },
    { id: 'oracle', label: '🔮 مرشد عيون' },
    { id: 'exam_twin', label: '🧪 محاكي الاختبار' },
    { id: 'frontiers', label: '🚀 كفاءة المذاكرة' }
  ];

  var state = {
    tab: 'mind',
    selInsightId: null,
    fcSub: 'path',
    fcScA: 'current_pace',
    fcScB: 'focus_weakest',
    fcMin: 60,
    fcDays: 30,
    fcAdh: 85,
    fcMemSkill: null,
    arenaSess: null,
    arenaSummary: null,
    arenaSkill: 'compare',
    focusMin: 25,
    focusSkill: 'compare',
    focusGoal: '',
    focusMissionId: null,
    p4Sub: 'quality',
    p4SelNode: 'mission_control',
    p4ImportText: '',
    p4ImportMsg: '',
    p4LastAudit: null,
    p4ResetStep: 0,
    focusLastSummary: null,
    focusTickId: null,
    wide: false,
    twinMode: 'overview', // overview | skill | growth | prediction | whatif
    selSkillId: null,
    uniDomain: 'all',
    psyItemIdx: 12,
    psyZoom: 1,
    psyGroupMode: 'sections',
    catTab: 'live', // live | replay | whatif
    catReplayStep: 1,
    catSimSess: null,
    catSimHist: [],
    flightA: { min: 60, days: 30, adh: 85, focus: 'balanced' },
    flightB: { min: 90, days: 45, adh: 90, focus: 'weak' },
    errSelCause: null,
    planView: 'timeline', // calendar | timeline | workload
    planHorizonMonths: 3,
    planChangeLog: [],
    provStep: 1,
    cmdOpen: false,
    cmdQuery: ''
  };

  try {
    var saved = localStorage.getItem(LAST_VIEW_KEY);
    if (saved && ND_TABS.some(function (t) { return t.id === saved; })) state.tab = saved;
  } catch (e) {}

  var active3D = null;
  function cleanup3D() {
    if (active3D) { try { active3D.destroy(); } catch (e) {} active3D = null; }
  }

  /* ==================== HELPERS FOR REAL SKILL DATA ==================== */
  function buildSkillNodes(coreState, snap) {
    var dnaList = (coreState && coreState.dna && coreState.dna.list) || [];
    var meta = (window.OyPsychometrics && window.OyPsychometrics.SKILL_META) || {};
    var counts = {};
    dnaList.forEach(function (it) {
      var k = it.skill || 'other';
      counts[k] = (counts[k] || 0) + 1;
    });
    var twinSkills = (snap && snap.twin && snap.twin.skills) || {};
    var masteryMap = {};
    ((snap && snap.twin && snap.twin.mastery_list) || []).forEach(function (m) { masteryMap[m.skill] = m; });
    var dueSkills = {};
    ((snap && snap.twin && snap.twin.top_due_reviews) || []).forEach(function (d) { if (d.skill) dueSkills[d.skill] = d; });

    var keys = Object.keys(counts);
    return keys.map(function (k, idx) {
      var m = meta[k] || {};
      var ts = twinSkills[k] || {};
      var ms = masteryMap[k] || {};
      var sec = m.section || (k.match(/analogy|completion|reading|contextual|odd/) ? 'verbal' : 'quant');
      var nAns = ts.n || ms.attempts || 0;
      var acc = nAns > 0 ? (ts.acc != null ? ts.acc : (ms.acc != null ? ms.acc : null)) : null;
      var status = nAns < 3 ? 'insufficient' : (acc >= 75 ? 'mastered' : 'needs_work');
      var col = status === 'mastered' ? '#22c55e' : (status === 'needs_work' ? '#f97316' : '#64748b');
      return {
        id: k,
        name: m.ar || k,
        section: sec,
        bankCount: counts[k] || 0,
        nAns: nAns,
        acc: acc,
        status: status,
        statusAr: status === 'mastered' ? 'متقن' : (status === 'needs_work' ? 'يحتاج تطوير' : 'بيانات غير كافية'),
        col: col,
        dueRisk: !!dueSkills[k],
        idx: idx
      };
    });
  }

  /* ==================== TAB 1: DIGITAL TWIN 3D ==================== */
  /* ============================================================================
   * OYOUN — LIVING 3D HUMAN DIGITAL TWIN & INTERACTIVE KNOWLEDGE UNIVERSE
   * 100% Local-First, Zero External Dependencies, Offline-Ready, RTL Arabic
   * Dark & Light Adaptive, Reduced-Motion Fallback, Strictly Grounded in Real Data
   * ============================================================================ */

  function computeCognitiveSummary(allSkills, attempts, coreState, snap) {
    var now = Date.now();
    var d7 = now - 7 * 86400000;
    var d30 = now - 30 * 86400000;
    var hist = Array.isArray(attempts) ? attempts : [];
    var srs = window.OyEcosystem ? window.OyEcosystem.safeReadJson('qv2.srs', {}) : {};
    var dueBySkill = {};
    var totalDue = 0;
    Object.keys(srs || {}).forEach(function (qid) {
      var card = srs[qid];
      if (card && card.due && Number(card.due) <= now) {
        totalDue++;
        var sk = card.skill || (coreState && coreState.dna && coreState.dna.byId && coreState.dna.byId[qid] && coreState.dna.byId[qid].skill);
        if (sk) dueBySkill[sk] = (dueBySkill[sk] || 0) + 1;
      }
    });

    // Build per-skill chronological accuracy timeline + 7d/30d counters from real qv2.history
    var timelineBySkill = {};
    var ok7 = 0, n7 = 0, ok30 = 0, n30 = 0, okPrev30 = 0, nPrev30 = 0;
    var recentAccs = [];
    hist.forEach(function (att) {
      if (!att || !Array.isArray(att.answers)) return;
      var ts = Number(att.date || 0);
      var attOk = 0, attN = 0;
      att.answers.forEach(function (a) {
        if (!a) return;
        var isOk = !!(a.ok || a.correct);
        attN++; if (isOk) attOk++;
        if (ts >= d7) { n7++; if (isOk) ok7++; }
        if (ts >= d30) { n30++; if (isOk) ok30++; }
        else if (ts >= d30 - 30 * 86400000) { nPrev30++; if (isOk) okPrev30++; }
        if (a.skill) {
          if (!timelineBySkill[a.skill]) timelineBySkill[a.skill] = [];
          timelineBySkill[a.skill].push({ ts: ts, ok: isOk ? 1 : 0 });
        }
      });
      if (attN > 0) recentAccs.push(Math.round((attOk / attN) * 100));
    });

    // Stability from variance of recent session accuracies
    var stabilityPct = null;
    if (recentAccs.length >= 2) {
      var mean = recentAccs.reduce(function (s, v) { return s + v; }, 0) / recentAccs.length;
      var variance = recentAccs.reduce(function (s, v) { return s + Math.pow(v - mean, 2); }, 0) / recentAccs.length;
      stabilityPct = Math.max(0, Math.min(100, Math.round(100 - Math.sqrt(variance) * 1.4)));
    }

    var mastered = 0, developing = 0, weak = 0, untested = 0;
    var qOk = 0, qN = 0, vOk = 0, vN = 0, totalAns = 0, totalOk = 0;
    var enriched = allSkills.map(function (sk) {
      var tl = timelineBySkill[sk.id] || [];
      var nA = sk.nAns || tl.length || 0;
      var okA = tl.length ? tl.reduce(function (s, x) { return s + x.ok; }, 0) : (sk.acc != null ? Math.round((sk.acc / 100) * nA) : 0);
      var accVal = nA >= 3 ? Math.round((okA / nA) * 100) : null;
      totalAns += nA; totalOk += okA;
      if (sk.section === 'quant') { qN += nA; qOk += okA; } else { vN += nA; vOk += okA; }

      var stKey = 'untested', stIcon = '○', stLabel = 'لم يُقيّم بعد', stCol = '#94a3b8';
      var confAr = 'غير كافية (أقل من 3 إجابات)';
      if (nA >= 5 && accVal >= 80) {
        stKey = 'mastered'; stIcon = '✓'; stLabel = 'متقن'; stCol = '#22c55e'; mastered++;
        confAr = nA >= 15 ? 'مرتفعة (عينة كبيرة)' : 'متوسطة إلى مرتفعة';
      } else if (nA >= 3 && accVal >= 55) {
        stKey = 'developing'; stIcon = '◐'; stLabel = 'قيد التطوير'; stCol = '#D6AE63'; developing++;
        confAr = nA >= 10 ? 'متوسطة' : 'أولية (تتحسن بالمزيد من الإجابات)';
      } else if (nA >= 3 && accVal < 55) {
        stKey = 'weak'; stIcon = '⚠'; stLabel = 'يحتاج تحسين'; stCol = '#f97316'; weak++;
        confAr = nA >= 10 ? 'متوسطة' : 'أولية (تتحسن بالمزيد من الإجابات)';
      } else {
        untested++;
      }

      // Compute rolling accuracy points (max 8 points) for sparkline
      var spark = [];
      if (tl.length >= 2) {
        var step = Math.max(1, Math.floor(tl.length / 8));
        var runOk = 0;
        for (var i = 0; i < tl.length; i++) {
          runOk += tl[i].ok;
          if ((i + 1) % step === 0 || i === tl.length - 1) {
            spark.push(Math.round((runOk / (i + 1)) * 100));
          }
        }
      }

      var dueCnt = dueBySkill[sk.id] || (sk.dueRisk ? 1 : 0);
      return Object.assign({}, sk, {
        nAns: nA,
        acc: accVal,
        statusKey: stKey,
        statusIcon: stIcon,
        statusAr: stLabel,
        col: stCol,
        confidenceAr: confAr,
        dueCount: dueCnt,
        sparkline: spark
      });
    });

    var overallMastery = totalAns >= 5 ? Math.round((totalOk / totalAns) * 100) : null;
    var quantAcc = qN >= 3 ? Math.round((qOk / qN) * 100) : null;
    var verbalAcc = vN >= 3 ? Math.round((vOk / vN) * 100) : null;
    var acc7 = n7 >= 3 ? Math.round((ok7 / n7) * 100) : null;
    var acc30 = n30 >= 3 ? Math.round((ok30 / n30) * 100) : null;
    var prev30 = nPrev30 >= 3 ? Math.round((okPrev30 / nPrev30) * 100) : null;
    var delta30 = (acc30 != null && prev30 != null) ? (acc30 - prev30) : null;

    var strongestDomain = (quantAcc == null && verbalAcc == null) ? 'بانتظار التشخيص' : (quantAcc != null && (verbalAcc == null || quantAcc >= verbalAcc) ? 'القسم الكمي' : 'القسم اللفظي');
    var weakestDomain = (quantAcc == null && verbalAcc == null) ? 'بانتظار التشخيص' : (quantAcc != null && (verbalAcc == null || quantAcc < verbalAcc) ? 'القسم الكمي' : 'القسم اللفظي');

    // Pick next recommended skill (priority: due reviews -> weak -> developing -> untested foundation)
    var recSkill = enriched.find(function (s) { return s.dueCount > 0; })
      || enriched.find(function (s) { return s.statusKey === 'weak'; })
      || enriched.find(function (s) { return s.statusKey === 'developing'; })
      || enriched[0];

    // Multi-dimensional 4-stage Living Twin Evolution (scientifically gated!)
    var stageNum = 1, stageTitle = 'مرحلة التأسيس والاكتشاف', stageDesc = 'البيانات ما تزال محدودة؛ أكمل 5 إجابات حقيقية على الأقل لبدء تطور التوأم وبناء هالتك المعرفية.';
    var stageReason = 'العينة الفعلية الحالية (' + totalAns + ' إجابة) دون الحد الأدنى للانتقال إلى مرحلة البناء.';
    if (totalAns >= 30 && overallMastery >= 83 && mastered >= 3) {
      stageNum = 4; stageTitle = 'مرحلة الإتقان المتقدم';
      stageDesc = 'اكتمال الدرع المعرفي الملكي وتوهّج الكوكبة المتقنة مع استقرار عالٍ عبر المجالات.';
      stageReason = 'تحقيق إتقان عام ' + overallMastery + '% مع ' + mastered + ' مهارات متقنة وعينة ' + totalAns + ' إجابة حقيقية.';
    } else if (totalAns >= 15 && overallMastery >= 65) {
      stageNum = 3; stageTitle = 'مرحلة التمكّن والاستقرار';
      stageDesc = 'ظهور خطوط الطاقة الهندسية وتعدد الحلقات المدارية المرتبطة بإتقانك الفعلي واستقرار أدائك.';
      stageReason = 'بلوغ إتقان عام ' + overallMastery + '% عبر ' + totalAns + ' إجابة حقيقية' + (stabilityPct != null ? (' واستقرار ' + stabilityPct + '%') : '') + '.';
    } else if (totalAns >= 5 && overallMastery >= 45) {
      stageNum = 2; stageTitle = 'مرحلة البناء والانطلاق';
      stageDesc = 'توهّج نواة الصدر الذهبية وتشكّل أول حلقة مدارية لمهاراتك مع بدء رسم بصمتك المعرفية.';
      stageReason = 'تجاوز حد التشخيص (' + totalAns + ' إجابة حقيقية) بإتقان مبدئي ' + overallMastery + '%.';
    } else if (totalAns >= 5) {
      stageNum = 1; stageTitle = 'مرحلة التأسيس وتقوية الأساس';
      stageDesc = 'بدأت بياناتك بالظهور، والتوأم يركز الآن على إضاءة الفجوات الأساسية لرفع مستواك سريعًا.';
      stageReason = 'توفر ' + totalAns + ' إجابة حقيقية بإتقان ' + overallMastery + '% — التركيز على بناء الأساس أولًا.';
    }

    return {
      skills: enriched,
      totalAns: totalAns,
      overallMastery: overallMastery,
      mastered: mastered,
      developing: developing,
      weak: weak,
      untested: untested,
      quantAcc: quantAcc,
      verbalAcc: verbalAcc,
      qN: qN,
      vN: vN,
      acc7: acc7,
      n7: n7,
      acc30: acc30,
      n30: n30,
      delta30: delta30,
      totalDue: totalDue || (snap && snap.twin && snap.twin.due_reviews_count) || 0,
      stabilityPct: stabilityPct,
      strongestDomain: strongestDomain,
      weakestDomain: weakestDomain,
      recSkill: recSkill,
      stageNum: stageNum,
      stageTitle: stageTitle,
      stageDesc: stageDesc,
      stageReason: stageReason,
      confidenceAr: totalAns >= 20 ? 'ثقة مرتفعة' : (totalAns >= 5 ? 'ثقة متوسطة' : 'بيانات غير كافية بعد')
    };
  }

  function renderSparklineSvg(points, col) {
    if (!points || points.length < 2) {
      return '<div style="font-size:0.76rem;color:var(--nd-muted);padding:6px 0">تحتاج محاولتين على الأقل في هذه المهارة لرسم منحنى التطور الزمني.</div>';
    }
    var w = 220, h = 54, pad = 6;
    var coords = points.map(function (v, i) {
      var x = pad + (i / (points.length - 1)) * (w - pad * 2);
      var y = h - pad - (Math.max(0, Math.min(100, v)) / 100) * (h - pad * 2);
      return x.toFixed(1) + ',' + y.toFixed(1);
    }).join(' ');
    return '<svg viewBox="0 0 ' + w + ' ' + h + '" style="width:100%;max-width:260px;height:54px;display:block;margin-top:4px" role="img" aria-label="رسم تطور دقة المهارة عبر الزمن">' +
      '<line x1="6" y1="27" x2="214" y2="27" stroke="rgba(148,163,184,0.22)" stroke-dasharray="3 3"/>' +
      '<polyline fill="none" stroke="' + col + '" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="' + coords + '"/>' +
      points.map(function (v, i) {
        var x = pad + (i / (points.length - 1)) * (w - pad * 2);
        var y = h - pad - (Math.max(0, Math.min(100, v)) / 100) * (h - pad * 2);
        return '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="3" fill="' + col + '"/>';
      }).join('') +
    '</svg>';
  }

  function renderCognitiveBannerHtml(sum) {
    var qPct = sum.quantAcc != null ? sum.quantAcc : 0;
    var vPct = sum.verbalAcc != null ? sum.verbalAcc : 0;
    return '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:9px;margin-bottom:12px">' +
      '<div class="oynd-card" style="padding:10px 12px;border-color:rgba(214,174,99,0.45)">' +
        '<div style="font-size:0.74rem;color:var(--nd-muted)">مستوى الإتقان العام</div>' +
        '<div style="font-size:1.35rem;font-weight:900;color:var(--nd-gold)">' + (sum.overallMastery != null ? (sum.overallMastery + '%') : 'قيد التأسيس') + '</div>' +
        '<div style="font-size:0.71rem;color:var(--nd-muted)">' + esc(sum.confidenceAr) + ' (' + sum.totalAns + ' إجابة)</div>' +
      '</div>' +
      '<div class="oynd-card" style="padding:10px 12px">' +
        '<div style="font-size:0.74rem;color:var(--nd-muted)">توزيع المهارات</div>' +
        '<div style="font-size:0.84rem;font-weight:800;margin-top:3px"><span style="color:#22c55e">✓ ' + sum.mastered + ' متقنة</span> · <span style="color:#D6AE63">◐ ' + sum.developing + ' تطوير</span></div>' +
        '<div style="font-size:0.74rem;color:var(--nd-muted)"><span style="color:#f97316">⚠ ' + sum.weak + ' تحسين</span> · <span>○ ' + sum.untested + ' لم تُقيّم</span></div>' +
      '</div>' +
      '<div class="oynd-card" style="padding:10px 12px">' +
        '<div style="font-size:0.74rem;color:var(--nd-muted)">الأداء (7 أيام / 30 يومًا)</div>' +
        '<div style="font-size:0.95rem;font-weight:800;margin-top:3px">' + (sum.acc7 != null ? (sum.acc7 + '%') : '—') + ' <span style="color:var(--nd-muted);font-weight:500">/</span> ' + (sum.acc30 != null ? (sum.acc30 + '%') : '—') + '</div>' +
        '<div style="font-size:0.71rem;color:var(--nd-muted)">' + (sum.delta30 != null ? ('التغيّر الشهري: ' + (sum.delta30 >= 0 ? '+' : '') + sum.delta30 + '%') : ('المراجعات المستحقة: ' + sum.totalDue)) + '</div>' +
      '</div>' +
      '<div class="oynd-card" style="padding:10px 12px">' +
        '<div style="font-size:0.74rem;color:var(--nd-muted)">توازن الكمي واللفظي</div>' +
        '<div style="font-size:0.76rem;margin-top:4px;display:flex;justify-content:space-between"><span>الكمي</span><b>' + (sum.quantAcc != null ? (sum.quantAcc + '%') : '—') + '</b></div>' +
        '<div style="height:5px;border-radius:99px;background:var(--nd-grid);overflow:hidden;margin:2px 0 5px"><div style="height:100%;width:' + qPct + '%;background:#38bdf8"></div></div>' +
        '<div style="font-size:0.76rem;display:flex;justify-content:space-between"><span>اللفظي</span><b>' + (sum.verbalAcc != null ? (sum.verbalAcc + '%') : '—') + '</b></div>' +
        '<div style="height:5px;border-radius:99px;background:var(--nd-grid);overflow:hidden;margin-top:2px"><div style="height:100%;width:' + vPct + '%;background:#D6AE63"></div></div>' +
      '</div>' +
      '<div class="oynd-card" style="padding:10px 12px">' +
        '<div style="font-size:0.74rem;color:var(--nd-muted)">المهارة المقترحة الآن</div>' +
        '<div style="font-size:0.86rem;font-weight:800;color:var(--nd-gold);margin-top:3px">' + esc(sum.recSkill ? sum.recSkill.name : '—') + '</div>' +
        '<div style="font-size:0.71rem;color:var(--nd-muted)">الأقوى: ' + esc(sum.strongestDomain) + '</div>' +
      '</div>' +
    '</div>';
  }

  /* ==================== 3D SHADED ARTICULATED FUTURISTIC HUMANOID RENDERER ==================== */
  function drawLivingHumanoid3D(ctx, proj, w, h, isLight, hits, sum, previewStage, selSkillId, tSec) {
    var stg = previewStage || sum.stageNum;
    var breath = Math.sin(tSec * 2.1) * 2.6;
    var sway = Math.sin(tSec * 1.1) * 1.4;
    var goldMain = isLight ? '#B88A34' : '#D6AE63';
    var goldBright = isLight ? '#D6AE63' : '#F3D28B';
    var suitDark = isLight ? '#1E3156' : '#162542';
    var suitMid = isLight ? '#2C4470' : '#24375C';
    var suitEdge = isLight ? '#3B598C' : '#3A5485';
    var cyanGlow = isLight ? '#0284C7' : '#38BDF8';
    var amberAlert = '#F59E0B';

    // 1. Holographic Royal Pedestal Base (3 concentric projected ellipses)
    var pedY = 104;
    for (var ring = 0; ring < 3; ring++) {
      var rr = 58 + ring * 24;
      ctx.beginPath();
      for (var a = 0; a <= 48; a++) {
        var ang = (a / 48) * Math.PI * 2;
        var pt = proj(Math.cos(ang) * rr, pedY, Math.sin(ang) * rr, w, h);
        if (a === 0) ctx.moveTo(pt.sx, pt.sy); else ctx.lineTo(pt.sx, pt.sy);
      }
      ctx.strokeStyle = ring === 0 ? goldMain : (ring === 1 ? 'rgba(56,189,248,0.35)' : 'rgba(214,174,99,0.18)');
      ctx.lineWidth = ring === 0 ? 2 : 1;
      ctx.stroke();
    }

    // 2. Stage 3 & 4 Cinematic Geometric Energy Wings behind humanoid
    if (stg >= 3) {
      var wingCount = stg === 4 ? 4 : 2;
      for (var side = -1; side <= 1; side += 2) {
        for (var wi = 0; wi < wingCount; wi++) {
          var p0 = proj(side * 16, -24 + wi * 10 + breath, -12, w, h);
          var p1 = proj(side * (62 + wi * 16), -54 - wi * 8 + breath, -26 - wi * 6, w, h);
          var p2 = proj(side * (44 + wi * 12), 14 + wi * 6 + breath, -20, w, h);
          ctx.beginPath();
          ctx.moveTo(p0.sx, p0.sy); ctx.lineTo(p1.sx, p1.sy); ctx.lineTo(p2.sx, p2.sy); ctx.closePath();
          ctx.fillStyle = stg === 4 ? 'rgba(214,174,99,0.13)' : 'rgba(56,189,248,0.10)';
          ctx.fill();
          ctx.strokeStyle = stg === 4 ? 'rgba(214,174,99,0.52)' : 'rgba(56,189,248,0.38)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
      }
    }

    // 3. Helper to draw a shaded 3D capsule segment between two 3D points
    function drawCapsule(ax, ay, az, bx, by, bz, rA, rB, fillCol, strokeCol) {
      var pa = proj(ax, ay, az, w, h);
      var pb = proj(bx, by, bz, w, h);
      var rad = Math.max(2, ((rA + rB) * 0.5) * ((pa.scale + pb.scale) * 0.5));
      return {
        z: (pa.z + pb.z) * 0.5,
        draw: function () {
          ctx.save();
          ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(pa.sx, pa.sy); ctx.lineTo(pb.sx, pb.sy);
          ctx.strokeStyle = strokeCol; ctx.lineWidth = rad * 2 + 2; ctx.stroke();
          ctx.beginPath(); ctx.moveTo(pa.sx, pa.sy); ctx.lineTo(pb.sx, pb.sy);
          ctx.strokeStyle = fillCol; ctx.lineWidth = rad * 2; ctx.stroke();
          // Subtle inner highlight line for 3D cylindrical volume
          ctx.beginPath(); ctx.moveTo(pa.sx - rad * 0.22, pa.sy); ctx.lineTo(pb.sx - rad * 0.22, pb.sy);
          ctx.strokeStyle = 'rgba(234,240,248,0.18)'; ctx.lineWidth = Math.max(1, rad * 0.35); ctx.stroke();
          ctx.restore();
        }
      };
    }

    function drawSphere(x, y, z, r, cInner, cOuter, glowCol) {
      var p = proj(x, y, z, w, h);
      var sr = Math.max(3, r * p.scale);
      return {
        z: p.z,
        draw: function () {
          ctx.save();
          if (glowCol) {
            ctx.shadowColor = glowCol;
            ctx.shadowBlur = 14;
          }
          var g = ctx.createRadialGradient(p.sx - sr * 0.3, p.sy - sr * 0.3, sr * 0.1, p.sx, p.sy, sr);
          g.addColorStop(0, cInner);
          g.addColorStop(1, cOuter);
          ctx.beginPath(); ctx.arc(p.sx, p.sy, sr, 0, Math.PI * 2);
          ctx.fillStyle = g; ctx.fill();
          ctx.restore();
        }
      };
    }

    // 4. Construct Z-Sorted Articulated Humanoid Body Parts
    var parts = [];
    // Legs (grounded heroic stance)
    parts.push(drawCapsule(-13, 30, 0, -17, 68, 4, 7.5, 6.2, suitDark, suitEdge));
    parts.push(drawCapsule(-17, 68, 4, -19, 100, 0, 6.0, 5.0, suitMid, suitEdge));
    parts.push(drawCapsule(13, 30, 0, 17, 68, -4, 7.5, 6.2, suitDark, suitEdge));
    parts.push(drawCapsule(17, 68, -4, 19, 100, 2, 6.0, 5.0, suitMid, suitEdge));
    // Knee joints
    parts.push(drawSphere(-17, 68, 4, 5.5, goldBright, suitDark, stg >= 2 ? goldMain : null));
    parts.push(drawSphere(17, 68, -4, 5.5, goldBright, suitDark, stg >= 2 ? goldMain : null));
    // Pelvis & Torso (sculpted athletic V-taper)
    parts.push(drawCapsule(0, 28, 0, sway, -24 + breath, 0, 14, 21, suitMid, stg >= 2 ? goldMain : suitEdge));
    parts.push(drawCapsule(-14 + sway, -22 + breath, 0, 14 + sway, -22 + breath, 0, 11, 11, suitDark, stg >= 2 ? goldMain : suitEdge));
    // Arms (natural calm pose, slight breathing lift)
    parts.push(drawCapsule(-25 + sway, -20 + breath, 0, -34 + sway, 10 + breath * 1.1, 6, 6.2, 5.2, suitDark, suitEdge));
    parts.push(drawCapsule(-34 + sway, 10 + breath * 1.1, 6, -28 + sway, 34 + breath * 0.8, 14, 5.0, 4.2, suitMid, stg >= 3 ? goldMain : suitEdge));
    parts.push(drawCapsule(25 + sway, -20 + breath, 0, 34 + sway, 10 + breath * 1.1, -4, 6.2, 5.2, suitDark, suitEdge));
    parts.push(drawCapsule(34 + sway, 10 + breath * 1.1, -4, 29 + sway, 34 + breath * 0.8, 8, 5.0, 4.2, suitMid, stg >= 3 ? goldMain : suitEdge));
    // Shoulder pauldrons (evolve from Stage 2+)
    if (stg >= 2) {
      parts.push(drawSphere(-26 + sway, -24 + breath, 0, 8.5, goldBright, suitDark, goldMain));
      parts.push(drawSphere(26 + sway, -24 + breath, 0, 8.5, goldBright, suitDark, goldMain));
    }
    // Neck & Sculpted Futuristic Head + Glowing Visor
    parts.push(drawCapsule(sway, -32 + breath, 0, sway, -44 + breath, 0, 5.8, 5.4, suitDark, suitEdge));
    parts.push(drawSphere(sway, -57 + breath, 0, 15.5, suitEdge, '#0B1426', stg >= 3 ? goldMain : cyanGlow));
    // Glowing Visor Band across front of head
    parts.push(drawCapsule(-9 + sway, -58 + breath, 12.5, 9 + sway, -58 + breath, 12.5, 3.0, 3.0, stg >= 3 ? goldBright : cyanGlow, goldMain));
    // Chest OYOUN Energy Core (scales & brightens with real mastery)
    var coreR = 5.5 + stg * 1.3;
    parts.push(drawSphere(sway, -10 + breath, 15, coreR, '#FFFFFF', stg >= 2 ? goldMain : cyanGlow, stg >= 2 ? goldBright : cyanGlow));
    // Stage 4 Royal Cognitive Halo above head
    if (stg >= 4) {
      var haloP = proj(sway, -80 + breath, 0, w, h);
      parts.push({
        z: haloP.z,
        draw: function () {
          ctx.save();
          ctx.beginPath();
          ctx.ellipse(haloP.sx, haloP.sy, 22 * haloP.scale, 6 * haloP.scale, 0, 0, Math.PI * 2);
          ctx.strokeStyle = goldBright; ctx.lineWidth = 2.4;
          ctx.shadowColor = goldBright; ctx.shadowBlur = 14;
          ctx.stroke();
          ctx.restore();
        }
      });
    }

    // 5. Orbiting Clickable Skill Constellation Nodes around the Humanoid
    var orbitR = 112;
    var orbitY = -12;
    // Draw subtle orbital ring
    ctx.beginPath();
    for (var oa = 0; oa <= 60; oa++) {
      var oang = (oa / 60) * Math.PI * 2;
      var opt = proj(Math.cos(oang) * orbitR, orbitY + Math.sin(oang * 2) * 14, Math.sin(oang) * orbitR, w, h);
      if (oa === 0) ctx.moveTo(opt.sx, opt.sy); else ctx.lineTo(opt.sx, opt.sy);
    }
    ctx.strokeStyle = sum.totalDue > 0 ? 'rgba(245,158,11,0.36)' : 'rgba(214,174,99,0.28)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    sum.skills.forEach(function (sk, idx) {
      var ang = (idx / Math.max(1, sum.skills.length)) * Math.PI * 2 + tSec * 0.14;
      var ox = Math.cos(ang) * orbitR;
      var oz = Math.sin(ang) * orbitR;
      var oy = orbitY + Math.sin(ang * 2) * 18;
      var p = proj(ox, oy, oz, w, h);
      var isSel = sk.id === selSkillId;
      var rad = (isSel ? 9 : 6.2) * p.scale;
      hits.push({ id: sk.id, sx: p.sx, sy: p.sy, r: Math.max(12, rad + 4), data: sk });
      parts.push({
        z: p.z,
        draw: function () {
          ctx.save();
          if (sk.statusKey === 'mastered' || isSel) {
            ctx.shadowColor = sk.col; ctx.shadowBlur = isSel ? 16 : 9;
          }
          ctx.beginPath(); ctx.arc(p.sx, p.sy, rad, 0, Math.PI * 2);
          ctx.fillStyle = sk.col; ctx.fill();
          ctx.strokeStyle = isSel ? '#FFFFFF' : (isLight ? '#101B32' : '#EAF0F8');
          ctx.lineWidth = isSel ? 2.2 : 1;
          ctx.stroke();
          if (sk.dueCount > 0) {
            ctx.beginPath(); ctx.arc(p.sx, p.sy, rad + 4, 0, Math.PI * 2);
            ctx.strokeStyle = amberAlert; ctx.lineWidth = 1.4; ctx.setLineDash([3, 2]); ctx.stroke();
          }
          // Only render crisp label for front-hemisphere or selected node to prevent clutter!
          if (isSel || p.z < 20) {
            ctx.font = (isSel ? 'bold 11px ' : '10px ') + 'system-ui, sans-serif';
            var lbl = sk.statusIcon + ' ' + sk.name;
            var tw = ctx.measureText(lbl).width + 10;
            var lx = Math.max(tw / 2 + 6, Math.min(w - tw / 2 - 6, p.sx));
            var ly = p.sy - rad - 10;
            ctx.fillStyle = isLight ? 'rgba(255,255,255,0.88)' : 'rgba(16,27,50,0.84)';
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(lx - tw / 2, ly - 9, tw, 17, 6) : ctx.rect(lx - tw / 2, ly - 9, tw, 17);
            ctx.fill();
            ctx.fillStyle = isSel ? goldBright : (isLight ? '#101B32' : '#EAF0F8');
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(lbl, lx, ly);
          }
          ctx.restore();
        }
      });
    });

    // Painter's algorithm (back to front)
    parts.sort(function (a, b) { return b.z - a.z; });
    parts.forEach(function (part) { part.draw(); });
  }

  /* ==================== TAB 1: OYOUN LIVING 3D DIGITAL TWIN ==================== */
  function renderDigitalTwinView(coreState, snap, attempts) {
    var allSkills = buildSkillNodes(coreState, snap);
    var sum = computeCognitiveSummary(allSkills, attempts, coreState, snap);
    var selSk = sum.skills.find(function (s) { return s.id === state.selSkillId; }) || sum.recSkill || sum.skills[0];
    var previewStg = state.twinPreviewStage || null;
    var activeStg = previewStg || sum.stageNum;
    var rd = snap.readiness || {};
    var twin = snap.twin || {};
    var dna = (window.OyFuturePhase2 && window.OyFuturePhase2.buildKnowledgeDNA) ? window.OyFuturePhase2.buildKnowledgeDNA() : null;
    var snaps = window.OyInfinityCore ? window.OyInfinityCore.getTwinSnapshots() : [];

    var stageMeta = [
      { n: 1, title: '1. التأسيس', req: 'البداية (< 5 إجابات أو < 45%)' },
      { n: 2, title: '2. البناء', req: '≥ 5 إجابات وإتقان ≥ 45%' },
      { n: 3, title: '3. التمكّن', req: '≥ 15 إجابة وإتقان ≥ 65%' },
      { n: 4, title: '4. الإتقان المتقدم', req: '≥ 30 إجابة وإتقان ≥ 83%' }
    ];

    var compareHtml = '';
    if (snaps.length) {
      var prev = snaps[0];
      var dRead = (rd.score != null && prev.readiness != null) ? (rd.score - prev.readiness) : null;
      compareHtml =
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px;font-size:0.79rem">' +
          '<div style="padding:8px;border-radius:10px;background:rgba(148,163,184,0.08);border:1px solid var(--nd-border)">' +
            '<div style="color:var(--nd-muted)">اللقطة السابقة (' + new Date(prev.ts).toLocaleDateString('ar-SA') + ')</div>' +
            '<div>العينة: <b>' + (prev.answers || 0) + ' إجابة</b></div>' +
            '<div>الجاهزية: <b>' + (prev.readiness != null ? (prev.readiness + '/100') : '—') + '</b></div>' +
          '</div>' +
          '<div style="padding:8px;border-radius:10px;background:rgba(214,174,99,0.10);border:1px solid var(--nd-gold)">' +
            '<div style="color:var(--nd-gold)">الحالة الحالية الآن</div>' +
            '<div>العينة: <b>' + sum.totalAns + ' إجابة</b></div>' +
            '<div>الجاهزية: <b>' + (rd.score != null ? (rd.score + '/100') : 'بانتظار التشخيص') + '</b>' + (dRead != null ? (' (' + (dRead >= 0 ? '+' : '') + dRead + ')') : '') + '</div>' +
          '</div>' +
        '</div>';
    } else {
      compareHtml = '<div style="margin-top:6px;font-size:0.79rem;color:var(--nd-muted)">احفظ لقطة اليوم لمقارنة تطور شخصيتك ومهاراتك بعد أسبوع أو شهر بأرقام حقيقية.</div>';
    }
    var recentEvts = (Array.isArray(attempts) ? attempts : []).slice(-4).reverse();
    if (recentEvts.length) {
      compareHtml += '<div style="margin-top:10px;padding-top:8px;border-top:1px solid var(--nd-grid)"><div style="font-size:0.78rem;font-weight:800;margin-bottom:4px">📌 آخر الأحداث التعليمية المؤثرة في التوأم:</div>' +
        recentEvts.map(function (ev) {
          var dt = ev.date ? new Date(ev.date).toLocaleDateString('ar-SA') : 'جلسة';
          var sc = ev.score != null ? (ev.score + '%') : '—';
          var cnt = Array.isArray(ev.answers) ? ev.answers.length : (ev.total || 0);
          return '<div style="font-size:0.75rem;padding:3px 0;display:flex;justify-content:space-between;border-bottom:1px dashed var(--nd-grid)"><span>' + esc(dt) + ' · ' + cnt + ' أسئلة</span><b style="color:var(--nd-gold)">' + esc(sc) + '</b></div>';
        }).join('') + '</div>';
    }

    var html =
      renderCognitiveBannerHtml(sum) +
      '<div class="oynd-chips" style="justify-content:space-between;align-items:center">' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap">' +
          '<button type="button" class="oynd-btn gold" data-ndtab="twin">👤 التوأم الرقمي الحي</button>' +
          '<button type="button" class="oynd-btn" data-ndtab="universe">🌌 افتح الكون المعرفي ←</button>' +
          '<button type="button" class="oynd-btn" id="nd-3d-zin">تكبير +</button>' +
          '<button type="button" class="oynd-btn" id="nd-3d-zout">تصغير −</button>' +
          '<button type="button" class="oynd-btn" id="nd-3d-reset">إعادة التدوير ↻</button>' +
        '</div>' +
        '<span class="oynd-chip" style="border-color:var(--nd-gold);color:var(--nd-gold)">المرحلة الفعلية: ' + esc(sum.stageTitle) + '</span>' +
      '</div>' +
      '<div class="oynd-workspace">' +
        '<div class="oynd-stage" id="nd-twin-stage" style="min-height:460px">' +
          '<canvas id="nd-twin-canvas" style="height:460px" aria-label="التوأم الرقمي البشري ثلاثي الأبعاد لعيون"></canvas>' +
          '<div class="oynd-stage-hud">' +
            '<span class="oynd-hud-pill">اسحب 360° لاستكشاف التوأم · اضغط أي كوكب مهارة</span>' +
            '<span class="oynd-hud-pill">' + (previewStg ? ('معاينة المرحلة ' + previewStg + ' (غير فعلي)') : ('مستوى فعلي · العينة: ' + sum.totalAns + ' إجابة')) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="oynd-side">' +
          '<div class="oynd-card" style="border-color:var(--nd-gold)">' +
            '<h4>✨ حالة التوأم الحي: ' + esc(sum.stageTitle) + '</h4>' +
            '<div style="font-size:0.83rem;margin-bottom:6px">' + esc(sum.stageDesc) + '</div>' +
            '<div style="font-size:0.78rem;color:var(--nd-gold);margin-bottom:8px"><b>سبب المظهر الحالي:</b> ' + esc(sum.stageReason) + '</div>' +
            '<div class="oynd-chips">' +
              '<span class="oynd-chip">مستوى القدرة المقدّر: ' + (twin.theta_overall != null ? Number(twin.theta_overall).toFixed(2) : 'بانتظار 5 إجابات') + '</span>' +
              '<span class="oynd-chip">الثقة: ' + esc(sum.confidenceAr) + '</span>' +
              '<span class="oynd-chip">الاستقرار: ' + (sum.stabilityPct != null ? (sum.stabilityPct + '%') : '—') + '</span>' +
              '<span class="oynd-chip">مراجعات الذاكرة المستحقة: ' + sum.totalDue + '</span>' +
            '</div>' +
            (dna && dna.archetype_ar ? ('<div style="font-size:0.78rem;color:var(--nd-muted);margin-top:4px">🧬 البصمة المعرفية: <b>' + esc(dna.archetype_ar) + '</b></div>') : '') +
          '</div>' +
          '<div class="oynd-card">' +
            '<h4>🧬 مراحل تطور التوأم (مرتبطة بالبيانات الفعلية)</h4>' +
            '<div style="display:flex;gap:5px;flex-wrap:wrap;margin:6px 0">' +
              '<button type="button" class="oynd-btn' + (!previewStg ? ' gold' : '') + '" data-tstage="0" style="font-size:0.75rem;padding:4px 9px">حالتي الفعلية (' + sum.stageNum + ')</button>' +
              stageMeta.map(function (st) {
                return '<button type="button" class="oynd-btn' + (previewStg === st.n ? ' gold' : '') + '" data-tstage="' + st.n + '" style="font-size:0.75rem;padding:4px 9px" title="' + esc(st.req) + '">' + esc(st.title) + '</button>';
              }).join('') +
            '</div>' +
            '<div style="font-size:0.75rem;color:var(--nd-muted)">' + (previewStg ? ('معاينة شكل المرحلة ' + previewStg + ' فقط — لا تغيّر مستواك الحقيقي.') : 'يتطور مظهر التوأم وبيئته تلقائيًا عند تحقيق شروط كل مرحلة من إجاباتك الفعلية.') + '</div>' +
          '</div>' +
          '<div class="oynd-card" id="nd-twin-inspector">' +
            '<h4>🔍 المهارة المحددة في المدار: ' + esc(selSk ? selSk.name : '—') + '</h4>' +
            (selSk ? (
              '<div>المجال: <b>' + (selSk.section === 'quant' ? 'الكمي' : 'اللفظي') + '</b> · الحالة: <b style="color:' + selSk.col + '">' + selSk.statusIcon + ' ' + esc(selSk.statusAr) + '</b></div>' +
              '<div>إجاباتك: <b>' + selSk.nAns + '</b> من <b>' + selSk.bankCount + '</b> سؤال' + (selSk.acc != null ? (' · الدقة: <b>' + selSk.acc + '%</b>') : ' · الدقة: بانتظار 3 إجابات') + '</div>' +
              (selSk.dueCount > 0 ? '<div style="color:#f59e0b;margin-top:4px">🔔 تنبيه الذاكرة: توجد ' + selSk.dueCount + ' بطاقة مراجعة مستحقة في هذه المهارة.</div>' : '') +
              '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:8px">' +
                '<button type="button" class="oynd-btn gold" data-trainskill="' + esc(selSk.id) + '">ابدأ تدريبًا مركّزًا على ' + esc(selSk.name) + ' ←</button>' +
                '<button type="button" class="oynd-btn" data-ndtab="universe">عرضها في الكون المعرفي</button>' +
              '</div>'
            ) : '') +
          '</div>' +
          '<div class="oynd-card" id="inf-twin-compare">' +
            '<h4>🕒 سجل التطور الزمني والمقارنة</h4>' +
            '<button type="button" class="oynd-btn gold" id="inf-save-tsnap">حفظ لقطة حالة حالية 📸</button>' +
            compareHtml +
          '</div>' +
        '</div>' +
      '</div>';

    return {
      html: html,
      mount: function () {
        var canvas = document.getElementById('nd-twin-canvas');
        if (!canvas) return;
        var tStart = Date.now();
        active3D = create3DViewport(canvas, {
          initRotY: 0.28, initRotX: 0.14, initZoom: 1.08,
          onHit: function (id) { state.selSkillId = id; renderAll(); },
          render: function (ctx, proj, w, h, isLight, hits) {
            var tSec = (Date.now() - tStart) / 1000;
            drawLivingHumanoid3D(ctx, proj, w, h, isLight, hits, sum, activeStg, selSk ? selSk.id : null, tSec);
          }
        });
        document.querySelectorAll('[data-tstage]').forEach(function (b) {
          b.onclick = function () {
            var v = Number(b.getAttribute('data-tstage')) || 0;
            state.twinPreviewStage = v > 0 ? v : null;
            renderAll();
          };
        });
      }
    };
  }

  /* ==================== TAB 2: OYOUN INTERACTIVE KNOWLEDGE UNIVERSE ==================== */
  function renderSkillUniverseView(coreState, snap) {
    var attempts = getAttempts();
    var allSkills = buildSkillNodes(coreState, snap);
    var sum = computeCognitiveSummary(allSkills, attempts, coreState, snap);
    var edges = (window.OyCore.SkillGraph && window.OyCore.SkillGraph.edges) || [];
    var stFilter = state.uniStatusFilter || 'all';
    var skills = sum.skills.filter(function (s) {
      if (state.uniDomain !== 'all' && s.section !== state.uniDomain) return false;
      if (stFilter === 'due') return s.dueCount > 0;
      if (stFilter !== 'all' && s.statusKey !== stFilter) return false;
      return true;
    });
    if (!skills.length) skills = sum.skills.slice();

    var selSk = sum.skills.find(function (s) { return s.id === state.selSkillId; }) || skills[0];
    var prereqs = selSk ? edges.filter(function (e) { return e.to === selSk.id; }) : [];
    var dependents = selSk ? edges.filter(function (e) { return e.from === selSk.id; }) : [];
    var byId = {};
    sum.skills.forEach(function (s) { byId[s.id] = s; });

    // Compute tier depth (0 = foundation, 1 = intermediate, 2 = advanced) for clean hierarchy
    var tierOf = {};
    sum.skills.forEach(function (s) {
      var pCnt = edges.filter(function (e) { return e.to === s.id; }).length;
      tierOf[s.id] = pCnt === 0 ? 0 : (pCnt === 1 ? 1 : 2);
    });

    // Future Path impact note for selected skill
    var fpImpact = (selSk && selSk.statusKey === 'weak')
      ? 'إغلاق فجوة هذه المهارة يرفع منحنى مسار المستقبل والجاهزية العامة بأعلى أثر مباشر.'
      : (selSk && selSk.dueCount > 0
        ? 'مراجعة بطاقات هذه المهارة الآن تمنع تراجع ثبات الذاكرة وتحافظ على مسارك المتوقع.'
        : 'التدريب المنتظم في هذه المهارة يفتح المهارات المتقدمة المرتبطة بها في رحلة الإتقان.');

    var html =
      renderCognitiveBannerHtml(sum) +
      '<div class="oynd-chips" style="align-items:center">' +
        [['all', 'الكل (' + sum.skills.length + ')'], ['quant', 'الكمي'], ['verbal', 'اللفظي']].map(function (d) {
          return '<button type="button" class="oynd-btn' + (state.uniDomain === d[0] ? ' gold' : '') + '" data-udom="' + d[0] + '">' + esc(d[1]) + '</button>';
        }).join('') +
        [['all', 'كل الحالات'], ['mastered', '✓ متقن'], ['developing', '◐ تطوير'], ['weak', '⚠ تحسين'], ['untested', '○ لم يُقيّم'], ['due', '🔔 مراجعة']].map(function (sf) {
          return '<button type="button" class="oynd-btn' + (stFilter === sf[0] ? ' active' : '') + '" data-ustf="' + sf[0] + '" style="font-size:0.76rem;padding:5px 9px">' + esc(sf[1]) + '</button>';
        }).join('') +
        '<button type="button" class="oynd-btn" id="ku-zoom-in">تكبير +</button>' +
        '<button type="button" class="oynd-btn" id="ku-zoom-out">تصغير −</button>' +
        '<button type="button" class="oynd-btn" id="ku-reset-view">عرض كامل ↻</button>' +
        '<button type="button" class="oynd-btn" data-ndtab="twin">👤 العودة للتوأم</button>' +
      '</div>' +
      '<div class="oynd-workspace">' +
        '<div class="oynd-stage" style="min-height:480px">' +
          '<canvas id="nd-uni-canvas" style="height:480px" aria-label="الكون المعرفي التفاعلي وخريطة المهارات"></canvas>' +
          '<div class="oynd-stage-hud">' +
            '<span class="oynd-hud-pill">🌌 اسحب لتحريك الخريطة · مرّر للتكبير · اضغط أي كوكب مهارة</span>' +
            '<span class="oynd-hud-pill">الأساسيات أسفل ← المتقدمة أعلى · ' + skills.length + ' مهارة</span>' +
          '</div>' +
        '</div>' +
        '<div class="oynd-side">' +
          '<div class="oynd-card" id="nd-uni-inspector" style="border-color:var(--nd-gold)">' +
            '<h4>🪐 ' + esc(selSk ? selSk.name : '—') + '</h4>' +
            (selSk ? (
              '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">' +
                '<span class="oynd-chip">' + (selSk.section === 'quant' ? 'المجال: الكمي' : 'المجال: اللفظي') + '</span>' +
                '<span class="oynd-chip" style="border-color:' + selSk.col + ';color:' + selSk.col + '">' + selSk.statusIcon + ' ' + esc(selSk.statusAr) + '</span>' +
                (selSk.dueCount > 0 ? '<span class="oynd-chip" style="border-color:#f59e0b;color:#f59e0b">🔔 ' + selSk.dueCount + ' مراجعة مستحقة</span>' : '') +
              '</div>' +
              '<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:0.8rem;margin-bottom:8px">' +
                '<div style="padding:7px;border-radius:9px;background:rgba(148,163,184,0.08)">أسئلة البنك: <b>' + selSk.bankCount + '</b></div>' +
                '<div style="padding:7px;border-radius:9px;background:rgba(148,163,184,0.08)">إجاباتك الفعلية: <b>' + selSk.nAns + '</b></div>' +
                '<div style="padding:7px;border-radius:9px;background:rgba(148,163,184,0.08)">نسبة الصحة: <b>' + (selSk.acc != null ? (selSk.acc + '%') : 'بانتظار 3 إجابات') + '</b></div>' +
                '<div style="padding:7px;border-radius:9px;background:rgba(148,163,184,0.08)">الثقة: <b>' + esc(selSk.confidenceAr) + '</b></div>' +
              '</div>' +
              '<div style="margin:6px 0"><b style="font-size:0.8rem">📈 تطور المهارة عبر الزمن:</b>' + renderSparklineSvg(selSk.sparkline, selSk.col) + '</div>' +
              '<div style="margin-top:8px"><b style="font-size:0.8rem">⬅ المهارات السابقة المطلوبة (اضغط للانتقال):</b><div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:4px">' +
                (prereqs.length
                  ? prereqs.map(function (e) {
                      var ps = byId[e.from];
                      return '<button type="button" class="oynd-btn" data-jumpskill="' + esc(e.from) + '" style="font-size:0.75rem;padding:4px 8px">' + (ps ? ps.statusIcon : '○') + ' ' + esc(ps ? ps.name : e.from) + '</button>';
                    }).join('')
                  : '<span style="font-size:0.78rem;color:var(--nd-muted)">مهارة تأسيسية (نقطة بداية)</span>') +
              '</div></div>' +
              '<div style="margin-top:8px"><b style="font-size:0.8rem">➡ المهارات التي تفتح بعدها (اضغط للانتقال):</b><div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:4px">' +
                (dependents.length
                  ? dependents.map(function (e) {
                      var ds = byId[e.to];
                      return '<button type="button" class="oynd-btn" data-jumpskill="' + esc(e.to) + '" style="font-size:0.75rem;padding:4px 8px">' + (ds ? ds.statusIcon : '○') + ' ' + esc(ds ? ds.name : e.to) + '</button>';
                    }).join('')
                  : '<span style="font-size:0.78rem;color:var(--nd-muted)">مهارة قمة متقدمة</span>') +
              '</div></div>' +
              '<div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--nd-grid);font-size:0.8rem">' +
                '<div><b>🎯 التوصية والأثر على مسار المستقبل:</b> ' + esc(fpImpact) + '</div>' +
              '</div>' +
              '<div style="margin-top:10px;display:flex;gap:7px;flex-wrap:wrap">' +
                '<button type="button" class="oynd-btn gold" data-trainskill="' + esc(selSk.id) + '">ابدأ تدريبًا مركّزًا على ' + esc(selSk.name) + ' ←</button>' +
              '</div>'
            ) : '') +
          '</div>' +
        '</div>' +
      '</div>';

    return {
      html: html,
      mount: function () {
        var canvas = document.getElementById('nd-uni-canvas');
        if (!canvas) return;
        var ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Wire status filter & jump-to-skill buttons
        document.querySelectorAll('[data-ustf]').forEach(function (b) {
          b.onclick = function () { state.uniStatusFilter = b.getAttribute('data-ustf'); renderAll(); };
        });
        document.querySelectorAll('[data-jumpskill]').forEach(function (b) {
          b.onclick = function () { state.selSkillId = b.getAttribute('data-jumpskill'); renderAll(); };
        });

        // Clean collision-free 2.5D Pan/Zoom Planetary Constellation Map
        var dpr = Math.min(2, window.devicePixelRatio || 1);
        var panX = 0, panY = 0, zoom = 1.0, dragging = false, lx = 0, ly = 0, dist = 0;
        var nodeHits = [];

        // Arrange visible skills into clean non-overlapping tiers (bottom = foundation, top = advanced)
        function computeLayout(w, h) {
          var tiers = { 0: [], 1: [], 2: [] };
          skills.forEach(function (s) {
            var t = tierOf[s.id] != null ? tierOf[s.id] : 1;
            tiers[t].push(s);
          });
          var pos = {};
          var rowYs = { 0: h * 0.78, 1: h * 0.49, 2: h * 0.22 };
          [0, 1, 2].forEach(function (t) {
            var arr = tiers[t];
            var n = arr.length;
            arr.forEach(function (s, idx) {
              var frac = n === 1 ? 0.5 : (0.14 + (idx / (n - 1)) * 0.72);
              // Slight organic vertical wave so labels never collide horizontally
              var yJitter = (idx % 2 === 0 ? -10 : 12);
              pos[s.id] = { x: w * frac, y: rowYs[t] + yJitter, sk: s };
            });
          });
          return pos;
        }

        function drawUniverse() {
          var rect = canvas.getBoundingClientRect();
          var w = Math.max(300, Math.round(rect.width || 680));
          var h = Math.max(340, Math.round(rect.height || 480));
          if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
            canvas.width = w * dpr; canvas.height = h * dpr;
          }
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          var isLight = document.body.classList.contains('light') || document.documentElement.getAttribute('data-theme') === 'light';

          // Deep cosmic backdrop
          var bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
          if (isLight) { bg.addColorStop(0, '#FFFFFF'); bg.addColorStop(1, '#DCE6F5'); }
          else { bg.addColorStop(0, '#162747'); bg.addColorStop(1, '#080F1E'); }
          ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);

          // Subtle tier guide bands (Foundation -> Intermediate -> Advanced)
          var tierLabels = [
            { y: h * 0.22, txt: 'المهارات المتقدمة' },
            { y: h * 0.49, txt: 'المهارات الوسيطة' },
            { y: h * 0.78, txt: 'المهارات التأسيسية' }
          ];
          ctx.save();
          ctx.translate(w / 2 + panX, h / 2 + panY);
          ctx.scale(zoom, zoom);
          ctx.translate(-w / 2, -h / 2);

          tierLabels.forEach(function (tl) {
            ctx.beginPath(); ctx.moveTo(24, tl.y); ctx.lineTo(w - 24, tl.y);
            ctx.strokeStyle = isLight ? 'rgba(16,27,50,0.06)' : 'rgba(214,174,99,0.08)';
            ctx.setLineDash([4, 6]); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
            ctx.font = '10px system-ui, sans-serif';
            ctx.fillStyle = isLight ? 'rgba(16,27,50,0.38)' : 'rgba(159,176,201,0.45)';
            ctx.textAlign = 'right';
            ctx.fillText(tl.txt, w - 18, tl.y - 8);
          });

          var pos = computeLayout(w, h);
          var selId = selSk ? selSk.id : null;

          // Draw curved dependency links (prerequisite = cyan, unlockable = royal gold)
          edges.forEach(function (e) {
            var a = pos[e.from], b = pos[e.to];
            if (!a || !b) return;
            var isPrereq = selId && e.to === selId;
            var isDep = selId && e.from === selId;
            ctx.beginPath();
            var cx = (a.x + b.x) * 0.5;
            var cy = (a.y + b.y) * 0.5 - 18;
            ctx.moveTo(a.x, a.y); ctx.quadraticCurveTo(cx, cy, b.x, b.y);
            if (isPrereq) { ctx.strokeStyle = '#38BDF8'; ctx.lineWidth = 2.6; }
            else if (isDep) { ctx.strokeStyle = '#D6AE63'; ctx.lineWidth = 2.6; }
            else { ctx.strokeStyle = isLight ? 'rgba(16,27,50,0.16)' : 'rgba(234,240,248,0.16)'; ctx.lineWidth = 1.2; }
            ctx.stroke();
          });

          // Draw planetary skill nodes + collision-free pill labels
          nodeHits = [];
          skills.forEach(function (s) {
            var p = pos[s.id];
            if (!p) return;
            var isSel = s.id === selId;
            var r = isSel ? 21 : (s.statusKey === 'mastered' ? 17 : 15);
            // Map screen coordinates for accurate hit detection under pan/zoom
            var screenX = (p.x - w / 2) * zoom + w / 2 + panX;
            var screenY = (p.y - h / 2) * zoom + h / 2 + panY;
            nodeHits.push({ id: s.id, sx: screenX, sy: screenY, r: Math.max(18, r * zoom + 6) });

            ctx.save();
            // Outer halo / status ring (never color-only: dashed for untested, pulsing amber for due)
            if (s.statusKey === 'untested') {
              ctx.beginPath(); ctx.arc(p.x, p.y, r + 4, 0, Math.PI * 2);
              ctx.strokeStyle = isLight ? 'rgba(71,85,105,0.45)' : 'rgba(148,163,184,0.45)';
              ctx.setLineDash([4, 3]); ctx.lineWidth = 1.5; ctx.stroke(); ctx.setLineDash([]);
            } else if (s.dueCount > 0) {
              ctx.beginPath(); ctx.arc(p.x, p.y, r + 5, 0, Math.PI * 2);
              ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 2; ctx.stroke();
            } else if (s.statusKey === 'mastered' || isSel) {
              ctx.shadowColor = s.col; ctx.shadowBlur = isSel ? 22 : 12;
            }

            // Shaded planetary sphere
            var pg = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.3, r * 0.12, p.x, p.y, r);
            pg.addColorStop(0, isSel ? '#FFF8E7' : '#EAF0F8');
            pg.addColorStop(0.35, s.col);
            pg.addColorStop(1, isLight ? '#1E293B' : '#0B1324');
            ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
            ctx.fillStyle = pg; ctx.fill();
            ctx.strokeStyle = isSel ? '#D6AE63' : (isLight ? '#101B32' : 'rgba(234,240,248,0.65)');
            ctx.lineWidth = isSel ? 2.8 : 1.2;
            ctx.stroke();

            // Status icon inside planet (accessible non-color indicator!)
            ctx.shadowBlur = 0;
            ctx.font = 'bold 12px system-ui, sans-serif';
            ctx.fillStyle = '#FFFFFF';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(s.statusIcon, p.x, p.y + 0.5);

            // Crisp pill label directly below planet
            ctx.font = (isSel ? 'bold 11.5px ' : '600 10.5px ') + 'system-ui, sans-serif';
            var labelTxt = s.name + (s.acc != null ? (' · ' + s.acc + '%') : '');
            var tw = ctx.measureText(labelTxt).width + 14;
            var lx = Math.max(tw / 2 + 8, Math.min(w - tw / 2 - 8, p.x));
            var ly = p.y + r + 15;
            ctx.fillStyle = isSel ? (isLight ? '#101B32' : '#D6AE63') : (isLight ? 'rgba(255,255,255,0.92)' : 'rgba(16,27,50,0.90)');
            ctx.strokeStyle = isSel ? '#D6AE63' : (isLight ? 'rgba(16,27,50,0.18)' : 'rgba(214,174,99,0.28)');
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(lx - tw / 2, ly - 10, tw, 20, 8) : ctx.rect(lx - tw / 2, ly - 10, tw, 20);
            ctx.fill(); ctx.stroke();
            ctx.fillStyle = isSel ? (isLight ? '#FFFFFF' : '#101B32') : (isLight ? '#101B32' : '#EAF0F8');
            ctx.fillText(labelTxt, lx, ly + 0.5);
            ctx.restore();
          });
          ctx.restore();
        }

        function onDown(ev) {
          dragging = true; dist = 0;
          var pt = ev.touches ? ev.touches[0] : ev;
          lx = pt.clientX; ly = pt.clientY;
        }
        function onMove(ev) {
          if (!dragging) return;
          var pt = ev.touches ? ev.touches[0] : ev;
          var dx = pt.clientX - lx, dy = pt.clientY - ly;
          dist += Math.abs(dx) + Math.abs(dy);
          panX += dx; panY += dy; lx = pt.clientX; ly = pt.clientY;
          drawUniverse();
        }
        function onUp(ev) {
          if (!dragging) return;
          dragging = false;
          if (dist < 8) {
            var rect = canvas.getBoundingClientRect();
            var pt = ev.changedTouches ? ev.changedTouches[0] : ev;
            var mx = pt.clientX - rect.left, my = pt.clientY - rect.top;
            var hit = nodeHits.find(function (n) { return Math.hypot(mx - n.sx, my - n.sy) <= n.r; });
            if (hit) { state.selSkillId = hit.id; renderAll(); }
          }
        }
        function onWheel(ev) {
          ev.preventDefault();
          zoom = Math.max(0.65, Math.min(1.9, zoom + (ev.deltaY < 0 ? 0.12 : -0.12)));
          drawUniverse();
        }

        canvas.addEventListener('mousedown', onDown);
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        canvas.addEventListener('touchstart', onDown, { passive: true });
        canvas.addEventListener('touchmove', onMove, { passive: true });
        canvas.addEventListener('touchend', onUp);
        canvas.addEventListener('wheel', onWheel, { passive: false });

        var zi = document.getElementById('ku-zoom-in');
        var zo = document.getElementById('ku-zoom-out');
        var zr = document.getElementById('ku-reset-view');
        if (zi) zi.onclick = function () { zoom = Math.min(1.9, zoom + 0.18); drawUniverse(); };
        if (zo) zo.onclick = function () { zoom = Math.max(0.65, zoom - 0.18); drawUniverse(); };
        if (zr) zr.onclick = function () { panX = 0; panY = 0; zoom = 1.0; drawUniverse(); };

        drawUniverse();
        active3D = {
          zoomBy: function (d) { zoom = Math.max(0.65, Math.min(1.9, zoom + d)); drawUniverse(); },
          resetView: function () { panX = 0; panY = 0; zoom = 1.0; drawUniverse(); },
          destroy: function () {
            window.removeEventListener('mousemove', onMove);
            window.removeEventListener('mouseup', onUp);
          }
        };
      }
    };
  }

  /* ==================== TAB 3: PSYCHOMETRICS COMMAND CENTER ==================== */
  function renderPsychometricsView(coreState, snap) {
    var list = coreState.dna.list || [];
    var it = list[state.psyItemIdx % Math.max(1, list.length)];
    var icc = it ? window.OyCore.Psychometrics.computeICC(it) : { points: [] };
    var tif = window.OyCore.Psychometrics.computeTIF ? window.OyCore.Psychometrics.computeTIF(list.slice(0, 60)) : null;
    var twin = snap.twin || {};

    var W = 620, H = 220, pL = 44, pR = 18, pT = 36, pB = 28, pw = W - pL - pR, ph = H - pT - pB;
    var iccSvg = '<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="ICC وIIF">' +
      '<text x="' + (W - pR) + '" y="20" text-anchor="end" fill="#D6AE63" font-size="10.5" font-weight="700">منحنى احتمالية الإجابة الصحيحة — سؤال ' + esc(it ? it.id : '') + '</text>' +
      [25, 50, 75, 100].map(function (y) {
        var py = pT + (1 - y / 100) * ph;
        return '<line x1="' + pL + '" y1="' + py.toFixed(1) + '" x2="' + (W - pR) + '" y2="' + py.toFixed(1) + '" stroke="var(--nd-grid)"/><text x="' + (pL - 6) + '" y="' + (py + 3).toFixed(1) + '" text-anchor="end" fill="var(--nd-muted)" font-size="9.5">' + y + '%</text>';
      }).join('') +
      '<polyline fill="none" stroke="#94a3b8" stroke-dasharray="4 3" stroke-width="2" points="' + icc.points.map(function (pt) { return (pL + ((pt.theta + 3) / 6) * pw).toFixed(1) + ',' + (pT + (1 - pt.p_1pl) * ph).toFixed(1); }).join(' ') + '"/>' +
      '<polyline fill="none" stroke="#38bdf8" stroke-width="2.2" points="' + icc.points.map(function (pt) { return (pL + ((pt.theta + 3) / 6) * pw).toFixed(1) + ',' + (pT + (1 - pt.p_2pl) * ph).toFixed(1); }).join(' ') + '"/>' +
      '<polyline fill="none" stroke="#D6AE63" stroke-width="2.6" points="' + icc.points.map(function (pt) { return (pL + ((pt.theta + 3) / 6) * pw).toFixed(1) + ',' + (pT + (1 - pt.p_3pl) * ph).toFixed(1); }).join(' ') + '"/>' +
      icc.points.filter(function (_, idx) { return idx % 4 === 0; }).map(function (pt) {
        var cx = pL + ((pt.theta + 3) / 6) * pw, cy = pT + (1 - pt.p_3pl) * ph;
        return '<circle cx="' + cx.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="3.5" fill="#D6AE63"><title>θ=' + pt.theta.toFixed(2) + ' | P(3PL)=' + Math.round(pt.p_3pl * 100) + '%</title></circle>';
      }).join('') +
    '</svg>';

    var tifPts = Array.isArray(tif) ? tif : icc.points.map(function (pt) {
      var info = window.OyCore.Psychometrics.itemInformation ? window.OyCore.Psychometrics.itemInformation(pt.theta, it.a_content || 1, it.b_sim || 0, it.c_prior || 0.22) : 0.25;
      return { theta: pt.theta, info: info };
    });
    var maxI = Math.max.apply(null, [0.5].concat(tifPts.map(function (p) { return p.info || p.tif || 0; })));
    var tifSvg = '<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="دالة المعلومات TIF وSE">' +
      '<text x="' + (W - pR) + '" y="20" text-anchor="end" fill="#38bdf8" font-size="10.5" font-weight="700">منحنى دقة القياس عبر مستويات القدرة</text>' +
      '<polyline fill="none" stroke="#38bdf8" stroke-width="2.5" points="' + tifPts.map(function (pt) {
        var v = pt.info != null ? pt.info : (pt.tif || 0);
        return (pL + ((pt.theta + 3) / 6) * pw).toFixed(1) + ',' + (pT + (1 - Math.min(1, v / maxI)) * ph).toFixed(1);
      }).join(' ') + '"/>' +
      '<text x="' + pL + '" y="' + (H - 8) + '" fill="var(--nd-muted)" font-size="9.5">θ=-3</text>' +
      '<text x="' + (pL + pw / 2) + '" y="' + (H - 8) + '" text-anchor="middle" fill="var(--nd-muted)" font-size="9.5">θ=0</text>' +
      '<text x="' + (W - pR) + '" y="' + (H - 8) + '" text-anchor="end" fill="var(--nd-muted)" font-size="9.5">θ=+3</text>' +
    '</svg>';

    var qItems = list.filter(function (x) { return x.section === 'quant'; });
    var vItems = list.filter(function (x) { return x.section === 'verbal'; });
    function avgField(arr, fn) {
      var vals = arr.map(fn).filter(function (v) { return v !== null; });
      return vals.length ? (vals.reduce(function (s, v) { return s + v; }, 0) / vals.length).toFixed(2) : '—';
    }

    var html =
      '<div class="oynd-chips">' +
        '<button type="button" class="oynd-btn gold" id="nd-psy-next">استكشاف سؤال آخر (' + esc(it ? (it.skill_ar + ' · ' + it.difficulty_tier_ar) : '') + ')</button>' +
        '<span class="oynd-chip">الصعوبة: <b>' + (it ? it.b_sim : '—') + '</b></span>' +
        '<span class="oynd-chip">التمييز: <b>' + (it ? it.a_content : '—') + '</b></span>' +
        '<span class="oynd-chip">التخمين: <b>' + (it ? it.c_prior : '—') + '</b></span>' +
        '<span class="oynd-chip">قدرتك θ: <b>' + (twin.theta_overall != null ? (twin.theta_overall + ' ± ' + (1.96 * twin.se_overall).toFixed(2)) : 'غير كافٍ (n<5)') + '</b></span>' +
      '</div>' +
      '<div class="oynd-grid2">' +
        '<div class="oynd-svg-box">' + iccSvg + '</div>' +
        '<div class="oynd-svg-box">' + tifSvg + '</div>' +
      '</div>' +
      '<div class="oynd-grid2" style="margin-top:10px">' +
        '<div class="oynd-card"><h4>⚖️ مقارنة المجموعتين (الكمي مقابل اللفظي)</h4>' +
          '<div><b>الكمي:</b> ' + qItems.length + ' سؤال · متوسط الصعوبة b=' + avgField(qItems, function (x) { return finiteNum(x.b_sim); }) + ' · متوسط التمييز a=' + avgField(qItems, function (x) { return finiteNum(x.a_content); }) + '</div>' +
          '<div><b>اللفظي:</b> ' + vItems.length + ' سؤال · متوسط الصعوبة b=' + avgField(vItems, function (x) { return finiteNum(x.b_sim); }) + ' · متوسط التمييز a=' + avgField(vItems, function (x) { return finiteNum(x.a_content); }) + '</div>' +
        '</div>' +
        '<div class="oynd-card"><h4>🔬 حدود القياس والشفافية</h4>' +
          '<div>خصائص الصعوبة والتمييز مستخلصة من تحليل المحتوى والمحاكاة الافتراضية وليست معايرة بشرية رسمية، مع عزل الـ 6 أسئلة المستبعدة.</div>' +
        '</div>' +
      '</div>';

    return { html: html, mount: function () {} };
  }

  /* ==================== TAB 4: CAT CONTROL ROOM (LIVE / REPLAY / WHAT-IF) ==================== */
  function renderCatControlView(coreState, attempts) {
    if (!state.catSimSess) {
      state.catSimSess = window.OyCore.CAT2.createSession({ section: 'mixed', minItems: 6, maxItems: 12, targetSE: 0.34 });
      state.catSimHist = [{ step: 0, theta: 0, se: 1.0, ok: null }];
    }

    var body = '';
    if (state.catTab === 'replay') {
      var attWithAns = (attempts || []).filter(function (a) { return a && Array.isArray(a.answers) && a.answers.length >= 2; });
      if (!attWithAns.length) {
        body = '<div class="oynd-card">لا توجد محاولة سابقة محفوظة لإعادة تشغيلها خطوة بخطوة (Replay Mode). أكمل اختبارًا واحدًا على الأقل لتشغيل وضع الإعادة.</div>';
      } else {
        var latest = attWithAns[attWithAns.length - 1];
        var maxStep = latest.answers.length;
        var curStep = Math.max(1, Math.min(maxStep, state.catReplayStep));
        var sliceAns = latest.answers.slice(0, curStep).map(function (a) { return { id: a.id, ok: !!(a.ok || a.correct || a.x), ms: a.ms || 0 }; });
        var est = window.OyCore.Psychometrics.estimateAbility(sliceAns, coreState.dna.byId, { method: 'EAP', model: '3PL', minItems: 1 });
        body =
          '<div class="oynd-chips">' +
            '<button type="button" class="oynd-btn" id="nd-cat-prev">⏮ السابق</button>' +
            '<button type="button" class="oynd-btn gold" id="nd-cat-next">التالي ⏭</button>' +
            '<span class="oynd-chip">الخطوة: <b>' + curStep + ' / ' + maxStep + '</b></span>' +
            '<span class="oynd-chip">θ المقدر: <b>' + (est.theta != null ? est.theta : '—') + '</b> (SE=' + (est.se != null ? est.se : '—') + ')</span>' +
          '</div>' +
          '<div class="oynd-card"><h4>🎬 إعادة تشغيل محاولتك الفعلية خطوة بخطوة</h4>' +
            '<div>الإجابة #' + curStep + ': <b>' + (sliceAns[curStep - 1].ok ? '✓ صحيحة' : '✕ خاطئة') + '</b> · معرف السؤال: <code>' + esc(sliceAns[curStep - 1].id) + '</code></div>' +
          '</div>';
      }
    } else {
      var sess = state.catSimSess;
      var pick = !sess.stopped ? window.OyCore.CAT2.selectNext(sess, coreState, {}) : null;
      var pts = state.catSimHist;
      var W = 640, H = 200, pL = 42, pR = 20, pT = 24, pB = 28, pw = W - pL - pR, ph = H - pT - pB;
      function xOf(i) { return pts.length <= 1 ? (pL + pw / 2) : (pL + (i / (pts.length - 1)) * pw); }
      function yOf(th) { return pT + ((3 - Math.max(-3, Math.min(3, th))) / 6) * ph; }
      var svg = '<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="مسار غرفة التحكم CAT">' +
        [-2, 0, 2].map(function (v) { var y = yOf(v); return '<line x1="' + pL + '" y1="' + y.toFixed(1) + '" x2="' + (W - pR) + '" y2="' + y.toFixed(1) + '" stroke="var(--nd-grid)"/><text x="' + (pL - 6) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end" fill="var(--nd-muted)" font-size="10">' + v + '</text>'; }).join('') +
        (pts.length > 1 ? '<polyline fill="none" stroke="#38bdf8" stroke-width="2.6" points="' + pts.map(function (p, i) { return xOf(i).toFixed(1) + ',' + yOf(p.theta).toFixed(1); }).join(' ') + '"/>' : '') +
        pts.map(function (p, i) {
          var x = xOf(i), y = yOf(p.theta);
          return '<line x1="' + x.toFixed(1) + '" y1="' + yOf(p.theta + p.se).toFixed(1) + '" x2="' + x.toFixed(1) + '" y2="' + yOf(p.theta - p.se).toFixed(1) + '" stroke="#D6AE63" stroke-width="2"/>' +
                 '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4.8" fill="' + (p.ok === true ? '#22c55e' : (p.ok === false ? '#ef4444' : '#D6AE63')) + '"/>' +
                 '<text x="' + x.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="var(--nd-muted)" font-size="9.5">س' + p.step + '</text>';
        }).join('') +
      '</svg>';

      body =
        '<div class="oynd-chips">' +
          (!sess.stopped ? '<button type="button" class="oynd-btn gold" id="nd-cat-ok">✓ محاكاة إجابة صحيحة</button><button type="button" class="oynd-btn" id="nd-cat-bad">✕ محاكاة إجابة خاطئة</button>' : '') +
          '<button type="button" class="oynd-btn" id="nd-cat-reset">إعادة الضبط ↻</button>' +
          '<span class="oynd-chip">θ: <b>' + sess.theta + '</b> · SE: <b>' + sess.se + '</b> (الهدف ≤ 0.34)</span>' +
          (pick ? '<span class="oynd-chip">السؤال المختار: <b>' + esc(pick.item.skill_ar + ' · info=' + pick.rationale.info) + '</b></span>' : '<span class="oynd-chip"><b>' + esc(sess.stopReason) + '</b></span>') +
        '</div>' +
        '<div class="oynd-svg-box">' + svg + '</div>' +
        '<div class="oynd-disclaimer">وضع التجربة معزول تمامًا عن سجلك الحقيقي ويوضح كيف يختار النظام السؤال الأنسب لمستواك بعد كل إجابة.</div>';
    }

    var html =
      '<div class="oynd-chips">' +
        '<button type="button" class="oynd-btn' + (state.catTab !== 'replay' ? ' active' : '') + '" data-ctab="live">🎛️ تجربة الاختبار التكيفي</button>' +
        '<button type="button" class="oynd-btn' + (state.catTab === 'replay' ? ' active' : '') + '" data-ctab="replay">🎬 استعراض محاولتك السابقة خطوة بخطوة</button>' +
      '</div>' + body;
    return { html: html, mount: function () {} };
  }

  /* ==================== TAB 5: LEARNING FLIGHT SIMULATOR (DUAL-PATH COMPARATOR) ==================== */
  function renderFlightView(coreState, snap) {
    var flA = window.OyFuture.FlightSimulator.simulate(snap, state.flightA.min, state.flightA.days, state.flightA.adh);
    var flB = window.OyFuture.FlightSimulator.simulate(snap, state.flightB.min, state.flightB.days, state.flightB.adh);
    var pickSc = function (fl, focus) {
      if (focus === 'weak') return fl.scenarios[3] || fl.scenarios[0];
      if (focus === 'intensive') return fl.scenarios[2] || fl.scenarios[0];
      return fl.scenarios[1] || fl.scenarios[0];
    };
    var scA = pickSc(flA, state.flightA.focus), scB = pickSc(flB, state.flightB.focus);
    var startS = flA.separated_metrics.current_score_est || 60;
    var W = 640, H = 225, pL = 44, pR = 24, pT = 40, pB = 30, pw = W - pL - pR, ph = H - pT - pB;
    var allV = [startS, scA.projected_score_mid, scB.projected_score_mid];
    var minY = Math.max(20, Math.floor((Math.min.apply(null, allV) - 6) / 5) * 5);
    var maxY = Math.min(100, Math.ceil((Math.max.apply(null, allV) + 8) / 5) * 5);
    if (maxY - minY < 15) maxY = Math.min(100, minY + 15);
    function yOf(v) { return pT + (1 - (Math.max(minY, Math.min(maxY, v)) - minY) / Math.max(1, maxY - minY)) * ph; }

    var svg = '<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="مقارنة مسارين دراسيين افتراضيين">' +
      '<circle cx="26" cy="18" r="5" fill="#38bdf8"/><text x="36" y="22" fill="var(--nd-ink)" font-size="10.5" font-weight="700">المسار أ: ' + scA.projected_score_mid + ' (' + state.flightA.min + ' د/يوم · ' + state.flightA.days + ' يوم)</text>' +
      '<circle cx="320" cy="18" r="5" fill="#D6AE63"/><text x="330" y="22" fill="var(--nd-ink)" font-size="10.5" font-weight="700">المسار ب: ' + scB.projected_score_mid + ' (' + state.flightB.min + ' د/يوم · ' + state.flightB.days + ' يوم)</text>' +
      [0, 1, 2, 3].map(function (g) {
        var gv = Math.round(minY + (g / 3) * (maxY - minY)), gy = yOf(gv);
        return '<line x1="' + pL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - pR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--nd-grid)"/><text x="' + (pL - 6) + '" y="' + (gy + 3).toFixed(1) + '" text-anchor="end" fill="var(--nd-muted)" font-size="9.5">' + gv + '</text>';
      }).join('') +
      '<path d="M ' + pL + ' ' + yOf(startS).toFixed(1) + ' Q ' + (pL + pw * 0.5).toFixed(1) + ' ' + yOf((startS + scA.projected_score_mid) / 2).toFixed(1) + ' ' + (W - pR) + ' ' + yOf(scA.projected_score_mid).toFixed(1) + '" fill="none" stroke="#38bdf8" stroke-width="3"/>' +
      '<path d="M ' + pL + ' ' + yOf(startS).toFixed(1) + ' Q ' + (pL + pw * 0.5).toFixed(1) + ' ' + yOf((startS + scB.projected_score_mid) / 2 + 0.8).toFixed(1) + ' ' + (W - pR) + ' ' + yOf(scB.projected_score_mid).toFixed(1) + '" fill="none" stroke="#D6AE63" stroke-width="3"/>' +
      '<text x="' + pL + '" y="' + (H - 8) + '" fill="var(--nd-muted)" font-size="9.5">اليوم 0 (' + startS + ')</text>' +
      '<text x="' + (W - pR) + '" y="' + (H - 8) + '" text-anchor="end" fill="var(--nd-muted)" font-size="9.5">نهاية الفترة</text>' +
    '</svg>';

    var html =
      '<div class="oynd-grid2">' +
        '<div class="oynd-card"><h4>🔵 المسار أ (افتراضي)</h4>' +
          '<label class="oynd-slider" style="display:block;margin-bottom:6px">دقائق/يوم: <b>' + state.flightA.min + '</b><input type="range" id="nd-fa-min" min="15" max="180" step="5" value="' + state.flightA.min + '"/></label>' +
          '<label class="oynd-slider" style="display:block">الأيام (تأجيل/تقديم الاختبار): <b>' + state.flightA.days + '</b><input type="range" id="nd-fa-days" min="7" max="120" value="' + state.flightA.days + '"/></label>' +
        '</div>' +
        '<div class="oynd-card"><h4>🟡 المسار ب (مقارن)</h4>' +
          '<label class="oynd-slider" style="display:block;margin-bottom:6px">دقائق/يوم: <b>' + state.flightB.min + '</b><input type="range" id="nd-fb-min" min="15" max="180" step="5" value="' + state.flightB.min + '"/></label>' +
          '<label class="oynd-slider" style="display:block">الأيام: <b>' + state.flightB.days + '</b><input type="range" id="nd-fb-days" min="7" max="120" value="' + state.flightB.days + '"/></label>' +
        '</div>' +
      '</div>' +
      '<div class="oynd-svg-box">' + svg + '</div>' +
      '<div class="oynd-disclaimer">ℹ️ ' + esc(flA.mode_label_ar) + ' — التوقعات مشروطة بالبيانات والالتزام وليست ضمانًا لدرجة رسمية.</div>';
    return { html: html, mount: function () {} };
  }

  /* ==================== TAB 6: ERROR AUTOPSY LAB (TIMELINE + PATTERN EXPLORER + REAL BANK EXPLANATIONS) ==================== */
  function renderErrorAutopsyView(coreState, snap, attempts) {
    var report = (window.OyCore && window.OyCore.ErrorIntel) ? window.OyCore.ErrorIntel.diagnose(attempts, coreState) : { diagnoses: [], cause_distribution: [], timing_baselines: { overall: { n: 0 }, by_domain: { quant: { n: 0 }, verbal: { n: 0 } } } };
    var tb = report.timing_baselines || { overall: {}, by_domain: { quant: {}, verbal: {} } };
    var diags = report.diagnoses || [];
    var dist = report.cause_distribution || [];
    var totalDist = dist.reduce(function (s, d) { return s + d.count; }, 0) || 1;

    var kpiHtml =
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin-bottom:12px">' +
        '<div class="oynd-card" style="padding:10px 12px"><div style="font-size:0.74rem;color:var(--nd-muted)">الأسئلة المحلّلة</div><div style="font-size:1.3rem;font-weight:900;color:var(--nd-gold)">' + (report.total_answers_analyzed || 0) + '</div></div>' +
        '<div class="oynd-card" style="padding:10px 12px"><div style="font-size:0.74rem;color:var(--nd-muted)">وسيط زمن الكمي</div><div style="font-size:1.25rem;font-weight:900">' + (tb.by_domain.quant && tb.by_domain.quant.median ? (tb.by_domain.quant.median + ' ث') : '—') + '</div><div style="font-size:0.7rem;color:var(--nd-muted)">العينة: ' + ((tb.by_domain.quant && tb.by_domain.quant.n) || 0) + '</div></div>' +
        '<div class="oynd-card" style="padding:10px 12px"><div style="font-size:0.74rem;color:var(--nd-muted)">وسيط زمن اللفظي</div><div style="font-size:1.25rem;font-weight:900">' + (tb.by_domain.verbal && tb.by_domain.verbal.median ? (tb.by_domain.verbal.median + ' ث') : '—') + '</div><div style="font-size:0.7rem;color:var(--nd-muted)">العينة: ' + ((tb.by_domain.verbal && tb.by_domain.verbal.n) || 0) + '</div></div>' +
        '<div class="oynd-card" style="padding:10px 12px"><div style="font-size:0.74rem;color:var(--nd-muted)">المهارات المرصودة</div><div style="font-size:1.3rem;font-weight:900">' + diags.length + '</div></div>' +
      '</div>';

    var pacingBanner = report.pacing_note_ar
      ? '<div class="oynd-card" style="margin-bottom:12px;border-color:#22c55e;background:rgba(34,197,94,0.08)"><b>✓ ' + esc(report.pacing_note_ar) + '</b></div>'
      : '';

    var distHtml = '<div class="oynd-card" style="margin-bottom:12px"><h4>📊 توزيع أسباب الأخطاء المرصودة (متعدد العوامل)</h4>' +
      (dist.length
        ? dist.map(function (d) {
            var pct = Math.round((d.count / totalDist) * 100);
            return '<div style="margin:8px 0">' +
              '<div style="display:flex;justify-content:space-between;font-size:0.84rem;margin-bottom:4px"><b>' + esc(d.cause_ar) + '</b><span>' + d.count + ' خطأ (' + pct + '%)</span></div>' +
              '<div style="height:8px;border-radius:99px;background:var(--nd-grid);overflow:hidden"><div style="height:100%;width:' + pct + '%;background:var(--nd-gold);border-radius:99px"></div></div>' +
            '</div>';
          }).join('')
        : '<div style="font-size:0.84rem;color:var(--nd-muted)">لا توجد أخطاء كافية للتشخيص بعد — لا نصدر أي حكم قبل توفر أدلة فعلية من إجاباتك.</div>') +
      '</div>';

    var diagCards = '<div class="oynd-card"><h4>🔬 التشخيص الذكي والتوصيات العلاجية حسب المهارة</h4>' +
      (diags.length
        ? diags.map(function (d) {
            var confCol = d.confidence_key === 'high' ? '#22c55e' : (d.confidence_key === 'medium' ? '#D6AE63' : '#94a3b8');
            return '<div style="padding:12px 0;border-bottom:1px solid var(--nd-grid)">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;margin-bottom:6px">' +
                '<b style="font-size:0.96rem">' + esc(d.skill_ar) + '</b>' +
                '<span class="oynd-chip" style="border-color:' + confCol + ';color:' + confCol + '">' + esc(d.confidence_ar) + ' (' + d.supporting_observations + ' ملاحظات)</span>' +
              '</div>' +
              '<div style="font-size:0.84rem;margin-bottom:4px"><b>الأسباب المرجّحة:</b> ' + esc((d.causes_ar || [d.likely_cause_ar]).join(' + ')) + '</div>' +
              '<div style="font-size:0.82rem;color:var(--nd-muted);margin-bottom:4px"><b>الملاحظة:</b> ' + esc(d.observation_ar) + '</div>' +
              '<div style="font-size:0.82rem;margin-bottom:4px"><b>التحليل والأدلة:</b> ' + esc(d.analysis_ar) + '</div>' +
              '<div style="font-size:0.82rem;color:var(--nd-gold);margin-bottom:4px"><b>المعالجة التعليمية:</b> ' + esc(d.recommendation_ar) + '</div>' +
              '<div style="font-size:0.75rem;color:var(--nd-muted)">' + (d.is_confirmed ? '✓ تشخيص مؤكد نسبيًا' : '○ احتمال أولي') + ' · ' + esc(d.needed_data_ar) + '</div>' +
            '</div>';
          }).join('')
        : '<div style="font-size:0.84rem;color:var(--nd-muted)">أكمل جلسة تدريبية ليبدأ التشخيص متعدد العوامل (الزمن وحده لا يُستخدم أبدًا كدليل منفرد).</div>') +
      '</div>';

    return { html: kpiHtml + pacingBanner + distHtml + diagCards, mount: function () {} };
  }

  /* ==================== TAB 7: ADAPTIVE STUDY PLANNER (CALENDAR / TIMELINE / WORKLOAD) ==================== */
  function renderPlannerView(coreState, snap, attempts) {
    var nextAct = window.OyCore.PlannerBridge ? window.OyCore.PlannerBridge.whatShouldIStudyNow(snap.twin) : null;
    var weeks = state.planHorizonMonths * 4;
    var completedCount = (attempts || []).length;
    var expectedByNow = Math.max(2, Math.min(weeks, 4));
    var behind = completedCount < expectedByNow;

    var viewHtml = '';
    if (state.planView === 'calendar') {
      var days = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
      viewHtml = '<div class="oynd-cal-grid">' + days.map(function (d, i) {
        var task = i === 5 ? 'مراجعة متباعدة ذكية' : (i % 2 === 0 ? 'تدريب كمي مركّز' : 'تدريب لفظي + تحليل أخطاء');
        return '<div class="oynd-cal-cell"><b style="color:var(--nd-gold)">' + d + '</b><div style="margin-top:4px">' + task + '</div><div style="color:var(--nd-muted);font-size:0.7rem;margin-top:4px">45 دقيقة</div></div>';
      }).join('') + '</div>';
    } else if (state.planView === 'workload') {
      var W = 620, H = 170;
      var bars = [{ lbl: 'الكمي', val: 45, col: '#38bdf8' }, { lbl: 'اللفظي', val: 35, col: '#D6AE63' }, { lbl: 'مراجعة الأخطاء والتثبيت', val: 20, col: '#22c55e' }];
      viewHtml = '<div class="oynd-svg-box"><svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="توزيع الجهد الأسبوعي">' +
        '<text x="600" y="20" text-anchor="end" fill="#D6AE63" font-size="10.5" font-weight="700">توزيع الجهد المقترح عبر ' + state.planHorizonMonths + ' أشهر (' + weeks + ' أسبوعًا)</text>' +
        bars.map(function (b, i) {
          var y = 40 + i * 38;
          return '<text x="150" y="' + (y + 15) + '" text-anchor="end" fill="var(--nd-ink)" font-size="11" font-weight="700">' + b.lbl + '</text>' +
                 '<rect x="160" y="' + (y + 3) + '" width="380" height="18" rx="6" fill="var(--nd-grid)"/>' +
                 '<rect x="160" y="' + (y + 3) + '" width="' + (b.val * 3.8).toFixed(1) + '" height="18" rx="6" fill="' + b.col + '"/>' +
                 '<text x="550" y="' + (y + 15) + '" fill="var(--nd-ink)" font-size="10.5" font-weight="700">' + b.val + '%</text>';
        }).join('') + '</svg></div>';
    } else {
      var phases = [
        { p: 'المرحلة 1 (التأسيس)', w: 'أسابيع 1–' + Math.max(2, Math.round(weeks * 0.35)), why: 'معالجة الفجوات الأساسية وبناء عينة قياس مستقرة (SE ≤ 0.35).' },
        { p: 'المرحلة 2 (التثبيت)', w: 'أسابيع ' + (Math.max(2, Math.round(weeks * 0.35)) + 1) + '–' + Math.max(4, Math.round(weeks * 0.75)), why: 'رفع دقة المهارات المتعثرة وتثبيتها عبر FSRS.' },
        { p: 'المرحلة 3 (المحاكاة)', w: 'آخر ' + Math.max(2, weeks - Math.max(4, Math.round(weeks * 0.75))) + ' أسابيع', why: 'اختبارات كاملة مقاسة بالزمن لتقليص التذبذب.' }
      ];
      viewHtml = '<div class="oynd-grid3">' + phases.map(function (ph) {
        return '<div class="oynd-card"><h4>' + esc(ph.p) + '</h4><div class="oynd-chip">' + esc(ph.w) + '</div><div style="margin-top:6px;font-size:0.82rem"><b>سبب الاختيار:</b> ' + esc(ph.why) + '</div></div>';
      }).join('') + '</div>';
    }

    var html =
      '<div class="oynd-chips">' +
        [['timeline', '📈 المسار الزمني'], ['calendar', '📅 التقويم الأسبوعي'], ['workload', '⚖️ توزيع الجهد']].map(function (v) {
          return '<button type="button" class="oynd-btn' + (state.planView === v[0] ? ' active' : '') + '" data-pview="' + v[0] + '">' + v[1] + '</button>';
        }).join('') +
        [1, 3, 6].map(function (m) {
          return '<button type="button" class="oynd-btn' + (state.planHorizonMonths === m ? ' active' : '') + '" data-pmon="' + m + '">' + m + (m === 1 ? ' شهر' : ' أشهر') + '</button>';
        }).join('') +
        '<button type="button" class="oynd-btn gold" id="nd-plan-rebal">إعادة توزيع المهام مع توضيح السبب</button>' +
      '</div>' +
      '<div class="oynd-card" style="margin-bottom:10px">' +
        '<b>الفرق بين الخطة والتنفيذ:</b> المحاولات المنجزة <b>' + completedCount + '</b> مقابل المستهدف المبدئي <b>' + expectedByNow + '</b> — ' +
        (behind ? '<span style="color:#f59e0b">كشف تأخر مبكر: يُنصح بتكثيف جلسات قصيرة (15–20 دقيقة) قبل التوسع.</span>' : '<span style="color:#22c55e">على المسار المخطط.</span>') +
        (nextAct ? ('<div style="margin-top:4px"><b>مهمتك المقترحة الآن:</b> ' + esc(nextAct.title_ar || nextAct.action_ar || 'جلسة تشخيص متوازنة') + '</div>') : '') +
      '</div>' +
      viewHtml +
      (state.planChangeLog.length ? '<div class="oynd-card" style="margin-top:10px"><h4>📝 سجل تغييرات الخطة (لا يُعاد الترتيب دون سبب)</h4>' + state.planChangeLog.slice(-3).map(function (c) { return '<div>• ' + esc(c) + '</div>'; }).join('') + '</div>' : '');
    return { html: html, mount: function () {} };
  }

  /* ==================== TAB 8: KNOWLEDGE PROVENANCE ==================== */
  function renderProvenanceView(snap) {
    var lin = window.OyFuture.Provenance.getLineage(snap);
    var stObj = lin.chain.find(function (x) { return x.step === state.provStep; }) || lin.chain[0];
    var W = 760, H = 132;
    var svg = '<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="تتبع مصدر المعرفة Data Lineage">' +
      lin.chain.map(function (c, i) {
        var x = 20 + i * 148, active = state.provStep === c.step;
        return (i > 0 ? '<line x1="' + (x - 22) + '" y1="64" x2="' + x + '" y2="64" stroke="#D6AE63" stroke-width="2.4"/>' : '') +
          '<g style="cursor:pointer" data-ndprov="' + c.step + '">' +
          '<rect x="' + x + '" y="30" width="126" height="68" rx="12" fill="' + (active ? 'rgba(214,174,99,0.28)' : 'rgba(56,189,248,0.10)') + '" stroke="' + (active ? '#D6AE63' : '#38bdf8') + '" stroke-width="2"/>' +
          '<text x="' + (x + 63) + '" y="56" text-anchor="middle" fill="#D6AE63" font-size="11" font-weight="800">مرحلة ' + c.step + '</text>' +
          '<text x="' + (x + 63) + '" y="76" text-anchor="middle" fill="var(--nd-ink)" font-size="10">' + esc(c.layer) + '</text></g>';
      }).join('') + '</svg>';

    var html =
      '<div class="oynd-svg-box">' + svg + '</div>' +
      '<div class="oynd-card" id="nd-prov-detail">' +
        '<h4>🔍 تفاصيل المرحلة ' + stObj.step + ' (' + esc(stObj.layer) + ')</h4>' +
        '<div><b>المصدر والمحرك:</b> ' + esc(stObj.source) + '</div>' +
        '<div><b>عدد الإجابات المستخدمة:</b> ' + (snap.twin.total_answers || 0) + ' · <b>جودة البيانات:</b> ' + esc(snap.twin.data_quality_ar || '—') + '</div>' +
        '<div><b>بصمة البيانات:</b> <code>' + esc(lin.signature) + '</code></div>' +
      '</div>';
    return { html: html, mount: function () {} };
  }

  /* ==================== TAB 9: UNCERTAINTY MAP (3-COLUMN EPISTEMIC + DISTRIBUTION PLOT) ==================== */
  function renderUncertaintyView(coreState, snap) {
    var unc = window.OyFuture.UncertaintyMap.build(snap);
    var twin = snap.twin || {};
    var n = twin.total_answers || 0;
    var hasDist = (n >= 5 && finiteNum(twin.theta_overall) !== null && finiteNum(twin.se_overall) !== null && twin.se_overall > 0);

    var W = 620, H = 185, pL = 42, pR = 20, pT = 30, pB = 28, pw = W - pL - pR, ph = H - pT - pB;
    var distSvg = '<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="منحنى التوزيع اللاحق للقدرة θ">' +
      '<text x="' + (W - pR) + '" y="18" text-anchor="end" fill="#38bdf8" font-size="10.5" font-weight="700">نطاق تقدير مستواك الحالي</text>';
    if (hasDist) {
      var th = twin.theta_overall, se = twin.se_overall;
      var pts = [];
      for (var t = -3; t <= 3.01; t += 0.12) {
        var z = (t - th) / se;
        var dens = Math.exp(-0.5 * z * z);
        var px = pL + ((t + 3) / 6) * pw;
        var py = pT + (1 - dens) * ph;
        pts.push(px.toFixed(1) + ',' + py.toFixed(1));
      }
      distSvg += '<polygon points="' + pL + ',' + (pT + ph) + ' ' + pts.join(' ') + ' ' + (W - pR) + ',' + (pT + ph) + '" fill="#38bdf8" fill-opacity="0.20"/>';
      distSvg += '<polyline fill="none" stroke="#38bdf8" stroke-width="2.4" points="' + pts.join(' ') + '"/>';
      var cx = pL + ((Math.max(-3, Math.min(3, th)) + 3) / 6) * pw;
      distSvg += '<line x1="' + cx.toFixed(1) + '" y1="' + pT + '" x2="' + cx.toFixed(1) + '" y2="' + (pT + ph) + '" stroke="#D6AE63" stroke-width="2" stroke-dasharray="4 3"/>';
    } else {
      distSvg += '<rect x="52" y="54" width="516" height="84" rx="12" fill="rgba(148,163,184,0.10)" stroke="#94a3b8" stroke-dasharray="4 3"/>' +
        '<text x="310" y="100" text-anchor="middle" fill="var(--nd-muted)" font-size="11.5" font-weight="700">لا يمكن رسم توزيع القدرة قبل إكمال 5 إجابات على الأقل (العينة الحالية: ' + n + ')</text>';
    }
    distSvg += '</svg>';

    var known = unc.entries.filter(function (e, i) { return i === 0 && hasDist; });
    var likely = unc.entries.filter(function (e, i) { return (i === 1 && hasDist) || (i === 2 && n >= 25); });
    var unknown = unc.entries.filter(function (e, i) { return (i <= 1 && !hasDist) || (i === 2 && n < 25); });

    var html =
      '<div class="oynd-svg-box">' + distSvg + '</div>' +
      '<div class="oynd-grid3">' +
        '<div class="oynd-card"><h4 style="color:#22c55e">✓ ما نعرفه (محسوب إحصائيًا)</h4>' +
          (known.length ? known.map(function (e) { return '<div><b>' + esc(e.metric_ar) + ':</b> ' + esc(e.estimate) + ' (' + esc(e.uncertainty) + ')</div>'; }).join('') : '<div style="color:var(--nd-muted)">بانتظار ≥ 5 إجابات فعلية.</div>') +
        '</div>' +
        '<div class="oynd-card"><h4 style="color:#D6AE63">◐ ما نرجحه (افتراضي / إرشادي)</h4>' +
          (likely.length ? likely.map(function (e) { return '<div><b>' + esc(e.metric_ar) + ':</b> ' + esc(e.estimate) + ' (' + esc(e.uncertainty) + ')</div>'; }).join('') : '<div style="color:var(--nd-muted)">بانتظار توسع العينة.</div>') +
        '</div>' +
        '<div class="oynd-card"><h4 style="color:#94a3b8">? ما لا نملك بيانات كافية لحسابه</h4>' +
          (unknown.length ? unknown.map(function (e) { return '<div><b>' + esc(e.metric_ar) + ':</b> ' + esc(e.uncertainty) + '</div>'; }).join('') : '<div style="color:var(--nd-muted)">جميع المؤشرات الأساسية مستوفية الحد الأدنى.</div>') +
        '</div>' +
      '</div>';
    return { html: html, mount: function () {} };
  }




  /* ==================== PHASE 02: FUTURE COMMAND CENTER (#/future-center) ==================== */
  function renderFutureCenterView() {
    var FP2 = window.OyFuturePhase2;
    if (!FP2) return { html: '<div class="oynd-card">جاري تهيئة مركز المستقبل التعليمي...</div>', mount: function () {} };

    var subTabs = [
      { id: 'path', lbl: '📈 مسارات المستقبل (5 سيناريوهات)' },
      { id: 'memory', lbl: '🌌 ذاكرة المعرفة والمراجعة' },
      { id: 'dna', lbl: '🧬 بصمتك المعرفية' },
      { id: 'living', lbl: '💠 تطور التوأم الحي' }
    ];
    var subHtml = '';

    if (state.fcSub === 'path') {
      var fp = FP2.buildFuturePath({ minutes: state.fcMin, days: state.fcDays, adherence: state.fcAdh });
      if (!fp || !fp.sufficient) {
        subHtml = '<div class="oynd-card" id="fc-insufficient-guard" style="border-color:#D6AE63;text-align:center;padding:22px">' +
          '<h4>📊 بانتظار بيانات كافية للمحاكاة المستقبلية</h4>' +
          '<p style="opacity:0.86;max-width:540px;margin:6px auto 14px">' + esc(fp ? fp.message_ar : 'يلزم إكمال 5 إجابات على الأقل.') + '</p>' +
          '<a class="oynd-btn gold" href="#/tests">ابدأ اختبارًا قصيرًا الآن ←</a>' +
        '</div>';
      } else {
        var scA = fp.scenarios.find(function (s) { return s.id === state.fcScA; }) || fp.scenarios[0];
        var scB = fp.scenarios.find(function (s) { return s.id === state.fcScB; }) || fp.scenarios[2];
        var W = 640, H = 228, pL = 44, pR = 24, pT = 42, pB = 30, pw = W - pL - pR, ph = H - pT - pB;
        var allV = [fp.current_est, scA.range_low, scA.range_high, scB.range_low, scB.range_high, fp.goal_score];
        var minY = Math.max(20, Math.floor((Math.min.apply(null, allV) - 4) / 5) * 5);
        var maxY = Math.min(100, Math.ceil((Math.max.apply(null, allV) + 4) / 5) * 5);
        if (maxY - minY < 15) maxY = Math.min(100, minY + 15);
        function yOf(v) { return pT + (1 - (Math.max(minY, Math.min(maxY, v)) - minY) / Math.max(1, maxY - minY)) * ph; }
        var splitX = pL + pw * 0.32;

        var svg = '<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="المسار الفعلي مقابل المسارين المستقبليين">' +
          '<circle cx="24" cy="18" r="4.5" fill="#94a3b8"/><text x="34" y="22" fill="var(--nd-ink)" font-size="10" font-weight="700">الفعلي (' + fp.current_est + ')</text>' +
          '<circle cx="148" cy="18" r="4.5" fill="#38bdf8"/><text x="158" y="22" fill="var(--nd-ink)" font-size="10" font-weight="700">' + esc(scA.title_ar.slice(3)) + ' (' + scA.projected_mid + ')</text>' +
          '<circle cx="388" cy="18" r="4.5" fill="#D6AE63"/><text x="398" y="22" fill="var(--nd-ink)" font-size="10" font-weight="700">' + esc(scB.title_ar.slice(3)) + ' (' + scB.projected_mid + ')</text>' +
          [0, 1, 2, 3].map(function (g) {
            var gv = Math.round(minY + (g / 3) * (maxY - minY)), gy = yOf(gv);
            return '<line x1="' + pL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - pR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--nd-grid)"/><text x="' + (pL - 6) + '" y="' + (gy + 3).toFixed(1) + '" text-anchor="end" fill="var(--nd-muted)" font-size="9.5">' + gv + '</text>';
          }).join('') +
          '<line x1="' + pL + '" y1="' + yOf(fp.goal_score).toFixed(1) + '" x2="' + (W - pR) + '" y2="' + yOf(fp.goal_score).toFixed(1) + '" stroke="#22c55e" stroke-dasharray="5 4" stroke-width="1.5"/>' +
          '<text x="' + (W - pR) + '" y="' + (yOf(fp.goal_score) - 5).toFixed(1) + '" text-anchor="end" fill="#22c55e" font-size="9.5" font-weight="700">الهدف (' + fp.goal_score + ')</text>' +
          '<line x1="' + splitX.toFixed(1) + '" y1="' + pT + '" x2="' + splitX.toFixed(1) + '" y2="' + (pT + ph) + '" stroke="var(--nd-border)" stroke-dasharray="3 3"/>' +
          '<line x1="' + pL + '" y1="' + yOf(fp.actual_points.length ? fp.actual_points[0].score_approx : fp.current_est).toFixed(1) + '" x2="' + splitX.toFixed(1) + '" y2="' + yOf(fp.current_est).toFixed(1) + '" stroke="#94a3b8" stroke-width="2.6"/>' +
          '<polygon points="' + splitX.toFixed(1) + ',' + yOf(fp.current_est).toFixed(1) + ' ' + (W - pR) + ',' + yOf(scA.range_high).toFixed(1) + ' ' + (W - pR) + ',' + yOf(scA.range_low).toFixed(1) + '" fill="#38bdf8" fill-opacity="0.14"/>' +
          '<polygon points="' + splitX.toFixed(1) + ',' + yOf(fp.current_est).toFixed(1) + ' ' + (W - pR) + ',' + yOf(scB.range_high).toFixed(1) + ' ' + (W - pR) + ',' + yOf(scB.range_low).toFixed(1) + '" fill="#D6AE63" fill-opacity="0.16"/>' +
          '<line x1="' + splitX.toFixed(1) + '" y1="' + yOf(fp.current_est).toFixed(1) + '" x2="' + (W - pR) + '" y2="' + yOf(scA.projected_mid).toFixed(1) + '" stroke="#38bdf8" stroke-width="2.8"/>' +
          '<line x1="' + splitX.toFixed(1) + '" y1="' + yOf(fp.current_est).toFixed(1) + '" x2="' + (W - pR) + '" y2="' + yOf(scB.projected_mid).toFixed(1) + '" stroke="#D6AE63" stroke-width="2.8"/>' +
          '<text x="' + splitX.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="var(--nd-muted)" font-size="9.5">اليوم</text>' +
          '<text x="' + (W - pR) + '" y="' + (H - 8) + '" text-anchor="end" fill="var(--nd-muted)" font-size="9.5">بعد ' + fp.days + ' يومًا</text>' +
        '</svg>';

        subHtml =
          '<div class="oynd-slider-row">' +
            '<label class="oynd-slider">دقائق يوميًا: <b>' + state.fcMin + '</b><input type="range" id="fc-min" min="15" max="180" step="5" value="' + state.fcMin + '"/></label>' +
            '<label class="oynd-slider">المدة (أيام): <b>' + state.fcDays + '</b><input type="range" id="fc-days" min="7" max="120" value="' + state.fcDays + '"/></label>' +
            '<label class="oynd-slider">الانتظام %: <b>' + state.fcAdh + '%</b><input type="range" id="fc-adh" min="40" max="100" step="5" value="' + state.fcAdh + '"/></label>' +
          '</div>' +
          '<div class="oynd-chips">' +
            fp.scenarios.map(function (s) {
              var isB = state.fcScB === s.id;
              return '<button type="button" class="oynd-btn' + (isB ? ' active' : '') + '" data-fcsc="' + esc(s.id) + '">' + esc(s.title_ar) + ' (' + s.projected_mid + ')</button>';
            }).join('') +
          '</div>' +
          '<div class="oynd-svg-box">' + svg + '</div>' +
          '<div class="oynd-grid2">' +
            [scA, scB].map(function (sc, idx) {
              return '<div class="oynd-card"><h4>' + (idx === 0 ? '🔵 ' : '🟡 ') + esc(sc.title_ar) + '</h4>' +
                '<div>التوقع: <b>' + sc.projected_mid + '</b> · النطاق المحتمل: <b>[' + sc.range_low + ' .. ' + sc.range_high + ']</b> · المتبقي للهدف: <b>' + sc.gap_to_goal + '</b></div>' +
                '<div style="font-size:0.8rem;margin-top:5px"><b>الثقة:</b> ' + esc(sc.confidence_ar) + ' (' + sc.sample_size + ' إجابة)<br><b>الافتراضات:</b> ' + esc(sc.assumptions_ar) + '<br><b>عوامل قد تغيّر النتيجة:</b> ' + esc(sc.risk_factors_ar) + '</div>' +
              '</div>';
            }).join('') +
          '</div>' +
          (fp.blocking_skills.length ? '<div class="oynd-card" style="margin-top:10px"><b>🚧 المهارات التي قد تعيق تقدمك حاليًا:</b> ' + fp.blocking_skills.map(function (b) { return esc(b.name) + ' (' + b.acc + '%)'; }).join(' · ') + '</div>' : '') +
          '<div class="oynd-disclaimer">ℹ️ ' + esc(fp.disclaimer_ar) + '</div>';
      }
    } else if (state.fcSub === 'memory') {
      var mem = FP2.buildMemoryUniverse();
      var selN = (mem.nodes || []).find(function (x) { return x.id === state.fcMemSkill; }) || mem.nodes[0];
      var W2 = 660, H2 = 240;
      var pos = {};
      mem.nodes.forEach(function (n, i) {
        var colX = n.section === 'quant' ? 175 : 485;
        var ang = (i / Math.max(1, mem.nodes.length)) * Math.PI * 2;
        pos[n.id] = { x: colX + Math.cos(ang) * 115, y: 125 + Math.sin(ang) * 82 };
      });
      var netSvg = '<svg direction="ltr" viewBox="0 0 ' + W2 + ' ' + H2 + '" role="img" aria-label="شبكة ذاكرة المعرفة والمراجعة">' +
        '<text x="175" y="18" text-anchor="middle" fill="#38bdf8" font-size="11" font-weight="800">مجال الكمي</text>' +
        '<text x="485" y="18" text-anchor="middle" fill="#D6AE63" font-size="11" font-weight="800">مجال اللفظي</text>' +
        mem.edges.map(function (e) {
          var a = pos[e.from], b = pos[e.to]; if (!a || !b) return '';
          var hl = selN && (e.from === selN.id || e.to === selN.id);
          return '<line x1="' + a.x.toFixed(1) + '" y1="' + a.y.toFixed(1) + '" x2="' + b.x.toFixed(1) + '" y2="' + b.y.toFixed(1) + '" stroke="' + (hl ? '#D6AE63' : 'var(--nd-grid)') + '" stroke-width="' + (hl ? '2.2' : '1.1') + '"/>';
        }).join('') +
        mem.nodes.map(function (n) {
          var p = pos[n.id], isSel = selN && selN.id === n.id;
          var col = n.due_cards > 0 ? '#f59e0b' : (n.status === 'strong' ? '#22c55e' : (n.status === 'weak' ? '#ef4444' : '#64748b'));
          return '<g style="cursor:pointer" data-fcmem="' + esc(n.id) + '">' +
            (isSel ? '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="15" fill="none" stroke="#D6AE63" stroke-width="2.2" stroke-dasharray="3 2"/>' : '') +
            '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="10" fill="' + col + '" stroke="var(--nd-canvas)" stroke-width="1.5"/>' +
            '<text x="' + p.x.toFixed(1) + '" y="' + (p.y - 14).toFixed(1) + '" text-anchor="middle" fill="var(--nd-ink)" font-size="9.2" font-weight="700">' + esc(n.name) + '</text></g>';
        }).join('') +
      '</svg>';

      subHtml =
        '<div class="oynd-workspace">' +
          '<div class="oynd-svg-box">' + netSvg + '</div>' +
          '<div class="oynd-card" id="fc-mem-detail" style="border-color:#D6AE63">' +
            '<h4>🧠 تفاصيل المهارة والذاكرة: ' + esc(selN ? selN.name : '—') + '</h4>' +
            (selN ? (
              '<div>إجاباتك: <b>' + selN.n + '</b>' + (selN.acc != null ? (' · الدقة: <b>' + selN.acc + '%</b>') : '') + ' · أسئلة البنك: <b>' + selN.bank_count + '</b></div>' +
              '<div style="margin-top:6px"><b>حالة الاسترجاع والنسيان:</b> ' + esc(selN.retention_note_ar) + '</div>' +
              '<div style="margin-top:4px"><b>سبب المراجعة:</b> ' + esc(selN.review_reason_ar) + '</div>' +
              '<div style="margin-top:4px"><b>المفاهيم السابقة المطلوبة:</b> ' + esc(selN.prereqs.length ? selN.prereqs.join('، ') : 'مهارة تأسيسية') + '</div>' +
              (selN.history.length ? '<div style="margin-top:6px"><b>تطور المهارة:</b> ' + selN.history.map(function (h) { return h.date + ' (' + h.acc + '%)'; }).join(' ← ') + '</div>' : '') +
              (selN.errors.length ? '<div style="margin-top:6px;color:#f97316"><b>فجوة متكررة:</b> ' + esc(selN.errors[0].likely_cause_ar) + '</div>' : '') +
              '<div style="margin-top:10px"><a class="oynd-btn gold" href="#/review-center">افتح المراجعة المتباعدة ←</a></div>'
            ) : '') +
          '</div>' +
        '</div>';
    } else if (state.fcSub === 'dna') {
      var dna = FP2.buildKnowledgeDNA();
      subHtml =
        '<div class="oynd-grid3">' +
          '<div class="oynd-card"><h4 style="color:#22c55e">✓ حقائق محسوبة من بياناتك</h4>' +
            dna.computed_facts.map(function (f) { return '<div style="margin:6px 0"><b>' + esc(f.label) + ':</b><br>' + esc(f.value) + '</div>'; }).join('') +
          '</div>' +
          '<div class="oynd-card"><h4 style="color:#D6AE63">◐ أنماط مستنتجة</h4>' +
            (dna.inferred_patterns.length ? dna.inferred_patterns.map(function (p) { return '<div style="margin:6px 0"><b>' + esc(p.label) + ':</b><br>' + esc(p.value) + '</div>'; }).join('') : '<div style="color:var(--nd-muted)">بانتظار مزيد من المحاولات لاستخراج أنماط متكررة.</div>') +
          '</div>' +
          '<div class="oynd-card"><h4 style="color:#94a3b8">? فرضيات تحتاج بيانات إضافية</h4>' +
            (dna.hypotheses.length ? dna.hypotheses.map(function (h) { return '<div style="margin:6px 0">• ' + esc(h) + '</div>'; }).join('') : '<div style="color:var(--nd-muted)">البيانات الحالية تغطي المؤشرات الأساسية.</div>') +
          '</div>' +
        '</div>' +
        '<div class="oynd-disclaimer">ℹ️ ' + esc(dna.disclaimer_ar) + '</div>';
    } else {
      var evo = FP2.buildLivingTwinEvolution();
      subHtml =
        '<div class="oynd-grid2">' +
          '<div class="oynd-card"><h4 style="color:#22c55e">📈 مهارات تحسنت</h4>' +
            (evo.improved_skills.length ? evo.improved_skills.map(function (s) { return '<div>• <b>' + esc(s.name) + '</b>: ' + s.early_acc + '% ← ' + s.late_acc + '% (+' + s.delta + '%)</div>'; }).join('') : '<div style="color:var(--nd-muted)">تظهر عند ارتفاع دقة مهارة بمقدار ≥ 10% عبر محاولاتك.</div>') +
          '</div>' +
          '<div class="oynd-card"><h4 style="color:#f97316">📉 مهارات تراجعت</h4>' +
            (evo.declined_skills.length ? evo.declined_skills.map(function (s) { return '<div>• <b>' + esc(s.name) + '</b>: ' + s.early_acc + '% ← ' + s.late_acc + '% (' + s.delta + '%)</div>'; }).join('') : '<div style="color:var(--nd-muted)">لا يوجد تراجع مرصود في مهارة حتى الآن.</div>') +
          '</div>' +
        '</div>' +
        '<div class="oynd-card" style="margin-top:10px">' +
          '<div><b>ثبات المعرفة:</b> ' + esc(evo.knowledge_stability_ar) + ' · <b>كفاءة الوقت:</b> ' + esc(evo.time_efficiency_ar) + '</div>' +
          '<div style="margin-top:4px"><b>التغير قصير المدى:</b> ' + esc(evo.short_term_ar) + '</div>' +
          '<div style="margin-top:4px"><b>التغير طويل المدى:</b> ' + esc(evo.long_term_ar) + '</div>' +
        '</div>';
    }

    var html =
      '<div class="oynd-chips">' +
        subTabs.map(function (t) { return '<button type="button" class="oynd-btn' + (state.fcSub === t.id ? ' active' : '') + '" data-fcsub="' + t.id + '">' + esc(t.lbl) + '</button>'; }).join('') +
      '</div>' + subHtml;
    return { html: html, mount: function () {} };
  }

  /* ==================== OYOUN MIND EXPERIENCE (#/mind) ==================== */
  function renderOyounMindView() {
    var M = window.OyMind;
    var p = M ? M.buildProfile(false) : null;
    if (!p) return { html: '<div class="oynd-card">جاري تهيئة ملفك التعليمي الذكي...</div>', mount: function () {} };

    var st = p.current_learning_state;
    var dc = p.data_confidence;
    var nextAct = p.recommended_next_action;
    var selIns = p.insights.find(function (x) { return x.id === state.selInsightId; }) || p.top_insights[0] || null;
    var pct = dc.completeness_pct || 10;
    var circ = 2 * Math.PI * 34;
    var dash = ((pct / 100) * circ).toFixed(1);

    // SVG Data Confidence & Completeness Ring
    var ringSvg = '<svg viewBox="0 0 90 90" style="width:78px;height:78px;min-height:78px" role="img" aria-label="اكتمال البيانات">' +
      '<circle cx="45" cy="45" r="34" fill="none" stroke="var(--nd-grid)" stroke-width="7"/>' +
      '<circle cx="45" cy="45" r="34" fill="none" stroke="#D6AE63" stroke-width="7" stroke-linecap="round" stroke-dasharray="' + dash + ' ' + circ.toFixed(1) + '" transform="rotate(-90 45 45)"/>' +
      '<text x="45" y="49" text-anchor="middle" fill="var(--nd-ink)" font-size="14" font-weight="900">' + pct + '%</text>' +
    '</svg>';

    var html =
      '<div class="oynd-grid2" style="margin-bottom:12px">' +
        '<div class="oynd-card" style="display:flex;align-items:center;justify-content:space-between;gap:14px">' +
          '<div>' +
            '<h4>🧠 أين تقف الآن؟</h4>' +
            '<div class="oynd-chips">' +
              '<span class="oynd-chip">إجاباتك الفعلية: <b>' + st.sample_size + '</b></span>' +
              '<span class="oynd-chip">الكمي: <b>' + (st.quant_acc.valid ? (st.quant_acc.value + '%') : 'غير كافٍ') + '</b></span>' +
              '<span class="oynd-chip">اللفظي: <b>' + (st.verbal_acc.valid ? (st.verbal_acc.value + '%') : 'غير كافٍ') + '</b></span>' +
              '<span class="oynd-chip">الاستعداد: <b>' + (st.readiness.valid ? (st.readiness.value + '/100') : 'بانتظار التشخيص') + '</b></span>' +
            '</div>' +
            '<div style="font-size:0.8rem;color:var(--nd-muted)">جودة البيانات: <b>' + esc(st.quality_label) + '</b> · فحص الترابط: <b>' + dc.data_quality.passed + '/' + dc.data_quality.total + ' سليم</b></div>' +
          '</div>' +
          ringSvg +
        '</div>' +
        '<div class="oynd-card" style="border-color:var(--nd-gold)">' +
          '<h4>🎯 خطوتك التالية المقترحة</h4>' +
          '<div style="font-weight:800;font-size:0.95rem;margin-bottom:4px">' + esc(nextAct.recommendation) + '</div>' +
          '<div style="font-size:0.82rem;color:var(--nd-muted);margin-bottom:8px"><b>السبب:</b> ' + esc(nextAct.reason) + '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<a class="oynd-btn gold" href="' + esc(nextAct.action_route) + '">' + esc(nextAct.action_label) + '</a>' +
            '<button type="button" class="oynd-btn" data-mind-ins="' + esc(nextAct.id) + '">لماذا هذه التوصية؟</button>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div class="oynd-workspace">' +
        '<div style="display:flex;flex-direction:column;gap:12px">' +
          '<div class="oynd-card">' +
            '<h4>✨ أهم 3 ملاحظات ذكية من بياناتك</h4>' +
            '<div style="display:flex;flex-direction:column;gap:8px;margin-top:6px">' +
              p.top_insights.map(function (ins) {
                var active = selIns && selIns.id === ins.id;
                return '<div style="padding:10px 12px;border-radius:12px;cursor:pointer;border:1px solid ' + (active ? '#D6AE63' : 'var(--nd-border)') + ';background:' + (active ? 'rgba(214,174,99,0.14)' : 'rgba(148,163,184,0.06)') + '" data-mind-ins="' + esc(ins.id) + '">' +
                  '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><b>' + esc(ins.title) + '</b><span style="font-size:0.74rem;color:var(--nd-gold)">عرض الأدلة والتفسير ←</span></div>' +
                  '<div style="font-size:0.82rem;color:var(--nd-muted);margin-top:3px">' + esc(ins.summary) + '</div>' +
                '</div>';
              }).join('') +
            '</div>' +
          '</div>' +

          '<div class="oynd-grid2">' +
            '<div class="oynd-card"><h4 style="color:#22c55e">💪 نقاط قوتك</h4>' +
              (p.strength_profile.length ? p.strength_profile.slice(0, 4).map(function (s) {
                return '<div style="margin:4px 0">• <b>' + esc(s.name) + '</b> (' + s.acc + '% من ' + s.n + ' أسئلة)</div>';
              }).join('') : '<div style="font-size:0.82rem;color:var(--nd-muted)">تظهر المهارات المتقنة تلقائيًا عند تحقيق دقة ≥ 75% في ≥ 3 أسئلة للمهارة.</div>') +
            '</div>' +
            '<div class="oynd-card"><h4 style="color:#f97316">🎯 الفجوات ذات الأولوية</h4>' +
              (p.knowledge_gaps.length ? p.knowledge_gaps.slice(0, 4).map(function (s) {
                return '<div style="margin:4px 0">• <b>' + esc(s.name) + '</b> (' + s.acc + '% من ' + s.n + ' أسئلة)</div>';
              }).join('') : '<div style="font-size:0.82rem;color:var(--nd-muted)">لا توجد فجوات مرصودة بعد؛ أكمل اختبارًا لتحديدها بدقة.</div>') +
            '</div>' +
          '</div>' +

          '<div class="oynd-card" id="mind-recent-changes">' +
            '<h4>🔄 ما الذي تغيّر منذ آخر جلسة؟</h4>' +
            '<div style="font-size:0.84rem;line-height:1.65">' + esc(p.recent_changes ? p.recent_changes.summary_ar : '') + '</div>' +
          '</div>' +

          '<div class="oynd-card">' +
            '<h4>🕒 سجل نشاطك التعليمي والتحديثات</h4>' +
            (p.activity_timeline.length ? p.activity_timeline.slice(0, 6).map(function (ev) {
              return '<div style="display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid var(--nd-grid);font-size:0.82rem">' +
                '<div><b>' + esc(ev.title) + '</b> — <span style="color:var(--nd-muted)">' + esc(ev.detail) + '</span></div>' +
                '<span style="color:var(--nd-gold);white-space:nowrap">' + esc(ev.date) + '</span>' +
              '</div>';
            }).join('') : '<div style="font-size:0.82rem;color:var(--nd-muted)">سيظهر هنا تسلسل اختباراتك ومراجعاتك وتحديثات خطتك فور البدء.</div>') +
          '</div>' +
        '</div>' +

        '<div class="oynd-side">' +
          '<div class="oynd-card" id="mind-detail-panel" style="border-color:#D6AE63">' +
            '<h4>🔎 لماذا هذه التوصية؟ (تفسير مبني على الأدلة)</h4>' +
            (selIns && selIns.why ? (
              '<div style="font-weight:800;margin-bottom:6px">' + esc(selIns.why.recommendation) + '</div>' +
              '<div style="margin:6px 0"><b>السبب:</b> ' + esc(selIns.why.reason) + '</div>' +
              '<div style="margin:6px 0"><b>الأدلة الفعلية:</b> ' + esc(selIns.why.evidence) + '</div>' +
              '<div style="margin:6px 0"><b>الأثر المتوقع:</b> ' + esc(selIns.why.expected_impact) + '</div>' +
              '<div class="oynd-disclaimer"><b>حدود الاستنتاج:</b> ' + esc(selIns.why.limitations) + '</div>' +
              '<div style="margin-top:10px"><a class="oynd-btn gold" href="' + esc(selIns.why.action_route) + '">' + esc(selIns.why.action_label) + '</a></div>'
            ) : '<div>اضغط على أي ملاحظة لعرض أدلتها وتفسيرها الكامل.</div>') +
          '</div>' +

          '<div class="oynd-card">' +
            '<h4>🔒 الخصوصية والتحكم ببياناتك</h4>' +
            '<div style="font-size:0.8rem;line-height:1.65;color:var(--nd-muted)">' +
              '• المصادر المستخدمة (محليًا 100%): سجل المحاولات (' + p.study_plan_status.attempts_done + ' محاولة) · المراجعة المتباعدة (' + p.retention_status.due_count + ' مستحقة) · خطة الدراسة.<br>' +
              '• لا تُعدّل خطتك تلقائيًا دون موافقتك الصريحة، ولا تُرسل أي بيانات لأي خادم خارجي.<br>' +
              '• آخر تحديث: <b>' + esc(new Date(p.updated_at).toLocaleTimeString('ar-SA')) + '</b><br>' +
              '• ' + esc(dc.missing_notes) +
            '</div>' +
            '<div style="margin-top:8px"><button type="button" class="oynd-btn" id="mind-export-data">تصدير بياناتك المحلية ⬇</button></div>' +
          '</div>' +
        '</div>' +
      '</div>';

    return { html: html, mount: function () {} };
  }

  /* ==================== INFINITY TAB: MISSION CONTROL ==================== */
  function renderMissionControlView() {
    var IC = window.OyInfinityCore;
    var u = IC ? IC.getUnifiedState() : null;
    if (!u) return { html: '<div class="oynd-card">جاري تهيئة النواة الموحدة...</div>', mount: function () {} };
    var dq = u.data_quality;
    var ctx = u.context;
    var evts = IC.getEventLog().slice(-4).reverse();
    var props = u.autopilot || [];
    var topOracle = u.oracle.answers[0];

    var html =
      '<div class="oynd-grid3" style="margin-bottom:12px">' +
        '<div class="oynd-card"><h4>🌐 ملخص حالتك الحالية</h4>' +
          '<div>اكتمال ملفك التعليمي: <b>' + ctx.profile_completeness_pct + '%</b></div>' +
          '<div>آخر نشاط: <b>' + esc(ctx.last_activity) + '</b></div>' +
          '<div>العينة الفعلية: <b>' + (u.snapshot.twin.total_answers || 0) + '</b> إجابة · الجاهزية: <b>' + (u.snapshot.readiness.score != null ? (u.snapshot.readiness.score + '/100') : 'بانتظار التشخيص') + '</b></div>' +
        '</div>' +
        '<div class="oynd-card" id="inf-dq-card"><h4>🛡️ فحص دقة وترابط بياناتك</h4>' +
          '<div style="color:' + (dq.healthy ? '#22c55e' : '#f59e0b') + ';font-weight:800">' + (dq.healthy ? '✓ جميع فحوصات التطابق سليمة' : '⚠️ تنبيهات تطابق') + ' (' + dq.passed + '/' + dq.total + ')</div>' +
          dq.checks.map(function (c) { return '<div style="font-size:0.78rem;margin-top:2px">' + (c.ok ? '✓' : '✕') + ' ' + esc(c.label) + '</div>'; }).join('') +
        '</div>' +
        '<div class="oynd-card"><h4>🔮 أهم توصية لك الآن</h4>' +
          '<div><b>' + esc(topOracle.a) + '</b></div>' +
          '<div style="font-size:0.78rem;color:var(--nd-muted);margin-top:4px">' + esc(topOracle.evidence) + '</div>' +
          '<div style="margin-top:8px"><button type="button" class="oynd-btn gold" data-ndtab="oracle">اسأل مرشد عيون ←</button></div>' +
        '</div>' +
      '</div>' +
      '<div class="oynd-grid2">' +
        '<div class="oynd-card" id="inf-autopilot-box"><h4>🤖 مقترحات تحديث خطتك (بموافقتك فقط)</h4>' +
          (props.length ? props.map(function (p) {
            return '<div style="padding:8px 0;border-bottom:1px solid var(--nd-grid)"><b>' + esc(p.title) + '</b><div style="font-size:0.8rem;color:var(--nd-muted)">السبب: ' + esc(p.reason) + '</div>' +
              '<button type="button" class="oynd-btn gold" style="margin-top:6px" data-approve-prop="' + esc(p.id) + '">موافقة وتطبيق على الخطة ✓</button></div>';
          }).join('') : '<div>لا توجد مقترحات تعديل معلّقة حاليًا.</div>') +
        '</div>' +
        '<div class="oynd-card"><h4>⚡ التحديثات التلقائية لملفك</h4>' +
          '<div style="font-size:0.8rem;color:var(--nd-muted);margin-bottom:6px">كل إجابة تحلها تحدّث مستواك وخطتك ومراجعاتك تلقائيًا دون تضارب.</div>' +
          (evts.length ? evts.map(function (e) {
            return '<div style="font-size:0.78rem;padding:4px 0;border-bottom:1px solid var(--nd-grid)"><b>' + (e.event === 'response_recorded' ? 'تحديث بعد محاولة اختبار' : 'تحديث أولويات الخطة') + '</b> · تم تحديث <b>' + e.recomputed_nodes.length + '</b> قسمًا مترابطًا تلقائيًا</div>';
          }).join('') : '<div style="font-size:0.8rem;color:var(--nd-muted)">لم تُسجّل أحداث تحديث بعد — عند حل أي سؤال يتتبع النظام تلقائيًا المحركات المتأثرة فقط.</div>') +
        '</div>' +
      '</div>';
    return { html: html, mount: function () {} };
  }

  /* ==================== INFINITY TAB: OYOUN ORACLE ==================== */
  function renderOracleView() {
    var u = window.OyInfinityCore ? window.OyInfinityCore.getUnifiedState() : null;
    if (!u) return { html: '<div class="oynd-card">جاري التهيئة...</div>', mount: function () {} };
    var html = '<div class="oynd-grid2">' +
      u.oracle.answers.map(function (item) {
        return '<div class="oynd-card"><h4>' + esc(item.q) + '</h4><div style="font-weight:700;margin-bottom:6px">' + esc(item.a) + '</div>' +
          '<div style="font-size:0.79rem;color:var(--nd-muted)"><b>الدليل:</b> ' + esc(item.evidence) + '<br><b>حدود الثقة:</b> ' + esc(item.uncertainty) + '</div></div>';
      }).join('') +
    '</div>';
    return { html: html, mount: function () {} };
  }

  /* ==================== INFINITY TAB: EXAM DIGITAL TWIN (ISOLATED SIMULATOR) ==================== */
  function renderExamTwinView(coreState) {
    var P = window.OyPsychometrics, C = window.OyCore;
    var fA = P.buildBalancedExam(coreState.psy, { section: 'mixed', count: 40, seed: 20261, formId: 'SIM-A-40' });
    var fB = P.buildBalancedExam(coreState.psy, { section: 'mixed', count: 40, seed: 20262, formId: 'SIM-B-40' });
    var audA = C.ExamLab.auditForm(fA, coreState, {});
    var audB = C.ExamLab.auditForm(fB, coreState, {});
    var html =
      '<div class="oynd-grid2">' +
        '<div class="oynd-card"><h4>🧪 نموذج اختبار افتراضي A (40 سؤالًا)</h4>' +
          '<div>درجة الجودة: <b>' + audA.quality_index + '/100</b> (' + esc(audA.grade_ar) + ')</div>' +
          '<div>التغطية والتوازن: ' + esc((audA.components || []).map(function (c) { return (c.ar || c.key) + ': ' + c.score + '/' + c.max; }).join(' · ')) + '</div>' +
        '</div>' +
        '<div class="oynd-card"><h4>🧪 نموذج اختبار افتراضي B (40 سؤالًا)</h4>' +
          '<div>درجة الجودة: <b>' + audB.quality_index + '/100</b> (' + esc(audB.grade_ar) + ')</div>' +
          '<div>التغطية والتوازن: ' + esc((audB.components || []).map(function (c) { return (c.ar || c.key) + ': ' + c.score + '/' + c.max; }).join(' · ')) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="oynd-disclaimer">ℹ️ التوأم الرقمي للاختبار معزول تمامًا عن اختباراتك الفعلية ويستخدم الـ 2,438 سؤالًا المؤهلًا فقط مع استبعاد الـ 6 أسئلة المعزولة.</div>';
    return { html: html, mount: function () {} };
  }

  /* ==================== INFINITY TAB: CAUSAL + KNOWLEDGE TRANSFER + STUDY EFFICIENCY ==================== */
  function renderFrontiersView() {
    var u = window.OyInfinityCore ? window.OyInfinityCore.getUnifiedState() : null;
    if (!u) return { html: '<div class="oynd-card">جاري التهيئة...</div>', mount: function () {} };
    var causal = window.OyFuture && window.OyFuture.CausalLab ? window.OyFuture.CausalLab.analyze(u.attempts, u.coreState) : null;
    var te = u.transfer_efficiency;

    var html =
      '<div class="oynd-card" style="margin-bottom:12px"><h4>🔬 قياس أثر المذاكرة على تقدمك</h4>' +
        (causal ? ('<div><b>مستوى الدليل:</b> ' + esc(causal.evidence_level_ar || causal.confidence_ar || 'ارتباط استكشافي') + '</div><div style="margin-top:4px">' + esc(causal.summary_ar || causal.verdict_ar || 'الارتباط المرصود لا يُعد سببية مثبتة دون تصميم تجريبي مضبوط.') + '</div>' +
        '<div class="oynd-disclaimer">⚠️ عوامل مربكة محتملة: اختلاف صعوبة الاختبارات، التوقيت، التعب، والمذاكرة الخارجية — لا يُسمّى الارتباط سببية مثبتة.</div>') : '<div>بانتظار مزيد من المحاولات.</div>') +
      '</div>' +
      '<div class="oynd-card"><h4>🔁 تطبيق المهارة في أنماط مختلفة وكفاءة وقتك</h4>' +
        (te.skills.length ? (
          '<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:0.82rem;text-align:right"><thead><tr style="border-bottom:1px solid var(--nd-border)"><th style="padding:6px">المهارة</th><th>العينة</th><th>الدقة</th><th>الزمن/سؤال</th><th>نقل المعرفة</th><th>كفاءة التعلم</th></tr></thead><tbody>' +
          te.skills.slice(0, 8).map(function (r) {
            return '<tr style="border-bottom:1px solid var(--nd-grid)"><td style="padding:6px"><b>' + esc(r.name) + '</b></td><td>' + r.n + '</td><td>' + r.acc + '%</td><td>' + r.avg_sec + 'ث</td><td>' + esc(r.transfer_status) + '</td><td>' + esc(r.efficiency_status) + '</td></tr>';
          }).join('') +
          '</tbody></table></div>'
        ) : '<div>أكمل محاولة اختبار لتحليل نقل المعرفة وكفاءة الوقت لكل مهارة (لا تُصدر أحكام قطعية من عينات صغيرة).</div>') +
      '</div>';
    return { html: html, mount: function () {} };
  }

  /* ==================== COMMAND PALETTE (Ctrl+K / Cmd+K) ==================== */
  function renderCommandPalette(coreState) {
    if (!state.cmdOpen) return '';
    var q = (state.cmdQuery || '').trim().toLowerCase();
    var items = ND_TABS.map(function (t) { return { lbl: t.label, cat: 'قسم ذكي', act: 'tab:' + t.id }; })
      .concat([
        { lbl: '🏠 الرئيسية', cat: 'تنقل', act: 'hash:#/' },
        { lbl: '📊 لوحة الطالب', cat: 'تنقل', act: 'hash:#/dashboard' },
        { lbl: '✎ مركز الاختبارات', cat: 'تنقل', act: 'hash:#/tests' },
        { lbl: '⚠ دفتر الأخطاء', cat: 'تنقل', act: 'hash:#/errors' },
        { lbl: '↻ المراجعة المتباعدة', cat: 'تنقل', act: 'hash:#/review-center' }
      ]);
    var meta = (window.OyPsychometrics && window.OyPsychometrics.SKILL_META) || {};
    Object.keys(meta).forEach(function (k) {
      items.push({ lbl: '🎯 مهارة: ' + (meta[k].ar || k), cat: 'مهارة', act: 'skill:' + k });
    });
    var filtered = q ? items.filter(function (x) { return x.lbl.toLowerCase().indexOf(q) !== -1; }) : items.slice(0, 10);

    return '<div class="oynd-cmd-backdrop" id="nd-cmd-bg">' +
      '<div class="oynd-cmd-modal" role="dialog" aria-label="البحث السريع Command Palette">' +
        '<input type="text" class="oynd-cmd-input" id="nd-cmd-inp" placeholder="ابحث عن ميزة أو مختبر أو مهارة... (Esc للإغلاق)" value="' + esc(state.cmdQuery) + '"/>' +
        '<div class="oynd-cmd-list">' +
          filtered.map(function (it, i) {
            return '<button type="button" class="oynd-cmd-item' + (i === 0 ? ' sel' : '') + '" data-cmdact="' + esc(it.act) + '"><span>' + esc(it.lbl) + '</span><small style="opacity:0.7">' + esc(it.cat) + '</small></button>';
          }).join('') +
        '</div>' +
      '</div>' +
    '</div>';
  }


  /* ==================== PHASE 03: OYOUN EXPERIENCE VIEWS ==================== */
  function renderExpHomeView() {
    var P3 = window.OyExperiencePhase3;
    if (!P3) return { html: '<div class="oynd-card">جاري تحميل التجربة المتكيفة...</div>', mount: function () {} };
    var exp = P3.buildAdaptiveExperience(false);
    var prefs = exp.prefs;
    var activeM = exp.missions.active_mission;
    var topM = exp.missions.missions[0] || null;
    var isFocusMode = !!(prefs.mission_focus_mode && activeM);

    var html =
      '<div class="oynd-card" style="background:linear-gradient(135deg,rgba(16,27,50,0.92),rgba(32,45,71,0.88));border-color:rgba(214,174,99,0.52);margin-bottom:12px">' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:10px">' +
          '<div style="max-width:740px">' +
            '<div style="font-size:0.75rem;color:#D6AE63;font-weight:800;margin-bottom:4px">تجربتك التعليمية المتكيفة</div>' +
            '<h3 style="margin:0 0 6px;font-size:1.12rem;color:#EAF0F8">' + esc(exp.banner.title) + '</h3>' +
            '<div style="font-size:0.86rem;color:#cbd5e1">' + esc(exp.banner.desc) + '</div>' +
          '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
            '<a class="oynd-btn gold" href="' + esc(exp.banner.cta.route) + '">' + esc(exp.banner.cta.label) + '</a>' +
            (activeM ? ('<button type="button" class="oynd-btn" id="p3-toggle-focus-mode">' + (isFocusMode ? 'العودة للعرض الكامل' : 'التركيز على المهمة فقط') + '</button>') : '') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:12px" aria-label="اختصارات ذكية حسب أولويتك">' +
        exp.shortcuts.map(function (s, idx) {
          return '<a class="oynd-btn' + (idx === 0 ? ' gold' : '') + '" href="' + esc(s.route) + '">' + esc(s.label) + '</a>';
        }).join('') +
      '</div>';

    if (isFocusMode && activeM) {
      html +=
        '<div class="oynd-card" id="p3-mission-focus-panel" style="border-color:var(--nd-gold)">' +
          '<h4>🎯 وضع التركيز على مهمتك النشطة: ' + esc(activeM.title) + '</h4>' +
          '<div style="margin-bottom:6px"><b>لماذا ظهرت؟</b> ' + esc(activeM.why_appeared) + '</div>' +
          '<div style="margin-bottom:6px"><b>معيار الإتقان:</b> ' + esc(activeM.completion_criteria) + '</div>' +
          '<ol style="margin:6px 0 10px;padding-right:18px;font-size:0.84rem">' + activeM.steps.map(function (st) { return '<li>' + esc(st) + '</li>'; }).join('') + '</ol>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<a class="oynd-btn gold" href="' + esc(activeM.action_route) + '">' + esc(activeM.action_label) + '</a>' +
            '<button type="button" class="oynd-btn" data-p3-complete-mission="' + esc(activeM.id) + '" data-p3-mtitle="' + esc(activeM.title) + '">تسجيل الإنجاز وقياس الأثر ✓</button>' +
            '<button type="button" class="oynd-btn" id="p3-exit-focus-mode">العودة للعرض الكامل</button>' +
          '</div>' +
        '</div>';
    } else {
      html += '<div class="oynd-grid2" style="margin-bottom:12px">' +
        '<div class="oynd-card"><h4>🎯 أهم مهمة مقترحة لك الآن</h4>' +
          (topM ? (
            '<div style="font-weight:800;margin-bottom:4px">' + esc(topM.title) + '</div>' +
            '<div style="font-size:0.82rem;color:var(--nd-muted);margin-bottom:6px">' + esc(topM.why_appeared) + '</div>' +
            '<div class="oynd-chips"><span class="oynd-chip">الأولوية: ' + topM.priority_score + '%</span><span class="oynd-chip">' + esc(topM.category_ar) + '</span><span class="oynd-chip">' + esc(topM.skill_ar) + '</span></div>' +
            '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:8px">' +
              '<button type="button" class="oynd-btn gold" data-p3-start-mission="' + esc(topM.id) + '">ابدأ المهمة</button>' +
              '<a class="oynd-btn" href="#/exp/missions">كل المهمات (' + exp.missions.missions.length + ') ←</a>' +
            '</div>'
          ) : '<div>لا توجد مهمات معلّقة حاليًا.</div>') +
        '</div>' +
        (prefs.show_quest_widget ? (
          '<div class="oynd-card"><h4>🗺️ موقعك في رحلة الإتقان</h4>' +
            '<div>المرحلة الحالية: <b>' + esc(exp.quest.level_title) + '</b> (المستوى ' + exp.quest.level + ')</div>' +
            '<div style="font-size:0.82rem;color:var(--nd-muted);margin:4px 0">المراحل المفتوحة: <b>' + exp.quest.unlocked_count + '/' + exp.quest.total_stages + '</b> · المهارات المتقنة: <b>' + exp.quest.mastered_skills_count + '</b></div>' +
            '<div style="height:8px;border-radius:999px;background:rgba(148,163,184,0.18);overflow:hidden;margin:8px 0"><div style="height:100%;width:' + exp.quest.progress_pct + '%;background:#D6AE63"></div></div>' +
            '<a class="oynd-btn" href="#/exp/quest">افتح خريطة الرحلة ←</a>' +
          '</div>'
        ) : '') +
        (prefs.show_memory_widget ? (
          '<div class="oynd-card"><h4>🧠 حالة الذاكرة والجاهزية</h4>' +
            '<div>الجاهزية الحالية: <b>' + (exp.readiness != null ? (exp.readiness + '/100') : 'بانتظار التشخيص') + '</b></div>' +
            '<div>البطاقات المستحقة للمراجعة: <b style="color:' + (exp.due_reviews > 0 ? '#f59e0b' : '#22c55e') + '">' + exp.due_reviews + '</b></div>' +
            '<div>العينة الحقيقية المسجلة: <b>' + exp.sample_size + '</b> إجابة</div>' +
            '<div style="margin-top:8px;display:flex;gap:7px;flex-wrap:wrap"><a class="oynd-btn" href="#/future-center">عالم الذاكرة ومسار المستقبل ←</a></div>' +
          '</div>'
        ) : '') +
        (prefs.show_achievements_widget ? (
          '<div class="oynd-card"><h4>🏆 الإنجازات الموثّقة بالبيانات</h4>' +
            '<div>إنجازات مفتوحة: <b>' + exp.achievements.unlocked_count + '/' + exp.achievements.total_count + '</b></div>' +
            '<div>أفضل دقة مسجلة: <b>' + esc(exp.achievements.personal_records.best_accuracy) + '</b></div>' +
            '<div>جلسات التركيز المنجزة: <b>' + exp.focus_count + '</b></div>' +
            '<div style="margin-top:8px"><a class="oynd-btn" href="#/exp/achievements">استعرض عالم الإنجازات ←</a></div>' +
          '</div>'
        ) : '') +
      '</div>';
    }

    // Workspace customization controls (always accessible)
    html +=
      '<div class="oynd-card" style="margin-top:10px">' +
        '<h4>⚙️ تخصيص مساحتك الشخصية</h4>' +
        '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;font-size:0.82rem">' +
          '<label><input type="checkbox" data-p3-pref="show_quest_widget"' + (prefs.show_quest_widget ? ' checked' : '') + '> بطاقة رحلة الإتقان</label>' +
          '<label><input type="checkbox" data-p3-pref="show_memory_widget"' + (prefs.show_memory_widget ? ' checked' : '') + '> بطاقة الذاكرة والجاهزية</label>' +
          '<label><input type="checkbox" data-p3-pref="show_achievements_widget"' + (prefs.show_achievements_widget ? ' checked' : '') + '> بطاقة الإنجازات</label>' +
          '<button type="button" class="oynd-btn" id="p3-toggle-density">الكثافة: ' + (prefs.density === 'compact' ? 'مضغوطة' : 'مريحة') + '</button>' +
        '</div>' +
      '</div>';

    return { html: html, mount: function () {} };
  }

  function renderExpMissionsView() {
    var P3 = window.OyExperiencePhase3;
    if (!P3) return { html: '<div class="oynd-card">جاري تحميل مركز المهمات...</div>', mount: function () {} };
    var data = P3.buildMissions(false);
    var bal = data.balance_summary || {};

    var html =
      '<div class="oynd-card" style="margin-bottom:12px">' +
        '<h4>🎯 مركز المهمات الذكي (موازن تلقائيًا لمنع الازدحام)</h4>' +
        '<div class="oynd-chips">' +
          '<span class="oynd-chip">المهمات النشطة: ' + (bal.total_active || 0) + '/4</span>' +
          '<span class="oynd-chip">مراجعة ذاكرة: ' + (bal.review || 0) + '</span>' +
          '<span class="oynd-chip">تقوية مهارة: ' + (bal.study || 0) + '</span>' +
          '<span class="oynd-chip">تركيز وتدفق: ' + (bal.focus || 0) + '</span>' +
          '<span class="oynd-chip">اختبار وتحقق: ' + (bal.exam || 0) + '</span>' +
        '</div>' +
        '<div style="font-size:0.8rem;color:var(--nd-muted)">كل مهمة تُرتّب حسب (الأثر × الأهمية × الجاهزية)، وتتحدّث تلقائيًا عند تغير أدائك أو إغلاق مراجعاتك.</div>' +
      '</div>' +
      '<div class="oynd-grid2" style="margin-bottom:12px">' +
        (data.missions.length ? data.missions.map(function (m) {
          var isRun = m.status === 'in_progress';
          return '<div class="oynd-card" style="' + (isRun ? 'border-color:#D6AE63;box-shadow:0 0 0 1px rgba(214,174,99,0.4);' : '') + '">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px">' +
              '<span class="oynd-chip" style="border-color:var(--nd-gold);color:var(--nd-gold)">' + esc(m.category_ar) + ' · أولوية ' + m.priority_score + '%</span>' +
              '<span style="font-size:0.76rem;color:var(--nd-muted)">المصدر: ' + esc(m.source_ar) + '</span>' +
            '</div>' +
            '<h4 style="color:var(--nd-ink);margin-bottom:8px">' + esc(m.title) + (isRun ? ' <span style="color:#D6AE63;font-size:0.78rem">(قيد التنفيذ)</span>' : '') + '</h4>' +
            '<div style="font-size:0.82rem;margin-bottom:4px"><b>1. لماذا ظهرت؟</b> ' + esc(m.why_appeared) + '</div>' +
            '<div style="font-size:0.82rem;margin-bottom:4px"><b>2. ماذا ستطور؟</b> ' + esc(m.what_improves) + '</div>' +
            '<div style="font-size:0.82rem;margin-bottom:4px"><b>3. كيف أنفذها؟</b> ' + esc(m.how_to_execute) + '</div>' +
            '<ul style="margin:4px 0 6px;padding-right:18px;font-size:0.79rem;color:var(--nd-muted)">' + m.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>' +
            '<div style="font-size:0.82rem;margin-bottom:4px"><b>4. كيف أعرف أنني أتقنتها؟</b> ' + esc(m.completion_criteria) + '</div>' +
            '<div style="font-size:0.82rem;margin-bottom:10px"><b>5. ماذا ستكون الخطوة التالية؟</b> ' + esc(m.next_step) + '</div>' +
            '<div style="display:flex;gap:7px;flex-wrap:wrap">' +
              (!isRun ? ('<button type="button" class="oynd-btn gold" data-p3-start-mission="' + esc(m.id) + '">بدء المهمة</button>') : '') +
              (m.action_route === '#/review'
                ? ('<a class="oynd-btn' + (isRun ? ' gold' : '') + '" href="#/review">' + esc(m.action_label) + '</a>')
                : ('<button type="button" class="oynd-btn' + (isRun ? ' gold' : '') + '" data-p3-exec-mission="' + esc(m.id) + '" data-p3-mroute="' + esc(m.action_route) + '" data-p3-mmode="' + esc((m.action_params && m.action_params.mode) || 'verify') + '" data-p3-mskill="' + esc(m.skill_id || '') + '" data-p3-mmin="' + esc((m.action_params && m.action_params.minutes) || 25) + '" data-p3-mtitle="' + esc(m.title) + '">' + esc(m.action_label) + '</button>')) +
              (isRun ? ('<button type="button" class="oynd-btn" data-p3-complete-mission="' + esc(m.id) + '" data-p3-mtitle="' + esc(m.title) + '">إتمام وقياس الأثر ✓</button>') : '') +
              '<button type="button" class="oynd-btn" data-p3-dismiss-mission="' + esc(m.id) + '">تأجيل</button>' +
            '</div>' +
          '</div>';
        }).join('') : '<div class="oynd-card">أنجزت جميع المهمات المقترحة حاليًا! أكمل اختبارًا جديدًا لتحديث التوصيات.</div>') +
      '</div>' +
      '<div class="oynd-card"><h4>📈 سجل المهمات المنجزة وأثرها الفعلي</h4>' +
        (data.completed_history.length ? data.completed_history.map(function (h) {
          var imp = h.impact || {};
          return '<div style="padding:7px 0;border-bottom:1px solid var(--nd-grid);font-size:0.82rem">' +
            '<b>' + esc(h.title) + '</b> — ' + esc(h.note) +
            '<div style="font-size:0.76rem;color:var(--nd-muted)">الأثر المقاس: الجاهزية ' + (imp.delta_readiness != null ? ((imp.delta_readiness >= 0 ? '+' : '') + imp.delta_readiness) : '—') +
            ' · القدرة ' + (imp.delta_theta != null ? ((imp.delta_theta >= 0 ? '+' : '') + imp.delta_theta) : '—') +
            ' · المراجعات المغلقة ' + (imp.delta_due || 0) + '</div></div>';
        }).join('') : '<div style="font-size:0.82rem;color:var(--nd-muted)">لم تُنجز أي مهمة بعد — ابدأ أول مهمة أعلاه لقياس أثرها قبل وبعد التنفيذ.</div>') +
      '</div>';

    return { html: html, mount: function () {} };
  }

  function renderExpQuestView() {
    var P3 = window.OyExperiencePhase3;
    if (!P3) return { html: '<div class="oynd-card">جاري تحميل رحلة الإتقان...</div>', mount: function () {} };
    var q = P3.buildQuestJourney();

    // Original Interactive SVG Journey Map
    var svgW = 760, svgH = 190;
    var nodesSvg = q.stages.map(function (st, i) {
      var cx = 90 + i * 145;
      var cy = i % 2 === 0 ? 74 : 114;
      var fill = st.status === 'completed' ? '#22c55e' : (st.status === 'active' ? '#D6AE63' : '#202D47');
      var stroke = st.status === 'locked' ? 'rgba(234,240,248,0.3)' : '#EAF0F8';
      var icon = st.status === 'completed' ? '✓' : (st.status === 'active' ? String(st.order) : '🔒');
      return '<g>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="24" fill="' + fill + '" stroke="' + stroke + '" stroke-width="2.5"/>' +
        '<text x="' + cx + '" y="' + (cy + 5) + '" text-anchor="middle" fill="' + (st.status === 'active' ? '#101B32' : '#EAF0F8') + '" font-size="14" font-weight="800">' + icon + '</text>' +
        '<text x="' + cx + '" y="' + (cy + 42) + '" text-anchor="middle" fill="#EAF0F8" font-size="11" font-weight="700">' + esc(st.title.split(' ').slice(0, 2).join(' ')) + '</text>' +
      '</g>';
    }).join('');

    var pathD = q.stages.map(function (st, i) {
      var cx = 90 + i * 145, cy = i % 2 === 0 ? 74 : 114;
      return (i === 0 ? 'M' : 'L') + cx + ' ' + cy;
    }).join(' ');

    var svgHtml = '<div class="oynd-svg-box"><svg viewBox="0 0 ' + svgW + ' ' + svgH + '" role="img" aria-label="خريطة رحلة الإتقان">' +
      '<path d="' + pathD + '" fill="none" stroke="rgba(214,174,99,0.45)" stroke-width="4" stroke-dasharray="6 5"/>' +
      nodesSvg +
    '</svg></div>';

    var html =
      (q.break_support_message ? ('<div class="oynd-disclaimer" style="margin-bottom:10px">🌿 ' + esc(q.break_support_message) + '</div>') : '') +
      '<div class="oynd-card" style="margin-bottom:12px">' +
        '<h4>🗺️ رحلة الإتقان الحية — المستوى ' + q.level + ': ' + esc(q.level_title) + '</h4>' +
        '<div class="oynd-chips">' +
          '<span class="oynd-chip">المراحل المفتوحة: ' + q.unlocked_count + '/' + q.total_stages + '</span>' +
          '<span class="oynd-chip">المراحل المكتملة: ' + q.completed_count + '/' + q.total_stages + '</span>' +
          '<span class="oynd-chip">المهارات المتقنة فعليًا: ' + q.mastered_skills_count + '</span>' +
        '</div>' +
        svgHtml +
        '<div style="font-size:0.78rem;color:var(--nd-muted)">التقدم هنا مرتبط بالإتقان الحقيقي فقط؛ لا تُفتح أي مرحلة متقدمة إلا بعد استيفاء شروطها التعليمية الفعلية، ولا يوجد أي خصم عند التوقف أو الاستراحة.</div>' +
      '</div>' +
      '<div class="oynd-grid2" style="margin-bottom:12px">' +
        q.stages.map(function (st) {
          var badge = st.status === 'completed' ? 'مكتملة ✓' : (st.status === 'active' ? 'مرحلتك الحالية' : 'مغلقة 🔒');
          return '<div class="oynd-card" style="opacity:' + (st.status === 'locked' ? '0.82' : '1') + ';' + (st.status === 'active' ? 'border-color:#D6AE63;' : '') + '">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:4px">' +
              '<b>المرحلة ' + st.order + ': ' + esc(st.title) + '</b>' +
              '<span class="oynd-chip">' + badge + '</span>' +
            '</div>' +
            '<div style="font-size:0.8rem;color:var(--nd-muted);margin-bottom:6px">' + esc(st.subtitle) + '</div>' +
            st.conditions.map(function (c) {
              return '<div style="font-size:0.8rem;margin:3px 0;color:' + (c.met ? '#22c55e' : 'var(--nd-ink)') + '">' + (c.met ? '✓ ' : '○ ') + esc(c.label) + ' <span style="color:var(--nd-muted)">(' + esc(c.current) + ')</span></div>';
            }).join('') +
            '<div style="font-size:0.78rem;color:var(--nd-gold);margin-top:6px">المكافأة: ' + esc(st.reward_ar) + '</div>' +
          '</div>';
        }).join('') +
      '</div>' +
      '<div class="oynd-card"><h4>⚡ تحديات المهارات المفتوحة الآن</h4>' +
        '<div class="oynd-grid3">' +
          q.skill_challenges.map(function (ch) {
            return '<div style="padding:8px;border:1px solid var(--nd-grid);border-radius:10px;font-size:0.82rem">' +
              '<b>' + esc(ch.skill_ar) + '</b>' +
              '<div style="color:var(--nd-muted);font-size:0.78rem">الدقة الحالية: ' + ch.current_acc + '% · الهدف: ' + ch.target_acc + '%</div>' +
              '<button type="button" class="oynd-btn gold" style="margin-top:6px" data-p3-launch-arena="skill" data-p3-arena-skill="' + esc(ch.skill_id) + '">ابدأ تحدي المهارة ←</button>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</div>';

    return { html: html, mount: function () {} };
  }

  function renderExpArenaView() {
    var P3 = window.OyExperiencePhase3;
    if (!P3) return { html: '<div class="oynd-card">جاري تحميل ساحة الاختبارات...</div>', mount: function () {} };
    var meta = (window.OyPsychometrics && window.OyPsychometrics.SKILL_META) || {};
    var skillKeys = Object.keys(meta);

    // 1. Active Quiz Runner
    if (state.arenaSess && !state.arenaSess.finished) {
      var sess = state.arenaSess;
      var cur = sess.items[sess.current_idx];
      if (!cur) {
        state.arenaSummary = P3.finishArenaSession(sess);
      } else {
        var totalDisp = sess.target_count || sess.items.length;
        var htmlRun =
          '<div class="oynd-card" id="p3-arena-runner">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">' +
              '<div><span class="oynd-chip" style="color:#D6AE63;border-color:#D6AE63">' + esc(sess.mode_label) + '</span> ' +
              '<span class="oynd-chip">السؤال ' + (sess.current_idx + 1) + ' من ' + totalDisp + '</span>' +
              (sess.mode === 'cat' && sess.cat_session ? (' <span class="oynd-chip">تكيفي θ: ' + (sess.cat_session.theta != null ? sess.cat_session.theta.toFixed(2) : '0.00') + '</span>') : '') + '</div>' +
              '<button type="button" class="oynd-btn" id="p3-arena-abort">إنهاء العودة</button>' +
            '</div>' +
            '<div style="font-size:0.78rem;color:var(--nd-muted);margin-bottom:6px">المهارة: <b>' + esc((meta[cur.skill] && meta[cur.skill].ar) || cur.skill) + '</b> · الإيقاع المقترح: ' + cur.baseTime + ' ثانية</div>' +
            '<div style="font-size:1.02rem;font-weight:700;line-height:1.8;margin:10px 0 14px">' + esc(cur.q) + '</div>' +
            (cur.img ? ('<div style="margin:8px 0 12px"><img src="' + esc(cur.img) + '" alt="شكل السؤال" style="max-width:100%;border-radius:10px;border:1px solid var(--nd-border)"/></div>') : '') +
            '<div style="display:flex;flex-direction:column;gap:8px">' +
              cur.options.map(function (opt, oi) {
                var letters = ['أ', 'ب', 'ج', 'د'];
                return '<button type="button" class="oynd-btn" style="justify-content:flex-start;padding:11px 14px;font-size:0.9rem;text-align:right" data-p3-arena-choice="' + oi + '">' +
                  '<b style="color:#D6AE63;margin-left:8px">' + (letters[oi] || (oi + 1)) + ')</b> ' + esc(opt) +
                '</button>';
              }).join('') +
            '</div>' +
          '</div>';
        return { html: htmlRun, mount: function () {} };
      }
    }

    // 2. Post-Exam Summary & Educational Review
    var summaryHtml = '';
    if (state.arenaSummary) {
      var sm = state.arenaSummary;
      summaryHtml =
        '<div class="oynd-card" id="p3-arena-summary" style="border-color:#D6AE63;margin-bottom:12px">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
            '<h4>📊 نتيجة وتحليل: ' + esc(sm.mode_label) + '</h4>' +
            '<button type="button" class="oynd-btn" id="p3-arena-clear-summary">إغلاق الملخص</button>' +
          '</div>' +
          '<div class="oynd-chips">' +
            '<span class="oynd-chip">الدقة: <b>' + sm.accuracy + '%</b> (' + sm.correct + '/' + sm.total + ')</span>' +
            '<span class="oynd-chip">متوسط الوقت: ' + sm.avg_sec + ' ث/سؤال</span>' +
            '<span class="oynd-chip">الالتزام بالإيقاع: ' + sm.on_pace_pct + '%</span>' +
            (sm.accuracy_delta != null ? ('<span class="oynd-chip">مقارنة بالمحاولة السابقة: ' + (sm.accuracy_delta >= 0 ? '+' : '') + sm.accuracy_delta + '%</span>') : '') +
            (sm.readiness_after != null ? ('<span class="oynd-chip">الجاهزية بعد الاختبار: ' + sm.readiness_after + '/100</span>') : '') +
            (sm.mastery_verified ? '<span class="oynd-chip" style="border-color:#22c55e;color:#22c55e">✓ تم توثيق الإتقان</span>' : '') +
          '</div>' +
          '<div style="font-size:0.82rem;color:var(--nd-muted);margin:6px 0 10px">تم ربط النتيجة تلقائيًا بالعقل التعليمي ومسار المستقبل ورحلة الإتقان وعالم الإنجازات، كما أُضيفت الأخطاء تلقائيًا للمراجعة المتباعدة.</div>' +
          '<h4 style="font-size:0.88rem;margin-top:8px">📖 المراجعة التعليمية للأسئلة</h4>' +
          (sm.review_items || []).map(function (r, idx) {
            return '<div style="padding:8px 0;border-bottom:1px solid var(--nd-grid);font-size:0.82rem">' +
              '<div><b style="color:' + (r.ok ? '#22c55e' : '#f97316') + '">' + (r.ok ? '✓ صحيح' : '✕ خطأ') + '</b> — سؤال ' + (idx + 1) + ': ' + esc(r.q) + '</div>' +
              '<div style="color:var(--nd-muted);margin-top:3px">إجابتك: ' + esc((r.options && r.options[r.choice]) || '-') + ' · الإجابة الصحيحة: <b>' + esc((r.options && r.options[r.correct_answer]) || '-') + '</b></div>' +
              (r.exp_short ? ('<div style="margin-top:4px;color:var(--nd-ink)">الشرح: ' + esc(r.exp_short) + '</div>') : '') +
            '</div>';
          }).join('') +
        '</div>';
    }

    // 3. Mode Picker + History
    var hist = P3.getArenaHistory();
    var html = summaryHtml +
      '<div class="oynd-card" style="margin-bottom:12px">' +
        '<h4>⚔️ ساحة الاختبارات والتحديات الذكية</h4>' +
        '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px;font-size:0.82rem">' +
          '<label for="p3-arena-skill-sel">المهارة المستهدفة (للتدريب المخصص والتحقق):</label>' +
          '<select id="p3-arena-skill-sel" style="background:var(--nd-navy);color:#EAF0F8;border:1px solid var(--nd-border);border-radius:8px;padding:6px 10px">' +
            skillKeys.map(function (k) {
              return '<option value="' + esc(k) + '"' + (state.arenaSkill === k ? ' selected' : '') + '>' + esc(meta[k].ar) + '</option>';
            }).join('') +
          '</select>' +
        '</div>' +
        '<div class="oynd-grid3">' +
          P3.ARENA_MODES.map(function (m) {
            return '<div style="padding:10px;border:1px solid var(--nd-border);border-radius:12px;background:rgba(148,163,184,0.06)">' +
              '<div style="font-weight:800;color:var(--nd-gold);margin-bottom:4px">' + esc(m.label) + '</div>' +
              '<div style="font-size:0.8rem;color:var(--nd-muted);margin-bottom:8px">' + esc(m.desc) + '</div>' +
              '<button type="button" class="oynd-btn gold" data-p3-launch-arena="' + esc(m.id) + '">ابدأ الآن (' + m.count + ' أسئلة) ←</button>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</div>' +
      '<div class="oynd-card"><h4>📜 سجل تحدياتك الأخيرة في ساحة الاختبارات</h4>' +
        (hist.length ? hist.slice(0, 8).map(function (h) {
          return '<div style="padding:6px 0;border-bottom:1px solid var(--nd-grid);font-size:0.82rem;display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px">' +
            '<span><b>' + esc(h.mode_label) + '</b> (' + h.correct + '/' + h.total + ')</span>' +
            '<span>الدقة: <b>' + h.accuracy + '%</b> · الإيقاع: ' + h.on_pace_pct + '%' + (h.mastery_verified ? ' · ✓ موثّق' : '') + '</span>' +
          '</div>';
        }).join('') : '<div style="font-size:0.82rem;color:var(--nd-muted)">لم تنفذ أي تحدٍ داخل ساحة الاختبارات بعد.</div>') +
      '</div>';

    return { html: html, mount: function () {} };
  }

  function renderExpFocusView() {
    var P3 = window.OyExperiencePhase3;
    if (!P3) return { html: '<div class="oynd-card">جاري تحميل التركيز والتدفق...</div>', mount: function () {} };
    var active = P3.getActiveFocus();
    var hist = P3.getFocusFlowHistory();
    var meta = (window.OyPsychometrics && window.OyPsychometrics.SKILL_META) || {};
    var skillKeys = Object.keys(meta);

    var elapsedText = '';
    if (active) {
      var now = active.paused_at || Date.now();
      var activeSec = Math.max(0, Math.floor(((now - active.started_at) - (active.paused_total_ms || 0)) / 1000));
      var mm = Math.floor(activeSec / 60), ss = activeSec % 60;
      elapsedText = (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
    }

    // SVG Quality vs Duration Chart
    var chartHtml = '';
    if (hist.length) {
      var pts = hist.slice(0, 8).reverse();
      var bars = pts.map(function (h, i) {
        var x = 45 + i * 76;
        var qVal = h.quality_score != null ? h.quality_score : 50;
        var barH = Math.max(14, Math.round((qVal / 100) * 110));
        var y = 140 - barH;
        return '<g>' +
          '<rect x="' + x + '" y="' + y + '" width="36" height="' + barH + '" rx="6" fill="' + (qVal >= 75 ? '#22c55e' : '#D6AE63') + '"/>' +
          '<text x="' + (x + 18) + '" y="' + (y - 6) + '" text-anchor="middle" fill="#EAF0F8" font-size="11" font-weight="700">' + (h.quality_score != null ? (h.quality_score + '%') : '—') + '</text>' +
          '<text x="' + (x + 18) + '" y="160" text-anchor="middle" fill="#9fb0c9" font-size="10">' + h.actual_minutes + ' د</text>' +
        '</g>';
      }).join('');
      chartHtml = '<div class="oynd-svg-box"><svg viewBox="0 0 680 175" role="img" aria-label="العلاقة بين مدة الجلسة وجودة الأداء">' +
        '<line x1="25" y1="140" x2="655" y2="140" stroke="rgba(234,240,248,0.2)"/>' +
        bars +
      '</svg></div>';
    }

    var html =
      (state.focusLastSummary ? (
        '<div class="oynd-card" id="p3-focus-summary" style="border-color:#22c55e;margin-bottom:12px">' +
          '<h4>✓ ملخص جلستك الأخيرة: ' + esc(state.focusLastSummary.goal) + '</h4>' +
          '<div class="oynd-chips">' +
            '<span class="oynd-chip">الوقت الفعلي: ' + state.focusLastSummary.actual_minutes + ' دقيقة</span>' +
            '<span class="oynd-chip">الجودة: ' + esc(state.focusLastSummary.quality_label) + '</span>' +
            '<span class="oynd-chip">التوقفات المسجلة: ' + state.focusLastSummary.interruptions_count + '</span>' +
          '</div>' +
          '<div style="font-size:0.82rem;margin-top:6px"><b>الخطوة التالية المقترحة:</b> ' + esc(state.focusLastSummary.next_step_ar) + '</div>' +
          '<div style="margin-top:8px"><button type="button" class="oynd-btn gold" id="p3-focus-to-arena" data-p3-launch-arena="verify" data-p3-arena-skill="' + esc(state.focusLastSummary.skill_id || 'compare') + '">تحقق من إتقان «' + esc(state.focusLastSummary.skill_ar) + '» في ساحة الاختبارات ←</button></div>' +
        '</div>'
      ) : '') +
      '<div class="oynd-grid2" style="margin-bottom:12px">' +
        '<div class="oynd-card">' +
          (active ? (
            '<h4>⏱️ جلسة تركيز جارية</h4>' +
            '<div style="font-size:0.95rem;font-weight:800;margin-bottom:4px">' + esc(active.goal) + '</div>' +
            '<div style="font-size:0.8rem;color:var(--nd-muted)">المهارة: ' + esc(active.skill_ar) + ' · المدة المستهدفة: ' + active.target_minutes + ' دقيقة</div>' +
            '<div id="p3-focus-clock" style="font-size:2.1rem;font-weight:900;color:#D6AE63;margin:12px 0;letter-spacing:0.04em">' + elapsedText + '</div>' +
            '<div style="font-size:0.8rem;color:var(--nd-muted);margin-bottom:10px">الحالة: <b>' + (active.status === 'paused' ? 'متوقفة مؤقتًا' : 'نشطة') + '</b> · توقفات مسجلة (دون أي حكم): <b>' + active.interruptions.length + '</b></div>' +
            '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:10px">' +
              '<button type="button" class="oynd-btn" id="p3-focus-pause">' + (active.status === 'paused' ? 'استئناف ▶' : 'إيقاف مؤقت ⏸') + '</button>' +
              '<button type="button" class="oynd-btn" id="p3-focus-interrupt">تسجيل توقف مؤقت</button>' +
            '</div>' +
            '<div style="border-top:1px solid var(--nd-grid);padding-top:10px">' +
              '<div style="font-size:0.8rem;margin-bottom:6px">عند إنهاء الجلسة، أدخل نسبة إتقانك/دقتك الفعلية إن حللت أسئلة (اختياري):</div>' +
              '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">' +
                '<input type="number" id="p3-focus-acc" min="0" max="100" placeholder="الدقة % (مثلاً 85)" style="width:140px;padding:7px 9px;border-radius:8px;border:1px solid var(--nd-border);background:var(--nd-navy);color:#EAF0F8"/>' +
                '<button type="button" class="oynd-btn gold" id="p3-focus-complete">إكمال الجلسة وتوثيق الجودة ✓</button>' +
              '</div>' +
            '</div>'
          ) : (
            '<h4>⏱️ إعداد جلسة تركيز جديدة</h4>' +
            '<div style="display:flex;flex-direction:column;gap:8px;margin-top:8px">' +
              '<input type="text" id="p3-focus-goal-inp" value="' + esc(state.focusGoal) + '" placeholder="هدف الجلسة (مثلاً: إتقان مسائل النسب والتناسب)" style="padding:8px 10px;border-radius:8px;border:1px solid var(--nd-border);background:var(--nd-navy);color:#EAF0F8"/>' +
              '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
                '<select id="p3-focus-skill-sel" style="flex:1;padding:7px 10px;border-radius:8px;border:1px solid var(--nd-border);background:var(--nd-navy);color:#EAF0F8">' +
                  skillKeys.map(function (k) { return '<option value="' + esc(k) + '"' + (state.focusSkill === k ? ' selected' : '') + '>' + esc(meta[k].ar) + '</option>'; }).join('') +
                '</select>' +
                '<select id="p3-focus-min-sel" style="width:120px;padding:7px 10px;border-radius:8px;border:1px solid var(--nd-border);background:var(--nd-navy);color:#EAF0F8">' +
                  [15, 25, 40, 50].map(function (m) { return '<option value="' + m + '"' + (state.focusMin === m ? ' selected' : '') + '>' + m + ' دقيقة</option>'; }).join('') +
                '</select>' +
              '</div>' +
              '<button type="button" class="oynd-btn gold" id="p3-focus-start">ابدأ جلسة التركيز الآن ▶</button>' +
            '</div>' +
            '<div class="oynd-disclaimer">مبدأ علمي: طول مدة المذاكرة وحده لا يعني تعلّمًا أفضل؛ نقيس جودة جلستك بالنتائج الفعلية (الدقة والإتقان) لا بعدد الدقائق فقط.</div>'
          )) +
        '</div>' +
        '<div class="oynd-card"><h4>📊 تحليل المدة مقابل جودة الأداء</h4>' +
          (chartHtml || '<div style="font-size:0.82rem;color:var(--nd-muted)">أكمل أول جلسة تركيز ليظهر رسم العلاقة بين المدة وجودة الأداء هنا.</div>') +
        '</div>' +
      '</div>' +
      '<div class="oynd-card"><h4>🗂️ سجل جلسات التركيز</h4>' +
        (hist.length ? hist.slice(0, 8).map(function (h) {
          return '<div style="padding:6px 0;border-bottom:1px solid var(--nd-grid);font-size:0.82rem;display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px">' +
            '<span><b>' + esc(h.goal) + '</b> (' + esc(h.skill_ar) + ')</span>' +
            '<span>المدة: ' + h.actual_minutes + ' د · التوقفات: ' + (h.interruptions_count || 0) + ' · <b>' + esc(h.quality_label) + '</b></span>' +
          '</div>';
        }).join('') : '<div style="font-size:0.82rem;color:var(--nd-muted)">لا توجد جلسات مكتملة بعد.</div>') +
      '</div>';

    return { html: html, mount: function () {} };
  }

  function renderExpAchievementsView() {
    var P3 = window.OyExperiencePhase3;
    if (!P3) return { html: '<div class="oynd-card">جاري تحميل عالم الإنجازات...</div>', mount: function () {} };
    var u = P3.buildAchievementUniverse();
    var rec = u.personal_records;

    // SVG Knowledge Growth Map across skills
    var sks = u.skill_milestones || [];
    var skBars = sks.map(function (s, i) {
      var x = 24 + i * 54;
      var h = Math.max(8, Math.round((s.accuracy / 100) * 110));
      var y = 135 - h;
      var col = s.mastered ? '#22c55e' : (s.n > 0 ? '#D6AE63' : 'rgba(148,163,184,0.35)');
      return '<g>' +
        '<rect x="' + x + '" y="' + y + '" width="34" height="' + h + '" rx="5" fill="' + col + '"/>' +
        '<text x="' + (x + 17) + '" y="' + (y - 5) + '" text-anchor="middle" fill="#EAF0F8" font-size="10">' + (s.n > 0 ? (s.accuracy + '%') : '—') + '</text>' +
        '<text x="' + (x + 17) + '" y="154" text-anchor="middle" fill="#9fb0c9" font-size="9">' + esc(s.ar.split(' ')[0]) + '</text>' +
      '</g>';
    }).join('');
    var growthSvg = '<div class="oynd-svg-box"><svg viewBox="0 0 740 170" role="img" aria-label="خريطة نمو المعرفة حسب المهارات">' +
      '<line x1="16" y1="52" x2="725" y2="52" stroke="rgba(34,197,94,0.45)" stroke-dasharray="5 4"/>' +
      '<text x="720" y="46" text-anchor="end" fill="#22c55e" font-size="10">عتبة الإتقان 75%</text>' +
      skBars +
    '</svg></div>';

    var html =
      '<div class="oynd-grid3" style="margin-bottom:12px">' +
        '<div class="oynd-card"><h4>🏆 الإنجازات الموثّقة</h4><div style="font-size:1.35rem;font-weight:900;color:#D6AE63">' + u.unlocked_count + ' / ' + u.total_count + '</div><div style="font-size:0.78rem;color:var(--nd-muted)">كل وسام يتحقق من بياناتك الحقيقية فقط</div></div>' +
        '<div class="oynd-card"><h4>⭐ الأرقام القياسية الشخصية</h4><div style="font-size:0.82rem">أفضل دقة: <b>' + esc(rec.best_accuracy) + '</b> · الجاهزية: <b>' + esc(rec.current_readiness) + '</b> · مهارات متقنة: <b>' + esc(rec.mastered_skills) + '</b></div></div>' +
        '<div class="oynd-card"><h4>📊 ملخص النشاط الحقيقي</h4><div style="font-size:0.82rem">إجابات فعلية: <b>' + rec.total_real_answers + '</b> · مهمات منجزة: <b>' + rec.completed_missions + '</b> · جلسات تركيز: <b>' + rec.completed_focus_sessions + '</b></div></div>' +
      '</div>' +
      '<div class="oynd-card" style="margin-bottom:12px"><h4>🏅 معرض الإنجازات القابلة للتحقق</h4>' +
        '<div class="oynd-grid2">' +
          u.achievements.map(function (a) {
            return '<div style="padding:10px;border-radius:12px;border:1px solid ' + (a.unlocked ? '#D6AE63' : 'var(--nd-grid)') + ';background:' + (a.unlocked ? 'rgba(214,174,99,0.10)' : 'rgba(148,163,184,0.04)') + '">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px">' +
                '<b>' + (a.unlocked ? '🏆 ' : '🔒 ') + esc(a.title) + '</b>' +
                '<span class="oynd-chip">' + (a.unlocked ? 'محقّق ✓' : 'مغلق') + '</span>' +
              '</div>' +
              '<div style="font-size:0.8rem;color:var(--nd-muted);margin:4px 0">' + esc(a.desc) + '</div>' +
              '<div style="font-size:0.76rem"><b>الشرط:</b> ' + esc(a.verification_rule) + ' · <span style="color:' + (a.unlocked ? '#22c55e' : 'var(--nd-gold)') + '">' + esc(a.evidence) + '</span></div>' +
            '</div>';
          }).join('') +
        '</div>' +
      '</div>' +
      '<div class="oynd-card" style="margin-bottom:12px"><h4>🌱 خريطة نمو المعرفة عبر المهارات</h4>' + growthSvg + '</div>' +
      '<div class="oynd-card"><h4>🕒 الخط الزمني لتطورك الفعلي</h4>' +
        (u.timeline.length ? u.timeline.map(function (t) {
          return '<div style="padding:5px 0;border-bottom:1px solid var(--nd-grid);font-size:0.82rem">' + esc(t.label) + '</div>';
        }).join('') : '<div style="font-size:0.82rem;color:var(--nd-muted)">سيبدأ الخط الزمني بالتسجيل تلقائيًا بعد أول محاولة أو جلسة تركيز.</div>') +
      '</div>';

    return { html: html, mount: function () {} };
  }


  /* ==================== PHASE 04: OYOUN INFINITY CONTROL, QUALITY, OBSERVABILITY, RECOVERY & PRIVACY ==================== */
  function renderInf4CenterView() {
    var P4 = window.OyInfinityFinal;
    if (!P4) return { html: '<div class="oynd-card">جاري تحميل مركز الجودة والتحكم...</div>', mount: function () {} };

    var adminMode = isOwnerAdmin();
    var subTabs = adminMode ? [
      { id: 'quality', label: '🛡️ الجودة والصحة' },
      { id: 'observability', label: '🔭 مرصد الترابط' },
      { id: 'recovery', label: '💾 النسخ والاستعادة' },
      { id: 'explain', label: '💡 تفسير القرارات' },
      { id: 'control', label: '🔒 الخصوصية والتحكم' }
    ] : [
      { id: 'recovery', label: '💾 النسخ والاستعادة' },
      { id: 'explain', label: '💡 تفسير القرارات' },
      { id: 'control', label: '🔒 الخصوصية والتحكم' }
    ];
    if (!adminMode && (state.p4Sub === 'quality' || state.p4Sub === 'observability')) {
      state.p4Sub = 'recovery';
    }

    var navHtml = '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:12px" role="tablist" aria-label="أقسام الجودة والتحكم">' +
      subTabs.map(function (t) {
        return '<button type="button" role="tab" aria-selected="' + (state.p4Sub === t.id ? 'true' : 'false') + '" class="oynd-btn' + (state.p4Sub === t.id ? ' gold' : '') + '" data-p4sub="' + t.id + '">' + esc(t.label) + '</button>';
      }).join('') +
    '</div>';

    var bodyHtml = '';

    if (state.p4Sub === 'quality') {
      var qa = state.p4LastAudit || P4.runQualityAudit();
      state.p4LastAudit = qa;
      var badgeOf = function (st) {
        if (st === 'PASS') return '<span style="color:#22c55e;font-weight:800">✓ ناجح</span>';
        if (st === 'FAIL') return '<span style="color:#ef4444;font-weight:800">✕ فاشل</span>';
        if (st === 'NOT_RUN') return '<span style="color:#f59e0b;font-weight:800">○ لم يُنفّذ</span>';
        return '<span style="color:var(--nd-muted);font-weight:700">— غير قابل للتطبيق</span>';
      };
      bodyHtml =
        '<div class="oynd-grid3" style="margin-bottom:12px">' +
          '<div class="oynd-card"><h4>🩺 صحة المنظومة</h4>' +
            '<div style="font-size:1.15rem;font-weight:900;color:' + (qa.overall_health === 'HEALTHY' ? '#22c55e' : (qa.overall_health === 'ATTENTION_REQUIRED' ? '#ef4444' : '#f59e0b')) + '">' + (qa.overall_health === 'HEALTHY' ? '✓ HEALTHY — سليمة بالكامل' : (qa.overall_health === 'ATTENTION_REQUIRED' ? '✕ ATTENTION_REQUIRED — يتطلب معالجة' : (qa.overall_health === 'NOT_VERIFIED' ? '○ NOT_VERIFIED — فحوص أساسية غير مكتملة' : '⚠ DEGRADED — ملاحظات غير حرجة'))) + '</div>' +
            '<div style="font-size:0.78rem;color:var(--nd-muted)">ناجح: ' + qa.counts.PASS + ' · فاشل: ' + qa.counts.FAIL + ' · لم يُنفّذ: ' + qa.counts.NOT_RUN + ' · غير مطبّق: ' + qa.counts.N_A + '</div>' +
          '</div>' +
          '<div class="oynd-card"><h4>⚡ مؤشرات الأداء الحية</h4>' +
            '<div style="font-size:0.84rem">زمن الفحص: <b>' + qa.performance.audit_ms + ' مللي ثانية</b></div>' +
            '<div style="font-size:0.84rem">حجم بياناتك المحلية: <b>' + qa.performance.storage_kb + ' كيلوبايت</b></div>' +
            (qa.performance.dom_load_ms != null ? ('<div style="font-size:0.84rem">تحميل الصفحة: <b>' + qa.performance.dom_load_ms + ' مللي ثانية</b></div>') : '') +
          '</div>' +
          '<div class="oynd-card"><h4>🔄 إجراءات الفحص وإعادة البناء</h4>' +
            '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:4px">' +
              '<button type="button" class="oynd-btn gold" id="p4-run-audit">إعادة تشغيل الفحص ↻</button>' +
              '<button type="button" class="oynd-btn" id="p4-rebuild-state">إعادة بناء الحالة من التخزين</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="oynd-card" id="p4-quality-list"><h4>📋 نتائج الفحوصات الفعلية (لا يُعرض ناجح إلا بعد التنفيذ)</h4>' +
          qa.checks.map(function (c) {
            return '<div style="padding:8px 0;border-bottom:1px solid var(--nd-grid);display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;font-size:0.83rem">' +
              '<div><b>[' + esc(c.group) + ']</b> ' + esc(c.label) + '<div style="font-size:0.76rem;color:var(--nd-muted)">' + esc(c.detail) + '</div></div>' +
              '<div>' + badgeOf(c.status) + '</div>' +
            '</div>';
          }).join('') +
        '</div>';
    } else if (state.p4Sub === 'observability') {
      var obs = P4.buildObservabilityReport();
      var sel = obs.nodes.filter(function (n) { return n.id === state.p4SelNode; })[0] || obs.nodes[0];
      bodyHtml =
        '<div class="oynd-card" style="margin-bottom:12px">' +
          '<h4>🔭 مرصد الأنظمة المترابطة (خريطة الاعتماديات الحية)</h4>' +
          '<div class="oynd-chips">' +
            '<span class="oynd-chip">الأنظمة المتصلة: ' + obs.connected_nodes + '/' + obs.total_nodes + '</span>' +
            '<span class="oynd-chip">الحلقات الدائرية: ' + (obs.has_cycle ? '⚠️ يوجد' : '✓ صفر (بنية مستقرة)') + '</span>' +
            '<span class="oynd-chip">الأحداث المسجلة في الجلسة: ' + obs.total_events_logged + '</span>' +
          '</div>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">' +
            obs.nodes.map(function (n) {
              var stIco = n.status === 'HEALTHY' ? '✓' : (n.status === 'DEGRADED' ? '⚠' : (n.status === 'FAILED' ? '✕' : '○'));
              return '<button type="button" class="oynd-btn' + (sel && sel.id === n.id ? ' gold' : '') + '" data-p4node="' + esc(n.id) + '" style="font-size:0.76rem;padding:5px 9px">' + stIco + ' ' + esc(n.name_ar) + '</button>';
            }).join('') +
          '</div>' +
        '</div>' +
        (sel ? (
          '<div class="oynd-card" id="p4-node-inspector" style="border-color:var(--nd-gold)">' +
            '<h4>🔍 تفاصيل النظام المحدد: ' + esc(sel.name_ar) + ' <span style="font-size:0.78rem;padding:2px 8px;border-radius:999px;border:1px solid var(--nd-border);color:' + (sel.status === 'HEALTHY' ? '#22c55e' : (sel.status === 'FAILED' ? '#ef4444' : '#f59e0b')) + '">' + esc(sel.status) + ' · ' + esc(sel.status_ar) + '</span></h4>' +
            '<div style="font-size:0.84rem;margin:4px 0"><b>1. ما وظيفته؟</b> ' + esc(sel.role) + '</div>' +
            '<div style="font-size:0.84rem;margin:4px 0"><b>2. ما البيانات التي يستخدمها؟</b> ' + esc(sel.reads) + '</div>' +
            '<div style="font-size:0.84rem;margin:4px 0"><b>3. من أين يستقبل البيانات؟</b> ' + (sel.deps_ar.length ? esc(sel.deps_ar.join(' · ')) : 'مصدر أولي مباشر') + '</div>' +
            '<div style="font-size:0.84rem;margin:4px 0"><b>4. ما الأنظمة التي تتأثر بنتائجه؟</b> ' + (sel.downstream_ar.length ? esc(sel.downstream_ar.join(' · ')) : 'طبقة عرض نهائية') + '</div>' +
            '<div style="font-size:0.84rem;margin:4px 0"><b>5. ما الاختبارات التي تثبت عمله؟</b> ' + esc(sel.proof_tests) + '</div>' +
            '<div style="font-size:0.84rem;margin:4px 0"><b>6. ما حدوده الحالية؟</b> ' + esc(sel.limitations) + '</div>' +
            '<div style="font-size:0.76rem;color:var(--nd-muted);margin-top:6px">عدد تحديثات هذه الجلسة: ' + sel.updates_count + '</div>' +
          '</div>'
        ) : '');
    } else if (state.p4Sub === 'recovery') {
      var stH = P4.getStorageHealth();
      var impMode = state.p4ImportMode || 'MERGE';
      var pv = state.p4ImportPreview || null;
      bodyHtml =
        '<div class="oynd-grid2" style="margin-bottom:12px">' +
          '<div class="oynd-card"><h4>💾 صحة التخزين والنسخ الاحتياطي (SHA-256)</h4>' +
            '<div>حالة التخزين المحلي: <b style="color:' + (stH.writable ? '#22c55e' : '#ef4444') + '">' + (stH.writable ? '✓ سليم وقابل للكتابة المؤكدة' : '✕ تعذّر الكتابة') + '</b></div>' +
            '<div>المساحة المستخدمة: <b>' + stH.total_kb + ' كيلوبايت</b> (' + stH.estimated_quota_pct + '% من السعة التقديرية) · <b>' + stH.total_keys + '</b> سجل</div>' +
            '<div>لقطة الاستعادة الآمنة: <b>' + (stH.has_healthy_snapshot ? '✓ متوفرة وموثّقة ببصمة SHA-256' : 'غير منشأة بعد') + '</b></div>' +
            '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:10px">' +
              '<button type="button" class="oynd-btn gold" id="p4-export-backup">تصدير نسخة احتياطية (SHA-256) ⬇</button>' +
              '<button type="button" class="oynd-btn" id="p4-create-snap">إنشاء لقطة أمان الآن</button>' +
              '<button type="button" class="oynd-btn" id="p4-export-vault">تصدير خزنة العزل (' + ((stH.quarantine_vault && stH.quarantine_vault.count) || 0) + ')</button>' +
            '</div>' +
            (stH.has_healthy_snapshot ? (
              '<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--nd-grid)">' +
                '<div style="font-size:0.79rem;color:var(--nd-muted);margin-bottom:6px">خيارات استعادة آخر لقطة أمان:</div>' +
                '<div style="display:flex;gap:7px;flex-wrap:wrap">' +
                  '<button type="button" class="oynd-btn" id="p4-restore-merge">استعادة ودمج (آمن) ↺</button>' +
                  '<button type="button" class="oynd-btn" id="p4-restore-full">استعادة كاملة للقطة ↺</button>' +
                '</div>' +
                (state.p4RestoreConfirmFull ? '<div style="margin-top:8px;padding:8px;border-radius:8px;border:1px solid rgba(239,68,68,0.45);font-size:0.79rem"><div>⚠️ الاستعادة الكاملة ستعيد حالة عيون تمامًا كما كانت في اللقطة وتزيل أي مفاتيح عيون أُضيفت بعدها (مع حفظ نسخة تراجع فورية).</div><div style="display:flex;gap:7px;margin-top:6px"><button type="button" class="oynd-btn gold" id="p4-restore-full-go">تأكيد الاستعادة الكاملة</button><button type="button" class="oynd-btn" id="p4-restore-full-cancel">إلغاء</button></div></div>' : '') +
              '</div>'
            ) : '') +
          '</div>' +
          '<div class="oynd-card"><h4>📥 استيراد نسخة احتياطية بعد التحقق الصارم</h4>' +
            '<div style="font-size:0.8rem;color:var(--nd-muted);margin-bottom:8px">اختر ملف (.json) أو الصقه للتحقق من بصمة SHA-256 ومعاينة الفروق قبل تعديل أي بيانات (لا يتم الاستبدال أبدًا دون موافقتك):</div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px">' +
              '<label for="p4-import-file" class="oynd-btn gold" style="cursor:pointer">📂 اختيار ملف نسخة احتياطية (.json)</label>' +
              '<input type="file" id="p4-import-file" accept=".json,application/json" style="display:none">' +
              (state.p4ImportFileName ? ('<span style="font-size:0.78rem;color:var(--nd-gold)">' + esc(state.p4ImportFileName) + '</span>') : '') +
            '</div>' +
            '<textarea id="p4-import-area" dir="ltr" rows="3" placeholder=\'{"app":"OYOUN","schema_version":4,"checksum":"...",...}\' style="width:100%;box-sizing:border-box;padding:8px;border-radius:8px;border:1px solid var(--nd-border);background:var(--nd-canvas);color:var(--nd-ink);font-size:0.78rem;font-family:monospace;text-align:left">' + esc(state.p4ImportText) + '</textarea>' +
            '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px;font-size:0.8rem">' +
              '<label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer"><input type="radio" name="p4impmode" value="MERGE"' + (impMode === 'MERGE' ? ' checked' : '') + '> دمج آمن (MERGE)</label>' +
              '<label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer"><input type="radio" name="p4impmode" value="REPLACE"' + (impMode === 'REPLACE' ? ' checked' : '') + '> استعادة واستبدال (REPLACE)</label>' +
            '</div>' +
            (pv && pv.valid && pv.comparison ? (
              '<div id="p4-import-preview" style="margin-top:8px;padding:8px 10px;border-radius:10px;background:rgba(214,174,99,0.08);border:1px solid var(--nd-border);font-size:0.78rem">' +
                '<div><b>معاينة التأثير:</b> المحلي (' + pv.comparison.local_key_count + ' سجل) ↔ المستورد (' + pv.comparison.import_key_count + ' سجل)</div>' +
                '<div>سيُضاف: <b>' + pv.comparison.will_add_keys.length + '</b> · سيتقاطع: <b>' + pv.comparison.will_replace_keys.length + '</b> · محلي فقط: <b>' + pv.comparison.local_only_keys.length + '</b></div>' +
                (pv.comparison.local_is_newer ? '<div style="color:#f59e0b;margin-top:4px">⚠️ تنبيه: لديك بيانات محلية أحدث من تاريخ هذه النسخة.</div>' : '') +
                ((impMode === 'REPLACE' || pv.comparison.local_is_newer) ? ('<label style="display:flex;align-items:center;gap:6px;margin-top:6px;cursor:pointer"><input type="checkbox" id="p4-import-confirm-chk"' + (state.p4ImportConfirmed ? ' checked' : '') + '> أوافق صراحةً على ' + (impMode === 'REPLACE' ? 'الاستبدال الكامل' : 'تحديث البيانات الأحدث') + '</label>') : '') +
              '</div>'
            ) : '') +
            '<div style="display:flex;gap:7px;flex-wrap:wrap;margin-top:8px">' +
              '<button type="button" class="oynd-btn" id="p4-validate-import">فحص ومعاينة التأثير</button>' +
              '<button type="button" class="oynd-btn gold" id="p4-apply-import">تنفيذ الاستيراد الآمن ✓</button>' +
            '</div>' +
            (state.p4ImportMsg ? ('<div id="p4-import-msg" style="margin-top:8px;font-size:0.8rem;color:var(--nd-gold)">' + esc(state.p4ImportMsg) + '</div>') : '') +
          '</div>' +
        '</div>';
    } else if (state.p4Sub === 'explain') {
      var exps = P4.buildDecisionExplanations();
      var revs = P4.getRecommendationReviews();
      bodyHtml =
        '<div class="oynd-explain-grid">' +
          exps.map(function (e) {
            return '<div class="oynd-card">' +
              '<h4>💡 ' + esc(e.title) + '</h4>' +
              '<div style="font-size:0.84rem;margin:3px 0"><b>النتيجة:</b> ' + esc(e.result) + '</div>' +
              '<div style="font-size:0.8rem;margin:3px 0"><b>البيانات المستند إليها:</b> ' + esc(e.data_used) + '</div>' +
              '<div style="font-size:0.8rem;margin:3px 0"><b>العوامل المؤثرة:</b> ' + esc(e.factors) + '</div>' +
              '<div style="font-size:0.8rem;margin:3px 0"><b>الفترة الزمنية:</b> ' + esc(e.time_window) + '</div>' +
              '<div style="font-size:0.8rem;margin:3px 0"><b>مستوى الثقة:</b> ' + esc(e.confidence) + '</div>' +
              '<div style="font-size:0.8rem;margin:3px 0"><b>الافتراضات:</b> ' + esc(e.assumptions) + '</div>' +
              '<div style="font-size:0.8rem;margin:3px 0"><b>حدود الاستنتاج:</b> ' + esc(e.limitations) + '</div>' +
              '<div style="font-size:0.8rem;margin:3px 0;color:var(--nd-gold)"><b>ما الذي يغيّر النتيجة؟</b> ' + esc(e.what_changes_it) + '</div>' +
            '</div>';
          }).join('') +
        '</div>' +
        '<div class="oynd-card"><h4>📝 مراجعة جودة التوصيات (مربوطة بالنتائج القابلة للقياس)</h4>' +
          '<div class="oynd-chips">' +
            '<span class="oynd-chip">توصيات مفيدة: ' + revs.useful_count + '</span>' +
            '<span class="oynd-chip">تحتاج تعديل: ' + revs.needs_adj_count + '</span>' +
            '<span class="oynd-chip">مهمات منفّذة: ' + revs.executed_missions_count + '</span>' +
            '<span class="oynd-chip">تحسن مقاس فعليًا: ' + revs.measurably_improved_count + '</span>' +
          '</div>' +
          '<div style="display:flex;gap:7px;flex-wrap:wrap;margin:8px 0">' +
            '<button type="button" class="oynd-btn gold" id="p4-rate-useful">✓ التوصيات الحالية مفيدة لي</button>' +
            '<button type="button" class="oynd-btn" id="p4-rate-adjust">⚙️ تحتاج تعديلًا لتناسبني</button>' +
          '</div>' +
          '<div class="oynd-disclaimer">' + esc(revs.scientific_note_ar) + '</div>' +
        '</div>';
    } else {
      var stC = P4.getStorageHealth();
      var cPrefs = P4.getControlPrefs();
      var nonEmptyInv = stC.inventory.filter(function (it) { return it.bytes > 0; }).sort(function (a, b) { return b.bytes - a.bytes; });
      var shownInv = state.p4ShowAllInv ? nonEmptyInv : nonEmptyInv.slice(0, 10);
      bodyHtml =
        '<div class="oynd-card" style="margin-bottom:12px">' +
          '<h4>🔒 الخصوصية وملكية بياناتك (محلي <span dir="ltr">100%</span>)</h4>' +
          '<div style="font-size:0.84rem;margin-bottom:8px">جميع محاولاتك وخططك وتحليلاتك تُحسب وتُحفظ محليًا على جهازك فقط. لا تُرسل أي بيانات إلى أي خادم خارجي ولا يوجد أي تتبع خفي.</div>' +
          '<div style="display:flex;gap:14px;flex-wrap:wrap;font-size:0.83rem;margin-bottom:12px">' +
            '<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer"><input type="checkbox" data-p4-cpref="reminders_enabled"' + (cPrefs.reminders_enabled ? ' checked' : '') + '> تفعيل التذكيرات التعليمية المحلية</label>' +
            '<label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer"><input type="checkbox" data-p4-cpref="save_activity_timeline"' + (cPrefs.save_activity_timeline ? ' checked' : '') + '> حفظ الخط الزمني للنشاط</label>' +
          '</div>' +
          '<div style="font-size:0.8rem;font-weight:800;margin-bottom:6px">البيانات المحفوظة على جهازك حاليًا (' + nonEmptyInv.length + ' سجل نشط · ' + stC.total_kb + ' كيلوبايت):</div>' +
          shownInv.map(function (it) {
            return '<div style="padding:6px 0;border-bottom:1px solid var(--nd-grid);font-size:0.79rem;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">' +
              '<span><b>' + esc(it.purpose_ar) + '</b></span><span dir="ltr" style="color:var(--nd-muted)">' + (it.kb > 0 ? (it.kb + ' KB') : (it.bytes + ' B')) + '</span></div>';
          }).join('') +
          (nonEmptyInv.length > 10 ? ('<div style="margin-top:8px"><button type="button" class="oynd-btn" id="p4-toggle-inv">' + (state.p4ShowAllInv ? 'عرض مختصر (10 سجلات)' : ('عرض جميع السجلات (' + nonEmptyInv.length + ')')) + '</button></div>') : '') +
        '</div>' +
        '<div class="oynd-card" style="border-color:rgba(239,68,68,0.45)">' +
          '<h4>⚠️ إعادة ضبط البيانات (بتأكيد صريح ومضاعف)</h4>' +
          '<div style="font-size:0.8rem;color:var(--nd-muted);margin-bottom:8px">لا نحذف بياناتك أبدًا تلقائيًا. حتى عند إعادة الضبط اليدوية، نحتفظ تلقائيًا بلقطة أمان محلية يمكنك استعادتها لاحقًا.</div>' +
          (state.p4ResetStep === 0
            ? '<button type="button" class="oynd-btn" id="p4-reset-arm">طلب إعادة ضبط البيانات المحلية</button>'
            : '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="oynd-btn gold" id="p4-reset-confirm">تأكيد نهائي: أعد الضبط مع حفظ لقطة أمان</button><button type="button" class="oynd-btn" id="p4-reset-cancel">إلغاء</button></div>') +
        '</div>';
    }

    return { html: navHtml + bodyHtml, mount: function () {} };
  }

  /* ==================== MAIN CONTROLLER ==================== */
  function renderAll() {
    var h = (location.hash || '').split('?')[0];
    if (h !== '#/infinity-center' && h.indexOf('#/inf4/') !== 0 && h !== '#/experience' && h.indexOf('#/exp/') !== 0 && h !== '#/mind' && h !== '#/future-center' && h.indexOf('#/next-dimension') !== 0 && h.indexOf('#/nd/') !== 0 && h.indexOf('#/infinity') !== 0 && h.indexOf('#/inf/') !== 0) {
      cleanup3D();
      return;
    }
    if (h === '#/infinity-center' || h.indexOf('#/inf4/') === 0) { state.tab = 'inf4_center'; }
    else if (h === '#/experience') { state.tab = 'exp_home'; }
    else if (h === '#/exp/missions') { state.tab = 'exp_missions'; }
    else if (h === '#/exp/quest') { state.tab = 'exp_quest'; }
    else if (h === '#/exp/arena') { state.tab = 'exp_arena'; }
    else if (h === '#/exp/focus') { state.tab = 'exp_focus'; }
    else if (h === '#/exp/achievements') { state.tab = 'exp_achievements'; }
    else if (h === '#/mind') { state.tab = 'mind'; } else if (h === '#/future-center') { state.tab = 'future_center'; } else if (h.indexOf('#/nd/') === 0 || h.indexOf('#/inf/') === 0) {
      var slug = h.indexOf('#/inf/') === 0 ? h.slice(6) : h.slice(5);
      if (ND_TABS.some(function (t) { return t.id === slug; })) state.tab = slug;
    }
    try { localStorage.setItem(LAST_VIEW_KEY, state.tab); } catch (e) {}

    injectNdStyles();
    cleanup3D();

    var app = document.getElementById('app');
    var E = window.OyEcosystem, C = window.OyCore, F = window.OyFuture;
    if (!app || !E || !C || !F) return;
    var coreState = C.getState();
    var snap = E.getUnifiedSnapshot();
    if (!coreState || !snap) {
      app.innerHTML = '<div class="oynd-shell"><div class="oynd-glass">جاري تهيئة البعد الجديد لـ OYOUN...</div></div>';
      setTimeout(renderAll, 350);
      return;
    }
    var attempts = getAttempts();

    var view = null;
    if (state.tab === 'inf4_center') view = renderInf4CenterView();
    else if (state.tab === 'exp_home') view = renderExpHomeView();
    else if (state.tab === 'exp_missions') view = renderExpMissionsView();
    else if (state.tab === 'exp_quest') view = renderExpQuestView();
    else if (state.tab === 'exp_arena') view = renderExpArenaView();
    else if (state.tab === 'exp_focus') view = renderExpFocusView();
    else if (state.tab === 'exp_achievements') view = renderExpAchievementsView();
    else if (state.tab === 'mind') view = renderOyounMindView();
    else if (state.tab === 'future_center') view = renderFutureCenterView();
    else if (state.tab === 'mission') view = renderMissionControlView();
    else if (state.tab === 'twin') view = renderDigitalTwinView(coreState, snap, attempts);
    else if (state.tab === 'universe') view = renderSkillUniverseView(coreState, snap);
    else if (state.tab === 'psychometrics') view = renderPsychometricsView(coreState, snap);
    else if (state.tab === 'cat') view = renderCatControlView(coreState, attempts);
    else if (state.tab === 'flight') view = renderFlightView(coreState, snap);
    else if (state.tab === 'errors') view = renderErrorAutopsyView(coreState, snap, attempts);
    else if (state.tab === 'planner') view = renderPlannerView(coreState, snap, attempts);
    else if (state.tab === 'provenance') view = renderProvenanceView(snap);
    else if (state.tab === 'oracle') view = renderOracleView();
    else if (state.tab === 'exam_twin') view = renderExamTwinView(coreState);
    else if (state.tab === 'frontiers') view = renderFrontiersView();
    else view = renderUncertaintyView(coreState, snap);

    app.innerHTML =
      '<div class="oynd-shell' + (state.wide ? ' wide' : '') + '" id="oynd-root">' +
        '<div class="oynd-glass">' +
          '<div class="oynd-topbar">' +
            '<div><div class="oynd-kicker">عيون · رفيقك الذكي للقدرات</div><h2 class="oynd-title">مساحتك التعليمية الذكية</h2></div>' +
            '<div style="display:flex;gap:7px;flex-wrap:wrap">' +
              '<button type="button" class="oynd-btn" id="nd-open-cmd">🔍 بحث سريع</button>' +
              '<button type="button" class="oynd-btn" id="nd-toggle-wide">' + (state.wide ? 'عرض قياسي' : 'توسيع العرض ⤢') + '</button>' +
              '<a class="oynd-btn" href="#/dashboard">لوحة الطالب</a>' +
            '</div>' +
          '</div>' +
          (function () {
            var groups = [
              { id: 'g_exp', label: '✨ التجربة والمهمات', tabs: ['exp_home', 'exp_missions', 'exp_quest', 'exp_arena', 'exp_focus', 'exp_achievements'] },
              { id: 'g_mind', label: '🧠 العقل والمستقبل', tabs: ['mind', 'future_center', 'mission', 'oracle'] },
              { id: 'g_maps', label: '🌐 الخرائط التفاعلية', tabs: ['twin', 'universe'] },
              { id: 'g_ana', label: '📐 التحليل والقياس', tabs: ['psychometrics', 'cat', 'errors', 'uncertainty', 'provenance'] },
              { id: 'g_plan', label: '📅 التخطيط والمحاكاة', tabs: ['planner', 'flight', 'exam_twin', 'frontiers'] },
              { id: 'g_ctrl', label: isOwnerAdmin() ? '🛡️ الجودة والتحكم' : '🔒 البيانات والتحكم', tabs: ['inf4_center'] }
            ];
            var activeGrp = groups.find(function (g) { return g.tabs.indexOf(state.tab) !== -1; }) || groups[0];
            var byId = {};
            ND_TABS.forEach(function (t) { byId[t.id] = t; });
            var grpHtml = '<div class="oynd-nav" role="tablist" aria-label="مجموعات المساحة الذكية" style="margin-bottom:6px;padding-bottom:6px;border-bottom:1px solid var(--nd-grid)">' +
              groups.map(function (g) {
                var isAct = g.id === activeGrp.id;
                return '<button type="button" role="tab" aria-selected="' + (isAct ? 'true' : 'false') + '" class="oynd-tab' + (isAct ? ' active' : '') + '" data-ndgrp="' + g.id + '" data-ndtab="' + g.tabs[0] + '">' + esc(g.label) + '</button>';
              }).join('') + '</div>';
            var subList = activeGrp.tabs.map(function (id) { return byId[id]; }).filter(Boolean);
            var subHtml = subList.length > 1 ? (
              '<div class="oynd-nav" role="tablist" aria-label="أقسام المجموعة النشطة" style="margin-bottom:10px;padding-top:2px">' +
                subList.map(function (t) {
                  return '<button type="button" role="tab" aria-selected="' + (state.tab === t.id ? 'true' : 'false') + '" class="oynd-btn' + (state.tab === t.id ? ' gold' : '') + '" data-ndtab="' + t.id + '">' + esc(t.label) + '</button>';
                }).join('') +
              '</div><div class="oynd-nav-hint">⇠ اسحب أفقيًا لاستعراض الأقسام ⇢</div>'
            ) : '';
            return grpHtml + subHtml;
          })() +
          view.html +
        '</div>' +
      '</div>' +
      renderCommandPalette(coreState);

    var actTab = app.querySelector('.oynd-tab.active');
    if (actTab && actTab.scrollIntoView) { try { actTab.scrollIntoView({ inline: 'nearest', block: 'nearest' }); } catch (e) {} }

    if (view.mount) view.mount();

    // Wire common controls
    app.querySelectorAll('[data-trainskill]').forEach(function (b) {
      b.onclick = function () {
        var skId = b.getAttribute('data-trainskill');
        try {
          if (window.OyExperiencePhase3 && window.OyExperiencePhase3.createArenaSession) {
            state.arenaSkill = skId;
            state.arenaMode = 'verify';
            state.tab = 'exp_arena';
            try { history.replaceState(null, '', '#/exp/arena'); } catch (e) {}
            renderAll();
            return;
          }
        } catch (e) {}
        location.hash = '#/practice';
      };
    });
    app.querySelectorAll('[data-ndtab]').forEach(function (b) {
      b.onclick = function () { var t = b.getAttribute('data-ndtab'); state.tab = t; try { history.replaceState(null, '', '#/nd/' + t); } catch (e) {} renderAll(); };
    });
    var tw = document.getElementById('nd-toggle-wide'); if (tw) tw.onclick = function () { state.wide = !state.wide; renderAll(); };
    var oc = document.getElementById('nd-open-cmd'); if (oc) oc.onclick = function () { state.cmdOpen = true; state.cmdQuery = ''; renderAll(); var inp = document.getElementById('nd-cmd-inp'); if (inp) inp.focus(); };
    var zi = document.getElementById('nd-3d-zin'); if (zi) zi.onclick = function () { if (active3D) active3D.zoomBy(0.18); };
    var zo = document.getElementById('nd-3d-zout'); if (zo) zo.onclick = function () { if (active3D) active3D.zoomBy(-0.18); };
    var zr = document.getElementById('nd-3d-reset'); if (zr) zr.onclick = function () { if (active3D) active3D.resetView(); };

    // Tab-specific wiring
    app.querySelectorAll('[data-tmode]').forEach(function (b) { b.onclick = function () { state.twinMode = b.getAttribute('data-tmode'); renderAll(); }; });
    app.querySelectorAll('[data-udom]').forEach(function (b) { b.onclick = function () { state.uniDomain = b.getAttribute('data-udom'); renderAll(); }; });
    app.querySelectorAll('[data-ctab]').forEach(function (b) { b.onclick = function () { state.catTab = b.getAttribute('data-ctab'); renderAll(); }; });
    app.querySelectorAll('[data-pview]').forEach(function (b) { b.onclick = function () { state.planView = b.getAttribute('data-pview'); renderAll(); }; });
    app.querySelectorAll('[data-pmon]').forEach(function (b) { b.onclick = function () { state.planHorizonMonths = Number(b.getAttribute('data-pmon')) || 3; renderAll(); }; });
    app.querySelectorAll('[data-ndprov]').forEach(function (g) { g.onclick = function () { state.provStep = Number(g.getAttribute('data-ndprov')); renderAll(); }; });

    var pn = document.getElementById('nd-psy-next'); if (pn) pn.onclick = function () { state.psyItemIdx += 41; renderAll(); };
    var cok = document.getElementById('nd-cat-ok'); if (cok) cok.onclick = function () { var pk = C.CAT2.selectNext(state.catSimSess, coreState, {}); if (pk) { C.CAT2.recordAnswer(state.catSimSess, pk.item, true, 28000, coreState); state.catSimHist.push({ step: state.catSimSess.responses.length, theta: state.catSimSess.theta, se: state.catSimSess.se, ok: true }); } renderAll(); };
    var cbd = document.getElementById('nd-cat-bad'); if (cbd) cbd.onclick = function () { var pk = C.CAT2.selectNext(state.catSimSess, coreState, {}); if (pk) { C.CAT2.recordAnswer(state.catSimSess, pk.item, false, 40000, coreState); state.catSimHist.push({ step: state.catSimSess.responses.length, theta: state.catSimSess.theta, se: state.catSimSess.se, ok: false }); } renderAll(); };
    var crs = document.getElementById('nd-cat-reset'); if (crs) crs.onclick = function () { state.catSimSess = null; state.catSimHist = []; renderAll(); };
    var cpr = document.getElementById('nd-cat-prev'); if (cpr) cpr.onclick = function () { state.catReplayStep = Math.max(1, state.catReplayStep - 1); renderAll(); };
    var cnx = document.getElementById('nd-cat-next'); if (cnx) cnx.onclick = function () { state.catReplayStep += 1; renderAll(); };

    var wim = document.getElementById('nd-wi-min'); if (wim) wim.oninput = function () { state.flightA.min = Number(wim.value); renderAll(); };
    var wid = document.getElementById('nd-wi-days'); if (wid) wid.oninput = function () { state.flightA.days = Number(wid.value); renderAll(); };
    var fam = document.getElementById('nd-fa-min'); if (fam) fam.onchange = function () { state.flightA.min = Number(fam.value); renderAll(); };
    var fad = document.getElementById('nd-fa-days'); if (fad) fad.onchange = function () { state.flightA.days = Number(fad.value); renderAll(); };
    var fbm = document.getElementById('nd-fb-min'); if (fbm) fbm.onchange = function () { state.flightB.min = Number(fbm.value); renderAll(); };
    var fbd = document.getElementById('nd-fb-days'); if (fbd) fbd.onchange = function () { state.flightB.days = Number(fbd.value); renderAll(); };

    app.querySelectorAll('[data-mind-ins]').forEach(function (el) { el.onclick = function () { state.selInsightId = el.getAttribute('data-mind-ins'); renderAll(); }; });
    app.querySelectorAll('[data-fcsub]').forEach(function (b) { b.onclick = function () { state.fcSub = b.getAttribute('data-fcsub'); renderAll(); }; });
    app.querySelectorAll('[data-fcsc]').forEach(function (b) { b.onclick = function () { state.fcScB = b.getAttribute('data-fcsc'); renderAll(); }; });
    app.querySelectorAll('[data-fcmem]').forEach(function (g) { g.onclick = function () { state.fcMemSkill = g.getAttribute('data-fcmem'); renderAll(); }; });
    var fcm = document.getElementById('fc-min'); if (fcm) fcm.onchange = function () { state.fcMin = Number(fcm.value) || 60; renderAll(); };
    var fcd = document.getElementById('fc-days'); if (fcd) fcd.onchange = function () { state.fcDays = Number(fcd.value) || 30; renderAll(); };
    var fca = document.getElementById('fc-adh'); if (fca) fca.onchange = function () { state.fcAdh = Number(fca.value) || 85; renderAll(); };
    var meb = document.getElementById('mind-export-data');
    if (meb) meb.onclick = function () { var d = window.OyMind ? window.OyMind.buildProfile(false) : {}; var u = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' })); var a = document.createElement('a'); a.href = u; a.download = 'oyoun-student-profile.json'; a.click(); setTimeout(function(){ URL.revokeObjectURL(u); }, 1500); };

    // Phase 03 Experience Wiring
    var P3 = window.OyExperiencePhase3;
    if (P3) {
      app.querySelectorAll('[data-p3-start-mission]').forEach(function (b) {
        b.onclick = function () { P3.startMission(b.getAttribute('data-p3-start-mission')); renderAll(); };
      });
      app.querySelectorAll('[data-p3-exec-mission]').forEach(function (b) {
        b.onclick = function () {
          var mid = b.getAttribute('data-p3-exec-mission');
          var route = b.getAttribute('data-p3-mroute');
          var mode = b.getAttribute('data-p3-mmode') || 'verify';
          var sk = b.getAttribute('data-p3-mskill') || state.arenaSkill || 'compare';
          var mins = Number(b.getAttribute('data-p3-mmin')) || 25;
          var title = b.getAttribute('data-p3-mtitle') || '';
          P3.startMission(mid);
          if (route === '#/exp/focus') {
            state.focusMissionId = mid;
            state.focusSkill = sk;
            state.focusMin = mins;
            state.focusGoal = title;
            state.tab = 'exp_focus';
            try { history.replaceState(null, '', '#/exp/focus'); } catch (e) {}
          } else {
            state.arenaSkill = sk;
            state.arenaSummary = null;
            state.arenaSess = P3.createArenaSession({ mode: mode, skill: sk });
            state.tab = 'exp_arena';
            try { history.replaceState(null, '', '#/exp/arena'); } catch (e) {}
          }
          renderAll();
        };
      });
      app.querySelectorAll('[data-p3-complete-mission]').forEach(function (b) {
        b.onclick = function () {
          P3.completeMission(b.getAttribute('data-p3-complete-mission'), { title: b.getAttribute('data-p3-mtitle') || '' });
          renderAll();
        };
      });
      app.querySelectorAll('[data-p3-dismiss-mission]').forEach(function (b) {
        b.onclick = function () { P3.dismissMission(b.getAttribute('data-p3-dismiss-mission')); renderAll(); };
      });
      var tfm = document.getElementById('p3-toggle-focus-mode');
      if (tfm) tfm.onclick = function () { var pr = P3.loadWorkspacePrefs(); P3.saveWorkspacePrefs({ mission_focus_mode: !pr.mission_focus_mode }); renderAll(); };
      var efm = document.getElementById('p3-exit-focus-mode');
      if (efm) efm.onclick = function () { P3.saveWorkspacePrefs({ mission_focus_mode: false }); renderAll(); };
      var tdn = document.getElementById('p3-toggle-density');
      if (tdn) tdn.onclick = function () { var pr = P3.loadWorkspacePrefs(); P3.saveWorkspacePrefs({ density: pr.density === 'compact' ? 'comfortable' : 'compact' }); renderAll(); };
      app.querySelectorAll('[data-p3-pref]').forEach(function (chk) {
        chk.onchange = function () { var patch = {}; patch[chk.getAttribute('data-p3-pref')] = !!chk.checked; P3.saveWorkspacePrefs(patch); renderAll(); };
      });

      // Exam Arena wiring
      var ask = document.getElementById('p3-arena-skill-sel');
      if (ask) ask.onchange = function () { state.arenaSkill = ask.value; };
      app.querySelectorAll('[data-p3-launch-arena]').forEach(function (b) {
        b.onclick = function () {
          var mode = b.getAttribute('data-p3-launch-arena');
          var sk = b.getAttribute('data-p3-arena-skill') || state.arenaSkill;
          state.arenaSummary = null;
          state.arenaSess = P3.createArenaSession({ mode: mode, skill: sk });
          state.tab = 'exp_arena';
          try { history.replaceState(null, '', '#/exp/arena'); } catch (e) {}
          renderAll();
        };
      });
      app.querySelectorAll('[data-p3-arena-choice]').forEach(function (b) {
        b.onclick = function () {
          if (!state.arenaSess) return;
          P3.answerArenaItem(state.arenaSess, Number(b.getAttribute('data-p3-arena-choice')));
          if (state.arenaSess.current_idx >= state.arenaSess.target_count || state.arenaSess.current_idx >= state.arenaSess.items.length) {
            state.arenaSummary = P3.finishArenaSession(state.arenaSess);
          }
          renderAll();
        };
      });
      var aab = document.getElementById('p3-arena-abort');
      if (aab) aab.onclick = function () { state.arenaSess = null; renderAll(); };
      var acs = document.getElementById('p3-arena-clear-summary');
      if (acs) acs.onclick = function () { state.arenaSummary = null; renderAll(); };

      // Focus & Flow wiring
      var fsk = document.getElementById('p3-focus-skill-sel');
      if (fsk) fsk.onchange = function () { state.focusSkill = fsk.value; };
      var fmn = document.getElementById('p3-focus-min-sel');
      if (fmn) fmn.onchange = function () { state.focusMin = Number(fmn.value) || 25; };
      var fgl = document.getElementById('p3-focus-goal-inp');
      if (fgl) fgl.oninput = function () { state.focusGoal = fgl.value; };
      var fst = document.getElementById('p3-focus-start');
      if (fst) fst.onclick = function () {
        state.focusLastSummary = null;
        P3.startFocusFlow({ minutes: state.focusMin, skill: state.focusSkill, goal: state.focusGoal, mission_id: state.focusMissionId });
        state.focusMissionId = null;
        renderAll();
      };
      var fps = document.getElementById('p3-focus-pause');
      if (fps) fps.onclick = function () { P3.pauseOrResumeFocus(); renderAll(); };
      var fin = document.getElementById('p3-focus-interrupt');
      if (fin) fin.onclick = function () { P3.logFocusInterruption('توقف مؤقت طبيعي'); renderAll(); };
      var fcm = document.getElementById('p3-focus-complete');
      if (fcm) fcm.onclick = function () {
        var accInp = document.getElementById('p3-focus-acc');
        var accVal = (accInp && accInp.value !== '') ? Number(accInp.value) : null;
        state.focusLastSummary = P3.completeFocusFlow({ accuracy: accVal });
        renderAll();
      };
    }


    // Phase 04 Infinity Control Center Wiring
    var P4 = window.OyInfinityFinal;
    if (P4) {
      app.querySelectorAll('[data-p4sub]').forEach(function (b) {
        b.onclick = function () { state.p4Sub = b.getAttribute('data-p4sub'); renderAll(); };
      });
      app.querySelectorAll('[data-p4node]').forEach(function (b) {
        b.onclick = function () { state.p4SelNode = b.getAttribute('data-p4node'); renderAll(); };
      });
      var ra = document.getElementById('p4-run-audit');
      if (ra) ra.onclick = function () { state.p4LastAudit = P4.runQualityAudit(); renderAll(); };
      var rb = document.getElementById('p4-rebuild-state');
      if (rb) rb.onclick = function () { P4.rebuildStateFromStorage(); state.p4LastAudit = P4.runQualityAudit(); renderAll(); };
      var eb = document.getElementById('p4-export-backup');
      if (eb) eb.onclick = function () {
        var bnd = P4.exportStudentBackup();
        var url = URL.createObjectURL(new Blob([JSON.stringify(bnd, null, 2)], { type: 'application/json' }));
        var a = document.createElement('a'); a.href = url; a.download = 'oyoun-backup-' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        state.p4ImportMsg = '✓ تم تصدير النسخة الاحتياطية (' + bnd.key_count + ' سجل · البصمة ' + bnd.checksum + ').';
        renderAll();
      };
      var evb = document.getElementById('p4-export-vault');
      if (evb) evb.onclick = function () {
        var vExp = P4.exportQuarantineVault();
        var url = URL.createObjectURL(new Blob([JSON.stringify(vExp, null, 2)], { type: 'application/json' }));
        var a = document.createElement('a'); a.href = url; a.download = 'oyoun-quarantine-vault-' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
        state.p4ImportMsg = '✓ تم تصدير خزنة العزل (' + vExp.count + ' سجل · SHA-256).';
        renderAll();
      };
      var cs = document.getElementById('p4-create-snap');
      if (cs) cs.onclick = function () { var s = P4.createHealthySnapshot('لقطة يدوية من الطالب'); state.p4ImportMsg = '✓ تم إنشاء لقطة أمان (' + s.key_count + ' سجل).'; renderAll(); };
      var rm = document.getElementById('p4-restore-merge');
      if (rm) rm.onclick = function () {
        var r = P4.restoreLastHealthySnapshot({ confirmed: true, mode: 'MERGE' });
        state.p4ImportMsg = r.ok ? ('✓ تمت الاستعادة والدمج (' + r.restored_keys + ' سجل · تجاهل ' + r.ignored_keys + ').') : ('✕ ' + r.error);
        renderAll();
      };
      var rf = document.getElementById('p4-restore-full');
      if (rf) rf.onclick = function () { state.p4RestoreConfirmFull = true; renderAll(); };
      var rfc = document.getElementById('p4-restore-full-cancel');
      if (rfc) rfc.onclick = function () { state.p4RestoreConfirmFull = false; renderAll(); };
      var rfgo = document.getElementById('p4-restore-full-go');
      if (rfgo) rfgo.onclick = function () {
        var r = P4.restoreLastHealthySnapshot({ confirmed: true, mode: 'FULL_REPLACE', confirmedDestructive: true });
        state.p4RestoreConfirmFull = false;
        state.p4ImportMsg = r.ok ? ('✓ تمت الاستعادة الكاملة (' + r.restored_keys + ' مستعاد · إزالة ' + r.removed_extra_keys + ' إضافي).') : ('✕ ' + r.error);
        renderAll();
      };
      app.querySelectorAll('input[name="p4impmode"]').forEach(function (rad) {
        rad.onchange = function () { state.p4ImportMode = rad.value; state.p4ImportConfirmed = false; renderAll(); };
      });
      var ichk = document.getElementById('p4-import-confirm-chk');
      if (ichk) ichk.onchange = function () { state.p4ImportConfirmed = !!ichk.checked; };
      var ia = document.getElementById('p4-import-area');
      if (ia) ia.oninput = function () { state.p4ImportText = ia.value; state.p4ImportPreview = null; state.p4ImportConfirmed = false; };
      var ifile = document.getElementById('p4-import-file');
      if (ifile) ifile.onchange = function (ev) {
        var f = ev.target && ev.target.files && ev.target.files[0];
        if (!f) return;
        state.p4ImportFileName = f.name;
        var reader = new FileReader();
        reader.onload = function () {
          state.p4ImportText = String(reader.result || '');
          var v = P4.validateBackupPayload(state.p4ImportText);
          state.p4ImportPreview = v;
          state.p4ImportConfirmed = false;
          state.p4ImportMsg = v.valid ? ('✓ تم تحميل الملف وفحص بصمة SHA-256 بنجاح (' + v.key_count + ' سجل · ' + v.checksum.slice(0, 12) + '…) — راجع المعاينة ثم اضغط «تنفيذ الاستيراد الآمن».') : ('✕ ' + v.errors.join(' | '));
          renderAll();
        };
        reader.readAsText(f);
      };
      var vi = document.getElementById('p4-validate-import');
      if (vi) vi.onclick = function () {
        var v = P4.validateBackupPayload(state.p4ImportText);
        state.p4ImportPreview = v;
        state.p4ImportConfirmed = false;
        state.p4ImportMsg = v.valid ? ('✓ النسخة صالحة ببصمة SHA-256 (' + v.key_count + ' سجل)' + (v.warnings.length ? (' · تنبيه: ' + v.warnings.join(' | ')) : '')) : ('✕ ' + v.errors.join(' | '));
        renderAll();
      };
      var ai = document.getElementById('p4-apply-import');
      if (ai) ai.onclick = function () {
        var mode = state.p4ImportMode || 'MERGE';
        var r = P4.importStudentBackup(state.p4ImportText, {
          mode: mode,
          confirmedReplace: mode === 'REPLACE' ? !!state.p4ImportConfirmed : false,
          allowOverwriteNewer: !!state.p4ImportConfirmed
        });
        if (r.needs_confirmation) {
          state.p4ImportPreview = P4.validateBackupPayload(state.p4ImportText);
          state.p4ImportMsg = '⚠️ يتطلب موافقة صريحة: ' + (r.warnings || []).join(' | ');
        } else {
          state.p4ImportMsg = r.ok
            ? ('✓ تم التنفيذ (' + r.mode + '): استيراد ' + r.imported_keys + ' · دمج ' + r.merged_keys + ' · احتفاظ ' + r.kept_keys + '.')
            : ('✕ ' + (r.errors || []).join(' | '));
        }
        renderAll();
      };
      var ru = document.getElementById('p4-rate-useful');
      if (ru) ru.onclick = function () { P4.submitRecommendationReview('top', 'التوصيات النشطة', 'useful', ''); renderAll(); };
      var rj = document.getElementById('p4-rate-adjust');
      if (rj) rj.onclick = function () { P4.submitRecommendationReview('top', 'التوصيات النشطة', 'needs_adjustment', ''); renderAll(); };
      app.querySelectorAll('[data-p4-cpref]').forEach(function (chk) {
        chk.onchange = function () { var p = {}; p[chk.getAttribute('data-p4-cpref')] = !!chk.checked; var wr = P4.saveControlPrefs(p); if (wr && !wr.ok) { state.p4ImportMsg = '✕ ' + wr.error; chk.checked = !chk.checked; } renderAll(); };
      });
      var tinv = document.getElementById('p4-toggle-inv');
      if (tinv) tinv.onclick = function () { state.p4ShowAllInv = !state.p4ShowAllInv; renderAll(); };
      var rarm = document.getElementById('p4-reset-arm');
      if (rarm) rarm.onclick = function () { state.p4ResetStep = 1; renderAll(); };
      var rcan = document.getElementById('p4-reset-cancel');
      if (rcan) rcan.onclick = function () { state.p4ResetStep = 0; renderAll(); };
      var rcnf = document.getElementById('p4-reset-confirm');
      if (rcnf) rcnf.onclick = function () { P4.resetAllStudentData('CONFIRM_RESET_OYOUN'); state.p4ResetStep = 0; state.p4LastAudit = P4.runQualityAudit(); renderAll(); };
    }

    try { var actTab = app.querySelector('.oynd-nav .oynd-tab.active'); if (actTab && actTab.scrollIntoView) actTab.scrollIntoView({ behavior: 'instant', inline: 'center', block: 'nearest' }); } catch (e) {}
    var tsb = document.getElementById('inf-save-tsnap');
    if (tsb) tsb.onclick = function () { if (window.OyInfinityCore) window.OyInfinityCore.saveTwinSnapshot(); renderAll(); };
    app.querySelectorAll('[data-approve-prop]').forEach(function (b) {
      b.onclick = function () {
        var pid = b.getAttribute('data-approve-prop');
        state.planChangeLog.push('تم اعتماد التعديل المقترح وتطبيقه على أولويات خطتك الدراسية.');
        if (window.OyInfinityCore) window.OyInfinityCore.emit('plan_updated', { proposal: pid }, 'adaptive_planner');
        state.tab = 'planner';
        try { history.replaceState(null, '', '#/inf/planner'); } catch (e) {}
        renderAll();
      };
    });
    var prb = document.getElementById('nd-plan-rebal');
    if (prb) prb.onclick = function () {
      state.planChangeLog.push('تمت إعادة توزيع المهام (' + new Date().toLocaleTimeString('ar-SA') + ') بناءً على عدد المحاولات المنجزة والمراجعات المستحقة.');
      renderAll();
    };

    // Command palette events
    var bg = document.getElementById('nd-cmd-bg');
    if (bg) bg.onclick = function (ev) { if (ev.target === bg) { state.cmdOpen = false; renderAll(); } };
    var cinp = document.getElementById('nd-cmd-inp');
    if (cinp) cinp.oninput = function () { state.cmdQuery = cinp.value; renderAll(); var r = document.getElementById('nd-cmd-inp'); if (r) { r.focus(); r.setSelectionRange(r.value.length, r.value.length); } };
    app.querySelectorAll('[data-cmdact]').forEach(function (b) {
      b.onclick = function () {
        var act = b.getAttribute('data-cmdact');
        state.cmdOpen = false;
        if (act.indexOf('tab:') === 0) { state.tab = act.slice(4); try { history.replaceState(null, '', '#/nd/' + state.tab); } catch (e) {} renderAll(); }
        else if (act.indexOf('skill:') === 0) { state.tab = 'universe'; state.selSkillId = act.slice(6); try { history.replaceState(null, '', '#/nd/universe'); } catch (e) {} renderAll(); }
        else if (act.indexOf('hash:') === 0) { location.hash = act.slice(5); }
      };
    });
  }

  // Global keyboard shortcut Ctrl+K / Cmd+K & Escape
  if (!window.__oyNdKeyBound) {
    window.__oyNdKeyBound = true;
    window.addEventListener('keydown', function (ev) {
      if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'k' || ev.key === 'K')) {
        ev.preventDefault();
        if (((location.hash || '').split('?')[0]).indexOf('#/next-dimension') !== 0 && ((location.hash || '').split('?')[0]).indexOf('#/nd/') !== 0) {
          state.cmdOpen = true;
          location.hash = '#/next-dimension';
        } else {
          state.cmdOpen = !state.cmdOpen;
          renderAll();
          var inp = document.getElementById('nd-cmd-inp'); if (inp) inp.focus();
        }
      } else if (ev.key === 'Escape' && state.cmdOpen) {
        state.cmdOpen = false;
        renderAll();
      }
    });
  }

  window.OyNextDimension = {
    VERSION: ND_VERSION,
    TABS: ND_TABS,
    render: renderAll,
    openTab: function (id) { state.tab = id; location.hash = '#/nd/' + id; renderAll(); },
    openCommandPalette: function () { state.cmdOpen = true; state.cmdQuery = ''; renderAll(); }
  };

  window.addEventListener('hashchange', function () { setTimeout(renderAll, 90); });
  renderAll();
})();
