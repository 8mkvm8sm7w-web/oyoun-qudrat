/* OYOUN v10.1.0 — NEXT-GENERATION INTELLIGENCE UI (#/intelligence)
 * Summary-first, progressive disclosure, RTL, Dark & Light mode, Desktop & Mobile.
 * Palette: Midnight Navy #101B32, Royal Gold #D6AE63, Deep Slate #202D47, Soft Cloud #EAF0F8.
 */
(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function getAttempts() {
    if (window.OyAnalytics && window.OyAnalytics.getAttempts) return window.OyAnalytics.getAttempts(0);
    try { return JSON.parse(localStorage.getItem('qv2.history') || '[]'); } catch (e) { return []; }
  }

  function getSrs() {
    try { return JSON.parse(localStorage.getItem('qv2.srs') || '{}'); } catch (e) { return {}; }
  }

  function getPlanCfg() {
    try {
      var p = JSON.parse(localStorage.getItem('qv2.adaptivePlan') || 'null');
      return (p && p.config) || {};
    } catch (e) { return {}; }
  }

  /* Native SVG: ICC Curve (1PL / 2PL / 3PL) */
  function renderIccSvg(icc) {
    var W = 560, H = 200, pL = 42, pR = 16, pT = 18, pB = 30;
    var pw = W - pL - pR, ph = H - pT - pB;
    function xOf(th) { return pL + ((th + 3) / 6) * pw; }
    function yOf(p) { return pT + (1 - p) * ph; }
    function poly(key, color, dash) {
      var pts = icc.points.map(function (pt) { return xOf(pt.theta).toFixed(1) + ',' + yOf(pt[key]).toFixed(1); }).join(' ');
      return '<polyline fill="none" stroke="' + color + '" stroke-width="2.4"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + ' points="' + pts + '"/>';
    }
    var out = ['<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="منحنى خصائص السؤال ICC">'];
    out.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="12" fill="#101B32"/>');
    [0, 0.25, 0.5, 0.75, 1].forEach(function (v) {
      var y = yOf(v);
      out.push('<line x1="' + pL + '" y1="' + y.toFixed(1) + '" x2="' + (W - pR) + '" y2="' + y.toFixed(1) + '" stroke="rgba(234,240,248,0.12)" stroke-width="1"/>');
      out.push('<text x="' + (pL - 6) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end" fill="#9fb0c9" font-size="10">' + Math.round(v * 100) + '%</text>');
    });
    [-3, -2, -1, 0, 1, 2, 3].forEach(function (th) {
      var x = xOf(th);
      out.push('<text x="' + x.toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" fill="#9fb0c9" font-size="10">θ=' + th + '</text>');
    });
    out.push(poly('p_1pl', '#94a3b8', '4 3'));
    out.push(poly('p_2pl', '#38bdf8', ''));
    out.push(poly('p_3pl', '#D6AE63', ''));
    out.push('<text x="' + (W - 18) + '" y="14" text-anchor="end" fill="#D6AE63" font-size="10" font-weight="700">3PL (ذهبي) · 2PL (أزرق) · 1PL (متقطع)</text>');
    out.push('</svg>');
    return out.join('');
  }

  /* Native SVG: TIF Curve */
  function renderTifSvg(tifPts) {
    var W = 560, H = 200, pL = 42, pR = 16, pT = 22, pB = 30;
    var pw = W - pL - pR, ph = H - pT - pB;
    var maxI = 1;
    tifPts.forEach(function (pt) { if (pt.tif > maxI) maxI = pt.tif; });
    function xOf(th) { return pL + ((th + 2.5) / 5) * pw; }
    function yOf(v) { return pT + (1 - v / maxI) * ph; }
    var pts = tifPts.map(function (pt) { return xOf(pt.theta).toFixed(1) + ',' + yOf(pt.tif).toFixed(1); }).join(' ');
    var area = xOf(tifPts[0].theta).toFixed(1) + ',' + (pT + ph) + ' ' + pts + ' ' + xOf(tifPts[tifPts.length - 1].theta).toFixed(1) + ',' + (pT + ph);
    var out = ['<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="دالة معلومات الاختبار TIF">'];
    out.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="12" fill="#101B32"/>');
    out.push('<polygon points="' + area + '" fill="#D6AE63" fill-opacity="0.18"/>');
    out.push('<polyline fill="none" stroke="#D6AE63" stroke-width="2.6" points="' + pts + '"/>');
    tifPts.forEach(function (pt, idx) {
      if (idx % 2 === 0) {
        out.push('<text x="' + xOf(pt.theta).toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" fill="#9fb0c9" font-size="10">θ=' + pt.theta + '</text>');
      }
    });
    out.push('<text x="' + (W - 18) + '" y="15" text-anchor="end" fill="#EAF0F8" font-size="10" font-weight="700">ذروة معلومات الاختبار: ' + maxI.toFixed(1) + '</text>');
    out.push('</svg>');
    return out.join('');
  }

  /* Native SVG: Ability Growth Timeline */
  function renderGrowthSvg(timeline) {
    var pts = (timeline || []).filter(function (p) { return p.sufficient; });
    if (!pts.length) return '<div class="oy98-disclaimer">أكمل محاولتين مؤهلتين (≥5 أسئلة) لرسم منحنى تطور القدرة (θ ± SE).</div>';
    var W = 560, H = 190, pL = 42, pR = 20, pT = 20, pB = 28;
    var pw = W - pL - pR, ph = H - pT - pB;
    function xOf(i) { return pts.length === 1 ? (pL + pw / 2) : (pL + (i / (pts.length - 1)) * pw); }
    function yOf(th) { return pT + ((3 - Math.max(-3, Math.min(3, th))) / 6) * ph; }
    var out = ['<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="منحنى تطور القدرة">'];
    out.push('<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="12" fill="#101B32"/>');
    [-2, 0, 2].forEach(function (v) {
      var y = yOf(v);
      out.push('<line x1="' + pL + '" y1="' + y.toFixed(1) + '" x2="' + (W - pR) + '" y2="' + y.toFixed(1) + '" stroke="rgba(234,240,248,0.14)" stroke-width="1"/>');
      out.push('<text x="' + (pL - 6) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end" fill="#9fb0c9" font-size="10">' + v + '</text>');
    });
    var linePts = pts.map(function (p, i) { return xOf(i).toFixed(1) + ',' + yOf(p.theta).toFixed(1); }).join(' ');
    if (pts.length > 1) out.push('<polyline fill="none" stroke="#D6AE63" stroke-width="2.5" points="' + linePts + '"/>');
    pts.forEach(function (p, i) {
      var x = xOf(i), y = yOf(p.theta);
      var yHi = yOf(p.theta + p.se), yLo = yOf(p.theta - p.se);
      out.push('<line x1="' + x.toFixed(1) + '" y1="' + yHi.toFixed(1) + '" x2="' + x.toFixed(1) + '" y2="' + yLo.toFixed(1) + '" stroke="#38bdf8" stroke-width="2"/>');
      out.push('<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4.5" fill="#D6AE63"/>');
      out.push('<text x="' + x.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="#9fb0c9" font-size="10">#' + p.index + '</text>');
    });
    out.push('</svg>');
    return out.join('');
  }

  /* State for #/intelligence */
  var activeTab = 'twin';
  var whatIfCfg = { dailyMinutes: 60, days: 30, focus: 'balanced', extraMocksPerWeek: 1 };
  var replanPreview = null;
  var replanNotice = '';
  var cat2DemoResult = null;
  var liveCat2 = null; // { session, currentPick, rawQ, startedItemAt, lastFeedback }

  function findRawItem(dnaItem) {
    if (!dnaItem) return null;
    var bank = dnaItem.bank === 'verbal' ? window.OYOUN_VERBAL_BANK : window.OYOUN_QUANT_BANK;
    return (Array.isArray(bank) && bank[dnaItem.raw_index]) ? bank[dnaItem.raw_index] : null;
  }

  function buildTargetedChallenges(twin) {
    var list = [];
    if (twin.due_reviews_count > 0) {
      list.push({ title: 'تحدي تثبيت الذاكرة', target: 'أنجز ' + Math.min(10, twin.due_reviews_count) + ' مراجعات FSRS عاجلة اليوم', why: 'تقليص خطر النسيان قبل تراجع الإتقان', route: '#/review' });
    }
    if (twin.recurring_errors && twin.recurring_errors.length) {
      var e0 = twin.recurring_errors[0];
      list.push({ title: 'تحدي معالجة الخطأ المتكرر', target: 'حل 5 أسئلة متدرجة في «' + e0.skill_ar + '» بدقة ≥ 80%', why: 'السبب المرصود: ' + e0.likely_cause_ar, route: '#/practice' });
    }
    if (twin.root_cause_skills && twin.root_cause_skills.length) {
      list.push({ title: 'تحدي المهارة الأساسية', target: 'جلسة تأسيس مركّزة في مهارة «' + twin.root_cause_skills[0].root_skill + '»', why: 'معالجة السبب الجذري لأكثر من مهارة مترابطة', route: '#/practice' });
    }
    if (list.length < 3) {
      list.push({ title: 'تحدي الدقة التكيفية', target: 'أكمل جلسة CAT 2.0 حية حتى استقرار الخطأ المعياري (SE)', why: 'رفع موثوقية تقدير القدرة (θ) وتغطية مهارات متنوعة', route: '#/intelligence' });
    }
    return list.slice(0, 3);
  }
  var benchmarkResult = null;
  var cachedExamAudit = null;

  function renderIntelligenceCenter() {
    if ((location.hash || '') !== '#/intelligence') return;
    var app = document.getElementById('app');
    var Core = window.OyCore;
    var Psy = window.OyPsychometrics;
    if (!app || !Core || !Psy) return;
    var state = Core.getState();
    if (!state) {
      app.innerHTML = '<div class="oy6-page"><div class="oy98-card">جاري تهيئة منظومة OYOUN Intelligence Core v10.1.0...</div></div>';
      return;
    }

    var attempts = getAttempts();
    var srsMap = getSrs();
    var planCfg = getPlanCfg();
    var twin = Core.DigitalTwin.build({ attempts: attempts, srsMap: srsMap, planConfig: planCfg }, state);
    var nextAction = Core.PlannerBridge.whatShouldIStudyNow(twin);
    var cloneRes = Core.DigitalTwin.cloneForWhatIf(twin, whatIfCfg);
    var coreStore = Core.Schema.load();

    if (!cachedExamAudit) {
      var bal40 = Psy.buildBalancedExam(state.psy, { section: 'mixed', count: 40, seed: 7711, formId: 'V10-MIXED-40' });
      cachedExamAudit = {
        form: bal40,
        audit: Core.ExamLab.auditForm(bal40, state, coreStore.exposureCounts),
        icc: Core.Psychometrics.computeICC(state.dna.list[10])
      };
    }
    if (!benchmarkResult) benchmarkResult = Core.BenchmarkLab.run(state);

    var tabs = [
      { id: 'twin', label: 'التوأم الرقمي والتخطيط' },
      { id: 'skills', label: 'ترابط المهارات والإتقان' },
      { id: 'errors', label: 'الأخطاء وتطور القدرة' },
      { id: 'cat_lab', label: 'CAT 2.0 ومختبر الجودة' },
      { id: 'benchmark', label: 'Benchmark Lab (' + benchmarkResult.passed_count + '/' + benchmarkResult.total_count + ')' }
    ];

    var bodyHtml = '';

    if (activeTab === 'twin') {
      bodyHtml =
        '<div class="oy98-card" style="margin:0 0 12px;border-color:#D6AE63">' +
          '<div class="oy98-head"><h3 class="oy98-title">🎯 ماذا أذاكر الآن؟ (What Should I Study Now?)</h3>' +
          '<span class="oy98-badge">~' + nextAction.estimated_minutes + ' دقيقة</span></div>' +
          '<div style="font-size:1.05rem;font-weight:800;margin-bottom:6px">' + esc(nextAction.title_ar) + '</div>' +
          '<p style="margin:0 0 8px;font-size:0.88rem;line-height:1.7">' + esc(nextAction.reason_ar) + '</p>' +
          '<div class="oy98-stats-strip">' + nextAction.evidence.map(function (e) { return '<span class="oy98-chip">' + esc(e) + '</span>'; }).join('') + '</div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">' +
            '<a class="oy8-btn oy8-btn-gold oy8-btn-sm" href="' + esc(nextAction.target_route) + '">ابدأ المهمة الآن ←</a>' +
            '<button type="button" class="oy8-btn oy8-btn-sm" id="oy10-preview-replan">معاينة إعادة التخطيط الذكية</button>' +
            '<button type="button" class="oy8-btn oy8-btn-sm" id="oy10-rollback-btn">تراجع لآخر نسخة محفوظة</button>' +
          '</div>' +
          (replanNotice ? '<div class="oy98-disclaimer" style="margin-top:10px">' + esc(replanNotice) + '</div>' : '') +
          (replanPreview ? (
            '<div class="oy98-card" style="margin:12px 0 0;background:rgba(214,174,99,0.08)">' +
              '<b>معاينة إعادة التخطيط قبل التطبيق:</b>' +
              '<ul style="margin:6px 0;padding-right:18px;font-size:0.86rem">' +
                replanPreview.proposed_changes.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') +
              '</ul>' +
              '<div style="font-size:0.8rem;opacity:0.85">' + esc(replanPreview.non_punitive_rule) + '</div>' +
              '<button type="button" class="oy8-btn oy8-btn-gold oy8-btn-sm" id="oy10-apply-replan" style="margin-top:8px">✓ اعتماد وتوثيق التغيير</button>' +
            '</div>'
          ) : '') +
        '</div>' +
        '<div class="oy98-grid2">' +
          '<div class="oy98-card" style="margin:0">' +
            '<h4 class="oy98-title" style="font-size:1rem;margin-bottom:8px">🧬 التوأم الرقمي للطالب (Student Digital Twin)</h4>' +
            '<div class="oy98-stats-strip">' +
              '<span class="oy98-chip">القدرة العامة θ: <b>' + (twin.theta_overall != null ? twin.theta_overall : 'غير كافٍ') + '</b></span>' +
              '<span class="oy98-chip">θ كمي: <b>' + (twin.theta_quant != null ? twin.theta_quant : '—') + '</b></span>' +
              '<span class="oy98-chip">θ لفظي: <b>' + (twin.theta_verbal != null ? twin.theta_verbal : '—') + '</b></span>' +
              '<span class="oy98-chip">SE: <b>' + (twin.se_overall != null ? twin.se_overall : '—') + '</b></span>' +
              '<span class="oy98-chip">جودة البيانات: <b>' + esc(twin.data_quality_ar) + ' (' + twin.total_answers + ' إجابة)</b></span>' +
              '<span class="oy98-chip">مراجعات عاجلة: <b>' + twin.due_reviews_count + '</b></span>' +
            '</div>' +
            '<div class="oy98-disclaimer">ℹ️ ' + esc(twin.disclaimer_ar) + '</div>' +
          '</div>' +
          '<div class="oy98-card" style="margin:0">' +
            '<h4 class="oy98-title" style="font-size:1rem;margin-bottom:8px">🧪 استنساخ افتراضي لاختبار خطة بديلة (Virtual Clone)</h4>' +
            '<div class="oy98-controls">' +
              '<label style="font-size:0.82rem">دقائق يومية: <input type="number" id="oy10-wi-min" class="oy98-input" style="width:76px" min="15" max="240" value="' + whatIfCfg.dailyMinutes + '"/></label>' +
              '<label style="font-size:0.82rem">المدة (يوم): <input type="number" id="oy10-wi-days" class="oy98-input" style="width:76px" min="7" max="180" value="' + whatIfCfg.days + '"/></label>' +
              '<select id="oy10-wi-focus" class="oy98-select">' +
                '<option value="balanced"' + (whatIfCfg.focus === 'balanced' ? ' selected' : '') + '>متوازن</option>' +
                '<option value="errors_first"' + (whatIfCfg.focus === 'errors_first' ? ' selected' : '') + '>علاج الأخطاء أولًا</option>' +
                '<option value="quant"' + (whatIfCfg.focus === 'quant' ? ' selected' : '') + '>تركيز كمي</option>' +
                '<option value="verbal"' + (whatIfCfg.focus === 'verbal' ? ' selected' : '') + '>تركيز لفظي</option>' +
              '</select>' +
            '</div>' +
            '<div class="oy98-stats-strip">' +
              '<span class="oy98-chip">θ المتوقع: <b>' + cloneRes.projected_theta + ' (Δ=' + (cloneRes.projected_delta_theta >= 0 ? '+' : '') + cloneRes.projected_delta_theta + ')</b></span>' +
              '<span class="oy98-chip">الدرجة المعيارية التجريبية المتوقعة: <b>' + cloneRes.projected_synthetic_score + '</b></span>' +
            '</div>' +
            '<div style="font-size:0.8rem;opacity:0.84">' + esc(cloneRes.confidence_band_ar) + ' — ' + esc(cloneRes.note_ar) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="oy98-card" style="margin:12px 0 0">' +
          '<h4 class="oy98-title" style="font-size:1rem;margin-bottom:8px">🏆 التحديات الموجهة (Targeted Challenges)</h4>' +
          '<div class="oy98-kpis">' +
            buildTargetedChallenges(twin).map(function (ch) {
              return '<div class="oy98-kpi"><small>' + esc(ch.title) + '</small><strong style="font-size:0.95rem">' + esc(ch.target) + '</strong><small>' + esc(ch.why) + '</small></div>';
            }).join('') +
          '</div>' +
        '</div>';
    } else if (activeTab === 'skills') {
      var mRows = twin.skills_mastery.length
        ? twin.skills_mastery.map(function (m) {
          return '<tr><td><b>' + esc(m.skill_ar) + '</b></td><td>' + m.n + '</td><td>' + m.acc + '%</td><td>' + m.difficulty_bands_covered + '</td><td>' + m.distinct_days + '</td><td>' + m.fsrs_due + '</td><td><b>' + esc(m.state_ar) + '</b></td><td>' + esc(m.explanation_ar) + '</td></tr>';
        }).join('')
        : '<tr><td colspan="8">لا توجد إجابات كافية بعد لتقييم الإتقان؛ أكمل تدريبًا لظهور حالة كل مهارة.</td></tr>';

      bodyHtml =
        '<div class="oy98-card" style="margin:0 0 12px">' +
          '<h4 class="oy98-title" style="font-size:1rem;margin-bottom:8px">✅ التحقق من الإتقان المرتبط بـ FSRS</h4>' +
          '<div class="oy98-table-wrap"><table class="oy98-table"><thead><tr><th>المهارة</th><th>الأسئلة</th><th>الدقة</th><th>الصعوبات</th><th>الأيام</th><th>FSRS مستحق</th><th>الحالة</th><th>التفسير</th></tr></thead><tbody>' + mRows + '</tbody></table></div>' +
        '</div>' +
        '<div class="oy98-card" style="margin:0">' +
          '<h4 class="oy98-title" style="font-size:1rem;margin-bottom:8px">🕸️ خريطة ترابط المهارات (Skill Dependency Graph — 14 علاقة موثقة)</h4>' +
          '<div class="oy98-table-wrap"><table class="oy98-table"><thead><tr><th>المهارة الأساسية</th><th>المهارة التابعة</th><th>نوع العلاقة</th><th>الثقة</th><th>الدليل / المبرر</th></tr></thead><tbody>' +
            Core.SkillGraph.edges.map(function (e) {
              return '<tr><td><b>' + esc(e.from) + '</b></td><td><b>' + esc(e.to) + '</b></td><td>' + esc(e.type) + '</td><td>' + esc(e.confidence) + '</td><td>' + esc(e.evidence_ar) + '</td></tr>';
            }).join('') +
          '</tbody></table></div>' +
        '</div>' +
        '<div class="oy98-card" style="margin:12px 0 0">' +
          '<h4 class="oy98-title" style="font-size:1rem;margin-bottom:8px">⏳ التنبؤ بالنسيان وأولويات المراجعة طويلة المدى (Forgetting Predictor)</h4>' +
          (twin.top_due_reviews && twin.top_due_reviews.length ? (
            '<div class="oy98-table-wrap"><table class="oy98-table"><thead><tr><th>المهارة</th><th>الأيام المنقضية</th><th>احتمالية التذكر R(t)</th><th>خطر النسيان</th><th>الأثر على الجدول</th></tr></thead><tbody>' +
            twin.top_due_reviews.map(function (r) {
              return '<tr><td><b>' + esc(r.skill_ar) + '</b></td><td>' + r.elapsed_days + ' يوم</td><td><b>' + r.retrievability_pct + '%</b></td><td>' + r.forgetting_risk_pct + '%</td><td>' + esc(r.schedule_impact_ar) + '</td></tr>';
            }).join('') +
            '</tbody></table></div>'
          ) : '<div class="oy98-disclaimer">لا توجد بطاقات FSRS معرضة للنسيان حاليًا؛ ستظهر هنا تلقائيًا مع تقدمك في المراجعات.</div>') +
        '</div>';
    } else if (activeTab === 'errors') {
      var errHtml = twin.recurring_errors.length
        ? twin.recurring_errors.map(function (d) {
          return '<div class="oy98-card" style="margin:0 0 10px">' +
            '<div class="oy98-head"><b>' + esc(d.skill_ar) + ' — ' + esc(d.likely_cause_ar) + '</b><span class="oy98-badge">الثقة: ' + esc(d.confidence_ar) + '</span></div>' +
            '<div style="font-size:0.84rem;margin-bottom:4px"><b>الخطأ:</b> ' + esc(d.error_summary) + '</div>' +
            '<div style="font-size:0.84rem;margin-bottom:4px"><b>الأدلة:</b> ' + esc(d.evidence.join(' · ')) + '</div>' +
            '<div style="font-size:0.84rem;margin-bottom:4px"><b>التدريب المقترح:</b> ' + esc(d.suggested_drill) + '</div>' +
            '<div style="font-size:0.82rem;opacity:0.85"><b>طريقة التحقق من العلاج:</b> ' + esc(d.verification_rule) + '</div>' +
          '</div>';
        }).join('')
        : '<div class="oy98-disclaimer">لا توجد أخطاء مسجلة بعد لتحليلها؛ يرفض المحرك إصدار تشخيصات دون أدلة فعلية متكررة.</div>';

      bodyHtml =
        '<div class="oy98-card" style="margin:0 0 12px">' +
          '<h4 class="oy98-title" style="font-size:1rem;margin-bottom:8px">📈 متتبع تطور القدرة (Ability Growth Tracker)</h4>' +
          '<div style="font-size:0.86rem;margin-bottom:8px"><b>الحكم الإحصائي:</b> ' + esc(twin.growth.verdict_ar) + '</div>' +
          '<div class="oy98-svg-box">' + renderGrowthSvg(twin.growth.timeline) + '</div>' +
        '</div>' +
        '<div class="oy98-card" style="margin:0">' +
          '<h4 class="oy98-title" style="font-size:1rem;margin-bottom:8px">🔍 محرك تشخيص الأخطاء (10 أسباب معتمدة)</h4>' +
          errHtml +
        '</div>';
    } else if (activeTab === 'cat_lab') {
      var aud = cachedExamAudit.audit;
      bodyHtml =
        '<div class="oy98-card" style="margin:0 0 12px">' +
          '<div class="oy98-head"><h4 class="oy98-title" style="font-size:1rem;margin:0">⚡ الاختبار التكيفي CAT 2.0 (معلومات + تغطية + مراقبة تعرض + قواعد توقف)</h4>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="oy8-btn oy8-btn-gold oy8-btn-sm" id="oy10-start-live-cat2">ابدأ اختبار CAT 2.0 تفاعلي حي</button>' +
          '<button type="button" class="oy8-btn oy8-btn-sm" id="oy10-run-cat2">محاكاة جلسة آلية</button></div></div>' +
          (liveCat2 ? (function () {
            var ls = liveCat2.session;
            if (ls.stopped || !liveCat2.currentPick || !liveCat2.rawQ) {
              var okC = ls.responses.filter(function (x) { return x.ok; }).length;
              return '<div class="oy98-card" style="margin:10px 0;border-color:#D6AE63">' +
                '<b>✓ انتهت جلسة CAT 2.0 الحية</b> — الدرجة: ' + okC + '/' + ls.responses.length +
                ' · القدرة المقدرة: <b>θ=' + ls.theta + ' (SE=' + ls.se + ')</b> · المهارات: ' + Object.keys(ls.skillCounts).length +
                '<div style="font-size:0.82rem;margin-top:4px">سبب التوقف: ' + esc(ls.stopReason || 'اكتملت الجلسة') + '</div></div>';
            }
            var it = liveCat2.currentPick.item;
            var rq = liveCat2.rawQ;
            var optsHtml = (rq.options || []).map(function (op, idx) {
              return '<button type="button" class="oy8-btn oy8-btn-sm oy10-cat2-opt" data-idx="' + idx + '" style="text-align:right;justify-content:flex-start">' + esc(String(idx + 1) + '. ' + op) + '</button>';
            }).join('');
            return '<div class="oy98-card" id="oy10-live-cat2-box" style="margin:10px 0;border-color:#D6AE63">' +
              '<div class="oy98-stats-strip" style="margin-top:0">' +
                '<span class="oy98-chip">سؤال رقم: <b>' + (ls.responses.length + 1) + ' / ' + ls.maxItems + '</b></span>' +
                '<span class="oy98-chip">θ الحالي: <b>' + ls.theta + ' (SE=' + ls.se + ')</b></span>' +
                '<span class="oy98-chip">المهارة: <b>' + esc(it.skill_ar + ' · ' + it.subskill_ar) + '</b></span>' +
                '<span class="oy98-chip">الصعوبة: <b>' + esc(it.difficulty_tier_ar) + ' (info=' + liveCat2.currentPick.rationale.info + ')</b></span>' +
              '</div>' +
              (liveCat2.lastFeedback ? '<div style="font-size:0.82rem;margin-bottom:8px;color:#D6AE63">' + esc(liveCat2.lastFeedback) + '</div>' : '') +
              '<div style="font-size:0.96rem;font-weight:700;line-height:1.75;margin-bottom:10px">' + esc(rq.q) + '</div>' +
              '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px">' + optsHtml + '</div>' +
            '</div>';
          })() : '') +
          (cat2DemoResult ? (
            '<div class="oy98-stats-strip">' +
              '<span class="oy98-chip">الأسئلة المختارة: <b>' + cat2DemoResult.responses.length + '</b></span>' +
              '<span class="oy98-chip">المهارات المغطاة: <b>' + Object.keys(cat2DemoResult.skillCounts).length + ' مهارة</b></span>' +
              '<span class="oy98-chip">القدرة المقدرة: <b>θ=' + cat2DemoResult.theta + ' (SE=' + cat2DemoResult.se + ')</b></span>' +
              '<span class="oy98-chip">سبب التوقف: <b>' + esc(cat2DemoResult.stopReason) + '</b></span>' +
            '</div>'
          ) : '<p style="font-size:0.85rem;margin:6px 0 0;opacity:0.85">اضغط لتشغيل محاكاة حية لقرارات CAT 2.0 في اختيار السؤال التالي والتوقف التلقائي عند استقرار الخطأ المعياري.</p>') +
        '</div>' +
        '<div class="oy98-card" style="margin:0 0 12px">' +
          '<div class="oy98-head"><h4 class="oy98-title" style="font-size:1rem;margin:0">🔬 مختبر جودة الاختبارات (Exam Quality Lab — ' + esc(aud.form_id) + ')</h4>' +
          '<span class="oy98-badge">مؤشر الجودة: ' + aud.quality_index + '/100 (' + esc(aud.grade_ar) + ')</span></div>' +
          '<div class="oy98-kpis">' +
            aud.components.map(function (c) {
              return '<div class="oy98-kpi"><small>' + esc(c.ar) + '</small><strong>' + c.score + ' / ' + c.max + '</strong><small>' + esc(c.detail) + '</small></div>';
            }).join('') +
          '</div>' +
          '<div class="oy98-disclaimer">ℹ️ ' + esc(aud.equating_caveat_ar) + '</div>' +
        '</div>' +
        '<div class="oy98-grid2">' +
          '<div class="oy98-card" style="margin:0"><h4 class="oy98-title" style="font-size:0.95rem;margin-bottom:6px">دالة معلومات الاختبار TIF(θ)</h4><div class="oy98-svg-box">' + renderTifSvg(aud.tif_curve) + '</div></div>' +
          '<div class="oy98-card" style="margin:0"><h4 class="oy98-title" style="font-size:0.95rem;margin-bottom:6px">منحنى خصائص السؤال ICC(θ) — ' + esc(cachedExamAudit.icc.item_id) + '</h4><div class="oy98-svg-box">' + renderIccSvg(cachedExamAudit.icc) + '</div></div>' +
        '</div>';
    } else if (activeTab === 'benchmark') {
      bodyHtml =
        '<div class="oy98-card" style="margin:0">' +
          '<div class="oy98-head"><h4 class="oy98-title" style="font-size:1rem;margin:0">🛡️ مختبر المرجعية وضمان الجودة (OYOUN Benchmark Lab)</h4>' +
          '<button type="button" class="oy8-btn oy8-btn-gold oy8-btn-sm" id="oy10-rerun-bench">إعادة تشغيل الاختبارات المرجعية</button></div>' +
          '<div class="oy98-stats-strip">' +
            '<span class="oy98-chip">الحكم العام: <b>' + esc(benchmarkResult.overall_verdict_ar) + '</b></span>' +
            '<span class="oy98-chip">المقارنة مقابل: <b>v' + esc(benchmarkResult.baseline_version) + '</b></span>' +
            '<span class="oy98-chip">زمن التنفيذ: <b>' + benchmarkResult.runtime_ms + ' ms</b></span>' +
          '</div>' +
          '<div class="oy98-table-wrap"><table class="oy98-table"><thead><tr><th>الاختبار</th><th>الحالة</th><th>النتيجة المقاسة</th><th>مقابل خط الأساس</th></tr></thead><tbody>' +
            benchmarkResult.checks.map(function (c) {
              return '<tr><td><b>' + esc(c.name_ar) + '</b></td><td>' + (c.passed ? '✓ PASS' : '✗ FAIL') + '</td><td><code>' + esc(c.metric) + '</code></td><td>' + esc(c.vs_baseline) + '</td></tr>';
            }).join('') +
          '</tbody></table></div>' +
        '</div>';
    }

    app.innerHTML =
      '<div class="oy6-page" id="oy10-intel-center" style="padding-bottom:96px">' +
        '<div class="oy98-card">' +
          '<div class="oy98-head">' +
            '<div><h2 class="oy98-title" style="font-size:1.3rem">🧠 مركز OYOUN للذكاء التعليمي والقياس — v10.1.0</h2>' +
            '<div style="font-size:0.84rem;opacity:0.82;margin-top:4px">طبقة موحّدة (Schema ' + Core.SCHEMA_VERSION + ') تربط بصمة السؤال، القياس النفسي، الأخطاء، الإتقان، CAT 2.0، والتوأم الرقمي</div></div>' +
            '<a class="oy8-btn oy8-btn-sm" href="#/psychometrics">لوحة القياس النفسي</a>' +
          '</div>' +
          '<div class="oy98-tabs">' +
            tabs.map(function (t) {
              return '<button type="button" class="oy98-tab' + (activeTab === t.id ? ' active' : '') + '" data-v10tab="' + t.id + '">' + esc(t.label) + '</button>';
            }).join('') +
          '</div>' +
          bodyHtml +
        '</div>' +
      '</div>';

    app.querySelectorAll('[data-v10tab]').forEach(function (btn) {
      btn.onclick = function () { activeTab = btn.getAttribute('data-v10tab'); renderIntelligenceCenter(); };
    });
    var minEl = document.getElementById('oy10-wi-min');
    var daysEl = document.getElementById('oy10-wi-days');
    var focEl = document.getElementById('oy10-wi-focus');
    if (minEl) minEl.onchange = function () { whatIfCfg.dailyMinutes = Number(minEl.value) || 60; renderIntelligenceCenter(); };
    if (daysEl) daysEl.onchange = function () { whatIfCfg.days = Number(daysEl.value) || 30; renderIntelligenceCenter(); };
    if (focEl) focEl.onchange = function () { whatIfCfg.focus = focEl.value; renderIntelligenceCenter(); };

    var prevBtn = document.getElementById('oy10-preview-replan');
    if (prevBtn) prevBtn.onclick = function () { replanPreview = Core.PlannerBridge.previewSmartReplan(twin, planCfg); replanNotice = ''; renderIntelligenceCenter(); };
    var appBtn = document.getElementById('oy10-apply-replan');
    if (appBtn) appBtn.onclick = function () {
      var res = Core.PlannerBridge.applySmartReplan(replanPreview);
      replanPreview = null;
      replanNotice = '✓ تم اعتماد تحديث التخطيط وتوثيق السبب في سجل الخطة (عدد التحديثات المسجلة: ' + res.logCount + '). يمكنك التراجع في أي وقت.';
      renderIntelligenceCenter();
    };
    var rbBtn = document.getElementById('oy10-rollback-btn');
    if (rbBtn) rbBtn.onclick = function () {
      var r = Core.Schema.restoreRollbackSnapshot();
      replanNotice = r.ok ? '✓ تمت الاستعادة الآمنة لآخر لقطة محفوظة.' : 'لا توجد لقطة تراجع سابقة بعد.';
      renderIntelligenceCenter();
    };
    var liveStartBtn = document.getElementById('oy10-start-live-cat2');
    if (liveStartBtn) liveStartBtn.onclick = function () {
      var stStore = Core.Schema.load();
      var sess = Core.CAT2.createSession({ section: 'mixed', minItems: 6, maxItems: 12, targetSE: 0.34 });
      var pk = Core.CAT2.selectNext(sess, state, stStore.exposureCounts);
      liveCat2 = pk ? { session: sess, currentPick: pk, rawQ: findRawItem(pk.item), startedItemAt: Date.now(), lastFeedback: '' } : null;
      renderIntelligenceCenter();
    };
    app.querySelectorAll('.oy10-cat2-opt').forEach(function (btn) {
      btn.onclick = function () {
        if (!liveCat2 || !liveCat2.rawQ || !liveCat2.currentPick) return;
        var idx = Number(btn.getAttribute('data-idx'));
        var ok = idx === liveCat2.rawQ.a;
        var ms = Math.max(1000, Date.now() - liveCat2.startedItemAt);
        var item = liveCat2.currentPick.item;
        Core.CAT2.recordAnswer(liveCat2.session, item, ok, ms, state);
        if (Psy && Psy.recordRealResponse) Psy.recordRealResponse(item.id, ok, ms);
        var stStore = Core.Schema.load();
        stStore.exposureCounts[item.id] = (stStore.exposureCounts[item.id] || 0) + 1;
        Core.Schema.save(stStore);
        var fb = ok ? ('✓ إجابة صحيحة في ' + Math.round(ms / 1000) + 'ث — تم تحديث θ إلى ' + liveCat2.session.theta) : ('✕ إجابة غير صحيحة — تم تعديل الصعوبة وتحديث θ إلى ' + liveCat2.session.theta);
        if (liveCat2.session.stopped) {
          liveCat2.currentPick = null;
          liveCat2.rawQ = null;
          liveCat2.lastFeedback = fb;
        } else {
          var nextPk = Core.CAT2.selectNext(liveCat2.session, state, stStore.exposureCounts);
          liveCat2.currentPick = nextPk;
          liveCat2.rawQ = nextPk ? findRawItem(nextPk.item) : null;
          liveCat2.startedItemAt = Date.now();
          liveCat2.lastFeedback = fb;
        }
        renderIntelligenceCenter();
      };
    });
    var catBtn = document.getElementById('oy10-run-cat2');
    if (catBtn) catBtn.onclick = function () {
      var sess = Core.CAT2.createSession({ section: 'mixed', minItems: 10, maxItems: 20, targetSE: 0.34 });
      var exp = {};
      while (!sess.stopped) {
        var pk = Core.CAT2.selectNext(sess, state, exp);
        if (!pk) break;
        exp[pk.item.id] = (exp[pk.item.id] || 0) + 1;
        var pOk = 0.22 + 0.78 / (1 + Math.exp(-1.7 * pk.item.a_content * (0.55 - pk.item.b_sim)));
        Core.CAT2.recordAnswer(sess, pk.item, pOk >= 0.5, 38000, state);
      }
      cat2DemoResult = sess;
      renderIntelligenceCenter();
    };
    var benchBtn = document.getElementById('oy10-rerun-bench');
    if (benchBtn) benchBtn.onclick = function () { benchmarkResult = Core.BenchmarkLab.run(state); renderIntelligenceCenter(); };
  }

  /* Quick entry card in #/about, #/settings, and #/plan */
  function mountQuickEntry() {
    var h = location.hash || '';
    if (h !== '#/about' && h !== '#/settings' && h !== '#/plan' && h !== '#/plan7') return;
    if (document.getElementById('oy10-entry-card')) return;
    var host = document.getElementById('oyp-dashboard') || document.querySelector('#app .oyp-wrap') || document.querySelector('#app .oy6-page') || document.getElementById('app');
    if (!host) return;
    var card = document.createElement('section');
    card.id = 'oy10-entry-card';
    card.className = 'oy98-card';
    card.innerHTML =
      '<div class="oy98-head">' +
        '<h3 class="oy98-title">🧠 مركز الذكاء المتكامل — OYOUN v10.1.0</h3>' +
        '<span class="oy98-badge">Intelligence Core</span>' +
      '</div>' +
      '<p style="margin:0 0 10px;font-size:0.86rem;line-height:1.7">التوأم الرقمي، «ماذا أذاكر الآن؟»، تشخيص الأخطاء الـ 10، خريطة ترابط المهارات، التحقق من الإتقان، CAT 2.0، مختبر الجودة، وBenchmark Lab.</p>' +
      '<a class="oy8-btn oy8-btn-gold oy8-btn-sm" href="#/intelligence">فتح مركز الذكاء المتكامل ←</a>';
    host.appendChild(card);
  }

  function tick() {
    try {
      if ((location.hash || '') === '#/intelligence') renderIntelligenceCenter();
      else mountQuickEntry();
    } catch (e) {}
  }

  window.addEventListener('hashchange', function () { setTimeout(tick, 140); setTimeout(tick, 480); });
  var appEl = document.getElementById('app');
  if (appEl && typeof MutationObserver !== 'undefined') {
    var tm = null;
    new MutationObserver(function () {
      if ((location.hash || '') === '#/intelligence') return;
      clearTimeout(tm);
      tm = setTimeout(tick, 160);
    }).observe(appEl, { childList: true });
  }
  setTimeout(tick, 500);
})();
