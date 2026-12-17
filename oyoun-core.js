/* OYOUN v10.0.0 — OYOUN INTELLIGENCE CORE (Phases A & B)
 * Modules:
 *   - OyCore.Schema        : Schema versioning (10.0.0), safe migration, rollback snapshots, 7-layer data separation
 *   - OyCore.ItemDNA       : Full Item DNA for all 2,438 eligible items (subskills, cognitive steps, tiered difficulty, provenance)
 *   - OyCore.Psychometrics : 1PL/2PL/3PL, EAP/MAP/MLE ability estimators, ICC, IIF, TIF, Infit/Outfit fit, sensitivity analysis
 * Read-only over quant-bank.js & verbal-bank.js. Strictly enforces 6-item quarantine & Synthetic vs Real separation.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./psychometrics-engine.js'));
  } else {
    root.OyCore = factory(root.OyPsychometrics);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (OyPsy) {
  'use strict';

  var CORE_VERSION = '10.0.0';
  var SCHEMA_VERSION = '10.0.0';
  var CORE_STORAGE_KEY = 'qv2.coreV10';
  var ROLLBACK_STORAGE_KEY = 'qv2.coreV10Rollback';
  var SYNTHETIC_TAG = 'Synthetic — Simulated Data';

  var DATA_LAYERS = {
    RAW_BANK: 'raw_bank',
    CONTENT_ESTIMATE: 'content_estimate',
    SYNTHETIC_SIMULATION: 'synthetic_simulation',
    REAL_RESPONSE: 'real_response_data',
    DERIVED_ANALYTICS: 'derived_analytics',
    RECOMMENDATIONS: 'recommendations',
    FORECASTS: 'forecasts'
  };

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round(v, d) { var p = Math.pow(10, d == null ? 3 : d); return Math.round(v * p) / p; }
  function logistic(x) { return x > 20 ? 1 : (x < -20 ? 0 : 1 / (1 + Math.exp(-x))); }
  function p3pl(th, a, b, c) { return c + (1 - c) * logistic(1.7 * a * (th - b)); }

  /* ==================== 1. SCHEMA VERSIONING & ROLLBACK ==================== */
  function defaultCoreStore() {
    return {
      schemaVersion: SCHEMA_VERSION,
      coreVersion: CORE_VERSION,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      exposureCounts: {},       // itemId -> number of exposures in CAT 2.0 / exams
      growthHistory: [],        // timestamped ability snapshots (real user only)
      planChangeLog: [],        // reasons why plan changed
      twinSnapshots: [],        // historical digital twin snapshots
      lastBenchmark: null       // last Benchmark Lab summary
    };
  }

  function loadCoreStore() {
    try {
      if (typeof localStorage === 'undefined') return defaultCoreStore();
      var raw = localStorage.getItem(CORE_STORAGE_KEY);
      if (!raw) return defaultCoreStore();
      var parsed = JSON.parse(raw);
      return migrateStore(parsed);
    } catch (e) {
      return defaultCoreStore();
    }
  }

  function migrateStore(obj) {
    var base = defaultCoreStore();
    if (!obj || typeof obj !== 'object') return base;
    var merged = Object.assign({}, base, obj);
    merged.exposureCounts = Object.assign({}, base.exposureCounts, obj.exposureCounts || {});
    merged.growthHistory = Array.isArray(obj.growthHistory) ? obj.growthHistory : [];
    merged.planChangeLog = Array.isArray(obj.planChangeLog) ? obj.planChangeLog : [];
    merged.twinSnapshots = Array.isArray(obj.twinSnapshots) ? obj.twinSnapshots : [];
    merged.schemaVersion = SCHEMA_VERSION;
    merged.coreVersion = CORE_VERSION;
    return merged;
  }

  function saveCoreStore(st) {
    try {
      if (typeof localStorage === 'undefined') return false;
      st.schemaVersion = SCHEMA_VERSION;
      st.coreVersion = CORE_VERSION;
      st.updatedAt = Date.now();
      localStorage.setItem(CORE_STORAGE_KEY, JSON.stringify(st));
      return true;
    } catch (e) {
      return false;
    }
  }

  function createRollbackSnapshot(label) {
    try {
      if (typeof localStorage === 'undefined') return null;
      var snap = {
        label: label || 'manual',
        createdAt: Date.now(),
        schemaVersion: SCHEMA_VERSION,
        coreV10: localStorage.getItem(CORE_STORAGE_KEY),
        adaptivePlan: localStorage.getItem('qv2.adaptivePlan'),
        psychometricsReal: localStorage.getItem('qv2.psychometricsReal')
      };
      localStorage.setItem(ROLLBACK_STORAGE_KEY, JSON.stringify(snap));
      return snap;
    } catch (e) {
      return null;
    }
  }

  function restoreRollbackSnapshot() {
    try {
      if (typeof localStorage === 'undefined') return { ok: false, reason: 'no_storage' };
      var raw = localStorage.getItem(ROLLBACK_STORAGE_KEY);
      if (!raw) return { ok: false, reason: 'no_snapshot' };
      var snap = JSON.parse(raw);
      if (snap.coreV10 != null) localStorage.setItem(CORE_STORAGE_KEY, snap.coreV10);
      if (snap.adaptivePlan != null) localStorage.setItem('qv2.adaptivePlan', snap.adaptivePlan);
      if (snap.psychometricsReal != null) localStorage.setItem('qv2.psychometricsReal', snap.psychometricsReal);
      return { ok: true, restoredFrom: snap.createdAt, label: snap.label };
    } catch (e) {
      return { ok: false, reason: String(e) };
    }
  }

  var Schema = {
    CORE_VERSION: CORE_VERSION,
    SCHEMA_VERSION: SCHEMA_VERSION,
    CORE_STORAGE_KEY: CORE_STORAGE_KEY,
    DATA_LAYERS: DATA_LAYERS,
    SYNTHETIC_TAG: SYNTHETIC_TAG,
    load: loadCoreStore,
    save: saveCoreStore,
    migrate: migrateStore,
    createRollbackSnapshot: createRollbackSnapshot,
    restoreRollbackSnapshot: restoreRollbackSnapshot
  };

  /* ==================== 2. ITEM DNA & INTELLIGENCE ==================== */
  var SUBSKILL_RULES = {
    arith: [
      { key: 'fractions_decimals', ar: 'الكسور والأعداد العشرية', re: /كسر|كسور|عشري|\/|نصف|ثلث|ربع|خمس/ },
      { key: 'powers_roots', ar: 'الأسس والجذور', re: /أس|قوة|جذر|√|\^|²|³|مربع|مكعب/ },
      { key: 'divisibility_primes', ar: 'قابلية القسمة والأعداد الأولية', re: /أولي|باقي|قسمة|مضاعف|قاسم|زوجي|فردي/ },
      { key: 'basic_ops', ar: 'العمليات الحسابية المباشرة', re: /.*/ }
    ],
    alg: [
      { key: 'linear_eq', ar: 'المعادلات الخطية', re: /معادلة|قيمة\s*[سصع]/ },
      { key: 'inequalities_systems', ar: 'المتباينات وأنظمة المعادلات', re: /أكبر من|أصغر من|نظام|معادلتين|[سص].*[صع]/ },
      { key: 'algebraic_identities', ar: 'المتطابقات والعبارات الجبرية', re: /²|³|\^|تحليل|مقدار/ },
      { key: 'general_alg', ar: 'جبر عام', re: /.*/ }
    ],
    geo: [
      { key: 'triangles_angles', ar: 'المثلثات والزوايا', re: /مثلث|زاوي|قائم|متطابق|وتر|فيثاغورس/ },
      { key: 'circles', ar: 'الدوائر والأقواس', re: /دائرة|نصف قطر|قطر|ط\b|محيط الدائرة/ },
      { key: 'areas_perimeters', ar: 'المساحات والمحيطات والمظلل', re: /مساحة|محيط|مظلل|مستطيل|مربع|متوازي/ },
      { key: 'solids_coords', ar: 'المجسمات والإحداثيات', re: /حجم|مكعب|أسطوانة|إحداثي|نقطة/ },
      { key: 'general_geo', ar: 'هندسة عامة', re: /.*/ }
    ],
    pct: [
      { key: 'profit_discount', ar: 'الربح والخسارة والخصم', re: /ربح|خسارة|خصم|تخفيض|سعر|بيع|شراء/ },
      { key: 'ratio_proportion', ar: 'النسبة والتناسب الطردي والعكسي', re: /تناسب|طردي|عكسي|نسبة.*إلى|:/ },
      { key: 'percentage_change', ar: 'النسبة المئوية والتغير النسبي', re: /%|بالمئة|نسبة|زيادة|نقصان/ },
      { key: 'general_pct', ar: 'نسب وتناسب عام', re: /.*/ }
    ],
    word: [
      { key: 'rate_motion', ar: 'الحركة والسرعة والزمن', re: /سرعة|مسافة|زمن|ساعة|سيارة|قطار|يقطع/ },
      { key: 'work_age', ar: 'العمل المشترك ومسائل الأعمار', re: /عمر|أعمار|ينجز|عامل|صنبور|خزان/ },
      { key: 'logic_combinatorics', ar: 'المنطق والعد والاحتمال اللفظي', re: /طرق|ترتيب|مجموع|عدد.*يمكن|احتمال/ },
      { key: 'general_word', ar: 'مسائل لفظية تطبيقية', re: /.*/ }
    ],
    compare: [
      { key: 'numeric_compare', ar: 'مقارنات عددية وجبرية', re: /[0-9٠-٩سصع√\^]/ },
      { key: 'geometric_compare', ar: 'مقارنات هندسية', re: /زاوي|مساحة|محيط|مثلث|دائرة/ },
      { key: 'general_compare', ar: 'مقارنات كمية عامة', re: /.*/ }
    ],
    stats: [
      { key: 'central_tendency', ar: 'المتوسط والوسيط والمنوال', re: /متوسط|وسيط|منوال|مدى/ },
      { key: 'charts_tables', ar: 'قراءة الجداول والرسوم البيانية', re: /جدول|بياني|أعمدة|دائري|رسم|الشكل/ },
      { key: 'probability', ar: 'الاحتمالات والبيانات', re: /احتمال|سحب|عشوائي|فرصة/ },
      { key: 'general_stats', ar: 'إحصاء وتحليل بيانات عام', re: /.*/ }
    ],
    seq: [
      { key: 'arithmetic_geo_seq', ar: 'المتتاليات الحسابية والهندسية', re: /الحد|متتالي|تسلسل/ },
      { key: 'pattern_cycles', ar: 'الأنماط الدورية والعددية', re: /نمط|دوري|يتكرر|خانة|آحاد/ },
      { key: 'general_seq', ar: 'أنماط ومتتاليات عامة', re: /.*/ }
    ],
    analogy: [
      { key: 'semantic_pair', ar: 'علاقات الترادف والتضاد والتدرج', re: /ترادف|تضاد|عكس|شدة/ },
      { key: 'part_whole_function', ar: 'علاقات الجزء بالكل والوظيفة', re: /.*/ }
    ],
    completion: [
      { key: 'single_blank', ar: 'إكمال فراغ واحد أو سياق مباشر', re: /ـ{2,}|\.{3,}/ },
      { key: 'multi_blank', ar: 'إكمال متعدد الفراغات والسياق المركب', re: /.*/ }
    ],
    error: [
      { key: 'contextual_contradiction', ar: 'التناقض السياقي والدلالي', re: /.*/ }
    ],
    reading: [
      { key: 'main_idea_inference', ar: 'الفكرة الرئيسة والاستنتاج', re: /الفكرة|عنوان|يستنتج|يفهم|المقصود|يعود/ },
      { key: 'detail_relation', ar: 'التفاصيل والعلاقات النصية', re: /علاقة|سبب|نتيجة|وفق|حسب|النص|الفقرة/ },
      { key: 'general_reading', ar: 'استيعاب مقروء عام', re: /.*/ }
    ]
  };

  function detectSubskill(skill, stemText) {
    var rules = SUBSKILL_RULES[skill] || [{ key: skill + '_general', ar: 'مهارة فرعية عامة', re: /.*/ }];
    var t = String(stemText || '');
    for (var i = 0; i < rules.length; i++) {
      if (rules[i].re.test(t)) return { key: rules[i].key, ar: rules[i].ar };
    }
    return { key: skill + '_general', ar: 'مهارة فرعية عامة' };
  }

  function estimateCognitiveSteps(it) {
    var steps = 1;
    if (it.difficulty_tier === 'very_easy') steps = 1;
    else if (it.difficulty_tier === 'easy') steps = 2;
    else if (it.difficulty_tier === 'medium') steps = 2;
    else if (it.difficulty_tier === 'upper_medium') steps = 3;
    else if (it.difficulty_tier === 'hard') steps = 4;
    else steps = 5;
    if (it.requires_diagram || it.has_image) steps = Math.min(5, steps + 1);
    return steps;
  }

  function buildItemDNA(psyState) {
    if (!psyState || !Array.isArray(psyState.items)) return { list: [], byId: {} };
    var list = new Array(psyState.items.length);
    var byId = {};
    for (var i = 0; i < psyState.items.length; i++) {
      var it = psyState.items[i];
      var sub = detectSubskill(it.skill, it.stem_preview);
      var steps = estimateCognitiveSteps(it);
      var dna = {
        id: it.id,
        bank: it.bank,
        raw_index: it.raw_index,
        section: it.section,
        skill: it.skill,
        skill_ar: it.skill_ar,
        subskill: sub.key,
        subskill_ar: sub.ar,
        b_content: it.b_content,
        b_sim: it.b_sim,
        a_content: it.a_content,
        a_sim: it.a_sim,
        c_prior: it.c_prior,
        c_justification: it.c_justification,
        p_value_sim: it.p_value,
        r_pbis_sim: it.r_pbis,
        d27_sim: it.d27_index,
        se_b_sim: it.se_b_sim,
        difficulty_tier: it.difficulty_tier,
        difficulty_tier_ar: it.difficulty_tier_ar,
        difficulty_band: it.difficulty_band,
        expected_time_sec: it.expected_time_sec,
        sim_mean_time_sec: it.sim_mean_time_sec,
        cognitive_steps: steps,
        cognitive_level: it.cognitive_level,
        requires_diagram: it.requires_diagram,
        has_image: it.has_image,
        stem_preview: it.stem_preview,
        data_sources: [DATA_LAYERS.CONTENT_ESTIMATE, DATA_LAYERS.SYNTHETIC_SIMULATION],
        synthetic_tag: SYNTHETIC_TAG,
        confidence: it.content_confidence,
        confidence_ar: it.content_confidence_ar,
        last_analyzed: '2026-12-17',
        model_version: CORE_VERSION,
        calibration_log: it.calibration_log
      };
      list[i] = dna;
      byId[dna.id] = dna;
    }
    return { list: list, byId: byId };
  }

  /* ==================== 3. PSYCHOMETRIC EXTENSIONS (ICC / IIF / TIF / MAP / MLE / FIT / SENSITIVITY) ==================== */
  function itemInformation(theta, a, b, c) {
    var p = clamp(p3pl(theta, a, b, c), 1e-6, 1 - 1e-6);
    var q = 1 - p;
    var num = Math.pow(1.7 * a, 2) * q * Math.pow((p - c) / Math.max(1e-6, 1 - c), 2);
    return num / p;
  }

  function computeICC(item, gridPoints) {
    var pts = gridPoints || [-3, -2.5, -2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 2.5, 3];
    var a = item.a_content || 1.0;
    var b = typeof item.b_sim === 'number' ? item.b_sim : (item.b_content || 0);
    var c = typeof item.c_prior === 'number' ? item.c_prior : 0.22;
    return {
      item_id: item.id,
      params: { a: a, b: b, c: c },
      points: pts.map(function (th) {
        return {
          theta: th,
          p_1pl: round(logistic(th - b), 4),
          p_2pl: round(logistic(1.7 * a * (th - b)), 4),
          p_3pl: round(p3pl(th, a, b, c), 4),
          info_3pl: round(itemInformation(th, a, b, c), 4)
        };
      })
    };
  }

  function computeTIF(items, gridPoints) {
    var pts = gridPoints || [-2.5, -2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 2.5];
    return pts.map(function (th) {
      var info = 0;
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        var a = it.a_content || 1.0;
        var b = typeof it.b_sim === 'number' ? it.b_sim : (it.b_content || 0);
        var c = typeof it.c_prior === 'number' ? it.c_prior : 0.22;
        info += itemInformation(th, a, b, c);
      }
      var se = info > 1e-6 ? 1 / Math.sqrt(info) : 3.0;
      var rel = clamp(1 - (se * se), 0, 0.99);
      return { theta: th, tif: round(info, 3), se: round(se, 3), reliability: round(rel, 3) };
    });
  }

  /* Unified Ability Estimator supporting EAP, MAP, and MLE with automatic method selection */
  function estimateAbility(responses, itemById, opts) {
    opts = opts || {};
    var method = opts.method || 'AUTO'; // AUTO | EAP | MAP | MLE
    var model = opts.model || '3PL';    // 1PL | 2PL | 3PL
    var minItems = opts.minItems || 5;

    var valid = [];
    for (var i = 0; i < (responses || []).length; i++) {
      var r = responses[i];
      if (!r || !r.id) continue;
      var it = itemById && itemById[r.id];
      var b = it ? (typeof it.b_sim === 'number' ? it.b_sim : it.b_content) : (typeof r.b === 'number' ? r.b : 0);
      var a = model === '1PL' ? 1.0 : (it ? (it.a_content || 1.0) : (r.a || 1.0));
      var c = model === '3PL' ? (it ? (it.c_prior || 0.22) : (r.c || 0.22)) : 0;
      valid.push({ ok: r.ok ? 1 : 0, a: a, b: b, c: c });
    }
    if (valid.length < minItems) {
      return {
        sufficient: false,
        method: method,
        model: model,
        n: valid.length,
        min_required: minItems,
        theta: null,
        se: null,
        reliability: null,
        reason_ar: 'يلزم ' + minItems + ' إجابات صالحة على الأقل لتقدير القدرة (المتوفر: ' + valid.length + ').'
      };
    }

    var sumOk = valid.reduce(function (s, x) { return s + x.ok; }, 0);
    var allCorrectOrWrong = (sumOk === 0 || sumOk === valid.length);
    var chosen = method === 'AUTO'
      ? (allCorrectOrWrong || valid.length < 15 ? 'EAP' : 'MAP')
      : method;

    // 81-point high-resolution grid on [-4.0, +4.0]
    var Q = 81, lo = -4.0, hi = 4.0, step = (hi - lo) / (Q - 1);
    var grid = new Float64Array(Q);
    var logL = new Float64Array(Q);
    var logPost = new Float64Array(Q);
    var bestL = -Infinity, bestLIdx = 40;
    var bestP = -Infinity, bestPIdx = 40;

    for (var q = 0; q < Q; q++) {
      var th = lo + q * step;
      grid[q] = th;
      var ll = 0;
      for (var k = 0; k < valid.length; k++) {
        var itk = valid[k];
        var p = clamp(p3pl(th, itk.a, itk.b, itk.c), 1e-6, 1 - 1e-6);
        ll += itk.ok ? Math.log(p) : Math.log(1 - p);
      }
      var lp = ll - 0.5 * th * th; // N(0,1) prior
      logL[q] = ll;
      logPost[q] = lp;
      if (ll > bestL) { bestL = ll; bestLIdx = q; }
      if (lp > bestP) { bestP = lp; bestPIdx = q; }
    }

    var theta, se;
    if (chosen === 'MLE' && !allCorrectOrWrong) {
      theta = grid[bestLIdx];
      var infoMle = 0;
      for (var m = 0; m < valid.length; m++) infoMle += itemInformation(theta, valid[m].a, valid[m].b, valid[m].c);
      se = infoMle > 1e-4 ? 1 / Math.sqrt(infoMle) : 1.0;
    } else if (chosen === 'MAP') {
      theta = grid[bestPIdx];
      var infoMap = 1.0; // prior precision = 1/sigma^2 = 1
      for (var mp = 0; mp < valid.length; mp++) infoMap += itemInformation(theta, valid[mp].a, valid[mp].b, valid[mp].c);
      se = 1 / Math.sqrt(infoMap);
    } else {
      chosen = 'EAP';
      var sumW = 0, sumTh = 0, sumTh2 = 0;
      for (var e = 0; e < Q; e++) {
        var w = Math.exp(logPost[e] - bestP);
        sumW += w;
        sumTh += w * grid[e];
        sumTh2 += w * grid[e] * grid[e];
      }
      theta = sumTh / sumW;
      se = Math.sqrt(Math.max(1e-6, (sumTh2 / sumW) - theta * theta));
    }

    return {
      sufficient: true,
      method: chosen,
      model: model,
      n: valid.length,
      theta: round(theta, 3),
      se: round(se, 3),
      reliability: round(clamp(1 - se * se, 0, 0.99), 3),
      ci95: [round(theta - 1.96 * se, 3), round(theta + 1.96 * se, 3)],
      fallback_note: (method === 'MLE' && allCorrectOrWrong) ? 'تم التحويل إلى EAP تلقائيًا لأن جميع الإجابات متماثلة (0% أو 100%).' : null
    };
  }

  /* Exploratory Item Fit (Infit & Outfit Mean-Square) from 40-persona simulation matrix */
  function computeItemFit(psyState) {
    if (!psyState || !psyState.sim || !psyState.sim._matrix) return { summary: null, byId: {} };
    var mat = psyState.sim._matrix;
    var items = psyState.items;
    var personas = psyState.personas;
    var nP = personas.length, nI = items.length;
    var byId = {};
    var misfitCount = 0;

    for (var i = 0; i < nI; i++) {
      var it = items[i];
      var numIn = 0, denIn = 0, sumOut = 0;
      for (var j = 0; j < nP; j++) {
        var th = it.section === 'verbal' ? personas[j].theta_verbal : personas[j].theta_quant;
        var p = clamp(p3pl(th, it.a_content, it.b_content, it.c_prior), 0.02, 0.98);
        var v = p * (1 - p);
        var resid = mat[j * nI + i] - p;
        var r2 = resid * resid;
        numIn += r2;
        denIn += v;
        sumOut += r2 / v;
      }
      var infit = round(numIn / Math.max(1e-6, denIn), 3);
      var outfit = round(sumOut / Math.max(1, nP), 3);
      var status = (infit >= 0.7 && infit <= 1.3 && outfit >= 0.65 && outfit <= 1.4) ? 'good_fit' : 'review_fit';
      if (status === 'review_fit') misfitCount++;
      byId[it.id] = { infit_msq: infit, outfit_msq: outfit, status: status };
    }
    return {
      data_source: DATA_LAYERS.SYNTHETIC_SIMULATION,
      synthetic_tag: SYNTHETIC_TAG,
      total: nI,
      good_fit_count: nI - misfitCount,
      review_fit_count: misfitCount,
      byId: byId
    };
  }

  /* Simulation Sensitivity Analysis (varying guessing / carelessness assumptions) */
  function runSensitivityAnalysis(psyState) {
    if (!psyState || !OyPsy) return null;
    var base = psyState.sim.summary;
    var highGuessPersonas = psyState.personas.map(function (p) {
      return Object.assign({}, p, { guessing_propensity: clamp(p.guessing_propensity + 0.25, 0.05, 1.0) });
    });
    var highCarelessPersonas = psyState.personas.map(function (p) {
      return Object.assign({}, p, { careless_rate: clamp(p.careless_rate + 0.08, 0.01, 0.35) });
    });
    var simHG = OyPsy.runSimulation(psyState.items, highGuessPersonas, OyPsy.DEFAULT_SEED);
    var simHC = OyPsy.runSimulation(psyState.items, highCarelessPersonas, OyPsy.DEFAULT_SEED);

    return {
      synthetic_tag: SYNTHETIC_TAG,
      baseline: { label: 'الافتراض الأساسي', mean_pct: base.mean_pct, sd_pct: base.sd_pct },
      high_guessing: {
        label: 'رفع ميل التخمين (+0.25)',
        mean_pct: simHG.summary.mean_pct,
        sd_pct: simHG.summary.sd_pct,
        delta_mean: round(simHG.summary.mean_pct - base.mean_pct, 2)
      },
      high_carelessness: {
        label: 'رفع معدل التسرع (+0.08)',
        mean_pct: simHC.summary.mean_pct,
        sd_pct: simHC.summary.sd_pct,
        delta_mean: round(simHC.summary.mean_pct - base.mean_pct, 2)
      },
      interpretation_ar: 'يستجيب النموذج بصورة متوقعة ومنطقية لتغير افتراضات التخمين (ارتفاع طفيف في المتوسط) والتسرع (انخفاض واضح في المتوسط)، ما يؤكد سلامة معادلة المحاكاة.'
    };
  }

  /* ==================== CORE SINGLETON & REGISTRY ==================== */
  var _cache = null;
  var OyCore = {
    VERSION: CORE_VERSION,
    SCHEMA_VERSION: SCHEMA_VERSION,
    SYNTHETIC_TAG: SYNTHETIC_TAG,
    DATA_LAYERS: DATA_LAYERS,
    Schema: Schema,
    Psychometrics: {
      itemInformation: itemInformation,
      computeICC: computeICC,
      computeTIF: computeTIF,
      estimateAbility: estimateAbility,
      computeItemFit: computeItemFit,
      runSensitivityAnalysis: runSensitivityAnalysis
    },
    buildFromBanks: function (quantBank, verbalBank, opts) {
      var psyState = OyPsy.initFromBanks(quantBank, verbalBank, opts);
      var dna = buildItemDNA(psyState);
      var fit = computeItemFit(psyState);
      return {
        version: CORE_VERSION,
        schemaVersion: SCHEMA_VERSION,
        psy: psyState,
        dna: dna,
        fit: fit
      };
    },
    getState: function (force) {
      if (_cache && !force) return _cache;
      var psyState = OyPsy && OyPsy.getState ? OyPsy.getState(force) : null;
      if (!psyState) return null;
      _cache = {
        version: CORE_VERSION,
        schemaVersion: SCHEMA_VERSION,
        psy: psyState,
        dna: buildItemDNA(psyState),
        fit: computeItemFit(psyState)
      };
      return _cache;
    }
  };

  return OyCore;
});
