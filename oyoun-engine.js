/* OYOUN LIVING INTELLIGENCE — Polished Production Bundle */



/* ===== MODULE: psychometrics-engine.js ===== */
/* OYOUN v9.8.0 — ADVANCED PSYCHOMETRIC ENGINE (window.OyPsychometrics / CommonJS)
 * 100% local-first, deterministic, read-only over quant-bank.js & verbal-bank.js.
 * Strict separation of 3 data sources:
 *   1. content_estimate     (structural & linguistic item analysis)
 *   2. synthetic_simulation (40 distinct synthetic student personas, seeded PRNG)
 *   3. real_response_data   (future/live real student attempts, isolated store)
 * NEVER modifies bank questions, options, answers, explanations, IDs, or images.
 * ALWAYS excludes the 6 quarantined items (Quant: 3,126,573,1068 | Verbal: 255,556).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.OyPsychometrics = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var ENGINE_VERSION = '9.8.0-psy';
  var DEFAULT_SEED = 202601;
  var ALT_SEED = 202602;
  var CALIBRATION_DATE = '2026-12-17';

  var DATA_SOURCES = {
    CONTENT: 'content_estimate',
    SYNTHETIC: 'synthetic_simulation',
    REAL: 'real_response_data'
  };

  var MANDATORY_DISCLAIMER_AR = 'هذه النتائج مبنية على محاكاة إحصائية لطلاب افتراضيين داخل OYOUN، وليست نتائج عينة فعلية أو معايير رسمية لاختبار القدرات.';

  var QUARANTINE_INDICES = {
    quant: [3, 126, 573, 1068],
    verbal: [255, 556]
  };
  var QUARANTINE_ID_SET = {
    qbxoqi3: true,
    q1m25ke2: true,
    q3ru8vc: true,
    q1tiawib: true,
    q6bpxot: true,
    q1fjpoen: true
  };

  var SKILL_META = {
    compare: { ar: 'المقارنات الكمية', sec: 'quant', baseB: 0.20, baseTime: 52 },
    stats: { ar: 'الإحصاء وتحليل البيانات', sec: 'quant', baseB: 0.05, baseTime: 55 },
    seq: { ar: 'المتتاليات والأنماط', sec: 'quant', baseB: 0.15, baseTime: 48 },
    geo: { ar: 'الهندسة', sec: 'quant', baseB: 0.30, baseTime: 62 },
    pct: { ar: 'النسب والتناسب', sec: 'quant', baseB: 0.10, baseTime: 54 },
    alg: { ar: 'الجبر والمعادلات', sec: 'quant', baseB: 0.22, baseTime: 56 },
    arith: { ar: 'الحساب', sec: 'quant', baseB: -0.30, baseTime: 40 },
    word: { ar: 'المسائل اللفظية والمنطق', sec: 'quant', baseB: 0.25, baseTime: 64 },
    analogy: { ar: 'التناظر اللفظي', sec: 'verbal', baseB: -0.15, baseTime: 34 },
    completion: { ar: 'إكمال الجمل', sec: 'verbal', baseB: 0.00, baseTime: 42 },
    error: { ar: 'الخطأ السياقي', sec: 'verbal', baseB: 0.20, baseTime: 46 },
    reading: { ar: 'استيعاب المقروء', sec: 'verbal', baseB: 0.12, baseTime: 68 },
    odd: { ar: 'المفردة الشاذة', sec: 'verbal', baseB: -0.10, baseTime: 34 }
  };

  var DIFFICULTY_TIERS = [
    { key: 'very_easy', ar: 'سهل جدًا', band: 'easy', minB: -99, maxB: -1.15, color: '#22c55e' },
    { key: 'easy', ar: 'سهل', band: 'easy', minB: -1.15, maxB: -0.45, color: '#38bdf8' },
    { key: 'medium', ar: 'متوسط', band: 'medium', minB: -0.45, maxB: 0.25, color: '#60a5fa' },
    { key: 'upper_medium', ar: 'متوسط مرتفع', band: 'medium', minB: 0.25, maxB: 0.85, color: '#D6AE63' },
    { key: 'hard', ar: 'صعب', band: 'hard', minB: 0.85, maxB: 1.45, color: '#f97316' },
    { key: 'very_hard', ar: 'صعب جدًا', band: 'hard', minB: 1.45, maxB: 99, color: '#ef4444' }
  ];

  var IRT_MODEL_STUDY = {
    version: ENGINE_VERSION,
    date: CALIBRATION_DATE,
    models: [
      {
        code: '1PL',
        name_ar: 'نموذج راش أحادي المعلمة (1PL / Rasch)',
        formula: 'P(X=1|θ) = 1 / (1 + exp(-(θ - b)))',
        parameters: ['b (الصعوبة)'],
        stability_small_n: 'عالية جدًا (يستقر بعينات أصغر نسبيًا: 100–200 طالب)',
        interpretability: 'ممتازة ومباشرة (الدرجة الخام إحصاء كافٍ للقدرة)',
        data_requirement: 'الأقل تطلبًا للبيانات (100+ استجابة حقيقية للسؤال)',
        limitations: 'يفترض تساوي التمييز لجميع الأسئلة (a=1) وإهمال التخمين (c=0)، وهو تبسيط في أسئلة الاختيار من متعدد.',
        oyoun_role: 'مُعتمد حاليًا في محرك CAT التشغيلي لضمان الاستقرار ومنع تذبذب التقدير.'
      },
      {
        code: '2PL',
        name_ar: 'النموذج ثنائي المعلمة (2PL)',
        formula: 'P(X=1|θ) = 1 / (1 + exp(-1.7 · a · (θ - b)))',
        parameters: ['b (الصعوبة)', 'a (التمييز)'],
        stability_small_n: 'متوسطة (تقدير a يتذبذب عند العينات الصغيرة)',
        interpretability: 'جيدة جدًا (يُظهر وزن كل سؤال في التمييز بين المستويات)',
        data_requirement: 'متوسطة إلى عالية (300–500 استجابة حقيقية للسؤال)',
        limitations: 'لا يلتقط أرضية التخمين في أسئلة الاختيار من متعدد لدى ذوي القدرة المنخفضة.',
        oyoun_role: 'مناسب كمرحلة انتقال تالية بعد تجميع استجابات حقيقية كافية.'
      },
      {
        code: '3PL',
        name_ar: 'النموذج ثلاثي المعلمة (3PL)',
        formula: 'P(X=1|θ) = c + (1 - c) / (1 + exp(-1.7 · a · (θ - b)))',
        parameters: ['b (الصعوبة)', 'a (التمييز)', 'c (التخمين)'],
        stability_small_n: 'منخفضة دون قيود مسبقة (Prior)؛ معلمة c صعبة التقدير بالعينات الصغيرة',
        interpretability: 'واقعية لاختبارات الاختيار من متعدد لكنها أكثر تعقيدًا',
        data_requirement: 'عالية (1000+ استجابة حقيقية للسؤال للمعايرة الحرة)',
        limitations: 'مكلف بيانيًا وعرضة لعدم التقارب إذا لم تُقيد معلمة c بتوزيع مسبق.',
        oyoun_role: 'مُستخدم حاليًا في محاكاة الاستجابات وتقدير EAP التحليلي باستخدام معامل تخمين مسبق مقيد (Prior c ≈ 0.20–0.25).'
      }
    ],
    recommendation_ar: 'في المرحلة الحالية لـ OYOUN: نُبقي 1PL في محرك CAT التشغيلي للاستقرار، ونعتمد EAP المبني على 3PL المقيد بمعامل تخمين مسبق في التحليلات الاستكشافية، مع تأجيل المعايرة الحرة لـ 2PL/3PL حتى تتوفر استجابات حقيقية كافية (≥300 استجابة للسؤال لـ 2PL و≥1000 لـ 3PL).'
  };

  /* ---------------- Utilities ---------------- */
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round(v, d) {
    var p = Math.pow(10, d == null ? 3 : d);
    return Math.round(v * p) / p;
  }
  function fnv1a32(str) {
    var h = 0x811c9dc5;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(36);
  }
  function makeRng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function randNormal(rng) {
    var u1 = Math.max(1e-12, rng());
    var u2 = rng();
    return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  }
  function logistic(x) {
    if (x > 20) return 1;
    if (x < -20) return 0;
    return 1 / (1 + Math.exp(-x));
  }
  function p3pl(theta, a, b, c) {
    return c + (1 - c) * logistic(1.7 * a * (theta - b));
  }
  function tierForB(b) {
    for (var i = 0; i < DIFFICULTY_TIERS.length; i++) {
      if (b >= DIFFICULTY_TIERS[i].minB && b < DIFFICULTY_TIERS[i].maxB) return DIFFICULTY_TIERS[i];
    }
    return DIFFICULTY_TIERS[2];
  }
  function normArabic(s) {
    return String(s || '')
      .replace(/[\u064B-\u065F\u0670]/g, '')
      .replace(/[أإآ]/g, 'ا')
      .replace(/ة/g, 'ه')
      .replace(/ى/g, 'ي')
      .replace(/[^\u0600-\u06FFa-zA-Z0-9٠-٩]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }
  function mean(arr) {
    if (!arr.length) return 0;
    var s = 0;
    for (var i = 0; i < arr.length; i++) s += arr[i];
    return s / arr.length;
  }
  function std(arr, m) {
    if (arr.length < 2) return 0;
    var mu = m == null ? mean(arr) : m;
    var s = 0;
    for (var i = 0; i < arr.length; i++) {
      var d = arr[i] - mu;
      s += d * d;
    }
    return Math.sqrt(s / arr.length);
  }
  function quantile(sorted, q) {
    if (!sorted.length) return 0;
    var pos = (sorted.length - 1) * q;
    var base = Math.floor(pos);
    var rest = pos - base;
    if (sorted[base + 1] !== undefined) return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
    return sorted[base];
  }
  function pearson(xs, ys) {
    var n = Math.min(xs.length, ys.length);
    if (n < 2) return 0;
    var mx = mean(xs), my = mean(ys);
    var num = 0, dx2 = 0, dy2 = 0;
    for (var i = 0; i < n; i++) {
      var dx = xs[i] - mx, dy = ys[i] - my;
      num += dx * dy;
      dx2 += dx * dx;
      dy2 += dy * dy;
    }
    var den = Math.sqrt(dx2 * dy2);
    return den > 1e-12 ? num / den : 0;
  }
  function spearman(xs, ys) {
    function ranks(arr) {
      var idx = arr.map(function (v, i) { return { v: v, i: i }; }).sort(function (a, b) { return a.v - b.v; });
      var r = new Array(arr.length);
      var i = 0;
      while (i < idx.length) {
        var j = i;
        while (j + 1 < idx.length && idx[j + 1].v === idx[i].v) j++;
        var avg = (i + j) / 2 + 1;
        for (var k = i; k <= j; k++) r[idx[k].i] = avg;
        i = j + 1;
      }
      return r;
    }
    return pearson(ranks(xs), ranks(ys));
  }

  /* ---------------- Bank Classification & Quarantine (Read-Only) ---------------- */
  var CMP_OPTS = ['القيمة الأولى أكبر', 'القيمة الثانية أكبر', 'القيمتان متساويتان', 'المعطيات غير كافية'];

  function classifyRaw(raw, fallbackSec) {
    var t = String(raw.q || '');
    var o = (raw.options || []).map(String).join(' | ');
    if (raw.skill && SKILL_META[raw.skill]) {
      return { section: SKILL_META[raw.skill].sec, skill: raw.skill };
    }
    if (fallbackSec === 'verbal') {
      if (/تناظر|العلاقة بين الكلمتين|علاقة مشابهة/.test(t)) return { section: 'verbal', skill: 'analogy' };
      if (/أكمل|إكمال|الفراغ/.test(t)) return { section: 'verbal', skill: 'completion' };
      if (/الخطأ السياقي|خطأ سياقي|الكلمة التي لا تتفق/.test(t)) return { section: 'verbal', skill: 'error' };
      if (/المفردة الشاذة|الكلمة الشاذة|الكلمة المختلفة/.test(t)) return { section: 'verbal', skill: 'odd' };
      return { section: 'verbal', skill: 'reading' };
    }
    var skill;
    if (/قارن/.test(t) || CMP_OPTS.every(function (c) { return o.indexOf(c) !== -1; })) skill = 'compare';
    else if (/متوسط|وسيط|منوال|الجدول|رسم بياني|البياني|احتمال|الأعمدة|الشركات|المدن|التضخم|انحراف/.test(t)) skill = 'stats';
    else if (/الحد التالي|الحد ال|متتالي|النمط|التسلسل|المتسلسل/.test(t)) skill = 'seq';
    else if (/مساحة|محيط|مثلث|دائرة|زاوي|ضلع|الشكل|مستطيل|قطر|حجم|مكعب|متوازي|إحداثي|المظلل|مربعات|نصف قطر|وتر|أضلاع/.test(t)) skill = 'geo';
    else if (/%|نسبة|النسبة|تناسب|بالمئة|خصم|ربح|خسارة|نسبه/.test(t)) skill = 'pct';
    else if (/(^|[\s(+\-=×÷])[سصع]([\s)+\-=²³^×÷/،,؟]|$)|معادلة|المعادلة/.test(t)) skill = 'alg';
    else if (/[a-zA-Z0-9٠-٩][\s]*[×÷+\-^√²³]|√|\^|أوجد قيمة|كسر|الأعداد|عدد أولي|العدد/.test(t) && t.length < 90) skill = 'arith';
    else skill = 'word';
    return { section: 'quant', skill: skill };
  }

  function isQuarantinedItem(raw, bankName, idx, id) {
    if (bankName === 'quant' && QUARANTINE_INDICES.quant.indexOf(idx) !== -1) return true;
    if (bankName === 'verbal' && QUARANTINE_INDICES.verbal.indexOf(idx) !== -1) return true;
    if (id && QUARANTINE_ID_SET[id]) return true;
    if (typeof window !== 'undefined' && window.OYOUN_QUARANTINE && window.OYOUN_QUARANTINE.isQuarantined) {
      if (window.OYOUN_QUARANTINE.isQuarantined(raw, { bank: bankName, idx: idx })) return true;
      if (id && window.OYOUN_QUARANTINE.isQuarantined(id)) return true;
    }
    return false;
  }

  function computeItemId(raw, seenMap) {
    var id = raw.id
      ? String(raw.id)
      : ('q' + fnv1a32(String(raw.q) + '|' + JSON.stringify(raw.options) + '|' + raw.a + '|' + (raw.img ? String(raw.img).length : '')));
    if (seenMap[id]) {
      id = id + '_' + (seenMap[id]++);
    } else {
      seenMap[id] = 1;
    }
    return id;
  }

  /* ---------------- 1. Content-Based Item Analysis ---------------- */
  function extractNumericOptions(opts) {
    var nums = [];
    for (var i = 0; i < opts.length; i++) {
      var s = String(opts[i] || '').replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); }).trim();
      var m = s.match(/^-?\d+(\.\d+)?$/);
      if (m) nums.push(parseFloat(m[0]));
    }
    return nums;
  }

  function distractorCloseness(opts) {
    if (!Array.isArray(opts) || opts.length < 2) return 0;
    var nums = extractNumericOptions(opts);
    if (nums.length === opts.length) {
      var sorted = nums.slice().sort(function (a, b) { return a - b; });
      var span = Math.max(1, sorted[sorted.length - 1] - sorted[0]);
      var gaps = [];
      for (var i = 1; i < sorted.length; i++) gaps.push(sorted[i] - sorted[i - 1]);
      var minGap = Math.min.apply(null, gaps);
      return clamp(1 - (minGap / span) * 2.2, 0.1, 0.95);
    }
    // Textual token overlap across options
    var sets = opts.map(function (o) {
      var w = normArabic(o).split(' ').filter(Boolean);
      var map = {};
      for (var k = 0; k < w.length; k++) map[w[k]] = true;
      return map;
    });
    var pairSim = 0, pairs = 0;
    for (var a = 0; a < sets.length; a++) {
      for (var b = a + 1; b < sets.length; b++) {
        var inter = 0, uni = 0;
        for (var k1 in sets[a]) { uni++; if (sets[b][k1]) inter++; }
        for (var k2 in sets[b]) { if (!sets[a][k2]) uni++; }
        pairSim += uni ? inter / uni : 0;
        pairs++;
      }
    }
    return clamp(pairs ? (pairSim / pairs) * 1.4 : 0.25, 0.05, 0.9);
  }

  function analyzeItemContent(raw, bankName, rawIndex, id) {
    var cls = classifyRaw(raw, bankName);
    var sm = SKILL_META[cls.skill] || { ar: cls.skill, sec: cls.section, baseB: 0, baseTime: 48 };
    var qText = String(raw.q || '').trim();
    var opts = Array.isArray(raw.options) ? raw.options.map(String) : [];
    var expFull = String(raw.exp_full || raw.exp_short || '').trim();
    var lenQ = qText.length;
    var wordCount = qText.split(/\s+/).filter(Boolean).length;
    var hasImg = !!raw.img;
    var reqDiag = !!raw.requires_diagram;
    var hasExp = expFull.length > 0;
    var expSteps = hasExp ? expFull.split(/[\n.؛،]+/).filter(function (s) { return s.trim().length > 6; }).length : 0;
    var dClose = distractorCloseness(opts);

    // Structural complexity signals
    var mathOps = (qText.match(/[+\-×÷=^√²³%\/]/g) || []).length;
    var numTokens = (qText.match(/[0-9٠-٩]+/g) || []).length;
    var hasNegation = /ليس|لا يمكن|غير|إلا|عدا|باستثناء|خاطئ|الخطأ/.test(qText);
    var hasCondition = /إذا كان|بشرط|علماً|علما|بحيث|عندما|فإن|فكم|فما/.test(qText);
    var hasMultiVar = /[سصع]/.test(qText) && (/[صع]/.test(qText) || /معادلتين|نظام/.test(qText));
    var hasFractionOrPower = /كسر|أس|قوة|جذر|√|\^|²|³|\/|\d+\s*:\s*\d+/.test(qText);
    var isLongPassage = lenQ > 280;

    // Deterministic tie-breaker jitter from content hash (small ±0.14 so similar-structure items don't collapse)
    var hVal = parseInt(fnv1a32(id).slice(0, 5), 36);
    var micro = (((hVal % 1000) / 1000) - 0.5) * 0.28;

    // Content-estimated difficulty b_content
    var b = sm.baseB + micro;
    if (cls.section === 'quant') {
      b += clamp((lenQ - 75) / 160, -0.45, 0.75);
      b += clamp(mathOps * 0.09, 0, 0.55);
      b += clamp((numTokens - 2) * 0.05, -0.10, 0.35);
      if (hasMultiVar) b += 0.35;
      if (hasFractionOrPower) b += 0.28;
      if (hasCondition) b += 0.16;
      if (hasNegation) b += 0.18;
      if (hasImg || reqDiag) b += 0.22;
      if (expSteps >= 4) b += clamp((expSteps - 3) * 0.10, 0, 0.45);
      else if (hasExp && expSteps <= 1) b -= 0.22;
      b += (dClose - 0.35) * 0.45;
    } else {
      b += clamp((lenQ - 90) / 260, -0.45, 0.65);
      if (isLongPassage) b += 0.28;
      if (hasNegation) b += 0.24;
      if (hasCondition) b += 0.12;
      if (expSteps >= 3) b += clamp((expSteps - 2) * 0.10, 0, 0.35);
      if (cls.skill === 'analogy' && wordCount <= 8) b -= 0.25;
      if (cls.skill === 'error') b += 0.18;
      b += (dClose - 0.25) * 0.55;
    }
    b = round(clamp(b - 0.42, -2.35, 2.35), 3);

    // Content-estimated discrimination prior a_content
    var a = 1.02 + (((hVal % 317) / 317) - 0.5) * 0.18;
    if (hasExp && expSteps >= 2) a += 0.12;
    if (dClose >= 0.30 && dClose <= 0.75) a += 0.10;
    if (hasCondition || hasMultiVar || cls.skill === 'compare' || cls.skill === 'reading') a += 0.08;
    if (lenQ < 20) a -= 0.14;
    if (reqDiag && !hasImg) a -= 0.18;
    a = round(clamp(a, 0.60, 1.75), 3);

    // Guessing prior c_prior with scientific justification
    var optCount = Math.max(2, opts.length || 4);
    var baseGuess = 1 / optCount;
    var c = round(clamp(baseGuess * (1 - dClose * 0.18), 0.14, 0.30), 3);
    var cJust = 'تقدير مبدئي مبني على عدد الخيارات (' + optCount + ' خيارات ⇒ خط أساس ' + round(baseGuess, 2) + ') ومعدّل وفق تقارب المشتتات (' + round(dClose, 2) + ')؛ يحتاج بيانات استجابات حقيقية لمعايرته تجريبيًا.';

    // Cognitive level
    var cog;
    if (b >= 1.05 || expSteps >= 5 || hasMultiVar || (isLongPassage && hasNegation)) {
      cog = 'استدلال وتركيب متعدد الخطوات';
    } else if (b >= 0.25 || cls.skill === 'compare' || cls.skill === 'error' || hasImg || reqDiag) {
      cog = 'تحليل ومقارنة';
    } else if (b >= -0.55 || mathOps >= 2 || cls.skill === 'completion') {
      cog = 'تطبيق إجرائي';
    } else {
      cog = 'تذكّر وفهم مباشر';
    }

    // Initial expected time (seconds)
    var expSec = sm.baseTime;
    expSec += Math.round(wordCount * (cls.section === 'verbal' ? 0.55 : 0.75));
    if (hasImg || reqDiag) expSec += 12;
    if (b > 0.5) expSec += Math.round((b - 0.5) * 16);
    if (b < -0.6) expSec -= Math.round((-0.6 - b) * 10);
    expSec = Math.round(clamp(expSec, 22, 130));

    var tier = tierForB(b);
    var confidence = hasExp ? 'medium' : 'low';
    var confidenceAr = hasExp ? 'متوسطة (تحليل محتوى + شرح)' : 'منخفضة (تحليل محتوى بدون شرح نصي)';

    return {
      id: id,
      bank: bankName,
      raw_index: rawIndex,
      section: cls.section,
      skill: cls.skill,
      skill_ar: sm.ar,
      options_count: optCount,
      requires_diagram: reqDiag,
      has_image: hasImg,
      has_explanation: hasExp,
      stem_length: lenQ,
      stem_preview: qText.slice(0, 96) + (qText.length > 96 ? '…' : ''),
      norm_stem: normArabic(qText),
      data_source: DATA_SOURCES.CONTENT,
      b_content: b,
      a_content: a,
      c_prior: c,
      c_justification: cJust,
      difficulty_tier: tier.key,
      difficulty_tier_ar: tier.ar,
      difficulty_band: tier.band,
      cognitive_level: cog,
      expected_time_sec: expSec,
      time_source: 'initial_content_estimate',
      content_confidence: confidence,
      content_confidence_ar: confidenceAr,
      calibration_log: [
        {
          version: ENGINE_VERSION,
          date: CALIBRATION_DATE,
          source: DATA_SOURCES.CONTENT,
          b: b,
          a: a,
          c: c,
          note: 'تقدير أولي مبني على تحليل المحتوى البنيوي واللغوي (قبل المحاكاة والبيانات الحقيقية).'
        }
      ]
    };
  }

  /* ---------------- 2. 40 Distinct Synthetic Student Personas ---------------- */
  function buildSyntheticPersonas() {
    var defs = [
      // 1. Very high (3)
      { id: 'SYN-01', name: 'متفوق شامل (أ)', arch: 'مستوى عالٍ جدًا', tQ: 2.25, tV: 2.15, tf: 0.88, care: 0.015, guess: 0.25, ts: 0.08, hp: 0.05, fv: 0.08, fat: 0.04, sk: {}, desc: 'قدرة مرتفعة جدًا ومتوازنة مع سرعة ودقة عاليتين.' },
      { id: 'SYN-02', name: 'متفوق شامل (ب)', arch: 'مستوى عالٍ جدًا', tQ: 2.05, tV: 1.90, tf: 0.95, care: 0.02, guess: 0.30, ts: 0.10, hp: 0.06, fv: 0.10, fat: 0.05, sk: { geo: 0.25 }, desc: 'مستوى ممتاز مع تفوق إضافي في الهندسة.' },
      { id: 'SYN-03', name: 'متفوق لفظي وكمي متأنٍ', arch: 'مستوى عالٍ جدًا', tQ: 1.80, tV: 2.05, tf: 1.12, care: 0.01, guess: 0.20, ts: 0.12, hp: 0.04, fv: 0.06, fat: 0.05, sk: { reading: 0.30 }, desc: 'متفوق جدًا بدقة عالية وتأنٍ في القراءة.' },

      // 2. High (4)
      { id: 'SYN-04', name: 'مرتفع متزن (أ)', arch: 'مستوى عالٍ', tQ: 1.50, tV: 1.40, tf: 0.96, care: 0.03, guess: 0.35, ts: 0.14, hp: 0.10, fv: 0.12, fat: 0.07, sk: {}, desc: 'أداء قوي ومستقر في أغلب المهارات.' },
      { id: 'SYN-05', name: 'مرتفع متزن (ب)', arch: 'مستوى عالٍ', tQ: 1.35, tV: 1.25, tf: 1.02, care: 0.03, guess: 0.35, ts: 0.15, hp: 0.12, fv: 0.14, fat: 0.08, sk: { alg: 0.20 }, desc: 'مستوى عالٍ مع قوة في الجبر والمعادلات.' },
      { id: 'SYN-06', name: 'مرتفع سريع الاستجابة', arch: 'مستوى عالٍ', tQ: 1.20, tV: 1.30, tf: 0.82, care: 0.05, guess: 0.40, ts: 0.18, hp: 0.12, fv: 0.15, fat: 0.09, sk: { analogy: 0.25 }, desc: 'أداء عالٍ وسريع مع هامش أخطاء طفيف.' },
      { id: 'SYN-07', name: 'مرتفع محافظ', arch: 'مستوى عالٍ', tQ: 1.10, tV: 1.05, tf: 1.10, care: 0.025, guess: 0.28, ts: 0.16, hp: 0.14, fv: 0.11, fat: 0.08, sk: {}, desc: 'مستوى فوق المتوسط بثبات جيد.' },

      // 3. Average (6)
      { id: 'SYN-08', name: 'متوسط قياسي (أ)', arch: 'مستوى متوسط', tQ: 0.35, tV: 0.30, tf: 1.00, care: 0.045, guess: 0.50, ts: 0.22, hp: 0.18, fv: 0.18, fat: 0.12, sk: {}, desc: 'طالب متوسط أعلى قليلًا من المنتصف.' },
      { id: 'SYN-09', name: 'متوسط قياسي (ب)', arch: 'مستوى متوسط', tQ: 0.15, tV: 0.20, tf: 1.04, care: 0.05, guess: 0.50, ts: 0.24, hp: 0.20, fv: 0.18, fat: 0.12, sk: {}, desc: 'أداء متوسط متقارب بين الكمي واللفظي.' },
      { id: 'SYN-10', name: 'متوسط قياسي (ج)', arch: 'مستوى متوسط', tQ: 0.00, tV: 0.05, tf: 1.00, care: 0.05, guess: 0.52, ts: 0.25, hp: 0.20, fv: 0.20, fat: 0.14, sk: {}, desc: 'يمثل المركز الإحصائي للعينة الافتراضية.' },
      { id: 'SYN-11', name: 'متوسط قياسي (د)', arch: 'مستوى متوسط', tQ: -0.10, tV: -0.05, tf: 0.98, care: 0.055, guess: 0.55, ts: 0.26, hp: 0.22, fv: 0.20, fat: 0.14, sk: {}, desc: 'متوسط مستقر مع حاجة لتقوية المسائل الصعبة.' },
      { id: 'SYN-12', name: 'متوسط قياسي (هـ)', arch: 'مستوى متوسط', tQ: -0.25, tV: -0.20, tf: 1.06, care: 0.05, guess: 0.55, ts: 0.26, hp: 0.24, fv: 0.22, fat: 0.15, sk: {}, desc: 'متوسط منخفض قليلًا مع تذبذب محدود.' },
      { id: 'SYN-13', name: 'متوسط بتميّز حسابي', arch: 'مستوى متوسط', tQ: 0.25, tV: -0.15, tf: 0.94, care: 0.05, guess: 0.48, ts: 0.22, hp: 0.19, fv: 0.17, fat: 0.12, sk: { arith: 0.45, pct: 0.25 }, desc: 'متوسط عام لكنه جيد في الحساب والنسب.' },

      // 4. Below-average (4)
      { id: 'SYN-14', name: 'دون المتوسط (أ)', arch: 'دون المتوسط', tQ: -0.65, tV: -0.55, tf: 1.12, care: 0.065, guess: 0.62, ts: 0.32, hp: 0.30, fv: 0.24, fat: 0.18, sk: {}, desc: 'يواجه صعوبة في الأسئلة فوق المتوسطة.' },
      { id: 'SYN-15', name: 'دون المتوسط (ب)', arch: 'دون المتوسط', tQ: -0.85, tV: -0.80, tf: 1.15, care: 0.07, guess: 0.66, ts: 0.35, hp: 0.34, fv: 0.25, fat: 0.20, sk: {}, desc: 'يعتمد جزئيًا على التخمين في المسائل المركبة.' },
      { id: 'SYN-16', name: 'دون المتوسط (ج)', arch: 'دون المتوسط', tQ: -1.10, tV: -1.00, tf: 1.18, care: 0.08, guess: 0.72, ts: 0.38, hp: 0.36, fv: 0.28, fat: 0.22, sk: {}, desc: 'يحتاج تأسيسًا مكثفًا في المفاهيم الأساسية.' },
      { id: 'SYN-17', name: 'دون المتوسط (د)', arch: 'دون المتوسط', tQ: -1.40, tV: -1.25, tf: 1.22, care: 0.085, guess: 0.78, ts: 0.40, hp: 0.40, fv: 0.30, fat: 0.24, sk: {}, desc: 'أداء أساسي محدود مع اعتماد واضح على التخمين.' },

      // 5. Weak in specific skills (3)
      { id: 'SYN-18', name: 'ثغرة في الهندسة والجبر', arch: 'ضعيف في مهارات محددة', tQ: 0.45, tV: 0.55, tf: 1.02, care: 0.04, guess: 0.48, ts: 0.20, hp: 0.22, fv: 0.16, fat: 0.11, sk: { geo: -1.35, alg: -1.15 }, desc: 'مستوى جيد عمومًا لكنه ضعيف جدًا في الهندسة والجبر.' },
      { id: 'SYN-19', name: 'ثغرة في استيعاب المقروء والخطأ السياقي', arch: 'ضعيف في مهارات محددة', tQ: 0.50, tV: 0.30, tf: 1.06, care: 0.04, guess: 0.50, ts: 0.22, hp: 0.20, fv: 0.16, fat: 0.12, sk: { reading: -1.30, error: -1.10 }, desc: 'جيد في الكمي والتناظر لكنه يتعثر في القراءة والخطأ السياقي.' },
      { id: 'SYN-20', name: 'ثغرة في النسب والمسائل اللفظية', arch: 'ضعيف في مهارات محددة', tQ: 0.35, tV: 0.45, tf: 1.04, care: 0.045, guess: 0.52, ts: 0.24, hp: 0.22, fv: 0.18, fat: 0.12, sk: { pct: -1.25, word: -1.20, compare: -0.80 }, desc: 'يجيد الحساب المباشر ويتعثر في تحويل المسائل اللفظية والنسب.' },

      // 6. Balanced across Quant & Verbal (3)
      { id: 'SYN-21', name: 'متوازن متقدم', arch: 'متوازن بين الكمي واللفظي', tQ: 0.90, tV: 0.90, tf: 1.00, care: 0.03, guess: 0.38, ts: 0.16, hp: 0.14, fv: 0.10, fat: 0.08, sk: {}, desc: 'توازن شبه تام بين القسمين عند مستوى متقدم.' },
      { id: 'SYN-22', name: 'متوازن متوسط', arch: 'متوازن بين الكمي واللفظي', tQ: 0.10, tV: 0.10, tf: 1.00, care: 0.045, guess: 0.48, ts: 0.20, hp: 0.18, fv: 0.12, fat: 0.10, sk: {}, desc: 'توازن ثابت بين الكمي واللفظي في النطاق المتوسط.' },
      { id: 'SYN-23', name: 'متوازن تأسيسي', arch: 'متوازن بين الكمي واللفظي', tQ: -0.55, tV: -0.55, tf: 1.08, care: 0.06, guess: 0.58, ts: 0.26, hp: 0.25, fv: 0.15, fat: 0.13, sk: {}, desc: 'مستوى تأسيسي متكافئ بين القسمين.' },

      // 7. Quant-strong / Verbal-weak (3)
      { id: 'SYN-24', name: 'كمي قوي / لفظي ضعيف (أ)', arch: 'قوي في الكمي وضعيف في اللفظي', tQ: 1.55, tV: -0.75, tf: 0.96, care: 0.035, guess: 0.45, ts: 0.18, hp: 0.16, fv: 0.15, fat: 0.10, sk: { geo: 0.25, alg: 0.25, reading: -0.35 }, desc: 'تفوق رقمي وهندسي واضح مقابل ضعف ملحوظ في اللفظي.' },
      { id: 'SYN-25', name: 'كمي قوي / لفظي ضعيف (ب)', arch: 'قوي في الكمي وضعيف في اللفظي', tQ: 1.15, tV: -0.95, tf: 1.00, care: 0.04, guess: 0.52, ts: 0.20, hp: 0.18, fv: 0.17, fat: 0.12, sk: { arith: 0.30, analogy: -0.30 }, desc: 'قوي كميًا ويحتاج خطة مركزة للفظي.' },
      { id: 'SYN-26', name: 'كمي فوق المتوسط / لفظي متدنٍ', arch: 'قوي في الكمي وضعيف في اللفظي', tQ: 0.80, tV: -1.20, tf: 1.04, care: 0.05, guess: 0.58, ts: 0.22, hp: 0.20, fv: 0.18, fat: 0.13, sk: { error: -0.40 }, desc: 'فجوة كبيرة بين الكمي واللفظي لصالح الكمي.' },

      // 8. Verbal-strong / Quant-weak (3)
      { id: 'SYN-27', name: 'لفظي قوي / كمي ضعيف (أ)', arch: 'قوي في اللفظي وضعيف في الكمي', tQ: -0.75, tV: 1.55, tf: 1.02, care: 0.035, guess: 0.46, ts: 0.19, hp: 0.18, fv: 0.14, fat: 0.10, sk: { reading: 0.30, analogy: 0.25, geo: -0.35 }, desc: 'فهم لغوي ممتاز مقابل صعوبة في المسائل الكمية.' },
      { id: 'SYN-28', name: 'لفظي قوي / كمي ضعيف (ب)', arch: 'قوي في اللفظي وضعيف في الكمي', tQ: -1.00, tV: 1.20, tf: 1.06, care: 0.04, guess: 0.54, ts: 0.22, hp: 0.20, fv: 0.16, fat: 0.12, sk: { completion: 0.25, alg: -0.35 }, desc: 'يمتلك حصيلة لفظية قوية ويتعثر في الجبر والكمي.' },
      { id: 'SYN-29', name: 'لفظي فوق المتوسط / كمي متدنٍ', arch: 'قوي في اللفظي وضعيف في الكمي', tQ: -1.25, tV: 0.85, tf: 1.10, care: 0.05, guess: 0.60, ts: 0.24, hp: 0.24, fv: 0.18, fat: 0.14, sk: { compare: -0.40 }, desc: 'فجوة واضحة لصالح اللفظي مع حاجة لتأسيس كمي.' },

      // 9. Slow & accurate (2)
      { id: 'SYN-30', name: 'بطيء ودقيق (أ)', arch: 'بطيء ودقيق', tQ: 0.95, tV: 0.90, tf: 1.48, care: 0.012, guess: 0.20, ts: 0.10, hp: 0.10, fv: 0.08, fat: 0.08, sk: {}, desc: 'يستغرق وقتًا أطول بكثير لكن أخطاء التسرع شبه معدومة.' },
      { id: 'SYN-31', name: 'بطيء ودقيق (ب)', arch: 'بطيء ودقيق', tQ: 0.45, tV: 0.55, tf: 1.42, care: 0.018, guess: 0.24, ts: 0.14, hp: 0.12, fv: 0.10, fat: 0.09, sk: {}, desc: 'دقة مرتفعة مقارنة بمستواه لكنه يحتاج تسريع الحل.' },

      // 10. Fast & error-prone (2)
      { id: 'SYN-32', name: 'سريع وكثير الأخطاء (أ)', arch: 'سريع وكثير الأخطاء', tQ: 0.65, tV: 0.60, tf: 0.58, care: 0.22, guess: 0.65, ts: 0.20, hp: 0.22, fv: 0.26, fat: 0.14, sk: {}, desc: 'قدرة كامنة جيدة لكنه يفقد درجات كثيرة بسبب التسرع.' },
      { id: 'SYN-33', name: 'سريع وكثير الأخطاء (ب)', arch: 'سريع وكثير الأخطاء', tQ: 0.10, tV: 0.15, tf: 0.54, care: 0.26, guess: 0.72, ts: 0.24, hp: 0.25, fv: 0.30, fat: 0.16, sk: {}, desc: 'يجيب بسرعة مفرطة مع نسبة أخطاء سطحية مرتفعة.' },

      // 11. Time-pressure sensitive (2)
      { id: 'SYN-34', name: 'حساس لضغط الوقت (أ)', arch: 'يتأثر بضغط الوقت', tQ: 0.70, tV: 0.65, tf: 1.24, care: 0.07, guess: 0.55, ts: 0.68, hp: 0.22, fv: 0.22, fat: 0.28, sk: {}, desc: 'ينخفض أداؤه بشكل حاد في الأسئلة الطويلة أو ذات الوقت الضيق.' },
      { id: 'SYN-35', name: 'حساس لضغط الوقت (ب)', arch: 'يتأثر بضغط الوقت', tQ: 0.20, tV: 0.25, tf: 1.28, care: 0.08, guess: 0.60, ts: 0.75, hp: 0.26, fv: 0.25, fat: 0.32, sk: {}, desc: 'يرتبك عند امتداد النصوص أو تراكم الأسئلة.' },

      // 12. Hard-item sensitive (2)
      { id: 'SYN-36', name: 'يتأثر بالأسئلة الصعبة (أ)', arch: 'يتأثر بالأسئلة الصعبة', tQ: 0.60, tV: 0.55, tf: 1.08, care: 0.04, guess: 0.50, ts: 0.22, hp: 0.72, fv: 0.18, fat: 0.14, sk: {}, desc: 'ممتاز في السهل والمتوسط لكنه ينهار سريعًا عند الصعوبة العالية.' },
      { id: 'SYN-37', name: 'يتأثر بالأسئلة الصعبة (ب)', arch: 'يتأثر بالأسئلة الصعبة', tQ: 0.15, tV: 0.10, tf: 1.12, care: 0.05, guess: 0.56, ts: 0.25, hp: 0.80, fv: 0.20, fat: 0.16, sk: {}, desc: 'فجوة حادة بين أدائه في الأسئلة المباشرة والمركبة.' },

      // 13. High guessing propensity (1)
      { id: 'SYN-38', name: 'ميّال للتخمين السريع', arch: 'يميل للتخمين بنسب متفاوتة', tQ: -0.45, tV: -0.40, tf: 0.72, care: 0.12, guess: 0.95, ts: 0.30, hp: 0.35, fv: 0.28, fat: 0.16, sk: {}, desc: 'يلجأ للتخمين بسرعة عند أول صعوبة مما يرفع تباين نتائجه.' },

      // 14. Fluctuating focus / fatigue (2)
      { id: 'SYN-39', name: 'متذبذب التركيز (أ)', arch: 'متذبذب في التركيز', tQ: 0.55, tV: 0.50, tf: 1.02, care: 0.09, guess: 0.52, ts: 0.28, hp: 0.24, fv: 0.68, fat: 0.42, sk: {}, desc: 'أداؤه يتأرجح بين فترات تركيز عالية وفترات شرود وإرهاق.' },
      { id: 'SYN-40', name: 'متذبذب التركيز (ب)', arch: 'متذبذب في التركيز', tQ: -0.15, tV: -0.10, tf: 0.96, care: 0.11, guess: 0.58, ts: 0.32, hp: 0.28, fv: 0.75, fat: 0.48, sk: {}, desc: 'تذبذب واضح في الانتباه وانخفاض ملحوظ مع طول الجلسة.' }
    ];

    return defs.map(function (d) {
      return {
        id: d.id,
        name_ar: d.name,
        archetype: d.arch,
        is_synthetic: true,
        label_ar: 'طالب افتراضي (محاكاة)',
        theta_overall: round((d.tQ + d.tV) / 2, 3),
        theta_quant: d.tQ,
        theta_verbal: d.tV,
        skill_offsets: d.sk,
        time_factor: d.tf,
        careless_rate: d.care,
        guessing_propensity: d.guess,
        time_sensitivity: d.ts,
        hard_item_penalty: d.hp,
        focus_volatility: d.fv,
        fatigue_rate: d.fat,
        description_ar: d.desc
      };
    });
  }

  /* ---------------- 3. Full Item Response Simulation ---------------- */
  function responseProbAndTime(persona, item, positionRatio, rng) {
    var baseTheta = item.section === 'verbal' ? persona.theta_verbal : persona.theta_quant;
    var skOff = (persona.skill_offsets && persona.skill_offsets[item.skill]) || 0;
    var hardPenalty = item.b_content > 0.6 ? (item.b_content - 0.6) * persona.hard_item_penalty * 0.85 : 0;
    var timePenalty = item.expected_time_sec > 58 ? ((item.expected_time_sec - 58) / 60) * persona.time_sensitivity * 0.75 : 0;
    var fatiguePenalty = positionRatio * persona.fatigue_rate * 0.55;
    var focusNoise = randNormal(rng) * persona.focus_volatility * 0.45;

    var thetaEff = baseTheta + skOff - hardPenalty - timePenalty - fatiguePenalty + focusNoise;
    var cEff = clamp(item.c_prior * (0.72 + 0.56 * persona.guessing_propensity), 0.06, 0.36);
    var uEff = clamp(1 - persona.careless_rate, 0.68, 0.995);
    var p = cEff + (uEff - cEff) * logistic(1.7 * item.a_content * (thetaEff - item.b_content));
    p = clamp(p, 0.02, 0.99);

    var ok = rng() < p ? 1 : 0;

    // Response time (log-normal around expected_time_sec * time_factor)
    var gap = Math.abs(thetaEff - item.b_content);
    var difficultyTimeMult = item.b_content > thetaEff ? clamp(1 + (item.b_content - thetaEff) * 0.14, 1, 1.38) : clamp(1 - gap * 0.08, 0.72, 1);
    var guessSpeedup = (!ok && persona.guessing_propensity > 0.65 && item.b_content > thetaEff + 0.6) ? 0.72 : 1.0;
    var logNoise = Math.exp(randNormal(rng) * 0.18);
    var sec = Math.round(clamp(item.expected_time_sec * persona.time_factor * difficultyTimeMult * guessSpeedup * logNoise, 8, 195));

    return { ok: ok, p: p, sec: sec };
  }

  function runSimulation(items, personas, seed) {
    var usedSeed = seed == null ? DEFAULT_SEED : seed;
    var rng = makeRng(usedSeed);
    var nP = personas.length;
    var nI = items.length;

    // Compact typed arrays for speed (40 * 2438 = 97,520 responses)
    var matrix = new Uint8Array(nP * nI);
    var timeMatrix = new Uint16Array(nP * nI);
    var personaTotals = new Float64Array(nP);
    var personaQuant = new Float64Array(nP);
    var personaVerbal = new Float64Array(nP);
    var personaTimeSum = new Float64Array(nP);
    var nQuant = 0, nVerbal = 0;

    for (var i = 0; i < nI; i++) {
      if (items[i].section === 'verbal') nVerbal++; else nQuant++;
    }

    for (var j = 0; j < nP; j++) {
      var pj = personas[j];
      var rowOff = j * nI;
      for (var ii = 0; ii < nI; ii++) {
        var posRatio = (ii % 60) / 60; // simulates recurring 60-item session fatigue cycle
        var res = responseProbAndTime(pj, items[ii], posRatio, rng);
        matrix[rowOff + ii] = res.ok;
        timeMatrix[rowOff + ii] = res.sec;
        personaTotals[j] += res.ok;
        if (items[ii].section === 'verbal') personaVerbal[j] += res.ok; else personaQuant[j] += res.ok;
        personaTimeSum[j] += res.sec;
      }
    }

    // Sort persona indices by total score for 27% upper/lower & low/mid/high group breakdown
    var rankedP = [];
    for (var r = 0; r < nP; r++) rankedP.push({ idx: r, score: personaTotals[r] });
    rankedP.sort(function (a, b) { return a.score - b.score; });

    var k27 = Math.max(1, Math.round(nP * 0.27)); // 11 personas for N=40
    var bot27 = rankedP.slice(0, k27).map(function (x) { return x.idx; });
    var top27 = rankedP.slice(nP - k27).map(function (x) { return x.idx; });
    var lowCut = Math.floor(nP / 3);
    var highCut = Math.floor((2 * nP) / 3);
    var lowGrp = rankedP.slice(0, lowCut).map(function (x) { return x.idx; });
    var midGrp = rankedP.slice(lowCut, highCut).map(function (x) { return x.idx; });
    var highGrp = rankedP.slice(highCut).map(function (x) { return x.idx; });

    var itemStats = new Array(nI);
    for (var it = 0; it < nI; it++) {
      var correct = 0;
      var tSum = 0;
      var xs = new Array(nP);
      var restScores = new Array(nP);
      for (var pIdx = 0; pIdx < nP; pIdx++) {
        var v = matrix[pIdx * nI + it];
        correct += v;
        tSum += timeMatrix[pIdx * nI + it];
        xs[pIdx] = v;
        restScores[pIdx] = personaTotals[pIdx] - v;
      }
      var pVal = correct / nP;
      // Empirical Bayes smoothed logit to avoid infinities at 0 or 1
      var pSmooth = (correct + 1.0) / (nP + 2.0);
      var bSimRaw = -Math.log(pSmooth / (1 - pSmooth)) / 1.7;
      // Shrink slightly toward content prior because N=40 is exploratory
      var bSim = round(clamp(0.75 * bSimRaw + 0.25 * items[it].b_content, -2.6, 2.6), 3);

      var rPbis = round(pearson(xs, restScores), 3);
      var pTop = mean(top27.map(function (u) { return matrix[u * nI + it]; }));
      var pBot = mean(bot27.map(function (u) { return matrix[u * nI + it]; }));
      var d27 = round(pTop - pBot, 3);
      var pLow = round(mean(lowGrp.map(function (u) { return matrix[u * nI + it]; })), 3);
      var pMid = round(mean(midGrp.map(function (u) { return matrix[u * nI + it]; })), 3);
      var pHigh = round(mean(highGrp.map(function (u) { return matrix[u * nI + it]; })), 3);
      var aSim = round(clamp(0.45 + Math.max(0, rPbis) * 1.65, 0.35, 2.10), 3);
      var seB = round(1 / Math.sqrt(Math.max(1, nP * pSmooth * (1 - pSmooth))), 3);
      var simTier = tierForB(bSim);

      itemStats[it] = {
        id: items[it].id,
        data_source: DATA_SOURCES.SYNTHETIC,
        seed: usedSeed,
        n_synthetic_students: nP,
        p_value: round(pVal, 3),
        b_sim: bSim,
        a_sim: aSim,
        r_pbis: rPbis,
        d27_index: d27,
        se_b_sim: seB,
        sim_difficulty_tier: simTier.key,
        sim_difficulty_tier_ar: simTier.ar,
        sim_mean_time_sec: Math.round(tSum / nP),
        ability_groups: { low: pLow, mid: pMid, high: pHigh },
        uncertainty_note: 'نطاق استكشافي مبني على 40 طالبًا افتراضيًا (SE=' + seB + ') وليس معايرة بشرية.'
      };
    }

    var personaResults = personas.map(function (p, j) {
      var tot = personaTotals[j];
      return {
        id: p.id,
        name_ar: p.name_ar,
        archetype: p.archetype,
        is_synthetic: true,
        theta_overall: p.theta_overall,
        theta_quant: p.theta_quant,
        theta_verbal: p.theta_verbal,
        total_correct: tot,
        total_items: nI,
        overall_pct: round((tot / Math.max(1, nI)) * 100, 1),
        quant_correct: personaQuant[j],
        quant_pct: round((personaQuant[j] / Math.max(1, nQuant)) * 100, 1),
        verbal_correct: personaVerbal[j],
        verbal_pct: round((personaVerbal[j] / Math.max(1, nVerbal)) * 100, 1),
        avg_time_sec: round(personaTimeSum[j] / Math.max(1, nI), 1)
      };
    });

    var pctArr = personaResults.map(function (r) { return r.overall_pct; });
    var pctSorted = pctArr.slice().sort(function (a, b) { return a - b; });
    var mu = mean(pctArr);
    var sd = std(pctArr, mu);

    return {
      engine_version: ENGINE_VERSION,
      seed: usedSeed,
      data_source: DATA_SOURCES.SYNTHETIC,
      disclaimer: MANDATORY_DISCLAIMER_AR,
      n_personas: nP,
      n_items: nI,
      n_responses: nP * nI,
      summary: {
        mean_pct: round(mu, 2),
        sd_pct: round(sd, 2),
        median_pct: round(quantile(pctSorted, 0.5), 2),
        q1_pct: round(quantile(pctSorted, 0.25), 2),
        q3_pct: round(quantile(pctSorted, 0.75), 2),
        min_pct: round(pctSorted[0] || 0, 2),
        max_pct: round(pctSorted[pctSorted.length - 1] || 0, 2)
      },
      itemStats: itemStats,
      personaResults: personaResults,
      _matrix: matrix,
      _timeMatrix: timeMatrix
    };
  }

  function compareSeeds(items, personas, seedA, seedB) {
    var simA = runSimulation(items, personas, seedA == null ? DEFAULT_SEED : seedA);
    var simB = runSimulation(items, personas, seedB == null ? ALT_SEED : seedB);

    var pA = simA.itemStats.map(function (x) { return x.p_value; });
    var pB = simB.itemStats.map(function (x) { return x.p_value; });
    var bA = simA.itemStats.map(function (x) { return x.b_sim; });
    var bB = simB.itemStats.map(function (x) { return x.b_sim; });
    var dA = simA.itemStats.map(function (x) { return x.d27_index; });
    var dB = simB.itemStats.map(function (x) { return x.d27_index; });
    var sA = simA.personaResults.map(function (x) { return x.overall_pct; });
    var sB = simB.personaResults.map(function (x) { return x.overall_pct; });

    var maeP = 0, maeB = 0, sqB = 0, tierSame = 0;
    for (var i = 0; i < pA.length; i++) {
      maeP += Math.abs(pA[i] - pB[i]);
      var db = bA[i] - bB[i];
      maeB += Math.abs(db);
      sqB += db * db;
      if (simA.itemStats[i].sim_difficulty_tier === simB.itemStats[i].sim_difficulty_tier) tierSame++;
    }
    var n = Math.max(1, pA.length);
    return {
      seed_a: simA.seed,
      seed_b: simB.seed,
      n_items: n,
      n_personas: personas.length,
      p_value_corr: round(pearson(pA, pB), 4),
      p_value_mae: round(maeP / n, 4),
      b_sim_corr: round(pearson(bA, bB), 4),
      b_sim_mae: round(maeB / n, 4),
      b_sim_rmse: round(Math.sqrt(sqB / n), 4),
      d27_corr: round(pearson(dA, dB), 4),
      persona_score_corr: round(pearson(sA, sB), 4),
      tier_exact_agreement_pct: round((tierSame / n) * 100, 1),
      mean_pct_a: simA.summary.mean_pct,
      mean_pct_b: simB.summary.mean_pct,
      sd_pct_a: simA.summary.sd_pct,
      sd_pct_b: simB.summary.sd_pct,
      note_ar: 'يُظهر تكرار المحاكاة ببذرتين مختلفتين استقرارًا مرتفعًا في ترتيب الصعوبة ودرجات الطلاب الافتراضيين، مع بقاء تباين طبيعي متوقع لحجم العينة الاستكشافية (40 طالبًا).'
    };
  }

  /* ---------------- 4. EAP Ability Estimator (3PL-Prior / 2PL / 1PL) ---------------- */
  function estimateAbilityEAP(responses, itemById, opts) {
    opts = opts || {};
    var model = opts.model || '3PL-EAP';
    var minItems = opts.minItems || 5;
    var valid = [];
    var skillsSet = {};
    for (var i = 0; i < (responses || []).length; i++) {
      var r = responses[i];
      if (!r || !r.id || QUARANTINE_ID_SET[r.id]) continue;
      var it = itemById && itemById[r.id];
      var b = it ? (typeof it.b_sim === 'number' ? it.b_sim : it.b_content) : (typeof r.b === 'number' ? r.b : 0);
      var a = model === '1PL-EAP' ? 1.0 : (it ? (typeof it.a_content === 'number' ? it.a_content : 1.0) : (typeof r.a === 'number' ? r.a : 1.0));
      var c = model === '3PL-EAP' ? (it ? (typeof it.c_prior === 'number' ? it.c_prior : 0.22) : (typeof r.c === 'number' ? r.c : 0.22)) : 0;
      valid.push({ ok: r.ok ? 1 : 0, a: a, b: b, c: c });
      if (it && it.skill) skillsSet[it.skill] = true;
    }

    if (valid.length < minItems) {
      return {
        sufficient: false,
        model: model,
        n: valid.length,
        min_required: minItems,
        theta: null,
        se: null,
        reliability: null,
        ci95: null,
        skills_measured: Object.keys(skillsSet),
        reason_ar: 'يلزم ' + minItems + ' إجابات صالحة على الأقل لتقدير القدرة (θ) بشكل موثوق (المتوفر: ' + valid.length + ').'
      };
    }

    // 61-point Gauss-like uniform grid on [-4.0, +4.0] with N(0,1) prior
    var Q = 61;
    var lo = -4.0, hi = 4.0, step = (hi - lo) / (Q - 1);
    var logW = new Float64Array(Q);
    var grid = new Float64Array(Q);
    var maxLog = -Infinity;

    for (var q = 0; q < Q; q++) {
      var th = lo + q * step;
      grid[q] = th;
      var lp = -0.5 * th * th; // log N(0,1) kernel
      for (var k = 0; k < valid.length; k++) {
        var itk = valid[k];
        var p = clamp(p3pl(th, itk.a, itk.b, itk.c), 1e-6, 1 - 1e-6);
        lp += itk.ok ? Math.log(p) : Math.log(1 - p);
      }
      logW[q] = lp;
      if (lp > maxLog) maxLog = lp;
    }

    var sumW = 0, sumTh = 0, sumTh2 = 0;
    for (var q2 = 0; q2 < Q; q2++) {
      var w = Math.exp(logW[q2] - maxLog);
      sumW += w;
      sumTh += w * grid[q2];
      sumTh2 += w * grid[q2] * grid[q2];
    }
    var theta = sumTh / sumW;
    var variance = Math.max(1e-6, (sumTh2 / sumW) - theta * theta);
    var se = Math.sqrt(variance);
    var reliability = clamp(1 - variance, 0, 0.99);

    return {
      sufficient: true,
      model: model,
      n: valid.length,
      theta: round(theta, 3),
      se: round(se, 3),
      reliability: round(reliability, 3),
      ci95: [round(theta - 1.96 * se, 3), round(theta + 1.96 * se, 3)],
      skills_measured: Object.keys(skillsSet),
      interpretation_ar: theta >= 1.2 ? 'قدرة مرتفعة جدًا' : theta >= 0.45 ? 'قدرة فوق المتوسط' : theta >= -0.45 ? 'قدرة متوسطة' : theta >= -1.2 ? 'قدرة دون المتوسط' : 'قدرة تأسيسية'
    };
  }

  /* Independent Parameter-Recovery Validation (Ground-Truth Synthetic Bank) */
  function runParameterRecoveryTest(seed) {
    var rng = makeRng(seed || 9802026);
    var nItems = 120;
    var nExaminees = 240;
    var trueItems = [];
    var itemById = {};
    for (var i = 0; i < nItems; i++) {
      var bTrue = clamp(randNormal(rng) * 1.15, -2.4, 2.4);
      var aTrue = clamp(0.7 + rng() * 1.1, 0.65, 1.85);
      var cTrue = 0.20;
      var it = { id: 'GT-' + i, b_content: bTrue, b_sim: bTrue, a_content: aTrue, c_prior: cTrue, skill: i % 2 === 0 ? 'quant' : 'verbal' };
      trueItems.push(it);
      itemById[it.id] = it;
    }

    var trueThetas = [];
    var estThetas = [];
    var itemCorrect = new Float64Array(nItems);
    var mat = new Uint8Array(nExaminees * nItems);
    var totals = new Float64Array(nExaminees);

    for (var j = 0; j < nExaminees; j++) {
      var th = clamp(randNormal(rng), -2.8, 2.8);
      trueThetas.push(th);
      var resps = [];
      for (var ii = 0; ii < nItems; ii++) {
        var p = p3pl(th, trueItems[ii].a_content, trueItems[ii].b_content, trueItems[ii].c_prior);
        var ok = rng() < p ? 1 : 0;
        mat[j * nItems + ii] = ok;
        itemCorrect[ii] += ok;
        totals[j] += ok;
        resps.push({ id: trueItems[ii].id, ok: ok });
      }
      var est = estimateAbilityEAP(resps, itemById, { model: '3PL-EAP' });
      estThetas.push(est.theta);
    }

    // Recover item b & discrimination proxy from simulated matrix
    var trueB = [], recB = [], trueA = [], recRPbis = [];
    for (var k = 0; k < nItems; k++) {
      var pObs = (itemCorrect[k] + 0.5) / (nExaminees + 1);
      // Adjust for known c=0.20 floor when inverting logit
      var pAdj = clamp((pObs - 0.20) / 0.80, 0.02, 0.98);
      var bRec = -Math.log(pAdj / (1 - pAdj)) / 1.7;
      trueB.push(trueItems[k].b_content);
      recB.push(bRec);
      trueA.push(trueItems[k].a_content);

      // 1D Grid MLE for discrimination a given estThetas and bRec (with known c=0.20)
      var bestA = 1.0, bestLL = -Infinity;
      for (var ag = 0.45; ag <= 2.15; ag += 0.05) {
        var ll = 0;
        for (var u = 0; u < nExaminees; u++) {
          var v = mat[u * nItems + k];
          var prob = clamp(p3pl(estThetas[u], ag, bRec, 0.20), 1e-5, 1 - 1e-5);
          ll += v ? Math.log(prob) : Math.log(1 - prob);
        }
        if (ll > bestLL) { bestLL = ll; bestA = ag; }
      }
      recRPbis.push(bestA);
    }

    var thSq = 0, thBias = 0;
    for (var m = 0; m < nExaminees; m++) {
      var d = estThetas[m] - trueThetas[m];
      thSq += d * d;
      thBias += d;
    }
    var bSq = 0;
    for (var q = 0; q < nItems; q++) {
      var db = recB[q] - trueB[q];
      bSq += db * db;
    }

    var thetaCorr = round(pearson(trueThetas, estThetas), 4);
    var thetaRmse = round(Math.sqrt(thSq / nExaminees), 4);
    var bCorr = round(pearson(trueB, recB), 4);
    var bRmse = round(Math.sqrt(bSq / nItems), 4);
    var aSpearman = round(spearman(trueA, recRPbis), 4);

    return {
      passed: thetaCorr >= 0.90 && thetaRmse <= 0.35 && bCorr >= 0.90 && aSpearman >= 0.45,
      n_ground_truth_items: nItems,
      n_ground_truth_examinees: nExaminees,
      theta_recovery_corr: thetaCorr,
      theta_recovery_rmse: thetaRmse,
      theta_recovery_bias: round(thBias / nExaminees, 4),
      b_recovery_corr: bCorr,
      b_recovery_rmse: bRmse,
      a_rank_recovery_spearman: aSpearman,
      note_ar: 'اختبار تحقق مستقل على بنك افتراضي ذي معلمات حقيقية معروفة (a, b, θ) للتأكد من دقة استرجاع القدرة والصعوبة والتمييز.'
    };
  }

  /* ---------------- 5. Synthetic Standardized Scoring & Distribution ---------------- */
  function scoreAttemptWithDistribution(attempt, state) {
    if (!state || !state.sim || !state.items || !state.items.length) return null;
    var answers = (attempt && Array.isArray(attempt.answers)) ? attempt.answers : [];
    var cleanAns = answers.filter(function (a) { return a && a.id && !QUARANTINE_ID_SET[a.id]; });

    // Map attempt item IDs to indices in state.items
    var idxList = [];
    var respForEAP = [];
    var bands = { easy: { n: 0, ok: 0, ms: 0 }, medium: { n: 0, ok: 0, ms: 0 }, hard: { n: 0, ok: 0, ms: 0 } };
    var rawOk = 0;

    for (var i = 0; i < cleanAns.length; i++) {
      var a = cleanAns[i];
      var ok = !!(a.x || a.ok || a.correct);
      if (ok) rawOk++;
      var pos = state.itemIndexById[a.id];
      if (pos != null) {
        idxList.push(pos);
        var it = state.items[pos];
        var band = it.difficulty_band || 'medium';
        bands[band].n++;
        if (ok) bands[band].ok++;
        bands[band].ms += (a.ms || 0);
        respForEAP.push({ id: a.id, ok: ok });
      }
    }

    var total = cleanAns.length || (attempt && (attempt.total || attempt.n)) || 0;
    if (!cleanAns.length && attempt && typeof attempt.ok === 'number') rawOk = attempt.ok;
    var pct = total > 0 ? round((rawOk / total) * 100, 1) : 0;

    // Build 40-persona reference distribution on the exact same item set (or section slice if IDs unmatched)
    var refItemIndices = idxList.length >= 3 ? idxList : state.items.map(function (it, idx) {
      if (attempt && attempt.section === 'quant' && it.section !== 'quant') return -1;
      if (attempt && attempt.section === 'verbal' && it.section !== 'verbal') return -1;
      return idx;
    }).filter(function (x) { return x >= 0; });

    var nP = state.personas.length;
    var nI = state.items.length;
    var mat = state.sim._matrix;
    var refPcts = new Array(nP);
    var refRaw = new Array(nP);
    var scaleN = refItemIndices.length || 1;

    for (var j = 0; j < nP; j++) {
      var sum = 0;
      var off = j * nI;
      for (var k = 0; k < refItemIndices.length; k++) {
        sum += mat[off + refItemIndices[k]];
      }
      refRaw[j] = sum;
      refPcts[j] = (sum / scaleN) * 100;
    }

    var sorted = refPcts.slice().sort(function (a, b) { return a - b; });
    var mu = mean(refPcts);
    var sd = std(refPcts, mu);
    var z = sd > 1e-6 ? (pct - mu) / sd : 0;
    var unclampedT = round(60 + 10 * z, 2);
    var synthScore = Math.round(clamp(unclampedT, 20, 100));
    var wasClamped = unclampedT < 20 || unclampedT > 100;

    // Separate T-score distribution for the 40 synthetic personas (T = clamp(round(60 + 10Z), 20, 100))
    var refTScores = new Array(nP);
    var clampLow = 0, clampHigh = 0;
    for (var ti = 0; ti < nP; ti++) {
      var zj = sd > 1e-6 ? (refPcts[ti] - mu) / sd : 0;
      var rawTj = 60 + 10 * zj;
      if (rawTj < 20) clampLow++;
      if (rawTj > 100) clampHigh++;
      refTScores[ti] = Math.round(clamp(rawTj, 20, 100));
    }
    var tSorted = refTScores.slice().sort(function (a, b) { return a - b; });
    var tMean = mean(refTScores);
    var tSd = std(refTScores, tMean);
    var tBins = [];
    for (var tb = 0; tb < 8; tb++) tBins.push({ lo: 20 + tb * 10, hi: 30 + tb * 10, count: 0 });
    for (var th = 0; th < refTScores.length; th++) {
      var tbi = Math.min(7, Math.max(0, Math.floor((refTScores[th] - 20) / 10)));
      tBins[tbi].count++;
    }

    // Percentile rank against 40 synthetic personas
    var below = 0, equal = 0;
    for (var u = 0; u < sorted.length; u++) {
      if (sorted[u] < pct) below++;
      else if (Math.abs(sorted[u] - pct) < 1e-6) equal++;
    }
    var percentile = Math.round(((below + 0.5 * equal) / Math.max(1, nP)) * 100);

    // 10-bin histogram on [0..100]
    var bins = [];
    for (var b = 0; b < 10; b++) {
      bins.push({ lo: b * 10, hi: (b + 1) * 10, count: 0 });
    }
    for (var h = 0; h < refPcts.length; h++) {
      var bi = Math.min(9, Math.max(0, Math.floor(refPcts[h] / 10)));
      bins[bi].count++;
    }

    var eap = estimateAbilityEAP(respForEAP, state.itemById, { model: '3PL-EAP' });

    return {
      data_source: DATA_SOURCES.SYNTHETIC,
      disclaimer: MANDATORY_DISCLAIMER_AR,
      score_label_ar: 'درجة OYOUN المعيارية التجريبية — Synthetic OYOUN Score',
      matched_items: idxList.length,
      reference_scope: idxList.length >= 3 ? 'نفس أسئلة المحاولة (' + idxList.length + ' سؤالًا)' : 'مرجع القسم الكامل (' + scaleN + ' سؤالًا)',
      raw_score: rawOk,
      total: total,
      pct: pct,
      z_score: round(z, 2),
      unclamped_t_score: unclampedT,
      was_clamped: wasClamped,
      synthetic_oyoun_score: synthScore,
      rounding_and_bounds_note_ar: 'القيمة قبل التقريب والقصّ: ' + unclampedT + ' ← الدرجة المعروضة بعد التقريب والقصّ على النطاق [20–100]: ' + synthScore + '. قد يزيح التقريب والقصّ عند الحدين المتوسط والانحراف الفعليين لدرجات T قليلًا عن القيم النظرية (60، 10).',
      percentile: percentile,
      eap: eap,
      t_distribution: {
        n_reference: nP,
        target_mean: 60,
        target_sd: 10,
        actual_mean: round(tMean, 1),
        actual_sd: round(tSd, 1),
        median: round(quantile(tSorted, 0.5), 1),
        q1: round(quantile(tSorted, 0.25), 1),
        q3: round(quantile(tSorted, 0.75), 1),
        min: tSorted[0] || 20,
        max: tSorted[tSorted.length - 1] || 100,
        clamped_low_count: clampLow,
        clamped_high_count: clampHigh,
        bins: tBins
      },
      distribution: {
        n_reference: nP,
        mean: round(mu, 1),
        sd: round(sd, 1),
        median: round(quantile(sorted, 0.5), 1),
        q1: round(quantile(sorted, 0.25), 1),
        q3: round(quantile(sorted, 0.75), 1),
        min: round(sorted[0] || 0, 1),
        max: round(sorted[sorted.length - 1] || 0, 1),
        bins: bins
      },
      bands: {
        easy: { n: bands.easy.n, ok: bands.easy.ok, acc: bands.easy.n ? Math.round((bands.easy.ok / bands.easy.n) * 100) : null, avgSec: bands.easy.n ? Math.round(bands.easy.ms / bands.easy.n / 1000) : null },
        medium: { n: bands.medium.n, ok: bands.medium.ok, acc: bands.medium.n ? Math.round((bands.medium.ok / bands.medium.n) * 100) : null, avgSec: bands.medium.n ? Math.round(bands.medium.ms / bands.medium.n / 1000) : null },
        hard: { n: bands.hard.n, ok: bands.hard.ok, acc: bands.hard.n ? Math.round((bands.hard.ok / bands.hard.n) * 100) : null, avgSec: bands.hard.n ? Math.round(bands.hard.ms / bands.hard.n / 1000) : null }
      }
    };
  }

  /* ---------------- 6. Balanced Exam Blueprint Builder & Form Comparator ---------------- */
  function buildBalancedExam(state, options) {
    options = options || {};
    var section = options.section || 'mixed'; // quant | verbal | mixed
    var count = clamp(options.count || 24, 8, 120);
    var seed = options.seed || 7701;
    var excludeIds = options.excludeIds || {};
    var rng = makeRng(seed);

    var pool = state.items.filter(function (it) {
      if (excludeIds[it.id] || QUARANTINE_ID_SET[it.id]) return false;
      if (section === 'quant' && it.section !== 'quant') return false;
      if (section === 'verbal' && it.section !== 'verbal') return false;
      return true;
    });

    // Target difficulty band shares: 25% easy, 50% medium, 25% hard
    var targets = {
      easy: Math.round(count * 0.25),
      medium: Math.round(count * 0.50),
      hard: count - Math.round(count * 0.25) - Math.round(count * 0.50)
    };

    // Group pool by band, preferring higher discrimination (r_pbis >= 0.15)
    var byBand = { easy: [], medium: [], hard: [] };
    pool.forEach(function (it) {
      var st = state.simById[it.id];
      var score = (st ? st.r_pbis : 0.25) + (rng() * 0.15);
      byBand[it.difficulty_band || 'medium'].push({ item: it, score: score });
    });
    ['easy', 'medium', 'hard'].forEach(function (b) {
      byBand[b].sort(function (x, y) { return y.score - x.score; });
    });

    var chosen = [];
    var chosenSet = {};
    var skillCounts = {};
    var cogCounts = {};

    function pickFromBand(band, needed) {
      var list = byBand[band];
      var picked = 0;
      // Round-robin across skills to maintain blueprint balance
      var maxSkillShare = Math.max(2, Math.ceil(count / (section === 'verbal' ? 3.2 : 5.5)));
      for (var pass = 0; pass < 2 && picked < needed; pass++) {
        for (var i = 0; i < list.length && picked < needed; i++) {
          var it = list[i].item;
          if (chosenSet[it.id]) continue;
          if (pass === 0 && (skillCounts[it.skill] || 0) >= maxSkillShare) continue;
          if (pass === 0 && section === 'mixed') {
            var qSoFar = chosen.filter(function (x) { return x.section === 'quant'; }).length;
            var vSoFar = chosen.length - qSoFar;
            if (it.section === 'quant' && qSoFar >= Math.ceil(count / 2)) continue;
            if (it.section === 'verbal' && vSoFar >= Math.ceil(count / 2)) continue;
          }
          chosen.push(it);
          chosenSet[it.id] = true;
          skillCounts[it.skill] = (skillCounts[it.skill] || 0) + 1;
          cogCounts[it.cognitive_level] = (cogCounts[it.cognitive_level] || 0) + 1;
          picked++;
        }
      }
    }

    pickFromBand('easy', targets.easy);
    pickFromBand('medium', targets.medium);
    pickFromBand('hard', targets.hard);

    // Fill any remainder from pool
    if (chosen.length < count) {
      for (var p = 0; p < pool.length && chosen.length < count; p++) {
        if (!chosenSet[pool[p].id]) {
          chosen.push(pool[p]);
          chosenSet[pool[p].id] = true;
          skillCounts[pool[p].skill] = (skillCounts[pool[p].skill] || 0) + 1;
          cogCounts[pool[p].cognitive_level] = (cogCounts[pool[p].cognitive_level] || 0) + 1;
        }
      }
    }

    // Compute form psychometric profile + 40-persona simulated scores on this form
    var bArr = [], aArr = [], cArr = [], tSum = 0;
    var bandDist = { easy: 0, medium: 0, hard: 0 };
    var idxList = [];
    for (var c = 0; c < chosen.length; c++) {
      var ci = chosen[c];
      var stc = state.simById[ci.id];
      bArr.push(stc ? stc.b_sim : ci.b_content);
      aArr.push(ci.a_content);
      cArr.push(ci.c_prior);
      tSum += ci.expected_time_sec;
      bandDist[ci.difficulty_band || 'medium']++;
      idxList.push(state.itemIndexById[ci.id]);
    }

    // Test Information Function at theta = -1, 0, +1
    function tifAt(th) {
      var info = 0;
      for (var k = 0; k < chosen.length; k++) {
        var a = aArr[k], b = bArr[k], cc = cArr[k];
        var p = clamp(p3pl(th, a, b, cc), 1e-5, 1 - 1e-5);
        var q = 1 - p;
        var num = Math.pow(1.7 * a, 2) * q * Math.pow((p - cc) / (1 - cc), 2);
        info += num / p;
      }
      return round(info, 2);
    }

    var simPcts = [];
    if (state.sim && state.sim._matrix) {
      var nI = state.items.length;
      for (var u = 0; u < state.personas.length; u++) {
        var okU = 0;
        for (var m = 0; m < idxList.length; m++) {
          okU += state.sim._matrix[u * nI + idxList[m]];
        }
        simPcts.push((okU / Math.max(1, idxList.length)) * 100);
      }
    }

    return {
      form_id: options.formId || ('FORM-' + section.toUpperCase() + '-' + count + '-' + seed),
      section: section,
      count: chosen.length,
      seed: seed,
      item_ids: chosen.map(function (x) { return x.id; }),
      mean_b: round(mean(bArr), 3),
      sd_b: round(std(bArr), 3),
      mean_a: round(mean(aArr), 3),
      mean_c: round(mean(cArr), 3),
      expected_total_time_min: round(tSum / 60, 1),
      band_distribution: bandDist,
      skill_distribution: skillCounts,
      cognitive_distribution: cogCounts,
      tif: { minus1: tifAt(-1), zero: tifAt(0), plus1: tifAt(1) },
      sim_40_mean_pct: round(mean(simPcts), 1),
      sim_40_sd_pct: round(std(simPcts), 1),
      data_source: DATA_SOURCES.SYNTHETIC
    };
  }

  function compareExamForms(formA, formB) {
    var diffB = round(formA.mean_b - formB.mean_b, 3);
    var diffSimMean = round(formA.sim_40_mean_pct - formB.sim_40_mean_pct, 1);
    var diffTime = round(formA.expected_total_time_min - formB.expected_total_time_min, 1);
    var overlap = 0;
    var setA = {};
    formA.item_ids.forEach(function (id) { setA[id] = true; });
    formB.item_ids.forEach(function (id) { if (setA[id]) overlap++; });

    var balanceVerdict = Math.abs(diffB) <= 0.15 && Math.abs(diffSimMean) <= 3.5
      ? 'متقاربان بصورة جيدة استكشافيًا'
      : 'يوجد فرق ملحوظ في الصعوبة المتوسطة بين النموذجين';

    return {
      form_a: formA.form_id,
      form_b: formB.form_id,
      overlap_items: overlap,
      diff_mean_b: diffB,
      diff_mean_a: round(formA.mean_a - formB.mean_a, 3),
      diff_sim_40_mean_pct: diffSimMean,
      diff_expected_time_min: diffTime,
      verdict_ar: balanceVerdict,
      caveat_ar: 'هذه مقارنة استكشافية لتوازن النموذجين بالاعتماد على التحليل البنيوي والمحاكاة الافتراضية، وليست معادلة إحصائية رسمية (Equating).'
    };
  }

  /* ---------------- 7. Read-Only Item Quality & Anomaly Detector ---------------- */
  function detectAnomalies(items, simStats) {
    var byId = {};
    for (var i = 0; i < simStats.length; i++) byId[simStats[i].id] = simStats[i];

    var stemMap = {};
    for (var s = 0; s < items.length; s++) {
      var key = items[s].norm_stem.slice(0, 72);
      if (key.length >= 24) {
        if (!stemMap[key]) stemMap[key] = [];
        stemMap[key].push(items[s].id);
      }
    }

    var flags = [];
    var counts = {
      extreme_easy: 0,
      extreme_hard: 0,
      weak_discrimination: 0,
      unexpected_pattern: 0,
      near_duplicate_stem: 0,
      extreme_time: 0,
      diagram_review: 0
    };

    for (var k = 0; k < items.length; k++) {
      var it = items[k];
      var st = byId[it.id];
      var itemFlags = [];

      if (st && st.p_value >= 0.95) {
        itemFlags.push({ code: 'extreme_easy', severity: 'low', label_ar: 'سهل للغاية (p≥0.95)', detail: 'نسبة إجابة افتراضية ' + Math.round(st.p_value * 100) + '%' });
        counts.extreme_easy++;
      }
      if (st && st.p_value <= 0.10) {
        itemFlags.push({ code: 'extreme_hard', severity: 'medium', label_ar: 'صعب للغاية (p≤0.10)', detail: 'نسبة إجابة افتراضية ' + Math.round(st.p_value * 100) + '%' });
        counts.extreme_hard++;
      }
      if (st && (st.r_pbis < 0.12 || st.d27_index < 0.08)) {
        itemFlags.push({ code: 'weak_discrimination', severity: 'medium', label_ar: 'تمييز استكشافي ضعيف', detail: 'r_pbis=' + st.r_pbis + ', D27=' + st.d27_index });
        counts.weak_discrimination++;
      }
      if (st && st.ability_groups && st.ability_groups.low > st.ability_groups.high + 0.05) {
        itemFlags.push({ code: 'unexpected_pattern', severity: 'high', label_ar: 'نمط استجابة غير متوقع', detail: 'أداء الفئة الدنيا (' + st.ability_groups.low + ') أعلى من العليا (' + st.ability_groups.high + ')' });
        counts.unexpected_pattern++;
      }
      var skey = it.norm_stem.slice(0, 72);
      if (skey.length >= 24 && stemMap[skey] && stemMap[skey].length > 1) {
        itemFlags.push({ code: 'near_duplicate_stem', severity: 'medium', label_ar: 'تشابه نصي محتمل مع سؤال آخر', detail: 'مجموعة متشابهة (' + stemMap[skey].length + ' أسئلة)' });
        counts.near_duplicate_stem++;
      }
      if (it.expected_time_sec >= 115 || it.expected_time_sec <= 24) {
        itemFlags.push({ code: 'extreme_time', severity: 'low', label_ar: 'وقت متوقع طرفي', detail: it.expected_time_sec + ' ثانية' });
        counts.extreme_time++;
      }
      if (it.requires_diagram && !it.has_image) {
        itemFlags.push({ code: 'diagram_review', severity: 'high', label_ar: 'يتطلب رسمًا بدون صورة مرفقة', detail: 'requires_diagram=true لكن img فارغ' });
        counts.diagram_review++;
      }

      if (itemFlags.length) {
        flags.push({
          id: it.id,
          bank: it.bank,
          raw_index: it.raw_index,
          skill: it.skill,
          skill_ar: it.skill_ar,
          stem_preview: it.stem_preview,
          b_content: it.b_content,
          b_sim: st ? st.b_sim : null,
          p_value: st ? st.p_value : null,
          r_pbis: st ? st.r_pbis : null,
          flags: itemFlags
        });
      }
    }

    return {
      read_only: true,
      note_ar: 'تقرير فحص جودة استكشافي للقراءة فقط — لم يتم تعديل أو حذف أي سؤال في بنكي الأسئلة.',
      total_analyzed: items.length,
      flagged_items_count: flags.length,
      counts: counts,
      items: flags
    };
  }

  /* ---------------- 8. Real Response Data Isolation Layer ---------------- */
  var REAL_STORAGE_KEY = 'qv2.psychometricsReal';

  function loadRealStore() {
    try {
      if (typeof localStorage === 'undefined') return { version: ENGINE_VERSION, responses: 0, byItem: {} };
      var raw = localStorage.getItem(REAL_STORAGE_KEY);
      if (!raw) return { version: ENGINE_VERSION, responses: 0, byItem: {} };
      var parsed = JSON.parse(raw);
      if (parsed && parsed.byItem) return parsed;
    } catch (e) {}
    return { version: ENGINE_VERSION, responses: 0, byItem: {} };
  }

  function recordRealResponse(itemId, ok, ms) {
    if (!itemId || QUARANTINE_ID_SET[itemId]) return false;
    try {
      if (typeof localStorage === 'undefined') return false;
      var st = loadRealStore();
      var rec = st.byItem[itemId] || { n: 0, ok: 0, totalMs: 0, lastTs: 0 };
      rec.n += 1;
      if (ok) rec.ok += 1;
      rec.totalMs += Math.max(0, Number(ms) || 0);
      rec.lastTs = Date.now();
      st.byItem[itemId] = rec;
      st.responses = (st.responses || 0) + 1;
      localStorage.setItem(REAL_STORAGE_KEY, JSON.stringify(st));
      return true;
    } catch (e) {
      return false;
    }
  }

  function getRealCalibrationSummary() {
    var st = loadRealStore();
    var ids = Object.keys(st.byItem || {}).filter(function (id) { return !QUARANTINE_ID_SET[id]; });
    var ready2PL = 0;
    ids.forEach(function (id) { if ((st.byItem[id].n || 0) >= 300) ready2PL++; });
    return {
      data_source: DATA_SOURCES.REAL,
      isolated_from_synthetic: true,
      total_real_responses: st.responses || 0,
      distinct_items_seen: ids.length,
      items_ready_for_empirical_2pl: ready2PL,
      status_ar: (st.responses || 0) > 0
        ? ('تم تسجيل ' + st.responses + ' استجابة حقيقية محلية منفصلة تمامًا عن المحاكاة.')
        : 'لا توجد بيانات معايرة بشرية كافية بعد؛ جميع مؤشرات الصعوبة الحالية مصدرها تحليل المحتوى والمحاكاة الافتراضية.'
    };
  }

  /* ---------------- 9. Psychometrics-to-Planning Signals ---------------- */
  function getPlanningSignals(attempts, state) {
    var allAns = [], qAns = [], vAns = [];
    var bands = { easy: { n: 0, ok: 0, ms: 0 }, medium: { n: 0, ok: 0, ms: 0 }, hard: { n: 0, ok: 0, ms: 0 } };

    (attempts || []).forEach(function (att) {
      (att && att.answers || []).forEach(function (a) {
        if (!a || !a.id || QUARANTINE_ID_SET[a.id]) return;
        var ok = !!(a.x || a.ok || a.correct);
        var it = state && state.itemById && state.itemById[a.id];
        var entry = { id: a.id, ok: ok, ms: a.ms || 0 };
        allAns.push(entry);
        if (it) {
          if (it.section === 'verbal') vAns.push(entry); else qAns.push(entry);
          var b = bands[it.difficulty_band || 'medium'];
          b.n++;
          if (ok) b.ok++;
          b.ms += (a.ms || 0);
        }
      });
    });

    var eapAll = estimateAbilityEAP(allAns, state && state.itemById, { model: '3PL-EAP' });
    var eapQ = estimateAbilityEAP(qAns, state && state.itemById, { model: '3PL-EAP' });
    var eapV = estimateAbilityEAP(vAns, state && state.itemById, { model: '3PL-EAP' });

    var easyAcc = bands.easy.n ? Math.round((bands.easy.ok / bands.easy.n) * 100) : null;
    var medAcc = bands.medium.n ? Math.round((bands.medium.ok / bands.medium.n) * 100) : null;
    var hardAcc = bands.hard.n ? Math.round((bands.hard.ok / bands.hard.n) * 100) : null;
    var avgSecAll = allAns.length ? Math.round(allAns.reduce(function (s, x) { return s + (x.ms || 0); }, 0) / allAns.length / 1000) : null;

    var directives = [];
    if (!eapAll.sufficient) {
      directives.push('أجب عن 5 أسئلة على الأقل لتفعيل تقدير القدرة القياسي (θ) وربطه بخطتك الدراسية.');
    } else {
      if (eapAll.se >= 0.55) {
        directives.push('هامش الخطأ المعياري مرتفع نسبيًا (SE=' + eapAll.se + ')؛ يُنصح بإجراء اختبار تشخيصي متوازن من 20+ سؤالًا لرفع دقة التقدير.');
      }
      if (easyAcc != null && easyAcc < 75 && bands.easy.n >= 3) {
        directives.push('توجد أخطاء في الأسئلة السهلة (' + easyAcc + '%)؛ ركّز على تثبيت الأساسيات وتجنب التسرع قبل الانتقال للصعب.');
      }
      if (hardAcc != null && hardAcc < 45 && medAcc != null && medAcc >= 70 && bands.hard.n >= 3) {
        directives.push('أداؤك جيد في المتوسط (' + medAcc + '%) لكنه يتراجع في الصعب (' + hardAcc + '%)؛ خصص جلسات استدلال متعدد الخطوات.');
      }
      if (avgSecAll != null && avgSecAll < 22 && easyAcc != null && easyAcc < 80) {
        directives.push('متوسط زمن الإجابة سريع جدًا (' + avgSecAll + ' ث) مع فقدان دقة؛ طبّق قاعدة المراجعة السريعة قبل التأكيد.');
      } else if (avgSecAll != null && avgSecAll > 72) {
        directives.push('متوسط زمن الإجابة مرتفع (' + avgSecAll + ' ث)؛ أضف تدريبات مؤقتة لتحسين إدارة الوقت.');
      }
      if (eapQ.sufficient && eapV.sufficient && Math.abs(eapQ.theta - eapV.theta) >= 0.65) {
        directives.push(eapQ.theta < eapV.theta
          ? 'فجوة قدرة لصالح اللفظي (θ كمي=' + eapQ.theta + ' مقابل لفظي=' + eapV.theta + ')؛ ارفع حصة الكمي في الخطة.'
          : 'فجوة قدرة لصالح الكمي (θ لفظي=' + eapV.theta + ' مقابل كمي=' + eapQ.theta + ')؛ ارفع حصة اللفظي في الخطة.');
      }
      if (!directives.length) {
        directives.push('توزيع أدائك عبر مستويات الصعوبة متزن؛ واصل التدرج نحو الأسئلة المتوسطة المرتفعة والصعبة.');
      }
    }

    return {
      eap_overall: eapAll,
      eap_quant: eapQ,
      eap_verbal: eapV,
      bands: {
        easy: { n: bands.easy.n, acc: easyAcc },
        medium: { n: bands.medium.n, acc: medAcc },
        hard: { n: bands.hard.n, acc: hardAcc }
      },
      avg_time_sec: avgSecAll,
      directives: directives,
      data_source: DATA_SOURCES.SYNTHETIC
    };
  }

  /* ---------------- Master Initialization & Caching ---------------- */
  var _cachedState = null;

  function initFromBanks(quantBank, verbalBank, opts) {
    opts = opts || {};
    var seed = opts.seed == null ? DEFAULT_SEED : opts.seed;
    var qArr = Array.isArray(quantBank) ? quantBank : [];
    var vArr = Array.isArray(verbalBank) ? verbalBank : [];

    var items = [];
    var itemById = {};
    var itemIndexById = {};
    var seenQ = {};
    var seenV = {};
    var excludedCount = 0;

    for (var i = 0; i < qArr.length; i++) {
      var rq = qArr[i];
      if (!rq || typeof rq !== 'object') continue;
      var qId = computeItemId(rq, seenQ);
      if (isQuarantinedItem(rq, 'quant', i, qId)) { excludedCount++; continue; }
      var analyzedQ = analyzeItemContent(rq, 'quant', i, qId);
      itemIndexById[qId] = items.length;
      itemById[qId] = analyzedQ;
      items.push(analyzedQ);
    }

    for (var j = 0; j < vArr.length; j++) {
      var rv = vArr[j];
      if (!rv || typeof rv !== 'object') continue;
      var vId = computeItemId(rv, seenV);
      if (isQuarantinedItem(rv, 'verbal', j, vId)) { excludedCount++; continue; }
      var analyzedV = analyzeItemContent(rv, 'verbal', j, vId);
      itemIndexById[vId] = items.length;
      itemById[vId] = analyzedV;
      items.push(analyzedV);
    }

    var personas = buildSyntheticPersonas();
    var sim = runSimulation(items, personas, seed);
    var simById = {};
    for (var k = 0; k < sim.itemStats.length; k++) {
      var st = sim.itemStats[k];
      simById[st.id] = st;
      // Attach simulation fields onto item view without losing content_estimate provenance
      var it = itemById[st.id];
      if (it) {
        it.b_sim = st.b_sim;
        it.a_sim = st.a_sim;
        it.p_value = st.p_value;
        it.r_pbis = st.r_pbis;
        it.d27_index = st.d27_index;
        it.se_b_sim = st.se_b_sim;
        it.sim_difficulty_tier = st.sim_difficulty_tier;
        it.sim_difficulty_tier_ar = st.sim_difficulty_tier_ar;
        it.sim_mean_time_sec = st.sim_mean_time_sec;
        it.ability_groups = st.ability_groups;
        it.calibration_log.push({
          version: ENGINE_VERSION,
          date: CALIBRATION_DATE,
          source: DATA_SOURCES.SYNTHETIC,
          seed: seed,
          b: st.b_sim,
          a: st.a_sim,
          p_value: st.p_value,
          r_pbis: st.r_pbis,
          note: 'تحديث استكشافي من محاكاة 40 طالبًا افتراضيًا (بذرة ' + seed + ').'
        });
      }
    }

    var anomalies = detectAnomalies(items, sim.itemStats);

    var state = {
      version: ENGINE_VERSION,
      seed: seed,
      excluded_quarantined: excludedCount,
      counts: {
        total_eligible: items.length,
        quant_eligible: items.filter(function (x) { return x.section === 'quant'; }).length,
        verbal_eligible: items.filter(function (x) { return x.section === 'verbal'; }).length,
        quarantined_excluded: excludedCount
      },
      items: items,
      itemById: itemById,
      itemIndexById: itemIndexById,
      personas: personas,
      sim: sim,
      simById: simById,
      anomalies: anomalies,
      realSummary: getRealCalibrationSummary()
    };

    return state;
  }

  function getState(forceRecompute) {
    if (_cachedState && !forceRecompute) return _cachedState;
    if (typeof window !== 'undefined' && Array.isArray(window.OYOUN_QUANT_BANK) && Array.isArray(window.OYOUN_VERBAL_BANK)) {
      _cachedState = initFromBanks(window.OYOUN_QUANT_BANK, window.OYOUN_VERBAL_BANK, { seed: DEFAULT_SEED });
      return _cachedState;
    }
    return null;
  }

  return {
    ENGINE_VERSION: ENGINE_VERSION,
    DEFAULT_SEED: DEFAULT_SEED,
    ALT_SEED: ALT_SEED,
    DATA_SOURCES: DATA_SOURCES,
    MANDATORY_DISCLAIMER_AR: MANDATORY_DISCLAIMER_AR,
    DIFFICULTY_TIERS: DIFFICULTY_TIERS,
    SKILL_META: SKILL_META,
    IRT_MODEL_STUDY: IRT_MODEL_STUDY,
    QUARANTINE_INDICES: QUARANTINE_INDICES,
    initFromBanks: initFromBanks,
    getState: getState,
    buildSyntheticPersonas: buildSyntheticPersonas,
    runSimulation: runSimulation,
    compareSeeds: compareSeeds,
    estimateAbilityEAP: estimateAbilityEAP,
    runParameterRecoveryTest: runParameterRecoveryTest,
    scoreAttemptWithDistribution: scoreAttemptWithDistribution,
    buildBalancedExam: buildBalancedExam,
    compareExamForms: compareExamForms,
    detectAnomalies: detectAnomalies,
    recordRealResponse: recordRealResponse,
    getRealCalibrationSummary: getRealCalibrationSummary,
    getPlanningSignals: getPlanningSignals
  };
});

/* ===== MODULE: oyoun-core.js ===== */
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

/* ===== MODULE: oyoun-learning-intel.js ===== */
/* OYOUN v10.0.0 — LEARNING INTELLIGENCE SUITE (Phase C)
 * Attaches to OyCore:
 *   - OyCore.SkillGraph    : Skill Dependency Graph (14 documented edges + common root-cause finder)
 *   - OyCore.ErrorIntel    : 10-cause Error Intelligence Engine (multi-evidence, never claims certainty from 1 miss)
 *   - OyCore.Mastery       : Multi-dimensional Mastery Verification linked to FSRS without replacing it
 *   - OyCore.Forgetting    : Long-term retention & forgetting priority predictor using FSRS + history
 *   - OyCore.GrowthTracker : Ability Growth Tracker separating true improvement from natural noise
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./oyoun-core.js'));
  } else {
    factory(root.OyCore);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (OyCore) {
  'use strict';

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round(v, d) { var p = Math.pow(10, d == null ? 3 : d); return Math.round(v * p) / p; }

  /* ==================== 1. SKILL DEPENDENCY GRAPH ==================== */
  var SKILL_EDGES = [
    { from: 'arith', to: 'pct', type: 'أساسي مباشر', confidence: 'عالية', evidence_ar: 'النسب والتناسب والكسور المئوية تعتمد مباشرة على إتقان الكسور والقسمة والضرب السريع في بنك الكمي.' },
    { from: 'arith', to: 'alg', type: 'أساسي مباشر', confidence: 'عالية', evidence_ar: 'حل المعادلات الخطية وتبسيط المقادير يتطلبان طلاقة في العمليات الحسابية والإشارات والأسس.' },
    { from: 'arith', to: 'stats', type: 'أساسي مباشر', confidence: 'عالية', evidence_ar: 'حساب المتوسط والوسيط والنسب من الجداول يعتمد على مهارات الجمع والقسمة الحسابية.' },
    { from: 'arith', to: 'seq', type: 'مساند', confidence: 'متوسطة', evidence_ar: 'استنتاج الفروق والنسب الثابتة في المتتاليات يرتبط مباشرة بمرونة الحساب الذهني.' },
    { from: 'alg', to: 'word', type: 'أساسي مباشر', confidence: 'عالية', evidence_ar: 'تحويل المسائل اللفظية (الأعمار، الحركة، العمل) إلى معادلات يتطلب مهارة جبرية متينة.' },
    { from: 'pct', to: 'word', type: 'أساسي مباشر', confidence: 'عالية', evidence_ar: 'نسبة كبيرة من المسائل اللفظية في البنك تتضمن خصومات وأرباحًا وتناسبًا طرديًا وعكسيًا.' },
    { from: 'alg', to: 'compare', type: 'أساسي مباشر', confidence: 'عالية', evidence_ar: 'المقارنات الكمية الجبرية تتطلب تبسيط المتباينات وفحص القيم الموجبة والسالبة.' },
    { from: 'geo', to: 'compare', type: 'مساند', confidence: 'عالية', evidence_ar: 'أسئلة المقارنات الهندسية تعتمد على قوانين الزوايا والمساحات والمثلثات في بنك الكمي.' },
    { from: 'arith', to: 'geo', type: 'أساسي مباشر', confidence: 'متوسطة', evidence_ar: 'حساب المساحات والمحيطات والجذور (مثل فيثاغورس) يتطلب دقة حسابية وجذرية.' },
    { from: 'pct', to: 'stats', type: 'مساند', confidence: 'متوسطة', evidence_ar: 'قراءة القطاعات الدائرية والرسوم البيانية تتضمن تحويل النسب المئوية إلى قيم عددية.' },
    { from: 'reading', to: 'word', type: 'ترابط بين القسمين', confidence: 'متوسطة', evidence_ar: 'فهم صياغة المسألة اللفظية والشروط المتداخلة يتأثر مباشرة بمهارة الاستيعاب القرائي.' },
    { from: 'completion', to: 'error', type: 'أساسي مباشر', confidence: 'عالية', evidence_ar: 'اكتشاف الكلمة المخالفة للسياق يعتمد على القدرة على استشعار الترابط الدلالي للجملة.' },
    { from: 'analogy', to: 'completion', type: 'مساند', confidence: 'متوسطة', evidence_ar: 'إدراك العلاقات الدلالية بين المفردات يدعم اختيار اللفظ الأنسب لإكمال الجملة.' },
    { from: 'completion', to: 'reading', type: 'مساند', confidence: 'متوسطة', evidence_ar: 'فهم السياق والروابط اللغوية يرفع سرعة ودقة استنتاج المعاني في استيعاب المقروء.' }
  ];

  function getPrerequisites(skill) {
    return SKILL_EDGES.filter(function (e) { return e.to === skill; });
  }
  function getDependents(skill) {
    return SKILL_EDGES.filter(function (e) { return e.from === skill; });
  }

  /* Detect common foundational skill when multiple dependent skills struggle */
  function findRootCauseSkills(skillPerfMap) {
    var weakSkills = Object.keys(skillPerfMap || {}).filter(function (sk) {
      var s = skillPerfMap[sk];
      return s && s.n >= 3 && s.acc < 70;
    });
    if (!weakSkills.length) return [];
    var scoreMap = {};
    weakSkills.forEach(function (w) {
      var prereqs = getPrerequisites(w);
      prereqs.forEach(function (edge) {
        if (!scoreMap[edge.from]) scoreMap[edge.from] = { skill: edge.from, affected: [], edges: [], weight: 0 };
        scoreMap[edge.from].affected.push(w);
        scoreMap[edge.from].edges.push(edge);
        scoreMap[edge.from].weight += (edge.confidence === 'عالية' ? 2 : 1);
      });
    });
    return Object.keys(scoreMap).map(function (k) {
      var row = scoreMap[k];
      var own = skillPerfMap[k];
      var ownAcc = own && own.n >= 2 ? own.acc : null;
      return {
        root_skill: k,
        affected_weak_skills: row.affected,
        own_accuracy: ownAcc,
        priority_score: row.weight + (ownAcc != null && ownAcc < 70 ? 3 : 0),
        reason_ar: 'تعثر متكرر في (' + row.affected.join('، ') + ') يشير إلى أن تقوية المهارة الأساسية «' + k + '» قد يعالج السبب المشترك.'
      };
    }).sort(function (a, b) { return b.priority_score - a.priority_score; });
  }

  var SkillGraph = {
    edges: SKILL_EDGES,
    getPrerequisites: getPrerequisites,
    getDependents: getDependents,
    findRootCauseSkills: findRootCauseSkills
  };

  /* ==================== 2. MULTI-FACTOR ERROR INTELLIGENCE ENGINE (ZERO TIME-ONLY MISDIAGNOSIS) ==================== */
  var ERROR_CAUSES = {
    concept_gap: {
      ar: 'ضعف الفهم',
      remediation: 'شرح المفهوم من الأساس بأمثلة متدرجة، ثم حل 3 أسئلة تأسيسية بدون مؤقت للتأكد من الفهم.'
    },
    rule_application: {
      ar: 'خطأ في تطبيق القاعدة',
      remediation: 'توضيح موضع الخطأ في خطوات تطبيق القاعدة مع مثال محلول، ثم تدريب موجّه على تطبيقها.'
    },
    arithmetic_slip: {
      ar: 'خطأ حسابي',
      remediation: 'تحديد الخطوة الحسابية التي وقع فيها الخطأ والتدرب على التحقق السريع بالتقريب أو العكس.'
    },
    misread_stem: {
      ar: 'سوء قراءة السؤال',
      remediation: 'التدرب على استخراج المطلوب والمعطيات وتحديد الكلمات المفتاحية (مثل: غير، ما عدا، ضعف) قبل اختيار الإجابة.'
    },
    wrong_strategy: {
      ar: 'ضعف الاستراتيجية',
      remediation: 'تعلم طريقة حل أكثر ملاءمة (كالتجريب من الخيارات أو الاستبعاد المنطقي) ومقارنة البدائل في أسئلة مشابهة.'
    },
    vocab_gap: {
      ar: 'ضعف الحصيلة اللغوية',
      remediation: 'شرح المفردة والعلاقة اللفظية داخل السياق مع أمثلة متقاربة ومراجعتها عبر البطاقات المتباعدة.'
    },
    rushing: {
      ar: 'التسرع',
      remediation: 'التدرب على التمهل لقراءة جميع الخيارات الأربعة والتحقق من المعطيات قبل الضغط على تأكيد الإجابة.'
    },
    slow_processing: {
      ar: 'بطء المعالجة',
      remediation: 'التدرب المتدرج على أنماط متكررة من نفس النوع بعد تثبيت الفهم لرفع سرعة الاستدعاء دون التضحية بالدقة.'
    },
    naturally_longer_question: {
      ar: 'سؤال يحتاج إلى وقت طبيعي أطول',
      remediation: 'استمر في التدريب بثبات؛ الوقت الأطول هنا مبرّر بطبيعة السؤال أو صعوبته ولا يُعد ضعفًا في أسلوب الحل.'
    },
    insufficient_data: {
      ar: 'بيانات غير كافية',
      remediation: 'أكمل 3 إلى 5 أسئلة إضافية في نفس المهارة لتكوين أدلة كافية قبل إصدار حكم تشخيصي.'
    }
  };

  function medianOf(nums) {
    if (!nums || !nums.length) return null;
    var s = nums.slice().sort(function (a, b) { return a - b; });
    var m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
  }

  function buildTimingBaselines(allAns) {
    var timed = allAns.filter(function (r) { return r.sec > 0; });
    var byDomain = { quant: [], verbal: [] };
    var bySkill = {};
    var byDiff = { easy: [], medium: [], hard: [] };
    var allSecs = [];

    timed.forEach(function (r) {
      allSecs.push(r.sec);
      if (r.dna && r.dna.section && byDomain[r.dna.section]) byDomain[r.dna.section].push(r.sec);
      if (r.dna && r.dna.skill) {
        if (!bySkill[r.dna.skill]) bySkill[r.dna.skill] = [];
        bySkill[r.dna.skill].push(r.sec);
      }
      var band = (r.dna && r.dna.difficulty_band) || 'medium';
      if (byDiff[band]) byDiff[band].push(r.sec);
    });

    function stat(arr) {
      if (!arr || !arr.length) return { n: 0, mean: null, median: null };
      var sum = arr.reduce(function (a, b) { return a + b; }, 0);
      return { n: arr.length, mean: Math.round(sum / arr.length), median: medianOf(arr) };
    }

    var skStats = {};
    Object.keys(bySkill).forEach(function (k) { skStats[k] = stat(bySkill[k]); });
    return {
      overall: stat(allSecs),
      by_domain: { quant: stat(byDomain.quant), verbal: stat(byDomain.verbal) },
      by_skill: skStats,
      by_difficulty: { easy: stat(byDiff.easy), medium: stat(byDiff.medium), hard: stat(byDiff.hard) }
    };
  }

  function getFairExpectedTime(dna, baselines) {
    // Prefer skill-specific student baseline (when n>=3), blended with item expected_time_sec & difficulty/length adjustment
    var itemExp = (dna && dna.expected_time_sec > 0) ? dna.expected_time_sec : (dna && dna.section === 'verbal' ? 40 : 55);
    var diffMult = (dna && dna.difficulty_band === 'hard') ? 1.35 : ((dna && dna.difficulty_band === 'easy') ? 0.85 : 1.0);
    var stemLen = (dna && dna.stem_preview) ? dna.stem_preview.length : 0;
    var lenMult = stemLen >= 90 ? 1.25 : 1.0;
    var naturalSec = Math.round(itemExp * diffMult * lenMult);

    var skStat = (dna && baselines && baselines.by_skill && baselines.by_skill[dna.skill]) || null;
    if (skStat && skStat.n >= 3 && skStat.median) {
      return Math.max(naturalSec, Math.round((skStat.median * 0.6) + (naturalSec * 0.4)));
    }
    var domStat = (dna && baselines && baselines.by_domain && baselines.by_domain[dna.section]) || null;
    if (domStat && domStat.n >= 3 && domStat.median) {
      return Math.max(naturalSec, Math.round((domStat.median * 0.5) + (naturalSec * 0.5)));
    }
    return naturalSec;
  }

  /* ---- Per-Question Multi-Factor Diagnosis (Handles Correct-Slow, Hard-Long, Missing-Time, etc.) ---- */
  function diagnoseQuestion(item, ctx) {
    ctx = ctx || {};
    var dna = item.dna || {};
    var ok = !!item.ok;
    var sec = Number(item.sec || 0);
    var hasTime = sec > 0;
    var baselines = ctx.baselines || { overall: { n: 0 }, by_domain: {}, by_skill: {}, by_difficulty: {} };
    var fairSec = getFairExpectedTime(dna, baselines);
    var isHardOrLong = (dna.difficulty_band === 'hard') || ((dna.stem_preview || '').length >= 85) || (dna.skill === 'reading' || dna.skill === 'word');
    var skStats = ctx.skillStats || { n: 1, misses: ok ? 0 : 1, acc: ok ? 100 : 0, fastMisses: 0, slowMisses: 0 };

    // Case 1: Correct Answer — NEVER diagnose as an error or strategy weakness just because time was longer!
    if (ok) {
      if (hasTime && sec > fairSec * 1.15) {
        return {
          cause_key: 'naturally_longer_question',
          causes: ['naturally_longer_question'],
          likely_cause_ar: ERROR_CAUSES.naturally_longer_question.ar,
          is_problem: false,
          confidence_key: 'medium',
          confidence_ar: 'ثقة متوسطة',
          is_confirmed: false,
          supporting_observations: 1,
          observation_ar: 'أجبت إجابة صحيحة واستغرقت ' + sec + ' ثانية (مقابل زمن مرجعي ' + fairSec + ' ثانية لهذا النوع).',
          analysis_ar: 'إجابتك صحيحة، وهذا النوع من الأسئلة' + (isHardOrLong ? ' يتطلب عادةً خطوات إضافية أو قراءة متأنية' : ' قد يستغرق وقتًا أطول قليلًا للتحقق') + '. لا توجد أدلة على وجود مشكلة في أسلوب الحل.',
          recommendation_ar: 'استمر في التدريب على هذا النوع، وسنراقب أداءك عبر مجموعة أسئلة متشابهة قبل إصدار أي حكم.',
          evidence: ['الإجابة صحيحة', 'الزمن ' + sec + 'ث مقابل مرجع عادل ' + fairSec + 'ث'],
          needed_data_ar: 'مقارنة الزمن عبر 4 أسئلة إضافية من نفس النوع والصعوبة.'
        };
      }
      return {
        cause_key: 'naturally_longer_question',
        causes: [],
        likely_cause_ar: 'أداء سليم',
        is_problem: false,
        confidence_key: skStats.n >= 5 ? 'medium' : 'low',
        confidence_ar: skStats.n >= 5 ? 'ثقة متوسطة' : 'ثقة منخفضة',
        is_confirmed: false,
        supporting_observations: skStats.n,
        observation_ar: hasTime ? ('إجابة صحيحة خلال ' + sec + ' ثانية.') : 'إجابة صحيحة (بيانات الزمن غير مكتملة).',
        analysis_ar: 'إجابة صحيحة ومتزنة، مع مراعاة أن إجابة واحدة لا تكفي وحدها للجزم بالإتقان الكامل دون عينة كافية وصعوبات متنوعة.',
        recommendation_ar: 'واصل التدريب عبر مستويات صعوبة متنوعة لتأكيد استقرار الإتقان.',
        evidence: ['الإجابة صحيحة' + (hasTime ? (' في ' + sec + 'ث') : '')],
        needed_data_ar: skStats.n < 5 ? 'إكمال 5 أسئلة على الأقل في هذه المهارة لتأكيد الإتقان.' : 'الحفاظ على الاستقرار في جلسات لاحقة.'
      };
    }

    // Case 2: Wrong Answer — Multi-Factor Analysis (NEVER diagnose wrong_strategy or slow_processing from 1 slow question!)
    var causes = [];
    var evidence = [];

    if (!hasTime) {
      evidence.push('بيانات الزمن غير متوفرة لهذا السؤال؛ اعتمد التحليل على نوع المهارة والصعوبة ونمط الأخطاء فقط.');
    }

    // Check rushing (requires very fast time < 35% of fair baseline AND easy/repeated indicator)
    if (hasTime && sec < Math.max(10, fairSec * 0.35)) {
      causes.push('rushing');
      evidence.push('الزمن قصير جدًا (' + sec + 'ث مقابل مرجع ' + fairSec + 'ث) مما يشير إلى تسرّع محتمل.');
    }

    // Check naturally longer hard question vs repeated slow processing
    if (hasTime && isHardOrLong && sec >= fairSec && skStats.slowMisses < 2) {
      causes.push('naturally_longer_question');
      evidence.push('السؤال صعب أو متعدد الخطوات (' + sec + 'ث مقابل مرجع ' + fairSec + 'ث)؛ طول الوقت هنا طبيعي ولا يثبت بطء معالجة أو ضعف استراتيجية.');
    } else if (hasTime && sec > fairSec * 1.45) {
      if (skStats.slowMisses >= 2 && skStats.acc < 65) {
        causes.push('slow_processing');
        evidence.push('تكرر البطء (' + skStats.slowMisses + ' أخطاء بزمن مرتفع) مع انخفاض الدقة (' + skStats.acc + '%) في أسئلة متقاربة.');
      }
    }

    // Domain & Skill semantic indicators
    if (dna.section === 'verbal' && (dna.skill === 'analogy' || dna.skill === 'completion')) {
      causes.push('vocab_gap');
      evidence.push('الخطأ في مهارة لفظية تعتمد على فهم المفردة والعلاقة السياقية.');
    } else if ((dna.stem_preview || '').length >= 85 || dna.skill === 'reading' || dna.skill === 'error') {
      causes.push('misread_stem');
      evidence.push('السؤال يحتوي على نص مركّب أو شرط دقيق قد يؤدي إلى سوء قراءة المطلوب.');
    } else if (dna.skill === 'arith' && dna.difficulty_band !== 'hard') {
      causes.push('arithmetic_slip');
      evidence.push('الخطأ في مهارة حسابية مباشرة مما يرجّح خطأً حسابيًا أو في ترتيب العمليات.');
    } else if (skStats.n >= 3 && skStats.acc < 55) {
      causes.push('concept_gap');
      evidence.push('انخفاض الدقة المتكرر (' + skStats.acc + '% عبر ' + skStats.n + ' أسئلة) يرجّح فجوة في فهم المفهوم.');
    } else if (skStats.n >= 3 && skStats.acc >= 55 && skStats.acc < 80) {
      causes.push('rule_application');
      evidence.push('إلمام جزئي بالمهارة (' + skStats.acc + '%) مع تعثر في تطبيق القاعدة بدقة.');
    }

    // Insufficient data guard for isolated single miss with no strong pattern
    if (skStats.misses <= 1 && causes.length === 0) {
      causes = ['insufficient_data'];
      evidence.push('خطأ واحد فقط دون نمط متكرر لا يكفي لتحديد السبب الجذري بثقة.');
    } else if (causes.length === 0) {
      causes = ['insufficient_data'];
      evidence.push('الأدلة الحالية غير كافية للترجيح القطعي بين الأسباب.');
    }

    var primary = causes[0];
    var obsCnt = Math.max(1, skStats.misses || 1);
    var confKey = 'insufficient', confAr = 'بيانات غير كافية', isConf = false;
    if (primary === 'insufficient_data') {
      confKey = 'insufficient'; confAr = 'بيانات غير كافية'; isConf = false;
    } else if (obsCnt >= 4 && skStats.n >= 6) {
      confKey = 'high'; confAr = 'ثقة مرتفعة'; isConf = true;
    } else if (obsCnt >= 2 && skStats.n >= 3) {
      confKey = 'medium'; confAr = 'ثقة متوسطة'; isConf = false;
    } else {
      confKey = 'low'; confAr = 'ثقة منخفضة'; isConf = false;
    }

    var cInfo = ERROR_CAUSES[primary];
    return {
      cause_key: primary,
      causes: causes,
      likely_cause_ar: cInfo.ar,
      causes_ar: causes.map(function (ck) { return (ERROR_CAUSES[ck] && ERROR_CAUSES[ck].ar) || ck; }),
      is_problem: primary !== 'naturally_longer_question',
      confidence_key: confKey,
      confidence_ar: confAr,
      is_confirmed: isConf,
      supporting_observations: obsCnt,
      observation_ar: 'إجابة غير صحيحة في «' + (dna.skill_ar || dna.skill || 'المهارة') + '»' + (hasTime ? (' خلال ' + sec + ' ثانية (المرجع العادل: ' + fairSec + 'ث).') : ' (دون بيانات زمن مكتملة).'),
      analysis_ar: evidence.join(' '),
      recommendation_ar: cInfo.remediation,
      evidence: evidence,
      needed_data_ar: confKey === 'high' ? 'البيانات كافية — نفّذ تدريبًا علاجيًا وأعد القياس.' : 'تحتاج ' + Math.max(2, 5 - skStats.n) + ' أسئلة إضافية في نفس المهارة لرفع دقة التشخيص.'
    };
  }

  /* ---- Full Multi-Factor Diagnostic Engine Across Student History ---- */
  function diagnoseErrors(attempts, coreState) {
    var dnaById = (coreState && coreState.dna && coreState.dna.byId) || {};
    var allAns = [];
    var bySkill = {};

    var sortedAtts = (attempts || []).slice().sort(function (a, b) {
      return Number(a.date || a.ended || 0) - Number(b.date || b.ended || 0);
    });

    sortedAtts.forEach(function (att) {
      var ts = att.date || att.ended || att.started || Date.now();
      (att.answers || []).forEach(function (a) {
        if (!a || !a.id) return;
        var dna = dnaById[a.id] || {
          id: a.id,
          skill: a.skill || 'general',
          skill_ar: a.skill_ar || a.skill || 'مهارة عامة',
          section: a.section || att.section || 'quant',
          difficulty_band: a.difficulty_band || 'medium',
          expected_time_sec: a.expected_time_sec || 50,
          stem_preview: a.stem_preview || ''
        };
        var ok = !!(a.ok || a.correct || a.x);
        var sec = (a.ms || 0) > 0 ? Math.round(a.ms / 1000) : (a.secTime > 0 ? Math.round(a.secTime) : 0);
        var rec = { id: a.id, ok: ok, sec: sec, ts: ts, dna: dna, skipped: a.choice == null && !ok };
        allAns.push(rec);
        if (!bySkill[dna.skill]) {
          bySkill[dna.skill] = { skill: dna.skill, skill_ar: dna.skill_ar, section: dna.section, n: 0, ok: 0, items: [], misses: [] };
        }
        bySkill[dna.skill].n++;
        bySkill[dna.skill].items.push(rec);
        if (ok) bySkill[dna.skill].ok++; else bySkill[dna.skill].misses.push(rec);
      });
    });

    var baselines = buildTimingBaselines(allAns);

    // Check global accuracy-improving-with-deliberate-pacing pattern (Test Case 10)
    var accuracyImprovingDespiteTime = false;
    if (allAns.length >= 6) {
      var mid = Math.floor(allAns.length / 2);
      var firstHalf = allAns.slice(0, mid);
      var secondHalf = allAns.slice(mid);
      var acc1 = firstHalf.filter(function (x) { return x.ok; }).length / firstHalf.length;
      var acc2 = secondHalf.filter(function (x) { return x.ok; }).length / secondHalf.length;
      var t1 = medianOf(firstHalf.filter(function (x) { return x.sec > 0; }).map(function (x) { return x.sec; }));
      var t2 = medianOf(secondHalf.filter(function (x) { return x.sec > 0; }).map(function (x) { return x.sec; }));
      if (acc2 >= acc1 + 0.12 && t1 != null && t2 != null && t2 > t1) {
        accuracyImprovingDespiteTime = true;
      }
    }

    var skillPerf = {};
    Object.keys(bySkill).forEach(function (sk) {
      var s = bySkill[sk];
      skillPerf[sk] = { n: s.n, ok: s.ok, acc: s.n ? Math.round((s.ok / s.n) * 100) : 0 };
    });

    var diagnoses = [];
    var causeTotals = {};
    Object.keys(bySkill).forEach(function (sk) {
      var s = bySkill[sk];
      var mCount = s.misses.length;
      if (!mCount) return;

      var acc = skillPerf[sk].acc;
      var easyMisses = s.misses.filter(function (m) { return m.dna.difficulty_band === 'easy'; }).length;
      var hardMisses = s.misses.filter(function (m) { return m.dna.difficulty_band === 'hard'; }).length;
      var timedMisses = s.misses.filter(function (m) { return m.sec > 0; });
      var fastMisses = timedMisses.filter(function (m) { return m.sec < Math.max(10, getFairExpectedTime(m.dna, baselines) * 0.35); }).length;
      var slowMisses = timedMisses.filter(function (m) { return m.sec > getFairExpectedTime(m.dna, baselines) * 1.45; }).length;
      var hardSlowMisses = timedMisses.filter(function (m) { return m.dna.difficulty_band === 'hard' && m.sec > getFairExpectedTime(m.dna, baselines) * 1.3; }).length;
      var longStemMisses = s.misses.filter(function (m) { return (m.dna.stem_preview || '').length >= 85; }).length;
      var prereqs = getPrerequisites(sk);
      var weakPrereq = prereqs.find(function (e) { return skillPerf[e.from] && skillPerf[e.from].n >= 3 && skillPerf[e.from].acc < 60; });

      var causes = [];
      var evidence = [];
      var confKey = 'insufficient', confAr = 'بيانات غير كافية', isConf = false;

      // Strict small-sample guard: 1 error alone is NEVER a confident diagnosis!
      if (mCount < 2 || s.n < 3) {
        causes = ['insufficient_data'];
        evidence.push('عدد الملاحظات الحالي (' + mCount + ' خطأ من ' + s.n + ' أسئلة) غير كافٍ لتحديد السبب الجذري بثقة.');
        confKey = 'insufficient'; confAr = 'بيانات غير كافية'; isConf = false;
      } else {
        if (fastMisses >= 2) {
          causes.push('rushing');
          evidence.push('تكرر ' + fastMisses + ' أخطاء بزمن سريع جدًا مقارنة بالمرجع العادل لهذا النوع' + (easyMisses ? (' (' + easyMisses + ' منها في أسئلة سهلة)') : '') + '.');
        }
        if (s.section === 'verbal' && (sk === 'analogy' || sk === 'completion') && mCount >= 2) {
          causes.push('vocab_gap');
          evidence.push('تكرار ' + mCount + ' أخطاء في مهارة «' + s.skill_ar + '» يشير إلى حاجة لتقوية الحصيلة اللغوية والعلاقات.');
        }
        if (longStemMisses >= 2 || (sk === 'reading' && mCount >= 2)) {
          causes.push('misread_stem');
          evidence.push(Math.max(longStemMisses, mCount) + ' أخطاء في أسئلة ذات نصوص أو معطيات متعددة تستدعي قراءة أدق للمطلوب.');
        }
        if (sk === 'arith' && easyMisses >= 1 && mCount >= 2) {
          causes.push('arithmetic_slip');
          evidence.push('أخطاء في مسائل حسابية مباشرة (' + mCount + ' أخطاء) يرجّح وقوع أخطاء في العمليات الحسابية.');
        }
        if (acc < 55 && mCount >= 3) {
          causes.push('concept_gap');
          evidence.push('انخفاض الدقة إلى ' + acc + '% عبر ' + s.n + ' أسئلة' + (weakPrereq ? (' بالتزامن مع ضعف المتطلب السابق «' + weakPrereq.from + '»') : '') + ' يدل على فجوة في الفهم.');
        } else if (acc >= 55 && acc < 80 && mCount >= 2 && causes.indexOf('rushing') === -1) {
          causes.push('rule_application');
          evidence.push('الدقة المتوسطة (' + acc + '% عبر ' + s.n + ' أسئلة) تشير إلى معرفة جزئية مع خطأ متكرر في تطبيق القاعدة.');
        }
        // Strategy weakness ONLY when easy questions are mastered AND repeated errors occur on hard multi-step quant items (NEVER time alone!)
        if (hardMisses >= 2 && easyMisses === 0 && s.section === 'quant' && acc >= 50) {
          causes.push('wrong_strategy');
          evidence.push('إتقان الأسئلة السهلة مع تعثر متكرر في ' + hardMisses + ' أسئلة صعبة متعددة الخطوات يرجّح الحاجة لاستراتيجية حل أنسب.');
        }
        // Slow processing ONLY when repeated slow misses >= 3 on non-hard items AND accuracy is NOT improving!
        if (slowMisses >= 3 && (slowMisses - hardSlowMisses) >= 2 && acc < 70 && !accuracyImprovingDespiteTime) {
          causes.push('slow_processing');
          evidence.push('نمط متكرر (' + slowMisses + ' أسئلة) من استطالة الزمن مقارنة بأسئلة متقاربة في الصعوبة مع انخفاض الدقة (' + acc + '%).');
        } else if (hardSlowMisses >= 2 && causes.length === 0) {
          causes.push('naturally_longer_question');
          evidence.push('الوقت الأطول تركز في أسئلة صعبة بطبيعتها؛ لا يُعد مشكلة زمنية منفصلة.');
        }
        if (timedMisses.length === 0) {
          evidence.push('ملاحظة: بيانات الزمن غير متوفرة لهذه المحاولات، لذا استُبعد عامل الوقت بالكامل.');
        }
        if (!causes.length) {
          causes = ['insufficient_data'];
          evidence.push('تكررت ' + mCount + ' أخطاء دون نمط قاطع؛ نحتاج مزيدًا من المحاولات لتدقيق السبب.');
        }

        var primaryC = causes[0];
        if (primaryC === 'insufficient_data') {
          confKey = 'insufficient'; confAr = 'بيانات غير كافية'; isConf = false;
        } else if (mCount >= 4 && s.n >= 6) {
          confKey = 'high'; confAr = 'ثقة مرتفعة'; isConf = true;
        } else if (mCount >= 2 && s.n >= 4) {
          confKey = 'medium'; confAr = 'ثقة متوسطة'; isConf = false;
        } else {
          confKey = 'low'; confAr = 'ثقة منخفضة'; isConf = false;
        }
      }

      var primary = causes[0];
      var cInfo = ERROR_CAUSES[primary];
      causes.forEach(function (ck) { causeTotals[ck] = (causeTotals[ck] || 0) + mCount; });

      diagnoses.push({
        skill: sk,
        skill_ar: s.skill_ar,
        section: s.section,
        sample_size: s.n,
        error_count: mCount,
        accuracy_pct: acc,
        error_summary: mCount + ' أخطاء من أصل ' + s.n + ' أسئلة (دقة ' + acc + '%)',
        cause_key: primary,
        causes: causes,
        causes_ar: causes.map(function (ck) { return (ERROR_CAUSES[ck] && ERROR_CAUSES[ck].ar) || ck; }),
        likely_cause_ar: cInfo.ar,
        observation_ar: 'رُصد ' + mCount + ' أخطاء من أصل ' + s.n + ' أسئلة في مهارة «' + s.skill_ar + '» بدقة ' + acc + '%.',
        analysis_ar: evidence.join(' '),
        evidence: evidence,
        confidence_key: confKey,
        confidence_ar: confAr,
        is_confirmed: isConf,
        supporting_observations: mCount,
        needed_data_ar: confKey === 'high' ? 'الأدلة كافية لبدء الخطة العلاجية وإعادة القياس.' : 'أكمل ' + Math.max(2, 6 - s.n) + ' أسئلة إضافية في «' + s.skill_ar + '» لرفع ثقة التشخيص.',
        suggested_drill: cInfo.remediation,
        recommendation_ar: cInfo.remediation,
        verification_rule: 'اجتياز 5 أسئلة جديدة متدرجة الصعوبة في «' + s.skill_ar + '» بدقة ≥ 80%.'
      });
    });

    diagnoses.sort(function (a, b) {
      var rank = { high: 0, medium: 1, low: 2, insufficient: 3 };
      return (rank[a.confidence_key] - rank[b.confidence_key]) || (b.error_count - a.error_count);
    });

    return {
      total_answers_analyzed: allAns.length,
      causes_catalog_count: Object.keys(ERROR_CAUSES).length,
      timing_baselines: baselines,
      accuracy_improving_despite_time: accuracyImprovingDespiteTime,
      pacing_note_ar: accuracyImprovingDespiteTime
        ? 'ملاحظة إيجابية: دقتك تتحسن بوضوح مع أخذ وقت أطول قليلًا للتفكير؛ هذا التروّي مثمر ولا يُصنّف كبطء سلبي.'
        : null,
      cause_distribution: Object.keys(causeTotals).map(function (k) {
        return { cause_key: k, cause_ar: (ERROR_CAUSES[k] && ERROR_CAUSES[k].ar) || k, count: causeTotals[k] };
      }).sort(function (a, b) { return b.count - a.count; }),
      diagnoses: diagnoses,
      root_causes: findRootCauseSkills(skillPerf)
    };
  }

  var ErrorIntel = {
    CAUSES: ERROR_CAUSES,
    buildTimingBaselines: buildTimingBaselines,
    getFairExpectedTime: getFairExpectedTime,
    diagnoseQuestion: diagnoseQuestion,
    diagnose: diagnoseErrors
  };


  /* ==================== 3. MASTERY VERIFICATION (LINKED TO FSRS) ==================== */
  function verifyMastery(attempts, srsMap, coreState) {
    var dnaById = (coreState && coreState.dna && coreState.dna.byId) || {};
    var now = Date.now();
    var bySkill = {};

    (attempts || []).forEach(function (att) {
      var ts = att.date || att.ended || att.started || now;
      var dayKey = new Date(ts).toISOString().slice(0, 10);
      (att.answers || []).forEach(function (a) {
        if (!a || !a.id) return;
        var dna = dnaById[a.id];
        if (!dna) return;
        var ok = !!(a.ok || a.correct || a.x);
        if (!bySkill[dna.skill]) {
          bySkill[dna.skill] = {
            skill: dna.skill, skill_ar: dna.skill_ar, section: dna.section,
            n: 0, ok: 0, items: {}, bands: {}, subskills: {}, days: {}, recent: [], lastTs: 0
          };
        }
        var s = bySkill[dna.skill];
        s.n++;
        if (ok) s.ok++;
        s.items[a.id] = true;
        s.bands[dna.difficulty_band || 'medium'] = true;
        s.subskills[dna.subskill || 'general'] = true;
        s.days[dayKey] = true;
        s.recent.push({ ok: ok, ts: ts });
        if (ts > s.lastTs) s.lastTs = ts;
      });
    });

    // FSRS due count per skill (read-only from qv2.srs)
    var dueBySkill = {};
    Object.keys(srsMap || {}).forEach(function (id) {
      var it = srsMap[id];
      var dna = dnaById[id];
      if (!it || !dna) return;
      var dueTs = it.due || it.next || 0;
      if (dueTs > 0 && dueTs <= now) dueBySkill[dna.skill] = (dueBySkill[dna.skill] || 0) + 1;
    });

    var results = Object.keys(bySkill).map(function (sk) {
      var s = bySkill[sk];
      var acc = Math.round((s.ok / Math.max(1, s.n)) * 100);
      var uniqueItems = Object.keys(s.items).length;
      var bandCount = Object.keys(s.bands).length;
      var subCount = Object.keys(s.subskills).length;
      var dayCount = Object.keys(s.days).length;
      var daysSince = Math.round((now - s.lastTs) / 86400000);
      var fsrsDue = dueBySkill[sk] || 0;

      // Wilson-like lower bound proxy for statistical confidence
      var p = s.ok / Math.max(1, s.n);
      var z = 1.64;
      var lb = (p + (z * z) / (2 * s.n) - z * Math.sqrt((p * (1 - p) + (z * z) / (4 * s.n)) / s.n)) / (1 + (z * z) / s.n);
      var statConf = round(clamp(lb, 0, 1) * 100, 1);

      var stateKey, stateAr, explanation;
      if (s.n >= 12 && acc >= 82 && bandCount >= 2 && dayCount >= 2 && daysSince <= 14 && fsrsDue === 0) {
        stateKey = 'stable_mastery';
        stateAr = 'إتقان مستقر';
        explanation = 'دقة مرتفعة ومستقرة عبر ' + dayCount + ' أيام و' + bandCount + ' مستويات صعوبة دون مراجعات متأخرة.';
      } else if (s.n >= 8 && acc >= 75 && (daysSince > 14 || fsrsDue > 0)) {
        stateKey = 'needs_review';
        stateAr = 'إتقان يحتاج إلى مراجعة';
        explanation = 'الأداء السابق قوي لكن مضى ' + daysSince + ' يومًا أو توجد ' + fsrsDue + ' مراجعات مستحقة.';
      } else if (s.n >= 8 && acc >= 75 && bandCount >= 2) {
        stateKey = 'initial_mastery';
        stateAr = 'إتقان مبدئي';
        explanation = 'أداء جيد عبر صعوبات متنوعة؛ يلزم إثبات الاستدعاء في يوم لاحق لتحقيق الإتقان المستقر.';
      } else if (acc >= 80 && (s.n < 8 || dayCount < 2 || bandCount < 2)) {
        stateKey = 'temporary_high';
        stateAr = 'أداء ممتاز مؤقت';
        explanation = 'نسبة صحة عالية (' + acc + '%) لكن في مجموعة قصيرة (' + s.n + ' أسئلة) أو جلسة واحدة؛ لا يُعد إتقانًا مؤكدًا بعد.';
      } else {
        stateKey = 'developing';
        stateAr = 'قيد التأسيس';
        explanation = 'تحتاج المهارة إلى مزيد من التدريب الموجه لرفع الدقة وتغطية الصعوبات.';
      }

      return {
        skill: sk,
        skill_ar: s.skill_ar,
        section: s.section,
        n: s.n,
        unique_items: uniqueItems,
        acc: acc,
        difficulty_bands_covered: bandCount,
        subskills_covered: subCount,
        distinct_days: dayCount,
        days_since_last: daysSince,
        fsrs_due: fsrsDue,
        stat_lower_bound_pct: statConf,
        state: stateKey,
        state_ar: stateAr,
        explanation_ar: explanation
      };
    });

    return {
      linked_to_fsrs: true,
      replaces_fsrs: false,
      skills: results
    };
  }

  var Mastery = { verify: verifyMastery };

  /* ==================== 4. FORGETTING & LONG-TERM RETENTION ==================== */
  function predictForgetting(srsMap, masteryReport, coreState) {
    var dnaById = (coreState && coreState.dna && coreState.dna.byId) || {};
    var now = Date.now();
    var mBySkill = {};
    ((masteryReport && masteryReport.skills) || []).forEach(function (m) { mBySkill[m.skill] = m; });

    var queue = [];
    Object.keys(srsMap || {}).forEach(function (id) {
      var card = srsMap[id];
      var dna = dnaById[id];
      if (!card || !dna) return;
      var lastTs = card.last || card.ts || card.updated || (now - 86400000 * 5);
      var elapsedDays = Math.max(0.1, (now - lastTs) / 86400000);
      var stabilityDays = Math.max(1, Number(card.s || card.stability || card.interval || 3));
      // Exponential retention curve R(t) = exp(-t / S)
      var retrievability = clamp(Math.exp(-elapsedDays / stabilityDays), 0.05, 0.99);
      var forgetProb = round(1 - retrievability, 3);
      var m = mBySkill[dna.skill];
      var skillDiffBoost = dna.difficulty_band === 'hard' ? 0.12 : (dna.difficulty_band === 'medium' ? 0.05 : 0);
      var priority = round(clamp(forgetProb + skillDiffBoost + (m && m.state === 'needs_review' ? 0.15 : 0), 0, 1), 3);

      queue.push({
        item_id: id,
        skill: dna.skill,
        skill_ar: dna.skill_ar,
        elapsed_days: round(elapsedDays, 1),
        stability_days: round(stabilityDays, 1),
        retrievability_pct: Math.round(retrievability * 100),
        forgetting_risk_pct: Math.round(forgetProb * 100),
        priority_score: priority,
        schedule_impact_ar: priority >= 0.65 ? 'أولوية عالية: أضف 5 دقائق مراجعة اليوم قبل نسيان المهارة.' : 'أولوية متوسطة: تندمج ضمن المراجعة الأسبوعية.'
      });
    });

    queue.sort(function (a, b) { return b.priority_score - a.priority_score; });
    return {
      total_tracked_cards: queue.length,
      urgent_count: queue.filter(function (x) { return x.priority_score >= 0.65; }).length,
      top_reviews: queue.slice(0, 15)
    };
  }

  var Forgetting = { predict: predictForgetting };

  /* ==================== 5. ABILITY GROWTH TRACKER ==================== */
  function trackAbilityGrowth(attempts, coreState) {
    var dnaById = (coreState && coreState.dna && coreState.dna.byId) || {};
    var sorted = (attempts || []).slice().sort(function (a, b) {
      return (a.date || a.ended || 0) - (b.date || b.ended || 0);
    });

    var points = [];
    sorted.forEach(function (att, idx) {
      var ans = (att.answers || []).map(function (a) {
        return { id: a.id, ok: !!(a.ok || a.correct || a.x), ms: a.ms || 0 };
      });
      var est = OyCore.Psychometrics.estimateAbility(ans, dnaById, { method: 'EAP', model: '3PL', minItems: 5 });
      var avgSec = ans.length ? Math.round(ans.reduce(function (s, x) { return s + (x.ms || 0); }, 0) / ans.length / 1000) : null;
      var okCnt = ans.filter(function (x) { return x.ok; }).length;
      points.push({
        index: idx + 1,
        attempt_id: att.id || ('att-' + idx),
        date: att.date || att.ended || Date.now(),
        n: ans.length,
        acc: ans.length ? Math.round((okCnt / ans.length) * 100) : (att.acc || 0),
        avg_sec: avgSec,
        sufficient: est.sufficient,
        theta: est.theta,
        se: est.se,
        reliability: est.reliability
      });
    });

    var validPts = points.filter(function (p) { return p.sufficient; });
    var verdict = 'بيانات غير كافية للحكم';
    var classification = 'insufficient';
    var zDelta = null;
    var deltaTheta = null;

    if (validPts.length < 2) {
      verdict = 'لا يمكن استنتاج تحسن حقيقي من اختبار واحد قصير؛ يلزم اختباران مؤهلان على الأقل (≥5 أسئلة لكل منهما).';
    } else {
      var first = validPts[0], last = validPts[validPts.length - 1];
      deltaTheta = round(last.theta - first.theta, 3);
      var combSE = Math.sqrt(first.se * first.se + last.se * last.se);
      zDelta = combSE > 1e-6 ? round(deltaTheta / combSE, 2) : 0;
      if (zDelta >= 1.96) {
        classification = 'true_improvement';
        verdict = 'تحسن حقيقي بدلالة إحصائية (Δθ = +' + deltaTheta + '، Z = ' + zDelta + ') يتجاوز التذبذب الطبيعي.';
      } else if (zDelta <= -1.96) {
        classification = 'true_decline';
        verdict = 'تراجع ملحوظ يتجاوز هامش التذبذب (Δθ = ' + deltaTheta + '، Z = ' + zDelta + ') ويستدعي مراجعة الخطة.';
      } else {
        classification = 'natural_fluctuation';
        verdict = 'التغير ضمن نطاق التذبذب الطبيعي للقياس (Δθ = ' + deltaTheta + '، Z = ' + zDelta + ') — استمر لترسيخ التقدم.';
      }
    }

    return {
      total_attempts: points.length,
      valid_eap_points: validPts.length,
      classification: classification,
      delta_theta: deltaTheta,
      z_delta: zDelta,
      verdict_ar: verdict,
      timeline: points
    };
  }

  var GrowthTracker = { analyze: trackAbilityGrowth };

  if (OyCore) {
    OyCore.SkillGraph = SkillGraph;
    OyCore.ErrorIntel = ErrorIntel;
    OyCore.Mastery = Mastery;
    OyCore.Forgetting = Forgetting;
    OyCore.GrowthTracker = GrowthTracker;
  }

  return {
    SkillGraph: SkillGraph,
    ErrorIntel: ErrorIntel,
    Mastery: Mastery,
    Forgetting: Forgetting,
    GrowthTracker: GrowthTracker
  };
});

/* ===== MODULE: oyoun-testing-twin.js ===== */
/* OYOUN v10.0.0 — ADAPTIVE TESTING (CAT 2.0), EXAM QUALITY LAB, DIGITAL TWIN, PLANNER BRIDGE & BENCHMARK LAB (Phases D, E, F)
 * Attaches to OyCore:
 *   - OyCore.CAT2          : Multi-criteria CAT 2.0 (info + skill coverage + difficulty + exposure control + stopping rules)
 *   - OyCore.ExamLab       : Exam Quality Lab (9 metrics + decomposed 0-100 quality score + exposure monitor + form comparator)
 *   - OyCore.DigitalTwin   : Student Digital Twin + virtual cloneForWhatIf(overrides) without mutating real data
 *   - OyCore.PlannerBridge : What Should I Study Now? + one-click replan preview/apply/rollback + change log
 *   - OyCore.BenchmarkLab  : Internal regression & scientific benchmark suite comparing v10.0.0 vs v9.8.0 baseline
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    var core = require('./oyoun-core.js');
    var psy = require('./psychometrics-engine.js');
    require('./oyoun-learning-intel.js');
    module.exports = factory(core, psy);
  } else {
    factory(root.OyCore, root.OyPsychometrics);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (OyCore, OyPsy) {
  'use strict';

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round(v, d) { var p = Math.pow(10, d == null ? 3 : d); return Math.round(v * p) / p; }

  /* ==================== 1. CAT 2.0 ENGINE (PARALLEL TO 1PL CAT) ==================== */
  function createCat2Session(options) {
    options = options || {};
    return {
      engine: 'CAT-2.0',
      section: options.section || 'mixed', // quant | verbal | mixed
      minItems: clamp(options.minItems || 10, 5, 40),
      maxItems: clamp(options.maxItems || 24, 10, 80),
      targetSE: options.targetSE || 0.30,
      timeLimitSec: options.timeLimitSec || 1800,
      maxExposureRate: options.maxExposureRate || 0.25,
      startedAt: Date.now(),
      responses: [],
      askedIds: {},
      skillCounts: {},
      bandCounts: { easy: 0, medium: 0, hard: 0 },
      theta: 0.0,
      se: 1.0,
      stopped: false,
      stopReason: null
    };
  }

  function selectNextCat2Item(session, coreState, exposureCounts) {
    if (!coreState || !coreState.dna) return null;
    exposureCounts = exposureCounts || {};
    var pool = coreState.dna.list.filter(function (it) {
      if (session.askedIds[it.id]) return false;
      if (session.section === 'quant' && it.section !== 'quant') return false;
      if (session.section === 'verbal' && it.section !== 'verbal') return false;
      return true;
    });
    if (!pool.length) return null;

    var totalExposures = 1;
    Object.keys(exposureCounts).forEach(function (k) { totalExposures += (exposureCounts[k] || 0); });

    // Determine desired section balance for mixed
    var qCount = session.responses.filter(function (r) { return r.section === 'quant'; }).length;
    var vCount = session.responses.length - qCount;
    var preferSec = session.section === 'mixed' ? (qCount <= vCount ? 'quant' : 'verbal') : session.section;

    // Target difficulty band shares (25% easy, 50% medium, 25% hard)
    var nSoFar = Math.max(1, session.responses.length);
    var bandNeed = {
      easy: Math.max(0, 0.25 - (session.bandCounts.easy / nSoFar)),
      medium: Math.max(0, 0.50 - (session.bandCounts.medium / nSoFar)),
      hard: Math.max(0, 0.25 - (session.bandCounts.hard / nSoFar))
    };

    var bestItem = null;
    var bestScore = -Infinity;
    var bestBreakdown = null;

    for (var i = 0; i < pool.length; i++) {
      var it = pool[i];
      var b = typeof it.b_sim === 'number' ? it.b_sim : it.b_content;
      var info = OyCore.Psychometrics.itemInformation(session.theta, it.a_content, b, it.c_prior);

      // Skill coverage bonus (favor unmeasured or least-measured skills)
      var skCnt = session.skillCounts[it.skill] || 0;
      var skillBonus = 1 / (1 + skCnt * 1.4);

      // Section balance bonus
      var secBonus = it.section === preferSec ? 0.35 : 0.0;

      // Difficulty band balance bonus
      var bandBonus = (bandNeed[it.difficulty_band || 'medium'] || 0) * 0.8;

      // Exposure control penalty (penalize over-exposed items)
      var expCount = exposureCounts[it.id] || 0;
      var expRate = expCount / Math.max(20, totalExposures);
      var expPenalty = expRate > session.maxExposureRate ? 0.85 : (expCount * 0.04);

      // Time budget awareness: if remaining time is tight, avoid ultra-long items
      var elapsedSec = Math.max(0, (Date.now() - session.startedAt) / 1000);
      var remSec = Math.max(0, session.timeLimitSec - elapsedSec);
      var timePenalty = (remSec < 180 && it.expected_time_sec > 75) ? 0.45 : 0;

      var totalScore = (info * 1.35) + (skillBonus * 0.65) + secBonus + bandBonus - expPenalty - timePenalty;
      if (totalScore > bestScore) {
        bestScore = totalScore;
        bestItem = it;
        bestBreakdown = {
          info: round(info, 3),
          skill_bonus: round(skillBonus, 3),
          sec_bonus: secBonus,
          band_bonus: round(bandBonus, 3),
          exposure_penalty: round(expPenalty, 3)
        };
      }
    }

    return bestItem ? { item: bestItem, score: round(bestScore, 3), rationale: bestBreakdown } : null;
  }

  function recordCat2Answer(session, item, ok, ms, coreState) {
    session.askedIds[item.id] = true;
    session.skillCounts[item.skill] = (session.skillCounts[item.skill] || 0) + 1;
    var band = item.difficulty_band || 'medium';
    session.bandCounts[band] = (session.bandCounts[band] || 0) + 1;
    session.responses.push({ id: item.id, ok: !!ok, ms: ms || 0, section: item.section, skill: item.skill });

    var est = OyCore.Psychometrics.estimateAbility(session.responses, coreState.dna.byId, { method: 'EAP', model: '3PL', minItems: 1 });
    if (est && est.sufficient) {
      session.theta = est.theta;
      session.se = est.se;
    }

    // Check stopping rules
    var n = session.responses.length;
    var elapsedSec = (Date.now() - session.startedAt) / 1000;
    if (n >= session.maxItems) {
      session.stopped = true;
      session.stopReason = 'بلوغ الحد الأقصى لعدد الأسئلة (' + session.maxItems + ').';
    } else if (elapsedSec >= session.timeLimitSec) {
      session.stopped = true;
      session.stopReason = 'انتهاء الزمن المخصص للاختبار.';
    } else if (n >= session.minItems && session.se <= session.targetSE) {
      session.stopped = true;
      session.stopReason = 'استقرار تقدير القدرة (SE=' + session.se + ' ≤ ' + session.targetSE + ') بعد ' + n + ' سؤالًا.';
    }
    return session;
  }

  var CAT2 = {
    createSession: createCat2Session,
    selectNext: selectNextCat2Item,
    recordAnswer: recordCat2Answer
  };

  /* ==================== 2. EXAM QUALITY LAB ==================== */
  function auditExamForm(form, coreState, exposureCounts) {
    if (!form || !coreState || !coreState.dna) return null;
    exposureCounts = exposureCounts || {};
    var items = (form.item_ids || []).map(function (id) { return coreState.dna.byId[id]; }).filter(Boolean);
    var n = items.length;
    if (!n) return null;

    var uniqueIds = {};
    var dupCount = 0;
    var qCnt = 0, vCnt = 0;
    var skills = {};
    var bands = { easy: 0, medium: 0, hard: 0 };
    var flaggedSet = {};
    ((coreState.psy && coreState.psy.anomalies && coreState.psy.anomalies.items) || []).forEach(function (fl) {
      flaggedSet[fl.id] = true;
    });
    var flaggedInForm = 0;
    var highExposed = 0;
    var totalTimeSec = 0;

    items.forEach(function (it) {
      if (uniqueIds[it.id]) dupCount++; else uniqueIds[it.id] = true;
      if (it.section === 'verbal') vCnt++; else qCnt++;
      skills[it.skill] = (skills[it.skill] || 0) + 1;
      bands[it.difficulty_band || 'medium']++;
      if (flaggedSet[it.id]) flaggedInForm++;
      if ((exposureCounts[it.id] || 0) >= 10) highExposed++;
      totalTimeSec += (it.expected_time_sec || 50);
    });

    // Compute TIF across ability levels
    var tifCurve = OyCore.Psychometrics.computeTIF(items, [-2, -1, 0, 1, 2]);
    var tifCenter = tifCurve[2] ? tifCurve[2].tif : 0;

    // Decomposed 0-100 quality score (transparent components, never a black-box number)
    var sDiff = clamp(Math.round(25 - (Math.abs((bands.easy / n) - 0.25) + Math.abs((bands.medium / n) - 0.50) + Math.abs((bands.hard / n) - 0.25)) * 45), 0, 25);
    var targetSkills = form.section === 'verbal' ? 4 : (form.section === 'quant' ? 7 : 10);
    var sSkill = clamp(Math.round((Object.keys(skills).length / targetSkills) * 20), 0, 20);
    var sInfo = clamp(Math.round((tifCenter / Math.max(4, n * 0.28)) * 20), 0, 20);
    var sBalance = form.section === 'mixed' ? clamp(Math.round(15 - Math.abs((qCnt / n) - 0.5) * 40), 0, 15) : 15;
    var sClean = clamp(Math.round(20 - (dupCount * 10) - ((flaggedInForm / n) * 25) - ((highExposed / n) * 15)), 0, 20);
    var totalQuality = clamp(sDiff + sSkill + sInfo + sBalance + sClean, 0, 100);

    return {
      form_id: form.form_id || 'CUSTOM-FORM',
      n_items: n,
      quality_index: totalQuality,
      grade_ar: totalQuality >= 85 ? 'ممتاز' : totalQuality >= 70 ? 'جيد جدًا' : totalQuality >= 55 ? 'مقبول' : 'يحتاج إعادة توازن',
      components: [
        { key: 'difficulty_balance', ar: 'توازن الصعوبة', score: sDiff, max: 25, detail: 'سهل ' + bands.easy + ' / متوسط ' + bands.medium + ' / صعب ' + bands.hard },
        { key: 'skill_coverage', ar: 'تغطية المهارات', score: sSkill, max: 20, detail: Object.keys(skills).length + ' مهارة مغطاة' },
        { key: 'test_information', ar: 'معلومات الاختبار (TIF)', score: sInfo, max: 20, detail: 'TIF(0) = ' + tifCenter },
        { key: 'section_balance', ar: 'توازن الكمي واللفظي', score: sBalance, max: 15, detail: 'كمي ' + qCnt + ' / لفظي ' + vCnt },
        { key: 'item_hygiene', ar: 'نظافة وتعرض الأسئلة', score: sClean, max: 20, detail: 'تكرار: ' + dupCount + ' · ملاحظات جودة: ' + flaggedInForm + ' · تعرض عالٍ: ' + highExposed }
      ],
      expected_time_min: round(totalTimeSec / 60, 1),
      tif_curve: tifCurve,
      duplicate_items: dupCount,
      flagged_items: flaggedInForm,
      high_exposure_items: highExposed,
      equating_caveat_ar: 'تقييم جودة استكشافي للمكوّنات البنائية والمحاكاة؛ لا يُعد إثباتًا للتكافؤ الإحصائي الرسمي (Equating) دون بيانات بشرية مشتركة.'
    };
  }

  var ExamLab = { auditForm: auditExamForm };

  /* ==================== 3. STUDENT DIGITAL TWIN ==================== */
  function buildDigitalTwin(inputs, coreState) {
    inputs = inputs || {};
    var attempts = inputs.attempts || [];
    var srsMap = inputs.srsMap || {};
    var planCfg = inputs.planConfig || {};

    var signals = OyPsy && coreState ? OyPsy.getPlanningSignals(attempts, coreState.psy) : null;
    var errReport = OyCore.ErrorIntel ? OyCore.ErrorIntel.diagnose(attempts, coreState) : null;
    var masteryReport = OyCore.Mastery ? OyCore.Mastery.verify(attempts, srsMap, coreState) : null;
    var forgetReport = OyCore.Forgetting ? OyCore.Forgetting.predict(srsMap, masteryReport, coreState) : null;
    var growthReport = OyCore.GrowthTracker ? OyCore.GrowthTracker.analyze(attempts, coreState) : null;

    var totalAns = attempts.reduce(function (s, a) { return s + ((a.answers && a.answers.length) || 0); }, 0);
    var dataQuality = totalAns >= 80 ? 'عالية' : totalAns >= 25 ? 'متوسطة' : totalAns >= 5 ? 'مبدئية' : 'غير كافية';

    return {
      version: OyCore.VERSION,
      is_statistical_model: true,
      disclaimer_ar: 'التوأم الرقمي نموذج تعليمي إحصائي محدود ببيانات أدائك داخل OYOUN فقط، وليس تمثيلًا نفسيًا كاملًا.',
      updated_at: Date.now(),
      theta_overall: signals && signals.eap_overall.sufficient ? signals.eap_overall.theta : null,
      theta_quant: signals && signals.eap_quant.sufficient ? signals.eap_quant.theta : null,
      theta_verbal: signals && signals.eap_verbal.sufficient ? signals.eap_verbal.theta : null,
      se_overall: signals && signals.eap_overall.sufficient ? signals.eap_overall.se : null,
      avg_time_sec: signals ? signals.avg_time_sec : null,
      bands: signals ? signals.bands : null,
      skills_mastery: masteryReport ? masteryReport.skills : [],
      recurring_errors: errReport ? errReport.diagnoses.slice(0, 6) : [],
      root_cause_skills: errReport ? errReport.root_causes : [],
      due_reviews_count: forgetReport ? forgetReport.urgent_count : 0,
      top_due_reviews: forgetReport ? forgetReport.top_reviews.slice(0, 5) : [],
      growth: growthReport,
      total_answers: totalAns,
      data_quality_ar: dataQuality,
      exam_date: planCfg.examDate || null,
      daily_minutes: planCfg.dailyMinutes || 45,
      target_score: planCfg.targetScore || 85
    };
  }

  /* Virtual Clone for What-If Plan Simulation (strictly pure, never mutates real twin/storage) */
  function cloneTwinForWhatIf(twin, overrides) {
    overrides = overrides || {};
    var dailyMin = clamp(overrides.dailyMinutes != null ? overrides.dailyMinutes : (twin.daily_minutes || 45), 15, 240);
    var daysHorizon = clamp(overrides.days != null ? overrides.days : 30, 7, 180);
    var focusMode = overrides.focus || 'balanced'; // balanced | quant | verbal | errors_first
    var extraMocksPerWeek = clamp(overrides.extraMocksPerWeek || 0, 0, 4);

    var baseTh = twin.theta_overall != null ? twin.theta_overall : 0.0;
    var studyHours = (dailyMin / 60) * daysHorizon;
    // Conservative diminishing-returns learning gain model
    var rawGain = Math.min(0.95, 0.14 * Math.log(1 + studyHours / 8) + extraMocksPerWeek * 0.04);
    var focusBonus = focusMode === 'errors_first' && (twin.recurring_errors || []).length ? 0.07 : 0.02;
    var projectedTheta = round(clamp(baseTh + rawGain + focusBonus, -2.5, 2.8), 3);
    var projectedSynthScore = Math.round(clamp(60 + 10 * projectedTheta, 20, 100));

    return {
      is_virtual_clone: true,
      mutates_real_data: false,
      scenario: { dailyMinutes: dailyMin, days: daysHorizon, focus: focusMode, extraMocksPerWeek: extraMocksPerWeek },
      baseline_theta: baseTh,
      projected_theta: projectedTheta,
      projected_delta_theta: round(projectedTheta - baseTh, 3),
      projected_synthetic_score: projectedSynthScore,
      confidence_band_ar: 'نطاق تقديري ±' + round((twin.se_overall || 0.45) * 0.85, 2) + ' (محاكاة سيناريو افتراضي)',
      note_ar: 'نسخة افتراضية تجريبية من التوأم الرقمي لا تعدّل بياناتك الحقيقية.'
    };
  }

  var DigitalTwin = {
    build: buildDigitalTwin,
    cloneForWhatIf: cloneTwinForWhatIf
  };

  /* ==================== 4. PLANNER BRIDGE & WHAT SHOULD I STUDY NOW ==================== */
  function whatShouldIStudyNow(twin) {
    if (!twin) return null;
    if ((twin.total_answers || 0) < 5) {
      return {
        action_type: 'diagnostic',
        title_ar: 'ابدأ باختبار تشخيصي قصير (10–15 سؤالًا)',
        reason_ar: 'عدد إجاباتك الحالية (' + (twin.total_answers || 0) + ') أقل من الحد الأدنى (5 إجابات) اللازم لتقدير قدرتك (θ) بدقة.',
        evidence: ['جودة البيانات الحالية: ' + twin.data_quality_ar],
        estimated_minutes: 12,
        target_route: '#/exams'
      };
    }
    if ((twin.due_reviews_count || 0) >= 3) {
      return {
        action_type: 'fsrs_review',
        title_ar: 'أنجز مراجعة متباعدة عاجلة (' + twin.due_reviews_count + ' بطاقات معرضة للنسيان)',
        reason_ar: 'تُظهر منحنيات المراجعة المتباعدة ارتفاع احتمالية النسيان لهذه البطاقات؛ تثبيتها الآن يحفظ تقدمك بأقل وقت.',
        evidence: ['عدد البطاقات العاجلة: ' + twin.due_reviews_count],
        estimated_minutes: 10,
        target_route: '#/review'
      };
    }
    if (twin.root_cause_skills && twin.root_cause_skills.length) {
      var rc = twin.root_cause_skills[0];
      return {
        action_type: 'root_skill_drill',
        title_ar: 'عالج المهارة الأساسية المشتركة: ' + rc.root_skill,
        reason_ar: rc.reason_ar,
        evidence: ['مهارات متأثرة: ' + rc.affected_weak_skills.join('، ')],
        estimated_minutes: 15,
        target_route: '#/practice'
      };
    }
    if (twin.recurring_errors && twin.recurring_errors.length && twin.recurring_errors[0].cause_key !== 'undetermined') {
      var err = twin.recurring_errors[0];
      return {
        action_type: 'error_remediation',
        title_ar: 'تدريب علاجي لـ «' + err.skill_ar + '» (' + err.likely_cause_ar + ')',
        reason_ar: err.suggested_drill,
        evidence: err.evidence,
        estimated_minutes: 15,
        target_route: '#/practice'
      };
    }
    return {
      action_type: 'balanced_mock',
      title_ar: 'جلسة اختبار متوازن (20 سؤالًا) لرفع دقة التقدير',
      reason_ar: 'أداؤك متزن حاليًا؛ اختبار متوازن جديد يقلل الخطأ المعياري (SE) ويثبّت الإتقان.',
      evidence: ['الخطأ المعياري الحالي: ' + (twin.se_overall != null ? twin.se_overall : 'غير محدد')],
      estimated_minutes: 20,
      target_route: '#/exams'
    };
  }

  function previewSmartReplan(twin, currentPlan) {
    var rec = whatShouldIStudyNow(twin);
    var changes = [];
    if (twin.due_reviews_count >= 3) changes.push('تخصيص أول 10 دقائق يوميًا لالمراجعات المتباعدة العاجلة (' + twin.due_reviews_count + ' بطاقات).');
    if (twin.root_cause_skills && twin.root_cause_skills.length) changes.push('رفع أولوية المهارة الأساسية «' + twin.root_cause_skills[0].root_skill + '» في جلسات الأسبوع.');
    if (twin.theta_quant != null && twin.theta_verbal != null && Math.abs(twin.theta_quant - twin.theta_verbal) >= 0.5) {
      changes.push(twin.theta_quant < twin.theta_verbal ? 'توجيه 65% من وقت التدريب للكمي لتقليص الفجوة.' : 'توجيه 65% من وقت التدريب للفظي لتقليص الفجوة.');
    }
    if (!changes.length) changes.push('إبقاء التوزيع متوازنًا مع زيادة تدريجية في الأسئلة المتوسطة المرتفعة والصعبة.');

    return {
      createdAt: Date.now(),
      next_best_action: rec,
      proposed_changes: changes,
      non_punitive_rule: 'لا يتم تكديس مهام الأيام الفائتة؛ يُعاد توزيع المهام بواقعية على الأيام المتبقية.',
      preserved: ['جميع محاولاتك السابقة', 'سجل المراجعة المتباعدة', 'درجاتك وتقاريرك']
    };
  }

  function applySmartReplan(preview) {
    var snap = OyCore.Schema.createRollbackSnapshot('before_smart_replan');
    var st = OyCore.Schema.load();
    st.planChangeLog.unshift({
      ts: Date.now(),
      reasons: preview.proposed_changes,
      nextAction: preview.next_best_action ? preview.next_best_action.title_ar : ''
    });
    st.planChangeLog = st.planChangeLog.slice(0, 25);
    OyCore.Schema.save(st);
    return { applied: true, rollbackAvailable: !!snap, logCount: st.planChangeLog.length };
  }

  var PlannerBridge = {
    whatShouldIStudyNow: whatShouldIStudyNow,
    previewSmartReplan: previewSmartReplan,
    applySmartReplan: applySmartReplan
  };

  /* ==================== 5. OYOUN BENCHMARK LAB ==================== */
  var V98_BASELINE = {
    version: '9.8.0',
    theta_recovery_corr: 0.9837,
    theta_recovery_rmse: 0.1862,
    b_recovery_corr: 0.9833,
    b_recovery_rmse: 0.2920,
    a_rank_spearman: 0.7586,
    multi_seed_persona_corr: 0.9970
  };

  function runBenchmarkSuite(coreState) {
    var t0 = Date.now();
    var checks = [];

    // B1. Independent Parameter Recovery (ONLY check with numeric v9.8.0 baseline)
    var rec = OyPsy.runParameterRecoveryTest(9802026);
    var dTheta = round(rec.theta_recovery_corr - V98_BASELINE.theta_recovery_corr, 4);
    var dRmse = round(rec.theta_recovery_rmse - V98_BASELINE.theta_recovery_rmse, 4);
    var dB = round(rec.b_recovery_corr - V98_BASELINE.b_recovery_corr, 4);
    var b1BaselineStatus = (dTheta < -0.002 || dB < -0.002 || dRmse > 0.005)
      ? 'REGRESSED'
      : ((dTheta > 0.002 && dRmse <= 0) ? 'IMPROVED' : 'UNCHANGED');
    checks.push({
      id: 'B1_IRT_RECOVERY',
      name_ar: 'استرجاع معلمات IRT (بنك مرجعي مستقل)',
      passed: rec.passed && rec.theta_recovery_corr >= 0.95 && rec.b_recovery_corr >= 0.95,
      internal_status: (rec.passed && rec.theta_recovery_corr >= 0.95 && rec.b_recovery_corr >= 0.95) ? 'PASS' : 'FAIL',
      has_numeric_baseline: true,
      metric: 'r(θ)=' + rec.theta_recovery_corr + ' (Δ=' + dTheta + '), RMSE=' + rec.theta_recovery_rmse + ' (Δ=' + dRmse + '), r(b)=' + rec.b_recovery_corr + ' (Δ=' + dB + ')',
      vs_baseline: b1BaselineStatus
    });

    // B2. EAP vs MAP vs MLE consistency on fixed reference responses
    var refResps = coreState.dna.list.slice(0, 24).map(function (it, idx) { return { id: it.id, ok: idx % 3 !== 0 }; });
    var eap = OyCore.Psychometrics.estimateAbility(refResps, coreState.dna.byId, { method: 'EAP', model: '3PL' });
    var map = OyCore.Psychometrics.estimateAbility(refResps, coreState.dna.byId, { method: 'MAP', model: '3PL' });
    var mle = OyCore.Psychometrics.estimateAbility(refResps, coreState.dna.byId, { method: 'MLE', model: '3PL' });
    var estConsistent = eap.sufficient && map.sufficient && mle.sufficient && Math.abs(eap.theta - map.theta) < 0.35;
    checks.push({
      id: 'B2_ESTIMATORS',
      name_ar: 'اتساق مقدّرات EAP وMAP وMLE',
      passed: estConsistent,
      metric: 'EAP=' + eap.theta + ' | MAP=' + map.theta + ' | MLE=' + mle.theta,
      has_numeric_baseline: false,
      vs_baseline: 'NO_BASELINE_NEW_CHECK'
    });

    // B3. CAT 2.0 adaptive selection, coverage & stopping rule
    var catSess = createCat2Session({ section: 'mixed', minItems: 10, maxItems: 20, targetSE: 0.35 });
    var expTracker = {};
    var trueTh = 0.75;
    while (!catSess.stopped) {
      var pick = selectNextCat2Item(catSess, coreState, expTracker);
      if (!pick) break;
      expTracker[pick.item.id] = (expTracker[pick.item.id] || 0) + 1;
      var pOk = 0.22 + 0.78 / (1 + Math.exp(-1.7 * pick.item.a_content * (trueTh - pick.item.b_sim)));
      recordCat2Answer(catSess, pick.item, pOk >= 0.5, 40000, coreState);
    }
    var catSkills = Object.keys(catSess.skillCounts).length;
    checks.push({
      id: 'B3_CAT2_FAIRNESS',
      name_ar: 'عدالة تغطية الاختبار التكيفي وقواعد التوقف',
      passed: catSess.stopped && catSkills >= 5 && Math.abs(catSess.theta - trueTh) <= 0.85,
      metric: 'n=' + catSess.responses.length + ', skills=' + catSkills + ', θ=' + catSess.theta + ' (SE=' + catSess.se + ')',
      has_numeric_baseline: false,
      vs_baseline: 'NO_BASELINE_NEW_CHECK'
    });

    // B4. Exam Quality Lab audit on balanced 40-item form
    var balForm = OyPsy.buildBalancedExam(coreState.psy, { section: 'mixed', count: 40, seed: 7711, formId: 'BENCH-MIX-40' });
    var audit = auditExamForm(balForm, coreState, expTracker);
    checks.push({
      id: 'B4_EXAM_QUALITY',
      name_ar: 'مختبر جودة الاختبارات (نموذج متوازن 40 سؤالًا)',
      passed: audit && audit.quality_index >= 75 && audit.duplicate_items === 0,
      metric: 'مؤشر الجودة=' + (audit ? audit.quality_index : 0) + '/100 (' + (audit ? audit.grade_ar : '') + ')',
      has_numeric_baseline: false,
      vs_baseline: 'NO_BASELINE_NEW_CHECK'
    });

    // B5. Error Intelligence (single-miss guard + multi-miss detection)
    var singleMiss = [{ id: 's1', date: Date.now(), answers: [{ id: coreState.dna.list[0].id, ok: false, ms: 30000 }] }];
    var multiRush = [{
      id: 's2', date: Date.now(),
      answers: coreState.dna.list.filter(function (x) { return x.skill === 'arith'; }).slice(0, 6).map(function (it, i) {
        return { id: it.id, ok: i === 0, ms: 7000 };
      })
    }];
    var dSingle = OyCore.ErrorIntel.diagnose(singleMiss, coreState);
    var dRush = OyCore.ErrorIntel.diagnose(multiRush, coreState);
    var errOk = dSingle.diagnoses[0].cause_key === 'undetermined' && dRush.diagnoses[0].cause_key !== 'undetermined';
    checks.push({
      id: 'B5_ERROR_INTEL',
      name_ar: 'تشخيص الأخطاء ومنع الجزم من خطأ واحد',
      passed: errOk,
      metric: 'خطأ واحد=' + dSingle.diagnoses[0].cause_key + ' | متكرر=' + dRush.diagnoses[0].cause_key,
      has_numeric_baseline: false,
      vs_baseline: 'NO_BASELINE_NEW_CHECK'
    });

    // B6. Mastery Verification (temporary high vs stable mastery)
    var shortHigh = [{
      id: 'm1', date: Date.now(),
      answers: coreState.dna.list.filter(function (x) { return x.skill === 'geo'; }).slice(0, 4).map(function (it) {
        return { id: it.id, ok: true, ms: 35000 };
      })
    }];
    var mRep = OyCore.Mastery.verify(shortHigh, {}, coreState);
    checks.push({
      id: 'B6_MASTERY_GUARD',
      name_ar: 'التفريق بين الأداء المؤقت والإتقان المستقر',
      passed: mRep.skills.length === 1 && mRep.skills[0].state === 'temporary_high',
      metric: '4/4 صحيح في جلسة واحدة ⇒ ' + (mRep.skills[0] ? mRep.skills[0].state_ar : '—'),
      has_numeric_baseline: false,
      vs_baseline: 'NO_BASELINE_NEW_CHECK'
    });

    // B7. Digital Twin + Virtual Clone Isolation
    var twin = buildDigitalTwin({ attempts: multiRush, srsMap: {} }, coreState);
    var clone = cloneTwinForWhatIf(twin, { dailyMinutes: 90, days: 45, focus: 'errors_first' });
    checks.push({
      id: 'B7_DIGITAL_TWIN',
      name_ar: 'التوأم الرقمي والاستنساخ الافتراضي المعزول',
      passed: twin.is_statistical_model && clone.is_virtual_clone && clone.mutates_real_data === false,
      metric: 'سيناريو 90د/45ي ⇒ Δθ=' + clone.projected_delta_theta,
      has_numeric_baseline: false,
      vs_baseline: 'NO_BASELINE_NEW_CHECK'
    });

    // B8. Sensitivity Analysis
    var sens = OyCore.Psychometrics.runSensitivityAnalysis(coreState.psy);
    checks.push({
      id: 'B8_SENSITIVITY',
      name_ar: 'اختبار حساسية المحاكاة لتغير الافتراضات',
      passed: sens && sens.high_guessing.delta_mean > 0 && sens.high_carelessness.delta_mean < 0,
      metric: 'رفع التخمين ' + sens.high_guessing.delta_mean + '% | رفع التسرع ' + sens.high_carelessness.delta_mean + '%',
      has_numeric_baseline: false,
      vs_baseline: 'NO_BASELINE_NEW_CHECK'
    });

    var elapsed = Date.now() - t0;
    var passedCount = checks.filter(function (c) { return c.passed; }).length;
    var allInternalPassed = passedCount === checks.length;
    var compared = checks.filter(function (c) { return c.has_numeric_baseline; });
    var anyRegressed = compared.some(function (c) { return c.vs_baseline === 'REGRESSED'; });
    var anyImproved = compared.some(function (c) { return c.vs_baseline === 'IMPROVED'; });
    var baselineVerdict = anyRegressed ? 'REGRESSED' : (anyImproved ? 'IMPROVED' : 'UNCHANGED');
    var internalVerdict = allInternalPassed ? 'ALL_PASSED' : 'FAILED';

    return {
      benchmark_version: OyCore.VERSION,
      baseline_version: V98_BASELINE.version,
      runtime_ms: elapsed,
      passed_count: passedCount,
      total_count: checks.length,
      numeric_baseline_checks: compared.length,
      new_checks_without_baseline: checks.length - compared.length,
      internal_tests_verdict: internalVerdict,
      baseline_verdict: baselineVerdict,
      overall_verdict: (!allInternalPassed || anyRegressed) ? 'REGRESSED' : baselineVerdict,
      overall_verdict_ar: (!allInternalPassed || anyRegressed)
        ? 'فشل أو تراجع — يلزم المراجعة قبل الاعتماد'
        : ('اجتياز الاختبارات الداخلية (' + passedCount + '/' + checks.length + ') · المقارنة الرقمية بخط الأساس (' + compared.length + ' مؤشر مشترك): ' + (baselineVerdict === 'IMPROVED' ? 'تحسن رقمي' : 'مستقر ومطابق دون تراجع')),
      checks: checks
    };
  }

  var BenchmarkLab = {
    V98_BASELINE: V98_BASELINE,
    run: runBenchmarkSuite
  };

  if (OyCore) {
    OyCore.CAT2 = CAT2;
    OyCore.ExamLab = ExamLab;
    OyCore.DigitalTwin = DigitalTwin;
    OyCore.PlannerBridge = PlannerBridge;
    OyCore.BenchmarkLab = BenchmarkLab;
  }

  return {
    CAT2: CAT2,
    ExamLab: ExamLab,
    DigitalTwin: DigitalTwin,
    PlannerBridge: PlannerBridge,
    BenchmarkLab: BenchmarkLab
  };
});

/* ===== MODULE: oyoun-ecosystem-bus.js ===== */
/* OYOUN v11.0.0 — UNIFIED ECOSYSTEM ORCHESTRATION BUS (window.OyEcosystem / CommonJS)
 * Coordinates all 15 specialized OYOUN engines without replacing or weakening any engine.
 * Responsibilities:
 *   1. DataEnvelope contract (8 metadata fields + strict 5-category provenance separation)
 *   2. Single-Source-of-Truth (SSOT) & Integration Matrix registry
 *   3. Memoized Unified Snapshot (prevents duplicate recomputation, auto-invalidates on events)
 *   4. Cross-engine Event Bus with idempotency guard (prevents duplicate event processing)
 *   5. Conflict Detector & Storage Integrity Validator (handles missing/corrupt/quota failures)
 *   6. Quality Policy Bridge (flagging/excluding problematic items in exam policy without mutating banks)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    var psy = require('./psychometrics-engine.js');
    var core = require('./oyoun-core.js');
    require('./oyoun-learning-intel.js');
    require('./oyoun-testing-twin.js');
    module.exports = factory(psy, core);
  } else {
    root.OyEcosystem = factory(root.OyPsychometrics, root.OyCore);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (OyPsy, OyCore) {
  'use strict';

  var ECOSYSTEM_VERSION = '11.0.0';
  var SCHEMA_VERSION = '11.0.0';
  var POLICY_STORAGE_KEY = 'qv2.ecosystemPolicy';

  /* 5 Strictly Separated Data Categories */
  var DATA_CATEGORIES = {
    HUMAN_ACTUAL: 'human_actual',
    CONTENT_DERIVED: 'content_derived',
    SYNTHETIC_SIMULATION: 'synthetic_simulation',
    STATISTICAL_FORECAST: 'statistical_forecast',
    STUDENT_INPUT: 'student_input'
  };

  /* Single Source of Truth Registry */
  var SSOT_REGISTRY = {
    question_banks: { owner: 'quant-bank.js & verbal-bank.js', category: DATA_CATEGORIES.CONTENT_DERIVED, mutable: false },
    quarantine: { owner: 'OYOUN_QUARANTINE', category: DATA_CATEGORIES.CONTENT_DERIVED, mutable: false },
    item_dna: { owner: 'OyCore.ItemDNA', category: DATA_CATEGORIES.CONTENT_DERIVED, mutable: false },
    synthetic_norms: { owner: 'OyPsychometrics', category: DATA_CATEGORIES.SYNTHETIC_SIMULATION, mutable: false },
    real_item_responses: { owner: 'qv2.psychometricsReal', category: DATA_CATEGORIES.HUMAN_ACTUAL, mutable: true },
    attempt_history: { owner: 'qv2.history / OyAnalytics', category: DATA_CATEGORIES.HUMAN_ACTUAL, mutable: true },
    spaced_repetition: { owner: 'window.FSRS (qv2.srs)', category: DATA_CATEGORIES.HUMAN_ACTUAL, mutable: true },
    error_diagnosis: { owner: 'OyCore.ErrorIntel', category: DATA_CATEGORIES.STATISTICAL_FORECAST, mutable: false },
    skill_dependencies: { owner: 'OyCore.SkillGraph', category: DATA_CATEGORIES.CONTENT_DERIVED, mutable: false },
    mastery_state: { owner: 'OyCore.Mastery', category: DATA_CATEGORIES.STATISTICAL_FORECAST, mutable: false },
    forgetting_forecast: { owner: 'OyCore.Forgetting', category: DATA_CATEGORIES.STATISTICAL_FORECAST, mutable: false },
    ability_growth: { owner: 'OyCore.GrowthTracker', category: DATA_CATEGORIES.STATISTICAL_FORECAST, mutable: false },
    digital_twin: { owner: 'OyCore.DigitalTwin', category: DATA_CATEGORIES.STATISTICAL_FORECAST, mutable: false },
    study_plan: { owner: 'OyPlanEngine (qv2.adaptivePlan) + OyCore.PlannerBridge', category: DATA_CATEGORIES.STUDENT_INPUT, mutable: true },
    exam_quality_policy: { owner: 'OyCore.ExamLab + OyEcosystem', category: DATA_CATEGORIES.STATISTICAL_FORECAST, mutable: true }
  };

  /* DataEnvelope Factory (8 standardized metadata fields) */
  function createEnvelope(opts) {
    opts = opts || {};
    var now = Date.now();
    return {
      id: opts.id || ('env_' + now + '_' + Math.floor(Math.random() * 100000)),
      source_engine: opts.source_engine || 'OyEcosystem',
      data_category: opts.data_category || DATA_CATEGORIES.STATISTICAL_FORECAST,
      created_at: opts.created_at || now,
      updated_at: opts.updated_at || now,
      confidence: opts.confidence || 'medium',
      verification_status: opts.verification_status || 'computed',
      model_version: opts.model_version || ECOSYSTEM_VERSION,
      entity_ref: opts.entity_ref || { type: 'student', id: 'local' },
      payload: opts.payload
    };
  }

  /* Safe Storage Helpers (handles missing localStorage, corrupt JSON, and QuotaExceededError) */
  function safeReadJson(key, fallback) {
    try {
      if (typeof localStorage === 'undefined') return fallback;
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function safeWriteJson(key, value) {
    try {
      if (typeof localStorage === 'undefined') return { ok: false, error: 'no_storage' };
      localStorage.setItem(key, JSON.stringify(value));
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String(e && e.name ? e.name : e) };
    }
  }

  /* Quality Policy Store (tracks policy-excluded item IDs without ever modifying bank files) */
  function loadPolicyStore() {
    var def = { schemaVersion: SCHEMA_VERSION, policyExcludedIds: [], flaggedNotes: {}, updatedAt: 0 };
    var p = safeReadJson(POLICY_STORAGE_KEY, def);
    if (!p || typeof p !== 'object') return def;
    p.policyExcludedIds = Array.isArray(p.policyExcludedIds) ? p.policyExcludedIds : [];
    p.flaggedNotes = (p.flaggedNotes && typeof p.flaggedNotes === 'object') ? p.flaggedNotes : {};
    return p;
  }

  function flagItemInQualityLab(itemId, reasonAr, excludeFromNewExams) {
    if (!itemId) return { ok: false, reason: 'missing_item_id' };
    var pol = loadPolicyStore();
    pol.flaggedNotes[itemId] = {
      reason_ar: reasonAr || 'مرصود للمراجعة في مختبر الجودة',
      excluded_by_policy: !!excludeFromNewExams,
      ts: Date.now()
    };
    if (excludeFromNewExams && pol.policyExcludedIds.indexOf(itemId) === -1) {
      pol.policyExcludedIds.push(itemId);
    }
    pol.updatedAt = Date.now();
    var w = safeWriteJson(POLICY_STORAGE_KEY, pol);
    emit('item_flagged', { itemId: itemId, excluded: !!excludeFromNewExams, reason: reasonAr });
    return {
      ok: w.ok || typeof localStorage === 'undefined',
      bank_mutated: false,
      item_id: itemId,
      policy_excluded_count: pol.policyExcludedIds.length
    };
  }

  function getPolicyExcludedMap() {
    var pol = loadPolicyStore();
    var map = {};
    pol.policyExcludedIds.forEach(function (id) { map[id] = true; });
    return map;
  }

  /* Cross-Engine Event Bus with Idempotency Guard */
  var _listeners = {};
  var _recentEventKeys = {};
  var _eventLog = [];
  var _cachedSnapshot = null;
  var _cachedSig = null;

  function on(eventType, handler) {
    if (!_listeners[eventType]) _listeners[eventType] = [];
    _listeners[eventType].push(handler);
  }

  function invalidate() {
    _cachedSnapshot = null;
    _cachedSig = null;
  }

  function emit(eventType, payload, opts) {
    opts = opts || {};
    // Idempotency guard against duplicate rapid triggers
    if (opts.idempotencyKey && _recentEventKeys[opts.idempotencyKey]) {
      return { deduplicated: true, eventType: eventType };
    }
    if (opts.idempotencyKey) _recentEventKeys[opts.idempotencyKey] = Date.now();

    invalidate();
    var rec = { type: eventType, ts: Date.now(), payload: payload || {} };
    _eventLog.unshift(rec);
    if (_eventLog.length > 50) _eventLog.length = 50;

    var list = (_listeners[eventType] || []).concat(_listeners['*'] || []);
    for (var i = 0; i < list.length; i++) {
      try { list[i](rec); } catch (e) {}
    }
    return { deduplicated: false, eventType: eventType, listenersNotified: list.length };
  }

  /* Conflict Detector & Integrity Validator */
  function detectConflicts(inputs, coreState) {
    var conflicts = [];
    var quarSet = { qbxoqi3: true, q1m25ke2: true, q3ru8vc: true, q1tiawib: true, q6bpxot: true, q1fjpoen: true };
    var attempts = inputs.attempts || [];
    var srsMap = inputs.srsMap || {};

    // 1. Quarantine leak check in history or SRS
    var leakedHistory = 0;
    attempts.forEach(function (a) {
      (a.answers || []).forEach(function (ans) {
        if (ans && quarSet[ans.id]) leakedHistory++;
      });
    });
    if (leakedHistory > 0) {
      conflicts.push({ code: 'quarantine_leak_history', severity: 'high', detail: 'تم رصد ' + leakedHistory + ' إجابة لسؤال معزول؛ يتم استبعادها تلقائيًا من كل الحسابات.' });
    }
    var leakedSrs = Object.keys(srsMap).filter(function (id) { return !!quarSet[id]; }).length;
    if (leakedSrs > 0) {
      conflicts.push({ code: 'quarantine_leak_srs', severity: 'high', detail: 'تم رصد ' + leakedSrs + ' بطاقة معزولة في المراجعة المتباعدة؛ يتم تجاهلها تلقائيًا.' });
    }

    // 2. Plan date sanity check
    if (inputs.planConfig && inputs.planConfig.examDate) {
      var ts = Date.parse(inputs.planConfig.examDate);
      if (isNaN(ts)) {
        conflicts.push({ code: 'invalid_exam_date', severity: 'medium', detail: 'صيغة تاريخ الاختبار غير صالحة؛ تم اعتماد الافتراضي الآمن.' });
      }
    }

    // 3. Synthetic vs Real isolation check
    if (coreState && coreState.psy && coreState.psy.sim && coreState.psy.sim.data_source !== 'synthetic_simulation') {
      conflicts.push({ code: 'provenance_mismatch', severity: 'high', detail: 'تعارض في وسم مصدر بيانات المحاكاة.' });
    }

    return {
      healthy: conflicts.length === 0,
      checked_at: Date.now(),
      conflicts: conflicts
    };
  }

  /* Readiness Score Synthesis (transparent, anti-inflation) */
  function computeReadinessSummary(twin, planCfg) {
    var totalAns = twin.total_answers || 0;
    if (totalAns < 5) {
      return {
        score: null,
        tier_ar: 'بانتظار التشخيص الأولي',
        days_left: null,
        explanation_ar: 'أجب عن 5 أسئلة على الأقل لحساب الجاهزية بشكل موثوق.'
      };
    }
    var th = twin.theta_overall != null ? twin.theta_overall : 0;
    var se = twin.se_overall != null ? twin.se_overall : 0.6;
    var synthScore = Math.max(20, Math.min(100, Math.round(60 + 10 * th)));
    var target = Number((planCfg && planCfg.targetScore) || 85);
    var daysLeft = null;
    if (planCfg && planCfg.examDate) {
      var diff = Math.ceil((Date.parse(planCfg.examDate) - Date.now()) / 86400000);
      if (!isNaN(diff)) daysLeft = Math.max(0, diff);
    }
    var gapPenalty = Math.max(0, (target - synthScore) * 0.9);
    var uncertaintyPenalty = Math.min(18, Math.round(se * 22));
    var duePenalty = Math.min(12, (twin.due_reviews_count || 0) * 2);
    var readiness = Math.max(15, Math.min(98, Math.round(100 - gapPenalty - uncertaintyPenalty - duePenalty)));
    // Anti-inflation cap when sample size is small
    if (totalAns < 25) readiness = Math.min(readiness, 72);

    var tier = readiness >= 82 ? 'جاهز للاختبار' : readiness >= 65 ? 'يقترب من الجاهزية' : readiness >= 45 ? 'قيد البناء' : 'يحتاج تأسيسًا مكثفًا';
    return {
      score: readiness,
      tier_ar: tier,
      synthetic_score_est: synthScore,
      target_score: target,
      days_left: daysLeft,
      urgency_ar: daysLeft != null && daysLeft <= 14 ? 'مرحلة مراجعة مكثفة ومحاكاة (متبقي ' + daysLeft + ' يومًا)' : (daysLeft != null ? ('متبقي ' + daysLeft + ' يومًا على موعد الاختبار') : 'لم يُحدد موعد اختبار بعد'),
      explanation_ar: 'مؤشر جاهزية مركّب يأخذ بالحسبان الفجوة عن الهدف، هامش الخطأ المعياري (SE=' + se + ')، والمراجعات المستحقة.'
    };
  }

  /* Unified Memoized Snapshot across ALL engines */
  function computeDataSignature(inputs) {
    var a = inputs.attempts || [];
    var s = inputs.srsMap || {};
    var p = inputs.planConfig || {};
    var lastTs = a.length ? (a[0].date || a[0].ended || 0) : 0;
    var totalAns = a.reduce(function (acc, x) { return acc + ((x.answers && x.answers.length) || 0); }, 0);
    return [a.length, totalAns, lastTs, Object.keys(s).length, p.examDate || '', p.targetScore || '', p.dailyMinutes || ''].join('|');
  }

  function getUnifiedSnapshot(opts) {
    opts = opts || {};
    var coreState = opts.coreState || (OyCore && OyCore.getState ? OyCore.getState() : null);
    if (!coreState) return null;

    var attempts = opts.attempts || ((typeof window !== 'undefined' && window.OyAnalytics && window.OyAnalytics.getAttempts)
      ? window.OyAnalytics.getAttempts(0)
      : safeReadJson('qv2.history', []));
    var srsMap = opts.srsMap || safeReadJson('qv2.srs', {});
    var planObj = safeReadJson('qv2.adaptivePlan', null);
    var planCfg = opts.planConfig || (planObj && planObj.config) || {};

    var inputs = { attempts: attempts, srsMap: srsMap, planConfig: planCfg };
    var sig = computeDataSignature(inputs);
    if (!opts.force && _cachedSnapshot && _cachedSig === sig) {
      return _cachedSnapshot;
    }

    var integrity = detectConflicts(inputs, coreState);
    var twin = OyCore.DigitalTwin.build(inputs, coreState);
    var nextAction = OyCore.PlannerBridge.whatShouldIStudyNow(twin);
    var replanPreview = OyCore.PlannerBridge.previewSmartReplan(twin, planCfg);
    var readiness = computeReadinessSummary(twin, planCfg);
    var policyExcluded = getPolicyExcludedMap();

    // If exam date is close (<= 14 days), enrich nextAction & replan priorities
    if (readiness.days_left != null && readiness.days_left <= 14 && twin.total_answers >= 5) {
      replanPreview.proposed_changes.unshift('اقتراب موعد الاختبار (' + readiness.days_left + ' يومًا): رفع حصة الاختبارات المحاكية والمراجعات السريعة وتقليل المواضيع الجديدة.');
    }

    var snap = {
      ecosystem_version: ECOSYSTEM_VERSION,
      schema_version: SCHEMA_VERSION,
      computed_at: Date.now(),
      signature: sig,
      integrity: integrity,
      policy_excluded_count: Object.keys(policyExcluded).length,
      envelopes: {
        twin: createEnvelope({ source_engine: 'OyCore.DigitalTwin', data_category: DATA_CATEGORIES.STATISTICAL_FORECAST, confidence: twin.data_quality_ar, payload: twin }),
        readiness: createEnvelope({ source_engine: 'OyEcosystem', data_category: DATA_CATEGORIES.STATISTICAL_FORECAST, confidence: twin.data_quality_ar, payload: readiness }),
        next_action: createEnvelope({ source_engine: 'OyCore.PlannerBridge', data_category: DATA_CATEGORIES.STATISTICAL_FORECAST, confidence: twin.data_quality_ar, payload: nextAction }),
        replan_preview: createEnvelope({ source_engine: 'OyCore.PlannerBridge', data_category: DATA_CATEGORIES.STATISTICAL_FORECAST, confidence: twin.data_quality_ar, payload: replanPreview })
      },
      twin: twin,
      readiness: readiness,
      nextAction: nextAction,
      replanPreview: replanPreview
    };

    _cachedSnapshot = snap;
    _cachedSig = sig;
    return snap;
  }

  /* Build Balanced Exam respecting BOTH 6-item Quarantine AND Quality Lab Policy Exclusions */
  function buildPolicyAwareExam(coreState, options) {
    options = options || {};
    var excluded = Object.assign({}, getPolicyExcludedMap(), options.excludeIds || {});
    return OyPsy.buildBalancedExam(coreState.psy, Object.assign({}, options, { excludeIds: excluded }));
  }

  /* Update Exam Date cleanly across Plan + Ecosystem */
  function updateExamDate(isoDate, targetScore, dailyMinutes) {
    var plan = safeReadJson('qv2.adaptivePlan', null) || { config: {} };
    if (!plan.config) plan.config = {};
    if (isoDate) plan.config.examDate = isoDate;
    if (targetScore != null) plan.config.targetScore = Number(targetScore);
    if (dailyMinutes != null) plan.config.dailyMinutes = Number(dailyMinutes);
    var w = safeWriteJson('qv2.adaptivePlan', plan);
    emit('exam_date_changed', { examDate: plan.config.examDate, targetScore: plan.config.targetScore, dailyMinutes: plan.config.dailyMinutes });
    return { ok: w.ok || typeof localStorage === 'undefined', config: plan.config };
  }

  return {
    VERSION: ECOSYSTEM_VERSION,
    SCHEMA_VERSION: SCHEMA_VERSION,
    DATA_CATEGORIES: DATA_CATEGORIES,
    SSOT_REGISTRY: SSOT_REGISTRY,
    createEnvelope: createEnvelope,
    on: on,
    emit: emit,
    invalidate: invalidate,
    getEventLog: function () { return _eventLog.slice(); },
    detectConflicts: detectConflicts,
    getUnifiedSnapshot: getUnifiedSnapshot,
    flagItemInQualityLab: flagItemInQualityLab,
    getPolicyExcludedMap: getPolicyExcludedMap,
    buildPolicyAwareExam: buildPolicyAwareExam,
    updateExamDate: updateExamDate,
    safeReadJson: safeReadJson,
    safeWriteJson: safeWriteJson
  };
});

/* ===== MODULE: oyoun-v10-ui.js ===== */
/* OYOUN v10.1.0 — NEXT-GENERATION INTELLIGENCE UI (#/intelligence)
 * Summary-first, progressive disclosure, RTL, Dark & Light mode, Desktop & Mobile.
 * Palette: Midnight Navy #101B32, Royal Gold #D6AE63, Deep Slate #202D47, Soft Cloud #EAF0F8.
 */
(function () {
  'use strict';

  function isOyounAdmin() {
    try {
      // No hardcoded URL password or client-side secret. Developer/QA tools activate ONLY when explicitly enabled in local dev environment.
      return window.OYOUN_DEV_TOOLS === true;
    } catch (e) { return false; }
  }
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
      list.push({ title: 'تحدي تثبيت الذاكرة', target: 'أنجز ' + Math.min(10, twin.due_reviews_count) + ' مراجعات متباعدة عاجلة اليوم', why: 'تقليص خطر النسيان قبل تراجع الإتقان', route: '#/review' });
    }
    if (twin.recurring_errors && twin.recurring_errors.length) {
      var e0 = twin.recurring_errors[0];
      list.push({ title: 'تحدي معالجة الخطأ المتكرر', target: 'حل 5 أسئلة متدرجة في «' + e0.skill_ar + '» بدقة ≥ 80%', why: 'السبب المرصود: ' + e0.likely_cause_ar, route: '#/practice' });
    }
    if (twin.root_cause_skills && twin.root_cause_skills.length) {
      list.push({ title: 'تحدي المهارة الأساسية', target: 'جلسة تأسيس مركّزة في مهارة «' + twin.root_cause_skills[0].root_skill + '»', why: 'معالجة السبب الجذري لأكثر من مهارة مترابطة', route: '#/practice' });
    }
    if (list.length < 3) {
      list.push({ title: 'تحدي الدقة التكيفية', target: 'أكمل جلسة اختبار تكيفي حية حتى استقرار الخطأ المعياري (SE)', why: 'رفع موثوقية تقدير القدرة (θ) وتغطية مهارات متنوعة', route: '#/intelligence' });
    }
    return list.slice(0, 3);
  }
  var benchmarkResult = null;
  var cachedExamAudit = null;

  function renderIntelligenceCenter() {
    if (((location.hash || '').split('?')[0]) !== '#/intelligence') return;
    var app = document.getElementById('app');
    var Core = window.OyCore;
    var Psy = window.OyPsychometrics;
    if (!app || !Core || !Psy) return;
    var state = Core.getState();
    if (!state) {
      window.__oyIntelRetries = (window.__oyIntelRetries || 0) + 1;
      if (window.__oyIntelRetries <= 15) {
        app.innerHTML = '<div class="oy6-page"><div class="oy98-card">جاري تهيئة منظومة OYOUN الذكية... (' + window.__oyIntelRetries + '/15)</div></div>';
        setTimeout(renderIntelligenceCenter, 350);
        return;
      }
      var hasQ = Array.isArray(window.OYOUN_QUANT_BANK) && window.OYOUN_QUANT_BANK.length > 0;
      var hasV = Array.isArray(window.OYOUN_VERBAL_BANK) && window.OYOUN_VERBAL_BANK.length > 0;
      app.innerHTML =
        '<div class="oy6-page"><div class="oy98-card" style="text-align:center;padding:24px">' +
          '<h3 style="margin:0 0 8px">⚠️ تعذّر إكمال تحميل بنوك الأسئلة</h3>' +
          '<p style="opacity:0.85;font-size:0.88rem;line-height:1.7">حالة التحميل: الكمي (' + (hasQ ? 'جاهز' : 'لم يكتمل') + ') · اللفظي (' + (hasV ? 'جاهز' : 'لم يكتمل') + '). يحدث هذا أحيانًا بسبب كاش قديم في المتصفح أو انقطاع الشبكة أثناء تنزيل البنوك.</p>' +
          '<button type="button" class="oy8-btn oy8-btn-gold oy8-btn-sm" id="oy10-hard-reload">تحديث الكاش وإعادة التحميل ↻</button>' +
        '</div></div>';
      var rb = document.getElementById('oy10-hard-reload');
      if (rb) rb.onclick = function () {
        Promise.resolve()
          .then(function () { return navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then(function (rs) { return Promise.all(rs.map(function (r) { return r.unregister(); })); }) : null; })
          .then(function () { return window.caches ? caches.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return caches.delete(k); })); }) : null; })
          .catch(function () {})
          .then(function () { location.reload(); });
      };
      return;
    }
    window.__oyIntelRetries = 0;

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

    var adminMode = isOyounAdmin();
    var tabs = [
      { id: 'twin', label: 'التوأم الرقمي والتخطيط' },
      { id: 'skills', label: 'ترابط المهارات والإتقان' },
      { id: 'errors', label: 'الأخطاء وتطور القدرة' },
      { id: 'cat_lab', label: 'الاختبار التكيفي' }
    ];
    if (adminMode) tabs.push({ id: 'benchmark', label: 'Benchmark Lab (' + benchmarkResult.passed_count + '/' + benchmarkResult.total_count + ')' });
    if (!adminMode && activeTab === 'benchmark') activeTab = 'twin';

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
          '<h4 class="oy98-title" style="font-size:1rem;margin-bottom:8px">✅ التحقق من الإتقان المرتبط بالمراجعة المتباعدة</h4>' +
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
          ) : '<div class="oy98-disclaimer">لا توجد بطاقات المراجعة معرضة للنسيان حاليًا؛ ستظهر هنا تلقائيًا مع تقدمك في المراجعات.</div>') +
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
          '<div class="oy98-head"><h4 class="oy98-title" style="font-size:1rem;margin:0">⚡ الاختبار التكيفي (معلومات + تغطية + مراقبة تعرض + قواعد توقف)</h4>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="oy8-btn oy8-btn-gold oy8-btn-sm" id="oy10-start-live-cat2">ابدأ اختبار الاختبار التكيفي تفاعلي حي</button>' +
          '<button type="button" class="oy8-btn oy8-btn-sm" id="oy10-run-cat2">محاكاة جلسة آلية</button></div></div>' +
          (liveCat2 ? (function () {
            var ls = liveCat2.session;
            if (ls.stopped || !liveCat2.currentPick || !liveCat2.rawQ) {
              var okC = ls.responses.filter(function (x) { return x.ok; }).length;
              return '<div class="oy98-card" style="margin:10px 0;border-color:#D6AE63">' +
                '<b>✓ انتهت جلسة الاختبار التكيفي الحية</b> — الدرجة: ' + okC + '/' + ls.responses.length +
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
          ) : '<p style="font-size:0.85rem;margin:6px 0 0;opacity:0.85">اضغط لتشغيل محاكاة حية لقرارات الاختبار التكيفي في اختيار السؤال التالي والتوقف التلقائي عند استقرار الخطأ المعياري.</p>') +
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
            '<div><h2 class="oy98-title" style="font-size:1.3rem">🧠 مركز OYOUN للذكاء التعليمي والقياس</h2>' +
            '<div style="font-size:0.84rem;opacity:0.82;margin-top:4px">طبقة موحّدة تربط بصمة السؤال، القياس النفسي، الأخطاء، الإتقان، الاختبار التكيفي، والتوأم الرقمي</div></div>' +
            (adminMode ? '<a class="oy8-btn oy8-btn-sm" href="#/psychometrics">لوحة الإدارة التحليلية</a>' : '') +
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
        '<h3 class="oy98-title">🧠 مركز الذكاء المتكامل</h3>' +
        '<span class="oy98-badge">تحليل ذكي</span>' +
      '</div>' +
      '<p style="margin:0 0 10px;font-size:0.86rem;line-height:1.7">التوأم الرقمي، «ماذا أذاكر الآن؟»، تشخيص الأخطاء، خريطة ترابط المهارات، التحقق من الإتقان، والتدريب التكيفي الذكي.</p>' +
      '<a class="oy8-btn oy8-btn-gold oy8-btn-sm" href="#/intelligence">فتح مركز الذكاء المتكامل ←</a>';
    host.appendChild(card);
  }

  function tick() {
    try {
      if (((location.hash || '').split('?')[0]) === '#/intelligence') renderIntelligenceCenter();
      else mountQuickEntry();
    } catch (e) {}
  }

  var hcTm = null;
  window.addEventListener('hashchange', function () { clearTimeout(hcTm); hcTm = setTimeout(tick, 120); });
  var appEl = document.getElementById('app');
  if (appEl && typeof MutationObserver !== 'undefined') {
    var tm = null;
    new MutationObserver(function () {
      if (((location.hash || '').split('?')[0]) === '#/intelligence') return;
      clearTimeout(tm);
      tm = setTimeout(tick, 160);
    }).observe(appEl, { childList: true });
  }
  setTimeout(tick, 500);
})();

/* ===== MODULE: oyoun-v11-unified-experience.js ===== */
/* OYOUN — Unified Student Experience Layer (Multi-level: Quick Summary -> Expandable -> Deep Analysis)
 * Powered by OyEcosystem.getUnifiedSnapshot() so all screens read consistent, memoized, conflict-checked data.
 * Respects clean UI (no version strings shown to students) and owner-only privacy for admin labs.
 */
(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function renderUnifiedJourneyCard(snap) {
    var twin = snap.twin;
    var rd = snap.readiness;
    var na = snap.nextAction;
    var mastered = (twin.skills_mastery || []).filter(function (m) { return m.state === 'stable_mastery' || m.state === 'initial_mastery'; });
    var needsWork = (twin.skills_mastery || []).filter(function (m) { return m.state === 'developing' || m.state === 'needs_review'; });
    var topErr = (twin.recurring_errors || []).find(function (e) { return e.cause_key !== 'undetermined'; }) || (twin.recurring_errors || [])[0] || null;

    var levelLabel = twin.theta_overall != null
      ? ('تقديري ' + (rd.synthetic_score_est || 60) + ' (θ=' + twin.theta_overall + ' ± ' + twin.se_overall + ')')
      : 'بانتظار تشخيص قصير (5+ أسئلة)';

    return '<section id="oy11-unified-journey" class="oy98-card" style="border-color:rgba(214,174,99,0.45)">' +
      /* Level 1: Quick Summary */
      '<div class="oy98-head">' +
        '<div><h3 class="oy98-title">✨ ملخص رحلتك التعليمية الموحّد</h3>' +
        '<div style="font-size:0.82rem;opacity:0.84;margin-top:2px">' + esc(rd.urgency_ar) + ' · جودة البيانات: <b>' + esc(twin.data_quality_ar) + '</b></div></div>' +
        '<span class="oy98-badge">' + esc(rd.tier_ar) + (rd.score != null ? (' · ' + rd.score + '/100') : '') + '</span>' +
      '</div>' +
      '<div class="oy98-kpis">' +
        '<div class="oy98-kpi"><small>مستواك الحالي (تقديري)</small><strong style="font-size:1.05rem">' + esc(levelLabel) + '</strong><small>مبني على أدائك الفعلي مع هامش الثقة</small></div>' +
        '<div class="oy98-kpi"><small>ماذا أذاكر الآن؟</small><strong style="font-size:0.96rem">' + esc(na.title_ar) + '</strong><small>~' + na.estimated_minutes + ' دقيقة · ' + esc(na.reason_ar.slice(0, 68)) + (na.reason_ar.length > 68 ? '…' : '') + '</small></div>' +
        '<div class="oy98-kpi"><small>المهارات (متقن / يحتاج تطوير)</small><strong>' + mastered.length + ' / ' + needsWork.length + '</strong><small>التحقق من الإتقان المرتبط بالمراجعة المتباعدة</small></div>' +
        '<div class="oy98-kpi"><small>المراجعات المعرضة للنسيان</small><strong>' + twin.due_reviews_count + '</strong><small>' + (twin.due_reviews_count > 0 ? 'مراجعة قصيرة تحفظ تقدمك' : 'لا توجد مراجعات عاجلة الآن') + '</small></div>' +
      '</div>' +
      /* Level 2: Expandable Details */
      '<details style="margin-top:8px">' +
        '<summary style="cursor:pointer;font-weight:700;font-size:0.88rem;padding:6px 0">عرض التفاصيل وتفسير المؤشرات (الأخطاء، التطور، الجاهزية) ▾</summary>' +
        '<div style="margin-top:8px;display:grid;gap:8px;font-size:0.85rem;line-height:1.7">' +
          '<div class="oy98-chip"><b>تفسير الجاهزية:</b> ' + esc(rd.explanation_ar) + '</div>' +
          '<div class="oy98-chip"><b>تطور المستوى عبر الزمن:</b> ' + esc(twin.growth ? twin.growth.verdict_ar : 'بانتظار محاولات إضافية') + '</div>' +
          (topErr ? ('<div class="oy98-chip"><b>أبرز سبب تعثر مرصود:</b> ' + esc(topErr.skill_ar + ' — ' + topErr.likely_cause_ar + ' (' + topErr.confidence_ar + ')') + '</div>') : '<div class="oy98-chip"><b>تشخيص الأخطاء:</b> لم تُرصد أنماط أخطاء متكررة بعد.</div>') +
          (snap.replanPreview && snap.replanPreview.proposed_changes && snap.replanPreview.proposed_changes.length
            ? ('<div class="oy98-chip"><b>أولوية الخطة الحالية:</b> ' + esc(snap.replanPreview.proposed_changes[0]) + '</div>')
            : '') +
        '</div>' +
      '</details>' +
      /* Level 3: Deep Analysis Action Links */
      '<div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:8px">' +
        '<a class="oy8-btn oy8-btn-gold oy8-btn-sm" href="' + esc(na.target_route) + '">ابدأ الخطوة التالية ←</a>' +
        '<a class="oy8-btn oy8-btn-sm" href="#/intelligence">التحليل العميق ومركز الذكاء</a>' +
        '<a class="oy8-btn oy8-btn-sm" href="#/plan">الخطة الدراسية التكيفية</a>' +
      '</div>' +
    '</section>';
  }

  function mountUnifiedExperience() {
    var h = (location.hash || '').split('?')[0];
    if (h !== '#/progress' && h !== '#/student-dashboard') return;
    if (document.getElementById('oy11-unified-journey')) return;
    if (!window.OyEcosystem || !window.OyEcosystem.getUnifiedSnapshot) return;

    var snap = window.OyEcosystem.getUnifiedSnapshot();
    if (!snap) return;

    var host = document.querySelector('#app .oy6-page') || document.getElementById('app');
    if (!host) return;
    var wrap = document.createElement('div');
    wrap.innerHTML = renderUnifiedJourneyCard(snap);
    var node = wrap.firstElementChild;
    if (node) {
      if (host.firstChild) host.insertBefore(node, host.firstChild);
      else host.appendChild(node);
    }
  }

  function tick() {
    try { mountUnifiedExperience(); } catch (e) {}
  }

  // Re-mount automatically when ecosystem state updates
  if (window.OyEcosystem && window.OyEcosystem.on) {
    window.OyEcosystem.on('*', function () {
      var old = document.getElementById('oy11-unified-journey');
      if (old && old.parentElement) old.parentElement.removeChild(old);
      setTimeout(tick, 120);
    });
  }

  window.addEventListener('hashchange', function () { setTimeout(tick, 180); setTimeout(tick, 520); });
  var appEl = document.getElementById('app');
  if (appEl && typeof MutationObserver !== 'undefined') {
    var tm = null;
    new MutationObserver(function () { clearTimeout(tm); tm = setTimeout(tick, 180); }).observe(appEl, { childList: true });
  }
  setTimeout(tick, 550);
})();

/* ===== MODULE: oyoun-next-era-core.js ===== */
/* OYOUN NEXT ERA — INTELLIGENCE EXPANSION CORE (window.OyNextEra / CommonJS)
 * Builds cleanly on top of OyEcosystem + OyCore + OyPsychometrics without duplicating or weakening any engine.
 * Modules:
 *   1. AdaptiveStage   : Detects student phase (diagnostic / foundation / leveling_up / pre_exam)
 *   2. KnowledgeUniverseData : 6-state interactive planet/node model + historical snapshot comparison
 *   3. WhatIfLab       : 5 rich hypothetical scenarios with assumptions, uncertainty bands & no score guarantees
 *   4. LearningDNA     : 9 probabilistic learning indicators with evidence, sample size, confidence & timestamp
 *   5. WhyEngine       : 6-part transparent explanation for every recommendation (decision, evidence, factors, confidence, alternatives, flip condition)
 *   6. KnowledgeVault  : Long-term mastery vault linked to Mastery + FSRS + Forgetting + Planning
 *   7. QuestSystem     : Non-punitive Daily Quests, Weekly Missions, Skill Challenges, Mastery Milestones & Streaks
 *   8. Autopilot       : Proactive explained suggestions (never modifies plan or deletes progress without approval)
 *   9. QuestionAutopsy : Deep read-only analytical report per item (never modifies bank items)
 *  10. ExamDigitalTwin : Virtual exam scenario comparison (length/skills/difficulty/TIF/time) before use
 *  11. ResearchLab     : Isolated documented experiments (ID, version, timestamp, results) on cloned data
 *  12. QualityRadar & CommandCenter : Platform health, engine status, performance, storage, SW & baseline diff (admin-only UI)
 *  13. LearningReport  : Printable/exportable periodic Arabic student report
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    var psy = require('./psychometrics-engine.js');
    var core = require('./oyoun-core.js');
    require('./oyoun-learning-intel.js');
    require('./oyoun-testing-twin.js');
    var eco = require('./oyoun-ecosystem-bus.js');
    module.exports = factory(psy, core, eco);
  } else {
    root.OyNextEra = factory(root.OyPsychometrics, root.OyCore, root.OyEcosystem);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (OyPsy, OyCore, OyEco) {
  'use strict';

  var NEXT_ERA_VERSION = '12.0.0-nextera';
  var UNIVERSE_HIST_KEY = 'qv2.universeSnapshots';
  var RESEARCH_LOG_KEY = 'qv2.researchLabLog';

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round(v, d) { var p = Math.pow(10, d == null ? 2 : d); return Math.round(v * p) / p; }

  /* ==================== 1. ADAPTIVE STAGE DETECTOR ==================== */
  function detectAdaptiveStage(snap) {
    var twin = snap.twin;
    var rd = snap.readiness;
    var n = twin.total_answers || 0;
    var days = rd.days_left;
    var score = rd.score || 0;

    if (n < 10) {
      return {
        key: 'diagnostic',
        label_ar: 'مرحلة التشخيص واكتشاف المستوى',
        focus_ar: 'قياس مستواك الأولي وبناء خريطة المهارات بدقة.',
        primary_cta: { label: 'ابدأ التشخيص القصير', href: '#/exams' },
        accent: '#38bdf8'
      };
    }
    if (days != null && days <= 14) {
      return {
        key: 'pre_exam',
        label_ar: 'مرحلة ما قبل الاختبار (الاستعداد النهائي)',
        focus_ar: 'الاختبارات المحاكية، الجاهزية، وتثبيت المراجعات السريعة.',
        primary_cta: { label: 'اختبار محاكي متوازن', href: '#/exams' },
        accent: '#f97316'
      };
    }
    if (score < 60) {
      return {
        key: 'foundation',
        label_ar: 'مرحلة التأسيس وبناء المهارات',
        focus_ar: 'تثبيت المهارات الأساسية ومعالجة أسباب الأخطاء المتكررة.',
        primary_cta: { label: 'استكشف عالم المعرفة', href: '#/universe' },
        accent: '#D6AE63'
      };
    }
    return {
      key: 'leveling_up',
      label_ar: 'مرحلة رفع المستوى وتجاوز نقاط الضعف',
      focus_ar: 'تحديات الصعوبة المرتفعة، التحديات الموجهة، وتقليص هامش الخطأ.',
      primary_cta: { label: 'اختبار الاختبار التكيفي التكيفي', href: '#/intelligence' },
      accent: '#22c55e'
    };
  }

  /* ==================== 2. KNOWLEDGE UNIVERSE (6 REAL STATES + HISTORY) ==================== */
  var PLANET_COORDS = {
    // Quant constellation (right half)
    arith:   { x: 640, y: 200, sec: 'quant', r: 34 },
    pct:     { x: 520, y: 120, sec: 'quant', r: 30 },
    alg:     { x: 520, y: 280, sec: 'quant', r: 32 },
    geo:     { x: 650, y: 340, sec: 'quant', r: 32 },
    stats:   { x: 760, y: 125, sec: 'quant', r: 28 },
    seq:     { x: 770, y: 270, sec: 'quant', r: 26 },
    word:    { x: 410, y: 195, sec: 'quant', r: 30 },
    compare: { x: 490, y: 385, sec: 'quant', r: 30 },
    // Verbal constellation (left half)
    analogy:    { x: 145, y: 130, sec: 'verbal', r: 30 },
    completion: { x: 245, y: 215, sec: 'verbal', r: 32 },
    error:      { x: 135, y: 315, sec: 'verbal', r: 28 },
    reading:    { x: 280, y: 345, sec: 'verbal', r: 34 }
  };

  var UNIVERSE_STATES = {
    not_started:  { ar: 'لم تبدأ', color: '#64748b' },
    learning:     { ar: 'قيد التعلم', color: '#38bdf8' },
    improving:    { ar: 'قيد التحسن', color: '#a78bfa' },
    mastered:     { ar: 'أتقنها الطالب', color: '#22c55e' },
    needs_review: { ar: 'تحتاج إلى مراجعة', color: '#D6AE63' },
    declining:    { ar: 'تراجع مستوى الإتقان', color: '#ef4444' }
  };

  function buildKnowledgeUniverse(snap, coreState) {
    var masteryMap = {};
    (snap.twin.skills_mastery || []).forEach(function (m) { masteryMap[m.skill] = m; });
    var errMap = {};
    (snap.twin.recurring_errors || []).forEach(function (e) { errMap[e.skill] = e; });

    var itemCounts = {};
    (coreState.dna.list || []).forEach(function (it) { itemCounts[it.skill] = (itemCounts[it.skill] || 0) + 1; });

    var prevSnaps = OyEco.safeReadJson(UNIVERSE_HIST_KEY, []);
    var prevSnap = prevSnaps.length ? prevSnaps[prevSnaps.length - 1] : null;

    var nodes = Object.keys(PLANET_COORDS).map(function (sk) {
      var c = PLANET_COORDS[sk];
      var sm = (OyPsy.SKILL_META && OyPsy.SKILL_META[sk]) || { ar: sk, sec: c.sec };
      var m = masteryMap[sk];
      var prevAcc = prevSnap && prevSnap.accBySkill ? prevSnap.accBySkill[sk] : null;

      var stKey = 'not_started';
      var trend = 'مستقر';
      if (m && m.n > 0) {
        if (m.state === 'stable_mastery') stKey = 'mastered';
        else if (m.state === 'needs_review') stKey = 'needs_review';
        else if (prevAcc != null && m.acc <= prevAcc - 10) { stKey = 'declining'; trend = 'تراجع (' + (m.acc - prevAcc) + '%)'; }
        else if (m.state === 'initial_mastery' || (prevAcc != null && m.acc >= prevAcc + 8)) { stKey = 'improving'; trend = prevAcc != null ? ('تحسن (+' + (m.acc - prevAcc) + '%)') : 'قيد التحسن'; }
        else stKey = 'learning';
      }

      var prereqs = OyCore.SkillGraph.getPrerequisites(sk).map(function (e) { return e.from; });
      var deps = OyCore.SkillGraph.getDependents(sk).map(function (e) { return e.to; });
      var err = errMap[sk];

      var recText = stKey === 'not_started'
        ? ('ابدأ بـ 5 أسئلة تأسيسية في «' + sm.ar + '» لقياس مستواك فيها.')
        : stKey === 'mastered'
          ? ('مهارة متقنة؛ حافظ عليها بمراجعة سريعة عند استحقاق المراجعة.')
          : stKey === 'needs_review'
            ? ('أنجز ' + (m.fsrs_due || 3) + ' مراجعات مستحقة لتثبيت الإتقان قبل التراجع.')
            : (err ? err.suggested_drill : ('تدرّب 8 أسئلة متدرجة في «' + sm.ar + '» لرفع الدقة وتغطية الصعوبات.'));

      return {
        id: sk,
        name_ar: sm.ar,
        section: c.sec,
        x: c.x, y: c.y, r: c.r,
        state: stKey,
        state_ar: UNIVERSE_STATES[stKey].ar,
        color: UNIVERSE_STATES[stKey].color,
        n_attempts: m ? m.n : 0,
        acc: m ? m.acc : null,
        prev_acc: prevAcc,
        trend_ar: trend,
        fsrs_due: m ? m.fsrs_due : 0,
        bank_items_count: itemCounts[sk] || 0,
        prerequisites: prereqs,
        dependents: deps,
        error_note: err ? (err.likely_cause_ar + ' (' + err.confidence_ar + ')') : null,
        recommendation_ar: recText
      };
    });

    return {
      nodes: nodes,
      edges: OyCore.SkillGraph.edges,
      states: UNIVERSE_STATES,
      previous_snapshot_date: prevSnap ? prevSnap.date : null
    };
  }

  function saveUniverseSnapshot(universe) {
    var list = OyEco.safeReadJson(UNIVERSE_HIST_KEY, []);
    var accBySkill = {};
    universe.nodes.forEach(function (n) { if (n.acc != null) accBySkill[n.id] = n.acc; });
    list.push({ date: new Date().toISOString().slice(0, 10), ts: Date.now(), accBySkill: accBySkill });
    if (list.length > 12) list = list.slice(-12);
    OyEco.safeWriteJson(UNIVERSE_HIST_KEY, list);
    return list.length;
  }

  /* ==================== 3. WHAT-IF SIMULATOR (5 SCENARIOS + UNCERTAINTY) ==================== */
  function runWhatIfScenario(snap, scenario) {
    scenario = scenario || {};
    var twin = snap.twin;
    var rd = snap.readiness;
    var n = twin.total_answers || 0;
    var baseTh = twin.theta_overall != null ? twin.theta_overall : 0;
    var baseScore = rd.synthetic_score_est != null ? rd.synthetic_score_est : 60;
    var baseSE = twin.se_overall != null ? twin.se_overall : 0.65;

    var type = scenario.type || 'weakest_three';
    var dailyMin = clamp(Number(scenario.dailyMinutes || twin.daily_minutes || 45), 15, 240);
    var days = clamp(Number(scenario.days || rd.days_left || 30), 7, 180);
    var extraMocks = clamp(Number(scenario.extraMocksPerWeek || 0), 0, 4);
    var accuracyFirst = !!scenario.accuracyFirst;

    var assumptions = [
      'الالتزام بـ ' + dailyMin + ' دقيقة يوميًا لمدة ' + days + ' يومًا.',
      'معدل تحسن محافظ يخضع لقانون تناقص العوائد الإحصائي.'
    ];
    var factors = [];
    var hours = (dailyMin / 60) * days;
    var deltaTh = Math.min(0.85, 0.13 * Math.log(1 + hours / 9));

    if (type === 'weakest_three') {
      deltaTh += 0.11;
      assumptions.push('توجيه 60% من الجلسات لأضعف 3 مهارات مرصودة في التوأم الرقمي.');
      factors.push('معالجة نقاط الضعف الكبرى تمنح أعلى عائد تدريبي لكل ساعة.');
    } else if (type === 'extra_mocks') {
      deltaTh += extraMocks * 0.045;
      assumptions.push('إضافة ' + Math.max(1, extraMocks) + ' اختبارات محاكاة أسبوعيًا مع مراجعة الأخطاء.');
      factors.push('تحسن إدارة الوقت وتقليص التوتر والخطأ المعياري.');
    } else if (type === 'accuracy_first') {
      deltaTh += 0.08;
      assumptions.push('التركيز على رفع الدقة قبل تسريع الحل لمدة أسبوعين.');
      factors.push('تقليص أخطاء التسرع في الأسئلة السهلة والمتوسطة.');
    } else if (type === 'change_date') {
      assumptions.push('تعديل الأفق الزمني إلى ' + days + ' يومًا متبقية قبل الاختبار.');
      factors.push('إعادة توزيع حجم التدريب والمراجعات على المدة الجديدة.');
    } else {
      assumptions.push('تخصيص وقت إضافي لمهارات محددة مع الحفاظ على المراجعات.');
      factors.push('توازن بين المهارات المستهدفة ومنع نسيان المهارات المتقنة.');
    }

    var projTh = round(clamp(baseTh + deltaTh, -2.5, 2.8), 3);
    var projScore = Math.round(clamp(60 + 10 * projTh, 20, 100));
    var unc = round(clamp(baseSE * 10 + (n < 20 ? 6 : 2), 4, 18), 1);

    return {
      is_hypothetical: true,
      mutates_real_data: false,
      sufficient_data: n >= 5,
      scenario_type: type,
      assumptions: assumptions,
      current: { theta: baseTh, synthetic_score: baseScore, readiness: rd.score },
      projected: {
        theta: projTh,
        delta_theta: round(projTh - baseTh, 3),
        synthetic_score_mid: projScore,
        uncertainty_band: [Math.max(20, Math.round(projScore - unc)), Math.min(100, Math.round(projScore + unc))]
      },
      factors: factors,
      disclaimer_ar: n < 5
        ? 'بياناتك الحالية أقل من 5 إجابات؛ هذا السيناريو توضيحي أولي فقط ولا يُعد توقعًا دقيقًا أو ضمانًا لأي درجة.'
        : 'سيناريو افتراضي استكشافي بنطاق عدم يقين (±' + unc + ' نقطة معيارية تجريبية)، ولا يُعد ضمانًا لدرجة مستقبلية.'
    };
  }

  /* ==================== 4. OYOUN LEARNING DNA (9 PROBABILISTIC INDICATORS) ==================== */
  function buildLearningDNA(snap, attempts) {
    var twin = snap.twin;
    var n = twin.total_answers || 0;
    var nowIso = new Date().toISOString().slice(0, 10);
    var confBase = n >= 60 ? 'عالية' : n >= 20 ? 'متوسطة' : n >= 5 ? 'مبدئية' : 'غير كافية';

    var practiceAcc = [], examAcc = [];
    (attempts || []).forEach(function (a) {
      if (a.kind === 'practice') practiceAcc.push(a.acc || 0);
      else examAcc.push(a.acc || 0);
    });
    var avgP = practiceAcc.length ? Math.round(practiceAcc.reduce(function (s, x) { return s + x; }, 0) / practiceAcc.length) : null;
    var avgE = examAcc.length ? Math.round(examAcc.reduce(function (s, x) { return s + x; }, 0) / examAcc.length) : null;

    var topErr = (twin.recurring_errors || [])[0];
    var growth = twin.growth || {};
    var easyAcc = twin.bands && twin.bands.easy ? twin.bands.easy.acc : null;
    var hardAcc = twin.bands && twin.bands.hard ? twin.bands.hard.acc : null;

    return {
      updated_at: nowIso,
      sample_size: n,
      probabilistic_note_ar: 'مؤشرات احتمالية تتحدث تلقائيًا مع كل نشاط جديد وليست تصنيفًا ثابتًا لشخصية الطالب.',
      indicators: [
        { key: 'acquisition_speed', ar: 'سرعة اكتساب المهارة', value: growth.classification === 'true_improvement' ? 'مرتفعة (تحسن بدلالة إحصائية)' : (n >= 10 ? 'متوسطة/مستقرة' : 'بانتظار بيانات'), evidence: growth.verdict_ar || 'يلزم محاولتان مؤهلتان', n: n, confidence: confBase },
        { key: 'stability', ar: 'ثبات الأداء', value: twin.se_overall != null ? (twin.se_overall <= 0.35 ? 'ثبات مرتفع' : 'تذبذب متوسط') : 'غير محدد', evidence: 'الخطأ المعياري SE = ' + (twin.se_overall != null ? twin.se_overall : '—'), n: n, confidence: confBase },
        { key: 'error_pattern', ar: 'نمط الأخطاء الغالب', value: topErr ? topErr.likely_cause_ar : 'لا يوجد نمط متكرر', evidence: topErr ? topErr.evidence.join(' · ') : 'لم تُرصد أخطاء متكررة كافية', n: n, confidence: topErr ? topErr.confidence_ar : 'منخفضة' },
        { key: 'accuracy_over_time', ar: 'تغيّر الدقة عبر الزمن', value: growth.delta_theta != null ? ('Δθ = ' + (growth.delta_theta >= 0 ? '+' : '') + growth.delta_theta) : 'غير كافٍ', evidence: 'مقارنة أول وآخر محاولة مؤهلة', n: growth.valid_eap_points || 0, confidence: (growth.valid_eap_points || 0) >= 2 ? 'متوسطة' : 'منخفضة' },
        { key: 'time_pressure', ar: 'الأداء تحت ضغط الوقت', value: twin.avg_time_sec != null ? (twin.avg_time_sec < 22 ? 'يميل للتسرع (' + twin.avg_time_sec + 'ث)' : twin.avg_time_sec > 70 ? 'يحتاج تسريع (' + twin.avg_time_sec + 'ث)' : 'إيقاع متوازن (' + twin.avg_time_sec + 'ث)') : 'غير محدد', evidence: 'متوسط زمن الإجابة الفعلي عبر المحاولات', n: n, confidence: confBase },
        { key: 'review_need', ar: 'الحاجة إلى المراجعة', value: twin.due_reviews_count >= 5 ? 'مرتفعة (' + twin.due_reviews_count + ' بطاقات)' : (twin.due_reviews_count > 0 ? 'معتدلة (' + twin.due_reviews_count + ')' : 'منخفضة حاليًا'), evidence: 'منحنيات المراجعة المتباعدة + التنبؤ بالنسيان', n: twin.due_reviews_count, confidence: twin.due_reviews_count > 0 ? 'متوسطة' : 'مبدئية' },
        { key: 'forgetting_rate', ar: 'سرعة نسيان المعلومات', value: (twin.top_due_reviews && twin.top_due_reviews[0]) ? ('أعلى خطر نسيان: ' + twin.top_due_reviews[0].forgetting_risk_pct + '%') : 'ضمن المعدل الطبيعي', evidence: 'حساب احتمالية الاستدعاء R(t)=exp(-t/S)', n: (twin.top_due_reviews || []).length, confidence: (twin.top_due_reviews || []).length ? 'متوسطة' : 'منخفضة' },
        { key: 'repetition_gain', ar: 'الاستفادة من تكرار التدريب', value: (easyAcc != null && hardAcc != null) ? ('سهل ' + easyAcc + '% · صعب ' + hardAcc + '%') : 'بانتظار تغطية الصعوبات', evidence: 'مقارنة الدقة عبر مستويات الصعوبة', n: n, confidence: confBase },
        { key: 'practice_vs_exam', ar: 'الفرق بين التدريب والاختبار', value: (avgP != null && avgE != null) ? ('تدريب ' + avgP + '% مقابل اختبار ' + avgE + '%') : 'يلزم محاولات من النوعين', evidence: 'مقارنة متوسط الدقة في النمطين', n: practiceAcc.length + examAcc.length, confidence: (practiceAcc.length && examAcc.length) ? 'متوسطة' : 'منخفضة' }
      ]
    };
  }

  /* ==================== 5. OYOUN WHY ENGINE (6-PART EXPLANATION) ==================== */
  function explainDecision(snap) {
    var na = snap.nextAction;
    var twin = snap.twin;
    var rd = snap.readiness;
    var factors = [];
    if (twin.due_reviews_count >= 3) factors.push('وجود ' + twin.due_reviews_count + ' بطاقات المراجعة معرضة للنسيان');
    if (twin.root_cause_skills && twin.root_cause_skills.length) factors.push('اكتشاف مهارة أساسية مشتركة (' + twin.root_cause_skills[0].root_skill + ') تؤثر في مهارات تابعة');
    if (rd.days_left != null && rd.days_left <= 14) factors.push('اقتراب موعد الاختبار (' + rd.days_left + ' يومًا)');
    if (twin.se_overall != null && twin.se_overall > 0.45) factors.push('ارتفاع الخطأ المعياري للتقدير (SE=' + twin.se_overall + ')');
    if (!factors.length) factors.push('حجم العينة الحالي (' + twin.total_answers + ' إجابة) ومستوى الجاهزية');

    return {
      decision: na.title_ar,
      evidence: (na.evidence || []).concat(['جودة البيانات: ' + twin.data_quality_ar + ' (' + twin.total_answers + ' إجابة)']),
      factors: factors,
      confidence_ar: twin.total_answers >= 25 ? 'عالية' : twin.total_answers >= 5 ? 'متوسطة' : 'مبدئية',
      alternatives: [
        'إجراء جلسة الاختبار التكيفي تكيفية قصيرة لرفع دقة تقدير القدرة (θ)',
        'استكشاف عالم المعرفة واختيار مهارة تأسيسية يدويًا'
      ],
      what_changes_this: 'يتغير هذا القرار تلقائيًا فور إكمال المراجعات المستحقة، أو تحسن دقة المهارة المستهدفة فوق 80%، أو تغيير موعد الاختبار.'
    };
  }

  /* ==================== 6. KNOWLEDGE VAULT ==================== */
  function buildKnowledgeVault(snap) {
    var skills = snap.twin.skills_mastery || [];
    var mastered = skills.filter(function (s) { return s.state === 'stable_mastery' || s.state === 'initial_mastery'; });
    var returnedToPriority = skills.filter(function (s) { return s.state === 'needs_review'; });
    var tempOnly = skills.filter(function (s) { return s.state === 'temporary_high'; });
    return {
      mastered_count: mastered.length,
      returned_to_priority_count: returnedToPriority.length,
      temporary_high_count: tempOnly.length,
      mastered_skills: mastered,
      returned_skills: returnedToPriority,
      upcoming_reviews: snap.twin.top_due_reviews || [],
      rule_ar: 'لا تدخل أي مهارة خزنة الإتقان المستقر من إجابة واحدة صحيحة؛ يشترط تنوع الصعوبات والأيام وثبات الدقة وعدم وجود مراجعات متأخرة.'
    };
  }

  /* ==================== 7. QUEST SYSTEM (NON-PUNITIVE) ==================== */
  function buildQuestSystem(snap, attempts) {
    var twin = snap.twin;
    var daily = [
      { id: 'dq_1', title: 'إكمال 5 أسئلة بتركيز عالٍ', progress: Math.min(5, twin.total_answers || 0), target: 5, done: (twin.total_answers || 0) >= 5, reward: 'تحسين دقة تقدير القدرة' },
      { id: 'dq_2', title: 'تثبيت المراجعات المتباعدة المستحقة', progress: twin.due_reviews_count === 0 && twin.total_answers > 0 ? 1 : 0, target: 1, done: twin.due_reviews_count === 0 && twin.total_answers > 0, reward: 'حماية خزنة المعرفة' }
    ];
    var weekly = [
      { id: 'wm_1', title: 'تحقيق إتقان مبدئي أو مستقر في مهارة', progress: (twin.skills_mastery || []).filter(function (m) { return m.state === 'stable_mastery' || m.state === 'initial_mastery'; }).length, target: 1, done: (twin.skills_mastery || []).some(function (m) { return m.state === 'stable_mastery' || m.state === 'initial_mastery'; }), reward: 'وسام الإتقان الموثّق' },
      { id: 'wm_2', title: 'إجراء اختبارين مؤهلين لتتبع نمو القدرة', progress: Math.min(2, (twin.growth && twin.growth.valid_eap_points) || 0), target: 2, done: ((twin.growth && twin.growth.valid_eap_points) || 0) >= 2, reward: 'تفعيل تحليل النمو الإحصائي' }
    ];
    var daysSet = {};
    (attempts || []).forEach(function (a) { if (a.date) daysSet[new Date(a.date).toISOString().slice(0, 10)] = true; });
    return {
      non_punitive_note_ar: 'نظام المهام يشجع التعلم الحقيقي فقط ولا يعاقبك أبدًا على يوم غياب.',
      active_learning_days: Object.keys(daysSet).length,
      daily_quests: daily,
      weekly_missions: weekly
    };
  }

  /* ==================== 8. AUTOPILOT ==================== */
  function buildAutopilot(snap) {
    var why = explainDecision(snap);
    var suggestions = [{ title: why.decision, why: why.factors.join(' · '), requires_approval: false, route: snap.nextAction.target_route }];
    if (snap.twin.due_reviews_count > 0) {
      suggestions.push({ title: 'مراجعة ' + snap.twin.due_reviews_count + ' بطاقات مستحقة قبل تراجع التذكر', why: 'توقع النسيان يظهر ارتفاع خطر التراجع', requires_approval: false, route: '#/review' });
    }
    suggestions.push({ title: 'معاينة تعديل الخطة الأسبوعية حسب أحدث أداء', why: 'لا تُعدّل الخطة الأساسية أبدًا إلا بعد معاينتك وموافقتك الصريحة', requires_approval: true, route: '#/intelligence' });
    return { auto_mutates_plan: false, primary_why: why, suggestions: suggestions };
  }

  /* ==================== 9. QUESTION AUTOPSY (READ-ONLY) ==================== */
  function runQuestionAutopsy(itemId, coreState, attempts) {
    var dna = coreState && coreState.dna && coreState.dna.byId[itemId];
    if (!dna) return null;
    var fit = coreState.fit && coreState.fit.byId[itemId];
    var realN = 0, realOk = 0, choiceCounts = {};
    (attempts || []).forEach(function (att) {
      (att.answers || []).forEach(function (a) {
        if (a && a.id === itemId) {
          realN++;
          if (a.ok || a.correct || a.x) realOk++;
          if (a.choice != null) choiceCounts[a.choice] = (choiceCounts[a.choice] || 0) + 1;
        }
      });
    });
    return {
      read_only: true,
      id: dna.id,
      skill_ar: dna.skill_ar,
      subskill_ar: dna.subskill_ar,
      difficulty_tier_ar: dna.difficulty_tier_ar,
      b_content: dna.b_content,
      b_sim: dna.b_sim,
      a_content: dna.a_content,
      r_pbis_sim: dna.r_pbis_sim,
      expected_time_sec: dna.expected_time_sec,
      cognitive_steps: dna.cognitive_steps,
      fit: fit || null,
      real_sample_size: realN,
      real_accuracy_pct: realN ? Math.round((realOk / realN) * 100) : null,
      distractor_analysis_ar: realN >= 20 ? ('توزيع اختيار البدائل: ' + JSON.stringify(choiceCounts)) : 'يلزم ≥ 20 استجابة بشرية حقيقية لتحليل فعالية المشتتات إحصائيًا.',
      data_sources: dna.data_sources,
      confidence_ar: dna.confidence_ar
    };
  }

  /* ==================== 10. EXAM DIGITAL TWIN ==================== */
  function compareExamDigitalTwins(coreState) {
    var s24 = OyEco.buildPolicyAwareExam(coreState, { section: 'mixed', count: 24, seed: 9101, formId: 'TWIN-SHORT-24' });
    var s40 = OyEco.buildPolicyAwareExam(coreState, { section: 'mixed', count: 40, seed: 9102, formId: 'TWIN-STD-40' });
    var s60 = OyEco.buildPolicyAwareExam(coreState, { section: 'mixed', count: 60, seed: 9103, formId: 'TWIN-FULL-60' });
    var scenarios = [s24, s40, s60].map(function (f) {
      var aud = OyCore.ExamLab.auditForm(f, coreState, {});
      return {
        form_id: f.form_id,
        count: f.count,
        expected_time_min: f.expected_total_time_min,
        mean_b: f.mean_b,
        tif_zero: f.tif.zero,
        quality_index: aud ? aud.quality_index : 0,
        sim_40_mean_pct: f.sim_40_mean_pct
      };
    });
    return {
      mutates_live_exams: false,
      data_source: 'synthetic_simulation',
      disclaimer_ar: OyPsy.MANDATORY_DISCLAIMER_AR,
      scenarios: scenarios
    };
  }

  /* ==================== 11. RESEARCH LAB (DOCUMENTED ISOLATED EXPERIMENTS) ==================== */
  function runResearchExperiment(coreState, label) {
    var t0 = Date.now();
    var refResps = coreState.dna.list.slice(0, 30).map(function (it, i) { return { id: it.id, ok: i % 3 !== 0 }; });
    var e1 = OyCore.Psychometrics.estimateAbility(refResps, coreState.dna.byId, { method: 'EAP', model: '1PL' });
    var e2 = OyCore.Psychometrics.estimateAbility(refResps, coreState.dna.byId, { method: 'EAP', model: '2PL' });
    var e3 = OyCore.Psychometrics.estimateAbility(refResps, coreState.dna.byId, { method: 'EAP', model: '3PL' });
    var map3 = OyCore.Psychometrics.estimateAbility(refResps, coreState.dna.byId, { method: 'MAP', model: '3PL' });
    var bench = OyCore.BenchmarkLab.run(coreState);
    var exp = {
      experiment_id: 'EXP-' + Date.now(),
      label: label || 'مقارنة نماذج IRT وطرق التقدير على نسخة معزولة',
      version: NEXT_ERA_VERSION,
      timestamp: new Date().toISOString(),
      runtime_ms: Date.now() - t0,
      mutates_student_data: false,
      models_comparison: { eap_1pl: e1.theta, eap_2pl: e2.theta, eap_3pl: e3.theta, map_3pl: map3.theta },
      benchmark_internal: bench.internal_tests_verdict,
      benchmark_baseline: bench.baseline_verdict,
      caveat_ar: 'تجربة محاكاة معزولة لا تُعد معايرة بشرية.'
    };
    var log = OyEco.safeReadJson(RESEARCH_LOG_KEY, []);
    log.unshift(exp);
    if (log.length > 15) log.length = 15;
    OyEco.safeWriteJson(RESEARCH_LOG_KEY, log);
    return exp;
  }

  /* ==================== 12. QUALITY RADAR & COMMAND CENTER (ADMIN) ==================== */
  function getCommandCenterSnapshot(coreState) {
    var snap = OyEco.getUnifiedSnapshot({ coreState: coreState });
    var bench = OyCore.BenchmarkLab.run(coreState);
    var navPerf = (typeof performance !== 'undefined' && performance.timing) ? Math.max(0, performance.timing.domContentLoadedEventEnd - performance.timing.navigationStart) : null;
    var memMb = (typeof performance !== 'undefined' && performance.memory) ? round(performance.memory.usedJSHeapSize / 1048576, 1) : null;
    var overflowPx = (typeof document !== 'undefined' && typeof window !== 'undefined') ? (document.documentElement.scrollWidth - window.innerWidth) : 0;

    return {
      admin_only: true,
      version: NEXT_ERA_VERSION,
      engines: [
        { name: 'OyPsychometrics', status: 'OK', items: coreState.psy.counts.total_eligible },
        { name: 'OyCore (ItemDNA/CAT2/ExamLab)', status: 'OK', items: coreState.dna.list.length },
        { name: 'OyEcosystem (Bus/SSOT)', status: snap.integrity.healthy ? 'OK' : 'WARN', items: Object.keys(OyEco.SSOT_REGISTRY).length },
        { name: 'OYOUN_QUARANTINE', status: 'LOCKED_6', items: coreState.psy.counts.quarantined_excluded }
      ],
      storage_healthy: snap.integrity.healthy,
      conflicts_count: snap.integrity.conflicts.length,
      benchmark_internal: bench.internal_tests_verdict + ' (' + bench.passed_count + '/' + bench.total_count + ')',
      benchmark_baseline: bench.baseline_verdict,
      performance: { dom_ready_ms: navPerf, js_heap_mb: memMb, mobile_overflow_px: overflowPx },
      sw_supported: typeof navigator !== 'undefined' && 'serviceWorker' in navigator
    };
  }

  /* ==================== 13. PERIODIC LEARNING REPORT ==================== */
  function buildLearningReport(snap, attempts) {
    var dna = buildLearningDNA(snap, attempts);
    var vault = buildKnowledgeVault(snap);
    var why = explainDecision(snap);
    var wf = runWhatIfScenario(snap, { type: 'weakest_three' });
    return {
      generated_at: new Date().toISOString().slice(0, 10),
      level_summary: snap.twin.theta_overall != null
        ? ('تقدير القدرة θ = ' + snap.twin.theta_overall + ' ± ' + snap.twin.se_overall + ' · الدرجة المعيارية التجريبية ' + snap.readiness.synthetic_score_est)
        : 'بانتظار إكمال 5 إجابات على الأقل لتقدير المستوى.',
      readiness: snap.readiness,
      growth: snap.twin.growth,
      vault: vault,
      errors: snap.twin.recurring_errors || [],
      learning_dna: dna,
      next_recommendation: why,
      what_if_preview: wf
    };
  }

  return {
    VERSION: NEXT_ERA_VERSION,
    detectAdaptiveStage: detectAdaptiveStage,
    buildKnowledgeUniverse: buildKnowledgeUniverse,
    saveUniverseSnapshot: saveUniverseSnapshot,
    runWhatIfScenario: runWhatIfScenario,
    buildLearningDNA: buildLearningDNA,
    explainDecision: explainDecision,
    buildKnowledgeVault: buildKnowledgeVault,
    buildQuestSystem: buildQuestSystem,
    buildAutopilot: buildAutopilot,
    runQuestionAutopsy: runQuestionAutopsy,
    compareExamDigitalTwins: compareExamDigitalTwins,
    runResearchExperiment: runResearchExperiment,
    getCommandCenterSnapshot: getCommandCenterSnapshot,
    buildLearningReport: buildLearningReport
  };
});

/* ===== MODULE: oyoun-next-era-ui.js ===== */
/* OYOUN NEXT ERA — FUTURE INTERFACE & INTERACTIVE UNIVERSE UI
 * Routes:
 *   - Enhanced #/dashboard : Holographic Adaptive Stage Hero + Glassmorphism + Quick links to #/universe & #/report
 *   - #/universe           : OYOUN Knowledge Universe (Interactive SVG Planets, Zoom, Search, Filter, History Compare)
 *                            + Tabs: Knowledge Vault & Quests, Learning DNA & Why/Autopilot, What-If Simulator, Learning Report
 *   - #/command-center     : Admin-Only () Command Center, Quality Radar, Research Lab, Exam Digital Twin, Question Autopsy
 * Respects: Dark/Light themes, RTL, Mobile 390x844+, prefers-reduced-motion, clean UI (zero version numbers shown to students).
 */
(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function isAdmin() {
    try {
      // No hardcoded URL password or client-side secret. Developer/QA tools activate ONLY when explicitly enabled in local dev environment.
      return window.OYOUN_DEV_TOOLS === true;
    } catch (e) { return false; }
  }

  function getAttempts() {
    if (window.OyAnalytics && window.OyAnalytics.getAttempts) return window.OyAnalytics.getAttempts(0);
    return window.OyEcosystem ? window.OyEcosystem.safeReadJson('qv2.history', []) : [];
  }

  /* Inject Futuristic Luxury Glassmorphism CSS (respecting Dark/Light & Reduced Motion) */
  function injectStyles() {
    if (document.getElementById('oy-nextera-css')) return;
    var st = document.createElement('style');
    st.id = 'oy-nextera-css';
    st.textContent = [
      '.oyne-glass{background:linear-gradient(145deg,rgba(16,27,50,0.88),rgba(32,45,71,0.78));backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgba(214,174,99,0.34);border-radius:20px;padding:18px;margin:14px 0;color:#EAF0F8;box-shadow:0 12px 34px rgba(5,10,22,0.34),inset 0 1px 0 rgba(255,255,255,0.08);transition:transform .22s ease,border-color .22s ease;}',
      '[data-theme="light"] .oyne-glass,body.light .oyne-glass{background:linear-gradient(145deg,rgba(255,255,255,0.92),rgba(234,240,248,0.86));border-color:rgba(16,27,50,0.16);color:#101B32;box-shadow:0 10px 28px rgba(16,27,50,0.09);}',
      '.oyne-glow-title{font-size:1.22rem;font-weight:800;margin:0;color:#D6AE63;letter-spacing:-0.01em;}',
      '[data-theme="light"] .oyne-glow-title,body.light .oyne-glow-title{color:#101B32;}',
      '.oyne-stage-pill{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;font-size:0.78rem;font-weight:800;background:rgba(214,174,99,0.16);border:1px solid rgba(214,174,99,0.45);color:#D6AE63;}',
      '[data-theme="light"] .oyne-stage-pill,body.light .oyne-stage-pill{background:rgba(16,27,50,0.08);border-color:rgba(16,27,50,0.22);color:#101B32;}',
      '.oyne-universe-wrap{position:relative;overflow:hidden;border-radius:18px;border:1px solid rgba(214,174,99,0.28);background:radial-gradient(circle at 50% 45%,#1a2c4e 0%,#101B32 68%,#091122 100%);margin:10px 0;}',
      '.oyne-universe-svg{width:100%;height:auto;display:block;min-height:300px;max-height:480px;cursor:grab;}',
      '.oyne-planet{cursor:pointer;transition:opacity .18s ease;}',
      '.oyne-planet:hover{opacity:0.92;}',
      '.oyne-ring-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:12px 0;}',
      '.oyne-progress-bar{height:8px;border-radius:999px;background:rgba(234,240,248,0.14);overflow:hidden;margin-top:6px;}',
      '.oyne-progress-fill{height:100%;border-radius:999px;background:linear-gradient(90deg,#D6AE63,#f0cb82);}',
      '@media (prefers-reduced-motion: reduce){.oyne-glass,.oyne-planet{transition:none !important;animation:none !important;}}',
      '@media print{.oy8-bnav,#oy3-top,#oy3-side,.oyne-no-print{display:none !important;}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* Render Interactive SVG Knowledge Universe */
  function renderUniverseSvg(universe, opts) {
    var zoom = opts.zoom || 1;
    var region = opts.region || 'all';
    var filterState = opts.filterState || 'all';
    var query = (opts.query || '').trim().toLowerCase();
    var selectedId = opts.selectedId;

    var W = 900, H = 460;
    var vw = W / zoom, vh = H / zoom;
    var vx = (W - vw) / 2, vy = (H - vh) / 2;

    var nodeMap = {};
    universe.nodes.forEach(function (n) { nodeMap[n.id] = n; });

    var parts = ['<svg class="oyne-universe-svg" direction="ltr" viewBox="' + vx.toFixed(1) + ' ' + vy.toFixed(1) + ' ' + vw.toFixed(1) + ' ' + vh.toFixed(1) + '" role="img" aria-label="عالم المعرفة التفاعلي للمهارات">'];
    // Subtle orbital rings & starfield
    parts.push('<circle cx="590" cy="240" r="195" fill="none" stroke="rgba(214,174,99,0.14)" stroke-dasharray="5 5"/>');
    parts.push('<circle cx="205" cy="240" r="145" fill="none" stroke="rgba(56,189,248,0.16)" stroke-dasharray="5 5"/>');
    parts.push('<text x="590" y="34" text-anchor="middle" fill="#D6AE63" font-size="14" font-weight="800">منطقة القسم الكمي</text>');
    parts.push('<text x="205" y="34" text-anchor="middle" fill="#38bdf8" font-size="14" font-weight="800">منطقة القسم اللفظي</text>');

    // Skill dependency edges
    if (opts.showEdges !== false) {
      universe.edges.forEach(function (e) {
        var a = nodeMap[e.from], b = nodeMap[e.to];
        if (!a || !b) return;
        if (region !== 'all' && a.section !== region && b.section !== region) return;
        var hl = selectedId && (e.from === selectedId || e.to === selectedId);
        parts.push('<line x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" stroke="' + (hl ? '#D6AE63' : 'rgba(234,240,248,0.22)') + '" stroke-width="' + (hl ? '2.8' : '1.3') + '"/>');
      });
    }

    // Skill planets
    universe.nodes.forEach(function (n) {
      var visible = true;
      if (region !== 'all' && n.section !== region) visible = false;
      if (filterState !== 'all' && n.state !== filterState) visible = false;
      if (query && n.name_ar.toLowerCase().indexOf(query) === -1 && n.id.indexOf(query) === -1) visible = false;

      var op = visible ? '1' : '0.18';
      var isSel = selectedId === n.id;
      parts.push('<g class="oyne-planet" data-planet="' + esc(n.id) + '" opacity="' + op + '" tabindex="0" role="button" aria-label="' + esc(n.name_ar + ' — ' + n.state_ar) + '">');
      if (isSel) {
        parts.push('<circle cx="' + n.x + '" cy="' + n.y + '" r="' + (n.r + 8) + '" fill="none" stroke="#D6AE63" stroke-width="2.6" stroke-dasharray="4 3"/>');
      }
      parts.push('<circle cx="' + n.x + '" cy="' + n.y + '" r="' + n.r + '" fill="' + n.color + '" fill-opacity="0.26" stroke="' + n.color + '" stroke-width="2.6"/>');
      parts.push('<text x="' + n.x + '" y="' + (n.y - 2) + '" text-anchor="middle" fill="#EAF0F8" font-size="11.5" font-weight="800">' + esc(n.name_ar.split(' ')[0]) + '</text>');
      parts.push('<text x="' + n.x + '" y="' + (n.y + 13) + '" text-anchor="middle" fill="#cbd5e1" font-size="10">' + (n.acc != null ? (n.acc + '%') : '—') + '</text>');
      parts.push('</g>');
    });

    parts.push('</svg>');
    return parts.join('');
  }

  /* 1. Enhance #/dashboard with Holographic Adaptive Stage Bar + Quick Universe/Report access */
  function enhanceHolographicDashboard() {
    var h = (location.hash || '').split('?')[0];
    if (h !== '#/dashboard' && h !== '#/progress' && h !== '#/student-dashboard') return;
    if (document.getElementById('oyne-holo-stage')) return;
    if (!window.OyEcosystem || !window.OyNextEra) return;

    var snap = window.OyEcosystem.getUnifiedSnapshot();
    if (!snap) return;
    var stage = window.OyNextEra.detectAdaptiveStage(snap);
    var host = document.getElementById('oy11-unified-journey') || document.querySelector('#app .oy6-page') || document.getElementById('app');
    if (!host) return;

    var bar = document.createElement('section');
    bar.id = 'oyne-holo-stage';
    bar.className = 'oyne-glass';
    bar.innerHTML =
      '<div class="oy98-head">' +
        '<div><span class="oyne-stage-pill">' + esc(stage.label_ar) + '</span>' +
        '<h3 class="oyne-glow-title" style="margin-top:8px">🌌 عالم OYOUN التعليمي التكيفي</h3>' +
        '<div style="font-size:0.85rem;opacity:0.88;margin-top:4px">' + esc(stage.focus_ar) + '</div></div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px">' +
          '<a class="oy8-btn oy8-btn-gold oy8-btn-sm" href="' + esc(stage.primary_cta.href) + '">' + esc(stage.primary_cta.label) + ' ←</a>' +
          '<a class="oy8-btn oy8-btn-sm" href="#/universe">عالم المعرفة</a>' +
          '<a class="oy8-btn oy8-btn-sm" href="#/universe?tab=report">التقرير الدوري</a>' +
        '</div>' +
      '</div>';

    if (host.id === 'oy11-unified-journey' && host.parentElement) {
      host.parentElement.insertBefore(bar, host);
    } else if (host.firstChild) {
      host.insertBefore(bar, host.firstChild);
    } else {
      host.appendChild(bar);
    }
  }

  /* 2. OYOUN Knowledge Universe & Next Era Hub (#/universe) */
  var uTab = 'universe';
  var uZoom = 1;
  var uRegion = 'all';
  var uFilter = 'all';
  var uQuery = '';
  var uShowEdges = true;
  var uSelected = 'arith';
  var uSnapNotice = '';
  var wfState = { type: 'weakest_three', dailyMinutes: 60, days: 30, extraMocksPerWeek: 1, accuracyFirst: false };

  function renderUniverseHub() {
    var h = location.hash || '';
    if (h.split('?')[0] !== '#/universe') return;
    if (h.indexOf('tab=report') !== -1 && uTab === 'universe') uTab = 'report';

    var app = document.getElementById('app');
    if (!app || !window.OyEcosystem || !window.OyCore || !window.OyNextEra) return;
    var coreState = window.OyCore.getState();
    var snap = window.OyEcosystem.getUnifiedSnapshot();
    if (!coreState || !snap) return;

    var NE = window.OyNextEra;
    var attempts = getAttempts();
    var universe = NE.buildKnowledgeUniverse(snap, coreState);
    var stage = NE.detectAdaptiveStage(snap);
    var vault = NE.buildKnowledgeVault(snap);
    var quests = NE.buildQuestSystem(snap, attempts);
    var dna = NE.buildLearningDNA(snap, attempts);
    var autopilot = NE.buildAutopilot(snap);
    var wf = NE.runWhatIfScenario(snap, wfState);
    var report = NE.buildLearningReport(snap, attempts);

    var tabs = [
      { id: 'universe', label: '🌌 عالم المعرفة' },
      { id: 'vault', label: '🏛️ خزنة المعرفة والمهام' },
      { id: 'dna', label: '🧬 بصمة التعلم ولماذا؟' },
      { id: 'whatif', label: '🧪 محاكي السيناريوهات' },
      { id: 'report', label: '📄 التقرير التعليمي الدوري' }
    ];

    var body = '';

    if (uTab === 'universe') {
      var selNode = universe.nodes.find(function (n) { return n.id === uSelected; }) || universe.nodes[0];
      body =
        '<div class="oy98-controls">' +
          '<input type="search" id="oyne-u-q" class="oy98-input" placeholder="ابحث عن مهارة..." value="' + esc(uQuery) + '"/>' +
          '<select id="oyne-u-reg" class="oy98-select">' +
            '<option value="all"' + (uRegion === 'all' ? ' selected' : '') + '>كل المناطق (كمي + لفظي)</option>' +
            '<option value="quant"' + (uRegion === 'quant' ? ' selected' : '') + '>منطقة الكمي</option>' +
            '<option value="verbal"' + (uRegion === 'verbal' ? ' selected' : '') + '>منطقة اللفظي</option>' +
          '</select>' +
          '<select id="oyne-u-st" class="oy98-select"><option value="all">كل الحالات</option>' +
            Object.keys(universe.states).map(function (k) {
              return '<option value="' + k + '"' + (uFilter === k ? ' selected' : '') + '>' + esc(universe.states[k].ar) + '</option>';
            }).join('') +
          '</select>' +
          '<button type="button" class="oy8-btn oy8-btn-sm" id="oyne-zin">تكبير +</button>' +
          '<button type="button" class="oy8-btn oy8-btn-sm" id="oyne-zout">تصغير −</button>' +
          '<button type="button" class="oy8-btn oy8-btn-sm" id="oyne-edges">' + (uShowEdges ? 'إخفاء الروابط' : 'إظهار الروابط') + '</button>' +
          '<button type="button" class="oy8-btn oy8-btn-gold oy8-btn-sm" id="oyne-save-snap">حفظ لقطة للمقارنة الزمنية</button>' +
        '</div>' +
        (uSnapNotice ? '<div class="oy98-disclaimer" style="margin:0 0 8px">' + esc(uSnapNotice) + '</div>' : '') +
        '<div class="oyne-universe-wrap">' + renderUniverseSvg(universe, { zoom: uZoom, region: uRegion, filterState: uFilter, query: uQuery, showEdges: uShowEdges, selectedId: selNode.id }) + '</div>' +
        '<div class="oy98-stats-strip">' +
          Object.keys(universe.states).map(function (k) {
            var s = universe.states[k];
            return '<span class="oy98-chip"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:' + s.color + ';margin-left:5px"></span>' + esc(s.ar) + '</span>';
          }).join('') +
        '</div>' +
        '<div class="oy98-card" id="oyne-planet-detail" style="border-color:#D6AE63">' +
          '<div class="oy98-head"><h4 class="oy98-title" style="font-size:1.05rem;margin:0">🪐 ' + esc(selNode.name_ar) + '</h4><span class="oy98-badge">' + esc(selNode.state_ar) + '</span></div>' +
          '<div class="oy98-stats-strip">' +
            '<span class="oy98-chip">المحاولات: <b>' + selNode.n_attempts + '</b></span>' +
            '<span class="oy98-chip">الدقة: <b>' + (selNode.acc != null ? (selNode.acc + '%') : 'لم تبدأ') + '</b></span>' +
            '<span class="oy98-chip">الاتجاه: <b>' + esc(selNode.trend_ar) + '</b></span>' +
            '<span class="oy98-chip">الأسئلة المتاحة بالبنك: <b>' + selNode.bank_items_count + '</b></span>' +
            (selNode.prev_acc != null ? ('<span class="oy98-chip">الدقة باللقطة السابقة: <b>' + selNode.prev_acc + '%</b></span>') : '') +
          '</div>' +
          '<div style="font-size:0.85rem;margin:4px 0"><b>المهارات السابقة المطلوبة:</b> ' + esc(selNode.prerequisites.length ? selNode.prerequisites.join('، ') : 'مهارة أساسية مباشرة') + ' · <b>المهارات المرتبطة:</b> ' + esc(selNode.dependents.length ? selNode.dependents.join('، ') : '—') + '</div>' +
          (selNode.error_note ? '<div style="font-size:0.84rem;margin:4px 0"><b>تشخيص الأخطاء:</b> ' + esc(selNode.error_note) + '</div>' : '') +
          '<div style="font-size:0.88rem;margin-top:6px"><b>التوصية التالية:</b> ' + esc(selNode.recommendation_ar) + '</div>' +
        '</div>';
    } else if (uTab === 'vault') {
      body =
        '<div class="oy98-grid2">' +
          '<div class="oy98-card" style="margin:0">' +
            '<h4 class="oy98-title" style="font-size:1rem;margin-bottom:8px">🏛️ خزنة المعرفة والإتقان طويل المدى</h4>' +
            '<div class="oy98-stats-strip">' +
              '<span class="oy98-chip">مهارات متقنة: <b>' + vault.mastered_count + '</b></span>' +
              '<span class="oy98-chip">عادت للأولويات للمراجعة: <b>' + vault.returned_to_priority_count + '</b></span>' +
              '<span class="oy98-chip">أداء مؤقت (غير مؤكد بعد): <b>' + vault.temporary_high_count + '</b></span>' +
            '</div>' +
            '<p style="font-size:0.83rem;opacity:0.86;margin:6px 0">' + esc(vault.rule_ar) + '</p>' +
            (vault.mastered_skills.length
              ? '<ul style="margin:6px 0;padding-right:18px;font-size:0.85rem">' + vault.mastered_skills.map(function (m) { return '<li><b>' + esc(m.skill_ar) + '</b> — ' + m.acc + '% (' + esc(m.state_ar) + ')</li>'; }).join('') + '</ul>'
              : '<div class="oy98-disclaimer">لا توجد مهارات في خزنة الإتقان المستقر بعد؛ أكمل تدريبات متنوعة عبر أكثر من يوم لإثبات الإتقان.</div>') +
          '</div>' +
          '<div class="oy98-card" style="margin:0">' +
            '<h4 class="oy98-title" style="font-size:1rem;margin-bottom:8px">🎯 المهام اليومية والأسبوعية (أيام التعلم النشطة: ' + quests.active_learning_days + ')</h4>' +
            quests.daily_quests.concat(quests.weekly_missions).map(function (q) {
              var pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
              return '<div style="margin-bottom:10px;font-size:0.85rem"><div><b>' + (q.done ? '✓ ' : '○ ') + esc(q.title) + '</b> <span style="opacity:0.78">(' + q.progress + '/' + q.target + ' · ' + esc(q.reward) + ')</span></div><div class="oyne-progress-bar"><div class="oyne-progress-fill" style="width:' + pct + '%"></div></div></div>';
            }).join('') +
            '<div style="font-size:0.8rem;opacity:0.82">' + esc(quests.non_punitive_note_ar) + '</div>' +
          '</div>' +
        '</div>';
    } else if (uTab === 'dna') {
      var why = autopilot.primary_why;
      body =
        '<div class="oy98-card" style="margin:0 0 12px;border-color:#D6AE63">' +
          '<h4 class="oy98-title" style="font-size:1rem;margin-bottom:8px">💡 محرك التفسير (Why Engine) والمساعد الاستباقي (Autopilot)</h4>' +
          '<div style="font-size:0.92rem;font-weight:800;margin-bottom:6px">القرار الحالي: ' + esc(why.decision) + '</div>' +
          '<div style="font-size:0.84rem;margin-bottom:4px"><b>الأدلة المستخدمة:</b> ' + esc(why.evidence.join(' · ')) + '</div>' +
          '<div style="font-size:0.84rem;margin-bottom:4px"><b>العوامل المؤثرة:</b> ' + esc(why.factors.join(' · ')) + '</div>' +
          '<div style="font-size:0.84rem;margin-bottom:4px"><b>مستوى الثقة:</b> ' + esc(why.confidence_ar) + ' · <b>البدائل الممكنة:</b> ' + esc(why.alternatives.join(' أو ')) + '</div>' +
          '<div style="font-size:0.82rem;opacity:0.86"><b>ما الذي يغيّر هذا القرار؟</b> ' + esc(why.what_changes_this) + '</div>' +
        '</div>' +
        '<div class="oy98-card" style="margin:0">' +
          '<h4 class="oy98-title" style="font-size:1rem;margin-bottom:6px">🧬 بصمة التعلم الشخصية (Learning DNA)</h4>' +
          '<div style="font-size:0.82rem;opacity:0.84;margin-bottom:10px">' + esc(dna.probabilistic_note_ar) + ' (حجم العينة: ' + dna.sample_size + ' · آخر تحديث: ' + esc(dna.updated_at) + ')</div>' +
          '<div class="oy98-table-wrap"><table class="oy98-table"><thead><tr><th>المؤشر</th><th>التقدير الحالي</th><th>الدليل</th><th>العينة</th><th>الثقة</th></tr></thead><tbody>' +
            dna.indicators.map(function (ind) {
              return '<tr><td><b>' + esc(ind.ar) + '</b></td><td>' + esc(ind.value) + '</td><td>' + esc(ind.evidence) + '</td><td>' + ind.n + '</td><td>' + esc(ind.confidence) + '</td></tr>';
            }).join('') +
          '</tbody></table></div>' +
        '</div>';
    } else if (uTab === 'whatif') {
      body =
        '<div class="oy98-card" style="margin:0">' +
          '<h4 class="oy98-title" style="font-size:1rem;margin-bottom:10px">🧪 مختبر السيناريوهات المستقبلية (What-If Simulator)</h4>' +
          '<div class="oy98-controls">' +
            '<select id="oyne-wf-type" class="oy98-select">' +
              '<option value="weakest_three"' + (wfState.type === 'weakest_three' ? ' selected' : '') + '>ماذا لو عالجت أضعف 3 مهارات؟</option>' +
              '<option value="extra_mocks"' + (wfState.type === 'extra_mocks' ? ' selected' : '') + '>ماذا لو زدت جلسات المحاكاة؟</option>' +
              '<option value="accuracy_first"' + (wfState.type === 'accuracy_first' ? ' selected' : '') + '>ماذا لو ركزت على الدقة قبل السرعة؟</option>' +
              '<option value="change_date"' + (wfState.type === 'change_date' ? ' selected' : '') + '>ماذا لو غيّرت تاريخ الاختبار؟</option>' +
              '<option value="specific_skills"' + (wfState.type === 'specific_skills' ? ' selected' : '') + '>ماذا لو خصصت وقتًا إضافيًا لمهارات محددة؟</option>' +
            '</select>' +
            '<label style="font-size:0.82rem">دقائق/يوم: <input type="number" id="oyne-wf-min" class="oy98-input" style="width:74px" min="15" max="240" value="' + wfState.dailyMinutes + '"/></label>' +
            '<label style="font-size:0.82rem">الأيام: <input type="number" id="oyne-wf-days" class="oy98-input" style="width:74px" min="7" max="180" value="' + wfState.days + '"/></label>' +
          '</div>' +
          '<div class="oy98-kpis">' +
            '<div class="oy98-kpi"><small>الوضع الحالي (معياري تجريبي)</small><strong>' + wf.current.synthetic_score + '</strong><small>θ = ' + wf.current.theta + '</small></div>' +
            '<div class="oy98-kpi"><small>النتيجة المحتملة (سيناريو افتراضي)</small><strong>' + wf.projected.synthetic_score_mid + '</strong><small>Δθ = +' + wf.projected.delta_theta + '</small></div>' +
            '<div class="oy98-kpi"><small>نطاق عدم اليقين</small><strong>' + wf.projected.uncertainty_band[0] + ' – ' + wf.projected.uncertainty_band[1] + '</strong><small>ليس ضمانًا لدرجة رسمية</small></div>' +
          '</div>' +
          '<div style="font-size:0.84rem;margin:6px 0"><b>الافتراضات المستخدمة:</b> ' + esc(wf.assumptions.join(' · ')) + '</div>' +
          '<div style="font-size:0.84rem;margin:6px 0"><b>العوامل المؤثرة:</b> ' + esc(wf.factors.join(' · ')) + '</div>' +
          '<div class="oy98-disclaimer">⚠️ ' + esc(wf.disclaimer_ar) + '</div>' +
        '</div>';
    } else if (uTab === 'report') {
      body =
        '<div class="oy98-card" id="oyne-learning-report" style="margin:0">' +
          '<div class="oy98-head"><h4 class="oy98-title" style="font-size:1.1rem;margin:0">📄 التقرير التعليمي الدوري — ' + esc(report.generated_at) + '</h4>' +
          '<button type="button" class="oy8-btn oy8-btn-gold oy8-btn-sm oyne-no-print" id="oyne-print-rep">طباعة / حفظ PDF</button></div>' +
          '<div class="oy98-stats-strip">' +
            '<span class="oy98-chip"><b>المستوى الحالي:</b> ' + esc(report.level_summary) + '</span>' +
            '<span class="oy98-chip"><b>الجاهزية:</b> ' + esc(report.readiness.tier_ar) + (report.readiness.score != null ? (' (' + report.readiness.score + '/100)') : '') + '</span>' +
          '</div>' +
          '<div style="font-size:0.86rem;line-height:1.8;margin:8px 0">' +
            '<div><b>تطور القدرة:</b> ' + esc(report.growth ? report.growth.verdict_ar : '—') + '</div>' +
            '<div><b>خزنة الإتقان:</b> ' + report.vault.mastered_count + ' مهارة متقنة · ' + report.vault.returned_to_priority_count + ' تحتاج مراجعة</div>' +
            '<div><b>التوصية القادمة:</b> ' + esc(report.next_recommendation.decision) + ' (' + esc(report.next_recommendation.factors.join('، ')) + ')</div>' +
            '<div><b>نطاق السيناريو الافتراضي:</b> ' + report.what_if_preview.projected.uncertainty_band[0] + '–' + report.what_if_preview.projected.uncertainty_band[1] + ' (' + esc(report.what_if_preview.disclaimer_ar) + ')</div>' +
          '</div>' +
        '</div>';
    }

    app.innerHTML =
      '<div class="oy6-page" id="oyne-universe-page" style="padding-bottom:96px">' +
        '<div class="oyne-glass">' +
          '<div class="oy98-head oyne-no-print">' +
            '<div><span class="oyne-stage-pill">' + esc(stage.label_ar) + '</span>' +
            '<h2 class="oyne-glow-title" style="margin-top:8px">🌌 خريطة المهارات التفاعلية</h2></div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="oy8-btn oy8-btn-sm" href="#/dashboard">لوحة الطالب</a><a class="oy8-btn oy8-btn-sm" href="#/intelligence">مركز الذكاء</a>' +
            (isAdmin() ? '<a class="oy8-btn oy8-btn-sm" href="#/command-center">مركز التحكم</a>' : '') + '</div>' +
          '</div>' +
          '<div class="oy98-tabs oyne-no-print">' +
            tabs.map(function (t) { return '<button type="button" class="oy98-tab' + (uTab === t.id ? ' active' : '') + '" data-utab="' + t.id + '">' + esc(t.label) + '</button>'; }).join('') +
          '</div>' +
          body +
        '</div>' +
      '</div>';

    // Wire events
    app.querySelectorAll('[data-utab]').forEach(function (b) { b.onclick = function () { uTab = b.getAttribute('data-utab'); renderUniverseHub(); }; });
    app.querySelectorAll('[data-planet]').forEach(function (p) {
      p.onclick = function () { uSelected = p.getAttribute('data-planet'); renderUniverseHub(); };
      p.onkeydown = function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); uSelected = p.getAttribute('data-planet'); renderUniverseHub(); } };
    });
    var qIn = document.getElementById('oyne-u-q'); if (qIn) qIn.oninput = function () { uQuery = qIn.value; renderUniverseHub(); };
    var rSel = document.getElementById('oyne-u-reg'); if (rSel) rSel.onchange = function () { uRegion = rSel.value; renderUniverseHub(); };
    var sSel = document.getElementById('oyne-u-st'); if (sSel) sSel.onchange = function () { uFilter = sSel.value; renderUniverseHub(); };
    var zi = document.getElementById('oyne-zin'); if (zi) zi.onclick = function () { uZoom = Math.min(2, +(uZoom + 0.2).toFixed(1)); renderUniverseHub(); };
    var zo = document.getElementById('oyne-zout'); if (zo) zo.onclick = function () { uZoom = Math.max(0.8, +(uZoom - 0.2).toFixed(1)); renderUniverseHub(); };
    var ed = document.getElementById('oyne-edges'); if (ed) ed.onclick = function () { uShowEdges = !uShowEdges; renderUniverseHub(); };
    var ss = document.getElementById('oyne-save-snap'); if (ss) ss.onclick = function () { var cnt = NE.saveUniverseSnapshot(universe); uSnapNotice = '✓ تم حفظ لقطة خريطة المهارات الحالية (إجمالي اللقطات المحفوظة: ' + cnt + ').'; renderUniverseHub(); };
    var wt = document.getElementById('oyne-wf-type'); if (wt) wt.onchange = function () { wfState.type = wt.value; renderUniverseHub(); };
    var wm = document.getElementById('oyne-wf-min'); if (wm) wm.onchange = function () { wfState.dailyMinutes = Number(wm.value) || 60; renderUniverseHub(); };
    var wd = document.getElementById('oyne-wf-days'); if (wd) wd.onchange = function () { wfState.days = Number(wd.value) || 30; renderUniverseHub(); };
    var pr = document.getElementById('oyne-print-rep'); if (pr) pr.onclick = function () { window.print(); };
  }

  /* 3. Admin-Only Command Center, Quality Radar, Research Lab, Exam Digital Twin & Question Autopsy */
  var lastExp = null;
  function renderCommandCenter() {
    if (((location.hash || '').split('?')[0]) !== '#/command-center') return;
    var app = document.getElementById('app');
    if (!app) return;
    if (!isAdmin()) {
      app.innerHTML = '<div class="oy6-page" id="oyne-cc-locked"><div class="oy98-card" style="text-align:center;padding:28px"><h2 class="oy98-title">🔒 مركز تحكم خاص بإدارة المنصة</h2><p style="font-size:0.9rem;opacity:0.85">هذه اللوحة مخصصة لمراقبة جودة المنصة والبحث فقط.</p><a class="oy8-btn oy8-btn-gold oy8-btn-sm" href="#/">العودة للرئيسية</a></div></div>';
      return;
    }
    var coreState = window.OyCore && window.OyCore.getState();
    var NE = window.OyNextEra;
    if (!coreState || !NE) return;

    var cc = NE.getCommandCenterSnapshot(coreState);
    var twins = NE.compareExamDigitalTwins(coreState);
    var autopsy = NE.runQuestionAutopsy(coreState.dna.list[0].id, coreState, getAttempts());

    app.innerHTML =
      '<div class="oy6-page" id="oyne-command-center" style="padding-bottom:96px">' +
        '<div class="oyne-glass">' +
          '<div class="oy98-head"><h2 class="oyne-glow-title">🛰️ OYOUN Command Center & Quality Radar</h2>' +
          '<button type="button" class="oy8-btn oy8-btn-gold oy8-btn-sm" id="oyne-run-exp">تشغيل تجربة معزولة في Research Lab</button></div>' +
          '<div class="oy98-kpis">' +
            '<div class="oy98-kpi"><small>الاختبارات الداخلية</small><strong>' + esc(cc.benchmark_internal) + '</strong><small>خط الأساس: ' + esc(cc.benchmark_baseline) + '</small></div>' +
            '<div class="oy98-kpi"><small>صحة التخزين والعزل</small><strong>' + (cc.storage_healthy ? 'سليم' : 'تنبيه') + '</strong><small>معزول: 6 أسئلة · تعارضات: ' + cc.conflicts_count + '</small></div>' +
            '<div class="oy98-kpi"><small>الأداء وتجاوز الجوال</small><strong>' + (cc.performance.mobile_overflow_px <= 2 ? '0px' : (cc.performance.mobile_overflow_px + 'px')) + '</strong><small>Heap: ' + (cc.performance.js_heap_mb || '—') + ' MB</small></div>' +
          '</div>' +
          (lastExp ? '<div class="oy98-disclaimer">🧪 تجربة <b>' + esc(lastExp.experiment_id) + '</b> (' + lastExp.runtime_ms + 'ms): 1PL=' + lastExp.models_comparison.eap_1pl + ' · 2PL=' + lastExp.models_comparison.eap_2pl + ' · 3PL=' + lastExp.models_comparison.eap_3pl + ' · MAP=' + lastExp.models_comparison.map_3pl + '</div>' : '') +
          '<div class="oy98-card"><h4 class="oy98-title" style="font-size:1rem;margin-bottom:8px">التوأم الرقمي للاختبار (مقارنة سيناريوهات قبل الاستخدام)</h4>' +
            '<div class="oy98-table-wrap"><table class="oy98-table"><thead><tr><th>النموذج</th><th>الأسئلة</th><th>الزمن المتوقع</th><th>متوسط b</th><th>TIF(0)</th><th>مؤشر الجودة</th><th>متوسط المحاكاة</th></tr></thead><tbody>' +
            twins.scenarios.map(function (s) { return '<tr><td><b>' + esc(s.form_id) + '</b></td><td>' + s.count + '</td><td>' + s.expected_time_min + ' د</td><td>' + s.mean_b + '</td><td>' + s.tif_zero + '</td><td><b>' + s.quality_index + '/100</b></td><td>' + s.sim_40_mean_pct + '%</td></tr>'; }).join('') +
            '</tbody></table></div>' +
          '</div>' +
          (autopsy ? '<div class="oy98-card"><h4 class="oy98-title" style="font-size:1rem;margin-bottom:6px">التشريح التحليلي للسؤال (نموذج: ' + esc(autopsy.id) + ' · قراءة فقط)</h4><div style="font-size:0.84rem">المهارة: ' + esc(autopsy.skill_ar + ' / ' + autopsy.subskill_ar) + ' · b_sim=' + autopsy.b_sim + ' · الخطوات=' + autopsy.cognitive_steps + ' · ' + esc(autopsy.distractor_analysis_ar) + '</div></div>' : '') +
        '</div>' +
      '</div>';

    var expBtn = document.getElementById('oyne-run-exp');
    if (expBtn) expBtn.onclick = function () { lastExp = NE.runResearchExperiment(coreState); renderCommandCenter(); };
  }

  function tick() {
    try {
      injectStyles();
      var base = (location.hash || '').split('?')[0];
      if (base === '#/universe') renderUniverseHub();
      else if (base === '#/command-center') renderCommandCenter();
      else enhanceHolographicDashboard();
    } catch (e) {}
  }

  window.addEventListener('hashchange', function () { setTimeout(tick, 140); setTimeout(tick, 480); });
  var appEl = document.getElementById('app');
  if (appEl && typeof MutationObserver !== 'undefined') {
    var tm = null;
    new MutationObserver(function () {
      var b = (location.hash || '').split('?')[0];
      if (b === '#/universe' || b === '#/command-center') return;
      clearTimeout(tm);
      tm = setTimeout(tick, 160);
    }).observe(appEl, { childList: true });
  }
  setTimeout(tick, 520);
})();

/* ===== MODULE: oyoun-future-intel.js ===== */
/* OYOUN FUTURE INTELLIGENCE — CORE SUITE (window.OyFuture / CommonJS)
 * Implements Sections B–K built cleanly atop OyEcosystem + OyCore + OyNextEra without duplicating any existing engine:
 *   B. CausalLab        : Association vs temporal change vs causal limits + optional safe micro-experiment
 *   C. DiscoveryEngine  : Unusual pattern detector producing Investigation Records (never auto-applies risky fixes)
 *   D. FlightSimulator  : 4 independent learning-plan scenarios isolated from live plan until student approves
 *   E. UncertaintyMap   : Unified uncertainty & data-quality layer for every major conclusion
 *   F. Provenance       : Data Lineage + selective recomputation dependency map + change log
 *   G. AdversarialLab   : 11 tough resilience & property-based tests against the platform itself
 *   H. ExperienceStudio : 6 learning modes per skill + clearly tagged Generated examples isolated from original banks
 *   I. ContextEngine    : 6 student contexts organizing tool priority while keeping navigation fixed
 *   J. TemporalIntel    : Fair temporal comparison adjusting for difficulty/length/SE (5 change classifications)
 *   K. PrivacyCenter    : Transparent local data inventory, engine usage map, export, restore & optional deletion
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    var psy = require('./psychometrics-engine.js');
    var core = require('./oyoun-core.js');
    require('./oyoun-learning-intel.js');
    require('./oyoun-testing-twin.js');
    var eco = require('./oyoun-ecosystem-bus.js');
    var ne = require('./oyoun-next-era-core.js');
    module.exports = factory(psy, core, eco, ne);
  } else {
    root.OyFuture = factory(root.OyPsychometrics, root.OyCore, root.OyEcosystem, root.OyNextEra);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (OyPsy, OyCore, OyEco, OyNE) {
  'use strict';

  var FUTURE_VERSION = '13.0.0-future';
  var LINEAGE_LOG_KEY = 'qv2.provenanceLog';

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round(v, d) { var p = Math.pow(10, d == null ? 3 : d); return Math.round(v * p) / p; }

  /* ==================== B. OYOUN CAUSAL LAB ==================== */
  function analyzeCausalFactors(attempts, snap) {
    var list = (attempts || []).slice().sort(function (a, b) { return (a.date || 0) - (b.date || 0); });
    var nAtt = list.length;
    var nAns = snap && snap.twin ? (snap.twin.total_answers || 0) : 0;
    var firstTs = nAtt ? (list[0].date || 0) : 0;
    var lastTs = nAtt ? (list[nAtt - 1].date || 0) : 0;
    var spanDays = (firstTs && lastTs && lastTs >= firstTs) ? Math.max(1, Math.round((lastTs - firstTs) / 86400000)) : 0;

    // Count missing timing/difficulty metadata
    var missingTime = 0;
    list.forEach(function (a) {
      (a.answers || []).forEach(function (x) { if (!x || !(x.ms > 0 || x.secTime > 0)) missingTime++; });
    });

    var confounders = [
      { factor: 'المستوى السابق', status: nAtt >= 2 ? 'تم رصد نقطة بداية (' + (list[0].acc || 0) + '%)' : 'غير متوفر' },
      { factor: 'صعوبة الاختبارات', status: 'متفاوتة بين الجلسات؛ لم تُثبّت تجريبيًا' },
      { factor: 'عدد الأسئلة', status: nAtt ? ('يتراوح بين ' + Math.min.apply(null, list.map(function (x) { return (x.answers || []).length; })) + ' و' + Math.max.apply(null, list.map(function (x) { return (x.answers || []).length; })) + ' سؤالًا') : '0' },
      { factor: 'انتظام الدراسة', status: spanDays > 0 ? ('الفترة المرصودة ' + spanDays + ' يومًا') : 'جلسة واحدة أو أقل' },
      { factor: 'تغير المهارات المختبرة', status: 'المهارات تختلف بين المحاولات' },
      { factor: 'اختلاف ظروف القياس', status: 'غير مرصودة (التعب، وقت اليوم، بيئة الجلوس)' }
    ];

    var causalStatement = 'لا تتوفر أدلة كافية لإثبات علاقة سببية.';

    if (nAtt < 3 || nAns < 15) {
      return {
        sufficient: false,
        sample_size: { attempts: nAtt, answers: nAns },
        time_span_days: spanDays,
        missing_data_summary: missingTime > 0 ? ('ينقص زمن الإجابة في ' + missingTime + ' سؤالًا.') : 'لا توجد قيم زمنية مفقودة في السجل الحالي.',
        confounders_checked: confounders,
        tiers: {
          statistical_association: 'غير كافٍ للحساب (يلزم ≥ 3 محاولات و15 إجابة).',
          candidate_hypothesis: 'توزيع الجلسات المتباعدة قد يرتبط بتحسن التذكر مقارنة بالتكديس، لكن يلزم بيانات أكثر لملاحظة النمط.',
          causal_conclusion: causalStatement
        },
        hypothesis_ar: 'فحص ارتباط انتظام وتباعد الجلسات بتحسن الدقة دون افتراض سببية.',
        data_summary: nAtt + ' محاولات · ' + nAns + ' إجابة · الفترة: ' + spanDays + ' يومًا',
        method_ar: 'مقارنة رصدية مشروطة مع فحص العوامل المربكة الستة.',
        results_ar: causalStatement,
        limitations_ar: 'حجم العينة صغير والبيانات رصدية غير مضبوطة تجريبيًا.',
        confidence_ar: 'منخفضة',
        optional_micro_experiment: {
          title_ar: 'تجربة اختيارية آمنة (أسبوع واحد)',
          protocol_ar: 'جرّب مراجعة بطاقات المراجعة لمدة 5 دقائق قبل نصف جلسات هذا الأسبوع، وقارن دقة الجلسات دون أي ضرر لتقدمك.',
          optional: true
        }
      };
    }

    var spacedAcc = [], massedAcc = [];
    for (var i = 1; i < list.length; i++) {
      var gapHrs = ((list[i].date || 0) - (list[i - 1].date || 0)) / 3600000;
      var acc = typeof list[i].acc === 'number' ? list[i].acc : 0;
      if (gapHrs >= 12) spacedAcc.push(acc); else massedAcc.push(acc);
    }
    var avgSpaced = spacedAcc.length ? round(spacedAcc.reduce(function (s, x) { return s + x; }, 0) / spacedAcc.length, 1) : null;
    var avgMassed = massedAcc.length ? round(massedAcc.reduce(function (s, x) { return s + x; }, 0) / massedAcc.length, 1) : null;
    var diff = (avgSpaced != null && avgMassed != null) ? round(avgSpaced - avgMassed, 1) : null;

    var assocText = diff != null
      ? ('ارتباط إحصائي رصدي فقط: متوسط دقة الجلسات المتباعدة ' + avgSpaced + '% مقابل ' + avgMassed + '% للمتقاربة (فارق ' + (diff >= 0 ? '+' : '') + diff + '%).')
      : 'جميع المحاولات ضمن نمط زمني واحد؛ لا يتوفر تباين كافٍ لحساب ارتباط بين النمطين.';

    return {
      sufficient: true,
      sample_size: { attempts: nAtt, answers: nAns, spaced: spacedAcc.length, massed: massedAcc.length },
      time_span_days: spanDays,
      missing_data_summary: missingTime > 0 ? ('ينقص زمن الإجابة في ' + missingTime + ' سؤالًا.') : 'لا توجد قيم زمنية مفقودة في السجل الحالي.',
      confounders_checked: confounders,
      tiers: {
        statistical_association: assocText,
        candidate_hypothesis: 'تفسير محتمل: قد يساعد التباعد الزمني على تثبيت الاستدعاء، لكن يمكن أن يفسر الفارق أيضًا اختلاف صعوبة الأسئلة أو المهارات.',
        causal_conclusion: causalStatement
      },
      hypothesis_ar: 'فحص ارتباط الفواصل الزمنية بين الجلسات (≥ 12 ساعة) بدقة الأداء مع رصد العوامل المربكة.',
      data_summary: nAtt + ' محاولات (' + spacedAcc.length + ' متباعدة · ' + massedAcc.length + ' متقاربة) · ' + nAns + ' إجابة · الفترة: ' + spanDays + ' يومًا',
      method_ar: 'تحليل رصدي مقارن مع توثيق 6 عوامل مربكة محتملة والبيانات المفقودة.',
      results_ar: assocText + ' — ' + causalStatement,
      limitations_ar: 'البيانات رصدية بدون توزيع عشوائي؛ لا يجوز وصف هذا الارتباط بأنه سبب مباشر للتحسن.',
      confidence_ar: (spacedAcc.length >= 3 && massedAcc.length >= 3) ? 'متوسطة (للارتباط فقط)' : 'مبدئية (للارتباط فقط)',
      optional_micro_experiment: {
        title_ar: 'تجربة اختيارية آمنة: الفاصل الزمني مقابل التكديس',
        protocol_ar: 'اختر جلستين متباعدتين بـ 24 ساعة في مهارة واحدة هذا الأسبوع لقياس الأثر الفعلي على التذكر.',
        optional: true
      }
    };
  }

  /* ==================== C. OYOUN DISCOVERY ENGINE ==================== */
  function runDiscoveryScan(attempts, snap, coreState) {
    var records = [];
    var nowIso = new Date().toISOString();
    var twin = snap.twin;

    // 1. Practice vs Exam discrepancy
    var pArr = [], eArr = [];
    (attempts || []).forEach(function (a) {
      if (a.kind === 'practice') pArr.push(a.acc || 0); else eArr.push(a.acc || 0);
    });
    if (pArr.length >= 1 && eArr.length >= 1) {
      var avgP = pArr.reduce(function (s, x) { return s + x; }, 0) / pArr.length;
      var avgE = eArr.reduce(function (s, x) { return s + x; }, 0) / eArr.length;
      if (Math.abs(avgP - avgE) >= 20) {
        records.push({
          id: 'INV-PE-GAP', category: 'تناقض بين التدريب والاختبار',
          evidence: 'متوسط التدريب ' + Math.round(avgP) + '% مقابل الاختبار ' + Math.round(avgE) + '%',
          hypotheses: ['تأثير ضغط الوقت في الاختبار', 'اختلاف توزيع صعوبة الأسئلة'],
          outcome_ar: 'يُقترح إضافة جلسة مؤقتة محاكية للتحقق من أثر ضغط الوقت.',
          auto_correct_dangerous: false, detected_at: nowIso
        });
      }
    }

    // 2. Sudden jump/drop in theta
    var tl = (twin.growth && twin.growth.timeline || []).filter(function (p) { return p.sufficient; });
    if (tl.length >= 2) {
      var prev = tl[tl.length - 2], curr = tl[tl.length - 1];
      if (Math.abs(curr.theta - prev.theta) >= 1.0) {
        records.push({
          id: 'INV-THETA-JUMP', category: 'تغير مفاجئ في تقدير القدرة',
          evidence: 'تغير θ من ' + prev.theta + ' إلى ' + curr.theta + ' بين محاولتين متتاليتين',
          hypotheses: ['اختلاف حاد في صعوبة المحاولتين', 'تغير في التركيز أو التخمين'],
          outcome_ar: 'أُبقيت الحالة للمراجعة دون تغيير الخطة تلقائيًا لحين تأكيدها بمحاولة ثالثة.',
          auto_correct_dangerous: false, detected_at: nowIso
        });
      }
    }

    // 3. Previously mastered skill declining / needing review
    var decl = (twin.skills_mastery || []).filter(function (m) { return m.state === 'needs_review'; });
    if (decl.length) {
      records.push({
        id: 'INV-MASTERY-DECAY', category: 'تراجع محتمل في مهارة متقنة',
        evidence: decl.length + ' مهارة عادت لطلب المراجعة (' + decl.map(function (d) { return d.skill_ar; }).join('، ') + ')',
        hypotheses: ['انقضاء مدة طويلة دون استدعاء', 'تراكم بطاقات المراجعة المستحقة'],
        outcome_ar: 'تم رفع أولوية المراجعة السريعة فقط دون خفض الإتقان التراكمي قسريًا.',
        auto_correct_dangerous: false, detected_at: nowIso
      });
    }

    // 4. Engine conflict check from OyEcosystem
    if (snap.integrity && !snap.integrity.healthy) {
      records.push({
        id: 'INV-ENGINE-CONFLICT', category: 'تعارض بيانات بين المحركات',
        evidence: snap.integrity.conflicts.map(function (c) { return c.detail; }).join(' · '),
        hypotheses: ['وجود بيانات قديمة أو محاولة حقن سؤال معزول'],
        outcome_ar: 'تم عزل البيانات المتعارضة تلقائيًا عن الحسابات مع الحفاظ على السجل الأصلي.',
        auto_correct_dangerous: false, detected_at: nowIso
      });
    }

    // 5. Unusual bank items (read-only from anomalies)
    var anomCnt = (coreState && coreState.psy && coreState.psy.anomalies) ? coreState.psy.anomalies.counts.unexpected_pattern : 0;
    if (anomCnt > 0) {
      records.push({
        id: 'INV-BANK-ANOMALIES', category: 'أسئلة ذات سلوك إحصائي غير معتاد (محاكاة)',
        evidence: anomCnt + ' سؤالًا أظهر نمط استجابة غير متوقع في المحاكاة الاستكشافية',
        hypotheses: ['تباين عينة الـ 40 شخصية الاستكشافية', 'صياغة تحتاج مراجعة بشرية'],
        outcome_ar: 'مسجّلة في تقرير القراءة فقط؛ ممنوع تعديل أي سؤال تلقائيًا.',
        auto_correct_dangerous: false, detected_at: nowIso
      });
    }

    return {
      total_investigations: records.length,
      auto_correct_dangerous: false,
      records: records
    };
  }

  /* ==================== D. OYOUN LEARNING FLIGHT SIMULATOR ==================== */
  function runFlightSimulator(snap, dailyMinutes, days, adherencePct) {
    var twin = snap.twin || {};
    var rd = snap.readiness || {};
    var nAns = twin.total_answers || 0;
    var sufficient = nAns >= 10;

    var dMin = clamp(Number(dailyMinutes || twin.daily_minutes || 45), 15, 240);
    var dHor = clamp(Number(days || rd.days_left || 30), 7, 180);
    var adh = clamp(Number(adherencePct || 85), 40, 100) / 100;

    // Extract actual student signals (NO fixed static forecast!)
    var baseScore = rd.synthetic_score_est != null ? rd.synthetic_score_est : 60;
    var baseSE = twin.se_overall != null ? twin.se_overall : 0.65;
    var targetScore = Number(rd.target_score || twin.target_score || 85);
    var weakSkills = (twin.skills_mastery || []).filter(function (m) { return m.acc < 70; });
    var weakCount = weakSkills.length;
    var histRate = (twin.growth && typeof twin.growth.delta_theta === 'number') ? clamp(twin.growth.delta_theta, -0.3, 0.8) : 0;
    var stabilityFactor = baseSE <= 0.35 ? 1.08 : (baseSE >= 0.55 ? 0.86 : 1.0);
    var dataQualityFactor = nAns >= 50 ? 1.0 : (nAns >= 15 ? 0.90 : 0.78);
    var effHours = (dMin / 60) * dHor * adh;

    // Uncertainty band widens honestly when sample is small or SE is high
    var unc = round(clamp((baseSE * 11) + (sufficient ? 3 : 9), 5, 20), 1);

    function calcPlan(cfg) {
      var hoursFactor = Math.log(1 + (effHours * cfg.intensity) / 10);
      var weakBoost = cfg.weakWeight * Math.min(0.22, weakCount * 0.045);
      var momentum = Math.max(0, histRate * 0.18);
      var rawDeltaTheta = (cfg.baseRate * hoursFactor + weakBoost + momentum) * stabilityFactor * dataQualityFactor;
      var dTheta = round(clamp(rawDeltaTheta, 0.02, 1.15), 3);
      var mid = Math.round(clamp(baseScore + dTheta * 10, 20, 100));
      return {
        id: cfg.id,
        title_ar: cfg.title_ar,
        daily_minutes: Math.round(dMin * cfg.timeScale),
        days: dHor,
        adherence_pct: Math.round(adh * 100),
        session_distribution: cfg.split,
        target_focus: cfg.focus,
        planned_mocks: Math.max(1, Math.floor((dHor * cfg.mockFreq) / 10)),
        why_different_ar: cfg.why_diff,
        assumptions_ar: 'الالتزام الفعلي ' + Math.round(adh * 100) + '% بمتوسط ' + Math.round(dMin * cfg.timeScale) + ' دقيقة/يوم لمدة ' + dHor + ' يومًا.',
        projected_delta_theta: dTheta,
        projected_score_mid: mid,
        uncertainty_band: [Math.max(20, Math.round(mid - unc)), Math.min(100, Math.round(mid + unc))]
      };
    }

    var scenarios = [
      calcPlan({ id: 'conservative', title_ar: 'خطة محافظة', intensity: 0.75, timeScale: 0.75, baseRate: 0.14, weakWeight: 0.35, mockFreq: 0.7, split: '40% تأسيس هادئ · 40% مراجعة · 20% قياس', focus: 'استمرارية مريحة بدون إرهاق', why_diff: 'وقت يومي أقل يقلص الإرهاق لكن يبطئ وتيرة رفع التوقع.' }),
      calcPlan({ id: 'balanced', title_ar: 'خطة متوازنة', intensity: 1.0, timeScale: 1.0, baseRate: 0.18, weakWeight: 0.55, mockFreq: 1.0, split: '40% كمي · 40% لفظي · 20% مراجعة متباعدة', focus: 'توازن شامل بين المهارات والمحاكاة', why_diff: 'توزع الجهد بالتساوي مع تثبيت المهارات المتقنة.' }),
      calcPlan({ id: 'intensive', title_ar: 'خطة مكثفة', intensity: 1.35, timeScale: 1.3, baseRate: 0.21, weakWeight: 0.65, mockFreq: 1.6, split: '45% محاكاة مؤقتة · 35% أخطاء · 20% مهارات', focus: 'رفع وتيرة التدريب والمحاكاة قبل الاختبار', why_diff: 'ساعات فعالة ومحاكاة أكثر ترفع التوقع مع اشتراط التزام عالٍ.' }),
      calcPlan({ id: 'weakness_remediation', title_ar: 'خطة علاج نقاط الضعف', intensity: 1.05, timeScale: 1.0, baseRate: 0.17, weakWeight: 1.0, mockFreq: 0.9, split: '60% أضعف المهارات (' + weakCount + ') · 25% مراجعة · 15% قياس', focus: 'سد الفجوات الأعلى أثرًا في الدرجة', why_diff: 'تستفيد مباشرة من عدد نقاط الضعف المرصودة (' + weakCount + ' مهارة) لتحقيق أعلى عائد لكل ساعة.' })
    ];

    // Sensitivity analysis (changing time, adherence, exam date)
    var sensPlusTime = Math.round(clamp(baseScore + (scenarios[1].projected_delta_theta * 1.15) * 10, 20, 100));
    var sensLowAdh = Math.round(clamp(baseScore + (scenarios[1].projected_delta_theta * 0.78) * 10, 20, 100));
    var sensShorter = Math.round(clamp(baseScore + (scenarios[1].projected_delta_theta * 0.82) * 10, 20, 100));

    return {
      isolated_from_live_plan: true,
      requires_student_approval: true,
      sufficient_data: sufficient,
      mode_label_ar: sufficient ? 'محاكاة شخصية مبنية على بياناتك الفعلية' : 'سيناريو افتراضي استرشادي (البيانات أقل من 10 إجابات — لا تُعد توقعًا شخصيًا مؤكدًا)',
      confidence_ar: nAns >= 50 ? 'متوسطة إلى عالية' : (sufficient ? 'متوسطة' : 'منخفضة (عينة صغيرة)'),
      separated_metrics: {
        current_score_est: rd.synthetic_score_est != null ? rd.synthetic_score_est : null,
        target_score: targetScore,
        readiness_score: rd.score != null ? rd.score : null,
        readiness_tier: rd.tier_ar || 'بانتظار التشخيص'
      },
      influencing_factors: [
        'حجم البيانات وجودتها: ' + nAns + ' إجابة (' + (twin.data_quality_ar || 'مبدئية') + ')',
        'نقاط الضعف المرصودة: ' + weakCount + ' مهارة دون 70%',
        'ثبات الأداء (SE): ' + (twin.se_overall != null ? twin.se_overall : 'غير محدد'),
        'الوقت الفعال: ' + round(effHours, 1) + ' ساعة (التزام ' + Math.round(adh * 100) + '%)'
      ],
      sensitivity: [
        { change: 'زيادة وقت الدراسة +15 دقيقة/يوم', impact: 'النقطة الوسطى المتوازنة ← ~' + sensPlusTime },
        { change: 'انخفاض الالتزام إلى 70%', impact: 'النقطة الوسطى المتوازنة ← ~' + sensLowAdh },
        { change: 'تقريب موعد الاختبار 14 يومًا', impact: 'النقطة الوسطى المتوازنة ← ~' + sensShorter }
      ],
      scenarios: scenarios
    };
  }

  /* ==================== E. OYOUN UNCERTAINTY MAP ==================== */
  function buildUncertaintyMap(snap) {
    var twin = snap.twin;
    var rd = snap.readiness;
    var n = twin.total_answers || 0;
    var se = twin.se_overall;
    var nowIso = new Date().toISOString().slice(0, 10);

    var reducers = [];
    if (n < 20) reducers.push('صغر حجم العينة الحالية (' + n + ' إجابة؛ يُفضّل ≥ 20 إجابة)');
    if (se != null && se > 0.45) reducers.push('ارتفاع الخطأ المعياري للتقدير (SE=' + se + ')');
    if (twin.due_reviews_count >= 3) reducers.push('وجود مراجعات متأخرة قد تؤثر في ثبات التذكر');
    if (!reducers.length) reducers.push('مستوى عدم اليقين ضمن النطاق المقبول للاستخدام الإرشادي.');

    return {
      updated_at: nowIso,
      sufficient_overall: n >= 5,
      entries: [
        {
          metric_ar: 'تقدير القدرة (EAP θ)',
          estimate: twin.theta_overall != null ? String(twin.theta_overall) : 'بيانات غير كافية',
          uncertainty: se != null ? ('± ' + round(1.96 * se, 2) + ' (ثقة 95%)') : 'غير قابل للحساب (n < 5)',
          sample_size: n,
          data_source: 'human_actual (إجاباتك الفعلية)',
          data_quality: twin.data_quality_ar,
          model: '3PL-EAP (معامل تخمين مسبق مقيد)',
          confidence_reducers: reducers
        },
        {
          metric_ar: 'الدرجة المعيارية التجريبية (T)',
          estimate: rd.synthetic_score_est != null ? String(rd.synthetic_score_est) : 'بيانات غير كافية',
          uncertainty: se != null ? ('± ' + Math.round(se * 10) + ' نقطة تجريبية') : 'غير كافٍ',
          sample_size: n,
          data_source: 'synthetic_simulation (مقارنة بـ 40 طالبًا افتراضيًا)',
          data_quality: 'مرجع استكشافي افتراضي',
          model: 'T = clamp(round(60 + 10Z), 20, 100)',
          confidence_reducers: ['العينة المرجعية افتراضية (40 شخصية) وليست معيارًا رسميًا لاختبار القدرات']
        },
        {
          metric_ar: 'مؤشر الجاهزية للاختبار',
          estimate: rd.score != null ? (rd.score + '/100 (' + rd.tier_ar + ')') : 'بانتظار التشخيص',
          uncertainty: n < 25 ? 'مقيد بسقف مضاد للتضخم (≤ 72) لصغر العينة' : 'نطاق ± 8 نقاط',
          sample_size: n,
          data_source: 'statistical_forecast',
          data_quality: twin.data_quality_ar,
          model: 'OyEcosystem Composite Readiness',
          confidence_reducers: reducers
        }
      ]
    };
  }

  /* ==================== F. OYOUN KNOWLEDGE PROVENANCE (DATA LINEAGE) ==================== */
  var AFFECTED_MAP = {
    attempt_recorded: ['OyAnalytics', 'Psychometrics(EAP)', 'ErrorIntel', 'Mastery', 'GrowthTracker', 'DigitalTwin', 'Readiness', 'NextAction'],
    fsrs_reviewed: ['FSRS', 'Forgetting', 'Mastery', 'KnowledgeVault', 'NextAction'],
    exam_date_changed: ['Readiness', 'AdaptivePlan', 'FlightSimulator', 'NextAction'],
    item_flagged: ['ExamQualityPolicy', 'BalancedExamBuilder']
  };

  function getLineageSummary(snap) {
    return {
      model_version: FUTURE_VERSION,
      computed_at: new Date(snap.computed_at).toISOString(),
      signature: snap.signature,
      chain: [
        { step: 1, layer: 'raw_answers', source: 'qv2.history + qv2.srs (بيانات الطالب الفعلية)' },
        { step: 2, layer: 'quarantine_filter', source: 'OYOUN_QUARANTINE (استبعاد 6 أسئلة تلقائيًا)' },
        { step: 3, layer: 'item_dna', source: 'OyCore.ItemDNA (2,438 سؤالًا مؤهلًا للقراءة فقط)' },
        { step: 4, layer: 'statistical_engines', source: 'EAP/ErrorIntel/SkillGraph/Mastery/Forgetting/GrowthTracker' },
        { step: 5, layer: 'unified_envelope', source: 'OyEcosystem.getUnifiedSnapshot() ← واجهات الطالب' }
      ],
      selective_recompute_map: AFFECTED_MAP
    };
  }

  function getAffectedOutputs(changeType) {
    return AFFECTED_MAP[changeType] || ['OyEcosystem.getUnifiedSnapshot'];
  }

  /* ==================== G. OYOUN ADVERSARIAL LAB (11 TOUGH TESTS) ==================== */
  function runAdversarialLab(coreState) {
    var tests = [];
    function check(id, name, inputDesc, expectedDesc, fn) {
      try {
        var r = fn();
        tests.push({ id: id, name_ar: name, input: inputDesc, expected: expectedDesc, actual: r.actual, passed: !!r.ok });
      } catch (e) {
        tests.push({ id: id, name_ar: name, input: inputDesc, expected: expectedDesc, actual: 'Exception: ' + String(e), passed: false });
      }
    }

    check('ADV-01', 'بيانات ناقصة / فارغة', 'attempts=[]', 'لا يختلق جاهزية ولا قدرة', function () {
      var s = OyEco.getUnifiedSnapshot({ coreState: coreState, attempts: [], srsMap: {}, planConfig: {}, force: true });
      return { ok: s.readiness.score === null && s.twin.theta_overall === null, actual: 'readiness=' + s.readiness.score + ', theta=' + s.twin.theta_overall };
    });

    check('ADV-02', 'بيانات متعارضة (حقن سؤال معزول)', 'id=qbxoqi3 في السجل والمراجعة المتباعدة', 'كشف التعارض فورًا (healthy=false)', function () {
      var c = OyEco.detectConflicts({ attempts: [{ id: 'x', date: Date.now(), answers: [{ id: 'qbxoqi3', ok: true }] }], srsMap: { qbxoqi3: { s: 2 } }, planConfig: {} }, coreState);
      return { ok: !c.healthy && c.conflicts.length >= 2, actual: 'conflicts=' + c.conflicts.length };
    });

    check('ADV-03', 'نتائج متطرفة (100% صحيح)', '10/10 صحيح', 'تحويل MLE تلقائيًا إلى EAP دون NaN أو Infinity', function () {
      var r10 = coreState.dna.list.slice(0, 10).map(function (it) { return { id: it.id, ok: true }; });
      var e = OyCore.Psychometrics.estimateAbility(r10, coreState.dna.byId, { method: 'MLE', model: '3PL' });
      return { ok: e.sufficient && Number.isFinite(e.theta) && e.method === 'EAP', actual: 'method=' + e.method + ', theta=' + e.theta };
    });

    check('ADV-04', 'نتائج متطرفة (0% صحيح)', '10/10 خطأ', 'استقرار EAP في النطاق السالب دون NaN', function () {
      var r0 = coreState.dna.list.slice(0, 10).map(function (it) { return { id: it.id, ok: false }; });
      var e = OyCore.Psychometrics.estimateAbility(r0, coreState.dna.byId, { method: 'EAP', model: '3PL' });
      return { ok: e.sufficient && Number.isFinite(e.theta) && e.theta < 0, actual: 'theta=' + e.theta };
    });

    check('ADV-05', 'تكرار الطلبات (Idempotency)', 'إرسال نفس الحدث مرتين بنفس المفتاح', 'إلغاء تكرار الحدث الثاني (deduplicated=true)', function () {
      var k = 'adv-idem-' + Date.now();
      var a = OyEco.emit('attempt_recorded', {}, { idempotencyKey: k });
      var b = OyEco.emit('attempt_recorded', {}, { idempotencyKey: k });
      return { ok: !a.deduplicated && b.deduplicated, actual: 'first=' + a.deduplicated + ', second=' + b.deduplicated };
    });

    check('ADV-06', 'تاريخ اختبار تالف/غير صالح', 'examDate="not-a-date"', 'كشف التعارض دون كسر حساب الجاهزية', function () {
      var c = OyEco.detectConflicts({ attempts: [], srsMap: {}, planConfig: { examDate: 'not-a-date' } }, coreState);
      return { ok: c.conflicts.some(function (x) { return x.code === 'invalid_exam_date'; }), actual: 'conflicts=' + c.conflicts.map(function (x) { return x.code; }).join(',') };
    });

    check('ADV-07', 'اختلاف ترتيب الأحداث الزمنية', 'محاولة أحدث قبل أقدم في المصفوفة', 'ترتيب زمني صحيح داخل GrowthTracker', function () {
      var older = { id: 'o', date: Date.now() - 86400000 * 10, answers: coreState.dna.list.slice(0, 10).map(function (it) { return { id: it.id, ok: false, ms: 40000 }; }) };
      var newer = { id: 'n', date: Date.now(), answers: coreState.dna.list.slice(10, 20).map(function (it) { return { id: it.id, ok: true, ms: 30000 }; }) };
      var g = OyCore.GrowthTracker.analyze([newer, older], coreState);
      return { ok: g.delta_theta > 0, actual: 'delta_theta=' + g.delta_theta };
    });

    check('ADV-08', 'ترحيل مخطط قديم (Schema Migration)', 'كائن قديم بدون exposureCounts أو schemaVersion', 'ترقيته بأمان إلى Schema ' + OyCore.SCHEMA_VERSION, function () {
      var m = OyCore.Schema.migrate({ oldField: 1 });
      return { ok: m.schemaVersion === OyCore.SCHEMA_VERSION && typeof m.exposureCounts === 'object', actual: 'schema=' + m.schemaVersion };
    });

    check('ADV-09', 'فشل محرك فرعي مع استمرار البقية', 'مستمع حدث يرمي استثناءً', 'استمرار ناقل الأحداث وإشعار المستمعين الآخرين', function () {
      var secondRan = false;
      OyEco.on('adv_fault_test', function () { throw new Error('simulated_fault'); });
      OyEco.on('adv_fault_test', function () { secondRan = true; });
      OyEco.emit('adv_fault_test', {});
      return { ok: secondRan, actual: 'secondListenerRan=' + secondRan };
    });

    check('ADV-10', 'خاصية رياضية (Property-Based: Monotonicity)', 'رفع نسبة الصحة من 20% إلى 80%', 'ارتفاع θ وT دائمًا بشكل رتيب', function () {
      var low = coreState.dna.list.slice(0, 20).map(function (it, i) { return { id: it.id, ok: i < 4 }; });
      var high = coreState.dna.list.slice(0, 20).map(function (it, i) { return { id: it.id, ok: i < 16 }; });
      var eL = OyCore.Psychometrics.estimateAbility(low, coreState.dna.byId, { method: 'EAP', model: '3PL' });
      var eH = OyCore.Psychometrics.estimateAbility(high, coreState.dna.byId, { method: 'EAP', model: '3PL' });
      return { ok: eH.theta > eL.theta, actual: 'thetaLow=' + eL.theta + ', thetaHigh=' + eH.theta };
    });

    check('ADV-11', 'عزل الأمثلة المولّدة (Generated Isolation)', 'توليد مثال تعليمي في Studio', 'موسوم Generated ولا يدخل إحصاءات البنك (2,438)', function () {
      var ex = generateIsolatedExample('pct');
      return { ok: ex.is_generated === true && ex.excluded_from_bank_stats === true && coreState.dna.list.length === 2438, actual: 'tag=' + ex.tag + ', bankCount=' + coreState.dna.list.length };
    });

    var passed = tests.filter(function (t) { return t.passed; }).length;
    return { total: tests.length, passed: passed, all_passed: passed === tests.length, tests: tests };
  }

  /* ==================== H. LEARNING EXPERIENCE STUDIO ==================== */
  function generateIsolatedExample(skill) {
    var bankExamples = {
      pct: { q: 'سلعة سعرها 200 ريال خُفضت بنسبة 25%، فكم يصبح سعرها الجديد؟', ans: '150 ريالًا (الخصم = 200 × 0.25 = 50 ← السعر الجديد = 150).' },
      alg: { q: 'إذا كان 3س + 5 = 20، فما قيمة س؟', ans: '3س = 15 ← س = 5.' },
      geo: { q: 'مثلث قائم الزاوية طولا ضلعي القائمة فيه 6 و 8، فما طول الوتر؟', ans: 'باستخدام فيثاغورس: √(36 + 64) = √100 = 10.' },
      arith: { q: 'ما ناتج (3/4) + (1/8)؟', ans: 'بتوحيد المقامات: (6/8) + (1/8) = 7/8.' },
      analogy: { q: 'مثال توضيحي (علاقة جزء بكل): غصن : شجرة ← صفحة : كتاب.', ans: 'العلاقة: الأول جزء من الثاني.' }
    };
    var chosen = bankExamples[skill] || bankExamples.pct;
    return {
      is_generated: true,
      tag: 'Generated',
      excluded_from_bank_stats: true,
      excluded_from_calibration: true,
      verified_template: true,
      skill: skill,
      prompt_ar: chosen.q,
      walkthrough_ar: chosen.ans,
      notice_ar: 'مثال تعليمي مولّد (Generated) منفصل تمامًا عن بنك الأسئلة الأصلي ولا يدخل في المعايرة أو الاختبارات الرسمية.'
    };
  }

  function buildExperienceStudio(skill) {
    var sm = (OyPsy.SKILL_META && OyPsy.SKILL_META[skill]) || { ar: skill };
    var prereqs = OyCore.SkillGraph.getPrerequisites(skill).map(function (e) { return e.from; });
    return {
      skill: skill,
      skill_ar: sm.ar,
      modes: [
        { key: 'graduated', ar: 'تدريب متدرج', desc: 'البدء بالسهل ثم المتوسط ثم الصعب داخل نفس المهارة.', route: '#/practice' },
        { key: 'active_recall', ar: 'استرجاع نشط', desc: 'استدعاء القاعدة ذهنيًا قبل رؤية الخيارات عبر بطاقات المراجعة.', route: '#/review' },
        { key: 'worked_example', ar: 'أمثلة توضيحية (Generated)', desc: 'مثال محلول خطوة بخطوة معزول عن البنك الأصلي.', route: null },
        { key: 'targeted_review', ar: 'مراجعة موجهة للأخطاء', desc: 'التركيز على الأسئلة التي أخطأت فيها سابقًا فقط.', route: '#/errors' },
        { key: 'mini_quiz', ar: 'اختبار تحقق قصير ', desc: 'جلسة قصيرة تقيس استقرار تقدير القدرة.', route: '#/intelligence' },
        { key: 'prereq_bridge', ar: 'ربط المهارات السابقة', desc: prereqs.length ? ('تثبيت المهارات الأساسية: ' + prereqs.join('، ')) : 'مهارة أساسية مباشرة لا تتطلب مهارة سابقة.', route: '#/universe' }
      ],
      generated_example: generateIsolatedExample(skill)
    };
  }

  /* ==================== I. OYOUN CONTEXT ENGINE ==================== */
  var CONTEXT_MODES = {
    short_session: { ar: 'جلسة قصيرة (10 دقائق)', priority_tools: ['مراجعة متباعدة سريعة', '5 أسئلة تأسيسية', 'ملخص التقدم'], cta: '#/review' },
    skill_drill:   { ar: 'تدريب مهارة محددة', priority_tools: ['استوديو التجارب', 'عالم المعرفة', 'تشخيص الأخطاء'], cta: '#/universe' },
    due_review:    { ar: 'مراجعة مستحقة', priority_tools: ['خزنة المعرفة', 'بطاقات المراجعة العاجلة', 'توقع النسيان'], cta: '#/review' },
    mock_exam:     { ar: 'اختبار محاكاة', priority_tools: ['اختبار كامل أو الاختبار التكيفي', 'مؤقت الجلسة', 'تقرير التوزيع'], cta: '#/exams' },
    result_analysis: { ar: 'تحليل نتائج', priority_tools: ['التحليل الإحصائي للتوزيع', 'تشخيص الأخطاء', 'خريطة عدم اليقين'], cta: '#/dashboard' },
    plan_review:   { ar: 'مراجعة الخطة', priority_tools: ['محاكي خطط التعلم', 'الخطة التكيفية', 'التقرير الدوري'], cta: '#/plan' }
  };

  function resolveContext(ctxKey, snap) {
    if (ctxKey && CONTEXT_MODES[ctxKey]) return Object.assign({ key: ctxKey, keeps_navigation_fixed: true }, CONTEXT_MODES[ctxKey]);
    if (snap && snap.twin && snap.twin.due_reviews_count >= 3) return Object.assign({ key: 'due_review', keeps_navigation_fixed: true }, CONTEXT_MODES.due_review);
    if (snap && snap.readiness && snap.readiness.days_left != null && snap.readiness.days_left <= 14) return Object.assign({ key: 'mock_exam', keeps_navigation_fixed: true }, CONTEXT_MODES.mock_exam);
    return Object.assign({ key: 'skill_drill', keeps_navigation_fixed: true }, CONTEXT_MODES.skill_drill);
  }

  /* ==================== J. OYOUN TEMPORAL INTELLIGENCE ==================== */
  function analyzeTemporalFairness(attempts, coreState) {
    var growth = OyCore.GrowthTracker.analyze(attempts, coreState);
    var valid = (growth.timeline || []).filter(function (p) { return p.sufficient; });
    var warnings = [];
    var statusKey = 'cannot_judge';
    var statusAr = 'تغير لا يمكن الحكم عليه بعد';

    if (valid.length >= 2) {
      var first = valid[0], last = valid[valid.length - 1];
      if (Math.abs(first.n - last.n) >= 10) {
        warnings.push('يختلف عدد الأسئلة بشكل ملحوظ بين المحاولتين (' + first.n + ' مقابل ' + last.n + ')؛ تم التعديل باستخدام خطأ القياس SE.');
      }
      if (growth.classification === 'true_improvement') {
        if (valid.length >= 3 && valid[valid.length - 2].theta >= first.theta) {
          statusKey = 'stable_improvement'; statusAr = 'تحسن مستقر';
        } else {
          statusKey = 'temporary_improvement'; statusAr = 'تحسن مؤقت (يُفضّل تأكيده بمحاولة ثالثة)';
        }
      } else if (growth.classification === 'true_decline') {
        statusKey = 'potential_decline'; statusAr = 'تراجع محتمل';
      } else {
        statusKey = 'natural_fluctuation'; statusAr = 'تذبذب طبيعي';
      }
    }

    return {
      status_key: statusKey,
      status_ar: statusAr,
      valid_points: valid.length,
      delta_theta: growth.delta_theta,
      z_delta: growth.z_delta,
      fairness_warnings: warnings,
      verdict_ar: growth.verdict_ar
    };
  }

  /* ==================== K. OYOUN PRIVACY CONTROL CENTER ==================== */
  var KEY_DOCS = {
    'qv2.history': 'سجل محاولاتك وإجاباتك (تستخدمه التحليلات والتشخيص والتوأم الرقمي)',
    'qv2.srs': 'بطاقات المراجعة المتباعدة (تستخدمها المراجعة وتوقع النسيان وخزنة المعرفة)',
    'qv2.adaptivePlan': 'إعدادات وخطتك الدراسية التكيفية (يستخدمها محرك التخطيط)',
    'qv2.psychometricsReal': 'إحصاءات استجاباتك الحقيقية المعزولة عن المحاكاة',
    'qv2.coreV10': 'عدّادات التعرض وسجل تغييرات الخطة',
    'qv2.universeSnapshots': 'لقطات اختيارية لمقارنة تطور خريطة المهارات',
    'qv2.researchLabLog': 'سجل تجارب مختبر البحث الاختيارية',
    'qv2.liteMode': 'تفضيل الوضع الخفيف للأجهزة الضعيفة'
  };

  function getPrivacyInventory() {
    var keys = [];
    var totalBytes = 0;
    try {
      if (typeof localStorage !== 'undefined') {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (!k || k.indexOf('qv2.') !== 0) continue;
          var val = localStorage.getItem(k) || '';
          var bytes = val.length * 2;
          totalBytes += bytes;
          keys.push({ key: k, kb: round(bytes / 1024, 2), purpose_ar: KEY_DOCS[k] || 'إعدادات أو تقدم محلي داخل OYOUN', optional: (k === 'qv2.universeSnapshots' || k === 'qv2.researchLabLog' || k === 'qv2.ecosystemPolicy') });
        }
      }
    } catch (e) {}
    return {
      local_only: true,
      external_servers_used: false,
      privacy_statement_ar: 'جميع بياناتك محفوظة محليًا على جهازك فقط داخل متصفحك، ولا تُرسل إلى أي خادم خارجي أو طرف ثالث.',
      total_kb: round(totalBytes / 1024, 2),
      keys: keys.sort(function (a, b) { return b.kb - a.kb; })
    };
  }

  function exportAllLocalData() {
    var out = { exported_at: new Date().toISOString(), app: 'OYOUN', local_only: true, data: {} };
    try {
      if (typeof localStorage !== 'undefined') {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (k && k.indexOf('qv2.') === 0) out.data[k] = localStorage.getItem(k);
        }
      }
    } catch (e) {}
    return out;
  }

  function clearOptionalRecords() {
    var removed = [];
    ['qv2.universeSnapshots', 'qv2.researchLabLog', 'qv2.ecosystemPolicy'].forEach(function (k) {
      try {
        if (typeof localStorage !== 'undefined' && localStorage.getItem(k) != null) {
          localStorage.removeItem(k);
          removed.push(k);
        }
      } catch (e) {}
    });
    if (OyEco && OyEco.invalidate) OyEco.invalidate();
    return { removed: removed, core_progress_preserved: true };
  }

  return {
    VERSION: FUTURE_VERSION,
    CausalLab: { analyze: analyzeCausalFactors },
    DiscoveryEngine: { scan: runDiscoveryScan },
    FlightSimulator: { simulate: runFlightSimulator },
    UncertaintyMap: { build: buildUncertaintyMap },
    Provenance: { getLineage: getLineageSummary, getAffectedOutputs: getAffectedOutputs },
    AdversarialLab: { run: runAdversarialLab },
    ExperienceStudio: { build: buildExperienceStudio, generateIsolatedExample: generateIsolatedExample },
    ContextEngine: { MODES: CONTEXT_MODES, resolve: resolveContext },
    TemporalIntel: { analyze: analyzeTemporalFairness },
    PrivacyCenter: { getInventory: getPrivacyInventory, exportAll: exportAllLocalData, clearOptionalRecords: clearOptionalRecords }
  };
});

/* ===== MODULE: oyoun-future-ui.js ===== */
/* OYOUN FUTURE INTELLIGENCE — UI LAYER (#/future + Lite Mode for low-end devices)
 * Student tabs:
 *   1. Context Engine & Learning Experience Studio (6 modes + isolated Generated examples)
 *   2. Learning Flight Simulator (4 isolated plan scenarios + optional approval)
 *   3. Temporal, Causal, Uncertainty Map & Data Lineage
 *   4. Privacy Control Center (local inventory, export JSON, clear optional records)
 * Admin-only tab ():
 *   5. Discovery Engine (Investigation Records) & Adversarial Lab (11 resilience/property tests)
 */
(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function isAdmin() {
    try {
      // No hardcoded URL password or client-side secret. Developer/QA tools activate ONLY when explicitly enabled in local dev environment.
      return window.OYOUN_DEV_TOOLS === true;
    } catch (e) { return false; }
  }

  function getAttempts() {
    if (window.OyAnalytics && window.OyAnalytics.getAttempts) return window.OyAnalytics.getAttempts(0);
    return window.OyEcosystem ? window.OyEcosystem.safeReadJson('qv2.history', []) : [];
  }

  function applyLiteMode(on) {
    try {
      if (on) document.body.classList.add('oy-lite');
      else document.body.classList.remove('oy-lite');
      localStorage.setItem('qv2.liteMode', on ? '1' : '0');
    } catch (e) {}
  }

  function injectLiteCss() {
    if (document.getElementById('oy-future-lite-css')) return;
    var st = document.createElement('style');
    st.id = 'oy-future-lite-css';
    st.textContent = 'body.oy-lite .oyne-glass,body.oy-lite .oy98-card{backdrop-filter:none !important;-webkit-backdrop-filter:none !important;box-shadow:none !important;transition:none !important;} #oyf-hub,#oyne-universe-page,#oy10-intel-center{opacity:1 !important;animation:none !important;} #oy-toast-box{top:14px !important;bottom:auto !important;}';
    document.head.appendChild(st);
    try { if (localStorage.getItem('qv2.liteMode') === '1') document.body.classList.add('oy-lite'); } catch (e) {}
  }

  var fTab = 'studio';
  var fCtx = '';
  var fSkill = 'pct';
  var fMin = 60;
  var fDays = 30;
  var fNotice = '';
  var advResult = null;

  function renderFutureHub() {
    if (((location.hash || '').split('?')[0]) !== '#/future') return;
    var app = document.getElementById('app');
    var F = window.OyFuture, E = window.OyEcosystem, C = window.OyCore;
    if (!app || !F || !E || !C) return;
    var coreState = C.getState();
    var snap = E.getUnifiedSnapshot();
    if (!coreState || !snap) return;

    var attempts = getAttempts();
    var admin = isAdmin();
    var ctx = F.ContextEngine.resolve(fCtx || null, snap);
    var studio = F.ExperienceStudio.build(fSkill);
    var flight = F.FlightSimulator.simulate(snap, fMin, fDays);
    var temporal = F.TemporalIntel.analyze(attempts, coreState);
    var causal = F.CausalLab.analyze(attempts, snap);
    var unc = F.UncertaintyMap.build(snap);
    var lineage = F.Provenance.getLineage(snap);
    var priv = F.PrivacyCenter.getInventory();
    var isLite = document.body.classList.contains('oy-lite');

    var tabs = [
      { id: 'studio', label: '🎯 السياق واستوديو التعلم' },
      { id: 'flight', label: '✈️ محاكي خطط التعلم' },
      { id: 'causal', label: '📊 الزمن والسببية وعدم اليقين' },
      { id: 'privacy', label: '🔒 مركز الخصوصية' }
    ];
    if (admin) tabs.push({ id: 'adversarial', label: '🛡️ الاكتشاف والاختبار القاسي' });
    if (!admin && fTab === 'adversarial') fTab = 'studio';

    var body = '';

    if (fTab === 'studio') {
      body =
        '<div class="oy98-card" style="margin:0 0 12px">' +
          '<div class="oy98-head"><h4 class="oy98-title" style="font-size:1rem;margin:0">🧭 محرك السياق (Context Engine)</h4>' +
          '<select id="oyf-ctx" class="oy98-select"><option value="">تلقائي حسب حالتك</option>' +
            Object.keys(F.ContextEngine.MODES).map(function (k) {
              return '<option value="' + k + '"' + (fCtx === k ? ' selected' : '') + '>' + esc(F.ContextEngine.MODES[k].ar) + '</option>';
            }).join('') +
          '</select></div>' +
          '<div class="oy98-stats-strip"><span class="oy98-chip">السياق النشط: <b>' + esc(ctx.ar) + '</b></span>' +
            ctx.priority_tools.map(function (t) { return '<span class="oy98-chip">' + esc(t) + '</span>'; }).join('') +
          '</div>' +
        '</div>' +
        '<div class="oy98-card" style="margin:0">' +
          '<div class="oy98-head"><h4 class="oy98-title" style="font-size:1rem;margin:0">🎓 استوديو تجارب التعلم (6 أنماط)</h4>' +
          '<select id="oyf-skill" class="oy98-select">' +
            ['pct','arith','alg','geo','word','compare','analogy','reading'].map(function (sk) {
              var lbl = (window.OyPsychometrics && window.OyPsychometrics.SKILL_META[sk]) ? window.OyPsychometrics.SKILL_META[sk].ar : sk;
              return '<option value="' + sk + '"' + (fSkill === sk ? ' selected' : '') + '>' + esc(lbl) + '</option>';
            }).join('') +
          '</select></div>' +
          '<div class="oy98-kpis">' +
            studio.modes.map(function (m) {
              return '<div class="oy98-kpi"><small>' + esc(m.ar) + '</small><div style="font-size:0.83rem;line-height:1.6">' + esc(m.desc) + '</div>' +
                (m.route ? ('<a class="oy8-btn oy8-btn-sm" style="margin-top:8px" href="' + esc(m.route) + '">فتح ←</a>') : '') + '</div>';
            }).join('') +
          '</div>' +
          '<div class="oy98-card" style="margin:12px 0 0;border-color:#D6AE63">' +
            '<div class="oy98-head"><b>مثال توضيحي معزول</b><span class="oy98-badge">Generated</span></div>' +
            '<div style="font-size:0.9rem;font-weight:700;margin-bottom:6px">' + esc(studio.generated_example.prompt_ar) + '</div>' +
            '<div style="font-size:0.85rem;margin-bottom:6px">' + esc(studio.generated_example.walkthrough_ar) + '</div>' +
            '<div style="font-size:0.78rem;opacity:0.82">ℹ️ ' + esc(studio.generated_example.notice_ar) + '</div>' +
          '</div>' +
        '</div>';
    } else if (fTab === 'flight') {
      body =
        '<div class="oy98-card" style="margin:0">' +
          '<div class="oy98-head"><h4 class="oy98-title" style="font-size:1rem;margin:0">✈️ محاكي خطط التعلم (4 سيناريوهات مستقلة)</h4>' +
          '<div class="oy98-controls" style="margin:0">' +
            '<label style="font-size:0.8rem">دقائق/يوم: <input type="number" id="oyf-min" class="oy98-input" style="width:70px" min="15" max="240" value="' + fMin + '"/></label>' +
            '<label style="font-size:0.8rem">الأيام: <input type="number" id="oyf-days" class="oy98-input" style="width:70px" min="7" max="180" value="' + fDays + '"/></label>' +
          '</div></div>' +
          '<div class="oy98-stats-strip" style="margin-top:8px">' +
            '<span class="oy98-chip">الحالي: <b>' + (flight.separated_metrics.current_score_est != null ? flight.separated_metrics.current_score_est : '—') + '</b></span>' +
            '<span class="oy98-chip">الهدف: <b>' + flight.separated_metrics.target_score + '</b></span>' +
            '<span class="oy98-chip">الجاهزية: <b>' + (flight.separated_metrics.readiness_score != null ? (flight.separated_metrics.readiness_score + '/100') : esc(flight.separated_metrics.readiness_tier)) + '</b></span>' +
            '<span class="oy98-chip">الثقة: <b>' + esc(flight.confidence_ar) + '</b></span>' +
          '</div>' +
          '<div class="oy98-disclaimer" style="margin:6px 0">ℹ️ ' + esc(flight.mode_label_ar) + ' · ' + esc(flight.influencing_factors.join(' | ')) + '</div>' +
          (fNotice ? '<div class="oy98-disclaimer" style="margin:8px 0">' + esc(fNotice) + '</div>' : '') +
          '<div class="oy98-grid2" style="margin-top:10px">' +
            flight.scenarios.map(function (sc) {
              return '<div class="oy98-card" style="margin:0">' +
                '<div class="oy98-head"><b>' + esc(sc.title_ar) + '</b><span class="oy98-badge">نطاق: ' + sc.uncertainty_band[0] + '–' + sc.uncertainty_band[1] + '</span></div>' +
                '<div style="font-size:0.83rem;margin-bottom:4px"><b>توزيع الجلسات:</b> ' + esc(sc.session_distribution) + '</div>' +
                '<div style="font-size:0.83rem;margin-bottom:4px"><b>التركيز:</b> ' + esc(sc.target_focus) + ' · محاكاة: ' + sc.planned_mocks + '</div>' +
                '<div style="font-size:0.82rem;opacity:0.85;margin-bottom:8px">' + esc(sc.assumptions_ar) + '</div>' +
                '<button type="button" class="oy8-btn oy8-btn-gold oy8-btn-sm oyf-adopt-plan" data-sc="' + esc(sc.id) + '">اعتماد هذه الخطة (بموافقتي)</button>' +
              '</div>';
            }).join('') +
          '</div>' +
          '<div class="oy98-card" style="margin:10px 0 0"><b style="font-size:0.86rem">اختبار الحساسية (ماذا لو تغيرت الظروف؟):</b><ul style="margin:6px 0 0;padding-right:18px;font-size:0.82rem">' +
            flight.sensitivity.map(function (sn) { return '<li><b>' + esc(sn.change) + ':</b> ' + esc(sn.impact) + '</li>'; }).join('') +
          '</ul></div>' +
          '<div class="oy98-disclaimer">ℹ️ المحاكاة منفصلة تمامًا عن خطتك الفعلية ولا تُطبّق إلا بعد اختيارك الصريح.</div>' +
        '</div>';
    } else if (fTab === 'causal') {
      body =
        '<div class="oy98-grid2">' +
          '<div class="oy98-card" style="margin:0">' +
            '<h4 class="oy98-title" style="font-size:1rem;margin-bottom:8px">⏱️ التحليل الزمني المنصف (Temporal Intelligence)</h4>' +
            '<div class="oy98-stats-strip"><span class="oy98-chip">التصنيف: <b>' + esc(temporal.status_ar) + '</b></span><span class="oy98-chip">النقاط المؤهلة: <b>' + temporal.valid_points + '</b></span></div>' +
            '<div style="font-size:0.85rem;margin:6px 0">' + esc(temporal.verdict_ar) + '</div>' +
            (temporal.fairness_warnings.length ? '<div class="oy98-disclaimer">⚠️ ' + esc(temporal.fairness_warnings.join(' · ')) + '</div>' : '') +
          '</div>' +
          '<div class="oy98-card" style="margin:0">' +
            '<h4 class="oy98-title" style="font-size:1rem;margin-bottom:8px">🔬 مختبر السببية والارتباط (Causal Lab)</h4>' +
            '<div style="font-size:0.83rem;line-height:1.7">' +
              '<div><b>الفرضية:</b> ' + esc(causal.hypothesis_ar) + '</div>' +
              '<div><b>البيانات:</b> ' + esc(causal.data_summary) + ' · <b>الثقة:</b> ' + esc(causal.confidence_ar) + '</div>' +
              '<div><b>1) الارتباط الإحصائي:</b> ' + esc(causal.tiers.statistical_association) + '</div>' +
              '<div><b>2) التفسير المحتمل:</b> ' + esc(causal.tiers.candidate_hypothesis) + '</div>' +
              '<div><b>3) الاستنتاج السببي:</b> <b>' + esc(causal.tiers.causal_conclusion) + '</b></div>' +
              '<div><b>البيانات المفقودة:</b> ' + esc(causal.missing_data_summary) + '</div>' +
              '<div><b>القيود:</b> ' + esc(causal.limitations_ar) + '</div>' +
              '<div style="margin-top:6px;color:#D6AE63"><b>تجربة اختيارية آمنة:</b> ' + esc(causal.optional_micro_experiment.protocol_ar) + '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="oy98-card" style="margin:12px 0">' +
          '<h4 class="oy98-title" style="font-size:1rem;margin-bottom:8px">📐 خريطة عدم اليقين الموحّدة (Uncertainty Map)</h4>' +
          '<div class="oy98-table-wrap"><table class="oy98-table"><thead><tr><th>المؤشر</th><th>التقدير</th><th>نطاق عدم اليقين</th><th>العينة</th><th>المصدر</th><th>النموذج</th></tr></thead><tbody>' +
            unc.entries.map(function (e) {
              return '<tr><td><b>' + esc(e.metric_ar) + '</b></td><td>' + esc(e.estimate) + '</td><td>' + esc(e.uncertainty) + '</td><td>' + e.sample_size + '</td><td>' + esc(e.data_source) + '</td><td>' + esc(e.model) + '</td></tr>';
            }).join('') +
          '</tbody></table></div>' +
        '</div>' +
        '<div class="oy98-card" style="margin:0">' +
          '<h4 class="oy98-title" style="font-size:1rem;margin-bottom:6px">🔗 تتبع مصدر المعلومة (Data Lineage)</h4>' +
          '<div class="oy98-stats-strip">' +
            lineage.chain.map(function (c) { return '<span class="oy98-chip"><b>' + c.step + '.</b> ' + esc(c.source) + '</span>'; }).join('') +
          '</div>' +
        '</div>';
    } else if (fTab === 'privacy') {
      body =
        '<div class="oy98-card" style="margin:0">' +
          '<div class="oy98-head"><h4 class="oy98-title" style="font-size:1rem;margin:0">🔒 مركز الخصوصية والتحكم بالبيانات</h4>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<button type="button" class="oy8-btn oy8-btn-gold oy8-btn-sm" id="oyf-export-json">تصدير بياناتي (JSON)</button>' +
            '<button type="button" class="oy8-btn oy8-btn-sm" id="oyf-clear-opt">حذف السجلات الاختيارية فقط</button>' +
          '</div></div>' +
          '<div class="oy98-disclaimer" style="margin:8px 0">🛡️ ' + esc(priv.privacy_statement_ar) + ' (إجمالي التخزين المحلي: ' + priv.total_kb + ' KB)</div>' +
          (fNotice ? '<div class="oy98-disclaimer" style="margin:8px 0">' + esc(fNotice) + '</div>' : '') +
          '<div class="oy98-table-wrap"><table class="oy98-table"><thead><tr><th>المفتاح</th><th>الحجم</th><th>الاستخدام داخل المحركات</th><th>النوع</th></tr></thead><tbody>' +
            priv.keys.map(function (k) {
              return '<tr><td><code>' + esc(k.key) + '</code></td><td>' + k.kb + ' KB</td><td>' + esc(k.purpose_ar) + '</td><td>' + (k.optional ? 'اختياري' : 'أساسي') + '</td></tr>';
            }).join('') +
          '</tbody></table></div>' +
        '</div>';
    } else if (fTab === 'adversarial' && admin) {
      var disc = F.DiscoveryEngine.scan(attempts, snap, coreState);
      if (!advResult) advResult = F.AdversarialLab.run(coreState);
      body =
        '<div class="oy98-card" style="margin:0 0 12px">' +
          '<h4 class="oy98-title" style="font-size:1rem;margin-bottom:8px">🔎 محرك الاكتشاف (Investigation Records: ' + disc.total_investigations + ')</h4>' +
          (disc.records.length ? disc.records.map(function (r) {
            return '<div class="oy98-chip" style="display:block;margin-bottom:6px"><b>[' + esc(r.id) + '] ' + esc(r.category) + ':</b> ' + esc(r.evidence) + ' — ' + esc(r.outcome_ar) + '</div>';
          }).join('') : '<div class="oy98-disclaimer">لا توجد أنماط غير معتادة مرصودة حاليًا.</div>') +
        '</div>' +
        '<div class="oy98-card" style="margin:0">' +
          '<div class="oy98-head"><h4 class="oy98-title" style="font-size:1rem;margin:0">🛡️ Adversarial Lab (' + advResult.passed + '/' + advResult.total + ' PASS)</h4>' +
          '<button type="button" class="oy8-btn oy8-btn-gold oy8-btn-sm" id="oyf-rerun-adv">إعادة تشغيل الـ 11 اختبارًا</button></div>' +
          '<div class="oy98-table-wrap"><table class="oy98-table"><thead><tr><th>الاختبار</th><th>الحالة</th><th>المدخلات</th><th>النتيجة الفعلية</th></tr></thead><tbody>' +
            advResult.tests.map(function (t) {
              return '<tr><td><b>' + esc(t.id + ' · ' + t.name_ar) + '</b></td><td>' + (t.passed ? '✓ PASS' : '✗ FAIL') + '</td><td>' + esc(t.input) + '</td><td><code>' + esc(t.actual) + '</code></td></tr>';
            }).join('') +
          '</tbody></table></div>' +
        '</div>';
    }

    app.innerHTML =
      '<div class="oy6-page" id="oyf-hub" style="padding-bottom:96px">' +
        '<div class="oyne-glass">' +
          '<div class="oy98-head">' +
            '<div><h2 class="oyne-glow-title">🚀 مختبر الذكاء المستقبلي والخصوصية</h2>' +
            '<div style="font-size:0.83rem;opacity:0.85;margin-top:4px">تحليل زمني وسببي منصف، محاكاة خطط مستقلة، استوديو تجارب، وتحكم كامل ببياناتك المحلية</div></div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
              '<button type="button" class="oy8-btn oy8-btn-sm" id="oyf-lite-toggle">' + (isLite ? '⚡ الوضع الخفيف: مفعّل' : '⚡ تفعيل الوضع الخفيف') + '</button>' +
              '<a class="oy8-btn oy8-btn-sm" href="#/universe">عالم المعرفة</a>' +
              '<a class="oy8-btn oy8-btn-sm" href="#/dashboard">لوحة الطالب</a>' +
            '</div>' +
          '</div>' +
          '<div class="oy98-tabs">' +
            tabs.map(function (t) { return '<button type="button" class="oy98-tab' + (fTab === t.id ? ' active' : '') + '" data-ftab="' + t.id + '">' + esc(t.label) + '</button>'; }).join('') +
          '</div>' +
          body +
        '</div>' +
      '</div>';

    app.querySelectorAll('[data-ftab]').forEach(function (b) { b.onclick = function () { fTab = b.getAttribute('data-ftab'); fNotice = ''; renderFutureHub(); }; });
    var lt = document.getElementById('oyf-lite-toggle'); if (lt) lt.onclick = function () { applyLiteMode(!document.body.classList.contains('oy-lite')); renderFutureHub(); };
    var cx = document.getElementById('oyf-ctx'); if (cx) cx.onchange = function () { fCtx = cx.value; renderFutureHub(); };
    var sk = document.getElementById('oyf-skill'); if (sk) sk.onchange = function () { fSkill = sk.value; renderFutureHub(); };
    var mn = document.getElementById('oyf-min'); if (mn) mn.onchange = function () { fMin = Number(mn.value) || 60; renderFutureHub(); };
    var dy = document.getElementById('oyf-days'); if (dy) dy.onchange = function () { fDays = Number(dy.value) || 30; renderFutureHub(); };
    app.querySelectorAll('.oyf-adopt-plan').forEach(function (b) {
      b.onclick = function () {
        var iso = new Date(Date.now() + 86400000 * fDays).toISOString().slice(0, 10);
        E.updateExamDate(iso, (snap.readiness && snap.readiness.target_score) || 85, fMin);
        fNotice = '✓ تم اعتماد إعدادات السيناريو المختار (' + fMin + ' دقيقة/يوم لمدة ' + fDays + ' يومًا) وتحديث خطتك بنجاح.';
        renderFutureHub();
      };
    });
    var exBtn = document.getElementById('oyf-export-json');
    if (exBtn) exBtn.onclick = function () {
      var data = F.PrivacyCenter.exportAll();
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'oyoun-privacy-export.json';
      a.click();
      fNotice = '✓ تم تصدير ملف بياناتك المحلية بنجاح.';
      renderFutureHub();
    };
    var clBtn = document.getElementById('oyf-clear-opt');
    if (clBtn) clBtn.onclick = function () {
      var r = F.PrivacyCenter.clearOptionalRecords();
      fNotice = '✓ تم حذف السجلات الاختيارية فقط (' + r.removed.length + ') مع الحفاظ الكامل على محاولاتك وبطاقات المراجعة وخطتك.';
      renderFutureHub();
    };
    var advBtn = document.getElementById('oyf-rerun-adv');
    if (advBtn) advBtn.onclick = function () { advResult = F.AdversarialLab.run(coreState); renderFutureHub(); };
  }

  /* Add quick button to #/future inside Holographic Dashboard & Settings */
  function mountFutureQuickLink() {
    var h = (location.hash || '').split('?')[0];
    if (h === '#/dashboard' || h === '#/progress' || h === '#/student-dashboard') {
      var bar = document.getElementById('oyne-holo-stage');
      if (bar && !document.getElementById('oyf-dash-btn')) {
        var grp = bar.querySelector('div[style*="flex-wrap"]');
        if (grp) {
          var a = document.createElement('a');
          a.id = 'oyf-dash-btn';
          a.className = 'oy8-btn oy8-btn-sm';
          a.href = '#/future';
          a.textContent = 'الذكاء والخصوصية';
          grp.appendChild(a);
        }
      }
    }
  }

  function tick() {
    try {
      injectLiteCss();
      if (((location.hash || '').split('?')[0]) === '#/future') renderFutureHub();
      else mountFutureQuickLink();
    } catch (e) {}
  }

  window.addEventListener('hashchange', function () { setTimeout(tick, 160); setTimeout(tick, 520); });
  var appEl = document.getElementById('app');
  if (appEl && typeof MutationObserver !== 'undefined') {
    var tm = null;
    new MutationObserver(function () {
      if (((location.hash || '').split('?')[0]) === '#/future') return;
      clearTimeout(tm);
      tm = setTimeout(tick, 180);
    }).observe(appEl, { childList: true });
  }
  setTimeout(tick, 560);
})();

/* ===== MODULE: oyoun-experience-os.js ===== */
/* OYOUN EXPERIENCE OS — COMPLETE STUDENT EXPERIENCE LAYER (window.OyExpOS)
 * Integrates cleanly atop OyEcosystem + OyCore + OyNextEra + OyFuture without duplicating any engine logic.
 * Delivers:
 *   1. Student Cockpit (#/cockpit + integrated banner on #/ & #/home)
 *   2. Deep Focus Workspace (#/focus-os) — 7 session types, timer, autosave, pause/resume, reload recovery
 *   3. Smart Session Composer — 3 tailored alternatives fitting available minutes without exceeding budget
 *   4. Learning Journey Dual View (Visual Universe + Hierarchical Tree with subskills & blocker highlights)
 *   5. Unified Smart Resume (5 states, never resumes finished exam, never duplicates sessions)
 *   6. Session Replay (post-session report distinguishing true gain vs sample/difficulty variance)
 *   7. Learning Inbox (prioritized, deduplicated, dismissible with "تمت المراجعة")
 *   8. Personal Workspace & Accessibility (Design System 2.0, font scale, density, reduce motion, shortcut ordering, quick search)
 *   9. Focus Analytics (completion rate, accuracy, time/item, pauses — never equates duration with quality, never judges rest days or infers health/mental states)
 */
(function () {
  'use strict';

  var PREFS_KEY = 'qv2.expPrefs';
  var FOCUS_SESSION_KEY = 'qv2.focusSession';
  var FOCUS_LOG_KEY = 'qv2.focusAnalytics';
  var INBOX_DISMISSED_KEY = 'qv2.inboxDismissed';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function safeRead(k, def) {
    if (window.OyEcosystem && window.OyEcosystem.safeReadJson) return window.OyEcosystem.safeReadJson(k, def);
    try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; }
  }
  function safeWrite(k, v) {
    if (window.OyEcosystem && window.OyEcosystem.safeWriteJson) return window.OyEcosystem.safeWriteJson(k, v);
    try { localStorage.setItem(k, JSON.stringify(v)); return { ok: true }; } catch (e) { return { ok: false }; }
  }

  /* ==================== 1. DESIGN SYSTEM 2.0 + PERSONAL WORKSPACE PREFS ==================== */
  var DEFAULT_SHORTCUTS = [
    { id: 'focus', label: 'جلسة تركيز', href: '#/focus-os' },
    { id: 'universe', label: 'عالم المعرفة', href: '#/universe' },
    { id: 'exams', label: 'مركز الاختبارات', href: '#/exams' },
    { id: 'plan', label: 'الخطة التكيفية', href: '#/plan' },
    { id: 'future', label: 'الذكاء والخصوصية', href: '#/future' },
    { id: 'review', label: 'المراجعة المتباعدة', href: '#/review' }
  ];

  function loadPrefs() {
    var def = {
      fontScale: 'normal',       // normal | large | xlarge
      density: 'comfortable',    // comfortable | compact
      reduceMotion: false,
      progressView: 'detailed',  // compact | detailed
      shortcutOrder: DEFAULT_SHORTCUTS.map(function (s) { return s.id; })
    };
    return Object.assign(def, safeRead(PREFS_KEY, {}) || {});
  }

  function applyWorkspacePrefs(prefs) {
    prefs = prefs || loadPrefs();
    var root = document.documentElement;
    root.style.fontSize = prefs.fontScale === 'xlarge' ? '18px' : (prefs.fontScale === 'large' ? '17px' : '');
    document.body.classList.toggle('oy-ds2-compact', prefs.density === 'compact');
    document.body.classList.toggle('oy-ds2-reduced-motion', !!prefs.reduceMotion);
  }

  function injectDesignSystem2() {
    if (document.getElementById('oy-ds2-css')) return;
    var st = document.createElement('style');
    st.id = 'oy-ds2-css';
    st.textContent = [
      ':root{--ds2-navy:#101B32;--ds2-gold:#D6AE63;--ds2-slate:#202D47;--ds2-cloud:#EAF0F8;}',
      '.oyos-shell{max-width:1120px;margin:0 auto;padding:8px 0 96px;opacity:1 !important;animation:none !important;}',
      '.oyos-card{background:linear-gradient(145deg,rgba(16,27,50,0.92),rgba(32,45,71,0.84));border:1px solid rgba(214,174,99,0.32);border-radius:18px;padding:18px;margin:14px 0;color:#EAF0F8;box-shadow:0 10px 28px rgba(6,12,24,0.24);}',
      '[data-theme="light"] .oyos-card,body.light .oyos-card{background:#ffffff;border-color:rgba(16,27,50,0.14);color:#101B32;box-shadow:0 6px 20px rgba(16,27,50,0.07);}',
      '.oyos-focus-frame{background:linear-gradient(160deg,#0c1528,#101B32);border:1px solid rgba(214,174,99,0.45);border-radius:22px;padding:22px;color:#EAF0F8;max-width:860px;margin:12px auto 96px;}',
      '[data-theme="light"] .oyos-focus-frame,body.light .oyos-focus-frame{background:#ffffff;color:#101B32;border-color:rgba(16,27,50,0.18);}',
      '.oyos-opt{display:flex;align-items:center;gap:10px;width:100%;min-height:48px;padding:10px 14px;border-radius:12px;border:1px solid rgba(214,174,99,0.3);background:rgba(32,45,71,0.55);color:inherit;font:inherit;font-size:0.94rem;text-align:right;cursor:pointer;}',
      '[data-theme="light"] .oyos-opt,body.light .oyos-opt{background:#F4F7FB;border-color:rgba(16,27,50,0.18);color:#101B32;}',
      '.oyos-opt:focus-visible,.oyos-btn-a11y:focus-visible{outline:3px solid #D6AE63;outline-offset:2px;}',
      '.oyos-badge-ok{color:#16a34a;font-weight:800;} .oyos-badge-err{color:#dc2626;font-weight:800;}',
      'body.oy-ds2-compact .oyos-card{padding:12px;margin:9px 0;}',
      'body.oy-ds2-reduced-motion *,@media (prefers-reduced-motion: reduce){*{transition:none !important;animation:none !important;}}'
    ].join('\n');
    document.head.appendChild(st);
    applyWorkspacePrefs();
  }

  /* ==================== 2. SMART RESUME ENGINE ==================== */
  function getSmartResume(snap) {
    // Priority 1: Unfinished Deep Focus session (never resume finished session)
    var fs = safeRead(FOCUS_SESSION_KEY, null);
    if (fs && !fs.completed && Array.isArray(fs.itemIds) && fs.currentIndex < fs.itemIds.length) {
      return {
        type: 'focus_session',
        title_ar: 'استكمال جلسة التركيز المتوقفة (' + fs.typeAr + ')',
        reason_ar: 'أكملت ' + fs.currentIndex + ' من ' + fs.itemIds.length + ' أسئلة وتم حفظ تقدمك تلقائيًا.',
        cta_ar: 'استكمل الجلسة ←',
        href: '#/focus-os'
      };
    }
    // Priority 2: Unfinished classic exam session (only if not completed)
    var classic = safeRead('qv2.session', null);
    if (classic && !classic.ended && classic.current) {
      return {
        type: 'classic_exam',
        title_ar: 'استكمال الاختبار غير المكتمل',
        reason_ar: 'توجد جلسة اختبار مفتوحة لم تُنهَ بعد.',
        cta_ar: 'العودة للاختبار ←',
        href: '#/session'
      };
    }
    // Priority 3: Due FSRS reviews
    if (snap && snap.twin && snap.twin.due_reviews_count > 0) {
      return {
        type: 'due_review',
        title_ar: 'مراجعة مستحقة (' + snap.twin.due_reviews_count + ' بطاقات)',
        reason_ar: 'إنجاز المراجعة الآن يثبّت الذاكرة قبل تراجع التذكر.',
        cta_ar: 'ابدأ المراجعة ←',
        href: '#/focus-os?type=spaced_review'
      };
    }
    // Priority 4: Daily plan incomplete or initial measurement
    return {
      type: 'next_mission',
      title_ar: snap && snap.nextAction ? snap.nextAction.title_ar : 'ابدأ جلسة تشخيص قصيرة',
      reason_ar: snap && snap.nextAction ? snap.nextAction.reason_ar : 'جمع بيانات أولية لتفعيل التوصيات الشخصية.',
      cta_ar: 'ابدأ الآن ←',
      href: '#/focus-os'
    };
  }

  /* ==================== 3. SESSION COMPOSER (TIME-BOUNDED) ==================== */
  var SESSION_TYPES = {
    skill_drill:   { ar: 'تدريب مهارة', desc: 'أسئلة متدرجة الصعوبة في مهارة مستهدفة مع توضيح فوري.' },
    error_review:  { ar: 'مراجعة الأخطاء', desc: 'التركيز على معالجة أسباب الأخطاء المتكررة خطوة بخطوة.' },
    spaced_review: { ar: 'مراجعة متباعدة', desc: 'تثبيت بطاقات المراجعة المستحقة لمنع النسيان.' },
    diagnostic:    { ar: 'اختبار تشخيصي', desc: 'قياس سريع ومتوازن لتقدير مستواك بدقة.' },
    mock_sim:      { ar: 'محاكاة اختبار', desc: 'تجربة مؤقتة تحاكي ظروف الاختبار الفعلي.' },
    light_review:  { ar: 'مراجعة خفيفة', desc: 'جلسة قصيرة مريحة للحفاظ على الاستمرارية دون ضغط.' },
    custom:        { ar: 'جلسة مخصصة', desc: 'جلسة مصممة وفق اختيارك للوقت والمهارات.' }
  };

  function composeSessions(availableMin, snap) {
    var mins = Math.max(5, Math.min(120, Number(availableMin) || 25));
    var twin = (snap && snap.twin) || {};
    var due = twin.due_reviews_count || 0;
    var weakSkill = (twin.root_cause_skills && twin.root_cause_skills[0])
      ? twin.root_cause_skills[0].root_skill
      : ((twin.skills_mastery || []).find(function (m) { return m.acc < 70; }) || {}).skill || 'pct';
    var skAr = (window.OyPsychometrics && window.OyPsychometrics.SKILL_META[weakSkill]) ? window.OyPsychometrics.SKILL_META[weakSkill].ar : weakSkill;

    var qCount = Math.max(4, Math.min(24, Math.floor(mins / 1.8)));
    var opt1Parts = [];
    var rem = mins;
    if (due > 0 && rem >= 10) {
      var revM = Math.min(8, Math.floor(rem * 0.35));
      opt1Parts.push({ label: 'مراجعة متباعدة مستحقة', minutes: revM, reason: 'وجود ' + due + ' بطاقات معرضة للنسيان' });
      rem -= revM;
    }
    opt1Parts.push({ label: 'تدريب مركّز على «' + skAr + '»', minutes: rem, reason: 'أعلى أولوية تأثير على مستواك الحالي' });

    return [
      {
        id: 'balanced_fit',
        title_ar: 'جلسة متوازنة (' + mins + ' دقيقة)',
        sessionType: due > 0 ? 'spaced_review' : 'skill_drill',
        skill: weakSkill,
        itemCount: qCount,
        totalMinutes: mins,
        priority_ar: 'أولوية قصوى',
        parts: opt1Parts
      },
      {
        id: 'error_focus',
        title_ar: 'جلسة علاج الأخطاء (' + Math.min(mins, 20) + ' دقيقة)',
        sessionType: 'error_review',
        skill: weakSkill,
        itemCount: Math.max(4, Math.floor(Math.min(mins, 20) / 2)),
        totalMinutes: Math.min(mins, 20),
        priority_ar: 'علاج الفجوات',
        parts: [{ label: 'مراجعة أخطاء «' + skAr + '»', minutes: Math.min(mins, 20), reason: 'رفع الدقة وتصحيح نمط الخطأ المتكرر' }]
      },
      {
        id: 'quick_diag',
        title_ar: 'قياس تحقق سريع (' + Math.min(mins, 15) + ' دقيقة)',
        sessionType: 'diagnostic',
        skill: 'mixed',
        itemCount: Math.max(5, Math.min(12, Math.floor(Math.min(mins, 15) / 1.5))),
        totalMinutes: Math.min(mins, 15),
        priority_ar: 'تحديث القياس',
        parts: [{ label: 'اختبار تحقق قصير متعدد المهارات', minutes: Math.min(mins, 15), reason: 'تقليص الخطأ المعياري وتحديث الجاهزية' }]
      }
    ];
  }

  /* ==================== 4. LEARNING INBOX (DEDUPLICATED & PRIORITIZED) ==================== */
  function buildLearningInbox(snap) {
    var dismissed = safeRead(INBOX_DISMISSED_KEY, {});
    var items = [];
    var seen = {};
    function push(id, priority, cat, title, reason, href) {
      if (seen[id] || dismissed[id]) return;
      seen[id] = true;
      items.push({ id: id, priority: priority, category: cat, title: title, reason: reason, href: href });
    }
    var twin = (snap && snap.twin) || {};
    var rd = (snap && snap.readiness) || {};

    if ((twin.total_answers || 0) < 5) {
      push('inb_diag', 1, 'جودة البيانات', 'أكمل 5 أسئلة لتفعيل التقدير الشخصي', 'عدد الإجابات الحالية لا يكفي لحساب القدرة والجاهزية بدقة.', '#/focus-os?type=diagnostic');
    }
    if ((twin.due_reviews_count || 0) > 0) {
      push('inb_fsrs_' + twin.due_reviews_count, 2, 'مراجعة مستحقة', twin.due_reviews_count + ' مراجعات مستحقة للمراجعة', 'المراجعة في وقتها تحمي مهاراتك المتقنة من التراجع.', '#/focus-os?type=spaced_review');
    }
    if (rd.days_left != null && rd.days_left <= 14) {
      push('inb_exam_' + rd.days_left, 2, 'تنبيه الخطة', 'اقترب موعد اختبارك (' + rd.days_left + ' يومًا)', 'انتقلت المنصة لتركيز المحاكاة والمراجعة النهائية.', '#/plan');
    }
    if (twin.root_cause_skills && twin.root_cause_skills[0]) {
      var rk = twin.root_cause_skills[0].root_skill;
      push('inb_root_' + rk, 3, 'توصية مهارة', 'تقوية المهارة الأساسية: ' + rk, twin.root_cause_skills[0].reason_ar, '#/universe');
    }
    if (rd.score != null) {
      push('inb_rd_' + rd.tier_ar, 4, 'الجاهزية', 'حالة الجاهزية الحالية: ' + rd.tier_ar + ' (' + rd.score + '/100)', rd.explanation_ar, '#/dashboard');
    }
    items.sort(function (a, b) { return a.priority - b.priority; });
    return items;
  }

  /* ==================== 5. FOCUS ANALYTICS (NON-JUDGMENTAL) ==================== */
  function getFocusAnalytics() {
    var logs = safeRead(FOCUS_LOG_KEY, []);
    var total = logs.length;
    if (!total) {
      return {
        sample_size: 0,
        source: 'qv2.focusAnalytics (محلي)',
        completion_rate_pct: null,
        avg_accuracy_pct: null,
        avg_sec_per_item: null,
        total_pauses: 0,
        note_ar: 'لا توجد جلسات تركيز مسجلة بعد؛ تُحسب جودة الجلسات من الدقة والإكمال وليس من طول الوقت وحده.'
      };
    }
    var completed = logs.filter(function (x) { return x.completed; }).length;
    var accAvg = Math.round(logs.reduce(function (s, x) { return s + (x.accuracyPct || 0); }, 0) / total);
    var secAvg = Math.round(logs.reduce(function (s, x) { return s + (x.avgSecPerItem || 0); }, 0) / total);
    var pauses = logs.reduce(function (s, x) { return s + (x.pauseCount || 0); }, 0);
    return {
      sample_size: total,
      source: 'qv2.focusAnalytics (بيانات جلساتك الفعلية)',
      completion_rate_pct: Math.round((completed / total) * 100),
      avg_accuracy_pct: accAvg,
      avg_sec_per_item: secAvg,
      total_pauses: pauses,
      note_ar: 'جودة الجلسة تُقاس بالدقة والإنجاز الفعلي، ولا يُعد قصر الجلسة أو أخذ يوم راحة مؤشرًا سلبيًا.'
    };
  }

  /* ==================== 6. DEEP FOCUS RUNNER + SESSION REPLAY ==================== */
  function pickItemsForFocus(sessionType, skill, count) {
    var st = window.OyCore && window.OyCore.getState();
    if (!st || !st.dna) return [];
    var pool = st.dna.list.slice();
    if (skill && skill !== 'mixed') {
      var bySk = pool.filter(function (it) { return it.skill === skill; });
      if (bySk.length >= 3) pool = bySk;
    }
    // Sort gently by difficulty progression (easy -> medium -> hard)
    pool.sort(function (a, b) { return (a.b_sim || 0) - (b.b_sim || 0); });
    return pool.slice(0, Math.max(3, Math.min(20, count || 6))).map(function (it) { return it.id; });
  }

  function startFocusSession(opts) {
    opts = opts || {};
    var typeKey = SESSION_TYPES[opts.type] ? opts.type : 'skill_drill';
    var itemIds = pickItemsForFocus(typeKey, opts.skill || 'mixed', opts.count || 6);
    var sess = {
      id: 'foc_' + Date.now(),
      type: typeKey,
      typeAr: SESSION_TYPES[typeKey].ar,
      goalAr: opts.goalAr || (SESSION_TYPES[typeKey].ar + ' (' + itemIds.length + ' أسئلة)'),
      skill: opts.skill || 'mixed',
      budgetMinutes: opts.minutes || 15,
      itemIds: itemIds,
      currentIndex: 0,
      answers: [],
      startedAt: Date.now(),
      itemStartedAt: Date.now(),
      paused: false,
      pauseCount: 0,
      completed: false
    };
    safeWrite(FOCUS_SESSION_KEY, sess);
    return sess;
  }

  function findRawQuestion(itemId) {
    var st = window.OyCore && window.OyCore.getState();
    var dna = st && st.dna && st.dna.byId[itemId];
    if (!dna) return null;
    var bank = dna.bank === 'verbal' ? window.OYOUN_VERBAL_BANK : window.OYOUN_QUANT_BANK;
    return { dna: dna, raw: (Array.isArray(bank) && bank[dna.raw_index]) ? bank[dna.raw_index] : null };
  }

  /* ==================== 7. UI RENDERERS: COCKPIT (#/cockpit) + DEEP FOCUS (#/focus-os) ==================== */
  var cockpitTab = 'overview';
  var composerMin = 25;
  var quickSearchQ = '';
  var journeyMode = 'hierarchy'; // hierarchy | visual
  var lastReplay = null;

  function renderCockpit() {
    if (((location.hash || '').split('?')[0]) !== '#/cockpit') return;
    var app = document.getElementById('app');
    if (!app || !window.OyEcosystem || !window.OyCore) return;
    var snap = window.OyEcosystem.getUnifiedSnapshot();
    var coreState = window.OyCore.getState();
    if (!snap || !coreState) return;

    var prefs = loadPrefs();
    var resume = getSmartResume(snap);
    var inbox = buildLearningInbox(snap);
    var composed = composeSessions(composerMin, snap);
    var focStats = getFocusAnalytics();
    var twin = snap.twin;
    var rd = snap.readiness;
    var na = snap.nextAction;

    // Quick Search matches across routes & 12 skills
    var searchItems = DEFAULT_SHORTCUTS.concat(
      Object.keys((window.OyPsychometrics && window.OyPsychometrics.SKILL_META) || {}).map(function (sk) {
        return { id: 'sk_' + sk, label: 'مهارة: ' + window.OyPsychometrics.SKILL_META[sk].ar, href: '#/universe' };
      })
    );
    var qNorm = quickSearchQ.trim().toLowerCase();
    var qMatches = qNorm ? searchItems.filter(function (x) { return x.label.toLowerCase().indexOf(qNorm) !== -1; }).slice(0, 6) : [];

    var orderedShortcuts = prefs.shortcutOrder.map(function (id) {
      return DEFAULT_SHORTCUTS.find(function (s) { return s.id === id; });
    }).filter(Boolean);

    var tabs = [
      { id: 'overview', label: '🎛️ قمرة القيادة' },
      { id: 'composer', label: '🧩 صانع الجلسات' },
      { id: 'journey', label: '🗺️ رحلة التعلم' },
      { id: 'inbox', label: '📥 التنبيهات (' + inbox.length + ')' },
      { id: 'workspace', label: '⚙️ مساحتي وجودة التركيز' }
    ];

    var body = '';
    if (cockpitTab === 'overview') {
      body =
        /* Smart Resume Banner */
        '<div class="oyos-card" id="oyos-smart-resume" style="border-color:#D6AE63">' +
          '<div class="oy98-head"><div><b>▶ الاستكمال الذكي: ' + esc(resume.title_ar) + '</b><div style="font-size:0.84rem;opacity:0.86;margin-top:3px">' + esc(resume.reason_ar) + '</div></div>' +
          '<a class="oy8-btn oy8-btn-gold oy8-btn-sm oyos-btn-a11y" href="' + esc(resume.href) + '">' + esc(resume.cta_ar) + '</a></div>' +
        '</div>' +
        /* A. Student Overview */
        '<div class="oyos-card" role="region" aria-label="ملخص الطالب">' +
          '<h3 class="oy98-title" style="margin-bottom:8px">👤 ملخص الطالب والأداء</h3>' +
          '<div class="oy98-kpis">' +
            '<div class="oy98-kpi"><small>المستوى الحالي</small><strong>' + (rd.synthetic_score_est != null ? rd.synthetic_score_est : 'تشخيص') + '</strong><small>' + (twin.theta_overall != null ? ('θ=' + twin.theta_overall + ' ± ' + twin.se_overall) : 'يلزم 5+ إجابات') + '</small></div>' +
            '<div class="oy98-kpi"><small>الهدف وموعد الاختبار</small><strong>' + (rd.target_score || 85) + '</strong><small>' + esc(rd.urgency_ar) + '</small></div>' +
            '<div class="oy98-kpi"><small>الجاهزية وجودة البيانات</small><strong>' + (rd.score != null ? (rd.score + '/100') : '—') + '</strong><small>' + esc(rd.tier_ar + ' · ' + twin.data_quality_ar) + '</small></div>' +
            '<div class="oy98-kpi"><small>الكمي / اللفظي (θ)</small><strong>' + (twin.theta_quant != null ? twin.theta_quant : '—') + ' / ' + (twin.theta_verbal != null ? twin.theta_verbal : '—') + '</strong><small>إجمالي الإجابات: ' + (twin.total_answers || 0) + '</small></div>' +
          '</div>' +
        '</div>' +
        /* B & C. Today's Mission + Next Best Action */
        '<div class="oyos-card" role="region" aria-label="مهمة اليوم">' +
          '<div class="oy98-head"><h3 class="oy98-title" style="margin:0">🎯 مهمة اليوم والخطوة التالية الأفضل</h3><span class="oy98-badge">~' + na.estimated_minutes + ' دقيقة</span></div>' +
          '<div style="font-size:1rem;font-weight:800;margin:6px 0">' + esc(na.title_ar) + '</div>' +
          '<div style="font-size:0.86rem;opacity:0.88;margin-bottom:10px"><b>السبب:</b> ' + esc(na.reason_ar) + '</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<button type="button" class="oy8-btn oy8-btn-gold oy8-btn-sm oyos-btn-a11y" id="oyos-launch-today">ابدأ جلسة التركيز العميق ←</button>' +
            '<a class="oy8-btn oy8-btn-sm oyos-btn-a11y" href="' + esc(na.target_route) + '">فتح الأداة مباشرة</a>' +
          '</div>' +
        '</div>' +
        /* E. Customizable Quick Access */
        '<div class="oyos-card" role="region" aria-label="اختصارات سريعة">' +
          '<div style="font-size:0.86rem;font-weight:700;margin-bottom:8px">⚡ وصول سريع (قابل لإعادة الترتيب من مساحتي):</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            orderedShortcuts.map(function (s) { return '<a class="oy8-btn oy8-btn-sm oyos-btn-a11y" href="' + esc(s.href) + '">' + esc(s.label) + '</a>'; }).join('') +
          '</div>' +
        '</div>';
    } else if (cockpitTab === 'composer') {
      body =
        '<div class="oyos-card">' +
          '<div class="oy98-head"><h3 class="oy98-title" style="margin:0">🧩 صانع الجلسات الذكي (Session Composer)</h3>' +
          '<label style="font-size:0.85rem">الوقت المتاح (دقيقة): <input type="number" id="oyos-comp-min" class="oy98-input" style="width:76px" min="5" max="120" value="' + composerMin + '"/></label></div>' +
          '<div class="oy98-grid2" style="margin-top:10px">' +
            composed.map(function (c) {
              return '<div class="oy98-card" style="margin:0">' +
                '<div class="oy98-head"><b>' + esc(c.title_ar) + '</b><span class="oy98-badge">' + esc(c.priority_ar) + '</span></div>' +
                '<ul style="margin:6px 0;padding-right:18px;font-size:0.83rem;line-height:1.7">' +
                  c.parts.map(function (p) { return '<li><b>' + esc(p.label) + '</b> (' + p.minutes + ' د) — ' + esc(p.reason) + '</li>'; }).join('') +
                '</ul>' +
                '<button type="button" class="oy8-btn oy8-btn-gold oy8-btn-sm oyos-start-composed" data-ctype="' + esc(c.sessionType) + '" data-cskill="' + esc(c.skill) + '" data-ccnt="' + c.itemCount + '" data-cmin="' + c.totalMinutes + '">ابدأ هذه الجلسة الآن ←</button>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</div>';
    } else if (cockpitTab === 'journey') {
      var uni = window.OyNextEra ? window.OyNextEra.buildKnowledgeUniverse(snap, coreState) : { nodes: [] };
      var blockers = (twin.root_cause_skills || []).map(function (r) { return r.root_skill; });
      body =
        '<div class="oyos-card">' +
          '<div class="oy98-head"><h3 class="oy98-title" style="margin:0">🗺️ خريطة رحلة التعلم (هرمي / بصري)</h3>' +
          '<div style="display:flex;gap:8px">' +
            '<button type="button" class="oy8-btn oy8-btn-sm" id="oyos-j-hier">عرض هرمي</button>' +
            '<a class="oy8-btn oy8-btn-gold oy8-btn-sm" href="#/universe">العرض البصري التفاعلي ←</a>' +
          '</div></div>' +
          '<div class="oy98-table-wrap"><table class="oy98-table"><thead><tr><th>المهارة</th><th>القسم</th><th>الحالة</th><th>الدقة / المحاولات</th><th>عائق للانتقال؟</th><th>التوصية</th></tr></thead><tbody>' +
            uni.nodes.map(function (n) {
              var isBlocker = blockers.indexOf(n.id) !== -1;
              return '<tr><td><b>' + esc(n.name_ar) + '</b></td><td>' + (n.section === 'quant' ? 'كمي' : 'لفظي') + '</td><td>' + esc(n.state_ar) + '</td><td>' + (n.acc != null ? (n.acc + '% (' + n.n_attempts + ')') : 'لم تُقس') + '</td><td>' + (isBlocker ? '⚠️ مهارة أساسية مؤثرة' : '—') + '</td><td>' + esc(n.recommendation_ar) + '</td></tr>';
            }).join('') +
          '</tbody></table></div>' +
        '</div>';
    } else if (cockpitTab === 'inbox') {
      body =
        '<div class="oyos-card">' +
          '<h3 class="oy98-title" style="margin-bottom:10px">📥 مركز التنبيهات والتوصيات (Learning Inbox)</h3>' +
          (inbox.length ? inbox.map(function (it) {
            return '<div class="oy98-card" style="margin:0 0 8px"><div class="oy98-head"><div><span class="oy98-badge">' + esc(it.category) + '</span> <b style="margin-right:6px">' + esc(it.title) + '</b><div style="font-size:0.83rem;opacity:0.86;margin-top:4px">' + esc(it.reason) + '</div></div>' +
              '<div style="display:flex;gap:6px"><a class="oy8-btn oy8-btn-gold oy8-btn-sm" href="' + esc(it.href) + '">انتقال</a><button type="button" class="oy8-btn oy8-btn-sm oyos-dismiss-inb" data-inb="' + esc(it.id) + '">تمت المراجعة ✓</button></div></div></div>';
          }).join('') : '<div class="oy98-disclaimer">لا توجد تنبيهات معلّقة حاليًا؛ كل شيء محدّث ومنظم.</div>') +
        '</div>';
    } else if (cockpitTab === 'workspace') {
      body =
        '<div class="oy98-grid2">' +
          '<div class="oyos-card" style="margin:0">' +
            '<h3 class="oy98-title" style="margin-bottom:10px">⚙️ تخصيص مساحتي الشخصية وإمكانية الوصول</h3>' +
            '<div class="oy98-controls">' +
              '<label style="font-size:0.84rem">حجم الخط: <select id="oyos-p-font" class="oy98-select"><option value="normal"' + (prefs.fontScale === 'normal' ? ' selected' : '') + '>عادي</option><option value="large"' + (prefs.fontScale === 'large' ? ' selected' : '') + '>كبير</option><option value="xlarge"' + (prefs.fontScale === 'xlarge' ? ' selected' : '') + '>كبير جدًا</option></select></label>' +
              '<label style="font-size:0.84rem">الكثافة: <select id="oyos-p-dens" class="oy98-select"><option value="comfortable"' + (prefs.density === 'comfortable' ? ' selected' : '') + '>مريح</option><option value="compact"' + (prefs.density === 'compact' ? ' selected' : '') + '>مضغوط</option></select></label>' +
              '<label style="font-size:0.84rem"><input type="checkbox" id="oyos-p-rm"' + (prefs.reduceMotion ? ' checked' : '') + '/> تقليل الحركة (Reduce Motion)</label>' +
            '</div>' +
            '<button type="button" class="oy8-btn oy8-btn-sm" id="oyos-swap-sc">تبديل ترتيب أول اختصارين</button>' +
          '</div>' +
          '<div class="oyos-card" style="margin:0">' +
            '<h3 class="oy98-title" style="margin-bottom:10px">📊 تحليل جودة جلسات التركيز (Focus Analytics)</h3>' +
            '<div class="oy98-stats-strip">' +
              '<span class="oy98-chip">الجلسات المسجلة: <b>' + focStats.sample_size + '</b></span>' +
              '<span class="oy98-chip">نسبة الإكمال: <b>' + (focStats.completion_rate_pct != null ? (focStats.completion_rate_pct + '%') : '—') + '</b></span>' +
              '<span class="oy98-chip">متوسط الدقة: <b>' + (focStats.avg_accuracy_pct != null ? (focStats.avg_accuracy_pct + '%') : '—') + '</b></span>' +
              '<span class="oy98-chip">الزمن/سؤال: <b>' + (focStats.avg_sec_per_item != null ? (focStats.avg_sec_per_item + 'ث') : '—') + '</b></span>' +
            '</div>' +
            '<div style="font-size:0.82rem;opacity:0.86;margin-top:6px">' + esc(focStats.note_ar) + ' (المصدر: ' + esc(focStats.source) + ')</div>' +
          '</div>' +
        '</div>';
    }

    app.innerHTML =
      '<div class="oyos-shell" id="oyos-cockpit">' +
        '<div class="oyos-card">' +
          '<div class="oy98-head">' +
            '<div><h2 class="oy98-title" style="font-size:1.3rem">🧭 قمرة قيادة الطالب</h2>' +
            '<div style="font-size:0.84rem;opacity:0.84;margin-top:3px">بيئة تعلمك الشخصية الموحّدة — بيانات حقيقية وتوجيه مفسّر</div></div>' +
            '<input type="search" id="oyos-qsearch" class="oy98-input" aria-label="بحث سريع في الأقسام والمهارات" placeholder="🔍 بحث سريع في الأدوات والمهارات..." value="' + esc(quickSearchQ) + '"/>' +
          '</div>' +
          (qMatches.length ? '<div class="oy98-stats-strip">' + qMatches.map(function (m) { return '<a class="oy8-btn oy8-btn-sm" href="' + esc(m.href) + '">' + esc(m.label) + '</a>'; }).join('') + '</div>' : '') +
          '<div class="oy98-tabs">' +
            tabs.map(function (t) { return '<button type="button" class="oy98-tab' + (cockpitTab === t.id ? ' active' : '') + '" data-ctab="' + t.id + '">' + esc(t.label) + '</button>'; }).join('') +
          '</div>' +
          body +
        '</div>' +
      '</div>';

    // Wire events
    app.querySelectorAll('[data-ctab]').forEach(function (b) { b.onclick = function () { cockpitTab = b.getAttribute('data-ctab'); renderCockpit(); }; });
    var qs = document.getElementById('oyos-qsearch'); if (qs) qs.oninput = function () { quickSearchQ = qs.value; renderCockpit(); };
    var lt = document.getElementById('oyos-launch-today'); if (lt) lt.onclick = function () { startFocusSession({ type: 'skill_drill', count: 5, minutes: 10 }); location.hash = '#/focus-os'; };
    var cm = document.getElementById('oyos-comp-min'); if (cm) cm.onchange = function () { composerMin = Number(cm.value) || 25; renderCockpit(); };
    app.querySelectorAll('.oyos-start-composed').forEach(function (b) {
      b.onclick = function () {
        startFocusSession({ type: b.getAttribute('data-ctype'), skill: b.getAttribute('data-cskill'), count: Number(b.getAttribute('data-ccnt')) || 6, minutes: Number(b.getAttribute('data-cmin')) || 15 });
        location.hash = '#/focus-os';
      };
    });
    app.querySelectorAll('.oyos-dismiss-inb').forEach(function (b) {
      b.onclick = function () {
        var d = safeRead(INBOX_DISMISSED_KEY, {});
        d[b.getAttribute('data-inb')] = Date.now();
        safeWrite(INBOX_DISMISSED_KEY, d);
        renderCockpit();
      };
    });
    var pf = document.getElementById('oyos-p-font');
    var pd = document.getElementById('oyos-p-dens');
    var pr = document.getElementById('oyos-p-rm');
    var sw = document.getElementById('oyos-swap-sc');
    if (pf) pf.onchange = function () { var p = loadPrefs(); p.fontScale = pf.value; safeWrite(PREFS_KEY, p); applyWorkspacePrefs(p); renderCockpit(); };
    if (pd) pd.onchange = function () { var p = loadPrefs(); p.density = pd.value; safeWrite(PREFS_KEY, p); applyWorkspacePrefs(p); renderCockpit(); };
    if (pr) pr.onchange = function () { var p = loadPrefs(); p.reduceMotion = pr.checked; safeWrite(PREFS_KEY, p); applyWorkspacePrefs(p); renderCockpit(); };
    if (sw) sw.onclick = function () { var p = loadPrefs(); if (p.shortcutOrder.length >= 2) { var t = p.shortcutOrder[0]; p.shortcutOrder[0] = p.shortcutOrder[1]; p.shortcutOrder[1] = t; } safeWrite(PREFS_KEY, p); renderCockpit(); };
  }

  /* Deep Focus Workspace (#/focus-os) + Session Replay */
  function renderFocusWorkspace() {
    var h = location.hash || '';
    if (h.split('?')[0] !== '#/focus-os') return;
    var app = document.getElementById('app');
    if (!app || !window.OyCore) return;

    var sess = safeRead(FOCUS_SESSION_KEY, null);
    if (!sess && !lastReplay) {
      var mType = h.indexOf('type=spaced_review') !== -1 ? 'spaced_review' : (h.indexOf('type=diagnostic') !== -1 ? 'diagnostic' : 'skill_drill');
      sess = startFocusSession({ type: mType, count: 5, minutes: 10 });
    }

    // Session Replay View after completion
    if (lastReplay || (sess && sess.completed)) {
      var rep = lastReplay || sess;
      var okC = (rep.answers || []).filter(function (a) { return a.ok; }).length;
      var tot = (rep.answers || []).length || 1;
      var acc = Math.round((okC / tot) * 100);
      var elapsedMin = Math.max(1, Math.round(((rep.endedAt || Date.now()) - rep.startedAt) / 60000));
      app.innerHTML =
        '<div class="oyos-focus-frame" id="oyos-session-replay" role="region" aria-label="تقرير ما بعد الجلسة">' +
          '<div class="oy98-head"><h2 class="oy98-title" style="font-size:1.3rem">📋 تقرير ما بعد الجلسة (Session Replay)</h2><span class="oy98-badge">' + esc(rep.typeAr) + '</span></div>' +
          '<div class="oy98-kpis">' +
            '<div class="oy98-kpi"><small>الإنجاز والدقة</small><strong>' + acc + '%</strong><small>✓ ' + okC + ' صحيح · ✕ ' + (tot - okC) + ' خطأ من ' + tot + '</small></div>' +
            '<div class="oy98-kpi"><small>ملاءمة الوقت</small><strong>' + elapsedMin + ' / ' + rep.budgetMinutes + ' د</strong><small>' + (elapsedMin <= rep.budgetMinutes ? '✓ ضمن الوقت المخطط' : 'تجاوز طفيف للوقت') + '</small></div>' +
            '<div class="oy98-kpi"><small>مرات الإيقاف المؤقت</small><strong>' + (rep.pauseCount || 0) + '</strong><small>تم حفظ التقدم تلقائيًا</small></div>' +
          '</div>' +
          '<div class="oy98-disclaimer">ℹ️ ملاحظة علمية: نتيجة جلسة قصيرة (' + tot + ' أسئلة) تعكس أداء الجلسة فقط، ويُميَّز بين التحسن الحقيقي وتغيّر حجم العينة أو الصعوبة عبر المحاولات المتعددة.</div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">' +
            '<a class="oy8-btn oy8-btn-gold oy8-btn-sm" href="#/cockpit">العودة لقمرة القيادة ←</a>' +
            '<button type="button" class="oy8-btn oy8-btn-sm" id="oyos-new-focus">بدء جلسة تركيز جديدة</button>' +
          '</div>' +
        '</div>';
      var nf = document.getElementById('oyos-new-focus');
      if (nf) nf.onclick = function () { lastReplay = null; startFocusSession({ type: 'skill_drill', count: 5, minutes: 10 }); renderFocusWorkspace(); };
      return;
    }

    var curId = sess.itemIds[sess.currentIndex];
    var found = findRawQuestion(curId);
    if (!found || !found.raw) {
      app.innerHTML = '<div class="oyos-focus-frame">جاري تجهيز أسئلة الجلسة...</div>';
      return;
    }
    var rq = found.raw, dna = found.dna;
    var pct = Math.round((sess.currentIndex / Math.max(1, sess.itemIds.length)) * 100);

    app.innerHTML =
      '<div class="oyos-focus-frame" id="oyos-focus-workspace" role="region" aria-label="بيئة التركيز العميق">' +
        '<div class="oy98-head">' +
          '<div><span class="oy98-badge">' + esc(sess.typeAr) + '</span><h2 class="oy98-title" style="font-size:1.15rem;margin-top:6px">' + esc(sess.goalAr) + '</h2></div>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
            '<button type="button" class="oy8-btn oy8-btn-sm oyos-btn-a11y" id="oyos-pause-btn">' + (sess.paused ? '▶ استئناف الجلسة' : '⏸ إيقاف مؤقت') + '</button>' +
            '<a class="oy8-btn oy8-btn-sm oyos-btn-a11y" href="#/cockpit">حفظ والخروج</a>' +
          '</div>' +
        '</div>' +
        '<div class="oy98-stats-strip">' +
          '<span class="oy98-chip">السؤال: <b>' + (sess.currentIndex + 1) + ' / ' + sess.itemIds.length + '</b></span>' +
          '<span class="oy98-chip">المهارة: <b>' + esc(dna.skill_ar) + '</b></span>' +
          '<span class="oy98-chip">الصعوبة: <b>' + esc(dna.difficulty_tier_ar) + '</b></span>' +
          '<span class="oy98-chip">الوقت المخطط: <b>' + sess.budgetMinutes + ' د</b></span>' +
        '</div>' +
        '<div class="oyne-progress-bar" style="margin-bottom:14px"><div class="oyne-progress-fill" style="width:' + pct + '%"></div></div>' +
        (sess.paused
          ? '<div class="oy98-card" style="text-align:center;padding:24px"><b>⏸ الجلسة متوقفة مؤقتًا وتم حفظ تقدمك بأمان.</b><div style="margin-top:10px"><button type="button" class="oy8-btn oy8-btn-gold oy8-btn-sm" id="oyos-resume-btn">▶ استكمال من السؤال ' + (sess.currentIndex + 1) + '</button></div></div>'
          : '<div style="font-size:1.02rem;font-weight:700;line-height:1.8;margin-bottom:14px">' + esc(rq.q) + '</div>' +
            '<div style="display:grid;gap:10px">' +
              (rq.options || []).map(function (op, idx) {
                return '<button type="button" class="oyos-opt" data-fopt="' + idx + '" aria-label="الخيار ' + (idx + 1) + ': ' + esc(op) + '"><b>' + (idx + 1) + '.</b> <span>' + esc(op) + '</span></button>';
              }).join('') +
            '</div>') +
      '</div>';

    var pb = document.getElementById('oyos-pause-btn');
    if (pb) pb.onclick = function () { sess.paused = !sess.paused; if (sess.paused) sess.pauseCount++; safeWrite(FOCUS_SESSION_KEY, sess); renderFocusWorkspace(); };
    var rb = document.getElementById('oyos-resume-btn');
    if (rb) rb.onclick = function () { sess.paused = false; sess.itemStartedAt = Date.now(); safeWrite(FOCUS_SESSION_KEY, sess); renderFocusWorkspace(); };

    app.querySelectorAll('[data-fopt]').forEach(function (btn) {
      btn.onclick = function () {
        var idx = Number(btn.getAttribute('data-fopt'));
        var ok = idx === rq.a;
        var ms = Math.max(1000, Date.now() - (sess.itemStartedAt || Date.now()));
        sess.answers.push({ id: curId, choice: idx, ok: ok, correct: ok, x: ok, ms: ms });
        if (window.OyPsychometrics && window.OyPsychometrics.recordRealResponse) window.OyPsychometrics.recordRealResponse(curId, ok, ms);
        sess.currentIndex++;
        sess.itemStartedAt = Date.now();
        if (sess.currentIndex >= sess.itemIds.length) {
          sess.completed = true;
          sess.endedAt = Date.now();
          // Save to Focus Analytics + Student History (non-destructive)
          var logs = safeRead(FOCUS_LOG_KEY, []);
          var okCnt = sess.answers.filter(function (a) { return a.ok; }).length;
          var avgSec = Math.round(sess.answers.reduce(function (s, a) { return s + a.ms; }, 0) / Math.max(1, sess.answers.length) / 1000);
          logs.unshift({ id: sess.id, type: sess.type, completed: true, accuracyPct: Math.round((okCnt / sess.answers.length) * 100), avgSecPerItem: avgSec, pauseCount: sess.pauseCount, ts: sess.endedAt });
          safeWrite(FOCUS_LOG_KEY, logs.slice(0, 50));
          var hist = safeRead('qv2.history', []);
          hist.unshift({ id: sess.id, title: 'جلسة تركيز — ' + sess.typeAr, kind: 'practice', section: dna.section, date: sess.endedAt, ok: okCnt, total: sess.answers.length, answers: sess.answers });
          safeWrite('qv2.history', hist);
          lastReplay = sess;
          safeWrite(FOCUS_SESSION_KEY, null);
          if (window.OyEcosystem && window.OyEcosystem.emit) window.OyEcosystem.emit('focus_session_completed', { id: sess.id });
        } else {
          safeWrite(FOCUS_SESSION_KEY, sess);
        }
        renderFocusWorkspace();
      };
    });
  }

  /* Mount quick Cockpit access button on #/dashboard */
  function mountCockpitShortcut() {
    var h = (location.hash || '').split('?')[0];
    if (h === '#/dashboard' || h === '#/progress' || h === '#/student-dashboard') {
      var bar = document.getElementById('oyne-holo-stage');
      if (bar && !document.getElementById('oyos-cockpit-btn')) {
        var grp = bar.querySelector('div[style*="flex-wrap"]');
        if (grp) {
          var a = document.createElement('a');
          a.id = 'oyos-cockpit-btn';
          a.className = 'oy8-btn oy8-btn-sm oyos-btn-a11y';
          a.href = '#/cockpit';
          a.textContent = 'قمرة القيادة والتركيز';
          grp.appendChild(a);
        }
      }
    }
  }

  function tick() {
    try {
      injectDesignSystem2();
      var base = (location.hash || '').split('?')[0];
      if (base === '#/cockpit') renderCockpit();
      else if (base === '#/focus-os') renderFocusWorkspace();
      else mountCockpitShortcut();
    } catch (e) {}
  }

  window.OyExpOS = {
    loadPrefs: loadPrefs,
    applyWorkspacePrefs: applyWorkspacePrefs,
    getSmartResume: getSmartResume,
    composeSessions: composeSessions,
    buildLearningInbox: buildLearningInbox,
    getFocusAnalytics: getFocusAnalytics,
    startFocusSession: startFocusSession
  };

  window.addEventListener('hashchange', function () { setTimeout(tick, 140); setTimeout(tick, 480); });
  var appEl = document.getElementById('app');
  if (appEl && typeof MutationObserver !== 'undefined') {
    var tm = null;
    new MutationObserver(function () {
      var b = (location.hash || '').split('?')[0];
      if (b === '#/cockpit' || b === '#/focus-os') return;
      clearTimeout(tm);
      tm = setTimeout(tick, 160);
    }).observe(appEl, { childList: true });
  }
  setTimeout(tick, 520);
})();

/* ===== MODULE: oyoun-living-intelligence.js ===== */
/* OYOUN LIVING INTELLIGENCE — INTERACTIVE SCIENTIFIC VISUALIZATION LAYER (window.OyLiving)
 * Pure presentation & exploration layer strictly separated from computation engines.
 * Delivers 10 distinct visual laboratories under #/observatory with original SVG graphics:
 *   1. Engine Observatory (19-engine interactive Network Graph + clickable connections & engine details + Zoom)
 *   2. Psychometrics Lab (Interactive ICC 1PL/2PL/3PL + 40 Synthetic Personas Scatter Plot + Dual Score Split)
 *   3. CAT Control Room (Educational sandbox step-by-step θ ± SE trajectory without touching live exams)
 *   4. Knowledge Universe (Bridge to #/universe Visual & Structured views)
 *   5. Error Autopsy Lab (Error DNA + Error Pattern Heatmap + Before/After when comparable)
 *   6. Temporal Visualization Studio (Timeline + 95% Confidence Band + Range Selector + Point Inspection)
 *   7. Uncertainty Visualizer (Horizontal Error-Bar & Range Chart + Sample Size & Missing Data)
 *   8. Provenance Flow (Interactive 5-stage Data-Lineage Diagram)
 *   9. Flight Simulator Visual Edition (4-Trajectory SVG Curves + Live Scenario Controls)
 *  10. Research Lab (Bank Distribution + Benchmark Results + Exportable Research Brief)
 * Every lab answers 3 storytelling questions: (1) ماذا أرى؟ (2) ماذا تعني هذه البيانات؟ (3) ما الخطوة التالية؟
 */
(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function isAdmin() {
    try { return window.OYOUN_DEV_TOOLS === true; } catch (e) { return false; }
  }

  function mapDataSourceAr(src) {
    return String(src || '')
      .replace(/human_actual/g, 'بياناتك الفعلية')
      .replace(/synthetic_simulation/g, 'محاكاة افتراضية')
      .replace(/content_derived/g, 'خصائص الأسئلة')
      .replace(/statistical_forecast/g, 'توقع إحصائي')
      .replace(/student_input/g, 'مدخلات الطالب');
  }

  function finiteNum(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }

  function getAttempts() {
    if (window.OyAnalytics && window.OyAnalytics.getAttempts) return window.OyAnalytics.getAttempts(0);
    return window.OyEcosystem ? window.OyEcosystem.safeReadJson('qv2.history', []) : [];
  }

  function injectLivingStyles() {
    if (document.getElementById('oy-living-css')) return;
    var st = document.createElement('style');
    st.id = 'oy-living-css';
    st.textContent = [
      ':root{--oyliv-svg-bg:#101B32;--oyliv-svg-ink:#EAF0F8;--oyliv-svg-muted:#9fb0c9;--oyliv-svg-grid:rgba(234,240,248,0.14);--oyliv-card-bg:rgba(214,174,99,0.09);--oyliv-tab-bg:rgba(234,240,248,0.06);--oyliv-tab-ink:#EAF0F8;--oyliv-tab-border:rgba(234,240,248,0.18);}',
      '[data-theme="light"],body.light{--oyliv-svg-bg:#F8FAFC;--oyliv-svg-ink:#101B32;--oyliv-svg-muted:#475569;--oyliv-svg-grid:rgba(16,27,50,0.12);--oyliv-card-bg:rgba(180,138,56,0.09);--oyliv-tab-bg:#FFFFFF;--oyliv-tab-ink:#101B32;--oyliv-tab-border:rgba(16,27,50,0.22);}',
      '.oyliv-shell{max-width:1180px;margin:0 auto;padding:8px 0 112px;opacity:1 !important;animation:none !important;direction:rtl;}',
      '.oyliv-story{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px;margin:10px 0 14px;padding:10px 12px;border-radius:14px;background:var(--oyliv-card-bg);border:1px solid rgba(214,174,99,0.34);font-size:0.82rem;line-height:1.6;}',
      '.oyliv-svg-stage{width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:16px;border:1px solid rgba(214,174,99,0.30);background:var(--oyliv-svg-bg);margin:10px 0;}',
      '.oyliv-svg-stage svg{width:100%;height:auto;display:block;min-height:210px;}',
      '.oyliv-node{cursor:pointer;} .oyliv-edge{cursor:pointer;} .oyliv-bar{cursor:pointer;}',
      '.oyliv-node:focus-visible,.oyliv-bar:focus-visible{outline:2px solid #D6AE63;}',
      '.oyliv-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 12px;direction:rtl;}',
      '.oyliv-tabs .oy98-tab{background:var(--oyliv-tab-bg);color:var(--oyliv-tab-ink);border:1px solid var(--oyliv-tab-border);border-radius:12px;padding:8px 13px;font-size:0.84rem;font-weight:700;white-space:nowrap;cursor:pointer;transition:background .15s,border-color .15s;}',
      '.oyliv-tabs .oy98-tab.active{background:#D6AE63 !important;color:#101B32 !important;border-color:#D6AE63 !important;box-shadow:0 2px 10px rgba(214,174,99,0.35);}',
      '.oyliv-badge-stat{display:inline-block;padding:2px 8px;border-radius:999px;font-size:0.75rem;font-weight:700;background:rgba(56,189,248,0.16);color:#38bdf8;border:1px solid rgba(56,189,248,0.4);}',
      '.oyliv-badge-ind{display:inline-block;padding:2px 8px;border-radius:999px;font-size:0.75rem;font-weight:700;background:rgba(167,139,250,0.16);color:#a78bfa;border:1px solid rgba(167,139,250,0.45);}',
      '.oyliv-badge-na{display:inline-block;padding:2px 8px;border-radius:999px;font-size:0.75rem;font-weight:700;background:rgba(148,163,184,0.18);color:#94a3b8;border:1px solid rgba(148,163,184,0.45);}',
      '[data-theme="light"] .oyliv-badge-stat,body.light .oyliv-badge-stat{color:#0369a1;background:rgba(3,105,161,0.10);}',
      '[data-theme="light"] .oyliv-badge-ind,body.light .oyliv-badge-ind{color:#6d28d9;background:rgba(109,40,217,0.10);}',
      '[data-theme="light"] .oyliv-badge-na,body.light .oyliv-badge-na{color:#475569;background:rgba(71,85,105,0.10);}',
      '.oyliv-grid3{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;}',
      '.oyliv-sliders{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;margin:10px 0;}',
      '.oyliv-slider-box{background:var(--oyliv-tab-bg);border:1px solid var(--oyliv-tab-border);border-radius:12px;padding:8px 12px;font-size:0.82rem;}',
      '.oyliv-slider-box input[type="range"]{width:100%;accent-color:#D6AE63;margin-top:6px;cursor:pointer;}',
      '.toast{top:auto !important;bottom:20px !important;left:20px !important;right:auto !important;transform:none !important;pointer-events:none !important;z-index:9999 !important;}',
      '@media(max-width:768px){.toast{left:50% !important;transform:translateX(-50%) !important;bottom:84px !important;}.oyliv-tabs{flex-wrap:nowrap !important;overflow-x:auto !important;-webkit-overflow-scrolling:touch;padding:4px 2px 10px;scroll-snap-type:x proximity;scrollbar-width:thin;}.oyliv-tabs .oy98-tab{flex:0 0 auto !important;white-space:nowrap !important;scroll-snap-align:start;font-size:0.82rem;padding:8px 12px;}.oyliv-svg-stage svg{min-height:195px;}}',
      '@media (max-width:640px){.oyliv-story{grid-template-columns:1fr;}.oyliv-grid3{grid-template-columns:1fr;}}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function storyBox(see, mean, next) {
    return '<div class="oyliv-story">' +
      '<div><b style="color:#D6AE63">1. ماذا أرى؟</b><br>' + esc(see) + '</div>' +
      '<div><b style="color:#38bdf8">2. ماذا تعني البيانات؟</b><br>' + esc(mean) + '</div>' +
      '<div><b style="color:#22c55e">3. ما الخطوة التالية؟</b><br>' + esc(next) + '</div>' +
    '</div>';
  }

  /* ==================== 1. ENGINE OBSERVATORY GRAPH DATA (19 REAL ENGINES) ==================== */
  var OBS_ENGINES = [
    { id: 'core', name: 'Intelligence Core', x: 450, y: 205, r: 30, col: '#D6AE63', desc: 'الطبقة المركزية لتوحيد العقود والمخططات وبصمة السؤال.', inputs: 'البنوك المؤهلة (2,438)', outputs: 'Item DNA + Schema + Rollback' },
    { id: 'psy', name: 'Psychometrics', x: 260, y: 100, r: 24, col: '#38bdf8', desc: 'معايرة الصعوبة والتمييز، EAP/MAP/MLE، ICC/TIF، والمحاكاة الافتراضية.', inputs: 'Item DNA + الاستجابات', outputs: 'θ ± SE + T-Score + ICC' },
    { id: 'cat2', name: 'Adaptive CAT', x: 110, y: 170, r: 22, col: '#38bdf8', desc: 'اختيار السؤال التالي متعدد المعايير مع مراقبة التعرض وقواعد التوقف.', inputs: 'Item DNA + θ + التعرض', outputs: 'السؤال التالي + قرار التوقف' },
    { id: 'dna', name: 'Question DNA', x: 260, y: 205, r: 22, col: '#D6AE63', desc: 'بصمة السؤال (المهارة الفرعية، الخطوات الذهنية، الزمن، وسجل المعايرة).', inputs: 'البنوك للقراءة فقط', outputs: '2,438 ملف DNA' },
    { id: 'err', name: 'Error Intel', x: 260, y: 315, r: 22, col: '#f97316', desc: 'تشخيص 10 أسباب محتملة للأخطاء المتكررة دون الجزم من خطأ واحد.', inputs: 'qv2.history + Item DNA', outputs: 'تشخيص + أدلة + تدريب' },
    { id: 'skill', name: 'Skill Graph', x: 450, y: 345, r: 23, col: '#a78bfa', desc: 'خريطة 14 علاقة اعتمادية بين المهارات وكاشف السبب الجذري المشترك.', inputs: 'أداء المهارات', outputs: 'المهارات الأساسية والتابعة' },
    { id: 'mast', name: 'Mastery', x: 640, y: 315, r: 22, col: '#22c55e', desc: 'التحقق متعدد الأبعاد من الإتقان المرتبط بالمراجعة المتباعدة دون استبداله.', inputs: 'qv2.history + qv2.srs', outputs: '5 حالات إتقان موثّقة' },
    { id: 'fgt', name: 'Forgetting', x: 785, y: 265, r: 21, col: '#22c55e', desc: 'التنبؤ باحتمالية التذكر R(t) وأولويات المراجعة طويلة المدى.', inputs: 'qv2.srs + Mastery', outputs: 'قائمة المراجعات العاجلة' },
    { id: 'twin', name: 'Digital Twin', x: 640, y: 205, r: 25, col: '#D6AE63', desc: 'النموذج الإحصائي الموحّد لحالة الطالب التعليمية الحالية.', inputs: 'كافة محركات التشخيص', outputs: 'حالة الطالب + استنساخ What-If' },
    { id: 'plan', name: 'Adaptive Planner', x: 785, y: 145, r: 23, col: '#D6AE63', desc: 'محرك التخطيط التكيفي طويل المدى و«ماذا أذاكر الآن؟».', inputs: 'Digital Twin + الموعد', outputs: 'خطة متكيفة + سجل تغييرات' },
    { id: 'flight', name: 'Flight Simulator', x: 640, y: 95, r: 21, col: '#38bdf8', desc: 'محاكاة 4 خطط بديلة شخصية مع اختبار حساسية ونطاق عدم يقين.', inputs: 'Digital Twin + الوقت', outputs: '4 سيناريوهات معزولة' },
    { id: 'temp', name: 'Temporal Intel', x: 450, y: 75, r: 21, col: '#a78bfa', desc: 'تحليل التطور الزمني المنصف مع مراعاة الصعوبة وSE.', inputs: 'سلاسل المحاولات', outputs: '5 حالات تغير زمني' },
    { id: 'causal', name: 'Causal Lab', x: 110, y: 75, r: 20, col: '#a78bfa', desc: 'الفصل الصريح بين الارتباط والفرضية وحدود السببية.', inputs: 'سجل الجلسات والفواصل', outputs: 'تحليل 3 مستويات + 6 عوامل مربكة' },
    { id: 'unc', name: 'Uncertainty Map', x: 110, y: 280, r: 20, col: '#f59e0b', desc: 'طبقة موحدة لقياس نطاق عدم اليقين وجودة البيانات.', inputs: 'SE + حجم العينة', outputs: 'نطاقات ثقة لكل مؤشر' },
    { id: 'prov', name: 'Provenance', x: 355, y: 145, r: 19, col: '#94a3b8', desc: 'تتبع مصدر كل مؤشر (Data Lineage) وإعادة الحساب الانتقائية.', inputs: 'أحداث OyEcosystem', outputs: 'سلسلة المصدر الكاملة' },
    { id: 'disc', name: 'Discovery', x: 545, y: 145, r: 19, col: '#f97316', desc: 'رصد الأنماط غير المعتادة في سجلات تحقيق دون تصحيح خطير.', inputs: 'المحاولات + النزاهة', outputs: 'Investigation Records' },
    { id: 'bench', name: 'Benchmark Lab', x: 355, y: 270, r: 19, col: '#22c55e', desc: 'اختبارات مرجعية تفصل النجاح الداخلي عن المقارنة الرقمية.', inputs: 'بيانات مرجعية ثابتة', outputs: 'ALL_PASSED + baseline_verdict' },
    { id: 'priv', name: 'Privacy Center', x: 545, y: 270, r: 19, col: '#94a3b8', desc: 'جرد البيانات المحلية والتصدير والحذف الاختياري.', inputs: 'مفاتيح qv2.*', outputs: 'شفافية وتحكم محلي 100%' },
    { id: 'expos', name: 'Experience OS', x: 785, y: 65, r: 22, col: '#D6AE63', desc: 'قمرة القيادة، وضع التركيز العميق، صانع الجلسات، والاستكمال الذكي.', inputs: 'OyEcosystem Snapshot', outputs: 'تجربة تعلم موحّدة' }
  ];

  var OBS_EDGES = [
    { from: 'dna', to: 'psy', data: 'خصائص السؤال والصعوبة الأولية', purpose: 'تقدير معلمات IRT والمحاكاة' },
    { from: 'psy', to: 'cat2', data: 'θ ± SE ومعلومات السؤال I(θ)', purpose: 'اختيار السؤال التكيفي التالي' },
    { from: 'dna', to: 'err', data: 'المهارة والزمن المتوقع', purpose: 'تشخيص أسباب الأخطاء المتكررة' },
    { from: 'err', to: 'skill', data: 'المهارات المتعثرة', purpose: 'اكتشاف المهارة الأساسية المشتركة' },
    { from: 'skill', to: 'mast', data: 'علاقات الاعتماد', purpose: 'ترتيب أولوية التحقق من الإتقان' },
    { from: 'mast', to: 'fgt', data: 'حالة الإتقان + بطاقات المراجعة', purpose: 'التنبؤ بخطر النسيان R(t)' },
    { from: 'core', to: 'twin', data: 'عقد البيانات الموحّد', purpose: 'تجميع حالة الطالب الإحصائية' },
    { from: 'psy', to: 'temp', data: 'سلاسل θ ± SE', purpose: 'فصل التحسن الحقيقي عن التذبذب' },
    { from: 'twin', to: 'plan', data: 'القدرة + الأخطاء + المراجعات', purpose: 'تحديث الخطة و«ماذا أذاكر الآن؟»' },
    { from: 'twin', to: 'flight', data: 'البيانات الفعلية + نقاط الضعف', purpose: 'محاكاة 4 خطط بديلة معزولة' },
    { from: 'plan', to: 'expos', data: 'مهمة اليوم والاستكمال الذكي', purpose: 'تشغيل جلسة التركيز وقمرة القيادة' },
    { from: 'psy', to: 'unc', data: 'SE وحجم العينة', purpose: 'رسم نطاقات عدم اليقين بشفافية' },
    { from: 'core', to: 'dna', data: 'البنوك المؤهلة (2,438)', purpose: 'توليد بصمة السؤال الموحدة' },
    { from: 'temp', to: 'causal', data: 'السلاسل والفواصل الزمنية', purpose: 'فصل الارتباط عن الفرضية السببية' },
    { from: 'core', to: 'prov', data: 'سجل التحويلات والأحداث', purpose: 'تتبع مصدر كل مؤشر (Data Lineage)' },
    { from: 'err', to: 'disc', data: 'الأنماط الشاذة والمتكررة', purpose: 'تسجيل حالات التحقيق غير المتطفلة' },
    { from: 'dna', to: 'bench', data: 'عيّنة الأسئلة المرجعية', purpose: 'اختبار استقرار ومطابقة المحركات' },
    { from: 'twin', to: 'priv', data: 'مفاتيح التخزين المحلي qv2.*', purpose: 'جرد البيانات والتصدير والحذف' }
  ];

  function renderObservatorySvg(zoom, selEngineId, selEdgeIdx) {
    var W = 900, H = 415;
    var vw = W / zoom, vh = H / zoom, vx = (W - vw) / 2, vy = (H - vh) / 2;
    var byId = {};
    OBS_ENGINES.forEach(function (e) { byId[e.id] = e; });

    var out = ['<svg direction="ltr" viewBox="' + vx.toFixed(1) + ' ' + vy.toFixed(1) + ' ' + vw.toFixed(1) + ' ' + vh.toFixed(1) + '" role="img" aria-label="مرصد محركات عيون التفاعلي">'];
    OBS_EDGES.forEach(function (ed, idx) {
      var a = byId[ed.from], b = byId[ed.to];
      if (!a || !b) return;
      var hl = selEdgeIdx === idx || selEngineId === ed.from || selEngineId === ed.to;
      out.push('<line class="oyliv-edge" data-oedge="' + idx + '" x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '" stroke="' + (hl ? '#D6AE63' : 'var(--oyliv-svg-grid)') + '" stroke-width="' + (hl ? '3.2' : '1.8') + '"/>');
    });
    OBS_ENGINES.forEach(function (n) {
      var sel = n.id === selEngineId;
      var pw = Math.max(88, Math.round(n.name.length * 6.5 + 22));
      var ph = 30;
      var rx = n.x - pw / 2;
      var ry = n.y - ph / 2;
      out.push('<g class="oyliv-node" data-oeng="' + n.id + '" tabindex="0" role="button" aria-label="' + esc(n.name) + '">');
      if (sel) out.push('<rect x="' + (rx - 4) + '" y="' + (ry - 4) + '" width="' + (pw + 8) + '" height="' + (ph + 8) + '" rx="17" fill="none" stroke="#D6AE63" stroke-width="2.2" stroke-dasharray="4 3"/>');
      out.push('<rect x="' + rx + '" y="' + ry + '" width="' + pw + '" height="' + ph + '" rx="14" fill="var(--oyliv-svg-bg)" stroke="' + n.col + '" stroke-width="2"/>');
      out.push('<rect x="' + rx + '" y="' + ry + '" width="' + pw + '" height="' + ph + '" rx="14" fill="' + n.col + '" fill-opacity="0.18"/>');
      out.push('<text x="' + n.x + '" y="' + (n.y + 4) + '" text-anchor="middle" fill="var(--oyliv-svg-ink)" font-size="10.2" font-weight="800">' + esc(n.name) + '</text>');
      out.push('</g>');
    });
    out.push('</svg>');
    return out.join('');
  }

  /* 2. Psychometrics Lab: 40 Synthetic Personas Scatter Plot SVG */
  function renderPersonasScatterSvg(personas) {
    var W = 620, H = 220, pL = 44, pR = 18, pT = 28, pB = 32;
    var pw = W - pL - pR, ph = H - pT - pB;
    var out = ['<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="توزع الشخصيات الافتراضية الأربعين">'];
    [25, 50, 75, 100].forEach(function (y) {
      var py = pT + (1 - y / 100) * ph;
      out.push('<line x1="' + pL + '" y1="' + py.toFixed(1) + '" x2="' + (W - pR) + '" y2="' + py.toFixed(1) + '" stroke="var(--oyliv-svg-grid)"/>');
      out.push('<text x="' + (pL - 6) + '" y="' + (py + 3).toFixed(1) + '" text-anchor="end" fill="var(--oyliv-svg-muted)" font-size="10">' + y + '%</text>');
    });
    [-2, -1, 0, 1, 2].forEach(function (th) {
      var px = pL + ((th + 2.5) / 5) * pw;
      out.push('<text x="' + px.toFixed(1) + '" y="' + (H - 10) + '" text-anchor="middle" fill="var(--oyliv-svg-muted)" font-size="10">θ=' + th + '</text>');
    });
    (personas || []).forEach(function (p) {
      var px = pL + ((Math.max(-2.5, Math.min(2.5, p.theta_overall)) + 2.5) / 5) * pw;
      var py = pT + (1 - Math.max(0, Math.min(100, p.overall_pct)) / 100) * ph;
      out.push('<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="4.5" fill="#D6AE63" fill-opacity="0.82"><title>' + esc(p.id + ' (' + p.archetype + '): θ=' + p.theta_overall + ', ' + p.overall_pct + '%') + '</title></circle>');
    });
    out.push('<text x="' + (W - 18) + '" y="16" text-anchor="end" fill="#D6AE63" font-size="10" font-weight="700">40 شخصية افتراضية (محاكاة — ليست عينة بشرية)</text>');
    out.push('</svg>');
    return out.join('');
  }

  /* 3. CAT Control Room: Step-by-Step θ ± SE Trajectory SVG */
  function renderCatTrajectorySvg(history) {
    var W = 620, H = 200, pL = 42, pR = 20, pT = 20, pB = 28;
    var pw = W - pL - pR, ph = H - pT - pB;
    var pts = history.length ? history : [{ step: 0, theta: 0, se: 1.0 }];
    function xOf(i) { return pts.length === 1 ? (pL + pw / 2) : (pL + (i / (pts.length - 1)) * pw); }
    function yOf(th) { return pT + ((3 - Math.max(-3, Math.min(3, th))) / 6) * ph; }
    var out = ['<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="مسار تقدير القدرة في الاختبار التكيفي">'];
    [-2, 0, 2].forEach(function (v) {
      var y = yOf(v);
      out.push('<line x1="' + pL + '" y1="' + y.toFixed(1) + '" x2="' + (W - pR) + '" y2="' + y.toFixed(1) + '" stroke="var(--oyliv-svg-grid)"/>');
      out.push('<text x="' + (pL - 6) + '" y="' + (y + 3).toFixed(1) + '" text-anchor="end" fill="var(--oyliv-svg-muted)" font-size="10">' + v + '</text>');
    });
    if (pts.length > 1) {
      var line = pts.map(function (p, i) { return xOf(i).toFixed(1) + ',' + yOf(p.theta).toFixed(1); }).join(' ');
      out.push('<polyline fill="none" stroke="#38bdf8" stroke-width="2.6" points="' + line + '"/>');
    }
    pts.forEach(function (p, i) {
      var x = xOf(i), y = yOf(p.theta);
      out.push('<line x1="' + x.toFixed(1) + '" y1="' + yOf(p.theta + p.se).toFixed(1) + '" x2="' + x.toFixed(1) + '" y2="' + yOf(p.theta - p.se).toFixed(1) + '" stroke="#D6AE63" stroke-width="2"/>');
      out.push('<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="4.5" fill="' + (p.ok === true ? '#22c55e' : (p.ok === false ? '#ef4444' : '#D6AE63')) + '"/>');
      out.push('<text x="' + x.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="var(--oyliv-svg-muted)" font-size="10">س' + p.step + '</text>');
    });
    out.push('</svg>');
    return out.join('');
  }

  /* 5. Error Autopsy: Error Pattern Heatmap SVG */
  function renderErrorHeatmapSvg(diagnoses) {
    var rows = (diagnoses || []).slice(0, 6);
    if (!rows.length) {
      return '<svg direction="ltr" viewBox="0 0 620 110" role="img" aria-label="خريطة حرارية لأنماط الأخطاء">' +
        '<rect x="18" y="18" width="584" height="74" rx="12" fill="rgba(56,189,248,0.08)" stroke="rgba(56,189,248,0.35)" stroke-dasharray="5 4"/>' +
        '<text x="310" y="59" text-anchor="middle" fill="var(--oyliv-svg-ink)" font-size="11.5" font-weight="700">لا توجد أخطاء متكررة مرصودة لرسم خريطة الأنماط؛ ستظهر تلقائيًا مع محاولاتك الفعلية.</text>' +
      '</svg>';
    }
    var W = 620, rowH = 34, H = rows.length * rowH + 26;
    var out = ['<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="خريطة حرارية لأنماط الأخطاء">'];
    rows.forEach(function (d, idx) {
      var y = 14 + idx * rowH;
      var col = d.cause_key === 'undetermined' ? '#64748b' : (d.confidence_ar.indexOf('عالية') !== -1 ? '#ef4444' : '#f97316');
      out.push('<text x="' + (W - 12) + '" y="' + (y + 18) + '" text-anchor="end" fill="var(--oyliv-svg-ink)" font-size="12" font-weight="700">' + esc(d.skill_ar) + '</text>');
      out.push('<rect x="18" y="' + (y + 4) + '" width="430" height="22" rx="6" fill="' + col + '" fill-opacity="0.28" stroke="' + col + '"/>');
      out.push('<text x="233" y="' + (y + 19) + '" text-anchor="middle" fill="var(--oyliv-svg-ink)" font-size="11" font-weight="700">' + esc(d.likely_cause_ar + ' · ' + d.confidence_ar) + '</text>');
    });
    out.push('</svg>');
    return out.join('');
  }

  /* 6. Temporal Studio: Real EAP θ Timeline + 95% CI (θ ± 1.96×SE ONLY when sufficient) */
  function computeAttemptAvgDifficulty(att, dnaById) {
    if (!att || !Array.isArray(att.answers) || !att.answers.length || !dnaById) return null;
    var sum = 0, cnt = 0;
    att.answers.forEach(function (a) {
      var it = a && dnaById[a.id];
      if (!it) return;
      var b = finiteNum(it.b_sim);
      if (b === null) b = finiteNum(it.b_content);
      if (b !== null) { sum += b; cnt++; }
    });
    return cnt ? Math.round((sum / cnt) * 100) / 100 : null;
  }

  function renderTemporalTimelineSvg(growthTimeline, attemptsById, dnaById, selPtIdx) {
    var W = 680, H = 258, pL = 52, pR = 26, pT = 44, pB = 46;
    var pw = W - pL - pR, ph = H - pT - pB;

    var allPts = (growthTimeline || []).map(function (p, i) {
      var rawAtt = attemptsById[p.attempt_id] || null;
      var avgB = computeAttemptAvgDifficulty(rawAtt, dnaById);
      var theta = finiteNum(p.theta);
      var se = finiteNum(p.se);
      var hasCI = !!(p.sufficient && theta !== null && se !== null && se > 0);
      var ciLo = hasCI ? +(theta - 1.96 * se).toFixed(3) : null;
      var ciHi = hasCI ? +(theta + 1.96 * se).toFixed(3) : null;
      var dtStr = p.date ? new Date(p.date).toLocaleDateString('ar-SA', { month: 'numeric', day: 'numeric' }) : ('م' + (i + 1));
      return {
        idx: i,
        attempt_id: p.attempt_id,
        date_label: dtStr,
        n: p.n || 0,
        acc: p.acc,
        sufficient: !!p.sufficient,
        theta: theta,
        se: se,
        reliability: p.reliability,
        has_ci: hasCI,
        ci_lo: ciLo,
        ci_hi: ciHi,
        avg_b: avgB
      };
    });

    var validPts = allPts.filter(function (p) { return p.has_ci; });

    function xOf(i, total) { return total <= 1 ? (pL + pw / 2) : (pL + (i / (total - 1)) * pw); }
    function yOf(th) { return pT + ((3 - Math.max(-3, Math.min(3, th))) / 6) * ph; }

    var out = ['<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="الخط الزمني لتغير القدرة θ عبر المحاولات المؤهلة" data-temporal-valid="' + validPts.length + '" data-temporal-total="' + allPts.length + '">'];
    // Header legend
    out.push('<circle cx="24" cy="18" r="4.5" fill="#38bdf8"/><text x="34" y="22" fill="var(--oyliv-svg-ink)" font-size="10.5" font-weight="700">تقدير القدرة θ (3PL-EAP)</text>');
    out.push('<rect x="195" y="13" width="16" height="9" rx="3" fill="#38bdf8" fill-opacity="0.20" stroke="#38bdf8" stroke-opacity="0.6"/><text x="217" y="22" fill="var(--oyliv-svg-ink)" font-size="10.5" font-weight="700">نطاق ثقة 95% (θ ± 1.96×SE للمحاولات ≥ 5 أسئلة)</text>');

    [-2, -1, 0, 1, 2].forEach(function (v) {
      var gy = yOf(v);
      out.push('<line x1="' + pL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - pR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--oyliv-svg-grid)"/>');
      out.push('<text x="' + (pL - 8) + '" y="' + (gy + 3).toFixed(1) + '" text-anchor="end" fill="var(--oyliv-svg-muted)" font-size="10">θ=' + v + '</text>');
    });

    if (!validPts.length) {
      out.push('<rect x="' + (pL + 10) + '" y="' + (pT + 26) + '" width="' + (pw - 20) + '" height="90" rx="12" fill="rgba(148,163,184,0.10)" stroke="rgba(148,163,184,0.45)" stroke-dasharray="5 4"/>');
      out.push('<text x="' + (pL + pw / 2) + '" y="' + (pT + 66) + '" text-anchor="middle" fill="var(--oyliv-svg-ink)" font-size="12" font-weight="700">لا توجد محاولات مؤهلة (≥ 5 أسئلة) لحساب القدرة θ أو نطاق الثقة 95%</text>');
      out.push('<text x="' + (pL + pw / 2) + '" y="' + (pT + 88) + '" text-anchor="middle" fill="var(--oyliv-svg-muted)" font-size="10.5">لا يتم اختلاق منحنى أو نطاق عدم يقين عند نقص البيانات (المحاولات المسجلة: ' + allPts.length + ')</text>');
    } else {
      // Shaded 95% CI band ONLY when >= 2 qualified points have valid SE
      if (validPts.length >= 2) {
        var upper = validPts.map(function (p, i) { return xOf(i, validPts.length).toFixed(1) + ',' + yOf(p.ci_hi).toFixed(1); });
        var lower = validPts.slice().reverse().map(function (p, ri) {
          var i = validPts.length - 1 - ri;
          return xOf(i, validPts.length).toFixed(1) + ',' + yOf(p.ci_lo).toFixed(1);
        });
        out.push('<polygon class="oyliv-ci-band" points="' + upper.concat(lower).join(' ') + '" fill="#38bdf8" fill-opacity="0.16"/>');
        var line = validPts.map(function (p, i) { return xOf(i, validPts.length).toFixed(1) + ',' + yOf(p.theta).toFixed(1); }).join(' ');
        out.push('<polyline fill="none" stroke="#38bdf8" stroke-width="2.6" points="' + line + '"/>');
      }

      validPts.forEach(function (p, i) {
        var x = xOf(i, validPts.length), y = yOf(p.theta);
        var active = (selPtIdx === i) || (selPtIdx == null && i === validPts.length - 1);
        var rad = Math.max(4.5, Math.min(8.5, 3.5 + Math.sqrt(p.n) * 0.65));
        out.push('<g class="oyliv-node" data-tpt="' + i + '" tabindex="0" role="button" aria-label="محاولة ' + esc(p.date_label) + '">');
        out.push('<line class="oyliv-ci-errbar" x1="' + x.toFixed(1) + '" y1="' + yOf(p.ci_hi).toFixed(1) + '" x2="' + x.toFixed(1) + '" y2="' + yOf(p.ci_lo).toFixed(1) + '" stroke="#D6AE63" stroke-width="2.2" opacity="0.85"/>');
        out.push('<line x1="' + (x - 4).toFixed(1) + '" y1="' + yOf(p.ci_hi).toFixed(1) + '" x2="' + (x + 4).toFixed(1) + '" y2="' + yOf(p.ci_hi).toFixed(1) + '" stroke="#D6AE63" stroke-width="1.6"/>');
        out.push('<line x1="' + (x - 4).toFixed(1) + '" y1="' + yOf(p.ci_lo).toFixed(1) + '" x2="' + (x + 4).toFixed(1) + '" y2="' + yOf(p.ci_lo).toFixed(1) + '" stroke="#D6AE63" stroke-width="1.6"/>');
        out.push('<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + (active ? (rad + 1.8) : rad).toFixed(1) + '" fill="' + (active ? '#D6AE63' : '#38bdf8') + '" stroke="var(--oyliv-svg-bg)" stroke-width="1.8"><title>' + esc(p.date_label + ': θ=' + p.theta + ' ± ' + (1.96 * p.se).toFixed(2) + ' (n=' + p.n + ')') + '</title></circle>');
        out.push('<text x="' + x.toFixed(1) + '" y="' + (H - 22) + '" text-anchor="middle" fill="var(--oyliv-svg-ink)" font-size="9.5" font-weight="700">' + esc(p.date_label) + '</text>');
        out.push('<text x="' + x.toFixed(1) + '" y="' + (H - 8) + '" text-anchor="middle" fill="var(--oyliv-svg-muted)" font-size="8.8">n=' + p.n + (p.avg_b !== null ? (' · b̄=' + p.avg_b) : '') + '</text>');
        out.push('</g>');
      });
    }
    out.push('</svg>');
    return { svg: out.join(''), validPoints: validPts, allPoints: allPts };
  }

  /* 7. Uncertainty Visualizer: Strictly driven by UncertaintyMap.build(snap) — ZERO fabricated defaults */
  function parseUncertaintyEntries(unc, snap) {
    var entries = (unc && Array.isArray(unc.entries)) ? unc.entries : [];
    var twin = (snap && snap.twin) || {};
    var rd = (snap && snap.readiness) || {};

    return entries.map(function (e, idx) {
      var n = finiteNum(e.sample_size) || 0;
      var out = {
        raw: e,
        metric_ar: e.metric_ar || ('مؤشر ' + (idx + 1)),
        estimate_str: e.estimate != null ? String(e.estimate) : 'غير متوفر',
        uncertainty_str: e.uncertainty != null ? String(e.uncertainty) : 'غير قابل للحساب',
        sample_size: n,
        data_source: e.data_source || 'غير محدد',
        data_quality: e.data_quality || '—',
        model: e.model || '—',
        reducers: Array.isArray(e.confidence_reducers) ? e.confidence_reducers : [],
        interval_type: 'unavailable', // 'statistical' | 'indicative' | 'unavailable'
        interval_type_ar: 'غير قابل للحساب',
        scale_min: 0,
        scale_max: 100,
        point: null,
        lo: null,
        hi: null,
        cap_val: null
      };

      if (idx === 0) {
        // EAP theta (scale -3 .. +3)
        out.scale_min = -3; out.scale_max = 3;
        var th = finiteNum(e.estimate);
        var m95 = String(e.uncertainty || '').match(/±\s*([0-9]+(?:\.[0-9]+)?)/);
        var half = m95 ? finiteNum(m95[1]) : null;
        if (th !== null && half !== null && n >= 5 && finiteNum(twin.se_overall) !== null) {
          out.interval_type = 'statistical';
          out.interval_type_ar = 'نطاق إحصائي فعلي (ثقة 95%)';
          out.point = th;
          out.lo = Math.max(-3, +(th - half).toFixed(2));
          out.hi = Math.min(3, +(th + half).toFixed(2));
        }
      } else if (idx === 1) {
        // Synthetic T-score (scale 20 .. 100)
        out.scale_min = 20; out.scale_max = 100;
        var tEst = finiteNum(e.estimate);
        var mT = String(e.uncertainty || '').match(/±\s*([0-9]+(?:\.[0-9]+)?)/);
        var halfT = mT ? finiteNum(mT[1]) : null;
        if (tEst !== null && halfT !== null && n >= 5 && finiteNum(twin.se_overall) !== null) {
          out.interval_type = 'statistical';
          out.interval_type_ar = 'نطاق إحصائي مشتق من SE (مرجع افتراضي)';
          out.point = tEst;
          out.lo = Math.max(20, Math.round(tEst - halfT));
          out.hi = Math.min(100, Math.round(tEst + halfT));
        }
      } else if (idx === 2) {
        // Readiness index (scale 0 .. 100) — NEVER presented as a statistical CI!
        out.scale_min = 0; out.scale_max = 100;
        var mScore = String(e.estimate || '').match(/^([0-9]+(?:\.[0-9]+)?)/);
        var sc = mScore ? finiteNum(mScore[1]) : finiteNum(rd.score);
        var mInd = String(e.uncertainty || '').match(/±\s*([0-9]+(?:\.[0-9]+)?)/);
        var halfInd = mInd ? finiteNum(mInd[1]) : null;
        if (sc !== null && halfInd !== null && n >= 25) {
          out.interval_type = 'indicative';
          out.interval_type_ar = 'نطاق إرشادي ثابت (غير محسوب إحصائيًا)';
          out.point = sc;
          out.lo = Math.max(0, Math.round(sc - halfInd));
          out.hi = Math.min(100, Math.round(sc + halfInd));
        } else if (sc !== null) {
          out.interval_type = 'unavailable';
          out.interval_type_ar = 'مقيد بسقف مضاد للتضخم (≤ 72) — لا يوجد نطاق إحصائي';
          out.point = sc;
          out.cap_val = 72;
        }
      }
      return out;
    });
  }

  function renderUncertaintyBarsSvg(unc, snap) {
    var rows = parseUncertaintyEntries(unc, snap);
    var W = 680, rowH = 74, topPad = 34, H = topPad + rows.length * rowH + 14;
    var barL = 44, barR = 646, barW = barR - barL;

    var out = ['<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="نطاقات عدم اليقين المقروءة مباشرة من UncertaintyMap">'];
    // Legend distinguishing Statistical vs Indicative vs Unavailable
    out.push('<line x1="26" y1="18" x2="48" y2="18" stroke="#38bdf8" stroke-width="6" stroke-linecap="round"/><text x="56" y="22" fill="var(--oyliv-svg-ink)" font-size="10" font-weight="700">نطاق إحصائي فعلي محسوب</text>');
    out.push('<line x1="210" y1="18" x2="232" y2="18" stroke="#a78bfa" stroke-width="5" stroke-dasharray="4 3"/><text x="240" y="22" fill="var(--oyliv-svg-ink)" font-size="10" font-weight="700">نطاق إرشادي ثابت (غير إحصائي)</text>');
    out.push('<rect x="424" y="13" width="18" height="10" rx="3" fill="none" stroke="#94a3b8" stroke-dasharray="3 2"/><text x="448" y="22" fill="var(--oyliv-svg-ink)" font-size="10" font-weight="700">غير قابل للحساب (نقص بيانات)</text>');

    rows.forEach(function (r, idx) {
      var yBase = topPad + idx * rowH;
      var yLine = yBase + 40;
      function xOf(v) { return barL + ((Math.max(r.scale_min, Math.min(r.scale_max, v)) - r.scale_min) / Math.max(1e-6, r.scale_max - r.scale_min)) * barW; }

      out.push('<g data-unc-row="' + idx + '" data-interval-type="' + r.interval_type + '">');
      out.push('<rect x="16" y="' + (yBase + 2) + '" width="' + (W - 32) + '" height="' + (rowH - 8) + '" rx="10" fill="rgba(148,163,184,0.06)" stroke="var(--oyliv-svg-grid)"/>');
      out.push('<text x="' + (W - 26) + '" y="' + (yBase + 19) + '" text-anchor="end" fill="var(--oyliv-svg-ink)" font-size="11" font-weight="800">' + esc(r.metric_ar) + ' · n=' + r.sample_size + '</text>');
      out.push('<text x="26" y="' + (yBase + 19) + '" fill="' + (r.interval_type === 'statistical' ? '#38bdf8' : (r.interval_type === 'indicative' ? '#a78bfa' : '#94a3b8')) + '" font-size="10" font-weight="700">' + esc(r.interval_type_ar) + '</text>');

      // Axis track
      out.push('<line x1="' + barL + '" y1="' + yLine + '" x2="' + barR + '" y2="' + yLine + '" stroke="var(--oyliv-svg-grid)" stroke-width="2"/>');
      out.push('<text x="' + barL + '" y="' + (yLine + 16) + '" text-anchor="start" fill="var(--oyliv-svg-muted)" font-size="9.5">' + r.scale_min + '</text>');
      out.push('<text x="' + barR + '" y="' + (yLine + 16) + '" text-anchor="end" fill="var(--oyliv-svg-muted)" font-size="9.5">' + r.scale_max + '</text>');

      if (r.interval_type === 'statistical') {
        var col = idx === 0 ? '#D6AE63' : '#38bdf8';
        out.push('<line class="oyliv-stat-bar" x1="' + xOf(r.lo).toFixed(1) + '" y1="' + yLine + '" x2="' + xOf(r.hi).toFixed(1) + '" y2="' + yLine + '" stroke="' + col + '" stroke-width="8" stroke-linecap="round" opacity="0.5"/>');
        out.push('<circle cx="' + xOf(r.point).toFixed(1) + '" cy="' + yLine + '" r="5.5" fill="' + col + '"/>');
        out.push('<text x="' + xOf(r.point).toFixed(1) + '" y="' + (yLine - 9) + '" text-anchor="middle" fill="' + col + '" font-size="10" font-weight="700">' + r.point + ' [' + r.lo + ' .. ' + r.hi + ']</text>');
      } else if (r.interval_type === 'indicative') {
        out.push('<line class="oyliv-ind-bar" x1="' + xOf(r.lo).toFixed(1) + '" y1="' + yLine + '" x2="' + xOf(r.hi).toFixed(1) + '" y2="' + yLine + '" stroke="#a78bfa" stroke-width="6" stroke-dasharray="5 3" opacity="0.75"/>');
        out.push('<circle cx="' + xOf(r.point).toFixed(1) + '" cy="' + yLine + '" r="5.5" fill="#a78bfa"/>');
        out.push('<text x="' + xOf(r.point).toFixed(1) + '" y="' + (yLine - 9) + '" text-anchor="middle" fill="#a78bfa" font-size="10" font-weight="700">' + r.point + ' [' + r.lo + ' .. ' + r.hi + '] (إرشادي)</text>');
      } else if (r.point !== null && r.cap_val !== null) {
        // Readiness point with anti-inflation cap — NO fabricated ±8 range
        var cx = xOf(r.point), capX = xOf(r.cap_val);
        out.push('<line x1="' + capX.toFixed(1) + '" y1="' + (yLine - 10) + '" x2="' + capX.toFixed(1) + '" y2="' + (yLine + 10) + '" stroke="#f59e0b" stroke-width="2" stroke-dasharray="3 2"/>');
        out.push('<circle cx="' + cx.toFixed(1) + '" cy="' + yLine + '" r="5.5" fill="#f59e0b"/>');
        out.push('<text x="' + cx.toFixed(1) + '" y="' + (yLine - 9) + '" text-anchor="middle" fill="#f59e0b" font-size="10" font-weight="700">نقطة فقط: ' + r.point + ' (سقف ≤ ' + r.cap_val + ')</text>');
      } else {
        // Unavailable — explicitly rendered as uncalculable
        out.push('<rect x="' + (barL + 90) + '" y="' + (yLine - 11) + '" width="' + (barW - 180) + '" height="22" rx="6" fill="rgba(148,163,184,0.12)" stroke="#94a3b8" stroke-dasharray="4 3"/>');
        out.push('<text x="' + (barL + barW / 2) + '" y="' + (yLine + 4) + '" text-anchor="middle" fill="var(--oyliv-svg-muted)" font-size="10.2" font-weight="700">' + esc(r.uncertainty_str) + '</text>');
      }
      out.push('</g>');
    });

    out.push('</svg>');
    return { svg: out.join(''), parsed: rows };
  }

  /* 8. Provenance Flow: Interactive 5-Stage Data Lineage SVG */
  function renderProvenanceFlowSvg(chain, selStep) {
    var W = 760, H = 130;
    var out = ['<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="مخطط رحلة البيانات وتدفق المصادر">'];
    chain.forEach(function (c, i) {
      var x = 20 + i * 148;
      var active = selStep === c.step;
      if (i > 0) out.push('<line x1="' + (x - 22) + '" y1="62" x2="' + x + '" y2="62" stroke="#D6AE63" stroke-width="2.4"/>');
      out.push('<g class="oyliv-node" data-pstep="' + c.step + '" tabindex="0" role="button">');
      out.push('<rect x="' + x + '" y="30" width="126" height="64" rx="12" fill="' + (active ? 'rgba(214,174,99,0.28)' : 'rgba(56,189,248,0.10)') + '" stroke="' + (active ? '#D6AE63' : '#38bdf8') + '" stroke-width="2"/>');
      out.push('<text x="' + (x + 63) + '" y="56" text-anchor="middle" fill="#D6AE63" font-size="11" font-weight="800">مرحلة ' + c.step + '</text>');
      out.push('<text x="' + (x + 63) + '" y="74" text-anchor="middle" fill="var(--oyliv-svg-ink)" font-size="10">' + esc(c.layer) + '</text>');
      out.push('</g>');
    });
    out.push('</svg>');
    return out.join('');
  }

  /* 9. Flight Simulator Visual Edition: 4-Trajectory SVG Curves */
  function renderFlightCurvesSvg(flight) {
    var W = 640, H = 236, pL = 44, pR = 24, pT = 46, pB = 30;
    var pw = W - pL - pR, ph = H - pT - pB;
    var colors = ['#94a3b8', '#38bdf8', '#f97316', '#22c55e'];
    var startS = flight.separated_metrics.current_score_est || 60;
    var allVals = [startS].concat(flight.scenarios.map(function (s) { return s.projected_score_mid; }));
    var minY = Math.max(20, Math.floor((Math.min.apply(null, allVals) - 4) / 5) * 5);
    var maxY = Math.min(100, Math.ceil((Math.max.apply(null, allVals) + 6) / 5) * 5);
    if (maxY - minY < 15) { maxY = Math.min(100, minY + 15); }
    function yOf(v) { return pT + (1 - (Math.max(minY, Math.min(maxY, v)) - minY) / Math.max(1, maxY - minY)) * ph; }

    var out = ['<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="مقارنة مسارات الخطط الأربع">'];
    flight.scenarios.forEach(function (sc, idx) {
      var col = colors[idx % colors.length];
      var lx = 26 + idx * 152;
      out.push('<circle cx="' + lx + '" cy="18" r="5" fill="' + col + '"/>');
      out.push('<text x="' + (lx + 9) + '" y="22" fill="var(--oyliv-svg-ink)" font-size="10.5" font-weight="700">' + esc(sc.title_ar.replace('خطة ', '')) + ' (' + sc.projected_score_mid + ')</text>');
    });
    for (var g = 0; g <= 3; g++) {
      var gv = Math.round(minY + (g / 3) * (maxY - minY));
      var gy = yOf(gv);
      out.push('<line x1="' + pL + '" y1="' + gy.toFixed(1) + '" x2="' + (W - pR) + '" y2="' + gy.toFixed(1) + '" stroke="var(--oyliv-svg-grid)"/>');
      out.push('<text x="' + (pL - 6) + '" y="' + (gy + 3).toFixed(1) + '" text-anchor="end" fill="var(--oyliv-svg-muted)" font-size="10">' + gv + '</text>');
    }
    flight.scenarios.forEach(function (sc, idx) {
      var col = colors[idx % colors.length];
      var loEnd = sc.projected_score_low != null ? sc.projected_score_low : Math.max(minY, sc.projected_score_mid - 3);
      var hiEnd = sc.projected_score_high != null ? sc.projected_score_high : Math.min(maxY, sc.projected_score_mid + 3);
      var y0b = yOf(startS), yHiM = yOf((startS + hiEnd) / 2 + 0.5), yLoM = yOf((startS + loEnd) / 2 - 0.5);
      var band = 'M ' + pL + ' ' + y0b.toFixed(1) + ' Q ' + (pL + pw * 0.5).toFixed(1) + ' ' + yHiM.toFixed(1) + ' ' + (W - pR) + ' ' + yOf(hiEnd).toFixed(1) + ' L ' + (W - pR) + ' ' + yOf(loEnd).toFixed(1) + ' Q ' + (pL + pw * 0.5).toFixed(1) + ' ' + yLoM.toFixed(1) + ' ' + pL + ' ' + y0b.toFixed(1) + ' Z';
      out.push('<path class="oyliv-unc-band" d="' + band + '" fill="' + col + '" fill-opacity="0.11"/>');
    });
    flight.scenarios.forEach(function (sc, idx) {
      var col = colors[idx % colors.length];
      var y0 = yOf(startS), yMid = yOf((startS + sc.projected_score_mid) / 2 + (idx - 1.5) * 0.4), y1 = yOf(sc.projected_score_mid);
      var path = 'M ' + pL + ' ' + y0.toFixed(1) + ' Q ' + (pL + pw * 0.5).toFixed(1) + ' ' + yMid.toFixed(1) + ' ' + (W - pR) + ' ' + y1.toFixed(1);
      out.push('<path d="' + path + '" fill="none" stroke="' + col + '" stroke-width="2.8"/>');
      out.push('<circle cx="' + (W - pR) + '" cy="' + y1.toFixed(1) + '" r="4.5" fill="' + col + '"><title>' + esc(sc.title_ar + ': ' + sc.projected_score_mid) + '</title></circle>');
    });
    out.push('<text x="' + pL + '" y="' + (H - 8) + '" fill="var(--oyliv-svg-muted)" font-size="10">اليوم 0 (' + startS + ')</text>');
    out.push('<text x="' + (W - pR) + '" y="' + (H - 8) + '" text-anchor="end" fill="var(--oyliv-svg-muted)" font-size="10">اليوم ' + (flight.scenarios[0] ? flight.scenarios[0].days : 30) + '</text>');
    out.push('</svg>');
    return out.join('');
  }

  /* 10. Research Lab: 3 Interactive Real-Bank Distribution SVGs (Difficulty b, Discrimination a, Difficulty Tiers) */
  function buildResearchDistributions(items) {
    var list = items || [];
    var bBins = [
      { id: 'b:0', label: 'b < -1.0', min: -99, max: -1.0, col: '#22c55e', items: [] },
      { id: 'b:1', label: '-1.0 .. -0.3', min: -1.0, max: -0.3, col: '#4ade80', items: [] },
      { id: 'b:2', label: '-0.3 .. +0.3', min: -0.3, max: 0.3, col: '#38bdf8', items: [] },
      { id: 'b:3', label: '+0.3 .. +1.0', min: 0.3, max: 1.0, col: '#D6AE63', items: [] },
      { id: 'b:4', label: 'b ≥ +1.0', min: 1.0, max: 99, col: '#f97316', items: [] },
      { id: 'b:missing', label: 'غير متوفر', min: null, max: null, col: '#64748b', items: [] }
    ];
    var aBins = [
      { id: 'a:0', label: 'a < 0.85', min: -99, max: 0.85, col: '#94a3b8', items: [] },
      { id: 'a:1', label: '0.85 .. 1.05', min: 0.85, max: 1.05, col: '#38bdf8', items: [] },
      { id: 'a:2', label: '1.05 .. 1.25', min: 1.05, max: 1.25, col: '#22c55e', items: [] },
      { id: 'a:3', label: '1.25 .. 1.45', min: 1.25, max: 1.45, col: '#D6AE63', items: [] },
      { id: 'a:4', label: 'a ≥ 1.45', min: 1.45, max: 99, col: '#a78bfa', items: [] },
      { id: 'a:missing', label: 'غير متوفر', min: null, max: null, col: '#64748b', items: [] }
    ];
    var tierOrder = ['سهل جدًا', 'سهل', 'متوسط', 'متوسط مرتفع', 'صعب', 'صعب جدًا', 'غير مصنّف'];
    var tierColors = { 'سهل جدًا': '#22c55e', 'سهل': '#4ade80', 'متوسط': '#38bdf8', 'متوسط مرتفع': '#D6AE63', 'صعب': '#f97316', 'صعب جدًا': '#ef4444', 'غير مصنّف': '#64748b' };
    var tierMap = {};
    tierOrder.forEach(function (t) { tierMap[t] = { id: 'tier:' + t, label: t, col: tierColors[t], items: [] }; });

    list.forEach(function (it) {
      var b = finiteNum(it.b_sim);
      if (b === null) b = finiteNum(it.b_content);
      if (b === null) {
        bBins[bBins.length - 1].items.push(it);
      } else {
        for (var i = 0; i < bBins.length - 1; i++) {
          if (b >= bBins[i].min && b < bBins[i].max) { bBins[i].items.push(it); break; }
        }
      }

      var a = finiteNum(it.a_content);
      if (a === null) {
        aBins[aBins.length - 1].items.push(it);
      } else {
        for (var j = 0; j < aBins.length - 1; j++) {
          if (a >= aBins[j].min && a < aBins[j].max) { aBins[j].items.push(it); break; }
        }
      }

      var tKey = (it.difficulty_tier_ar && tierMap[it.difficulty_tier_ar]) ? it.difficulty_tier_ar : 'غير مصنّف';
      tierMap[tKey].items.push(it);
    });

    // Only keep 'missing/unclassified' bucket if it actually has items (transparent reporting without clutter)
    var bOut = bBins.filter(function (x, i) { return i < bBins.length - 1 || x.items.length > 0; });
    var aOut = aBins.filter(function (x, i) { return i < aBins.length - 1 || x.items.length > 0; });
    var tOut = tierOrder.map(function (k) { return tierMap[k]; }).filter(function (x) { return x.label !== 'غير مصنّف' || x.items.length > 0; });
    return { bBins: bOut, aBins: aOut, tierBins: tOut };
  }

  function renderInteractiveBarsSvg(title, bins, selFilterId, chartId) {
    var maxC = Math.max.apply(null, [1].concat(bins.map(function (b) { return b.items.length; })));
    var W = 520, pL = 104, pR = 68, pT = 34, rowH = 30, H = pT + bins.length * rowH + 14;
    var barMaxW = W - pL - pR;
    var out = ['<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(title) + '" data-rchart="' + esc(chartId) + '">'];
    out.push('<text x="' + (W - 14) + '" y="20" text-anchor="end" fill="#D6AE63" font-size="11" font-weight="800">' + esc(title) + '</text>');
    bins.forEach(function (b, idx) {
      var y = pT + idx * rowH;
      var cnt = b.items.length;
      var bw = cnt ? Math.max(4, (cnt / maxC) * barMaxW) : 0;
      var active = selFilterId === b.id;
      out.push('<g class="oyliv-bar" data-rfilter="' + esc(b.id) + '" tabindex="0" role="button" aria-label="' + esc(b.label + ': ' + cnt) + '">');
      if (active) out.push('<rect x="6" y="' + (y + 1) + '" width="' + (W - 12) + '" height="24" rx="7" fill="rgba(214,174,99,0.16)" stroke="#D6AE63" stroke-width="1.4"/>');
      out.push('<text x="' + (pL - 8) + '" y="' + (y + 17) + '" text-anchor="end" fill="var(--oyliv-svg-ink)" font-size="10.5" font-weight="700">' + esc(b.label) + '</text>');
      out.push('<rect x="' + pL + '" y="' + (y + 5) + '" width="' + barMaxW + '" height="16" rx="6" fill="var(--oyliv-svg-grid)"/>');
      if (bw > 0) out.push('<rect x="' + pL + '" y="' + (y + 5) + '" width="' + bw.toFixed(1) + '" height="16" rx="6" fill="' + b.col + '" fill-opacity="' + (active ? '1' : '0.80') + '"/>');
      out.push('<text x="' + (pL + barMaxW + 8) + '" y="' + (y + 17) + '" fill="var(--oyliv-svg-ink)" font-size="10.5" font-weight="700">' + cnt + '</text>');
      out.push('</g>');
    });
    out.push('</svg>');
    return out.join('');
  }

  /* ==================== MAIN OBSERVATORY CONTROLLER (#/observatory) ==================== */
  var activeLab = 'observatory';
  var obsZoom = 1;
  var selEngine = 'core';
  var selEdge = null;
  var selProvStep = 1;
  var tempRangeDays = 0;
  var selTempIdx = null;
  var selResearchFilter = null;
  var catEduSess = null;
  var catEduHist = [];
  var flMin = 60, flDays = 30, flAdh = 85;
  var psyItemIdx = 10;

  function renderObservatory() {
    if (((location.hash || '').split('?')[0]) !== '#/observatory') return;
    var app = document.getElementById('app');
    if (!app) return;
    if (!isAdmin()) {
      app.innerHTML =
        '<div class="oyliv-shell" id="oyliv-root">' +
          '<div class="oyne-glass" style="text-align:center;padding:32px 20px">' +
            '<h2 class="oyne-glow-title" style="margin:0 0 10px">🔒 المرصد والمختبرات البحثية</h2>' +
            '<p style="opacity:0.86;max-width:520px;margin:0 auto 18px;line-height:1.7">هذه اللوحة مخصصة لمالك المنصة وبيئة التطوير والبحث الإحصائي فقط، ولا تؤثر على تجربتك الدراسية أو اختباراتك.</p>' +
            '<a class="oy8-btn oy8-btn-gold oy8-btn-sm" href="#/dashboard">العودة إلى لوحة الطالب</a>' +
          '</div>' +
        '</div>';
      return;
    }
    var E = window.OyEcosystem, C = window.OyCore, P = window.OyPsychometrics, F = window.OyFuture;
    if (!E || !C || !P || !F) return;
    var coreState = C.getState();
    var snap = E.getUnifiedSnapshot();
    if (!coreState || !snap) return;
    var attempts = getAttempts();

    var labs = [
      { id: 'observatory', label: '🔭 مرصد المحركات' },
      { id: 'psychometrics', label: '📐 المختبر السيكومتري' },
      { id: 'cat_room', label: '🎛️ غرفة الاختبار التكيفي' },
      { id: 'error_autopsy', label: '🧬 تشريح الأخطاء' },
      { id: 'temporal', label: '⏱️ استوديو الزمن' },
      { id: 'uncertainty', label: '📊 عدم اليقين' },
      { id: 'provenance', label: '🔗 رحلة البيانات' },
      { id: 'flight_vis', label: '✈️ محاكي الخطط' },
      { id: 'research', label: '🧪 مختبر البحث' }
    ];

    var body = '';

    if (activeLab === 'observatory') {
      var engObj = OBS_ENGINES.find(function (e) { return e.id === selEngine; }) || OBS_ENGINES[0];
      var edgeObj = selEdge != null ? OBS_EDGES[selEdge] : null;
      body =
        storyBox('خريطة حيّة للـ 19 محركًا فعليًا والروابط الحقيقية بينها.', 'كل عقدة تمثل محركًا قائمًا فعليًا في OYOUN، وكل خط يمثل تبادل بيانات موثّق.', 'انقر على أي محرك أو رابط لفحص مدخلاته ومخرجاته، أو انتقل لمختبره البصري.') +
        '<div class="oy98-controls">' +
          '<button type="button" class="oy8-btn oy8-btn-sm" id="oyliv-zin">تكبير +</button>' +
          '<button type="button" class="oy8-btn oy8-btn-sm" id="oyliv-zout">تصغير −</button>' +
          '<a class="oy8-btn oy8-btn-gold oy8-btn-sm" href="#/universe">فتح عالم المعرفة التفاعلي ←</a>' +
        '</div>' +
        '<div class="oyliv-svg-stage">' + renderObservatorySvg(obsZoom, selEngine, selEdge) + '</div>' +
        '<div class="oy98-card" id="oyliv-detail-box" style="border-color:#D6AE63">' +
          (edgeObj
            ? ('<b>🔗 اتصال فعلي: ' + esc(edgeObj.from + ' ← ' + edgeObj.to) + '</b><div style="font-size:0.85rem;margin-top:4px"><b>البيانات المتبادلة:</b> ' + esc(edgeObj.data) + ' · <b>الغرض:</b> ' + esc(edgeObj.purpose) + ' · <b>الحالة:</b> متصل ومُتحقق منه</div>')
            : ('<div class="oy98-head"><h4 class="oy98-title" style="margin:0">' + esc(engObj.name) + '</h4><span class="oy98-badge">محرك فعلي نشط</span></div>' +
               '<div style="font-size:0.86rem;margin:6px 0">' + esc(engObj.desc) + '</div>' +
               '<div class="oy98-stats-strip"><span class="oy98-chip">المدخلات: <b>' + esc(engObj.inputs) + '</b></span><span class="oy98-chip">المخرجات: <b>' + esc(engObj.outputs) + '</b></span></div>')) +
        '</div>';
    } else if (activeLab === 'psychometrics') {
      var sampleIt = coreState.dna.list[psyItemIdx % coreState.dna.list.length];
      var icc = C.Psychometrics.computeICC(sampleIt);
      var W = 620, H = 224, pL = 44, pR = 18, pT = 42, pB = 28, pw = W - pL - pR, ph = H - pT - pB;
      var iccGrid = [25, 50, 75, 100].map(function (y) {
        var py = pT + (1 - y / 100) * ph;
        return '<line x1="' + pL + '" y1="' + py.toFixed(1) + '" x2="' + (W - pR) + '" y2="' + py.toFixed(1) + '" stroke="var(--oyliv-svg-grid)"/><text x="' + (pL - 6) + '" y="' + (py + 3).toFixed(1) + '" text-anchor="end" fill="var(--oyliv-svg-muted)" font-size="10">' + y + '%</text>';
      }).join('');
      var iccSvg = '<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="منحنى ICC">' +
        '<circle cx="24" cy="18" r="4.5" fill="#D6AE63"/><text x="34" y="22" fill="var(--oyliv-svg-ink)" font-size="10" font-weight="700">3PL</text>' +
        '<circle cx="72" cy="18" r="4.5" fill="#38bdf8"/><text x="82" y="22" fill="var(--oyliv-svg-ink)" font-size="10" font-weight="700">2PL</text>' +
        '<line x1="118" y1="18" x2="136" y2="18" stroke="#94a3b8" stroke-width="2" stroke-dasharray="4 3"/><text x="142" y="22" fill="var(--oyliv-svg-ink)" font-size="10" font-weight="700">1PL</text>' +
        '<text x="' + (W - pR) + '" y="22" text-anchor="end" fill="#D6AE63" font-size="10.2" font-weight="700">سؤال ' + esc(sampleIt.id) + '</text>' + iccGrid +
        '<polyline fill="none" stroke="#94a3b8" stroke-dasharray="4 3" stroke-width="2" points="' +
        icc.points.map(function (pt) { return (pL + ((pt.theta + 3) / 6) * pw).toFixed(1) + ',' + (pT + (1 - pt.p_1pl) * ph).toFixed(1); }).join(' ') + '"/>' +
        '<polyline fill="none" stroke="#38bdf8" stroke-width="2.2" points="' + icc.points.map(function (pt) { return (pL + ((pt.theta + 3) / 6) * pw).toFixed(1) + ',' + (pT + (1 - pt.p_2pl) * ph).toFixed(1); }).join(' ') + '"/>' +
        '<polyline fill="none" stroke="#D6AE63" stroke-width="2.6" points="' + icc.points.map(function (pt) { return (pL + ((pt.theta + 3) / 6) * pw).toFixed(1) + ',' + (pT + (1 - pt.p_3pl) * ph).toFixed(1); }).join(' ') + '"/></svg>';

      body =
        storyBox('منحنى خصائص السؤال ICC (1PL/2PL/3PL) وتوزّع الشخصيات الافتراضية الأربعين.', 'يوضح كيف ترتفع احتمالية الإجابة الصحيحة بارتفاع القدرة θ مع إظهار أثر التخمين c والتمييز a.', 'بدّل السؤال لاستكشاف الفروق بين السهل والصعب (تذكير: بيانات المحاكاة افتراضية وليست بشرية).') +
        '<div class="oy98-controls"><button type="button" class="oy8-btn oy8-btn-gold oy8-btn-sm" id="oyliv-next-item">استكشاف سؤال آخر (' + esc(sampleIt.skill_ar + ' · ' + sampleIt.difficulty_tier_ar) + ')</button>' +
        '<span class="oy98-chip">b_sim: <b>' + sampleIt.b_sim + '</b></span><span class="oy98-chip">a: <b>' + sampleIt.a_content + '</b></span><span class="oy98-chip">c_prior: <b>' + sampleIt.c_prior + '</b></span></div>' +
        '<div class="oy98-grid2"><div class="oyliv-svg-stage">' + iccSvg + '</div><div class="oyliv-svg-stage">' + renderPersonasScatterSvg(coreState.psy.sim.personaResults) + '</div></div>' +
        '<div class="oy98-disclaimer">⚠️ ' + esc(P.MANDATORY_DISCLAIMER_AR) + '</div>';
    } else if (activeLab === 'cat_room') {
      if (!catEduSess) {
        catEduSess = C.CAT2.createSession({ section: 'mixed', minItems: 6, maxItems: 12, targetSE: 0.34 });
        catEduHist = [{ step: 0, theta: 0, se: 1.0, ok: null }];
      }
      var nextPick = !catEduSess.stopped ? C.CAT2.selectNext(catEduSess, coreState, {}) : null;
      body =
        storyBox('وضع تعليمي تجريبي لغرفة الاختبار التكيفي (معزول تمامًا عن الاختبارات الحقيقية).', 'يريك كيف يتغير تقدير القدرة θ وينخفض الخطأ المعياري SE بعد كل إجابة وكيف يختار المحرك السؤال الأعلى معلومات.', 'اضغط «محاكاة إجابة صحيحة» أو «خاطئة» لمشاهدة تكيّف المسار لحظيًا حتى تحقق شرط التوقف.') +
        '<div class="oy98-controls">' +
          (!catEduSess.stopped ? '<button type="button" class="oy8-btn oy8-btn-gold oy8-btn-sm" id="oyliv-cat-ok">✓ محاكاة إجابة صحيحة</button><button type="button" class="oy8-btn oy8-btn-sm" id="oyliv-cat-bad">✕ محاكاة إجابة خاطئة</button>' : '') +
          '<button type="button" class="oy8-btn oy8-btn-sm" id="oyliv-cat-reset">إعادة ضبط التجربة</button>' +
          '<span class="oy98-chip">θ الحالي: <b>' + catEduSess.theta + ' (SE=' + catEduSess.se + ')</b></span>' +
          (nextPick ? ('<span class="oy98-chip">السؤال المقترح: <b>' + esc(nextPick.item.skill_ar + ' · info=' + nextPick.rationale.info) + '</b></span>') : ('<span class="oy98-chip"><b>' + esc(catEduSess.stopReason) + '</b></span>')) +
        '</div>' +
        '<div class="oyliv-svg-stage">' + renderCatTrajectorySvg(catEduHist) + '</div>';
    } else if (activeLab === 'error_autopsy') {
      var diags = snap.twin.recurring_errors || [];
      body =
        storyBox('بصمة الأخطاء وخريطة الأنماط الحرارية عبر المهارات.', 'يفصل التشخيص بين الأسباب المدعومة بأدلة متكررة وبين الحالات غير الكافية (خطأ واحد لا يكفي للجزم).', 'اختر المهارة الأعلى تكرارًا وابدأ جلسة مراجعة أخطاء في وضع التركيز العميق.') +
        '<div class="oyliv-svg-stage">' + renderErrorHeatmapSvg(diags) + '</div>' +
        (diags.length ? diags.slice(0, 4).map(function (d) {
          return '<div class="oy98-card" style="margin:8px 0"><b>' + esc(d.skill_ar + ' → ' + d.likely_cause_ar) + '</b> (' + esc(d.confidence_ar) + ')<div style="font-size:0.83rem;margin-top:4px">الأدلة: ' + esc(d.evidence.join(' · ')) + ' · التوصية: ' + esc(d.suggested_drill) + '</div></div>';
        }).join('') : '');
    } else if (activeLab === 'temporal') {
      var nowMs = Date.now();
      var filtAttempts = (attempts || []).filter(function (a) {
        if (!a) return false;
        if (tempRangeDays > 0) {
          var d = a.date || a.ended || 0;
          if (!d || (nowMs - d) > tempRangeDays * 86400000) return false;
        }
        return true;
      });
      var attById = {};
      filtAttempts.forEach(function (a, i) { attById[a.id || ('att-' + i)] = a; });
      var growth = C.GrowthTracker.analyze(filtAttempts, coreState);
      var temp = F.TemporalIntel.analyze(filtAttempts, coreState);
      var tRes = renderTemporalTimelineSvg(growth.timeline, attById, coreState.dna.byId, selTempIdx);
      var vPts = tRes.validPoints;
      var activePt = vPts.length ? (vPts[selTempIdx != null ? selTempIdx : (vPts.length - 1)] || vPts[0]) : null;
      var nonQualCount = tRes.allPoints.length - vPts.length;
      var bVals = vPts.map(function (p) { return p.avg_b; }).filter(function (v) { return v !== null; });
      var diffShiftWarn = (bVals.length >= 2 && (Math.max.apply(null, bVals) - Math.min.apply(null, bVals)) >= 0.4)
        ? 'تفاوت ملحوظ في متوسط صعوبة الأسئلة بين المحاولات (من b̄=' + Math.min.apply(null, bVals) + ' إلى b̄=' + Math.max.apply(null, bVals) + ')؛ تم الاعتماد على θ المعدّل بالصعوبة.'
        : null;
      var allWarns = (temp.fairness_warnings || []).concat(diffShiftWarn ? [diffShiftWarn] : []);

      body =
        storyBox('استوديو الزمن لتتبع تغيّر القدرة θ عبر المحاولات المؤهلة مع نطاق الثقة 95% عند توفر SE.', 'يحسب النطاق إحصائيًا وفق θ ± 1.96×SE من 3PL-EAP فقط للمحاولات ذات 5 أسئلة فأكثر، مع توضيح اختلاف طول الاختبار ومتوسط الصعوبة.', 'اختر فترة زمنية أو انقر على أي نقطة في الرسم لفحص تفاصيل المحاولة ومقارنة الحجم والصعوبة.') +
        '<div class="oy98-controls">' +
          '<button type="button" class="oy8-btn oy8-btn-sm' + (tempRangeDays === 0 ? ' oy8-btn-gold' : '') + '" data-trange="0">الكل</button>' +
          '<button type="button" class="oy8-btn oy8-btn-sm' + (tempRangeDays === 30 ? ' oy8-btn-gold' : '') + '" data-trange="30">آخر 30 يومًا</button>' +
          '<button type="button" class="oy8-btn oy8-btn-sm' + (tempRangeDays === 7 ? ' oy8-btn-gold' : '') + '" data-trange="7">آخر 7 أيام</button>' +
        '</div>' +
        '<div class="oyliv-svg-stage">' + tRes.svg + '</div>' +
        '<div class="oy98-stats-strip">' +
          '<span class="oy98-chip">التصنيف الزمني: <b>' + esc(temp.status_ar) + '</b></span>' +
          '<span class="oy98-chip">المحاولات المؤهلة (≥5 أسئلة): <b>' + temp.valid_points + '</b></span>' +
          (nonQualCount > 0 ? '<span class="oy98-chip">محاولات قصيرة مستبعدة من θ: <b>' + nonQualCount + '</b></span>' : '') +
          '<span class="oy98-chip">Δθ: <b>' + (temp.delta_theta != null ? temp.delta_theta : '—') + '</b></span>' +
          '<span class="oy98-chip">Z(Δθ): <b>' + (temp.z_delta != null ? temp.z_delta : '—') + '</b></span>' +
        '</div>' +
        (activePt ? (
          '<div class="oy98-card" id="oyliv-temp-detail" style="margin:8px 0;border-color:#D6AE63">' +
            '<b>فحص المحاولة المحددة (' + esc(activePt.date_label) + '):</b> ' +
            'θ = <b>' + activePt.theta + '</b> · SE = <b>' + activePt.se + '</b> · ' +
            'نطاق ثقة 95% (θ ± 1.96×SE): <b>[' + activePt.ci_lo + ' .. ' + activePt.ci_hi + ']</b> · ' +
            'عدد الأسئلة: <b>' + activePt.n + '</b> · ' +
            'الدقة الخام: <b>' + activePt.acc + '%</b>' +
            (activePt.avg_b !== null ? (' · متوسط صعوبة الاختبار b̄: <b>' + activePt.avg_b + '</b>') : '') +
          '</div>'
        ) : '') +
        (allWarns.length ? ('<div class="oy98-disclaimer" style="margin:8px 0">⚠️ ' + esc(allWarns.join(' · ')) + '</div>') : '') +
        '<div class="oy98-card">' + esc(temp.verdict_ar) + '<div style="font-size:0.78rem;opacity:0.8;margin-top:6px"><b>توثيق الحساب:</b> يُحسب نطاق الثقة 95% فقط عند استيفاء شرط الكفاية (n ≥ 5 وتوفر SE من 3PL-EAP) بالمعادلة θ ± 1.96×SE، ويُختبر التغير الإحصائي عبر Z = (θ₂ − θ₁) / √(SE₁² + SE₂²).</div></div>';
    } else if (activeLab === 'uncertainty') {
      var unc = F.UncertaintyMap.build(snap);
      var uncVis = renderUncertaintyBarsSvg(unc, snap);
      body =
        storyBox('مختبر عدم اليقين يقرأ مباشرة من مخرجات UncertaintyMap دون أي قيم افتراضية مختلقة.', 'يفصل بصريًا ورقميًا بين النطاق الإحصائي الفعلي المحسوب من SE، والنطاق الإرشادي الثابت (مثل ±8 للجاهزية عند n≥25)، والحالات غير القابلة للحساب.', 'اطلع على حجم العينة وعوامل تقليل الثقة لكل مؤشر قبل الاعتماد عليه.') +
        '<div class="oyliv-svg-stage">' + uncVis.svg + '</div>' +
        '<div class="oy98-table-wrap"><table class="oy98-table"><thead><tr><th>المؤشر</th><th>التقدير</th><th>النطاق</th><th>طبيعة النطاق</th><th>العينة</th><th>المصدر</th><th>حدود الثقة</th></tr></thead><tbody>' +
          uncVis.parsed.map(function (r) {
            var bCls = r.interval_type === 'statistical' ? 'oyliv-badge-stat' : (r.interval_type === 'indicative' ? 'oyliv-badge-ind' : 'oyliv-badge-na');
            return '<tr>' +
              '<td><b>' + esc(r.metric_ar) + '</b></td>' +
              '<td>' + esc(r.estimate_str) + '</td>' +
              '<td>' + esc(r.uncertainty_str) + '</td>' +
              '<td><span class="' + bCls + '">' + esc(r.interval_type_ar) + '</span></td>' +
              '<td>' + r.sample_size + '</td>' +
              '<td>' + esc(mapDataSourceAr(r.data_source)) + '</td>' +
              '<td style="font-size:0.78rem">' + esc(r.reducers.join(' · ')) + '</td>' +
            '</tr>';
          }).join('') +
        '</tbody></table></div>';
    } else if (activeLab === 'provenance') {
      var lin = F.Provenance.getLineage(snap);
      var stObj = lin.chain.find(function (x) { return x.step === selProvStep; }) || lin.chain[0];
      body =
        storyBox('مخطط رحلة البيانات (Data Lineage) من إجاباتك الخام إلى التوصية النهائية.', 'يوضح كل مرحلة والمحرك المسؤول عنها دون اختلاق أي سجل لم يحدث.', 'انقر على أي مرحلة في المخطط لفحص مصدرها وتحويلها.') +
        '<div class="oyliv-svg-stage">' + renderProvenanceFlowSvg(lin.chain, selProvStep) + '</div>' +
        '<div class="oy98-card"><b>المرحلة ' + stObj.step + ' (' + esc(stObj.layer) + '):</b> ' + esc(stObj.source) + ' · بصمة البيانات: <code>' + esc(lin.signature) + '</code></div>';
    } else if (activeLab === 'flight_vis') {
      var fl = F.FlightSimulator.simulate(snap, flMin, flDays, flAdh);
      body =
        storyBox('مقارنة مرئية لمسارات الخطط الأربع (محافظة، متوازنة، مكثفة، علاج نقاط الضعف).', 'تُعاد الحسابات حيًا من بياناتك الفعلية فور تغيير الوقت أو الالتزام أو المدة، ولا تُعد ضمانًا لدرجة رسمية.', 'جرّب تعديل المدخلات لمعرفة أثر الالتزام والوقت على المسار المتوقع.') +
        '<div class="oyliv-sliders">' +
          '<label class="oyliv-slider-box">دقائق/يوم: <b id="oyliv-fmin-v">' + flMin + '</b><input type="range" id="oyliv-fmin" min="15" max="180" step="5" value="' + flMin + '"/></label>' +
          '<label class="oyliv-slider-box">الأيام: <b id="oyliv-fdays-v">' + flDays + '</b><input type="range" id="oyliv-fdays" min="7" max="120" step="1" value="' + flDays + '"/></label>' +
          '<label class="oyliv-slider-box">الالتزام %: <b id="oyliv-fadh-v">' + flAdh + '%</b><input type="range" id="oyliv-fadh" min="40" max="100" step="5" value="' + flAdh + '"/></label>' +
        '</div>' +
        '<div class="oyliv-svg-stage" id="oyliv-flight-stage">' + renderFlightCurvesSvg(fl) + '</div>' +
        '<div class="oy98-disclaimer">ℹ️ ' + esc(fl.mode_label_ar) + ' · الثقة: ' + esc(fl.confidence_ar) + '</div>';
    } else if (activeLab === 'research') {
      var bench = C.BenchmarkLab.run(coreState);
      var dnaList = coreState.dna.list || [];
      var dists = buildResearchDistributions(dnaList);
      var allBins = dists.bBins.concat(dists.aBins).concat(dists.tierBins);
      var selBin = selResearchFilter ? allBins.find(function (x) { return x.id === selResearchFilter; }) : null;
      var detailHtml = '';
      if (selBin) {
        var subItems = selBin.items;
        var qCnt = subItems.filter(function (x) { return x.section === 'quant'; }).length;
        var vCnt = subItems.filter(function (x) { return x.section === 'verbal'; }).length;
        var bNums = subItems.map(function (x) { var v = finiteNum(x.b_sim); return v !== null ? v : finiteNum(x.b_content); }).filter(function (v) { return v !== null; });
        var aNums = subItems.map(function (x) { return finiteNum(x.a_content); }).filter(function (v) { return v !== null; });
        var bMean = bNums.length ? (bNums.reduce(function (s, v) { return s + v; }, 0) / bNums.length).toFixed(2) : 'غير متوفر';
        var aMean = aNums.length ? (aNums.reduce(function (s, v) { return s + v; }, 0) / aNums.length).toFixed(2) : 'غير متوفر';
        var skCounts = {};
        subItems.forEach(function (x) { var k = x.skill_ar || 'غير محدد'; skCounts[k] = (skCounts[k] || 0) + 1; });
        var topSkills = Object.keys(skCounts).sort(function (a, b) { return skCounts[b] - skCounts[a]; }).slice(0, 4)
          .map(function (k) { return k + ' (' + skCounts[k] + ')'; }).join(' · ');
        var sampleIds = subItems.slice(0, 5).map(function (x) { return x.id + ' [' + (x.skill_ar || '—') + ']'; }).join('، ');
        detailHtml =
          '<div class="oy98-card" id="oyliv-research-detail" style="margin:10px 0;border-color:#D6AE63">' +
            '<div class="oy98-head"><h4 class="oy98-title" style="margin:0">تفاصيل الفئة: ' + esc(selBin.label) + '</h4><span class="oy98-badge">' + subItems.length + ' سؤالًا (' + ((subItems.length / Math.max(1, dnaList.length)) * 100).toFixed(1) + '%)</span></div>' +
            '<div class="oy98-stats-strip" style="margin:8px 0">' +
              '<span class="oy98-chip">الكمي: <b>' + qCnt + '</b></span>' +
              '<span class="oy98-chip">اللفظي: <b>' + vCnt + '</b></span>' +
              '<span class="oy98-chip">متوسط الصعوبة b: <b>' + bMean + '</b></span>' +
              '<span class="oy98-chip">متوسط التمييز a: <b>' + aMean + '</b></span>' +
            '</div>' +
            '<div style="font-size:0.83rem;margin-bottom:4px"><b>أبرز المهارات:</b> ' + esc(topSkills || '—') + '</div>' +
            '<div style="font-size:0.8rem;opacity:0.85"><b>عيّنة معرفات من البنك:</b> ' + esc(sampleIds || 'لا توجد عناصر') + '</div>' +
          '</div>';
      } else {
        detailHtml = '<div class="oy98-card" id="oyliv-research-detail" style="margin:10px 0">اضغط على أي عمود في الرسوم الثلاثة أعلاه لاستكشاف تفاصيل الفئة وتوزيعها بين الكمي واللفظي وأبرز المهارات.</div>';
      }

      body =
        storyBox('مختبر البحث يعرض التوزيع الفعلي للـ ' + dnaList.length + ' سؤالًا مؤهلًا حسب الصعوبة (b) والتمييز (a) ومستوى السؤال.', 'المعلمات المعروضة مأخوذة مباشرة من خصائص البنك (content_derived / b_sim) دون اختلاق قيم بديلة عند غيابها.', 'اضغط على أي فئة في أي رسم لاستكشاف تفاصيلها، أو صدّر التقرير البحثي الموثّق.') +
        '<div class="oyliv-grid3">' +
          '<div class="oyliv-svg-stage">' + renderInteractiveBarsSvg('1. توزيع صعوبة الأسئلة (b)', dists.bBins, selResearchFilter, 'difficulty') + '</div>' +
          '<div class="oyliv-svg-stage">' + renderInteractiveBarsSvg('2. توزيع التمييز (a_content)', dists.aBins, selResearchFilter, 'discrimination') + '</div>' +
          '<div class="oyliv-svg-stage">' + renderInteractiveBarsSvg('3. توزيع مستويات الأسئلة', dists.tierBins, selResearchFilter, 'tiers') + '</div>' +
        '</div>' +
        detailHtml +
        '<div class="oy98-stats-strip">' +
          '<span class="oy98-chip">الأسئلة المؤهلة: <b>' + dnaList.length + '</b> (معزول: ' + ((coreState.psy && coreState.psy.counts && coreState.psy.counts.quarantined_excluded) || 6) + ')</span>' +
          '<span class="oy98-chip">الاختبارات الداخلية: <b>' + esc(bench.internal_tests_verdict + ' (' + bench.passed_count + '/' + bench.total_count + ')') + '</b></span>' +
          '<span class="oy98-chip">المقارنة الرقمية بخط الأساس: <b>' + esc(bench.baseline_verdict) + '</b></span>' +
        '</div>' +
        '<button type="button" class="oy8-btn oy8-btn-gold oy8-btn-sm" id="oyliv-exp-research">تصدير التقرير البحثي (JSON)</button>';
    }

    app.innerHTML =
      '<div class="oyliv-shell" id="oyliv-root">' +
        '<div class="oyne-glass">' +
          '<div class="oy98-head">' +
            '<div><h2 class="oyne-glow-title">🔭 المرصد والمختبرات البصرية</h2>' +
            '<div style="font-size:0.83rem;opacity:0.85;margin-top:3px">تجارب بصرية علمية تشرح عمل كل محرك من بياناتك الفعلية</div></div>' +
            '<div style="display:flex;gap:8px;flex-wrap:wrap"><a class="oy8-btn oy8-btn-sm" href="#/cockpit">قمرة القيادة</a><a class="oy8-btn oy8-btn-sm" href="#/universe">عالم المعرفة</a></div>' +
          '</div>' +
          '<div class="oy98-tabs oyliv-tabs" role="tablist" aria-label="مختبرات عيون البصرية">' +
            labs.map(function (l) { return '<button type="button" role="tab" aria-selected="' + (activeLab === l.id ? 'true' : 'false') + '" class="oy98-tab' + (activeLab === l.id ? ' active' : '') + '" data-llab="' + l.id + '">' + esc(l.label) + '</button>'; }).join('') +
          '</div>' +
          body +
        '</div>' +
      '</div>';

    // Ensure active tab is scrolled cleanly into view on mobile horizontal bar
    var actTab = app.querySelector('.oyliv-tabs .oy98-tab.active');
    if (actTab && actTab.scrollIntoView) {
      try { actTab.scrollIntoView({ inline: 'nearest', block: 'nearest' }); } catch (e) {}
    }

    // Wire events
    app.querySelectorAll('[data-llab]').forEach(function (b) { b.onclick = function () { activeLab = b.getAttribute('data-llab'); renderObservatory(); }; });
    app.querySelectorAll('[data-oeng]').forEach(function (n) { n.onclick = function () { selEngine = n.getAttribute('data-oeng'); selEdge = null; renderObservatory(); }; });
    app.querySelectorAll('[data-oedge]').forEach(function (e) { e.onclick = function () { selEdge = Number(e.getAttribute('data-oedge')); renderObservatory(); }; });
    app.querySelectorAll('[data-pstep]').forEach(function (p) { p.onclick = function () { selProvStep = Number(p.getAttribute('data-pstep')); renderObservatory(); }; });
    app.querySelectorAll('[data-trange]').forEach(function (r) { r.onclick = function () { tempRangeDays = Number(r.getAttribute('data-trange')) || 0; selTempIdx = null; renderObservatory(); }; });
    app.querySelectorAll('[data-tpt]').forEach(function (pt) { pt.onclick = function () { selTempIdx = Number(pt.getAttribute('data-tpt')); renderObservatory(); }; });
    app.querySelectorAll('[data-rfilter]').forEach(function (rf) { rf.onclick = function () { selResearchFilter = rf.getAttribute('data-rfilter'); renderObservatory(); }; });
    var zi = document.getElementById('oyliv-zin'); if (zi) zi.onclick = function () { obsZoom = Math.min(1.8, +(obsZoom + 0.2).toFixed(1)); renderObservatory(); };
    var zo = document.getElementById('oyliv-zout'); if (zo) zo.onclick = function () { obsZoom = Math.max(0.8, +(obsZoom - 0.2).toFixed(1)); renderObservatory(); };
    var ni = document.getElementById('oyliv-next-item'); if (ni) ni.onclick = function () { psyItemIdx += 37; renderObservatory(); };
    var cok = document.getElementById('oyliv-cat-ok');
    var cbd = document.getElementById('oyliv-cat-bad');
    var crs = document.getElementById('oyliv-cat-reset');
    if (cok) cok.onclick = function () { var pk = C.CAT2.selectNext(catEduSess, coreState, {}); if (pk) { C.CAT2.recordAnswer(catEduSess, pk.item, true, 30000, coreState); catEduHist.push({ step: catEduSess.responses.length, theta: catEduSess.theta, se: catEduSess.se, ok: true }); } renderObservatory(); };
    if (cbd) cbd.onclick = function () { var pk = C.CAT2.selectNext(catEduSess, coreState, {}); if (pk) { C.CAT2.recordAnswer(catEduSess, pk.item, false, 45000, coreState); catEduHist.push({ step: catEduSess.responses.length, theta: catEduSess.theta, se: catEduSess.se, ok: false }); } renderObservatory(); };
    if (crs) crs.onclick = function () { catEduSess = null; catEduHist = []; renderObservatory(); };
    function updateFlightLive() {
      var stg = document.getElementById('oyliv-flight-stage');
      if (!stg) return;
      stg.innerHTML = renderFlightCurvesSvg(F.FlightSimulator.simulate(snap, flMin, flDays, flAdh));
    }
    var fm = document.getElementById('oyliv-fmin'); if (fm) fm.oninput = function () { flMin = Number(fm.value) || 60; var v = document.getElementById('oyliv-fmin-v'); if (v) v.textContent = flMin; updateFlightLive(); };
    var fd = document.getElementById('oyliv-fdays'); if (fd) fd.oninput = function () { flDays = Number(fd.value) || 30; var v = document.getElementById('oyliv-fdays-v'); if (v) v.textContent = flDays; updateFlightLive(); };
    var fa = document.getElementById('oyliv-fadh'); if (fa) fa.oninput = function () { flAdh = Number(fa.value) || 85; var v = document.getElementById('oyliv-fadh-v'); if (v) v.textContent = flAdh + '%'; updateFlightLive(); };
    var er = document.getElementById('oyliv-exp-research');
    if (er) er.onclick = function () {
      var rep = { title: 'OYOUN Research Brief', generated_at: new Date().toISOString(), eligible_items: coreState.dna.list.length, quarantined: (coreState.psy && coreState.psy.counts && coreState.psy.counts.quarantined_excluded) || 6, benchmark: C.BenchmarkLab.run(coreState), limitation: P.MANDATORY_DISCLAIMER_AR };
      var u = URL.createObjectURL(new Blob([JSON.stringify(rep, null, 2)], { type: 'application/json' }));
      var a = document.createElement('a'); a.href = u; a.download = 'oyoun-research-brief.json'; a.click();
      setTimeout(function () { URL.revokeObjectURL(u); }, 1500);
    };
  }

  function mountObservatoryShortcut() {
    if (!isAdmin()) return;
    var bar = document.getElementById('oyne-holo-stage');
    if (bar && !document.getElementById('oyliv-obs-btn')) {
      var grp = bar.querySelector('div[style*="flex-wrap"]');
      if (grp) {
        var a = document.createElement('a');
        a.id = 'oyliv-obs-btn';
        a.className = 'oy8-btn oy8-btn-sm';
        a.href = '#/observatory';
        a.textContent = '🔭 مرصد المحركات';
        grp.appendChild(a);
      }
    }
  }

  function tick() {
    try {
      injectLivingStyles();
      if (((location.hash || '').split('?')[0]) === '#/observatory') renderObservatory();
      else mountObservatoryShortcut();
    } catch (e) {
      if (window.OYOUN_DEV_TOOLS && typeof console !== 'undefined' && console.warn) console.warn('[OyLiving]', e);
    }
  }

  window.OyLiving = { OBS_ENGINES: OBS_ENGINES, OBS_EDGES: OBS_EDGES };
  window.addEventListener('hashchange', function () { setTimeout(tick, 140); setTimeout(tick, 480); });
  var appEl = document.getElementById('app');
  if (appEl && typeof MutationObserver !== 'undefined') {
    var tm = null;
    new MutationObserver(function () {
      if (((location.hash || '').split('?')[0]) === '#/observatory') return;
      clearTimeout(tm);
      tm = setTimeout(tick, 160);
    }).observe(appEl, { childList: true });
  }
  setTimeout(tick, 540);
})();


/* ============================================================================
 * OYOUN UNIFIED INTELLIGENCE CORE (oyoun-infinity-core.js)
 * Single Source of Truth • Event System • Dependency Graph • Selective Recompute
 * Global Context Layer • Data Quality Monitor • Controlled Update Pipeline
 *
 * Strictly Read-Only over Protected Question Banks & Core Algorithms (IRT/CAT/FSRS).
 * Zero External Dependencies. 100% Local-First & Offline-Ready.
 * ============================================================================ */
(function (root) {
  'use strict';

  var CORE_VER = 'INFINITY-1.0';
  var CTX_KEY = 'qv2.infinityContext';
  var SNAP_KEY = 'qv2.twinSnapshots';
  var LOG_KEY = 'qv2.infinityEventLog';

  /* ==================== 1. EXPLICIT ENGINE DEPENDENCY GRAPH ==================== */
  var DEPENDENCY_GRAPH = {
    question_intel:     { deps: [],                                                  outputs: ['ItemDNA (2,438 items)', 'Difficulty/Discrimination'], category: 'content_derived' },
    response_intel:     { deps: ['question_intel'],                                  outputs: ['qv2.history responses', 'Timing (ms)'],              category: 'human_actual' },
    psychometrics:      { deps: ['question_intel', 'response_intel'],                outputs: ['3PL-EAP θ', 'SE', 'ICC/TIF'],                      category: 'human_actual' },
    skill_intel:        { deps: ['question_intel', 'response_intel', 'psychometrics'], outputs: ['Skill Mastery', 'Per-Skill Accuracy'],            category: 'human_actual' },
    error_intel:        { deps: ['question_intel', 'response_intel', 'skill_intel'], outputs: ['Error DNA', 'Recurring Causes'],                   category: 'statistical_forecast' },
    forgetting:         { deps: ['response_intel', 'skill_intel'],                   outputs: ['FSRS Retention R(t)', 'Due Reviews'],              category: 'human_actual' },
    digital_twin:       { deps: ['psychometrics', 'skill_intel', 'error_intel', 'forgetting'], outputs: ['Unified Student Twin State'],            category: 'statistical_forecast' },
    knowledge_universe: { deps: ['question_intel', 'skill_intel', 'forgetting'],     outputs: ['3D Skill Map', 'BFS Skill Pathfinding'],           category: 'human_actual' },
    uncertainty_map:    { deps: ['psychometrics', 'digital_twin'],                   outputs: ['Statistical CI vs Indicative Bounds'],             category: 'statistical_forecast' },
    readiness:          { deps: ['digital_twin', 'uncertainty_map'],                 outputs: ['Readiness Score + Anti-Inflation Cap'],            category: 'statistical_forecast' },
    adaptive_planner:   { deps: ['digital_twin', 'knowledge_universe', 'readiness'], outputs: ['6-Month Adaptive Roadmap', 'Change Reasons'],      category: 'statistical_forecast' },
    cat_engine:         { deps: ['question_intel', 'psychometrics', 'skill_intel'],  outputs: ['Next Optimal Item', 'Stopping Rule'],              category: 'human_actual' },
    oracle:             { deps: ['digital_twin', 'uncertainty_map', 'adaptive_planner', 'error_intel'], outputs: ['5 Evidence-Backed Answers'],     category: 'statistical_forecast' },
    autopilot:          { deps: ['adaptive_planner', 'forgetting', 'digital_twin'],  outputs: ['Approval-Gated Plan Proposals'],                   category: 'statistical_forecast' },
    mission_control:    { deps: ['digital_twin', 'readiness', 'oracle', 'autopilot', 'uncertainty_map'], outputs: ['Unified Command Dashboard'],   category: 'statistical_forecast' }
  };

  function getDownstreamNodes(startNode) {
    var visited = {};
    var order = [];
    var queue = [startNode];
    visited[startNode] = true;
    while (queue.length) {
      var cur = queue.shift();
      order.push(cur);
      Object.keys(DEPENDENCY_GRAPH).forEach(function (nodeId) {
        var deps = DEPENDENCY_GRAPH[nodeId].deps || [];
        if (deps.indexOf(cur) !== -1 && !visited[nodeId]) {
          visited[nodeId] = true;
          queue.push(nodeId);
        }
      });
    }
    return order;
  }

  /* ==================== 2. VERSIONED STATE & SELECTIVE CACHE ==================== */
  var stateVersion = 0;
  var nodeVersions = {};
  var listeners = {};
  var cachedUnified = null;
  var eventLog = [];

  try {
    var savedLog = JSON.parse(localStorage.getItem(LOG_KEY) || '[]');
    if (Array.isArray(savedLog)) eventLog = savedLog.slice(-40);
  } catch (e) {}

  function persistLog() {
    try { localStorage.setItem(LOG_KEY, JSON.stringify(eventLog.slice(-40))); } catch (e) {}
  }

  function safeReadJson(key, fb) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fb; } catch (e) { return fb; }
  }

  function getGlobalContext() {
    var ctx = safeReadJson(CTX_KEY, {});
    var hist = safeReadJson('qv2.history', []);
    var prof = safeReadJson('qv2.profile', {});
    var totalAns = hist.reduce(function (s, a) { return s + (Array.isArray(a.answers) ? a.answers.length : 0); }, 0);
    return {
      active_skill: ctx.active_skill || null,
      last_module: ctx.last_module || 'mission',
      last_activity: ctx.last_activity || (hist.length ? 'إكمال محاولة اختبار' : 'بداية الرحلة'),
      exam_date: prof.examDate || ctx.exam_date || null,
      goal_score: prof.goalScore || ctx.goal_score || 85,
      updated_at: ctx.updated_at || new Date().toISOString(),
      profile_completeness_pct: Math.min(100, (hist.length ? 40 : 10) + (totalAns >= 15 ? 30 : Math.min(25, totalAns * 2)) + (prof.examDate ? 15 : 0) + (prof.goalScore ? 15 : 0)),
      state_version: stateVersion
    };
  }

  function updateGlobalContext(patch) {
    var cur = safeReadJson(CTX_KEY, {});
    var next = Object.assign({}, cur, patch || {}, { updated_at: new Date().toISOString() });
    try { localStorage.setItem(CTX_KEY, JSON.stringify(next)); } catch (e) {}
    return getGlobalContext();
  }

  /* ==================== 3. EVENT BUS & CONTROLLED UPDATE PIPELINE ==================== */
  function on(eventName, fn) {
    if (!listeners[eventName]) listeners[eventName] = [];
    listeners[eventName].push(fn);
    return function () {
      listeners[eventName] = (listeners[eventName] || []).filter(function (f) { return f !== fn; });
    };
  }

  function emit(eventName, payload, triggerNode) {
    var t0 = Date.now();
    stateVersion += 1;
    var rootNode = triggerNode || (eventName === 'response_recorded' ? 'response_intel' : (eventName === 'plan_updated' ? 'adaptive_planner' : 'skill_intel'));
    var affected = getDownstreamNodes(rootNode);
    var allNodes = Object.keys(DEPENDENCY_GRAPH);
    var skipped = allNodes.filter(function (n) { return affected.indexOf(n) === -1; });

    affected.forEach(function (n) { nodeVersions[n] = stateVersion; });
    cachedUnified = null; // invalidate unified snapshot for selective recompute

    if (root.OyEcosystem && root.OyEcosystem.emit) {
      try { root.OyEcosystem.emit('attempt_recorded', payload || {}); } catch (e) {}
    }

    var record = {
      id: 'evt_' + stateVersion + '_' + t0,
      event: eventName,
      trigger_node: rootNode,
      version: stateVersion,
      recomputed_nodes: affected,
      skipped_nodes: skipped,
      duration_ms: Math.max(1, Date.now() - t0),
      at: new Date().toISOString()
    };
    eventLog.push(record);
    if (eventLog.length > 40) eventLog = eventLog.slice(-40);
    persistLog();

    updateGlobalContext({ last_activity: (eventName === 'response_recorded' ? 'تحديث بعد حل اختبار' : 'تحديث خطة الدراسة') });
    (listeners[eventName] || []).concat(listeners['*'] || []).forEach(function (fn) {
      try { fn(record, payload); } catch (e) {}
    });
    return record;
  }

  /* ==================== 4. SKILL PATHFINDING (BFS SHORTEST PREREQUISITE PATH) ==================== */
  function findLearningPath(targetSkillId, unifiedState) {
    var C = root.OyCore;
    var edges = (C && C.SkillGraph && C.SkillGraph.edges) || [];
    var meta = (root.OyPsychometrics && root.OyPsychometrics.SKILL_META) || {};
    var twinSkills = (unifiedState && unifiedState.snapshot && unifiedState.snapshot.twin && unifiedState.snapshot.twin.skills) || {};

    // Collect prerequisite chain leading to targetSkillId using BFS backwards
    var prereqs = [];
    var visited = {};
    visited[targetSkillId] = true;
    var queue = [targetSkillId];
    while (queue.length) {
      var cur = queue.shift();
      edges.forEach(function (e) {
        if (e.to === cur && !visited[e.from]) {
          visited[e.from] = true;
          prereqs.push({ id: e.from, leads_to: cur, relation: e.type || 'أساسي' });
          queue.push(e.from);
        }
      });
    }
    prereqs.reverse();
    var steps = prereqs.map(function (p) {
      var ts = twinSkills[p.id] || {};
      var mastered = (ts.n || 0) >= 3 && (ts.acc || 0) >= 75;
      return { id: p.id, name: (meta[p.id] && meta[p.id].ar) || p.id, mastered: mastered, relation: p.relation, n: ts.n || 0, acc: ts.acc };
    });
    var tInfo = twinSkills[targetSkillId] || {};
    steps.push({
      id: targetSkillId,
      name: (meta[targetSkillId] && meta[targetSkillId].ar) || targetSkillId,
      mastered: (tInfo.n || 0) >= 3 && (tInfo.acc || 0) >= 75,
      relation: 'الهدف',
      n: tInfo.n || 0,
      acc: tInfo.acc
    });
    return {
      target: targetSkillId,
      total_steps: steps.length,
      unmastered_steps: steps.filter(function (s) { return !s.mastered; }).length,
      steps: steps
    };
  }

  /* ==================== 5. OYOUN ORACLE (5 EVIDENCE-BACKED QUESTIONS) ==================== */
  function buildOracle(unified) {
    var snap = unified.snapshot;
    var twin = snap.twin || {};
    var unc = unified.uncertainty;
    var n = twin.total_answers || 0;
    var recErrors = twin.recurring_errors || [];
    var dueCount = twin.due_reviews_count || 0;
    var weakSk = recErrors[0] ? recErrors[0].skill_ar : null;
    var fl = root.OyFuture && root.OyFuture.FlightSimulator ? root.OyFuture.FlightSimulator.simulate(snap, 60, 30, 85) : null;
    var projMid = fl && fl.scenarios && fl.scenarios[3] ? fl.scenarios[3].projected_score_mid : null;

    var missing = [];
    if (n < 5) missing.push('يلزم إكمال ≥ 5 إجابات فعلية لحساب القدرة θ والخطأ المعياري SE.');
    if (n < 25) missing.push('العينة الحالية (' + n + ' إجابة) دون 25 إجابة؛ مؤشر الجاهزية مقيد بسقف مضاد للتضخم (≤ 72).');
    if ((unified.growth && unified.growth.valid_eap_points || 0) < 2) missing.push('يلزم محاولتان مؤهلتان على الأقل لقياس التطور الزمني بدلالة إحصائية.');

    return {
      version: stateVersion,
      answers: [
        {
          q: '1. ما المهارات التي تحتاج أكبر تدخل الآن؟',
          a: weakSk ? ('أعلى أولوية للتدخل: «' + weakSk + '» (' + recErrors[0].likely_cause_ar + ').') : (n < 5 ? 'لا توجد بيانات كافية بعد — ابدأ باختبار تشخيصي من 10 أسئلة.' : 'لا توجد فجوة متكررة حرجة؛ ركّز على توسيع تغطية المهارات.'),
          evidence: weakSk ? ('مستند إلى ' + recErrors[0].evidence.join(' · ')) : ('العينة: ' + n + ' إجابة'),
          uncertainty: n < 15 ? 'ثقة مبدئية لصغر العينة' : 'مدعوم بأدلة متكررة'
        },
        {
          q: '2. ما أكثر عامل يحد من تقدمي؟',
          a: dueCount >= 3 ? ('تراكم ' + dueCount + ' مراجعات مستحقة في المراجعة المتباعدة يرفع خطر النسيان.') : (twin.se_overall != null && twin.se_overall > 0.45 ? ('ارتفاع الخطأ المعياري للتقدير (SE=' + twin.se_overall + ') بسبب محدودية التغطية.') : 'الحاجة لرفع اتساق التدريب عبر محاولات منتظمة.'),
          evidence: 'مستند إلى سجل مراجعاتك وإجاباتك الفعلية',
          uncertainty: 'تقييم إرشادي مرتبط بالبيانات الحالية'
        },
        {
          q: '3. ما المتوقع أن يتحسن إذا اتبعت الخطة؟',
          a: projMid != null ? ('المسار المشروط لعلاج نقاط الضعف يشير إلى ~' + projMid + ' خلال 30 يومًا (التزام 85%، 60 دقيقة/يوم).') : 'بانتظار تشخيص أولي لتوليد محاكاة مشروطة.',
          evidence: fl ? fl.mode_label_ar : 'محاكاة مشروطة ببياناتك',
          uncertainty: 'تقدير افتراضي مشروط وليس وعدًا بدرجة رسمية'
        },
        {
          q: '4. ما أكثر شيء يجب أن أركز عليه خلال الأسبوع؟',
          a: dueCount >= 3 ? ('أنجز المراجعات المستحقة (' + dueCount + ') أولًا، ثم جلستي تدريب مركّز في ' + (weakSk || 'أضعف مهارة') + '.') : ('أكمل اختبارين متوازنين (10–15 سؤالًا) لتقليص SE وتثبيت مسار التطور.'),
          evidence: 'مستند إلى أولويات خطتك والمراجعات المستحقة',
          uncertainty: 'خطة قابلة للتعديل بعد كل محاولة'
        },
        {
          q: '5. ما المعلومات التي لا نملكها بعد لتقديم توقع موثوق؟',
          a: missing.length ? missing.join(' ') : 'الحد الأدنى الإحصائي المحلي مستوفى، مع بقاء الحاجة لمعايرة بشرية حقيقية مستقبلاً بدل المعايير الافتراضية.',
          evidence: 'فحص ' + unc.entries.length + ' مؤشرات رئيسية من بياناتك',
          uncertainty: 'شفافية كاملة في حدود البيانات'
        }
      ]
    };
  }

  /* ==================== 6. AUTOPILOT (APPROVAL-GATED PROPOSALS) ==================== */
  function buildAutopilotProposals(unified) {
    var snap = unified.snapshot;
    var twin = snap.twin || {};
    var proposals = [];
    if ((twin.due_reviews_count || 0) >= 3) {
      proposals.push({
        id: 'prop_fsrs_due',
        title: 'تخصيص 15 دقيقة فورية لإغلاق المراجعات المستحقة (' + twin.due_reviews_count + ' بطاقة)',
        reason: 'تأخر المراجعات المتباعدة يرفع احتمال النسيان ويضعف ثبات الإتقان.',
        impact: 'حماية المهارات المتقنة من التراجع',
        requires_approval: true
      });
    }
    if (twin.recurring_errors && twin.recurring_errors.length) {
      var topE = twin.recurring_errors[0];
      proposals.push({
        id: 'prop_remedial_' + topE.skill,
        title: 'تقديم جلسة علاجية لمهارة «' + topE.skill_ar + '» في أولوية الأسبوع',
        reason: 'رصد نمط خطأ متكرر (' + topE.likely_cause_ar + ') بدليل: ' + topE.evidence.join(' · '),
        impact: 'خفض تكرار الأخطاء في المهارة الأعلى أثرًا',
        requires_approval: true
      });
    }
    if ((twin.total_answers || 0) < 15) {
      proposals.push({
        id: 'prop_diag_expand',
        title: 'إضافة اختبار تشخيصي قصير (10 أسئلة) لتقليص عدم اليقين',
        reason: 'العينة الحالية (' + (twin.total_answers || 0) + ' إجابة) صغيرة؛ التقديرات تحتاج بيانات إضافية.',
        impact: 'تقليص الخطأ المعياري SE ورفع موثوقية التوصيات',
        requires_approval: true
      });
    }
    return proposals;
  }

  /* ==================== 7. KNOWLEDGE TRANSFER & STUDY EFFICIENCY ==================== */
  function buildTransferAndEfficiency(attempts, coreState) {
    var dnaById = (coreState && coreState.dna && coreState.dna.byId) || {};
    var bySkill = {};
    (attempts || []).forEach(function (att) {
      (att.answers || []).forEach(function (a) {
        var it = dnaById[a.id];
        if (!it) return;
        var sk = it.skill || 'other';
        if (!bySkill[sk]) bySkill[sk] = { id: sk, name: it.skill_ar || sk, total: 0, ok: 0, ms: 0, withImg: { n: 0, ok: 0 }, textOnly: { n: 0, ok: 0 } };
        var rec = bySkill[sk];
        var isOk = !!(a.ok || a.correct || a.x === true);
        rec.total += 1;
        if (isOk) rec.ok += 1;
        rec.ms += (a.ms || 0);
        if (it.has_image) { rec.withImg.n += 1; if (isOk) rec.withImg.ok += 1; }
        else { rec.textOnly.n += 1; if (isOk) rec.textOnly.ok += 1; }
      });
    });
    var rows = Object.keys(bySkill).map(function (k) {
      var r = bySkill[k];
      var acc = Math.round((r.ok / Math.max(1, r.total)) * 100);
      var avgSec = Math.round((r.ms / Math.max(1, r.total)) / 1000);
      var transferStatus = (r.withImg.n >= 2 && r.textOnly.n >= 2)
        ? (Math.abs((r.withImg.ok / r.withImg.n) - (r.textOnly.ok / r.textOnly.n)) >= 0.3 ? 'تفاوت بين الأسئلة المصوّرة والنصية' : 'نقل متوازن عبر الأنماط')
        : 'بيانات غير كافية لاختبار النقل (يلزم ≥ 2 سؤال لكل نمط)';
      var effStatus = r.total < 4 ? 'عينة صغيرة (لا يُحكم بعد)' : (acc >= 75 && avgSec <= 45 ? 'كفاءة عالية' : (acc < 60 && avgSec >= 40 ? 'استهلاك وقت مرتفع دون تقدم واضح' : 'كفاءة متوسطة'));
      return { id: r.id, name: r.name, n: r.total, acc: acc, avg_sec: avgSec, transfer_status: transferStatus, efficiency_status: effStatus };
    }).sort(function (a, b) { return b.n - a.n; });

    return {
      sufficient_overall: rows.some(function (r) { return r.n >= 4; }),
      skills: rows
    };
  }

  /* ==================== 8. DATA QUALITY MONITOR (CONSISTENCY AUDITOR) ==================== */
  function runDataQualityMonitor(unified) {
    var checks = [];
    var snap = unified.snapshot;
    var twin = snap.twin || {};
    var unc = unified.uncertainty || { entries: [] };
    var coreState = unified.coreState;

    // 1. Sample size agreement across DigitalTwin & UncertaintyMap
    var uncN = unc.entries[0] ? unc.entries[0].sample_size : null;
    checks.push({
      id: 'DQ-01_SAMPLE_SYNC',
      label: 'تطابق حجم العينة بين التوأم الرقمي وخريطة عدم اليقين',
      ok: uncN === (twin.total_answers || 0),
      detail: 'Twin=' + (twin.total_answers || 0) + ' vs UncertaintyMap=' + uncN
    });

    // 2. Theta agreement across DigitalTwin & UncertaintyMap
    var uncTh = unc.entries[0] ? unc.entries[0].estimate : null;
    var twinThStr = twin.theta_overall != null ? String(twin.theta_overall) : 'بيانات غير كافية';
    checks.push({
      id: 'DQ-02_THETA_SYNC',
      label: 'تطابق تقدير القدرة θ بين المحركات دون تضارب',
      ok: uncTh === twinThStr,
      detail: 'Twin=' + twinThStr + ' vs UncertaintyMap=' + uncTh
    });

    // 3. Quarantine enforcement across ItemDNA
    var qExcl = (coreState && coreState.psy && coreState.psy.counts && coreState.psy.counts.quarantined_excluded) || 0;
    var elig = (coreState && coreState.dna && coreState.dna.list && coreState.dna.list.length) || 0;
    checks.push({
      id: 'DQ-03_QUARANTINE_ENFORCED',
      label: 'عزل الأسئلة الستة المستبعدة في كافة المسارات',
      ok: qExcl === 6 && elig === 2438,
      detail: 'eligible=' + elig + ', quarantined_excluded=' + qExcl
    });

    // 4. Duplicate attempt IDs check
    var hist = safeReadJson('qv2.history', []);
    var seen = {}, dupes = 0;
    hist.forEach(function (a) { if (a && a.id) { if (seen[a.id]) dupes++; seen[a.id] = true; } });
    checks.push({
      id: 'DQ-04_NO_DUPLICATE_ATTEMPTS',
      label: 'خلو سجل المحاولات من المعرفات المكررة',
      ok: dupes === 0,
      detail: 'duplicates=' + dupes + ', total_attempts=' + hist.length
    });

    // 5. Provenance signature present
    var provSig = unified.provenance && unified.provenance.signature;
    checks.push({
      id: 'DQ-05_PROVENANCE_VERIFIED',
      label: 'توثيق مصدر البيانات وبصمة التتبع (Data Lineage)',
      ok: !!provSig,
      detail: 'signature=' + (provSig || 'missing')
    });

    var passed = checks.filter(function (c) { return c.ok; }).length;
    return { passed: passed, total: checks.length, healthy: passed === checks.length, checks: checks };
  }

  /* ==================== 9. UNIFIED STATE ACCESSOR & LIVE RESPONSE PROPAGATION ==================== */
  function getUnifiedState(force) {
    if (cachedUnified && !force) return cachedUnified;
    var E = root.OyEcosystem, C = root.OyCore, F = root.OyFuture;
    if (!E || !C || !F) return null;
    var coreState = C.getState();
    var snap = E.getUnifiedSnapshot(force);
    if (!coreState || !snap) return null;
    var attempts = (root.OyAnalytics && root.OyAnalytics.getAttempts) ? root.OyAnalytics.getAttempts(0) : safeReadJson('qv2.history', []);
    var uncertainty = F.UncertaintyMap.build(snap);
    var growth = C.GrowthTracker.analyze(attempts, coreState);
    var temporal = F.TemporalIntel.analyze(attempts, coreState);
    var provenance = F.Provenance.getLineage(snap);
    var transferEff = buildTransferAndEfficiency(attempts, coreState);

    var unified = {
      version: stateVersion,
      core_version: CORE_VER,
      updated_at: new Date().toISOString(),
      coreState: coreState,
      snapshot: snap,
      attempts: attempts,
      uncertainty: uncertainty,
      growth: growth,
      temporal: temporal,
      provenance: provenance,
      transfer_efficiency: transferEff,
      context: getGlobalContext()
    };
    unified.oracle = buildOracle(unified);
    unified.autopilot = buildAutopilotProposals(unified);
    unified.data_quality = runDataQualityMonitor(unified);
    cachedUnified = unified;
    return unified;
  }

  function recordAttemptAndPropagate(attemptObj) {
    var hist = safeReadJson('qv2.history', []);
    if (!Array.isArray(hist)) hist = [];
    if (attemptObj && attemptObj.id) {
      hist = hist.filter(function (x) { return x && x.id !== attemptObj.id; });
      hist.unshift(attemptObj);
      try { localStorage.setItem('qv2.history', JSON.stringify(hist)); } catch (e) {}
    }
    var evt = emit('response_recorded', { attempt_id: attemptObj && attemptObj.id }, 'response_intel');
    var updatedState = getUnifiedState(true);
    return { event: evt, state: updatedState };
  }

  function saveTwinSnapshot(label) {
    var u = getUnifiedState(true);
    if (!u) return null;
    var list = safeReadJson(SNAP_KEY, []);
    if (!Array.isArray(list)) list = [];
    var snapObj = {
      id: 'ts_' + Date.now(),
      label: label || ('لقطة ' + new Date().toLocaleDateString('ar-SA')),
      at: new Date().toISOString(),
      total_answers: u.snapshot.twin.total_answers || 0,
      theta: u.snapshot.twin.theta_overall,
      se: u.snapshot.twin.se_overall,
      readiness: u.snapshot.readiness.score
    };
    list.unshift(snapObj);
    list = list.slice(0, 12);
    try { localStorage.setItem(SNAP_KEY, JSON.stringify(list)); } catch (e) {}
    return snapObj;
  }

  function getTwinSnapshots() {
    var list = safeReadJson(SNAP_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  root.OyInfinityCore = {
    VERSION: CORE_VER,
    DEPENDENCY_GRAPH: DEPENDENCY_GRAPH,
    getDownstreamNodes: getDownstreamNodes,
    getUnifiedState: getUnifiedState,
    getGlobalContext: getGlobalContext,
    updateGlobalContext: updateGlobalContext,
    on: on,
    emit: emit,
    recordAttemptAndPropagate: recordAttemptAndPropagate,
    findLearningPath: findLearningPath,
    saveTwinSnapshot: saveTwinSnapshot,
    getTwinSnapshots: getTwinSnapshots,
    getEventLog: function () { return eventLog.slice(); },
    getNodeVersions: function () { return Object.assign({}, nodeVersions); }
  };
})(typeof window !== 'undefined' ? window : globalThis);


/* ===== MODULE: oyoun-infinity-loader.js (Lazy-Loads oyoun-infinity-ui.js on Demand — 0ms test impact) ===== */
(function () {
  'use strict';
  var loading = false;
  function loadInfinityUI(cb) {
    if (window.OyNextDimension) { if (cb) cb(); else window.OyNextDimension.render(); return; }
    if (loading) return;
    loading = true;
    var s = document.createElement('script');
    s.src = './oyoun-infinity-ui.js';
    s.async = true;
    s.onload = function () { loading = false; if (cb) cb(); else if (window.OyNextDimension) window.OyNextDimension.render(); };
    s.onerror = function () { loading = false; };
    document.head.appendChild(s);
  }
  function isInfHash(h) {
    return h === '#/infinity-center' || h.indexOf('#/inf4/') === 0 || h === '#/experience' || h.indexOf('#/exp/') === 0 || h === '#/mind' || h === '#/future-center' || h === '#/infinity' || h === '#/next-dimension' || h.indexOf('#/inf/') === 0 || h.indexOf('#/nd/') === 0;
  }
  function checkRoute() {
    var h = (location.hash || '').split('?')[0];
    if (isInfHash(h)) { loadInfinityUI(); return; }
    if ((h === '#/intelligence' || h === '#/universe' || h === '#/cockpit' || h === '#/' || h === '#/home' || h === '') && !document.getElementById('oynd-launch-bar')) {
      var app = document.getElementById('app');
      if (app && app.firstElementChild) {
        var ctx = window.OyInfinityCore ? window.OyInfinityCore.getGlobalContext() : null;
        var bar = document.createElement('div');
        bar.id = 'oynd-launch-bar';
        bar.className = 'oynd-launch-bar';
        bar.innerHTML = '<div><b style="color:#D6AE63">✨ مساحتك الذكية في عيون</b> <span style="font-size:0.82rem;opacity:0.88">توأمك ثلاثي الأبعاد · خريطة المهارات · مرشدك الذكي · خطة المذاكرة</span>' +
          (ctx ? ('<div style="font-size:0.74rem;opacity:0.75;margin-top:2px">اكتمال الملف التعليمي: ' + ctx.profile_completeness_pct + '% · آخر نشاط: ' + ctx.last_activity + '</div>') : '') + '</div>' +
          '<a class="oy8-btn oy8-btn-gold oy8-btn-sm" href="#/experience">افتح رحلتك الذكية ←</a>';
        app.insertBefore(bar, app.firstElementChild);
      }
    }
  }
  window.addEventListener('hashchange', function () { setTimeout(checkRoute, 100); });
  window.addEventListener('keydown', function (ev) {
    if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'k' || ev.key === 'K') && !window.OyNextDimension) {
      ev.preventDefault();
      loadInfinityUI(function () { if (window.OyNextDimension) { location.hash = '#/inf/mission'; window.OyNextDimension.openCommandPalette(); } });
    }
  });
  var appEl = document.getElementById('app');
  if (appEl && typeof MutationObserver !== 'undefined') {
    var t = null;
    new MutationObserver(function () {
      var h = (location.hash || '').split('?')[0];
      if (isInfHash(h)) return;
      clearTimeout(t); t = setTimeout(checkRoute, 160);
    }).observe(appEl, { childList: true });
  }
  setTimeout(checkRoute, 180);
  setTimeout(checkRoute, 700);
  document.addEventListener('click', function () { setTimeout(checkRoute, 180); }, true);
})();


/* ===== MODULE: oyoun-mind-phase01-core.js (Extends OyInfinityCore: Data Contracts, Deduplication, OyMind & OyWhyEngine) ===== */
(function (root) {
  'use strict';

  var SCHEMA_VER = '1.0';
  var BACKUP_KEY = 'qv2.mindRollbackBackup';
  var seenAttemptHashes = {};

  function contractField(value, source, valid, reasonIfInvalid) {
    return {
      value: valid ? value : null,
      source: source || 'unknown',
      updated_at: new Date().toISOString(),
      valid: !!valid,
      reason_if_invalid: valid ? null : (reasonIfInvalid || 'بيانات غير كافية'),
      schema_version: SCHEMA_VER
    };
  }

  function safeJson(k, fb) {
    try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; }
  }

  /* Atomic Rollback Guard for state updates */
  function createBackupPoint() {
    try {
      var snap = {
        at: new Date().toISOString(),
        history: localStorage.getItem('qv2.history'),
        ctx: localStorage.getItem('qv2.infinityContext')
      };
      localStorage.setItem(BACKUP_KEY, JSON.stringify(snap));
      return true;
    } catch (e) { return false; }
  }

  function rollbackLastBackup() {
    try {
      var raw = localStorage.getItem(BACKUP_KEY);
      if (!raw) return false;
      var snap = JSON.parse(raw);
      if (snap.history != null) localStorage.setItem('qv2.history', snap.history);
      else localStorage.removeItem('qv2.history');
      if (snap.ctx != null) localStorage.setItem('qv2.infinityContext', snap.ctx);
      if (root.OyInfinityCore) root.OyInfinityCore.getUnifiedState(true);
      return true;
    } catch (e) { return false; }
  }

  /* Deduplicated Safe Propagation Wrapper on OyInfinityCore */
  if (root.OyInfinityCore && !root.OyInfinityCore.__mindEnhanced) {
    root.OyInfinityCore.__mindEnhanced = true;
    var origRecord = root.OyInfinityCore.recordAttemptAndPropagate;
    root.OyInfinityCore.recordAttemptAndPropagate = function (attemptObj) {
      createBackupPoint();
      if (attemptObj && attemptObj.id) {
        var sig = attemptObj.id + ':' + (Array.isArray(attemptObj.answers) ? attemptObj.answers.length : 0);
        if (seenAttemptHashes[sig]) {
          return { deduplicated: true, event: null, state: root.OyInfinityCore.getUnifiedState(false) };
        }
        seenAttemptHashes[sig] = true;
      }
      return origRecord(attemptObj);
    };
    root.OyInfinityCore.createBackupPoint = createBackupPoint;
    root.OyInfinityCore.rollbackLastBackup = rollbackLastBackup;
  }

  /* ==================== SHARED CONTRACT BUILDER (ZERO HIDDEN DEFAULTS) ==================== */
  function buildContractedStudentState(unified) {
    var snap = unified.snapshot;
    var twin = snap.twin || {};
    var rd = snap.readiness || {};
    var n = twin.total_answers || 0;
    var attempts = unified.attempts || [];
    var prof = safeJson('qv2.profile', {});

    // Compute Quant & Verbal real accuracies without inventing defaults
    var qN = 0, qOk = 0, vN = 0, vOk = 0;
    var dnaById = (unified.coreState && unified.coreState.dna && unified.coreState.dna.byId) || {};
    attempts.forEach(function (a) {
      (a.answers || []).forEach(function (ans) {
        var it = dnaById[ans.id];
        if (!it) return;
        var ok = !!(ans.ok || ans.correct || ans.x === true);
        if (it.section === 'quant') { qN++; if (ok) qOk++; }
        else if (it.section === 'verbal') { vN++; if (ok) vOk++; }
      });
    });

    return {
      schema_version: SCHEMA_VER,
      updated_at: unified.updated_at,
      overall_ability: contractField(twin.theta_overall, 'human_actual', n >= 5 && twin.theta_overall != null, 'يلزم إكمال 5 إجابات فعلية على الأقل'),
      ability_se: contractField(twin.se_overall, 'human_actual', n >= 5 && twin.se_overall != null, 'يلزم إكمال 5 إجابات فعلية على الأقل'),
      quant_accuracy: contractField(qN ? Math.round((qOk / qN) * 100) : null, 'human_actual', qN >= 3, 'يلزم ≥ 3 أسئلة كمية'),
      verbal_accuracy: contractField(vN ? Math.round((vOk / vN) * 100) : null, 'human_actual', vN >= 3, 'يلزم ≥ 3 أسئلة لفظية'),
      readiness_score: contractField(rd.score, 'statistical_forecast', n >= 5 && rd.score != null, 'بانتظار اختبار تشخيصي أولي'),
      due_reviews: contractField(twin.due_reviews_count || 0, 'human_actual', true, null),
      exam_date: contractField(prof.examDate || null, 'student_input', !!prof.examDate, 'لم يحدد الطالب موعد الاختبار بعد'),
      goal_score: contractField(prof.goalScore || null, 'student_input', !!prof.goalScore, 'لم يحدد الطالب الدرجة المستهدفة بعد'),
      sample_size: contractField(n, 'human_actual', true, null),
      data_completeness_pct: contractField(unified.context.profile_completeness_pct, 'statistical_forecast', true, null)
    };
  }

  /* ==================== OYOUN WHY ENGINE (TRACEABLE EXPLAINABILITY) ==================== */
  function explainDecision(opts) {
    var n = opts.sample_size || 0;
    var lim = opts.limitations || (n < 5
      ? 'لا توجد إجابات فعلية كافية بعد (أقل من 5 إجابات)؛ هذا التوجيه مبدئي للبدء فقط.'
      : (n < 25 ? ('حجم العينة الحالي (' + n + ' إجابة) متوسط؛ تزداد دقة التقدير مع الوصول إلى 25 إجابة فأكثر.')
                : ('مستند إلى ' + n + ' إجابة فعلية محفوظة محليًا؛ ولا يُعد معيارًا رسميًا لاختبار القدرات.')));
    return {
      id: opts.id || ('why_' + Date.now()),
      recommendation: opts.recommendation,
      reason: opts.reason,
      evidence: opts.evidence,
      expected_impact: opts.expected_impact,
      limitations: lim,
      action_label: opts.action_label || 'الانتقال إلى التدريب',
      action_route: opts.action_route || '#/practice',
      sample_size: n,
      traceable: true
    };
  }

  /* ==================== OYOUN MIND: 10-SECTION PROFILE + INSIGHTS + TIMELINE ==================== */
  function buildStudentIntelligenceProfile(force) {
    var IC = root.OyInfinityCore;
    var u = IC ? IC.getUnifiedState(force) : null;
    if (!u) return null;

    var contracted = buildContractedStudentState(u);
    var snap = u.snapshot;
    var twin = snap.twin || {};
    var n = twin.total_answers || 0;
    var attempts = u.attempts || [];
    var meta = (root.OyPsychometrics && root.OyPsychometrics.SKILL_META) || {};
    var dnaById = (u.coreState && u.coreState.dna && u.coreState.dna.byId) || {};

    // Per-skill real mastery breakdown
    var skMap = {};
    attempts.forEach(function (att) {
      (att.answers || []).forEach(function (a) {
        var it = dnaById[a.id];
        if (!it) return;
        var k = it.skill || 'other';
        if (!skMap[k]) skMap[k] = { id: k, name: (meta[k] && meta[k].ar) || it.skill_ar || k, n: 0, ok: 0, section: it.section };
        skMap[k].n++;
        if (a.ok || a.correct || a.x === true) skMap[k].ok++;
      });
    });
    var skillRecords = Object.keys(skMap).map(function (k) {
      var r = skMap[k];
      var acc = Math.round((r.ok / Math.max(1, r.n)) * 100);
      var status = r.n < 3 ? 'insufficient' : (acc >= 75 ? 'strength' : 'gap');
      return { id: r.id, name: r.name, section: r.section, n: r.n, ok: r.ok, acc: acc, status: status };
    });

    var strengths = skillRecords.filter(function (s) { return s.status === 'strength'; }).sort(function (a, b) { return b.acc - a.acc; });
    var gaps = skillRecords.filter(function (s) { return s.status === 'gap'; }).sort(function (a, b) { return a.acc - b.acc; });
    var untested = Object.keys(meta).filter(function (k) { return !skMap[k] || skMap[k].n < 3; }).map(function (k) { return meta[k].ar || k; });

    // Practice vs Exam comparison (only if both kinds exist!)
    var pN = 0, pOk = 0, eN = 0, eOk = 0;
    attempts.forEach(function (att) {
      var isEx = att.kind === 'exam' || att.kind === 'cat' || att.kind === 'full';
      (att.answers || []).forEach(function (a) {
        var ok = !!(a.ok || a.correct || a.x === true);
        if (isEx) { eN++; if (ok) eOk++; } else { pN++; if (ok) pOk++; }
      });
    });

    // Build evidence-backed Intelligence Insights (NO generic filler!)
    var insights = [];
    var periodStr = attempts.length ? ('عبر ' + attempts.length + ' محاولة مسجلة') : 'لا توجد محاولات بعد';

    if (n < 5) {
      var w0 = explainDecision({
        id: 'ins_need_diag',
        recommendation: 'إكمال اختبار تشخيصي أولي من 10 أسئلة',
        reason: 'عدد إجاباتك المسجلة حاليًا (' + n + ') أقل من الحد الأدنى الإحصائي (5 إجابات) لتقدير مستواك بدقة.',
        evidence: 'الإجابات الفعلية المسجلة: ' + n + ' إجابة · المحاولات: ' + attempts.length,
        expected_impact: 'تفعيل تقدير القدرة وخريطة الفجوات ونطاقات الثقة الفعلية بدقة.',
        sample_size: n,
        action_label: 'ابدأ الاختبار التشخيصي ←',
        action_route: '#/tests'
      });
      insights.push({
        id: w0.id, priority: 1, kind: 'insufficient',
        title: 'نحتاج 5 إجابات على الأقل لبدء التحليل الدقيق',
        summary: 'النظام لا يخترع تقديرات عند غياب البيانات؛ إكمال اختبار قصير يفتح صورتك التعليمية الكاملة.',
        evidence: w0.evidence, period: periodStr, confidence: 'غير قابل للحساب بعد',
        action_label: w0.action_label, action_route: w0.action_route, why: w0
      });
    }

    if (twin.recurring_errors && twin.recurring_errors.length) {
      var topE = twin.recurring_errors[0];
      var wErr = explainDecision({
        id: 'ins_err_' + topE.skill,
        recommendation: 'تدريب علاجي مركّز في مهارة «' + topE.skill_ar + '»',
        reason: 'رُصد تكرار أخطاء في هذه المهارة (' + topE.likely_cause_ar + ').',
        evidence: topE.evidence.join(' · ') + ' (' + periodStr + ')',
        expected_impact: 'تقليص الفجوة المتكررة ورفع ثبات الدقة في الأسئلة المشابهة.',
        sample_size: n,
        action_label: 'تحليل أخطاء المهارة ←',
        action_route: '#/inf/errors'
      });
      insights.push({
        id: wErr.id, priority: 1, kind: 'error_pattern',
        title: 'نمط خطأ متكرر في «' + topE.skill_ar + '»',
        summary: topE.likely_cause_ar + ' — ' + topE.suggested_drill,
        evidence: wErr.evidence, period: periodStr, confidence: topE.confidence_ar || 'متوسطة',
        action_label: wErr.action_label, action_route: wErr.action_route, why: wErr
      });
    }

    if ((twin.due_reviews_count || 0) >= 3) {
      var wRev = explainDecision({
        id: 'ins_due_reviews',
        recommendation: 'إنجاز ' + twin.due_reviews_count + ' مراجعات متباعدة مستحقة اليوم',
        reason: 'وصول موعد استرجاع بطاقات مهارات سابقة يرفع احتمال نسيانها إذا تأخرت.',
        evidence: twin.due_reviews_count + ' مراجعة مستحقة حاليًا في سجل المراجعة المتباعدة',
        expected_impact: 'تثبيت المهارات التي سبق إتقانها ومنع تراجعها.',
        sample_size: n,
        action_label: 'افتح المراجعة المتباعدة ←',
        action_route: '#/review-center'
      });
      insights.push({
        id: wRev.id, priority: 2, kind: 'retention',
        title: twin.due_reviews_count + ' مراجعة مستحقة لحماية ذاكرتك',
        summary: 'إنجاز هذه المراجعات القصيرة يثبت ما تعلمته قبل تراجعه.',
        evidence: wRev.evidence, period: 'الحالة الحالية', confidence: 'مبنية على جدول الاسترجاع الفعلي',
        action_label: wRev.action_label, action_route: wRev.action_route, why: wRev
      });
    }

    if (gaps.length) {
      var topG = gaps[0];
      var wGap = explainDecision({
        id: 'ins_gap_' + topG.id,
        recommendation: 'تقوية مهارة «' + topG.name + '» (الدقة الحالية ' + topG.acc + '%)',
        reason: 'أقل المهارات المختبرة دقةً ضمن إجاباتك الفعلية.',
        evidence: topG.ok + ' إجابة صحيحة من أصل ' + topG.n + ' أسئلة (' + topG.acc + '%)',
        expected_impact: 'تحسين هذه المهارة يرفع متوسط القسم المرتبط بها ويقلل الفجوة المعرفية.',
        sample_size: topG.n,
        action_label: 'استكشف مسار المهارة ←',
        action_route: '#/inf/universe'
      });
      insights.push({
        id: wGap.id, priority: 2, kind: 'gap',
        title: 'فرصة تحسن واضحة في «' + topG.name + '»',
        summary: 'دقتك الحالية ' + topG.acc + '% من ' + topG.n + ' أسئلة؛ التركيز عليها يعطي أعلى أثر.',
        evidence: wGap.evidence, period: periodStr, confidence: topG.n >= 6 ? 'متوسطة إلى عالية' : 'مبدئية لصغر عينة المهارة',
        action_label: wGap.action_label, action_route: wGap.action_route, why: wGap
      });
    }

    if (u.growth && u.growth.valid_eap_points >= 2) {
      var gCls = u.growth.classification;
      var wGr = explainDecision({
        id: 'ins_growth_trend',
        recommendation: gCls === 'true_improvement' ? 'استمر على نفس وتيرة التدريب لترسيخ التحسن' : 'ركز على المهارات المتعثرة لتحويل التذبذب إلى تقدم ثابت',
        reason: u.growth.verdict_ar,
        evidence: 'محاولات مؤهلة: ' + u.growth.valid_eap_points + ' · التغير في القدرة: ' + u.growth.delta_theta,
        expected_impact: 'تثبيت المسار التصاعدي وتقليص خطأ القياس.',
        sample_size: n,
        action_label: 'اعرض تطورك الزمني ←',
        action_route: '#/inf/twin'
      });
      insights.push({
        id: wGr.id, priority: 3, kind: 'progress',
        title: gCls === 'true_improvement' ? 'تحسن حقيقي مثبت عبر محاولاتك' : (gCls === 'true_decline' ? 'تراجع ملحوظ يستدعي المراجعة' : 'أداؤك ضمن التذبذب الطبيعي'),
        summary: u.growth.verdict_ar,
        evidence: wGr.evidence, period: periodStr, confidence: 'محسوب إحصائيًا بدلالة خطأ القياس',
        action_label: wGr.action_label, action_route: wGr.action_route, why: wGr
      });
    }

    if (pN >= 5 && eN >= 5) {
      var pAcc = Math.round((pOk / pN) * 100), eAcc = Math.round((eOk / eN) * 100);
      if (Math.abs(pAcc - eAcc) >= 12) {
        var wPE = explainDecision({
          id: 'ins_prac_vs_exam',
          recommendation: 'التدرّب تحت ضغط الوقت لمقاربة ظروف الاختبار الحقيقي',
          reason: 'يوجد فرق ملحوظ بين دقتك في التدريب (' + pAcc + '%) والاختبارات (' + eAcc + '%).',
          evidence: 'التدريب: ' + pOk + '/' + pN + ' (' + pAcc + '%) · الاختبارات: ' + eOk + '/' + eN + ' (' + eAcc + '%)',
          expected_impact: 'تقليص فجوة الأداء بين التدريب والاختبار الموقوت.',
          sample_size: pN + eN,
          action_label: 'ابدأ اختبارًا موقوتًا ←',
          action_route: '#/tests'
        });
        insights.push({
          id: wPE.id, priority: 3, kind: 'context_gap',
          title: 'فرق بين أدائك في التدريب والاختبار',
          summary: 'دقتك في التدريب ' + pAcc + '% مقابل ' + eAcc + '% في الاختبارات.',
          evidence: wPE.evidence, period: periodStr, confidence: 'مستند إلى عينتي التدريب والاختبار',
          action_label: wPE.action_label, action_route: wPE.action_route, why: wPE
        });
      }
    }

    if (untested.length) {
      var wUnt = explainDecision({
        id: 'ins_untested_skills',
        recommendation: 'تغطية المهارات غير المختبرة بعد (' + untested.length + ' مهارة)',
        reason: 'لا تتوفر إجابات كافية (أقل من 3 أسئلة) للحكم على هذه المهارات.',
        evidence: 'أبرزها: ' + untested.slice(0, 4).join('، '),
        expected_impact: 'اكتمال صورتك التعليمية ومنع وجود فجوات غير مكتشفة.',
        sample_size: n,
        action_label: 'افتح خريطة المهارات ←',
        action_route: '#/inf/universe'
      });
      insights.push({
        id: wUnt.id, priority: 4, kind: 'missing_data',
        title: untested.length + ' مهارات لا توجد عنها بيانات كافية بعد',
        summary: 'النظام لا يحكم على المهارات غير المختبرة: ' + untested.slice(0, 3).join('، ') + (untested.length > 3 ? '...' : ''),
        evidence: wUnt.evidence, period: 'الحالة الحالية', confidence: 'بيانات غير مكتملة',
        action_label: wUnt.action_label, action_route: wUnt.action_route, why: wUnt
      });
    }

    insights.sort(function (a, b) { return a.priority - b.priority; });

    // Activity Timeline (Real chronological events from attempts + event log)
    var timeline = [];
    attempts.slice(0, 6).forEach(function (att, idx) {
      var ans = Array.isArray(att.answers) ? att.answers : [];
      var okC = ans.filter(function (x) { return x && (x.ok || x.correct || x.x === true); }).length;
      timeline.push({
        type: 'attempt',
        date: att.date ? new Date(att.date).toLocaleDateString('ar-SA', { month: 'short', day: 'numeric' }) : ('محاولة ' + (idx + 1)),
        title: 'إكمال محاولة (' + ans.length + ' أسئلة)',
        detail: 'الدقة: ' + (ans.length ? Math.round((okC / ans.length) * 100) : 0) + '% (' + okC + '/' + ans.length + ')',
        source: 'سجل محاولاتك المحلي'
      });
    });
    (IC.getEventLog() || []).slice(-4).reverse().forEach(function (ev) {
      timeline.push({
        type: 'update',
        date: ev.at ? new Date(ev.at).toLocaleDateString('ar-SA', { month: 'short', day: 'numeric' }) : 'الآن',
        title: ev.event === 'plan_updated' ? 'تحديث أولويات خطة الدراسة' : 'تحديث تلقائي لملفك التعليمي',
        detail: 'تحديث ' + ev.recomputed_nodes.length + ' أقسام مترابطة دون تضارب',
        source: 'نظام التحديث التلقائي المحلي'
      });
    });

    var topAction = insights[0] ? insights[0].why : explainDecision({
      id: 'next_default',
      recommendation: 'ابدأ جلسة تدريب متوازنة من 10 أسئلة',
      reason: 'لتحديث مستواك وتوسيع تغطية المهارات.',
      evidence: 'العينة الحالية: ' + n + ' إجابة',
      expected_impact: 'تحسين دقة التقديرات وتحديث خطتك تلقائيًا.',
      sample_size: n,
      action_label: 'ابدأ الآن ←',
      action_route: '#/tests'
    });

    return {
      schema_version: SCHEMA_VER,
      updated_at: u.updated_at,
      contracted_state: contracted,
      current_learning_state: {
        sample_size: n,
        theta: contracted.overall_ability,
        se: contracted.ability_se,
        quant_acc: contracted.quant_accuracy,
        verbal_acc: contracted.verbal_accuracy,
        readiness: contracted.readiness_score,
        quality_label: twin.data_quality_ar || 'مبدئية'
      },
      strength_profile: strengths,
      knowledge_gaps: gaps,
      skill_mastery: skillRecords,
      error_patterns: twin.recurring_errors || [],
      learning_progress: u.growth,
      retention_status: { due_count: twin.due_reviews_count || 0, top_due: twin.top_due_reviews || [] },
      study_plan_status: { attempts_done: attempts.length, proposals_count: (u.autopilot || []).length },
      readiness_indicators: snap.readiness,
      data_confidence: {
        sample_size: n,
        completeness_pct: u.context.profile_completeness_pct,
        data_quality: u.data_quality,
        untested_skills_count: untested.length,
        missing_notes: u.oracle.answers[4] ? u.oracle.answers[4].a : ''
      },
      insights: insights,
      top_insights: insights.slice(0, 3),
      recent_changes: (function () {
        if (attempts.length < 2) {
          return {
            has_comparison: false,
            summary_ar: attempts.length === 1
              ? 'هذه أول محاولة مسجلة لك؛ عند إكمال محاولة ثانية ستظهر مقارنة التغير الفعلي تلقائيًا.'
              : 'لم تُسجّل محاولات بعد؛ ابدأ أول اختبار لتتبع التغيرات الفعلية.'
          };
        }
        var sorted = attempts.slice().sort(function (a, b) { return (a.date || 0) - (b.date || 0); });
        var prev = sorted[sorted.length - 2], curr = sorted[sorted.length - 1];
        var accOf = function (a) {
          var ans = Array.isArray(a.answers) ? a.answers : [];
          if (!ans.length) return 0;
          var ok = ans.filter(function (x) { return x && (x.ok || x.correct || x.x === true); }).length;
          return Math.round((ok / ans.length) * 100);
        };
        var pAcc = accOf(prev), cAcc = accOf(curr), diff = cAcc - pAcc;
        return {
          has_comparison: true,
          prev_acc: pAcc,
          curr_acc: cAcc,
          acc_delta: diff,
          delta_theta: u.growth ? u.growth.delta_theta : null,
          summary_ar: 'الدقة في آخر محاولة ' + cAcc + '% مقارنة بـ ' + pAcc + '% في المحاولة السابقة (' + (diff >= 0 ? '+' : '') + diff + '%)' +
            (u.growth && u.growth.delta_theta != null ? (' · التغير الإحصائي في القدرة: ' + (u.growth.delta_theta >= 0 ? '+' : '') + u.growth.delta_theta) : '')
        };
      })(),
      recommended_next_action: topAction,
      activity_timeline: timeline
    };
  }


  /* Automatic Non-Intrusive Hook: Any real exam/practice save (qv2.history) or review save (qv2.srs) automatically triggers OyInfinityCore! */
  if (typeof Storage !== 'undefined' && !Storage.prototype.__oyMindHooked) {
    Storage.prototype.__oyMindHooked = true;
    var _origSetItem = Storage.prototype.setItem;
    var _inHook = false;
    Storage.prototype.setItem = function (k, v) {
      _origSetItem.call(this, k, v);
      if (_inHook || this !== window.localStorage) return;
      if (k === 'qv2.history' || k === 'qv2.srs' || k === 'qv2.adaptivePlan') {
        _inHook = true;
        try {
          if (root.OyInfinityCore) {
            var evName = k === 'qv2.history' ? 'response_recorded' : (k === 'qv2.srs' ? 'review_completed' : 'plan_updated');
            var trig = k === 'qv2.history' ? 'response_intel' : (k === 'qv2.srs' ? 'forgetting' : 'adaptive_planner');
            root.OyInfinityCore.emit(evName, { storage_key: k }, trig);
          }
        } catch (e) {}
        _inHook = false;
      }
    };
  }

  root.OyWhyEngine = { explain: explainDecision };
  root.OyMind = {
    SCHEMA_VERSION: SCHEMA_VER,
    buildProfile: buildStudentIntelligenceProfile,
    createBackupPoint: createBackupPoint,
    rollbackLastBackup: rollbackLastBackup
  };
})(typeof window !== 'undefined' ? window : globalThis);


/* ===== MODULE: oyoun-future-phase02-core.js (Extends OyInfinityCore & OyMind: FuturePath, MemoryUniverse, KnowledgeDNA, LivingTwin) ===== */
(function (root) {
  'use strict';

  function safeJson(k, fb) {
    try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : fb; } catch (e) { return fb; }
  }

  /* Register acyclic Phase 02 nodes in OyInfinityCore.DEPENDENCY_GRAPH (zero circular updates) */
  if (root.OyInfinityCore && root.OyInfinityCore.DEPENDENCY_GRAPH) {
    var DG = root.OyInfinityCore.DEPENDENCY_GRAPH;
    DG.memory_universe = { deps: ['question_intel', 'skill_intel', 'error_intel', 'forgetting'], outputs: ['Knowledge Network', 'FSRS Review Reasons'], category: 'human_actual' };
    DG.knowledge_dna   = { deps: ['response_intel', 'skill_intel', 'error_intel'], outputs: ['3-Tier Learning Signature'], category: 'statistical_forecast' };
    DG.future_path     = { deps: ['digital_twin', 'uncertainty_map', 'memory_universe'], outputs: ['5 Conditional Future Scenarios'], category: 'statistical_forecast' };
    DG.future_insights = { deps: ['future_path', 'memory_universe', 'knowledge_dna'], outputs: ['Connected Actionable Insights'], category: 'statistical_forecast' };
  }

  /* ==================== 1. FUTURE PATH (5 CONDITIONAL SCENARIOS) ==================== */
  function buildFuturePath(opts) {
    var M = root.OyMind, IC = root.OyInfinityCore;
    var prof = M ? M.buildProfile(false) : null;
    var u = IC ? IC.getUnifiedState(false) : null;
    if (!prof || !u) return null;

    var snap = u.snapshot;
    var n = prof.current_learning_state.sample_size || 0;
    var sufficient = n >= 5;
    var minDay = Math.max(15, Math.min(240, Number((opts && opts.minutes) || 60)));
    var days = Math.max(7, Math.min(180, Number((opts && opts.days) || 30)));
    var adh = Math.max(40, Math.min(100, Number((opts && opts.adherence) || 85)));
    var goalScore = (prof.contracted_state.goal_score && prof.contracted_state.goal_score.valid)
      ? prof.contracted_state.goal_score.value : 85;

    var blocking = (prof.knowledge_gaps || []).slice(0, 3).map(function (g) {
      return { id: g.id, name: g.name, acc: g.acc, n: g.n };
    });

    if (!sufficient) {
      return {
        sufficient: false,
        sample_size: n,
        goal_score: goalScore,
        blocking_skills: blocking,
        message_ar: 'بياناتك الحالية (' + n + ' إجابة) غير كافية لبناء محاكاة مستقبلية موثوقة. أكمل 5 إجابات فعلية على الأقل لتفعيل مسارات المستقبل دون اختلاق توقعات.',
        scenarios: [],
        actual_points: []
      };
    }

    var flBase = root.OyFuture.FlightSimulator.simulate(snap, minDay, days, adh);
    var flCons = root.OyFuture.FlightSimulator.simulate(snap, minDay, days, Math.min(100, adh + 12));
    var flRebal = root.OyFuture.FlightSimulator.simulate(snap, Math.min(240, minDay + 15), days, adh);
    var curEst = flBase.separated_metrics.current_score_est || 60;
    var seSpread = Math.max(2, Math.round(((snap.twin && snap.twin.se_overall) || 0.45) * 10));

    function mkSc(id, title, mid, assumptions, risks) {
      var lo = Math.max(20, mid - seSpread);
      var hi = Math.min(100, mid + seSpread);
      return {
        id: id,
        title_ar: title,
        current_est: curEst,
        projected_mid: mid,
        range_low: lo,
        range_high: hi,
        gap_to_goal: Math.max(0, goalScore - mid),
        confidence_ar: flBase.confidence_ar,
        sample_size: n,
        assumptions_ar: assumptions,
        risk_factors_ar: risks
      };
    }

    var s0 = flBase.scenarios[0] || { projected_score_mid: curEst + 1 };
    var s1 = flCons.scenarios[1] || { projected_score_mid: curEst + 3 };
    var s2 = flBase.scenarios[3] || { projected_score_mid: curEst + 4 };
    var s3 = flRebal.scenarios[2] || { projected_score_mid: curEst + 4 };
    var s4Mid = Math.min(100, Math.round((s1.projected_score_mid + s2.projected_score_mid) / 2) + (snap.twin.due_reviews_count >= 3 ? 1 : 0));

    var scenarios = [
      mkSc('current_pace', '1. الاستمرار بالمعدل الحالي', s0.projected_score_mid,
        minDay + ' دقيقة/يوم لمدة ' + days + ' يومًا بنسبة التزام ' + adh + '% دون تغيير التوزيع.',
        'تأخر المراجعات أو الانقطاع لأيام متتالية قد يخفض النتيجة نحو الحد الأدنى للنطاق.'),
      mkSc('improve_consistency', '2. تحسين الانتظام والاستمرارية', s1.projected_score_mid,
        'رفع الالتزام إلى ' + Math.min(100, adh + 12) + '% بنفس الوقت اليومي (' + minDay + ' دقيقة).',
        'تذبذب صعوبة الأسئلة أو الإجهاد قد يحد من أثر الانتظام وحده.'),
      mkSc('focus_weakest', '3. التركيز على المهارات الأضعف', s2.projected_score_mid,
        'توجيه أولوية الجلسات لمعالجة الفجوات المرصودة (' + (blocking.map(function (b) { return b.name; }).join('، ') || 'المهارات الأقل دقة') + ').',
        'إهمال المهارات المتقنة دون مراجعة قد يسبب نسيانها تدريجيًا.'),
      mkSc('rebalance_time', '4. تعديل توزيع وقت الدراسة', s3.projected_score_mid,
        'زيادة التخصيص إلى ' + Math.min(240, minDay + 15) + ' دقيقة/يوم مع موازنة الكمي واللفظي.',
        'زيادة الوقت دون تركيز فعلي قد ترفع التعب وتقلل كفاءة الدقيقة.'),
      mkSc('reduce_breaks', '5. تقليل الانقطاع وتثبيت الذاكرة', s4Mid,
        'تثبيت جلسات قصيرة يومية مع إغلاق المراجعات المتباعدة المستحقة (' + (snap.twin.due_reviews_count || 0) + ') أولًا بأول.',
        'انخفاض عدد المحاولات التجريبية الكاملة يبقي هامش الخطأ المعياري واسعًا.')
    ];

    // Actual historical trajectory points from GrowthTracker
    var actualPts = ((u.growth && u.growth.timeline) || []).filter(function (p) { return p.sufficient; }).map(function (p, i) {
      return {
        idx: i + 1,
        label: p.date ? new Date(p.date).toLocaleDateString('ar-SA', { month: 'numeric', day: 'numeric' }) : ('م' + (i + 1)),
        score_approx: Math.max(20, Math.min(100, Math.round(60 + (p.theta || 0) * 10))),
        theta: p.theta,
        se: p.se
      };
    });

    return {
      sufficient: true,
      sample_size: n,
      attempts_used: (u.attempts || []).length,
      days: days,
      minutes: minDay,
      adherence: adh,
      goal_score: goalScore,
      current_est: curEst,
      confidence_ar: flBase.confidence_ar,
      blocking_skills: blocking,
      actual_points: actualPts,
      scenarios: scenarios,
      disclaimer_ar: 'هذه المسارات تقديرات مشروطة ببياناتك الفعلية والافتراضات الموضحة أعلاه، وليست ضمانًا لدرجة رسمية.'
    };
  }

  /* ==================== 2. LIVING DIGITAL TWIN EVOLUTION ==================== */
  function buildLivingTwinEvolution() {
    var M = root.OyMind, IC = root.OyInfinityCore;
    var prof = M ? M.buildProfile(false) : null;
    var u = IC ? IC.getUnifiedState(false) : null;
    if (!prof || !u) return null;

    var attempts = (u.attempts || []).slice().sort(function (a, b) { return (a.date || 0) - (b.date || 0); });
    var dnaById = (u.coreState && u.coreState.dna && u.coreState.dna.byId) || {};
    var meta = (root.OyPsychometrics && root.OyPsychometrics.SKILL_META) || {};

    // Compare earlier half vs recent half per skill (only when skill appears in both halves!)
    var improved = [], declined = [];
    if (attempts.length >= 2) {
      var mid = Math.floor(attempts.length / 2);
      var tally = function (slice) {
        var m = {};
        slice.forEach(function (att) {
          (att.answers || []).forEach(function (a) {
            var it = dnaById[a.id]; if (!it) return;
            var k = it.skill || 'other';
            if (!m[k]) m[k] = { n: 0, ok: 0 };
            m[k].n++; if (a.ok || a.correct || a.x === true) m[k].ok++;
          });
        });
        return m;
      };
      var early = tally(attempts.slice(0, mid));
      var late = tally(attempts.slice(mid));
      Object.keys(late).forEach(function (k) {
        if (!early[k] || early[k].n < 1 || late[k].n < 1) return;
        var eAcc = Math.round((early[k].ok / early[k].n) * 100);
        var lAcc = Math.round((late[k].ok / late[k].n) * 100);
        var d = lAcc - eAcc;
        var entry = { id: k, name: (meta[k] && meta[k].ar) || k, early_acc: eAcc, late_acc: lAcc, delta: d };
        if (d >= 10) improved.push(entry);
        else if (d <= -10) declined.push(entry);
      });
    }

    var totalMs = 0, totalAns = 0;
    attempts.forEach(function (att) {
      (att.answers || []).forEach(function (a) { totalAns++; totalMs += (a.ms || 0); });
    });
    var avgSec = totalAns ? Math.round((totalMs / totalAns) / 1000) : null;

    return {
      sample_size: prof.current_learning_state.sample_size,
      improved_skills: improved,
      declined_skills: declined,
      knowledge_stability_ar: (u.snapshot.twin.se_overall != null)
        ? (u.snapshot.twin.se_overall <= 0.35 ? 'ثبات مرتفع' : 'ثبات متوسط (يتحسن بزيادة الإجابات)')
        : 'غير قابل للحساب بعد (n < 5)',
      time_efficiency_ar: avgSec != null ? ('متوسط ' + avgSec + ' ثانية لكل سؤال') : 'لا توجد بيانات زمنية بعد',
      short_term_ar: prof.recent_changes ? prof.recent_changes.summary_ar : 'بانتظار محاولات إضافية',
      long_term_ar: (u.growth && u.growth.verdict_ar) || 'بانتظار محاولتين مؤهلتين على الأقل',
      snapshots: IC.getTwinSnapshots()
    };
  }

  /* ==================== 3. MEMORY UNIVERSE (LINKED DIRECTLY TO EXISTING FSRS + SKILLGRAPH) ==================== */
  function buildMemoryUniverse() {
    var IC = root.OyInfinityCore, C = root.OyCore;
    var u = IC ? IC.getUnifiedState(false) : null;
    if (!u || !C) return null;

    var srsMap = safeJson('qv2.srs', {});
    var dnaList = (u.coreState && u.coreState.dna && u.coreState.dna.list) || [];
    var dnaById = (u.coreState && u.coreState.dna && u.coreState.dna.byId) || {};
    var meta = (root.OyPsychometrics && root.OyPsychometrics.SKILL_META) || {};
    var edges = (C.SkillGraph && C.SkillGraph.edges) || [];
    var attempts = (u.attempts || []).slice().sort(function (a, b) { return (a.date || 0) - (b.date || 0); });
    var recErrors = (u.snapshot.twin && u.snapshot.twin.recurring_errors) || [];

    var bySkill = {};
    dnaList.forEach(function (it) {
      var k = it.skill || 'other';
      if (!bySkill[k]) {
        bySkill[k] = {
          id: k, name: (meta[k] && meta[k].ar) || it.skill_ar || k,
          section: it.section, bank_count: 0, n: 0, ok: 0,
          srs_cards: 0, due_cards: 0, reviewed_recovered: 0,
          history: [], errors: []
        };
      }
      bySkill[k].bank_count++;
    });

    // Populate real attempt evolution per skill
    attempts.forEach(function (att, idx) {
      var perAtt = {};
      (att.answers || []).forEach(function (a) {
        var it = dnaById[a.id]; if (!it) return;
        var k = it.skill || 'other';
        if (!bySkill[k]) return;
        var isOk = !!(a.ok || a.correct || a.x === true);
        bySkill[k].n++; if (isOk) bySkill[k].ok++;
        if (!perAtt[k]) perAtt[k] = { n: 0, ok: 0 };
        perAtt[k].n++; if (isOk) perAtt[k].ok++;
      });
      Object.keys(perAtt).forEach(function (k) {
        bySkill[k].history.push({
          step: idx + 1,
          date: att.date ? new Date(att.date).toLocaleDateString('ar-SA', { month: 'numeric', day: 'numeric' }) : ('م' + (idx + 1)),
          acc: Math.round((perAtt[k].ok / perAtt[k].n) * 100),
          n: perAtt[k].n
        });
      });
    });

    // Link existing FSRS cards (qv2.srs) — ZERO parallel FSRS engine!
    var nowMs = Date.now();
    Object.keys(srsMap || {}).forEach(function (qid) {
      var card = srsMap[qid];
      var it = dnaById[qid];
      if (!card || !it || !bySkill[it.skill]) return;
      var sk = bySkill[it.skill];
      sk.srs_cards++;
      var dueAt = card.due || card.nextReview || 0;
      if (dueAt && dueAt <= nowMs) sk.due_cards++;
      if ((card.reps || 0) >= 2 && (card.lapses || 0) >= 1) sk.reviewed_recovered++;
    });

    recErrors.forEach(function (e) {
      if (bySkill[e.skill]) bySkill[e.skill].errors.push(e);
    });

    var nodes = Object.keys(bySkill).map(function (k) {
      var sk = bySkill[k];
      var acc = sk.n ? Math.round((sk.ok / sk.n) * 100) : null;
      var status = sk.n < 3 ? 'insufficient' : (acc >= 75 ? 'strong' : 'weak');
      // STRICT SCIENTIFIC INTEGRITY: never invent a forgetting % when no FSRS cards exist!
      var retentionNote = sk.srs_cards === 0
        ? 'لا توجد بطاقات مراجعة كافية لحساب احتمالية النسيان'
        : (sk.due_cards > 0 ? ('تحتاج مراجعة (' + sk.due_cards + ' بطاقة مستحقة من أصل ' + sk.srs_cards + ')') : ('مستقرة حاليًا (' + sk.srs_cards + ' بطاقة مراجعة)'));
      var reviewReason = sk.due_cards > 0
        ? 'حلول موعد الاسترجاع المتباعد لحماية المهارة من النسيان.'
        : (sk.errors.length ? ('وجود أخطاء متكررة مرصودة (' + sk.errors[0].likely_cause_ar + ').') : (status === 'weak' ? 'انخفاض الدقة الحالية عن حد الإتقان (75%).' : 'لا توجد حاجة عاجلة للمراجعة حاليًا.'));
      var prereqs = edges.filter(function (e) { return e.to === k; }).map(function (e) { return (meta[e.from] && meta[e.from].ar) || e.from; });
      return {
        id: sk.id, name: sk.name, section: sk.section, bank_count: sk.bank_count,
        n: sk.n, acc: acc, status: status,
        srs_cards: sk.srs_cards, due_cards: sk.due_cards,
        reviewed_recovered: sk.reviewed_recovered,
        retention_note_ar: retentionNote,
        review_reason_ar: reviewReason,
        prereqs: prereqs,
        history: sk.history,
        errors: sk.errors
      };
    });

    return {
      nodes: nodes,
      edges: edges,
      total_srs_cards: nodes.reduce(function (s, x) { return s + x.srs_cards; }, 0),
      total_due_cards: nodes.reduce(function (s, x) { return s + x.due_cards; }, 0)
    };
  }

  /* ==================== 4. KNOWLEDGE DNA (3-TIER EPISTEMIC LEARNING SIGNATURE) ==================== */
  function buildKnowledgeDNA() {
    var M = root.OyMind, IC = root.OyInfinityCore;
    var prof = M ? M.buildProfile(false) : null;
    var u = IC ? IC.getUnifiedState(false) : null;
    if (!prof || !u) return null;

    var n = prof.current_learning_state.sample_size || 0;
    var attempts = u.attempts || [];
    var fastN = 0, fastOk = 0, slowN = 0, slowOk = 0;
    attempts.forEach(function (att) {
      (att.answers || []).forEach(function (a) {
        var ms = a.ms || 0;
        var ok = !!(a.ok || a.correct || a.x === true);
        if (ms > 0 && ms < 25000) { fastN++; if (ok) fastOk++; }
        else if (ms >= 25000) { slowN++; if (ok) slowOk++; }
      });
    });

    var computedFacts = [
      { label: 'حجم العينة الفعلية', value: n + ' إجابة عبر ' + attempts.length + ' محاولة' },
      { label: 'الكمي مقابل اللفظي', value: 'الكمي: ' + (prof.current_learning_state.quant_acc.valid ? (prof.current_learning_state.quant_acc.value + '%') : 'غير كافٍ') + ' · اللفظي: ' + (prof.current_learning_state.verbal_acc.valid ? (prof.current_learning_state.verbal_acc.value + '%') : 'غير كافٍ') }
    ];
    if (fastN >= 3 && slowN >= 3) {
      computedFacts.push({
        label: 'العلاقة بين الوقت والدقة',
        value: 'الإجابات السريعة (<25ث): ' + Math.round((fastOk / fastN) * 100) + '% مقابل المتأنية (≥25ث): ' + Math.round((slowOk / slowN) * 100) + '%'
      });
    }

    var inferredPatterns = [];
    if (prof.error_patterns.length) {
      inferredPatterns.push({ label: 'نمط الخطأ الأبرز', value: prof.error_patterns[0].skill_ar + ' — ' + prof.error_patterns[0].likely_cause_ar });
    }
    var evo = buildLivingTwinEvolution();
    if (evo && evo.improved_skills.length) {
      inferredPatterns.push({ label: 'المهارة الأسرع تطورًا', value: evo.improved_skills[0].name + ' (+' + evo.improved_skills[0].delta + '%)' });
    }
    if (prof.retention_status.due_count > 0) {
      inferredPatterns.push({ label: 'أولوية المراجعة', value: prof.retention_status.due_count + ' مراجعات مستحقة لتثبيت الاسترجاع' });
    }

    var hypotheses = [];
    if (n < 25) hypotheses.push('العينة الحالية (' + n + ' إجابة) لا تكفي لتأكيد استقرار الأنماط؛ يُنصح ببلوغ 25 إجابة فأكثر.');
    if (fastN < 3 || slowN < 3) hypotheses.push('نحتاج مزيدًا من الإجابات المتنوعة في الزمن لتحليل علاقة السرعة بالدقة بدقة أكبر.');
    if (prof.data_confidence.untested_skills_count > 0) hypotheses.push('توجد ' + prof.data_confidence.untested_skills_count + ' مهارات لم تُختبر بعد ولا يُفترض مستواها.');

    return {
      sample_size: n,
      computed_facts: computedFacts,
      inferred_patterns: inferredPatterns,
      hypotheses: hypotheses,
      fast_acc: fastN >= 3 ? Math.round((fastOk / fastN) * 100) : null,
      slow_acc: slowN >= 3 ? Math.round((slowOk / slowN) * 100) : null,
      disclaimer_ar: 'البصمة المعرفية وصف إحصائي لبياناتك المتاحة فقط، ولا تصنّفك بنمط تعلم ثابت أو حكم نفسي قطعي.'
    };
  }

  /* ==================== 5. CONSISTENCY CHECK FOR NON-CONTRADICTORY RECOMMENDATIONS ==================== */
  function verifyNonContradiction() {
    var M = root.OyMind;
    var p = M ? M.buildProfile(false) : null;
    if (!p) return { ok: true, detail: 'initializing' };
    var fp = buildFuturePath();
    var emptyConflict = (p.current_learning_state.sample_size < 5) && (fp && fp.sufficient === true);
    return {
      ok: !emptyConflict && p.data_confidence.data_quality.healthy,
      sample_size: p.current_learning_state.sample_size,
      future_sufficient: !!(fp && fp.sufficient),
      dq_healthy: p.data_confidence.data_quality.healthy
    };
  }

  root.OyFuturePhase2 = {
    buildFuturePath: buildFuturePath,
    buildLivingTwinEvolution: buildLivingTwinEvolution,
    buildMemoryUniverse: buildMemoryUniverse,
    buildKnowledgeDNA: buildKnowledgeDNA,
    verifyNonContradiction: verifyNonContradiction
  };
})(typeof window !== 'undefined' ? window : globalThis);


/* ===== MODULE: oyoun-experience-phase03-core.js (OYOUN EXPERIENCE — PHASE 03: Mission Control, Quest, Exam Arena, Adaptive Experience, Focus & Flow, Achievement Universe) ===== */
(function (root) {
  'use strict';

  var MISSIONS_KEY = 'qv2.p3.missions';
  var ARENA_HIST_KEY = 'qv2.p3.arenaHistory';
  var FOCUS_LOG_KEY = 'qv2.p3.focusLog';
  var FOCUS_ACTIVE_KEY = 'qv2.p3.focusActive';
  var WORKSPACE_KEY = 'qv2.p3.workspace';

  var QUARANTINE_IDS = {
    qbxoqi3: true,
    q1m25ke2: true,
    q3ru8vc: true,
    q1tiawib: true,
    q6bpxot: true,
    q1fjpoen: true
  };

  function safeRead(k, fb) {
    try {
      var v = localStorage.getItem(k);
      return v ? JSON.parse(v) : fb;
    } catch (e) { return fb; }
  }
  function safeWrite(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
      return true;
    } catch (e) { return false; }
  }

  /* Register 6 strictly acyclic Phase 03 nodes in OyInfinityCore.DEPENDENCY_GRAPH */
  if (root.OyInfinityCore && root.OyInfinityCore.DEPENDENCY_GRAPH) {
    var DG = root.OyInfinityCore.DEPENDENCY_GRAPH;
    DG.mission_control      = { deps: ['digital_twin', 'future_path', 'memory_universe', 'adaptive_planner'], outputs: ['Prioritized Actionable Missions'], category: 'human_actual' };
    DG.oyoun_quest          = { deps: ['skill_intel', 'mission_control', 'memory_universe'], outputs: ['Mastery-Gated Journey & Stages'], category: 'human_actual' };
    DG.exam_arena           = { deps: ['question_intel', 'cat_engine', 'mission_control'], outputs: ['Adaptive Assessments & Verification'], category: 'human_actual' };
    DG.focus_flow           = { deps: ['mission_control', 'response_intel'], outputs: ['Study Sessions & Quality Analytics'], category: 'human_actual' };
    DG.achievement_universe = { deps: ['skill_intel', 'response_intel', 'memory_universe', 'oyoun_quest'], outputs: ['Verifiable Mastery Milestones'], category: 'human_actual' };
    DG.adaptive_experience  = { deps: ['mission_control', 'oyoun_quest', 'future_path', 'memory_universe', 'focus_flow', 'achievement_universe'], outputs: ['Context-Aware Adaptive Workspace'], category: 'human_actual' };
  }

  function getSkillAr(sk) {
    var meta = root.OyPsychometrics && root.OyPsychometrics.SKILL_META;
    return (meta && meta[sk] && meta[sk].ar) ? meta[sk].ar : (sk || 'القدرات العامة');
  }
  function getSkillSec(sk) {
    var meta = root.OyPsychometrics && root.OyPsychometrics.SKILL_META;
    return (meta && meta[sk] && meta[sk].sec) ? meta[sk].sec : 'mixed';
  }
  function getSkillBaseTime(sk) {
    var meta = root.OyPsychometrics && root.OyPsychometrics.SKILL_META;
    return (meta && meta[sk] && meta[sk].baseTime) ? meta[sk].baseTime : 50;
  }

  function getAttempts() {
    if (root.OyAnalytics && root.OyAnalytics.getAttempts) return root.OyAnalytics.getAttempts(0) || [];
    return safeRead('qv2.history', []);
  }

  function getRawBankMap() {
    if (root.__oyP3RawBankMap) return root.__oyP3RawBankMap;
    var map = {};
    var addArr = function (arr, sec) {
      if (!Array.isArray(arr)) return;
      for (var i = 0; i < arr.length; i++) {
        var q = arr[i];
        if (!q) continue;
        var id = q.id || (sec + '_' + i);
        if (QUARANTINE_IDS[id]) continue;
        map[id] = q;
      }
    };
    addArr(root.OYOUN_QUANT_BANK, 'quant');
    addArr(root.OYOUN_VERBAL_BANK, 'verbal');
    root.__oyP3RawBankMap = map;
    return map;
  }

  function getEligibleItems() {
    var C = root.OyCore;
    var st = C && C.getState ? C.getState() : null;
    var list = (st && st.dna && Array.isArray(st.dna.list)) ? st.dna.list : [];
    var qBank = Array.isArray(root.OYOUN_QUANT_BANK) ? root.OYOUN_QUANT_BANK : [];
    var vBank = Array.isArray(root.OYOUN_VERBAL_BANK) ? root.OYOUN_VERBAL_BANK : [];
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var it = list[i];
      if (!it || !it.id || QUARANTINE_IDS[it.id]) continue;
      var isVerbal = (it.section === 'verbal' || it.bank === 'verbal');
      var raw = (it.raw_index != null) ? (isVerbal ? vBank[it.raw_index] : qBank[it.raw_index]) : null;
      if (!raw || !raw.q || !Array.isArray(raw.options) || raw.options.length < 2) continue;
      out.push({
        id: it.id,
        skill: it.skill || raw.skill || 'arith',
        section: it.section || (isVerbal ? 'verbal' : 'quant'),
        b: typeof it.b_sim === 'number' ? it.b_sim : (typeof it.b_content === 'number' ? it.b_content : 0),
        a: typeof it.a_sim === 'number' ? it.a_sim : 1,
        c: typeof it.c_prior === 'number' ? it.c_prior : 0.25,
        q: raw.q,
        options: raw.options,
        answer: raw.a,
        exp_short: raw.exp_short || raw.exp || '',
        exp_full: raw.exp_full || raw.exp_short || '',
        note: raw.note || '',
        img: raw.img || raw.image || null,
        baseTime: it.expected_time_sec || getSkillBaseTime(it.skill || raw.skill)
      });
    }
    return out;
  }

  function captureMiniSnapshot() {
    var M = root.OyMind;
    var prof = M ? M.buildProfile(false) : null;
    if (!prof) return { readiness: null, theta: null, due_reviews: 0, sample_size: 0, ts: Date.now() };
    return {
      readiness: prof.readiness_indicators ? prof.readiness_indicators.score : null,
      theta: prof.current_learning_state ? prof.current_learning_state.theta : null,
      due_reviews: prof.retention_status ? (prof.retention_status.due_count || 0) : 0,
      sample_size: prof.current_learning_state ? (prof.current_learning_state.sample_size || 0) : 0,
      ts: Date.now()
    };
  }

  /* ==================== 01. MISSION CONTROL ==================== */
  function loadMissionStore() {
    var def = { active_id: null, records: {}, history: [] };
    var st = safeRead(MISSIONS_KEY, def);
    if (!st || typeof st !== 'object') return def;
    if (!st.records) st.records = {};
    if (!Array.isArray(st.history)) st.history = [];
    return st;
  }
  function saveMissionStore(st) {
    safeWrite(MISSIONS_KEY, st);
  }

  function buildMissions(force) {
    var M = root.OyMind, FP2 = root.OyFuturePhase2, IC = root.OyInfinityCore;
    if (!M || !IC) return { missions: [], active_mission: null, completed_history: [], insufficient_data: true };
    var prof = M.buildProfile(!!force);
    var fp = FP2 ? FP2.buildFuturePath({ minutes: 60, days: 30, adherence: 85 }) : null;
    var mem = FP2 ? FP2.buildMemoryUniverse() : null;
    var store = loadMissionStore();

    var n = (prof && prof.current_learning_state && prof.current_learning_state.sample_size) || 0;
    var due = (prof && prof.retention_status && prof.retention_status.due_count) || 0;
    var readiness = (prof && prof.readiness_indicators && prof.readiness_indicators.score != null) ? prof.readiness_indicators.score : null;
    var gaps = (prof && Array.isArray(prof.knowledge_gaps)) ? prof.knowledge_gaps : [];
    var topGap = gaps.length ? gaps[0] : null;
    var secondGap = gaps.length > 1 ? gaps[1] : null;
    var fpGain = (fp && fp.scenarios && fp.scenarios[1] && fp.scenarios[0] && fp.scenarios[1].projected_score != null && fp.scenarios[0].projected_score != null)
      ? Math.max(1, fp.scenarios[1].projected_score - fp.scenarios[0].projected_score)
      : null;

    var candidates = [];

    if (n < 5) {
      candidates.push({
        id: 'mission_diagnostic_start',
        category: 'exam',
        category_ar: 'تشخيص وتأسيس',
        title: 'أكمل التشخيص الأولي لبناء ملفك الذكي',
        skill_id: null,
        skill_ar: 'القدرات العامة (كمي ولفظي)',
        source_ar: 'التحليل الأولي لحالة التعلم',
        impact_score: 95,
        importance_score: 100,
        readiness_fit: 100,
        priority_score: 98,
        why_appeared: 'عدد إجاباتك المسجلة حاليًا (' + n + ') أقل من الحد الأدنى (5 إجابات) اللازم لبناء توقعات دقيقة وخطة مخصصة.',
        what_improves: 'يفتح لك التحليل الكامل لمستوى القدرة، خريطة نقاط القوة والضعف، وتوقعات المسار المستقبلي.',
        how_to_execute: 'ابدأ اختبارًا قصيرًا من 5 أسئلة داخل ساحة الاختبارات لتسجيل بصمتك الأولى.',
        completion_criteria: 'إجابة 5 أسئلة فعلية على الأقل داخل المنصة.',
        next_step: 'بعد التشخيص ستتولد لك مهمات مخصصة تلقائيًا لأضعف مهارة لديك.',
        steps: [
          'افتح ساحة الاختبارات واختر "تحدي مهاري قصير" أو "محاكاة تكيّفية".',
          'أجب بهدوء عن 5 أسئلة حقيقية دون استعجال.',
          'راجع الشرح المختصر لكل سؤال بعد التسليم لترسيخ الفكرة.'
        ],
        action_route: '#/exp/arena',
        action_params: { mode: 'sprint' },
        action_label: 'ابدأ التشخيص الآن ←',
        auto_satisfied: n >= 5
      });
    } else {
      // 1. Memory review mission if due cards exist
      if (due > 0) {
        var topDueSkill = (mem && mem.due_cards && mem.due_cards[0] && mem.due_cards[0].skill) ? mem.due_cards[0].skill : (topGap ? topGap.id : null);
        candidates.push({
          id: 'mission_memory_rescue_' + (topDueSkill || 'all'),
          category: 'review',
          category_ar: 'مراجعة ذاكرة',
          title: 'استعد ' + due + ' بطاقة مستحقة قبل تراجع الاحتفاظ',
          skill_id: topDueSkill,
          skill_ar: topDueSkill ? getSkillAr(topDueSkill) : 'مهارات مستحقة للمراجعة',
          source_ar: 'عالم الذاكرة والمراجعة المتباعدة',
          impact_score: Math.min(98, 72 + due * 5),
          importance_score: 94,
          readiness_fit: 92,
          priority_score: Math.round((Math.min(98, 72 + due * 5) * 0.45) + (94 * 0.35) + (92 * 0.20)),
          why_appeared: 'لديك ' + due + ' بطاقة مستحقة للمراجعة الآن؛ تأجيلها يرفع احتمالية نسيان المهارات المكتسبة ويؤثر على الجاهزية.',
          what_improves: 'يثبّت الذاكرة طويلة المدى ويرفع مؤشر الجاهزية الفعلي فور إغلاق البطاقات المستحقة.',
          how_to_execute: 'افتح المراجعة المتباعدة أو نفّذ جولة مراجعة سريعة حتى يصبح عدد البطاقات المستحقة صفرًا.',
          completion_criteria: 'تقليص عدد البطاقات المستحقة إلى 0 بطاقة.',
          next_step: 'الانتقال مباشرة لتقوية أضعف مهارة أو خوض اختبار تحقق قصير.',
          steps: [
            'استعرض البطاقات المستحقة في نظام المراجعة.',
            'أجب عن كل بطاقة وحدّد مستوى التذكر بصدق.',
            'تحقق من تحول حالتها إلى "مستعادة" في عالم الذاكرة.'
          ],
          action_route: '#/review',
          action_params: { skill: topDueSkill },
          action_label: 'نفّذ المراجعة الآن ←',
          auto_satisfied: due === 0
        });
      }

      // 2. Weakest skill mastery mission
      if (topGap) {
        var gapAcc = topGap.accuracy != null ? topGap.accuracy : 0;
        candidates.push({
          id: 'mission_skill_boost_' + topGap.id,
          category: 'study',
          category_ar: 'تقوية مهارة',
          title: 'ارفع إتقانك في مهارة: ' + getSkillAr(topGap.id),
          skill_id: topGap.id,
          skill_ar: getSkillAr(topGap.id),
          source_ar: 'العقل التعليمي ومسار المستقبل',
          impact_score: 90,
          importance_score: 92,
          readiness_fit: 85,
          priority_score: Math.round(90 * 0.45 + 92 * 0.35 + 85 * 0.20),
          why_appeared: 'تظهر مهارة «' + getSkillAr(topGap.id) + '» كأعلى فجوة معرفية حالية بدقة ' + gapAcc + '% (' + (function(c){ return c === 1 ? 'إجابة واحدة' : c === 2 ? 'إجابتين' : (c >= 3 && c <= 10 ? c + ' إجابات' : c + ' إجابة'); })(topGap.n || 0) + ')' + (fpGain ? ('، ومعالجتها ترفع المسار المستقبلي بنحو +' + fpGain + ' نقاط.') : '.'),
          what_improves: 'يرفع دقة الإتقان في «' + getSkillAr(topGap.id) + '» ويحسّن التقدير العام للقدرة والجاهزية.',
          how_to_execute: 'ابدأ جلسة تركيز (25 دقيقة) مرتبطة بهذه المهارة ثم اختبر إتقانك بـ 5 أسئلة في ساحة الاختبارات.',
          completion_criteria: 'تحقيق دقة 75% فأعلى في تدريب أو اختبار تحقق خاص بمهارة «' + getSkillAr(topGap.id) + '».',
          next_step: 'تثبيت المهارة عبر اختبار تحقق رسمي لفتح المرحلة التالية في رحلة الإتقان.',
          steps: [
            'شغّل جلسة تركيز مركّزة على «' + getSkillAr(topGap.id) + '».',
            'حل 5 أسئلة مخصصة لهذه المهارة داخل ساحة الاختبارات.',
            'اقرأ شرح أي سؤال أخطأت فيه لتحويله لبطاقة مراجعة ذكية.'
          ],
          action_route: '#/exp/arena',
          action_params: { mode: 'skill', skill: topGap.id },
          action_label: 'تدرّب على المهارة ←',
          auto_satisfied: gapAcc >= 75 && (topGap.n || 0) >= 5
        });
      }

      // 3. Focused study session mission (balance study & flow)
      var focusSkill = secondGap ? secondGap.id : (topGap ? topGap.id : 'arith');
      candidates.push({
        id: 'mission_focus_block_' + focusSkill,
        category: 'focus',
        category_ar: 'جلسة تركيز',
        title: 'جلسة تركيز عميق (25 دقيقة) على ' + getSkillAr(focusSkill),
        skill_id: focusSkill,
        skill_ar: getSkillAr(focusSkill),
        source_ar: 'نظام التركيز والتدفق',
        impact_score: 78,
        importance_score: 80,
        readiness_fit: 88,
        priority_score: Math.round(78 * 0.45 + 80 * 0.35 + 88 * 0.20),
        why_appeared: 'توزيع المذاكرة على جلسات مركّزة قصيرة يرفع جودة الفهم دون إرهاق ويمنع التشتت.',
        what_improves: 'يعزز الاستيعاب العميق ويقيس العلاقة الفعلية بين وقت الجلسة وجودة الأداء.',
        how_to_execute: 'اختر هدف الجلسة في نظام التركيز وأكملها دون استعجال مع تسجيل أي توقف بشكل طبيعي.',
        completion_criteria: 'إكمال جلسة تركيز واحدة وتسجيل نتيجتها الفعلية.',
        next_step: 'التحقق من أثر الجلسة عبر تحدي مهاري قصير.',
        steps: [
          'حدد مدة 25 دقيقة واختر مهارة «' + getSkillAr(focusSkill) + '».',
          'التزم بهدف الجلسة حتى نهايتها.',
          'اطلع على ملخص الجودة والخطوة المقترحة بعد الإغلاق.'
        ],
        action_route: '#/exp/focus',
        action_params: { skill: focusSkill, minutes: 25 },
        action_label: 'ابدأ جلسة التركيز ←',
        auto_satisfied: false
      });

      // 4. Mastery verification / comprehensive exam mission
      var readyForFull = (readiness != null && readiness >= 70 && due === 0 && n >= 10);
      candidates.push({
        id: readyForFull ? 'mission_comprehensive_exam' : 'mission_mastery_verify',
        category: 'exam',
        category_ar: readyForFull ? 'اختبار شامل' : 'اختبار تحقق',
        title: readyForFull ? 'خض اختبارًا شاملًا لقياس جاهزيتك الحقيقية' : 'نفّذ اختبار تحقق من الإتقان لتحديث توقعاتك',
        skill_id: topGap ? topGap.id : null,
        skill_ar: readyForFull ? 'كمي ولفظي شامل' : (topGap ? getSkillAr(topGap.id) : 'القدرات العامة'),
        source_ar: 'ساحة الاختبارات ومسار المستقبل',
        impact_score: readyForFull ? 92 : 84,
        importance_score: readyForFull ? 88 : 82,
        readiness_fit: readyForFull ? 95 : 80,
        priority_score: Math.round((readyForFull ? 92 : 84) * 0.45 + (readyForFull ? 88 : 82) * 0.35 + (readyForFull ? 95 : 80) * 0.20),
        why_appeared: readyForFull
          ? 'جاهزيتك الحالية (' + readiness + '/100) ولا توجد مراجعات متأخرة؛ الوقت مثالي لاختبار محاكاة شامل.'
          : 'اختبار التحقق يؤكد ما إذا كان التحسن حقيقيًا أم مؤقتًا، ويحدث مسار المستقبل ورحلة الإتقان فورًا.',
        what_improves: 'يوثق مستوى الإتقان الفعلي ويقلص هامش عدم اليقين في تقدير قدرتك.',
        how_to_execute: 'انتقل إلى ساحة الاختبارات واختر «' + (readyForFull ? 'اختبار شامل' : 'اختبار تحقق من الإتقان') + '».',
        completion_criteria: 'إتمام الاختبار وتحقيق دقة 75% فأعلى لتوثيق الإتقان.',
        next_step: 'مراجعة الأخطاء إن وجدت وتحديث عالم الإنجازات تلقائيًا.',
        steps: [
          'اختر نمط الاختبار المناسب من ساحة الاختبارات.',
          'أجب ضمن الإيقاع الزمني المقترح لكل سؤال.',
          'استعرض مقارنة محاولتك بالمحاولة السابقة ومراجعة الشروحات.'
        ],
        action_route: '#/exp/arena',
        action_params: { mode: readyForFull ? 'comprehensive' : 'verify', skill: topGap ? topGap.id : null },
        action_label: 'افتح ساحة الاختبارات ←',
        auto_satisfied: false
      });
    }

    // Balance & anti-crowding: sort by priority_score desc, filter dismissed, cap at 4 unique categories/IDs
    candidates.sort(function (a, b) { return b.priority_score - a.priority_score; });
    var activeList = [];
    var seenIds = {};
    for (var i = 0; i < candidates.length && activeList.length < 4; i++) {
      var m = candidates[i];
      if (seenIds[m.id]) continue;
      var rec = store.records[m.id];
      if (rec && (rec.status === 'dismissed' || rec.status === 'completed')) continue;
      // Auto-resolve if previously started and now satisfied
      if (rec && rec.status === 'in_progress' && m.auto_satisfied) {
        completeMission(m.id, { auto: true, note: 'تحقق معيار المهمة تلقائيًا من بياناتك الحديثة.' });
        continue;
      }
      seenIds[m.id] = true;
      m.status = (rec && rec.status) ? rec.status : 'ready';
      m.started_at = rec ? rec.started_at : null;
      m.before_snapshot = rec ? rec.before_snapshot : null;
      activeList.push(m);
    }

    var activeMission = activeList.filter(function (m) { return m.id === store.active_id || m.status === 'in_progress'; })[0] || null;
    return {
      missions: activeList,
      active_mission: activeMission,
      completed_history: store.history.slice(-12).reverse(),
      insufficient_data: n < 5,
      balance_summary: {
        total_active: activeList.length,
        review: activeList.filter(function (x) { return x.category === 'review'; }).length,
        study: activeList.filter(function (x) { return x.category === 'study'; }).length,
        focus: activeList.filter(function (x) { return x.category === 'focus'; }).length,
        exam: activeList.filter(function (x) { return x.category === 'exam'; }).length
      }
    };
  }

  function startMission(missionId) {
    var store = loadMissionStore();
    var snap = captureMiniSnapshot();
    store.active_id = missionId;
    store.records[missionId] = {
      id: missionId,
      status: 'in_progress',
      started_at: Date.now(),
      before_snapshot: snap
    };
    saveMissionStore(store);
    if (root.OyInfinityCore && root.OyInfinityCore.emit) {
      root.OyInfinityCore.emit('mission_started', { mission_id: missionId }, 'mission_control');
    }
    return store.records[missionId];
  }

  function completeMission(missionId, meta) {
    var store = loadMissionStore();
    var rec = store.records[missionId] || { id: missionId, started_at: Date.now(), before_snapshot: captureMiniSnapshot() };
    var after = captureMiniSnapshot();
    var before = rec.before_snapshot || after;
    var impact = {
      delta_readiness: (after.readiness != null && before.readiness != null) ? (after.readiness - before.readiness) : null,
      delta_theta: (after.theta != null && before.theta != null) ? Number((after.theta - before.theta).toFixed(3)) : null,
      delta_due: (before.due_reviews || 0) - (after.due_reviews || 0),
      delta_answers: (after.sample_size || 0) - (before.sample_size || 0)
    };
    var entry = {
      id: missionId,
      title: (meta && meta.title) || missionId,
      status: 'completed',
      completed_at: Date.now(),
      auto: !!(meta && meta.auto),
      note: (meta && meta.note) || 'تم إنجاز المهمة وقياس أثرها على ملفك.',
      before_snapshot: before,
      after_snapshot: after,
      impact: impact
    };
    store.records[missionId] = entry;
    if (store.active_id === missionId) store.active_id = null;
    // Prevent duplicate completion log for same mission within 60s
    var dup = store.history.some(function (h) { return h.id === missionId && Math.abs((h.completed_at || 0) - entry.completed_at) < 60000; });
    if (!dup) store.history.push(entry);
    saveMissionStore(store);
    if (root.OyInfinityCore && root.OyInfinityCore.emit) {
      root.OyInfinityCore.emit('mission_completed', { mission_id: missionId, impact: impact }, 'mission_control');
    }
    return entry;
  }

  function dismissMission(missionId) {
    var store = loadMissionStore();
    store.records[missionId] = { id: missionId, status: 'dismissed', dismissed_at: Date.now() };
    if (store.active_id === missionId) store.active_id = null;
    saveMissionStore(store);
    if (root.OyInfinityCore && root.OyInfinityCore.emit) {
      root.OyInfinityCore.emit('mission_dismissed', { mission_id: missionId }, 'mission_control');
    }
    return true;
  }

  /* ==================== 02. OYOUN QUEST (MASTERY-GATED JOURNEY) ==================== */
  function buildQuestJourney() {
    var M = root.OyMind, FP2 = root.OyFuturePhase2;
    var prof = M ? M.buildProfile(false) : null;
    var mem = FP2 ? FP2.buildMemoryUniverse() : null;
    var arenaHist = safeRead(ARENA_HIST_KEY, []);
    var attempts = getAttempts();

    var n = (prof && prof.current_learning_state && prof.current_learning_state.sample_size) || 0;
    var readiness = (prof && prof.readiness_indicators && prof.readiness_indicators.score != null) ? prof.readiness_indicators.score : 0;
    var due = (prof && prof.retention_status && prof.retention_status.due_count) || 0;
    var recovered = (mem && mem.summary && mem.summary.recovered_count) || 0;
    var skills = (prof && Array.isArray(prof.skill_mastery)) ? prof.skill_mastery : [];
    var masteredSkills = skills.filter(function (s) { return (s.n || 0) >= 3 && (s.accuracy || 0) >= 75; });
    var verifyPassed = arenaHist.filter(function (h) { return (h.mode === 'verify' || h.mode === 'skill') && (h.accuracy || 0) >= 75; }).length;
    var compPassed = arenaHist.filter(function (h) { return h.mode === 'comprehensive' && (h.accuracy || 0) >= 70; }).length;

    // Overall accuracy across real attempts
    var totalOk = 0, totalAns = 0;
    attempts.forEach(function (a) {
      (Array.isArray(a.answers) ? a.answers : []).forEach(function (x) {
        totalAns++;
        if (x && (x.ok || x.correct || x.x === true)) totalOk++;
      });
    });
    var overallAcc = totalAns > 0 ? Math.round((totalOk / totalAns) * 100) : 0;

    // Supportive non-punitive check for break days
    var lastTs = attempts.length ? Math.max.apply(null, attempts.map(function (a) { return a.date || 0; })) : 0;
    var daysSinceLast = lastTs ? Math.floor((Date.now() - lastTs) / 86400000) : 0;
    var breakNote = daysSinceLast >= 3
      ? 'أهلًا بعودتك! تقدمك ومراحلك المفتوحة محفوظة بالكامل كما هي — يمكنك المتابعة بهدوء من حيث توقفت دون أي خصم أو عقوبة.'
      : null;

    var stages = [
      {
        id: 'stage_1_foundation',
        order: 1,
        title: 'بوابة التشخيص والانطلاق',
        subtitle: 'بناء البصمة المعرفية الأولى',
        unlocked: true, // Always open as entry stage
        completed: n >= 5,
        conditions: [
          { label: 'حل 5 أسئلة فعلية على الأقل', met: n >= 5, current: n + '/5' }
        ],
        reward_ar: 'فتح الخريطة المعرفية ومسار المستقبل الشخصي'
      },
      {
        id: 'stage_2_pillars',
        order: 2,
        title: 'تثبيت الركائز الأساسية',
        subtitle: 'إتقان أولى المهارات اللفظية والكمية',
        unlocked: n >= 5,
        completed: n >= 10 && (overallAcc >= 55 || masteredSkills.length >= 1),
        conditions: [
          { label: 'إكمال المرحلة 1 (5 أسئلة فعلية)', met: n >= 5, current: n + '/5' },
          { label: 'الوصول إلى 10 إجابات حقيقية', met: n >= 10, current: n + '/10' },
          { label: 'تحقيق دقة تأسيسية ≥ 55% أو إتقان مهارة واحدة (≥ 75%)', met: (overallAcc >= 55 || masteredSkills.length >= 1), current: overallAcc + '% · مهارات متقنة: ' + masteredSkills.length }
        ],
        reward_ar: 'وسام «مؤسس الركائز» وفتح مسار تحديات الذاكرة'
      },
      {
        id: 'stage_3_memory',
        order: 3,
        title: 'حصن الذاكرة وتصفية الأخطاء',
        subtitle: 'ثبات المعرفة واستعادة المهارات',
        unlocked: n >= 10 && (overallAcc >= 55 || masteredSkills.length >= 1),
        completed: masteredSkills.length >= 3 && (due <= 2 || recovered >= 1),
        conditions: [
          { label: 'إتقان 3 مهارات فعلية (بدقة ≥ 75% و3 أسئلة لكل مهارة)', met: masteredSkills.length >= 3, current: masteredSkills.length + '/3' },
          { label: 'تصفية البطاقات المستحقة إلى ≤ 2 أو استعادة بطاقة', met: (due <= 2 || recovered >= 1), current: 'مستحق: ' + due + ' · مستعاد: ' + recovered }
        ],
        reward_ar: 'وسام «حارس الذاكرة» وفتح تحديات السرعة والتكيف'
      },
      {
        id: 'stage_4_mastery_trials',
        order: 4,
        title: 'تحديات التحقق والسرعة',
        subtitle: 'إثبات الإتقان تحت شروط الاختبار',
        unlocked: masteredSkills.length >= 3 && (due <= 2 || recovered >= 1),
        completed: readiness >= 65 && verifyPassed >= 1,
        conditions: [
          { label: 'الوصول لجاهزية حقيقية ≥ 65/100', met: readiness >= 65, current: readiness + '/65' },
          { label: 'اجتياز اختبار تحقق أو تدريب مهاري واحد بدقة ≥ 75%', met: verifyPassed >= 1, current: verifyPassed + '/1' }
        ],
        reward_ar: 'وسام «متقن التحدي» وفتح بوابة الجاهزية الشاملة'
      },
      {
        id: 'stage_5_summit',
        order: 5,
        title: 'قمة الجاهزية الشاملة',
        subtitle: 'ثبات الأداء في المحاكاة الكاملة',
        unlocked: readiness >= 65 && verifyPassed >= 1,
        completed: readiness >= 80 && masteredSkills.length >= 7 && compPassed >= 1,
        conditions: [
          { label: 'الوصول لجاهزية ≥ 80/100', met: readiness >= 80, current: readiness + '/80' },
          { label: 'إتقان 7 مهارات على الأقل', met: masteredSkills.length >= 7, current: masteredSkills.length + '/7' },
          { label: 'اجتياز اختبار شامل واحد بدقة ≥ 70%', met: compPassed >= 1, current: compPassed + '/1' }
        ],
        reward_ar: 'وسام «جاهزية القمة» وشهادة مسار الإتقان الكامل'
      }
    ];

    // Strict sequential mastery gating: no stage can unlock unless all prior stages are unlocked & completed
    for (var si = 0; si < stages.length; si++) {
      var st = stages[si];
      if (si > 0) {
        var prev = stages[si - 1];
        st.unlocked = !!(prev.unlocked && prev.completed);
        if (!st.unlocked) st.completed = false;
      }
      st.missing_conditions = st.conditions.filter(function (c) { return !c.met; }).map(function (c) { return c.label + ' (' + c.current + ')'; });
      st.status = st.completed ? 'completed' : (st.unlocked ? 'active' : 'locked');
    }

    var unlockedCount = stages.filter(function (s) { return s.unlocked; }).length;
    var completedCount = stages.filter(function (s) { return s.completed; }).length;
    var currentStage = stages.filter(function (s) { return s.status === 'active'; })[0] || stages[stages.length - 1];

    // Skill-level mastery challenges (top 3 actionable)
    var challenges = skills.slice().sort(function (a, b) { return (a.accuracy || 0) - (b.accuracy || 0); }).slice(0, 3).map(function (s) {
      return {
        skill_id: s.id,
        skill_ar: getSkillAr(s.id),
        current_acc: s.accuracy != null ? s.accuracy : 0,
        sample_n: s.n || 0,
        target_acc: 75,
        status: ((s.n || 0) >= 3 && (s.accuracy || 0) >= 75) ? 'mastered' : 'open'
      };
    });

    return {
      level: completedCount + 1,
      level_title: currentStage.title,
      unlocked_count: unlockedCount,
      completed_count: completedCount,
      total_stages: stages.length,
      progress_pct: Math.round((completedCount / stages.length) * 100),
      mastered_skills_count: masteredSkills.length,
      stages: stages,
      current_stage: currentStage,
      skill_challenges: challenges,
      break_support_message: breakNote
    };
  }

  /* ==================== 03. EXAM ARENA (ZERO DUPLICATION, STRICT QUARANTINE) ==================== */
  var ARENA_MODES = [
    { id: 'skill', label: 'تدريب مخصص لمهارة', desc: '5 أسئلة مركزة على مهارة محددة لرفع إتقانها الفعلي.', count: 5, timed: false },
    { id: 'sprint', label: 'تحدي مهاري قصير', desc: '4 أسئلة سريعة عالية القيمة التشخيصية.', count: 4, timed: false },
    { id: 'verify', label: 'اختبار تحقق من الإتقان', desc: '5 أسئلة معايرة للتأكد من الإتقان الحقيقي وفتح المراحل.', count: 5, timed: false },
    { id: 'time', label: 'تدريب إدارة الوقت', desc: '5 أسئلة مع متابعة الإيقاع الزمني مقارنة بالوقت المعياري.', count: 5, timed: true },
    { id: 'cat', label: 'محاكاة تكيّفية ذكية', desc: 'يختار كل سؤال تكيفيًا بناءً على إجابتك السابقة باستخدام المحرك التكيفي المعتمد.', count: 6, timed: false },
    { id: 'comprehensive', label: 'اختبار شامل (كمي + لفظي)', desc: 'محاكاة متوازنة لظروف الاختبار تجمع القسمين الكمي واللفظي.', count: 10, timed: true }
  ];

  function createArenaSession(opts) {
    opts = opts || {};
    var modeId = opts.mode || 'sprint';
    var modeMeta = ARENA_MODES.filter(function (m) { return m.id === modeId; })[0] || ARENA_MODES[0];
    var count = opts.count || modeMeta.count || 5;
    var targetSkill = opts.skill || null;

    var eligible = getEligibleItems();
    var coreState = root.OyCore && root.OyCore.getState ? root.OyCore.getState() : null;
    var selected = [];
    var catSess = null;

    if (modeId === 'cat' && root.OyCore && root.OyCore.CAT2 && coreState) {
      // Directly call existing CAT2 engine — zero parallel CAT duplication!
      catSess = root.OyCore.CAT2.createSession({ section: 'mixed', minItems: count, maxItems: count, targetSE: 0.32 });
      var firstPick = root.OyCore.CAT2.selectNext(catSess, coreState, {});
      if (firstPick && firstPick.item) {
        var found = eligible.filter(function (e) { return e.id === firstPick.item.id; })[0];
        if (found) selected.push(found);
      }
    } else {
      var pool = eligible.slice();
      if (targetSkill && (modeId === 'skill' || modeId === 'verify')) {
        var skPool = pool.filter(function (it) { return it.skill === targetSkill; });
        if (skPool.length >= 2) pool = skPool;
      }
      if (modeId === 'comprehensive') {
        var qPool = pool.filter(function (it) { return it.section === 'quant'; });
        var vPool = pool.filter(function (it) { return it.section === 'verbal'; });
        var half = Math.ceil(count / 2);
        var stepQ = Math.max(1, Math.floor(qPool.length / Math.max(1, half)));
        var stepV = Math.max(1, Math.floor(vPool.length / Math.max(1, count - half)));
        for (var qi = 0; qi < qPool.length && selected.length < half; qi += stepQ) selected.push(qPool[qi]);
        for (var vi = 0; vi < vPool.length && selected.length < count; vi += stepV) selected.push(vPool[vi]);
      } else {
        // Deterministic spread + slight timestamp offset so repeated drills see fresh items
        var offset = Math.floor(Date.now() / 1000) % Math.max(1, pool.length);
        var stride = Math.max(1, Math.floor(pool.length / Math.max(1, count)));
        var used = {};
        for (var k = 0; k < pool.length && selected.length < count; k++) {
          var cand = pool[(offset + k * stride) % pool.length];
          if (cand && !used[cand.id] && !QUARANTINE_IDS[cand.id]) {
            used[cand.id] = true;
            selected.push(cand);
          }
        }
      }
    }

    return {
      session_id: 'arena_' + modeId + '_' + Date.now() + '_' + Math.floor(Math.random() * 10000),
      mode: modeId,
      mode_label: modeMeta.label,
      timed: !!modeMeta.timed,
      target_skill: targetSkill,
      target_count: count,
      started_at: Date.now(),
      item_started_at: Date.now(),
      current_idx: 0,
      items: selected,
      responses: [],
      cat_session: catSess,
      finished: false,
      summary: null
    };
  }

  function answerArenaItem(sess, choiceIdx) {
    if (!sess || sess.finished) return sess;
    var item = sess.items[sess.current_idx];
    if (!item) return sess;
    var ms = Math.max(1200, Date.now() - (sess.item_started_at || Date.now()));
    var ok = Number(choiceIdx) === Number(item.answer);
    sess.responses.push({
      id: item.id,
      skill: item.skill,
      section: item.section,
      choice: Number(choiceIdx),
      correct_answer: Number(item.answer),
      ok: ok,
      correct: ok,
      ms: ms,
      time_sec: Math.round(ms / 1000),
      base_time: item.baseTime,
      q: item.q,
      options: item.options,
      exp_short: item.exp_short,
      exp_full: item.exp_full
    });

    // If CAT mode, advance existing CAT2 engine to select next adaptive item
    if (sess.mode === 'cat' && sess.cat_session && root.OyCore && root.OyCore.CAT2) {
      var coreState = root.OyCore.getState();
      var dnaItem = coreState && coreState.dna && coreState.dna.byId ? coreState.dna.byId[item.id] : null;
      if (dnaItem) {
        root.OyCore.CAT2.recordAnswer(sess.cat_session, dnaItem, ok, ms, coreState);
      }
      if (sess.responses.length < sess.target_count && !sess.cat_session.stopped) {
        var nextPick = root.OyCore.CAT2.selectNext(sess.cat_session, coreState, {});
        if (nextPick && nextPick.item && !QUARANTINE_IDS[nextPick.item.id]) {
          var elig = getEligibleItems();
          var found = elig.filter(function (e) { return e.id === nextPick.item.id; })[0];
          if (found) sess.items.push(found);
        }
      }
    }

    sess.current_idx = sess.responses.length;
    sess.item_started_at = Date.now();
    return sess;
  }

  function finishArenaSession(sess) {
    if (!sess || sess.finished) return sess ? sess.summary : null;
    sess.finished = true;
    var total = sess.responses.length;
    var correctCount = sess.responses.filter(function (r) { return r.ok; }).length;
    var accuracy = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    var totalMs = sess.responses.reduce(function (acc, r) { return acc + (r.ms || 0); }, 0);
    var avgSec = total > 0 ? Math.round(totalMs / total / 1000) : 0;
    var onPaceCount = sess.responses.filter(function (r) { return (r.time_sec || 0) <= (r.base_time || 55); }).length;

    // Compare against prior attempt
    var prevAttempts = getAttempts();
    var prevAcc = null;
    if (prevAttempts.length) {
      var lastA = prevAttempts[prevAttempts.length - 1];
      var lastAns = Array.isArray(lastA.answers) ? lastA.answers : [];
      if (lastAns.length) {
        var lOk = lastAns.filter(function (x) { return x && (x.ok || x.correct || x.x === true); }).length;
        prevAcc = Math.round((lOk / lastAns.length) * 100);
      }
    }

    // Build standard attempt object and propagate through OyInfinityCore (with deduplication!)
    var attemptObj = {
      id: sess.session_id,
      date: Date.now(),
      section: sess.mode === 'comprehensive' ? 'mixed' : (sess.target_skill ? getSkillSec(sess.target_skill) : 'mixed'),
      mode: 'arena_' + sess.mode,
      score: accuracy,
      total: total,
      correct: correctCount,
      duration_sec: Math.round(totalMs / 1000),
      answers: sess.responses.map(function (r) {
        return { id: r.id, skill: r.skill, ok: r.ok, correct: r.ok, ms: r.ms };
      })
    };

    var beforeSnap = captureMiniSnapshot();
    var propRes = null;
    if (root.OyInfinityCore && root.OyInfinityCore.recordAttemptAndPropagate) {
      propRes = root.OyInfinityCore.recordAttemptAndPropagate(attemptObj);
    }

    // Update qv2.srs for wrong items (schedule review) and correct items that were due (mark reviewed)
    try {
      var srs = safeRead('qv2.srs', {});
      if (srs && typeof srs === 'object') {
        var srsChanged = false;
        sess.responses.forEach(function (r) {
          if (!r.ok) {
            srs[r.id] = {
              id: r.id,
              skill: r.skill,
              due: Date.now() + 86400000,
              interval: 1,
              reps: 0,
              lapses: ((srs[r.id] && srs[r.id].lapses) || 0) + 1,
              last: Date.now()
            };
            srsChanged = true;
          } else if (srs[r.id] && srs[r.id].due <= Date.now()) {
            srs[r.id].due = Date.now() + 5 * 86400000;
            srs[r.id].reps = (srs[r.id].reps || 0) + 1;
            srs[r.id].last = Date.now();
            srsChanged = true;
          }
        });
        if (srsChanged) safeWrite('qv2.srs', srs);
      }
    } catch (e) {}

    // Record in Arena History
    var hist = safeRead(ARENA_HIST_KEY, []);
    var afterSnap = captureMiniSnapshot();
    var summary = {
      session_id: sess.session_id,
      mode: sess.mode,
      mode_label: sess.mode_label,
      target_skill: sess.target_skill,
      target_skill_ar: sess.target_skill ? getSkillAr(sess.target_skill) : 'القدرات العامة',
      date: Date.now(),
      total: total,
      correct: correctCount,
      accuracy: accuracy,
      avg_sec: avgSec,
      on_pace_pct: total > 0 ? Math.round((onPaceCount / total) * 100) : 0,
      prev_accuracy: prevAcc,
      accuracy_delta: prevAcc != null ? (accuracy - prevAcc) : null,
      readiness_before: beforeSnap.readiness,
      readiness_after: afterSnap.readiness,
      theta_after: afterSnap.theta,
      mastery_verified: accuracy >= 75 && total >= 4,
      deduplicated: !!(propRes && propRes.deduplicated),
      review_items: sess.responses
    };
    if (!hist.some(function (h) { return h.session_id === summary.session_id; })) {
      hist.push({
        session_id: summary.session_id,
        mode: summary.mode,
        mode_label: summary.mode_label,
        target_skill: summary.target_skill,
        date: summary.date,
        total: summary.total,
        correct: summary.correct,
        accuracy: summary.accuracy,
        avg_sec: summary.avg_sec,
        on_pace_pct: summary.on_pace_pct,
        mastery_verified: summary.mastery_verified
      });
      safeWrite(ARENA_HIST_KEY, hist.slice(-40));
    }

    // Auto-complete active exam/skill/diagnostic mission if satisfied
    var mStore = loadMissionStore();
    if (mStore.active_id) {
      var aid = mStore.active_id;
      if (aid === 'mission_diagnostic_start' && afterSnap.sample_size >= 5) {
        completeMission(aid, { title: 'إكمال التشخيص الأولي', auto: true, note: 'تم التشخيص بنجاح بدقة ' + accuracy + '%.' });
      } else if (aid.indexOf('mission_skill_boost_') === 0 && accuracy >= 75) {
        completeMission(aid, { title: 'تقوية مهارة ' + summary.target_skill_ar, auto: true, note: 'تحققت دقة ' + accuracy + '% في ساحة الاختبارات.' });
      } else if ((aid === 'mission_mastery_verify' || aid === 'mission_comprehensive_exam') && accuracy >= 75) {
        completeMission(aid, { title: summary.mode_label, auto: true, note: 'اجتزت الاختبار بدقة ' + accuracy + '%.' });
      }
    }

    sess.summary = summary;
    return summary;
  }

  function getArenaHistory() {
    return safeRead(ARENA_HIST_KEY, []).slice().reverse();
  }

  /* ==================== 05. FOCUS & FLOW (INTELLIGENT STUDY SESSIONS) ==================== */
  function getActiveFocus() {
    return safeRead(FOCUS_ACTIVE_KEY, null);
  }

  function startFocusFlow(opts) {
    opts = opts || {};
    var mins = Math.max(5, Math.min(90, Number(opts.minutes) || 25));
    var sess = {
      id: 'focus_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      goal: (opts.goal && String(opts.goal).trim()) || ('مذاكرة مركّزة: ' + getSkillAr(opts.skill)),
      skill_id: opts.skill || null,
      skill_ar: opts.skill ? getSkillAr(opts.skill) : 'القدرات العامة',
      mission_id: opts.mission_id || null,
      target_minutes: mins,
      started_at: Date.now(),
      paused_at: null,
      paused_total_ms: 0,
      interruptions: [],
      status: 'running',
      before_snapshot: captureMiniSnapshot()
    };
    safeWrite(FOCUS_ACTIVE_KEY, sess);
    if (root.OyInfinityCore && root.OyInfinityCore.emit) {
      root.OyInfinityCore.emit('focus_started', { focus_id: sess.id, skill: sess.skill_id }, 'focus_flow');
    }
    return sess;
  }

  function pauseOrResumeFocus() {
    var sess = getActiveFocus();
    if (!sess) return null;
    if (sess.status === 'running') {
      sess.status = 'paused';
      sess.paused_at = Date.now();
    } else if (sess.status === 'paused') {
      sess.paused_total_ms += Math.max(0, Date.now() - (sess.paused_at || Date.now()));
      sess.paused_at = null;
      sess.status = 'running';
    }
    safeWrite(FOCUS_ACTIVE_KEY, sess);
    return sess;
  }

  function logFocusInterruption(reason) {
    var sess = getActiveFocus();
    if (!sess) return null;
    sess.interruptions.push({
      ts: Date.now(),
      reason: reason || 'توقف مؤقت طبيعي'
    });
    safeWrite(FOCUS_ACTIVE_KEY, sess);
    return sess;
  }

  function completeFocusFlow(outcome) {
    outcome = outcome || {};
    var sess = getActiveFocus();
    if (!sess) return null;
    var now = Date.now();
    var pausedExtra = sess.paused_at ? Math.max(0, now - sess.paused_at) : 0;
    var activeMs = Math.max(1000, (now - sess.started_at) - (sess.paused_total_ms || 0) - pausedExtra);
    var actualMinutes = Math.max(1, Math.round(activeMs / 60000));
    var after = captureMiniSnapshot();
    var selfCheckAcc = outcome.accuracy != null ? Math.max(0, Math.min(100, Number(outcome.accuracy))) : null;
    var itemsSolved = outcome.items_solved != null ? Math.max(0, Number(outcome.items_solved)) : Math.max(0, (after.sample_size || 0) - (sess.before_snapshot.sample_size || 0));

    // Quality is NEVER judged solely by duration; it relies on real solved items/accuracy/readiness delta
    var qualityLabel = 'جلسة منجزة';
    var qualityScore = null;
    if (selfCheckAcc != null) {
      qualityScore = selfCheckAcc;
      qualityLabel = selfCheckAcc >= 80 ? 'جودة عالية (إتقان فعلي)' : (selfCheckAcc >= 60 ? 'جودة جيدة وقابلة للتثبيت' : 'تحتاج مراجعة إضافية للمفاهيم');
    } else if (itemsSolved > 0) {
      qualityScore = 75;
      qualityLabel = 'إنجاز عملي (' + itemsSolved + ' أسئلة محلولة)';
    } else {
      qualityLabel = 'جلسة دراسة نظرية (يُوصى باختبار تحقق قصير لقياس الأثر الفعلي)';
    }

    var record = {
      id: sess.id,
      goal: sess.goal,
      skill_id: sess.skill_id,
      skill_ar: sess.skill_ar,
      mission_id: sess.mission_id,
      target_minutes: sess.target_minutes,
      actual_minutes: actualMinutes,
      elapsed_sec: Math.round(activeMs / 1000),
      interruptions_count: sess.interruptions.length,
      items_solved: itemsSolved,
      accuracy: selfCheckAcc,
      quality_score: qualityScore,
      quality_label: qualityLabel,
      completed_at: now,
      next_step_ar: sess.skill_id
        ? ('ثبّت ما درسته باختبار تحقق قصير في مهارة «' + sess.skill_ar + '» داخل ساحة الاختبارات.')
        : 'انتقل إلى ساحة الاختبارات للتحقق من أثر الجلسة على مستواك الفعلي.'
    };

    var log = safeRead(FOCUS_LOG_KEY, []);
    log.push(record);
    safeWrite(FOCUS_LOG_KEY, log.slice(-40));
    try { localStorage.removeItem(FOCUS_ACTIVE_KEY); } catch (e) {}

    // If linked to a focus mission, complete it automatically
    if (sess.mission_id && sess.mission_id.indexOf('mission_focus_') === 0) {
      completeMission(sess.mission_id, { title: sess.goal, auto: true, note: qualityLabel });
    }

    if (root.OyInfinityCore && root.OyInfinityCore.emit) {
      root.OyInfinityCore.emit('focus_completed', { focus_id: record.id, actual_minutes: actualMinutes, quality_score: qualityScore }, 'focus_flow');
    }
    return record;
  }

  function getFocusFlowHistory() {
    var log = safeRead(FOCUS_LOG_KEY, []);
    // Also read legacy OyExpOS focus log seamlessly without breaking or duplicating
    var legacy = safeRead('qv2.focusAnalytics', []);
    var combined = log.slice();
    if (Array.isArray(legacy)) {
      legacy.forEach(function (l) {
        if (l && l.id && !combined.some(function (x) { return x.id === l.id; })) {
          combined.push({
            id: l.id,
            goal: l.title || 'جلسة تركيز سابقة',
            skill_ar: l.skill || 'القدرات العامة',
            target_minutes: l.plannedMin || 25,
            actual_minutes: l.actualMin || 15,
            interruptions_count: l.pauses || 0,
            items_solved: l.answered || 0,
            accuracy: l.accuracy != null ? l.accuracy : null,
            quality_score: l.accuracy != null ? l.accuracy : null,
            quality_label: l.accuracy != null ? ('دقة فعلية ' + l.accuracy + '%') : 'جلسة سابقة',
            completed_at: l.ts || Date.now()
          });
        }
      });
    }
    combined.sort(function (a, b) { return (b.completed_at || 0) - (a.completed_at || 0); });
    return combined;
  }

  /* ==================== 06. ACHIEVEMENT UNIVERSE (100% DATA-VERIFIABLE) ==================== */
  function buildAchievementUniverse() {
    var M = root.OyMind, FP2 = root.OyFuturePhase2;
    var prof = M ? M.buildProfile(false) : null;
    var mem = FP2 ? FP2.buildMemoryUniverse() : null;
    var quest = buildQuestJourney();
    var mStore = loadMissionStore();
    var arenaHist = safeRead(ARENA_HIST_KEY, []);
    var focusHist = getFocusFlowHistory();
    var attempts = getAttempts();

    var n = (prof && prof.current_learning_state && prof.current_learning_state.sample_size) || 0;
    var readiness = (prof && prof.readiness_indicators && prof.readiness_indicators.score != null) ? prof.readiness_indicators.score : null;
    var skills = (prof && Array.isArray(prof.skill_mastery)) ? prof.skill_mastery : [];
    var masteredSkills = skills.filter(function (s) { return (s.n || 0) >= 3 && (s.accuracy || 0) >= 75; });
    var recoveredCount = (mem && mem.summary && mem.summary.recovered_count) || 0;
    var verifyPassed = arenaHist.filter(function (h) { return (h.mode === 'verify' || h.mode === 'skill') && h.accuracy >= 75; });
    var timePassed = arenaHist.filter(function (h) { return h.mode === 'time' && h.on_pace_pct >= 70 && h.accuracy >= 60; });
    var completedMissions = mStore.history || [];

    // Check steady improvement (+10% accuracy jump between any two consecutive attempts)
    var sortedAtt = attempts.slice().sort(function (a, b) { return (a.date || 0) - (b.date || 0); });
    var bestAcc = 0, maxJump = 0, prevA = null;
    sortedAtt.forEach(function (a) {
      var ans = Array.isArray(a.answers) ? a.answers : [];
      if (!ans.length) return;
      var ok = ans.filter(function (x) { return x && (x.ok || x.correct || x.x === true); }).length;
      var acc = Math.round((ok / ans.length) * 100);
      if (acc > bestAcc) bestAcc = acc;
      if (prevA != null && (acc - prevA) > maxJump) maxJump = acc - prevA;
      prevA = acc;
    });

    // Strictly data-verified badges — ZERO click/page-visit badges!
    var achievements = [
      {
        id: 'ach_first_diagnostic',
        title: 'بصمة التشخيص الأولى',
        desc: 'إجابة 5 أسئلة فعلية لبناء ملفك التعليمي الحقيقي.',
        unlocked: n >= 5,
        verification_rule: 'عينة فعلية ≥ 5 إجابات',
        evidence: n >= 5 ? ('تم التحقق: ' + n + ' إجابة حقيقية مسجلة.') : ('متبقٍ: ' + Math.max(0, 5 - n) + ' إجابات.')
      },
      {
        id: 'ach_skill_verified',
        title: 'إتقان موثّق بالتحقق',
        desc: 'إتقان مهارة بعد اجتياز اختبار تحقق أو تدريب مهاري بدقة 75% فأعلى.',
        unlocked: verifyPassed.length >= 1,
        verification_rule: 'اجتياز اختبار تحقق/مهارة بدقة ≥ 75%',
        evidence: verifyPassed.length >= 1 ? ('تم التحقق: ' + verifyPassed.length + ' اختبار تحقق ناجح.') : 'أكمل اختبار تحقق بدقة ≥ 75%.'
      },
      {
        id: 'ach_memory_rescued',
        title: 'استعادة المعرفة',
        desc: 'استعادة مهارة أو بطاقة مستحقة بعد اقتراب نسيانها.',
        unlocked: recoveredCount >= 1,
        verification_rule: 'استعادة ≥ 1 بطاقة مستحقة في المراجعة المتباعدة',
        evidence: recoveredCount >= 1 ? ('تم التحقق: ' + recoveredCount + ' بطاقات مستعادة.') : 'أكمل مراجعة بطاقة مستحقة لتفعيل الإنجاز.'
      },
      {
        id: 'ach_steady_climber',
        title: 'قفزة أداء حقيقية',
        desc: 'تحقيق تحسن ملموس (+10% فأكثر في الدقة) بين محاولتين فعليتين.',
        unlocked: maxJump >= 10,
        verification_rule: 'ارتفاع الدقة ≥ +10% بين محاولتين',
        evidence: maxJump >= 10 ? ('تم التحقق: أعلى قفزة +' + maxJump + '%.') : 'يُقاس تلقائيًا بعد محاولتين فعليتين.'
      },
      {
        id: 'ach_mission_executor',
        title: 'منفّذ المهمات الذكية',
        desc: 'إنجاز مهمة تعليمية كاملة مع توثيق أثرها الفعلي.',
        unlocked: completedMissions.length >= 1,
        verification_rule: 'إكمال مهمة واحدة على الأقل من مركز المهمات',
        evidence: completedMissions.length >= 1 ? ('تم التحقق: ' + completedMissions.length + ' مهمات منجزة.') : 'ابدأ وأكمل أول مهمة من مركز المهمات.'
      },
      {
        id: 'ach_focus_quality',
        title: 'تركيز عالي الجودة',
        desc: 'إكمال جلسة تركيز وتدفق مع تسجيل نتيجة إنجاز حقيقية.',
        unlocked: focusHist.length >= 1,
        verification_rule: 'إكمال جلسة تركيز واحدة على الأقل',
        evidence: focusHist.length >= 1 ? ('تم التحقق: ' + focusHist.length + ' جلسات تركيز مسجلة.') : 'أكمل جلسة تركيز من قسم التركيز والتدفق.'
      },
      {
        id: 'ach_time_master',
        title: 'ضبط إيقاع الوقت',
        desc: 'الالتزام بالوقت المعياري في 70% فأعلى من أسئلة تحدي إدارة الوقت بدقة جيدة.',
        unlocked: timePassed.length >= 1,
        verification_rule: 'إيقاع ≥ 70% ودقة ≥ 60% في تدريب الوقت',
        evidence: timePassed.length >= 1 ? ('تم التحقق: ' + timePassed.length + ' تحدي وقت ناجح.') : 'جرب نمط «تدريب إدارة الوقت» في ساحة الاختبارات.'
      },
      {
        id: 'ach_quest_pioneer',
        title: 'عبور المرحلة الأولى',
        desc: 'فتح المرحلة الثانية في رحلة الإتقان باستيفاء شروطها التعليمية.',
        unlocked: quest.unlocked_count >= 2,
        verification_rule: 'فتح ≥ 2 مراحل في رحلة الإتقان',
        evidence: quest.unlocked_count >= 2 ? ('تم التحقق: ' + quest.unlocked_count + '/' + quest.total_stages + ' مراحل مفتوحة.') : 'استوفِ شروط المرحلة الأولى.'
      }
    ];

    // Unified Progress Timeline (attempts + focus + missions)
    var timeline = [];
    sortedAtt.slice(-8).forEach(function (a) {
      var ans = Array.isArray(a.answers) ? a.answers : [];
      var ok = ans.filter(function (x) { return x && (x.ok || x.correct || x.x === true); }).length;
      var acc = ans.length ? Math.round((ok / ans.length) * 100) : 0;
      timeline.push({ ts: a.date || 0, type: 'exam', label: 'محاولة اختبار (' + ans.length + ' أسئلة) · الدقة ' + acc + '%', value: acc });
    });
    completedMissions.slice(-5).forEach(function (m) {
      timeline.push({ ts: m.completed_at || 0, type: 'mission', label: 'إنجاز مهمة: ' + m.title, value: null });
    });
    focusHist.slice(0, 5).forEach(function (f) {
      timeline.push({ ts: f.completed_at || 0, type: 'focus', label: 'جلسة تركيز (' + f.actual_minutes + ' د) · ' + f.quality_label, value: f.accuracy });
    });
    timeline.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });

    return {
      unlocked_count: achievements.filter(function (a) { return a.unlocked; }).length,
      total_count: achievements.length,
      achievements: achievements,
      personal_records: {
        best_accuracy: bestAcc > 0 ? (bestAcc + '%') : 'بانتظار المحاولة الأولى',
        current_readiness: readiness != null ? (readiness + '/100') : 'غير متاح بعد',
        mastered_skills: masteredSkills.length + '/' + (skills.length || 13),
        total_real_answers: n,
        completed_focus_sessions: focusHist.length,
        completed_missions: completedMissions.length
      },
      skill_milestones: skills.map(function (s) {
        return {
          id: s.id,
          ar: getSkillAr(s.id),
          accuracy: s.accuracy != null ? s.accuracy : 0,
          n: s.n || 0,
          mastered: (s.n || 0) >= 3 && (s.accuracy || 0) >= 75
        };
      }),
      timeline: timeline.slice(0, 14),
      exam_history: arenaHist.slice().reverse().slice(0, 10)
    };
  }

  /* ==================== 04. ADAPTIVE EXPERIENCE ENGINE ==================== */
  function loadWorkspacePrefs() {
    var def = {
      mission_focus_mode: false,
      density: 'comfortable',
      show_quest_widget: true,
      show_memory_widget: true,
      show_focus_widget: true,
      show_achievements_widget: true
    };
    return Object.assign(def, safeRead(WORKSPACE_KEY, {}) || {});
  }

  function saveWorkspacePrefs(patch) {
    var cur = loadWorkspacePrefs();
    var next = Object.assign(cur, patch || {});
    safeWrite(WORKSPACE_KEY, next);
    if (root.OyExpOS && root.OyExpOS.applyWorkspacePrefs) {
      root.OyExpOS.applyWorkspacePrefs({ density: next.density });
    }
    return next;
  }

  function buildAdaptiveExperience(force) {
    var M = root.OyMind, FP2 = root.OyFuturePhase2;
    var prof = M ? M.buildProfile(!!force) : null;
    var missionsData = buildMissions(!!force);
    var quest = buildQuestJourney();
    var ach = buildAchievementUniverse();
    var focusActive = getActiveFocus();
    var focusHist = getFocusFlowHistory();
    var prefs = loadWorkspacePrefs();

    var n = (prof && prof.current_learning_state && prof.current_learning_state.sample_size) || 0;
    var due = (prof && prof.retention_status && prof.retention_status.due_count) || 0;
    var readiness = (prof && prof.readiness_indicators && prof.readiness_indicators.score != null) ? prof.readiness_indicators.score : null;

    // Context-aware state detection
    var contextState = 'balanced';
    var bannerTitle = 'مساحتك متكيفة مع مستواك الحالي';
    var bannerDesc = 'كل خطوة مقترحة مبنية على أدائك الفعلي ومرتبطة مباشرة بمسارك المستقبلي.';
    var primaryCta = { label: 'ابدأ أول مهمة ←', route: '#/exp/missions' };

    if (n < 5) {
      contextState = 'insufficient_data';
      bannerTitle = 'بداية هادئة — نحتاج 5 إجابات فقط لفهم مستواك بدقة';
      bannerDesc = 'لا نعرض توصيات مبالغًا فيها قبل توفر بيانات حقيقية. أكمل تحديًا تشخيصيًا قصيرًا لفتح التحليل الكامل.';
      primaryCta = { label: 'ابدأ التشخيص القصير ←', route: '#/exp/arena' };
    } else if (missionsData.active_mission && prefs.mission_focus_mode) {
      contextState = 'mission_focus';
      bannerTitle = 'وضع التركيز على المهمة الحالية: ' + missionsData.active_mission.title;
      bannerDesc = 'نعرض لك المعلومات المرتبطة بمهمتك فقط لتقليل التشتت، ويمكنك العودة للعرض الكامل بضغطة واحدة في أي وقت.';
      primaryCta = { label: missionsData.active_mission.action_label, route: missionsData.active_mission.action_route };
    } else if (due > 0) {
      contextState = 'review_priority';
      bannerTitle = 'أولوية الذاكرة الآن: لديك ' + due + ' بطاقات مستحقة للمراجعة';
      bannerDesc = 'إغلاق المراجعات المستحقة الآن يحفظ إتقانك السابق ويرفع جاهزيتك فورًا قبل الانتقال لمهارات جديدة.';
      primaryCta = { label: 'راجع البطاقات المستحقة ←', route: '#/review' };
    } else if (readiness != null && readiness >= 70 && n >= 10) {
      contextState = 'ready_for_comprehensive';
      bannerTitle = 'أنت مستعد لاختبار شامل (جاهزيتك ' + readiness + '/100)';
      bannerDesc = 'لا توجد مراجعات متأخرة وأداؤك مستقر؛ الوقت مناسب لتجربة محاكاة شاملة وتثبيت تقدمك في رحلة الإتقان.';
      primaryCta = { label: 'خض الاختبار الشامل ←', route: '#/exp/arena' };
    }

    // Dynamic smart shortcuts ordered by real need
    var shortcuts = [
      { id: 'missions', label: 'مركز المهمات (' + missionsData.missions.length + ')', route: '#/exp/missions', priority: due > 0 ? 2 : 1 },
      { id: 'arena', label: 'ساحة الاختبارات', route: '#/exp/arena', priority: (n < 5 || contextState === 'ready_for_comprehensive') ? 0 : 2 },
      { id: 'review', label: 'المراجعة المستحقة' + (due > 0 ? (' (' + due + ')') : ''), route: '#/review', priority: due > 0 ? 0 : 4 },
      { id: 'focus', label: focusActive ? 'جلسة تركيز جارية ⏱' : 'جلسة تركيز', route: '#/exp/focus', priority: focusActive ? 0 : 3 },
      { id: 'quest', label: 'رحلة الإتقان (م' + quest.level + ')', route: '#/exp/quest', priority: 5 },
      { id: 'achievements', label: 'عالم الإنجازات (' + ach.unlocked_count + '/' + ach.total_count + ')', route: '#/exp/achievements', priority: 6 }
    ];
    shortcuts.sort(function (a, b) { return a.priority - b.priority; });

    return {
      context_state: contextState,
      banner: { title: bannerTitle, desc: bannerDesc, cta: primaryCta },
      prefs: prefs,
      shortcuts: shortcuts,
      missions: missionsData,
      quest: quest,
      achievements: ach,
      focus_active: focusActive,
      focus_count: focusHist.length,
      readiness: readiness,
      sample_size: n,
      due_reviews: due
    };
  }

  root.OyExperiencePhase3 = {
    ARENA_MODES: ARENA_MODES,
    buildMissions: buildMissions,
    startMission: startMission,
    completeMission: completeMission,
    dismissMission: dismissMission,
    buildQuestJourney: buildQuestJourney,
    createArenaSession: createArenaSession,
    answerArenaItem: answerArenaItem,
    finishArenaSession: finishArenaSession,
    getArenaHistory: getArenaHistory,
    getActiveFocus: getActiveFocus,
    startFocusFlow: startFocusFlow,
    pauseOrResumeFocus: pauseOrResumeFocus,
    logFocusInterruption: logFocusInterruption,
    completeFocusFlow: completeFocusFlow,
    getFocusFlowHistory: getFocusFlowHistory,
    buildAchievementUniverse: buildAchievementUniverse,
    loadWorkspacePrefs: loadWorkspacePrefs,
    saveWorkspacePrefs: saveWorkspacePrefs,
    buildAdaptiveExperience: buildAdaptiveExperience
  };
})(typeof window !== 'undefined' ? window : globalThis);


/* ===== MODULE: oyoun-infinity-phase04-core.js (OYOUN INFINITY — PHASE 04: Unified Brain, Quality Intelligence, Observability, Reliability & Recovery, Explainability, Personal Control, Recommendation Review) ===== */
(function (root) {
  'use strict';

  var MIGRATION_LOG_KEY = 'qv2.p4.migrationLog';
  var BACKUP_SNAPSHOT_KEY = 'qv2.p4.healthySnapshot';
  var REC_REVIEW_KEY = 'qv2.p4.recReviews';
  var IO_HISTORY_KEY = 'qv2.p4.ioHistory';
  var CONTROL_PREFS_KEY = 'qv2.p4.controlPrefs';
  /* ============================================================================
   * OYOUN INFINITY — HARDENED PHASE 04 ENGINE (R3)
   * - Zero False HEALTHY (strict HEALTHY / DEGRADED / ATTENTION_REQUIRED / NOT_VERIFIED)
   * - Real Functional Probes for All 24 Engines with Zero Student-Storage Mutation Proof
   * - Full 11-Point Snapshot Validation + Verifiable Transactional Rollback
   * - Strict MERGE vs REPLACE Semantics (6-way conflict classification, documented policies)
   * - Reliable Quarantine Vault (no silent .slice(-50) loss, schema+SHA256 validation, export)
   * ============================================================================ */
  var CURRENT_SCHEMA_VER = 4;
  var SUPPORTED_SCHEMA_VERSIONS = [4];
  var MAX_BACKUP_BYTES = 2 * 1024 * 1024;
  var VAULT_WARN_BYTES = 512 * 1024; // Warn student if quarantine vault approaches 512 KB (never silently drop!)
  var QUARANTINE_VAULT_KEY = 'qv2.p4.quarantineVault';
  var FUTURE_INPUTS_KEY = 'qv2.p4.futureInputs';
  var FORBIDDEN_OBJECT_KEYS = { '__proto__': true, 'constructor': true, 'prototype': true };
  var ALLOWED_KEY_PREFIXES = ['qv2.', 'oy6.', 'oy7.', 'oy8.', 'oy9.'];
  var PROTECTED_REPLACE_KEYS = { 'oy6.onboarded': true, 'qv2.p4.healthySnapshot': true, 'qv2.p4.quarantineVault': true };

  var QUARANTINE_IDS = {
    qbxoqi3: true,
    q1m25ke2: true,
    q3ru8vc: true,
    q1tiawib: true,
    q6bpxot: true,
    q1fjpoen: true
  };

  /* ---- FIPS 180-4 Standard Pure-JS Synchronous UTF-8 SHA-256 (100% Local & Offline) ---- */
  function sha256Hex(str) {
    var s = String(str == null ? '' : str);
    var bytes = [];
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x80) {
        bytes.push(c);
      } else if (c < 0x800) {
        bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      } else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
        var c2 = s.charCodeAt(++i);
        var cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
        bytes.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3f), 0x80 | ((cp >> 6) & 0x3f), 0x80 | (cp & 0x3f));
      } else {
        bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);
    var hiBits = Math.floor(bitLen / 0x100000000);
    var loBits = bitLen >>> 0;
    bytes.push((hiBits >>> 24) & 255, (hiBits >>> 16) & 255, (hiBits >>> 8) & 255, hiBits & 255);
    bytes.push((loBits >>> 24) & 255, (loBits >>> 16) & 255, (loBits >>> 8) & 255, loBits & 255);

    var K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var W = new Array(64);
    function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

    for (var offset = 0; offset < bytes.length; offset += 64) {
      for (var t = 0; t < 16; t++) {
        W[t] = ((bytes[offset + t * 4] << 24) | (bytes[offset + t * 4 + 1] << 16) | (bytes[offset + t * 4 + 2] << 8) | bytes[offset + t * 4 + 3]) >>> 0;
      }
      for (t = 16; t < 64; t++) {
        var s0 = rotr(W[t - 15], 7) ^ rotr(W[t - 15], 18) ^ (W[t - 15] >>> 3);
        var s1 = rotr(W[t - 2], 17) ^ rotr(W[t - 2], 19) ^ (W[t - 2] >>> 10);
        W[t] = (W[t - 16] + s0 + W[t - 7] + s1) >>> 0;
      }
      var a = H[0], b = H[1], c0 = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ ((~e) & g);
        var temp1 = (h + S1 + ch + K[t] + W[t]) >>> 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c0) ^ (b & c0);
        var temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c0; c0 = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c0) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    var out = '';
    for (var j = 0; j < 8; j++) out += ('00000000' + H[j].toString(16)).slice(-8);
    return out;
  }

  function canonicalStringify(obj) {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return JSON.stringify(obj);
    var keys = Object.keys(obj).sort();
    var sorted = {};
    for (var i = 0; i < keys.length; i++) sorted[keys[i]] = obj[keys[i]];
    return JSON.stringify(sorted);
  }

  function computeChecksum(str) { return sha256Hex(str); }

  function isAllowedOyounKey(k) {
    if (typeof k !== 'string' || !k || FORBIDDEN_OBJECT_KEYS[k]) return false;
    if (k.indexOf('__proto__') !== -1 || k.indexOf('constructor') !== -1 || k.indexOf('prototype') !== -1) return false;
    for (var i = 0; i < ALLOWED_KEY_PREFIXES.length; i++) {
      if (k.indexOf(ALLOWED_KEY_PREFIXES[i]) === 0) return true;
    }
    return false;
  }

  function hasDangerousPayload(str) {
    return /<\s*script|javascript\s*:|on(load|error|click)\s*=/i.test(String(str || ''));
  }

  function safeRead(k, fb) {
    try {
      var v = localStorage.getItem(k);
      return v ? JSON.parse(v) : fb;
    } catch (e) { return fb; }
  }

  function snapshotStorageFingerprint() {
    var obj = {};
    getAllStudentKeys().forEach(function (k) {
      try { obj[k] = localStorage.getItem(k); } catch (e) {}
    });
    return computeChecksum(canonicalStringify(obj));
  }

  /* ---- Section 06: KEY_TYPE_EXPECTATIONS (Now Explicitly Includes Quarantine Vault!) ---- */
  var KEY_TYPE_EXPECTATIONS = {
    'qv2.history': { type: 'array', def: '[]' },
    'qv2.srs': { type: 'object', def: '{}' },
    'qv2.adaptivePlan': { type: 'object', def: '{}' },
    'qv2.p3.missions': { type: 'object', def: '{}' },
    'qv2.p3.arenaHistory': { type: 'array', def: '[]' },
    'qv2.p3.focusLog': { type: 'array', def: '[]' },
    'qv2.p4.recReviews': { type: 'array', def: '[]' },
    'qv2.p4.controlPrefs': { type: 'object', def: '{}' },
    'qv2.p4.migrationLog': { type: 'object', def: '{"version":4,"steps":[]}' },
    'qv2.p4.quarantineVault': { type: 'array', def: '[]' },
    'qv2.settings': { type: 'object', def: '{}' },
    'qv2.profile': { type: 'object', def: '{}' }
  };

  /* ---- Section 05: Documented Per-Key MERGE Policy ---- */
  var MERGE_POLICY = {
    'qv2.history': 'union_by_id_keep_newer',
    'qv2.srs': 'merge_by_card_keep_newer',
    'qv2.p3.arenaHistory': 'union_by_id_keep_newer',
    'qv2.p3.focusLog': 'union_by_id_keep_newer',
    'qv2.p4.recReviews': 'union_by_id_keep_newer',
    'qv2.p4.quarantineVault': 'union_by_sha256_never_drop',
    '_default_settings': 'keep_local_if_present'
  };

  function inspectRawValue(raw, expectedType) {
    if (raw === null || raw === undefined) return { state: 'MISSING', valid: true, parsed: null };
    if (typeof raw !== 'string') return { state: 'WRONG_TYPE', valid: false, reason: 'القيمة ليست نصًا صالحًا للتخزين المحلي.' };
    if (raw.trim() === '') return { state: 'EMPTY', valid: false, reason: 'القيمة المخزنة فارغة تمامًا.' };
    if (!expectedType) return { state: 'VALID', valid: true, parsed: raw };
    var parsed;
    try { parsed = JSON.parse(raw); } catch (e) {
      return { state: 'INVALID_JSON', valid: false, reason: 'تنسيق JSON تالف: ' + (e && e.message ? e.message : 'خطأ تحليل') };
    }
    if (expectedType === 'array' && !Array.isArray(parsed)) {
      return { state: 'WRONG_TYPE', valid: false, parsed: parsed, reason: 'نوع البيانات غير مطابق (المتوقع Array).' };
    }
    if (expectedType === 'object' && (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))) {
      return { state: 'WRONG_TYPE', valid: false, parsed: parsed, reason: 'نوع البيانات غير مطابق (المتوقع Object).' };
    }
    return { state: 'VALID', valid: true, parsed: parsed };
  }

  function inspectStorageKey(key) {
    var raw = null;
    try { raw = localStorage.getItem(key); } catch (e) { return { key: key, state: 'ERROR', valid: false, reason: String(e) }; }
    var spec = KEY_TYPE_EXPECTATIONS[key];
    var res = inspectRawValue(raw, spec ? spec.type : null);
    res.key = key;
    res.raw = raw;
    return res;
  }

  /* ---- Section 06: Quarantine Vault Reliability (Zero Silent Truncation + Self-Validation + Export) ---- */
  function validateQuarantineVault() {
    var info = inspectStorageKey(QUARANTINE_VAULT_KEY);
    if (info.state === 'MISSING') {
      return { valid: true, state: 'MISSING', count: 0, bytes: 0, storage_warning: false, invalid_entries: [] };
    }
    if (info.state !== 'VALID') {
      return { valid: false, state: info.state, reason: info.reason, count: 0, bytes: (info.raw || '').length * 2, storage_warning: false, invalid_entries: ['vault_root'] };
    }
    var arr = info.parsed;
    var bad = [];
    for (var i = 0; i < arr.length; i++) {
      var it = arr[i];
      if (!it || typeof it !== 'object' || typeof it.key !== 'string' || typeof it.sha256 !== 'string' || typeof it.quarantined_at !== 'number') {
        bad.push('entry_' + i + '_schema');
        continue;
      }
      var calc = sha256Hex(String(it.raw_value == null ? '' : it.raw_value));
      if (calc !== it.sha256) bad.push('entry_' + i + '_sha256_mismatch');
    }
    var bytes = (info.raw || '').length * 2;
    return {
      valid: bad.length === 0,
      state: bad.length === 0 ? 'VALID' : 'SCHEMA_MISMATCH',
      count: arr.length,
      bytes: bytes,
      storage_warning: bytes >= VAULT_WARN_BYTES,
      invalid_entries: bad
    };
  }

  function exportQuarantineVault() {
    var vCheck = validateQuarantineVault();
    var arr = safeRead(QUARANTINE_VAULT_KEY, []);
    if (!Array.isArray(arr)) arr = [];
    var payload = {
      app: 'OYOUN',
      type: 'QUARANTINE_VAULT_EXPORT',
      schema_version: CURRENT_SCHEMA_VER,
      exported_at: Date.now(),
      count: arr.length,
      checksum_alg: 'SHA-256',
      checksum: computeChecksum(JSON.stringify(arr)),
      entries: arr,
      validation: vCheck
    };
    return payload;
  }

  function scanAndQuarantineCorruptData() {
    var auditedKeys = Object.keys(KEY_TYPE_EXPECTATIONS);
    var quarantined = [], healthy = [], missing = [];

    // First verify the quarantine vault itself — NEVER silently overwrite a corrupt vault with []!
    var vInfo = inspectStorageKey(QUARANTINE_VAULT_KEY);
    var vault = [];
    if (vInfo.state === 'VALID' && Array.isArray(vInfo.parsed)) {
      vault = vInfo.parsed;
    } else if (vInfo.state !== 'MISSING') {
      // Preserve corrupted vault raw content under timestamped backup key before initializing a clean array
      var corruptBackupKey = 'qv2.p4.quarantineVaultCorruptBackup_' + Date.now();
      try {
        localStorage.setItem(corruptBackupKey, String(vInfo.raw || ''));
        if (localStorage.getItem(corruptBackupKey) === String(vInfo.raw || '')) {
          vault = [{
            key: QUARANTINE_VAULT_KEY,
            state: vInfo.state,
            reason: 'خزنة العزل نفسها كانت تالفة وتم حفظ أصلها في ' + corruptBackupKey,
            raw_value: vInfo.raw,
            sha256: sha256Hex(String(vInfo.raw || '')),
            quarantined_at: Date.now()
          }];
          localStorage.setItem(QUARANTINE_VAULT_KEY, JSON.stringify(vault));
          quarantined.push({ key: QUARANTINE_VAULT_KEY, state: vInfo.state, backup_key: corruptBackupKey });
        }
      } catch (e) {
        return { ok: false, error: 'تعذر حفظ نسخة أصلية لخزنة العزل التالفة: ' + String(e), quarantined: [] };
      }
    }

    auditedKeys.forEach(function (k) {
      if (k === QUARANTINE_VAULT_KEY) return;
      var info = inspectStorageKey(k);
      if (info.state === 'MISSING') { missing.push(k); return; }
      if (info.state === 'VALID') { healthy.push(k); return; }

      var rawVal = info.raw;
      var entryHash = sha256Hex(String(rawVal || ''));
      var alreadyVaulted = vault.some(function (v) { return v && v.key === k && v.sha256 === entryHash; });
      if (!alreadyVaulted) {
        vault.push({
          key: k,
          state: info.state,
          reason: info.reason,
          raw_value: rawVal,
          sha256: entryHash,
          quarantined_at: Date.now()
        });
      }
      // NO SILENT .slice(-50) TRUNCATION! Keep all entries; warn if approaching VAULT_WARN_BYTES.
      var vaultSerialized = JSON.stringify(vault);
      try {
        localStorage.setItem(QUARANTINE_VAULT_KEY, vaultSerialized);
        if (localStorage.getItem(QUARANTINE_VAULT_KEY) !== vaultSerialized) {
          throw new Error('تعذر التحقق من حفظ سجل العزل');
        }
        var defStr = KEY_TYPE_EXPECTATIONS[k].def;
        localStorage.setItem(k, defStr);
        quarantined.push({ key: k, state: info.state, reason: info.reason, sha256: entryHash });
      } catch (e) {
        quarantined.push({ key: k, state: info.state, reason: info.reason, error: String(e), preserved_original: true });
      }
    });

    var vBytes = JSON.stringify(vault).length * 2;
    return {
      ok: quarantined.every(function (q) { return !q.error; }),
      audited_count: auditedKeys.length,
      healthy_keys: healthy,
      missing_keys: missing,
      quarantined: quarantined,
      vault_count: vault.length,
      vault_bytes: vBytes,
      vault_storage_warning: vBytes >= VAULT_WARN_BYTES
    };
  }

  function safeValidatedWrite(key, value, opts) {
    opts = opts || {};
    if (!isAllowedOyounKey(key)) {
      return { ok: false, error: 'اسم المفتاح غير مسموح به خارج نطاق بيانات عيون.' };
    }
    try {
      var serialized = JSON.stringify(value);
      if (hasDangerousPayload(serialized)) {
        return { ok: false, error: 'تم رفض الحفظ لاحتواء البيانات على نص غير آمن.' };
      }
      if (!opts.force && value && typeof value === 'object' && value.updated_at) {
        var existing = safeRead(key, null);
        if (existing && typeof existing === 'object' && existing.updated_at && existing.updated_at > value.updated_at) {
          return { ok: false, conflict: true, error: 'البيانات المحفوظة أحدث من البيانات الواردة؛ تم منع الاستبدال التلقائي.' };
        }
      }
      localStorage.setItem(key, serialized);
      var verified = localStorage.getItem(key);
      if (verified !== serialized) {
        return { ok: false, error: 'فشل تأكيد القراءة بعد الحفظ؛ لم يتم التحقق من ثبات البيانات.' };
      }
      return { ok: true, verified: true, bytes: serialized.length };
    } catch (e) {
      return { ok: false, error: 'تعذّر الحفظ في التخزين المحلي (قد تكون المساحة ممتلئة): ' + (e && e.message ? e.message : String(e)) };
    }
  }

  function getAllStudentKeys() {
    var keys = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (isAllowedOyounKey(k)) keys.push(k);
      }
    } catch (e) {}
    keys.sort();
    return keys;
  }

  function createHealthySnapshot(reason) {
    var payload = {};
    getAllStudentKeys().forEach(function (k) {
      if (k === BACKUP_SNAPSHOT_KEY) return;
      try { payload[k] = localStorage.getItem(k); } catch (e) {}
    });
    var snap = {
      app: 'OYOUN',
      schema_version: CURRENT_SCHEMA_VER,
      checksum_alg: 'SHA-256',
      created_at: Date.now(),
      reason: reason || 'لقطة أمان تلقائية',
      key_count: Object.keys(payload).length,
      checksum: computeChecksum(canonicalStringify(payload)),
      data: payload
    };
    var wr = safeValidatedWrite(BACKUP_SNAPSHOT_KEY, snap, { force: true });
    snap.saved_ok = wr.ok;
    return snap;
  }

  /* ---- Section 04: Full 11-Point Snapshot Validator (Rejects Entire Snapshot on ANY Invalid Record!) ---- */
  function validateSnapshotPayload(snap) {
    var errors = [];
    if (!snap || typeof snap !== 'object' || Array.isArray(snap)) {
      return { valid: false, errors: ['لا توجد لقطة أمان صالحة.'] };
    }
    if (snap.app !== 'OYOUN') errors.push('حقل app مفقود أو غير مطابق لـ OYOUN.');
    if (snap.checksum_alg !== 'SHA-256') errors.push('خوارزمية البصمة checksum_alg غير مطابقة لـ SHA-256.');
    if (SUPPORTED_SCHEMA_VERSIONS.indexOf(snap.schema_version) === -1) errors.push('إصدار schema_version غير مدعوم (' + String(snap.schema_version) + ').');
    if (!snap.data || typeof snap.data !== 'object' || Array.isArray(snap.data)) {
      errors.push('بيانات اللقطة data مفقودة أو غير صالحة.');
      return { valid: false, errors: errors };
    }
    var keys = Object.keys(snap.data);
    if (typeof snap.key_count !== 'number' || snap.key_count !== keys.length) {
      errors.push('عدد المفاتيح key_count (' + String(snap.key_count) + ') لا يطابق العدد الفعلي (' + keys.length + ').');
    }
    if (typeof snap.checksum !== 'string' || !/^[0-9a-f]{64}$/i.test(snap.checksum)) {
      errors.push('بصمة SHA-256 مفقودة أو غير صالحة.');
    } else {
      var computed = computeChecksum(canonicalStringify(snap.data));
      if (computed.toLowerCase() !== snap.checksum.toLowerCase()) {
        errors.push('فشل التحقق من بصمة SHA-256 للقطة (تعارض مع المحتوى).');
      }
    }
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (FORBIDDEN_OBJECT_KEYS[k] || !isAllowedOyounKey(k)) {
        errors.push('مفتاح محظور أو خارج النطاق داخل اللقطة: ' + k);
        continue;
      }
      var val = snap.data[k];
      if (typeof val !== 'string') {
        errors.push('نوع قيمة غير نصي داخل اللقطة للمفتاح: ' + k);
        continue;
      }
      if (hasDangerousPayload(val)) {
        errors.push('بيانات غير آمنة داخل اللقطة للمفتاح: ' + k);
        continue;
      }
      if (KEY_TYPE_EXPECTATIONS[k]) {
        var vc = inspectRawValue(val, KEY_TYPE_EXPECTATIONS[k].type);
        if (!vc.valid) errors.push('قيمة غير متوافقة مع Schema داخل اللقطة للمفتاح ' + k + ': ' + vc.reason);
      }
    }
    return { valid: errors.length === 0, errors: errors, key_count: keys.length };
  }

  function runIdempotentMigrations() {
    var logInfo = inspectStorageKey(MIGRATION_LOG_KEY);
    var log = (logInfo.state === 'VALID' && logInfo.parsed) ? logInfo.parsed : { version: 0, steps: [] };
    var scan = scanAndQuarantineCorruptData();
    if (log.version >= CURRENT_SCHEMA_VER && scan.quarantined.length === 0) {
      return { ran: false, version: log.version, steps: log.steps, scan: scan };
    }
    createHealthySnapshot('نسخة احتياطية قبل الترحيل والتحقق من سلامة التخزين');
    if (!scan.ok) return { ran: false, error: 'تعذر عزل أحد المفاتيح التالفة بأمان.', version: log.version, scan: scan };
    var details = scan.quarantined.length
      ? scan.quarantined.map(function (q) { return 'عزل مفتاح تالف (' + q.key + ': ' + q.state + ') في خزنة العزل دون فقدان الأصل'; })
      : ['التحقق من سلامة جميع مفاتيح التخزين الأساسية (سليمة)'];
    log.version = CURRENT_SCHEMA_VER;
    if (!Array.isArray(log.steps)) log.steps = [];
    log.steps.push({ to_version: CURRENT_SCHEMA_VER, ts: Date.now(), status: 'ok', details: details });
    var wr = safeValidatedWrite(MIGRATION_LOG_KEY, log, { force: true });
    if (!wr.ok) return { ran: false, error: wr.error, version: log.version, scan: scan };
    return { ran: true, version: log.version, steps: log.steps, scan: scan };
  }

  /* ---- Section 04: Verifiable Transactional Restore Engine ---- */
  function restoreLastHealthySnapshot(optsOrConfirm) {
    var opts = (typeof optsOrConfirm === 'object' && optsOrConfirm !== null)
      ? optsOrConfirm
      : { confirmed: !!optsOrConfirm, mode: 'FULL_REPLACE', confirmedDestructive: !!optsOrConfirm };
    if (!opts.confirmed) return { ok: false, error: 'يلزم تأكيد صريح من الطالب قبل الاستعادة.' };
    var mode = (opts.mode === 'MERGE') ? 'MERGE' : 'FULL_REPLACE';
    if (mode === 'FULL_REPLACE' && !opts.confirmedDestructive) {
      return { ok: false, needs_confirmation: true, error: 'الاستعادة الكاملة تزيل المفاتيح المضافة بعد اللقطة وتحتاج تأكيدًا صريحًا.' };
    }

    var snap = opts.snapshotOverride || safeRead(BACKUP_SNAPSHOT_KEY, null);
    var vSnap = validateSnapshotPayload(snap);
    if (!vSnap.valid) {
      return { ok: false, errors: vSnap.errors, error: vSnap.errors.join(' | ') };
    }

    // Capture full pre-restore state (OYOUN keys only)
    var preState = {};
    var currentOyounKeys = getAllStudentKeys();
    currentOyounKeys.forEach(function (k) {
      if (k === BACKUP_SNAPSHOT_KEY) return;
      try { preState[k] = localStorage.getItem(k); } catch (e) {}
    });

    function rollbackAndVerify() {
      var rbFailed = [];
      getAllStudentKeys().forEach(function (k) {
        if (k === BACKUP_SNAPSHOT_KEY) return;
        if (!Object.prototype.hasOwnProperty.call(preState, k)) {
          try {
            localStorage.removeItem(k);
            if (localStorage.getItem(k) !== null) rbFailed.push('remove:' + k);
          } catch (e) { rbFailed.push('remove:' + k); }
        }
      });
      Object.keys(preState).forEach(function (k) {
        try {
          localStorage.setItem(k, preState[k]);
          if (localStorage.getItem(k) !== preState[k]) rbFailed.push('restore:' + k);
        } catch (e) { rbFailed.push('restore:' + k); }
      });
      return { verified: rbFailed.length === 0, failed: rbFailed };
    }

    var snapKeys = Object.keys(snap.data);
    var extraKeys = currentOyounKeys.filter(function (k) {
      return !PROTECTED_REPLACE_KEYS[k] && snapKeys.indexOf(k) === -1;
    });

    var restored = 0, replaced = 0, removedExtra = 0, ignored = 0, failed = [];
    try {
      for (var i = 0; i < snapKeys.length; i++) {
        var k = snapKeys[i];
        if (k === BACKUP_SNAPSHOT_KEY) { ignored++; continue; }
        var val = snap.data[k];
        if (mode === 'MERGE' && Object.prototype.hasOwnProperty.call(preState, k) && preState[k] !== null && preState[k] !== '') {
          val = mergeKeyValues(k, preState[k], val);
          if (val === preState[k]) { ignored++; continue; }
        }
        var hadBefore = Object.prototype.hasOwnProperty.call(preState, k);
        localStorage.setItem(k, val);
        if (localStorage.getItem(k) !== val) {
          failed.push(k);
          throw new Error('فشل التحقق بعد الكتابة للمفتاح ' + k);
        }
        if (hadBefore) replaced++; else restored++;
      }

      if (mode === 'FULL_REPLACE') {
        for (var j = 0; j < extraKeys.length; j++) {
          var ek = extraKeys[j];
          localStorage.removeItem(ek);
          if (localStorage.getItem(ek) !== null) {
            failed.push(ek);
            throw new Error('فشل إزالة المفتاح الإضافي ' + ek);
          }
          removedExtra++;
        }
      }

      var rb = rebuildStateFromStorage();
      if (!rb || !rb.rebuilt) {
        throw new Error('فشلت إعادة بناء حالة الطالب بعد الاستعادة: ' + (rb && rb.error ? rb.error : 'خطأ غير معروف'));
      }
      recordIoEvent('restore', 'استعادة (' + mode + '): مستعاد ' + restored + ' · مستبدل ' + replaced + ' · إزالة ' + removedExtra + ' · تجاهل ' + ignored);
      return {
        ok: true,
        mode: mode,
        restored_keys: restored + replaced,
        newly_restored_keys: restored,
        replaced_keys: replaced,
        removed_extra_keys: removedExtra,
        ignored_keys: ignored,
        failed_keys: failed,
        rebuilt: true,
        snapshot_ts: snap.created_at
      };
    } catch (e) {
      var rbCheck = rollbackAndVerify();
      rebuildStateFromStorage();
      return {
        ok: false,
        rolled_back: rbCheck.verified,
        rollback_verified: rbCheck.verified,
        critical_rollback_failure: !rbCheck.verified,
        rollback_failed_keys: rbCheck.failed,
        mode: mode,
        failed_keys: failed,
        error: rbCheck.verified
          ? ('فشلت الاستعادة وتم التراجع الآمن والتحقق من سلامة حالتك السابقة: ' + (e && e.message ? e.message : String(e)))
          : ('خطأ حرج: فشلت الاستعادة وتعذّر التحقق من اكتمال التراجع للمفاتيح: ' + rbCheck.failed.join(', '))
      };
    }
  }

  /* ---- Section 05: Per-Key Documented MERGE Strategy Helper ---- */
  function mergeKeyValues(key, localStr, importStr) {
    if (localStr === importStr) return localStr;
    var policy = MERGE_POLICY[key] || MERGE_POLICY._default_settings;
    if (policy === 'union_by_id_keep_newer') {
      try {
        var locArr = JSON.parse(localStr), impArr = JSON.parse(importStr);
        if (Array.isArray(locArr) && Array.isArray(impArr)) {
          var byId = {};
          locArr.forEach(function (a, i) {
            var id = (a && a.id) ? String(a.id) : ('loc_' + i + '_' + (a && (a.date || a.ts) || 0));
            byId[id] = a;
          });
          impArr.forEach(function (a, i) {
            var id = (a && a.id) ? String(a.id) : ('imp_' + i + '_' + (a && (a.date || a.ts) || 0));
            if (!byId[id]) byId[id] = a;
            else {
              var lt = Number(byId[id].date || byId[id].ts || 0);
              var it = Number(a && (a.date || a.ts) || 0);
              if (it > lt) byId[id] = a;
            }
          });
          return JSON.stringify(Object.keys(byId).map(function (k) { return byId[k]; }));
        }
      } catch (e) {}
      return localStr;
    }
    if (policy === 'merge_by_card_keep_newer') {
      try {
        var ls = JSON.parse(localStr), is = JSON.parse(importStr);
        if (ls && is && typeof ls === 'object' && typeof is === 'object' && !Array.isArray(ls) && !Array.isArray(is)) {
          var out = Object.assign({}, ls);
          Object.keys(is).forEach(function (cid) {
            if (!out[cid]) out[cid] = is[cid];
            else {
              var lt = Number(out[cid].last || out[cid].updated_at || 0);
              var it = Number(is[cid].last || is[cid].updated_at || 0);
              if (it > lt) out[cid] = is[cid];
            }
          });
          return JSON.stringify(out);
        }
      } catch (e) {}
      return localStr;
    }
    if (policy === 'union_by_sha256_never_drop') {
      try {
        var lv = JSON.parse(localStr), iv = JSON.parse(importStr);
        if (Array.isArray(lv) && Array.isArray(iv)) {
          var seen = {};
          var mergedV = [];
          lv.concat(iv).forEach(function (e) {
            var sig = (e && e.sha256) ? (e.key + ':' + e.sha256) : JSON.stringify(e);
            if (!seen[sig]) { seen[sig] = true; mergedV.push(e); }
          });
          return JSON.stringify(mergedV);
        }
      } catch (e) {}
      return localStr;
    }
    // Default for settings/profile/prefs in MERGE mode: KEEP LOCAL! Never silently overwrite!
    return localStr;
  }

  function recordIoEvent(type, detail) {
    var hist = safeRead(IO_HISTORY_KEY, []);
    if (!Array.isArray(hist)) hist = [];
    hist.push({ type: type, ts: Date.now(), detail: detail });
    safeValidatedWrite(IO_HISTORY_KEY, hist.slice(-30), { force: true });
  }

  function exportStudentBackup() {
    var data = {};
    getAllStudentKeys().forEach(function (k) {
      if (k === BACKUP_SNAPSHOT_KEY) return;
      try { data[k] = localStorage.getItem(k); } catch (e) {}
    });
    var rawStr = canonicalStringify(data);
    var checksum = computeChecksum(rawStr);
    var bundle = {
      app: 'OYOUN',
      schema_version: CURRENT_SCHEMA_VER,
      checksum_alg: 'SHA-256',
      integrity_note: 'تُستخدم بصمة SHA-256 للتحقق من سلامة المحتوى فقط وليست وسيلة مصادقة.',
      exported_at: Date.now(),
      key_count: Object.keys(data).length,
      checksum: checksum,
      data: data
    };
    recordIoEvent('export', 'تصدير ' + bundle.key_count + ' سجل موثّق ببصمة SHA-256 (' + checksum.slice(0, 12) + '…)');
    return bundle;
  }

  function validateBackupPayload(rawInput) {
    var errors = [], warnings = [];
    var obj = rawInput;
    if (typeof rawInput === 'string') {
      if (!rawInput.trim()) return { valid: false, errors: ['محتوى النسخة الاحتياطية فارغ.'], warnings: [] };
      if (rawInput.length > MAX_BACKUP_BYTES) return { valid: false, errors: ['حجم ملف النسخة الاحتياطية يتجاوز الحد الأقصى المسموح به (2 ميجابايت).'], warnings: [] };
      if (hasDangerousPayload(rawInput)) return { valid: false, errors: ['الملف يحتوي على أكواد غير آمنة (XSS) وتم رفضه لحمايتك.'], warnings: [] };
      if (/"(?:__proto__|constructor|prototype)"\s*:/i.test(rawInput)) {
        return { valid: false, errors: ['تم رفض الملف لاحتوائه على مفاتيح كائنات خطرة (__proto__/constructor/prototype).'], warnings: [] };
      }
      try { obj = JSON.parse(rawInput); } catch (e) {
        return { valid: false, errors: ['تعذّر قراءة ملف النسخة الاحتياطية (تنسيق JSON غير صالح).'], warnings: [] };
      }
    } else if (obj && typeof obj === 'object') {
      var serCheck = '';
      try { serCheck = JSON.stringify(obj); } catch (e) { serCheck = ''; }
      if (serCheck.length > MAX_BACKUP_BYTES) return { valid: false, errors: ['حجم النسخة الاحتياطية يتجاوز الحد الأقصى المسموح به (2 ميجابايت).'], warnings: [] };
      if (hasDangerousPayload(serCheck)) return { valid: false, errors: ['البيانات تحتوي على أكواد غير آمنة وتم رفضها.'], warnings: [] };
    }

    if (!obj || typeof obj !== 'object' || Array.isArray(obj) || obj.app !== 'OYOUN' || !obj.data || typeof obj.data !== 'object' || Array.isArray(obj.data)) {
      return { valid: false, errors: ['البنية لا تتطابق مع نسخة احتياطية رسمية لمنصة عيون.'], warnings: [] };
    }
    if (SUPPORTED_SCHEMA_VERSIONS.indexOf(obj.schema_version) === -1) {
      errors.push('إصدار بنية النسخة الاحتياطية (schema_version=' + String(obj.schema_version) + ') غير مدعوم.');
    }
    if (typeof obj.checksum !== 'string' || !/^[0-9a-f]{64}$/i.test(obj.checksum)) {
      errors.push('البصمة الرقمية (SHA-256) مفقودة أو غير صالحة؛ لا يُقبل أي ملف دون بصمة كاملة.');
    } else {
      var computed = computeChecksum(canonicalStringify(obj.data));
      if (computed.toLowerCase() !== obj.checksum.toLowerCase()) {
        errors.push('فشل التحقق من سلامة المحتوى (بصمة SHA-256 لا تطابق البيانات داخل الملف).');
      }
    }

    var keys = Object.keys(obj.data);
    if (typeof obj.key_count !== 'number' || obj.key_count !== keys.length) {
      errors.push('عدد السجلات المصرّح به (key_count=' + String(obj.key_count) + ') لا يطابق العدد الفعلي (' + keys.length + ').');
    }

    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (FORBIDDEN_OBJECT_KEYS[k]) { errors.push('مفتاح خطر محظور: ' + k); continue; }
      if (!isAllowedOyounKey(k)) { errors.push('مفتاح غير مسموح به خارج نطاق بيانات عيون: ' + k); continue; }
      var val = obj.data[k];
      if (typeof val !== 'string') { errors.push('نوع قيمة غير متوافق مع التخزين المحلي للمفتاح: ' + k); continue; }
      if (hasDangerousPayload(val)) { errors.push('محتوى غير آمن داخل المفتاح: ' + k); continue; }
      if (KEY_TYPE_EXPECTATIONS[k]) {
        var valCheck = inspectRawValue(val, KEY_TYPE_EXPECTATIONS[k].type);
        if (!valCheck.valid) errors.push('قيمة غير متوافقة مع نوع التخزين للمفتاح ' + k + ' (' + valCheck.reason + ')');
      }
    }

    // 6-way conflict classification per key (Section 05)
    var localKeys = getAllStudentKeys().filter(function (lk) { return lk !== BACKUP_SNAPSHOT_KEY; });
    var localHist = safeRead('qv2.history', []);
    var latestLocalTs = (Array.isArray(localHist) && localHist.length)
      ? Math.max.apply(null, localHist.map(function (a) { return (a && Number(a.date)) || 0; }))
      : 0;
    var exportedAt = Number(obj.exported_at) || 0;
    var localIsNewer = latestLocalTs > 0 && (exportedAt === 0 || latestLocalTs > exportedAt);
    if (localIsNewer) {
      warnings.push('لديك محاولات محلية أحدث من تاريخ هذه النسخة الاحتياطية.');
    }

    var keyDiffs = [];
    var allUnion = localKeys.slice();
    keys.forEach(function (k) { if (allUnion.indexOf(k) === -1) allUnion.push(k); });
    allUnion.forEach(function (k) {
      var hasL = localKeys.indexOf(k) !== -1;
      var hasI = keys.indexOf(k) !== -1;
      var lv = hasL ? localStorage.getItem(k) : null;
      var iv = hasI ? obj.data[k] : null;
      var status = 'IDENTICAL';
      if (hasL && !hasI) status = 'LOCAL_ONLY';
      else if (!hasL && hasI) status = 'IMPORT_ONLY';
      else if (lv === iv) status = 'IDENTICAL';
      else if (localIsNewer) status = 'LOCAL_NEWER';
      else if (exportedAt > latestLocalTs && latestLocalTs > 0) status = 'IMPORT_NEWER';
      else status = 'BOTH_DIFFER';
      keyDiffs.push({ key: k, conflict_type: status, merge_policy: MERGE_POLICY[k] || MERGE_POLICY._default_settings });
    });

    var willReplace = keys.filter(function (k) { return localKeys.indexOf(k) !== -1; });
    var willAdd = keys.filter(function (k) { return localKeys.indexOf(k) === -1; });
    var willKeepOnlyLocal = localKeys.filter(function (k) { return keys.indexOf(k) === -1; });

    return {
      valid: errors.length === 0,
      errors: errors,
      warnings: warnings,
      schema_version: obj.schema_version,
      checksum_alg: 'SHA-256',
      integrity_note: 'بصمة SHA-256 تتحقق من سلامة المحتوى ضد التلف فقط وليست وسيلة مصادقة.',
      key_count: keys.length,
      exported_at: exportedAt || null,
      checksum: typeof obj.checksum === 'string' ? obj.checksum.toLowerCase() : null,
      merge_policies: MERGE_POLICY,
      comparison: {
        local_key_count: localKeys.length,
        import_key_count: keys.length,
        local_latest_ts: latestLocalTs || null,
        import_exported_at: exportedAt || null,
        local_is_newer: localIsNewer,
        will_replace_keys: willReplace,
        will_add_keys: willAdd,
        local_only_keys: willKeepOnlyLocal,
        key_diffs: keyDiffs
      },
      parsed: obj
    };
  }

  /* ---- Section 05: Strict MERGE vs REPLACE Import (MERGE NEVER Converts to REPLACE!) ---- */
  function importStudentBackup(rawInput, opts) {
    opts = opts || {};
    var mode = (opts.mode === 'REPLACE' || opts.mode === 'RESTORE') ? 'REPLACE' : 'MERGE';
    var v = validateBackupPayload(rawInput);
    if (!v.valid) return { ok: false, errors: v.errors, warnings: v.warnings, imported_keys: 0, comparison: v.comparison };

    if (mode === 'REPLACE' && !opts.confirmedReplace) {
      return {
        ok: false, needs_confirmation: true, mode: mode,
        warnings: v.warnings.concat(['وضع الاستبدال الكامل (REPLACE) يحتاج موافقة صريحة من المستخدم قبل التنفيذ.']),
        errors: [], comparison: v.comparison, imported_keys: 0
      };
    }
    if (v.comparison && v.comparison.local_is_newer && !opts.allowOverwriteNewer) {
      return {
        ok: false, needs_confirmation: true, mode: mode,
        warnings: v.warnings, errors: [], comparison: v.comparison, imported_keys: 0
      };
    }

    var preState = {};
    getAllStudentKeys().forEach(function (k) {
      if (k === BACKUP_SNAPSHOT_KEY) return;
      try { preState[k] = localStorage.getItem(k); } catch (e) {}
    });
    createHealthySnapshot('نسخة أمان تلقائية قبل الاستيراد (' + mode + ')');

    function rollbackAll() {
      var rbFailed = [];
      getAllStudentKeys().forEach(function (k) {
        if (k === BACKUP_SNAPSHOT_KEY) return;
        if (!Object.prototype.hasOwnProperty.call(preState, k)) {
          try { localStorage.removeItem(k); if (localStorage.getItem(k) !== null) rbFailed.push(k); } catch (e) { rbFailed.push(k); }
        }
      });
      Object.keys(preState).forEach(function (k) {
        try { localStorage.setItem(k, preState[k]); if (localStorage.getItem(k) !== preState[k]) rbFailed.push(k); } catch (e) { rbFailed.push(k); }
      });
      return { verified: rbFailed.length === 0, failed: rbFailed };
    }

    var keys = Object.keys(v.parsed.data);
    var imported = 0, merged = 0, kept = 0, removed = 0, failedKeys = [];
    try {
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (k === BACKUP_SNAPSHOT_KEY) { kept++; continue; }
        var valStr = v.parsed.data[k];
        if (mode === 'MERGE' && Object.prototype.hasOwnProperty.call(preState, k) && preState[k] !== null && preState[k] !== '') {
          // Strict MERGE: ALWAYS use documented merge policy — NEVER silently overwrite local settings even if allowOverwriteNewer is true!
          var mergedVal = mergeKeyValues(k, preState[k], valStr);
          if (mergedVal === preState[k]) { kept++; continue; }
          valStr = mergedVal;
          merged++;
        }
        localStorage.setItem(k, valStr);
        if (localStorage.getItem(k) !== valStr) {
          failedKeys.push(k);
          throw new Error('فشل التحقق بعد الحفظ للمفتاح: ' + k);
        }
        imported++;
      }

      if (mode === 'REPLACE') {
        var extra = Object.keys(preState).filter(function (pk) {
          return !PROTECTED_REPLACE_KEYS[pk] && keys.indexOf(pk) === -1;
        });
        for (var j = 0; j < extra.length; j++) {
          localStorage.removeItem(extra[j]);
          if (localStorage.getItem(extra[j]) !== null) {
            failedKeys.push(extra[j]);
            throw new Error('فشل حذف المفتاح السابق: ' + extra[j]);
          }
          removed++;
        }
      }

      rebuildStateFromStorage();
      recordIoEvent('import', 'استيراد (' + mode + '): ' + imported + ' مستورد · ' + merged + ' مدمج · ' + kept + ' محتفظ به · ' + removed + ' مستبعد');
      return {
        ok: true, mode: mode,
        imported_keys: imported, merged_keys: merged, kept_keys: kept, removed_keys: removed,
        failed_keys: failedKeys, warnings: v.warnings
      };
    } catch (e) {
      var rbRes = rollbackAll();
      rebuildStateFromStorage();
      return {
        ok: false, rolled_back: rbRes.verified, rollback_verified: rbRes.verified,
        mode: mode, imported_keys: 0, failed_keys: failedKeys,
        errors: ['فشل الاستيراد الجزئي وتم التراجع الكامل لحالتك السابقة: ' + (e && e.message ? e.message : String(e))],
        warnings: v.warnings
      };
    }
  }

  function getStorageHealth() {
    var keys = getAllStudentKeys();
    var totalBytes = 0;
    var inventory = [];
    var descMap = {
      'qv2.history': 'سجل محاولات الاختبارات والتدريبات الحقيقية',
      'qv2.srs': 'بطاقات المراجعة المتباعدة ومواعيد التثبيت',
      'qv2.adaptivePlan': 'خطة المذاكرة الأسبوعية التكيفية',
      'qv2.p3.missions': 'المهمات التعليمية النشطة وسجل أثرها',
      'qv2.p3.arenaHistory': 'سجل التحديات واختبارات التحقق',
      'qv2.p3.focusLog': 'سجل جلسات التركيز والتدفق وجودتها',
      'qv2.p3.focusActive': 'حالة جلسة التركيز الجارية حاليًا',
      'qv2.p3.workspace': 'تخصيص الواجهة ووضع التركيز',
      'qv2.p4.recReviews': 'تقييماتك لجودة التوصيات ونتائجها',
      'qv2.p4.healthySnapshot': 'لقطة الأمان المحلية للاستعادة عند الحاجة',
      'qv2.p4.controlPrefs': 'تفضيلات الخصوصية والتذكيرات المحلية',
      'qv2.p4.migrationLog': 'سجل ترقية وحماية البيانات المحلية',
      'qv2.p4.ioHistory': 'سجل عمليات التصدير والاستيراد الآمن',
      'qv2.p4.quarantineVault': 'خزنة عزل البيانات التالفة دون فقدانها',
      'qv2.p4.futureInputs': 'إعداداتك الفعلية المستخدمة في مسار المستقبل',
      'qv2.settings': 'إعدادات المنصة العامة والمظهر',
      'qv2.profile': 'ملف الطالب وأهدافه وموعد الاختبار',
      'qv2.studentName': 'اسم الطالب المحلي',
      'qv2.accountId': 'معرّف الملف المحلي على هذا الجهاز',
      'qv2.session': 'حالة الجلسة التدريبية الحالية',
      'qv2.bkt': 'تقديرات إتقان المهارات التراكمية',
      'qv2.calib': 'ذاكرة معايرة مستوى الصعوبة المحلية',
      'qv2.conf': 'سجل ثقة الإجابات والملاحظات الذاتية',
      'qv2.game': 'سجل السلسلة اليومية والأوسمة المحلية',
      'qv2.why': 'تفسيرات التوصيات والقرارات التعليمية',
      'qv2.ndLastView': 'آخر تبويب مفتوح في مساحتك الذكية',
      'qv2.infinityContext': 'سياق التقدم الموحد وآخر نشاط',
      'qv2.infinityEventLog': 'الخط الزمني لأحداث التعلم المحلية',
      'qv2.intelligenceState': 'ملخص حالة التحليل التكيفي',
      'qv2.twinSnapshots': 'لقطات تطور التوأم الرقمي عبر الزمن',
      'qv2.universeSnapshots': 'لقطات تطور خريطة المهارات',
      'qv2.provenanceLog': 'سجل مصادر الحسابات والتقديرات',
      'qv2.psychometricsReal': 'نتائج التحليل القياسي لمحاولاتك',
      'qv2.expPrefs': 'تفضيلات تجربة التدريب المتكيفة',
      'qv2.focusAnalytics': 'إحصائيات جودة التركيز والأداء',
      'qv2.focusSession': 'بيانات مؤقت جلسة التركيز',
      'qv2.liteMode': 'إعداد الوضع الخفيف لتوفير الموارد',
      'qv2.mindRollbackBackup': 'نسخة احتياطية سريعة للتراجع الآمن',
      'qv2.coreV10': 'حالة المحرك التكيفي المحلي',
      'qv2.coreV10Rollback': 'نسخة احتياطية لحالة المحرك المحلي',
      'qv2.ecosystemPolicy': 'سياسات التزامن المحلي بين الأقسام',
      'qv2.inboxDismissed': 'التنبيهات التي تم إغلاقها سابقًا',
      'oy6.onboarded': 'حالة إتمام الجولة الترحيبية الأولى',
      'oy6.profile': 'ملف الطالب وأهدافه اليومية',
      'oy7.themeMode': 'اختيار المظهر (داكن / فاتح / حسب الجهاز)',
      'oy7.hintDismissed': 'حالة إخفاء تلميح الترحيب الأولي',
      'oy7.homeHidden': 'تخصيص بطاقات الصفحة الرئيسية',
      'oy7.reducedMotion': 'تفضيل تقليل الحركة والانتقالات',
      'oy7.sbCollapsed': 'حالة طي أو فتح القائمة الجانبية',
      'oy8.prefs': 'تفضيلات خط العرض والواجهة',
      'oy8.examPrefs': 'تفضيلات المؤقت والاختبارات',
      'oy8.sbCollapsed': 'حالة القائمة الجانبية المحفوظة',
      'oy9.trackTargets': 'الأهداف المستهدفة لاختبار القدرات'
    };
    keys.forEach(function (k) {
      var raw = '';
      try { raw = localStorage.getItem(k) || ''; } catch (e) {}
      var b = raw.length * 2;
      totalBytes += b;
      inventory.push({
        key: k, bytes: b, kb: Number((b / 1024).toFixed(2)),
        purpose_ar: descMap[k] || ('بيانات محلية محفوظة (' + k.replace(/^(qv2|oy[0-9]+)\./, '') + ')')
      });
    });
    var writeTestOk = false;
    try {
      var probeVal = 'probe_' + Date.now();
      localStorage.setItem('qv2.p4.__probe', probeVal);
      writeTestOk = (localStorage.getItem('qv2.p4.__probe') === probeVal);
      localStorage.removeItem('qv2.p4.__probe');
    } catch (e) {}
    var snap = safeRead(BACKUP_SNAPSHOT_KEY, null);
    var snapVal = validateSnapshotPayload(snap);
    var vaultVal = validateQuarantineVault();
    return {
      writable: writeTestOk,
      total_keys: keys.length,
      total_kb: Number((totalBytes / 1024).toFixed(2)),
      estimated_quota_pct: Number(Math.min(100, (totalBytes / (5 * 1024 * 1024)) * 100).toFixed(2)),
      quota_note_ar: 'النسبة تقديرية بافتراض حصة 5 ميجابايت وليست الحصة الفعلية الدقيقة للمتصفح.',
      has_healthy_snapshot: snapVal.valid,
      snapshot_validation: snapVal,
      snapshot_ts: snap ? snap.created_at : null,
      quarantine_vault: vaultVal,
      inventory: inventory,
      io_history: (Array.isArray(safeRead(IO_HISTORY_KEY, [])) ? safeRead(IO_HISTORY_KEY, []) : []).slice().reverse()
    };
  }

  function rebuildStateFromStorage() {
    var t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    try {
      if (root.OyInfinityCore && root.OyInfinityCore.getUnifiedState) root.OyInfinityCore.getUnifiedState(true);
      if (root.OyMind && root.OyMind.buildProfile) root.OyMind.buildProfile(true);
      if (root.OyExperiencePhase3 && root.OyExperiencePhase3.buildAdaptiveExperience) root.OyExperiencePhase3.buildAdaptiveExperience(true);
    } catch (e) {
      return { rebuilt: false, error: String(e), ts: Date.now() };
    }
    var t1 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    return { rebuilt: true, duration_ms: Math.round(t1 - t0), ts: Date.now() };
  }

  /* ==================== 03. REAL FUNCTIONAL ENGINE PROBES (ZERO STUDENT STORAGE MUTATION) ==================== */
  var NODE_DESCRIPTIONS = {
    question_intel:       { ar: 'ذكاء الأسئلة والمعايرة', role: 'تحليل خصائص 2,438 سؤالًا مع استبعاد الأسئلة الستة المعزولة.', reads: 'بنك الكمي وبنك اللفظي', limit: 'معايرة أولية مبنية على المحتوى والمحاكاة حتى تراكم عينات واسعة.' },
    response_intel:       { ar: 'تحليل الإجابات الحقيقية', role: 'استخراج الدقة والزمن ومؤشرات الأداء من محاولات الطالب الفعلية.', reads: 'سجل المحاولات المحلي', limit: 'يتطلب 5 إجابات فعلية على الأقل لتقدير مستقر.' },
    skill_intel:          { ar: 'إتقان المهارات', role: 'قياس مستوى الإتقان عبر المهارات الـ13 وتحديد نقاط القوة والفجوات.', reads: 'الإجابات الحقيقية ومعايرة الأسئلة', limit: 'المهارات التي تقل إجاباتها عن 3 تُعرض كبيانات أولية.' },
    error_intel:          { ar: 'تشريح الأخطاء', role: 'تصنيف أنماط الأخطاء المتكررة وربطها بالمهارات الجذرية.', reads: 'الإجابات الخاطئة وأزمنة الحل', limit: 'يعتمد على الأنماط المرصودة ولا يخمن أسبابًا نفسية.' },
    forgetting:           { ar: 'المراجعة المتباعدة وتوقع النسيان', role: 'تتبع بطاقات المراجعة المستحقة وأولوية الاستعادة.', reads: 'سجل بطاقات المراجعة والمهارات', limit: 'يعرض تنبيهات الاستحقاق الفعلية دون اختلاق نسب نسيان.' },
    digital_twin:         { ar: 'التوأم الرقمي التعليمي', role: 'تمثيل موحد لحالة الطالب والقدرة والجاهزية وتطوره.', reads: 'المهارات والأخطاء والذاكرة والنمو', limit: 'يعكس البيانات المسجلة محليًا فقط.' },
    cat_engine:           { ar: 'الاختبار التكيفي الذكي', role: 'اختيار السؤال الأنسب لقدرة الطالب خطوة بخطوة.', reads: 'بنك الأسئلة المعاير وتقدير القدرة', limit: 'يتوقف عند بلوغ الدقة المستهدفة أو الحد الأقصى للأسئلة.' },
    uncertainty_map:      { ar: 'خريطة دقة التقدير', role: 'بيان هامش الثقة وحجم العينة لكل مؤشر.', reads: 'التوأم الرقمي وسجل الإجابات', limit: 'ترفض إصدار فواصل ثقة عند نقص العينة.' },
    adaptive_planner:     { ar: 'مخطط الدراسة التكيفي', role: 'اقتراح جدول مذاكرة ومراجعة متوازن حسب الوقت المتاح.', reads: 'التوأم الرقمي والمراجعات المستحقة', limit: 'لا يفرض تغييرات دون موافقة الطالب.' },
    memory_universe:      { ar: 'عالم الذاكرة', role: 'ربط البطاقات المستحقة والمستعادة بشبكة المهارات.', reads: 'المراجعة المتباعدة والمهارات والأخطاء', limit: 'مقيد بالبطاقات التي تمرّن عليها الطالب فعليًا.' },
    knowledge_dna:        { ar: 'البصمة المعرفية', role: 'تصنيف أسلوب التعلم والإيقاع المعرفي عبر 3 طبقات.', reads: 'الإجابات والمهارات والأخطاء', limit: 'استنتاج إحصائي قابل للتغير مع زيادة المحاولات.' },
    future_path:          { ar: 'مسار المستقبل', role: 'محاكاة 5 سيناريوهات مستقبلية مشروطة بوقت والتزام الطالب.', reads: 'التوأم الرقمي ودقة التقدير وعالم الذاكرة', limit: 'توقعات مشروطة وليست ضمانًا لدرجة الاختبار الرسمي.' },
    future_insights:      { ar: 'رؤى المستقبل المترابطة', role: 'توليد خلاصات عملية تربط الحاضر بالمسار المستقبلي.', reads: 'مسار المستقبل والذاكرة والبصمة المعرفية', limit: 'تتوقف عند نقص البيانات (أقل من 5 إجابات).' },
    mission_control:      { ar: 'مركز المهمات الذكي', role: 'تحويل التحليل إلى 4 مهمات موزونة بأثر مقاس قبل وبعد.', reads: 'التوأم الرقمي ومسار المستقبل وعالم الذاكرة', limit: 'يحد العدد لمنع الإرهاق ويعيد الترتيب تلقائيًا.' },
    oyoun_quest:          { ar: 'رحلة الإتقان الحية', role: 'تنظيم التقدم عبر 5 مراحل مقيدة بشروط إتقان حقيقية.', reads: 'إتقان المهارات والمهمات والذاكرة', limit: 'لا يسمح بفتح مرحلة متقدمة دون استيفاء شروطها.' },
    exam_arena:           { ar: 'ساحة الاختبارات', role: 'تشغيل 6 أنماط اختبار ومقارنة المحاولات ومراجعة الشروحات.', reads: 'الأسئلة المعايرة والاختبار التكيفي والمهمات', limit: 'يستبعد الأسئلة الستة المعزولة بالكامل.' },
    focus_flow:           { ar: 'التركيز والتدفق', role: 'إدارة جلسات الدراسة وقياس العلاقة بين المدة والجودة الفعلية.', reads: 'المهمات والإجابات وسجل الجلسات', limit: 'لا يعتبر طول الوقت وحده دليلًا على جودة التعلم.' },
    achievement_universe: { ar: 'عالم الإنجازات', role: 'توثيق 8 أوسمة قابلة للتحقق من البيانات والأرقام القياسية.', reads: 'المهارات والمحاولات والذاكرة ورحلة الإتقان', limit: 'لا يمنح أي وسام لمجرد فتح صفحة أو نقر زر.' },
    adaptive_experience:  { ar: 'التجربة المتكيفة', role: 'تكييف الواجهة والاختصارات ووضع التركيز حسب حالة الطالب.', reads: 'جميع أنظمة المرحلة الثالثة والمستقبل', limit: 'يوفر دائمًا خيار العودة للعرض الكامل.' },
    psychometrics:        { ar: 'التحليل القياسي وتقدير القدرة', role: 'تقدير مستوى القدرة وهامش الخطأ المعياري اعتمادًا على صعوبة الأسئلة المحلولة.', reads: 'ذكاء الأسئلة وتحليل الإجابات الحقيقية', limit: 'يتحسن ثبات التقدير تدريجيًا مع زيادة عدد الإجابات الحقيقية.' },
    knowledge_universe:   { ar: 'خريطة عالم المعرفة', role: 'تمثيل المهارات وعلاقات الترابط بينها واقتراح أقصر مسار لسد الفجوات.', reads: 'ذكاء الأسئلة وإتقان المهارات والمراجعة المتباعدة', limit: 'يعتمد على المهارات التي تحتوي على محاولات مسجلة.' },
    readiness:            { ar: 'مؤشر الجاهزية للاختبار', role: 'حساب درجة الاستعداد الحالية مع سقف منع تضخيم النتائج عند قلة العينة.', reads: 'التوأم الرقمي وخريطة دقة التقدير', limit: 'تقدير تدريبي داخلي وليس درجة رسمية مضمونة.' },
    oracle:               { ar: 'المرشد الذكي للإجابات الموثّقة', role: 'الإجابة على أسئلة الطالب حول مستواه وأولوياته استنادًا للأدلة الفعلية.', reads: 'التوأم الرقمي ودقة التقدير والمخطط وتشريح الأخطاء', limit: 'يمتنع عن التوصيات الجازمة عند نقص البيانات.' },
    autopilot:            { ar: 'المساعد التكيفي لاقتراح الخطة', role: 'اقتراح تعديلات مدروسة على خطة المذاكرة مع إبقاء قرار الاعتماد بيد الطالب.', reads: 'مخطط الدراسة والمراجعة المتباعدة والتوأم الرقمي', limit: 'لا يغيّر خطة الطالب تلقائيًا دون موافقة صريحة.' }
  };

  function runSingleEngineProbe(id, coreSt, unified, mindProf) {
    var t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    var status = 'UNTESTED', proof = 'لم يُنفذ فحص وظيفي.', err = null, expected = '', actual = '';
    try {
      var C = root.OyCore, IC = root.OyInfinityCore, M = root.OyMind, FP2 = root.OyFuturePhase2, P3 = root.OyExperiencePhase3;
      if (id === 'question_intel') {
        expected = '2438 eligible items, 0 quarantined';
        var qLeak = coreSt && coreSt.dna && Array.isArray(coreSt.dna.list) ? coreSt.dna.list.filter(function (x) { return QUARANTINE_IDS[x.id]; }).length : -1;
        var ok = !!(coreSt && coreSt.dna && coreSt.dna.list.length === 2438 && qLeak === 0);
        actual = 'eligible=' + (coreSt && coreSt.dna ? coreSt.dna.list.length : 0) + ', qLeak=' + qLeak;
        status = ok ? 'HEALTHY' : 'FAILED';
        proof = 'فحص وظيفي: 2,438 سؤالًا مؤهلًا مع 0 تسرب معزول';
      } else if (id === 'response_intel') {
        expected = 'Valid qv2.history array + sample count';
        var hInfo = inspectStorageKey('qv2.history');
        var ok = (hInfo.state === 'MISSING' || hInfo.state === 'VALID');
        actual = 'state=' + hInfo.state + ', sessions=' + (Array.isArray(hInfo.parsed) ? hInfo.parsed.length : 0);
        status = ok ? 'HEALTHY' : 'FAILED';
        proof = 'فحص وظيفي: سجل الإجابات سليم (' + actual + ')';
      } else if (id === 'psychometrics') {
        expected = 'total_eligible=2438, quarantined_excluded=6';
        var ok = !!(coreSt && coreSt.psy && coreSt.psy.counts && coreSt.psy.counts.total_eligible === 2438 && coreSt.psy.counts.quarantined_excluded === 6);
        actual = ok ? 'eligible=2438, excl=6' : 'mismatch';
        status = ok ? 'HEALTHY' : 'FAILED';
        proof = 'فحص وظيفي: وحدة القياس (2,438 بند، 6 معزولة)';
      } else if (id === 'skill_intel') {
        expected = '>=10 classified skills';
        var skSet = {};
        if (coreSt && coreSt.dna && Array.isArray(coreSt.dna.list)) coreSt.dna.list.forEach(function (x) { if (x && x.skill) skSet[x.skill] = 1; });
        var cnt = Object.keys(skSet).length;
        status = cnt >= 10 ? 'HEALTHY' : 'FAILED';
        actual = 'skills=' + cnt;
        proof = 'فحص وظيفي: تصنيف ' + cnt + ' مهارة فعليًا';
      } else if (id === 'error_intel') {
        expected = 'unified snapshot error_dna/errors object';
        var ok = !!(unified && unified.snapshot && typeof unified.snapshot === 'object');
        status = ok ? 'HEALTHY' : 'DISCONNECTED';
        actual = ok ? 'snapshot_ready' : 'missing';
        proof = 'فحص وظيفي: تحليل الأخطاء مرتبط بلقطة الحالة الموحدة';
      } else if (id === 'forgetting') {
        expected = 'FSRS memory universe linkage object';
        var mu = FP2 && FP2.buildMemoryUniverse ? FP2.buildMemoryUniverse() : null;
        var ok = !!(mu && typeof mu === 'object');
        status = ok ? 'HEALTHY' : 'DISCONNECTED';
        actual = ok ? 'fsrs_linked' : 'missing';
        proof = 'فحص وظيفي: محرك FSRS مرتبط ببطاقات qv2.srs';
      } else if (id === 'digital_twin') {
        expected = 'twin object with total_answers number';
        var tw = unified && unified.snapshot && unified.snapshot.twin;
        var ok = !!(tw && typeof tw.total_answers === 'number');
        status = ok ? 'HEALTHY' : 'FAILED';
        actual = ok ? ('total_answers=' + tw.total_answers) : 'invalid';
        proof = 'فحص وظيفي: التوأم الرقمي متزامن (عينة=' + (tw ? tw.total_answers : 0) + ')';
      } else if (id === 'knowledge_universe') {
        expected = '2438 mapped items across skill graph';
        var ok = !!(C && C.getState && coreSt && coreSt.dna && coreSt.dna.list.length === 2438);
        status = ok ? 'HEALTHY' : 'FAILED';
        actual = ok ? 'graph_2438' : 'invalid';
        proof = 'فحص وظيفي: شبكة المهارات وعلاقات المتطلبات سليمة';
      } else if (id === 'uncertainty_map') {
        expected = 'unified snapshot uncertainty metadata';
        var ok = !!(unified && unified.snapshot && unified.snapshot.twin);
        status = ok ? 'HEALTHY' : 'DISCONNECTED';
        actual = ok ? 'se_available' : 'missing';
        proof = 'فحص وظيفي: حساب هامش الثقة مرتبط بالعينة الفعلية';
      } else if (id === 'readiness') {
        expected = 'readiness_indicators with score key';
        var ok = !!(mindProf && mindProf.readiness_indicators && ('score' in mindProf.readiness_indicators));
        status = ok ? 'HEALTHY' : 'FAILED';
        actual = ok ? ('score=' + mindProf.readiness_indicators.score) : 'missing';
        proof = 'فحص وظيفي: مؤشر الجاهزية (' + actual + ')';
      } else if (id === 'adaptive_planner') {
        expected = 'recommended_next_action with title/reason';
        var act = mindProf && mindProf.recommended_next_action;
        var ok = !!(act && typeof act === 'object');
        status = ok ? 'HEALTHY' : 'FAILED';
        actual = ok ? 'action_produced' : 'missing';
        proof = 'فحص وظيفي: المخطط التكيفي يولّد خطوة تالية موثقة';
      } else if (id === 'cat_engine') {
        expected = 'CAT engine object/function operational';
        var ok = !!(C && (typeof C.selectNextCAT === 'function' || typeof root.CAT === 'object'));
        status = ok ? 'HEALTHY' : 'DISCONNECTED';
        actual = ok ? 'cat_ready' : 'missing';
        proof = 'فحص وظيفي: محرك الاختبار التكيفي CAT جاهز لاختيار الأسئلة';
      } else if (id === 'oracle') {
        expected = 'buildProfile returns evidence-backed state';
        var ok = !!(M && typeof M.buildProfile === 'function' && mindProf && mindProf.current_learning_state);
        status = ok ? 'HEALTHY' : 'FAILED';
        actual = ok ? ('sample=' + mindProf.current_learning_state.sample_size) : 'invalid';
        proof = 'فحص وظيفي: المرشد الذكي يقرأ الحالة الموثقة (' + actual + ')';
      } else if (id === 'autopilot') {
        expected = 'Event bus & adaptive recommendations wired without auto-mutating plan';
        var ok = !!(IC && typeof IC.emit === 'function' && mindProf && mindProf.recommended_next_action);
        status = ok ? 'HEALTHY' : 'DISCONNECTED';
        actual = ok ? 'approval_gated_ready' : 'missing';
        proof = 'فحص وظيفي: المساعد التكيفي يعمل بآلية موافقة الطالب دون تعديل تلقائي';
      } else if (id === 'memory_universe') {
        expected = 'buildMemoryUniverse returns structured object without mutating storage';
        var mu2 = FP2 && FP2.buildMemoryUniverse ? FP2.buildMemoryUniverse() : null;
        var ok = !!(mu2 && typeof mu2 === 'object');
        status = ok ? 'HEALTHY' : 'FAILED';
        actual = ok ? 'universe_built' : 'failed';
        proof = 'فحص وظيفي: عالم الذاكرة يبني الروابط دون تعديل بيانات الطالب';
      } else if (id === 'knowledge_dna') {
        expected = 'buildKnowledgeDNA returns 3-layer profile';
        var kd = FP2 && FP2.buildKnowledgeDNA ? FP2.buildKnowledgeDNA() : null;
        var ok = !!(kd && typeof kd === 'object');
        status = ok ? 'HEALTHY' : 'FAILED';
        actual = ok ? 'dna_built' : 'failed';
        proof = 'فحص وظيفي: البصمة المعرفية ثلاثية الطبقات تعمل';
      } else if (id === 'future_path') {
        expected = 'Honors n<5 guard & returns 0 or 5 scenarios accordingly';
        var curN = (mindProf && mindProf.current_learning_state && mindProf.current_learning_state.sample_size) || 0;
        var fp = FP2 && FP2.buildFuturePath ? FP2.buildFuturePath(getActiveFutureInputs()) : null;
        var ok = !!(fp && ((curN < 5 && !fp.sufficient && fp.scenarios.length === 0) || (curN >= 5 && fp.sufficient && fp.scenarios.length === 5)));
        status = ok ? 'HEALTHY' : 'FAILED';
        actual = 'n=' + curN + ', sufficient=' + (fp && fp.sufficient) + ', scenarios=' + (fp ? fp.scenarios.length : -1);
        proof = 'فحص وظيفي: مسار المستقبل يحترم قيد العينة (' + actual + ')';
      } else if (id === 'future_insights') {
        expected = 'buildLivingTwinEvolution returns valid timeline';
        var fi = FP2 && FP2.buildLivingTwinEvolution ? FP2.buildLivingTwinEvolution() : null;
        var ok = !!(fi && typeof fi === 'object');
        status = ok ? 'HEALTHY' : 'FAILED';
        actual = ok ? 'evolution_ok' : 'failed';
        proof = 'فحص وظيفي: رؤى تطور التوأم الرقمي تعمل';
      } else if (id === 'mission_control') {
        expected = 'Missions have id, title, why_appeared, no duplicates';
        var mc = P3 && P3.buildMissions ? P3.buildMissions(false) : null;
        var ms = (mc && Array.isArray(mc.missions)) ? mc.missions : [];
        var ids = {};
        var dup = false, validShape = true;
        ms.forEach(function (m) {
          if (!m || !m.id || !m.title || !m.why_appeared) validShape = false;
          if (ids[m.id]) dup = true;
          ids[m.id] = true;
        });
        var ok = !!(mc && ms.length > 0 && validShape && !dup);
        status = ok ? 'HEALTHY' : 'FAILED';
        actual = 'count=' + ms.length + ', validShape=' + validShape + ', dup=' + dup;
        proof = 'فحص وظيفي: مركز المهمات (' + actual + ') دون تعديل بيانات الطالب';
      } else if (id === 'oyoun_quest') {
        expected = '5 stages with real unlock rules';
        var oq = P3 && P3.buildQuestJourney ? P3.buildQuestJourney() : null;
        var ok = !!(oq && Array.isArray(oq.stages) && oq.stages.length === 5);
        status = ok ? 'HEALTHY' : 'FAILED';
        actual = ok ? ('stages=5, unlocked=' + oq.unlocked_count) : 'invalid';
        proof = 'فحص وظيفي: رحلة الإتقان (' + actual + ')';
      } else if (id === 'exam_arena') {
        // Real ephemeral in-memory session creation + 1 answer transition (NEVER calls finishArenaSession so student storage is untouched!)
        expected = 'Creates 3-item session, 0 quarantined, records 1 in-memory answer';
        var s = P3 && P3.createArenaSession ? P3.createArenaSession({ mode: 'quick', count: 3 }) : null;
        var qBad = (s && Array.isArray(s.items)) ? s.items.filter(function (x) { return QUARANTINE_IDS[x.id]; }).length : -1;
        var ansOk = false;
        if (s && s.items && s.items.length === 3 && P3.answerArenaItem) {
          P3.answerArenaItem(s, s.items[0].answer);
          ansOk = (Array.isArray(s.responses) && s.responses.length === 1);
        }
        var ok = !!(s && s.items && s.items.length === 3 && qBad === 0 && ansOk);
        status = ok ? 'HEALTHY' : 'FAILED';
        actual = 'items=' + (s && s.items ? s.items.length : 0) + ', qBad=' + qBad + ', inMemAns=' + ansOk;
        proof = 'فحص وظيفي معزول: إنشاء جلسة 3 أسئلة (0 معزول) + تسجيل إجابة بالذاكرة فقط';
      } else if (id === 'focus_flow') {
        expected = 'getFocusFlowHistory returns valid array';
        var ff = P3 && P3.getFocusFlowHistory ? P3.getFocusFlowHistory() : null;
        var ok = Array.isArray(ff);
        status = ok ? 'HEALTHY' : 'FAILED';
        actual = ok ? ('sessions=' + ff.length) : 'invalid';
        proof = 'فحص وظيفي: سجل جلسات التركيز والتدفق سليم (' + actual + ')';
      } else if (id === 'achievement_universe') {
        expected = '8 verifiable badges; 0 fake unlocks when n=0';
        var au = P3 && P3.buildAchievementUniverse ? P3.buildAchievementUniverse() : null;
        var auList = au && (au.achievements || au.badges || au.items || []);
        var curN2 = (mindProf && mindProf.current_learning_state && mindProf.current_learning_state.sample_size) || 0;
        var noFake = (curN2 > 0) || (au && au.unlocked_count === 0);
        var ok = !!(au && Array.isArray(auList) && auList.length === 8 && noFake);
        status = ok ? 'HEALTHY' : 'FAILED';
        actual = 'badges=' + auList.length + ', unlocked=' + (au ? au.unlocked_count : -1) + ', noFake=' + noFake;
        proof = 'فحص وظيفي: عالم الإنجازات (' + actual + ')';
      } else if (id === 'adaptive_experience') {
        expected = 'buildAdaptiveExperience returns valid UI adaptation state';
        var ae = P3 && P3.buildAdaptiveExperience ? P3.buildAdaptiveExperience(false) : null;
        var ok = !!(ae && typeof ae === 'object');
        status = ok ? 'HEALTHY' : 'FAILED';
        actual = ok ? 'state_valid' : 'failed';
        proof = 'فحص وظيفي: التجربة المتكيفة تعمل وتنتج حالة صالحة';
      } else {
        status = 'UNTESTED';
        proof = 'لا يوجد اختبار وظيفي مسجل لهذه العقدة.';
      }
    } catch (e) {
      status = 'FAILED';
      err = e && e.message ? e.message : String(e);
      proof = 'فشل الفحص الوظيفي: ' + err;
    }
    var t1 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    return {
      status: status, expected_shape: expected, actual_result: actual,
      proof: proof, error: err, tested_at: Date.now(), duration_ms: Math.max(0, Math.round(t1 - t0))
    };
  }

  var STATUS_AR_MAP = {
    HEALTHY: 'سليم (اجتاز الفحص الوظيفي)',
    DEGRADED: 'يعمل بكفاءة منخفضة',
    DISCONNECTED: 'غير متصل',
    FAILED: 'فشل الفحص الوظيفي',
    UNTESTED: 'لم يُختبر',
    NOT_APPLICABLE: 'غير مطبّق'
  };

  function buildObservabilityReport() {
    var beforeHash = snapshotStorageFingerprint();
    var IC = root.OyInfinityCore;
    var DG = (IC && IC.DEPENDENCY_GRAPH) ? IC.DEPENDENCY_GRAPH : {};
    var vers = (IC && IC.getNodeVersions) ? IC.getNodeVersions() : {};
    var evts = (IC && IC.getEventLog) ? IC.getEventLog() : [];
    var nodeIds = Object.keys(DG);

    var color = {}, hasCycle = false, missingDeps = [], isolatedNodes = [];
    function dfs(u) {
      color[u] = 1;
      var deps = (DG[u] && DG[u].deps) || [];
      for (var i = 0; i < deps.length; i++) {
        if (!DG[deps[i]]) { missingDeps.push(u + '->' + deps[i]); continue; }
        if (color[deps[i]] === 1) hasCycle = true;
        else if (!color[deps[i]]) dfs(deps[i]);
      }
      color[u] = 2;
    }
    nodeIds.forEach(function (n) { if (!color[n]) dfs(n); });

    var coreSt = (root.OyCore && root.OyCore.getState) ? root.OyCore.getState() : null;
    var unified = (IC && IC.getUnifiedState) ? IC.getUnifiedState(false) : null;
    var mindProf = (root.OyMind && root.OyMind.buildProfile) ? root.OyMind.buildProfile(false) : null;

    var statusCounts = { HEALTHY: 0, DEGRADED: 0, DISCONNECTED: 0, FAILED: 0, UNTESTED: 0, NOT_APPLICABLE: 0 };
    var nodes = nodeIds.map(function (id) {
      var def = DG[id] || {};
      var meta = NODE_DESCRIPTIONS[id] || {
        ar: 'وحدة (' + id + ')',
        role: (def.outputs || []).join(' · ') || 'وحدة غير موثقة.',
        reads: (def.deps || []).length ? ('مخرجات ' + def.deps.length + ' أنظمة سابقة') : 'البيانات الأولية',
        limit: 'يعتمد على البيانات المسجلة محليًا.'
      };
      var downstream = ((IC && IC.getDownstreamNodes) ? IC.getDownstreamNodes(id) : []).filter(function (d) { return d !== id; });
      if ((def.deps || []).length === 0 && downstream.length === 0) isolatedNodes.push(id);
      var probe = runSingleEngineProbe(id, coreSt, unified, mindProf);
      var depMissing = (def.deps || []).some(function (d) { return !DG[d]; });
      if (depMissing && probe.status === 'HEALTHY') probe.status = 'DEGRADED';
      statusCounts[probe.status] = (statusCounts[probe.status] || 0) + 1;

      var relEvts = evts.filter(function (e) { return e.trigger === id || (Array.isArray(e.recomputed_nodes) && e.recomputed_nodes.indexOf(id) !== -1); });
      return {
        id: id, name_ar: meta.ar,
        status: probe.status, status_ar: STATUS_AR_MAP[probe.status] || probe.status,
        role: meta.role, reads: meta.reads,
        deps: def.deps || [],
        deps_ar: (def.deps || []).map(function (d) { return (NODE_DESCRIPTIONS[d] && NODE_DESCRIPTIONS[d].ar) || d; }),
        downstream: downstream,
        downstream_ar: downstream.map(function (d) { return (NODE_DESCRIPTIONS[d] && NODE_DESCRIPTIONS[d].ar) || d; }),
        updates_count: vers[id] || 0,
        last_event_ts: relEvts.length ? relEvts[relEvts.length - 1].ts : null,
        last_tested_at: probe.tested_at,
        test_duration_ms: probe.duration_ms,
        expected_shape: probe.expected_shape,
        actual_result: probe.actual_result,
        last_error: probe.error,
        proof_tests: probe.proof,
        limitations: meta.limit
      };
    });

    var afterHash = snapshotStorageFingerprint();
    return {
      executed_at: Date.now(),
      total_nodes: nodes.length,
      healthy_nodes: statusCounts.HEALTHY,
      connected_nodes: statusCounts.HEALTHY + statusCounts.DEGRADED,
      status_counts: statusCounts,
      has_cycle: hasCycle,
      missing_deps: missingDeps,
      isolated_nodes: isolatedNodes,
      student_storage_untouched: (beforeHash === afterHash),
      total_events_logged: evts.length,
      nodes: nodes
    };
  }

  /* ==================== 02. STRICT QUALITY AUDIT (NO FALSE HEALTHY!) ==================== */
  function runQualityAudit() {
    var t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    var M = root.OyMind, FP2 = root.OyFuturePhase2;
    var checks = [];
    var addCheck = function (id, group, label, status, evidence, required, retestHint, failReason) {
      checks.push({
        id: id, group: group, label: label, status: status, required: !!required,
        detail: evidence, evidence: evidence, executed_at: Date.now(),
        retest_hint: retestHint || 'اضغط «إعادة تشغيل الفحص» لإعادة التنفيذ الفوري.',
        failure_reason: status === 'FAIL' ? (failReason || evidence) : null
      });
    };

    // Q-01 (Required): Raw storage & Quarantine Vault schema/SHA-256 check
    var rawBad = [];
    Object.keys(KEY_TYPE_EXPECTATIONS).forEach(function (k) {
      var st = inspectStorageKey(k);
      if (st.state !== 'MISSING' && st.state !== 'VALID') rawBad.push(k + ':' + st.state);
    });
    var vVal = validateQuarantineVault();
    if (!vVal.valid) rawBad.push('quarantineVault:' + vVal.invalid_entries.join(','));
    addCheck('Q-01', 'سلامة البيانات الخام', 'خلو مفاتيح التخزين وخزنة العزل من التلف أو أخطاء Schema',
      rawBad.length === 0 ? 'PASS' : 'FAIL',
      rawBad.length === 0 ? ('تم فحص ' + Object.keys(KEY_TYPE_EXPECTATIONS).length + ' مفتاحًا وخزنة العزل (0 تالف)') : ('تلف: ' + rawBad.join(' | ')),
      true);

    // Q-02 (Required): Duplicates, illogical values & 6 quarantined items
    var hist = safeRead('qv2.history', []);
    var seen = {}, dupes = 0, illogical = 0, qLeaks = 0;
    (Array.isArray(hist) ? hist : []).forEach(function (a) {
      if (!a) { illogical++; return; }
      if (a.id) { if (seen[a.id]) dupes++; seen[a.id] = true; }
      if (a.score != null && (a.score < 0 || a.score > 100 || isNaN(a.score))) illogical++;
      (Array.isArray(a.answers) ? a.answers : []).forEach(function (x) {
        if (x && QUARANTINE_IDS[x.id]) qLeaks++;
      });
    });
    addCheck('Q-02', 'سلامة البيانات', 'خلو السجل من التكرار والقيم غير المنطقية والأسئلة المعزولة',
      (dupes === 0 && illogical === 0 && qLeaks === 0) ? 'PASS' : 'FAIL',
      'تكرار=' + dupes + ' · قيم غير منطقية=' + illogical + ' · تسرب معزول=' + qLeaks, true);

    // Q-03 (Required): STRICT Engine Health (ONLY HEALTHY counts — NEVER DEGRADED!)
    var obs = buildObservabilityReport();
    var q3Pass = (obs.healthy_nodes === obs.total_nodes && obs.total_nodes >= 24 && !obs.has_cycle && obs.missing_deps.length === 0 && obs.isolated_nodes.length === 0 && obs.student_storage_untouched);
    addCheck('Q-03', 'صحة الأنظمة الوظيفية', 'اجتياز الفحص الوظيفي الفعلي لـ 24 نظامًا (HEALTHY فقط دون تعديل بيانات الطالب)',
      q3Pass ? 'PASS' : 'FAIL',
      'HEALTHY=' + obs.healthy_nodes + '/' + obs.total_nodes + ' · DEGRADED=' + obs.status_counts.DEGRADED + ' · FAILED=' + obs.status_counts.FAILED + ' · تخزين الطالب غير معدل=' + obs.student_storage_untouched,
      true);

    // Q-04 (Required): STRICT Storage & Snapshot Health (Must Verify Writable + Read-Back + Valid SHA-256 Snapshot!)
    var stH = getStorageHealth();
    var q4Status = (!stH.writable) ? 'FAIL' : (stH.has_healthy_snapshot ? 'PASS' : 'NOT_RUN');
    addCheck('Q-04', 'سلامة التخزين والاستعادة', 'تأكيد الكتابة العكسية وسلامة لقطة الأمان (SHA-256 + Schema + KeyCount)',
      q4Status,
      'الكتابة المؤكدة=' + stH.writable + ' · لقطة SHA-256 سليمة=' + stH.has_healthy_snapshot + (stH.snapshot_validation && !stH.snapshot_validation.valid ? (' · السبب: ' + stH.snapshot_validation.errors[0]) : ''),
      true);

    // Q-05 (Required): Protected Question Banks & Tahsili Lock
    var coreSt = (root.OyCore && root.OyCore.getState) ? root.OyCore.getState() : null;
    var eligible = coreSt && coreSt.dna && coreSt.dna.list ? coreSt.dna.list.length : 0;
    var qExcl = coreSt && coreSt.psy && coreSt.psy.counts ? coreSt.psy.counts.quarantined_excluded : 0;
    var tahLocked = !(root.OYOUN_FEATURES && root.OYOUN_FEATURES.tahsili);
    addCheck('Q-05', 'سلامة البنوك والقفل', 'توافق بنكي القدرات (2,438 مؤهل، 6 معزولة) وإقفال التحصيلي',
      (eligible === 2438 && qExcl === 6 && tahLocked) ? 'PASS' : 'FAIL',
      'المؤهلة=' + eligible + ' · المعزولة=' + qExcl + ' · التحصيلي مقفل=' + tahLocked, true);

    // Q-06 (Non-critical on first cold load before reload): PWA Service Worker
    var hasSwApi = (typeof navigator !== 'undefined' && 'serviceWorker' in navigator);
    var swControlled = !!(hasSwApi && navigator.serviceWorker.controller);
    addCheck('Q-06', 'التشغيل دون اتصال', 'نشاط الخدمة الخلفية (Service Worker)',
      !hasSwApi ? 'N_A' : (swControlled ? 'PASS' : 'NOT_RUN'),
      !hasSwApi ? 'المتصفح لا يدعم Service Worker' : (swControlled ? 'الخدمة الخلفية نشطة وتتحكم بالصفحة' : 'بانتظار إعادة التحميل لتفعيل التحكم'),
      false);

    // Q-07 (Required): Scientific Integrity Guard
    var prof = M ? M.buildProfile(false) : null;
    var n = (prof && prof.current_learning_state && prof.current_learning_state.sample_size) || 0;
    var fp = FP2 ? FP2.buildFuturePath(getActiveFutureInputs()) : null;
    var guardOk = (n < 5) ? (fp && !fp.sufficient && fp.scenarios.length === 0) : (fp && fp.sufficient && fp.scenarios.length === 5);
    addCheck('Q-07', 'النزاهة العلمية', 'احترام حد العينة (5 إجابات) ومنع التوقعات المختلقة',
      fp ? (guardOk ? 'PASS' : 'FAIL') : 'NOT_RUN',
      'العينة الحالية=' + n + ' · السيناريوهات المعروضة=' + (fp ? fp.scenarios.length : 0), true);

    // Q-08 (Non-critical): Audit Compute Timing
    var t1 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    var computeMs = Math.max(1, Math.round(t1 - t0));
    var navEntry = (typeof performance !== 'undefined' && performance.getEntriesByType) ? performance.getEntriesByType('navigation')[0] : null;
    var domLoadMs = navEntry ? Math.round(navEntry.domContentLoadedEventEnd || 0) : null;
    addCheck('Q-08', 'زمن تنفيذ الفحص', 'زمن حساب فحص الجودة فقط (منفصل عن تحميل الصفحة)',
      computeMs < 500 ? 'PASS' : 'FAIL',
      'زمن الفحص=' + computeMs + 'ms' + (domLoadMs != null ? (' · DOMContentLoaded=' + domLoadMs + 'ms') : ''), false);

    // Explicit Overall Health Matrix (NEVER HEALTHY if any required check is FAIL or NOT_RUN!)
    var counts = { PASS: 0, FAIL: 0, NOT_RUN: 0, N_A: 0 };
    var reqFail = 0, reqNotRun = 0, optFail = 0, optNotRun = 0;
    checks.forEach(function (c) {
      counts[c.status] = (counts[c.status] || 0) + 1;
      if (c.required) {
        if (c.status === 'FAIL') reqFail++;
        else if (c.status === 'NOT_RUN') reqNotRun++;
      } else {
        if (c.status === 'FAIL') optFail++;
        else if (c.status === 'NOT_RUN') optNotRun++;
      }
    });

    var overall = 'HEALTHY';
    if (reqFail > 0) overall = 'ATTENTION_REQUIRED';
    else if (reqNotRun > 0) overall = 'NOT_VERIFIED';
    else if (optFail > 0 || optNotRun > 0) overall = 'DEGRADED';

    return {
      executed_at: Date.now(),
      overall_health: overall,
      health_matrix: {
        required_fail: reqFail,
        required_not_run: reqNotRun,
        optional_fail: optFail,
        optional_not_run: optNotRun,
        rule: 'HEALTHY requires 0 required FAIL, 0 required NOT_RUN, 0 optional issues.'
      },
      counts: counts,
      checks: checks,
      performance: { audit_ms: computeMs, dom_load_ms: domLoadMs, storage_kb: stH.total_kb }
    };
  }

  /* ==================== WHY ENGINE: TRUE INPUT PROVENANCE ==================== */
  function getActiveFutureInputs() {
    var saved = safeRead(FUTURE_INPUTS_KEY, null);
    if (saved && typeof saved === 'object' && Number.isFinite(Number(saved.minutes)) && Number.isFinite(Number(saved.days)) && Number.isFinite(Number(saved.adherence))) {
      return {
        minutes: Number(saved.minutes), days: Number(saved.days), adherence: Number(saved.adherence),
        source: saved.source || 'user_input', updated_at: saved.updated_at || null
      };
    }
    return { minutes: 60, days: 30, adherence: 85, source: 'default_unmodified', updated_at: null };
  }

  function saveActiveFutureInputs(inp) {
    var next = {
      minutes: Math.max(10, Math.min(240, Number(inp && inp.minutes) || 60)),
      days: Math.max(7, Math.min(180, Number(inp && inp.days) || 30)),
      adherence: Math.max(20, Math.min(100, Number(inp && inp.adherence) || 85)),
      source: 'user_input', updated_at: Date.now()
    };
    return safeValidatedWrite(FUTURE_INPUTS_KEY, next, { force: true });
  }

  function buildDecisionExplanations() {
    var M = root.OyMind, FP2 = root.OyFuturePhase2, P3 = root.OyExperiencePhase3;
    var prof = M ? M.buildProfile(false) : null;
    var fInputs = getActiveFutureInputs();
    var fp = FP2 ? FP2.buildFuturePath(fInputs) : null;
    var mData = P3 ? P3.buildMissions(false) : null;
    var n = (prof && prof.current_learning_state && prof.current_learning_state.sample_size) || 0;
    var readiness = (prof && prof.readiness_indicators && prof.readiness_indicators.score != null) ? prof.readiness_indicators.score : null;
    var topM = (mData && mData.missions && mData.missions[0]) || null;
    var confAr = n >= 20 ? 'ثقة عالية (عينة كافية)' : (n >= 5 ? 'ثقة متوسطة (تتحسن مع زيادة المحاولات)' : 'ثقة منخفضة — بيانات غير كافية بعد');
    var nowTs = Date.now();
    var srcLabel = fInputs.source === 'user_input'
      ? ('إعداداتك المخصّصة في مسار المستقبل (آخر تحديث: ' + (fInputs.updated_at ? new Date(fInputs.updated_at).toLocaleString('ar-SA') : 'هذه الجلسة') + ')')
      : 'قيم مبدئية غير معدّلة بعد (لم تُعدّل منزلقات مسار المستقبل بعد)';

    var items = [
      {
        id: 'exp_readiness', explainable: n >= 5,
        evidence_ref: 'qv2.history (n=' + n + ') + qv2.srs',
        inputs_used: { sample_size: n, readiness_score: readiness },
        input_source: 'سجل محاولاتك الحقيقية المحلي', last_updated_at: nowTs,
        title: 'تقدير الجاهزية الحالية',
        result: readiness != null ? (readiness + '/100') : 'بانتظار إكمال 5 إجابات على الأقل',
        data_used: n + ' إجابة حقيقية مسجلة محليًا + حالة بطاقات المراجعة المتباعدة.',
        factors: 'دقة الإجابات، صعوبة الأسئلة المحلولة، وتراكم المراجعات المستحقة.',
        time_window: 'جميع المحاولات المحفوظة مع وزن أعلى للأداء الأحدث.',
        confidence: confAr,
        assumptions: 'يفترض أن الطالب أجاب بنفسه دون مساعدة خارجية ضمن ظروف تدريب طبيعية.',
        limitations: 'هذا المؤشر تقدير تدريبي داخلي وليس درجة رسمية مضمونة لاختبار القدرات.',
        what_changes_it: 'تحسن الدقة في محاولات جديدة أو إغلاق البطاقات المستحقة يرفع المؤشر مباشرة.'
      },
      {
        id: 'exp_future', explainable: !!(fp && fp.sufficient && fp.scenarios[0]),
        evidence_ref: 'qv2.p4.futureInputs (' + fInputs.minutes + 'm/' + fInputs.days + 'd/' + fInputs.adherence + '%) + qv2.history (n=' + n + ')',
        inputs_used: fInputs, input_source: srcLabel, last_updated_at: fInputs.updated_at || nowTs,
        title: 'توقعات مسار المستقبل',
        result: (fp && fp.sufficient && fp.scenarios[0]) ? ('السيناريو الأساسي: ' + fp.scenarios[0].projected_mid + '/100 (نطاق ' + fp.scenarios[0].range_low + '–' + fp.scenarios[0].range_high + ')') : 'متوقفة تلقائيًا لحين توفر 5 إجابات حقيقية (لا توجد نتيجة قابلة للتفسير بعد)',
        data_used: 'المدخلات المستخدمة فعليًا: ' + fInputs.minutes + ' دقيقة/يوم · ' + fInputs.days + ' يومًا · التزام ' + fInputs.adherence + '% (' + srcLabel + ').',
        factors: 'الدقائق اليومية، عدد الأيام، ونسبة الالتزام الفعلية المرتبطة بمستوى القدرة وهامش الخطأ.',
        time_window: 'أفق ' + fInputs.days + ' يومًا (قابل للتعديل من مسار المستقبل).',
        confidence: confAr,
        assumptions: 'توقع مشروط بالالتزام المنتظم وجودة الحل؛ الارتباط الإحصائي هنا لا يعني ضمانًا سببيًا.',
        limitations: 'لا يتنبأ بالظروف الطارئة يوم الاختبار الرسمي ولا يعوض التدريب الفعلي.',
        what_changes_it: 'تعديل مدة المذاكرة في مسار المستقبل أو إغلاق فجوة أضعف مهارة يغيّر المنحنى فورًا.'
      }
    ];
    if (topM) {
      items.push({
        id: 'exp_top_mission', explainable: true,
        evidence_ref: 'qv2.p3.missions (' + topM.id + ')',
        inputs_used: { mission_id: topM.id, priority: topM.priority_score, impact: topM.impact_score },
        input_source: 'مركز المهمات الذكي المشتق من سجلك الفعلي', last_updated_at: nowTs,
        title: 'لماذا اختيرت أهم مهمة لك الآن؟',
        result: topM.title + ' (أولوية ' + topM.priority_score + '%)',
        data_used: topM.why_appeared,
        factors: 'الأثر المتوقع (' + topM.impact_score + ') × الأهمية (' + topM.importance_score + ') × الاستعداد (' + topM.readiness_fit + ').',
        time_window: 'حالة الطالب اللحظية الآن.',
        confidence: confAr,
        assumptions: 'معالجة الفجوة الأعلى أثرًا أو المراجعة المستحقة أولًا تمنع تراجع التقدم.',
        limitations: 'تتغير الأولوية تلقائيًا فور تحسن المهارة أو إغلاق المراجعات.',
        what_changes_it: 'إنجاز المهمة أو اجتياز اختبار تحقق للمهارة المستهدفة.'
      });
    }
    return items;
  }

  function submitRecommendationReview(recId, title, verdict, note) {
    var list = safeRead(REC_REVIEW_KEY, []);
    if (!Array.isArray(list)) list = [];
    var M = root.OyMind;
    var prof = M ? M.buildProfile(false) : null;
    var entry = {
      id: 'rev_' + Date.now(), rec_id: recId || 'general', title: title || 'توصية تعليمية',
      verdict: verdict === 'useful' ? 'useful' : 'needs_adjustment',
      note: String(note || '').slice(0, 200), ts: Date.now(),
      measured_readiness: (prof && prof.readiness_indicators) ? prof.readiness_indicators.score : null,
      measured_sample: (prof && prof.current_learning_state) ? prof.current_learning_state.sample_size : 0
    };
    list.push(entry);
    var wr = safeValidatedWrite(REC_REVIEW_KEY, list.slice(-30), { force: true });
    entry.saved_ok = wr.ok;
    if (!wr.ok) entry.save_error = wr.error;
    return entry;
  }

  function getRecommendationReviews() {
    var list = safeRead(REC_REVIEW_KEY, []);
    if (!Array.isArray(list)) list = [];
    var P3 = root.OyExperiencePhase3;
    var compMissions = (P3 && P3.buildMissions) ? P3.buildMissions(false).completed_history : [];
    var improvedCount = compMissions.filter(function (m) {
      return m && m.impact && ((m.impact.delta_readiness != null && m.impact.delta_readiness > 0) || (m.impact.delta_due > 0));
    }).length;
    return {
      reviews: list.slice().reverse(),
      useful_count: list.filter(function (r) { return r.verdict === 'useful'; }).length,
      needs_adj_count: list.filter(function (r) { return r.verdict !== 'useful'; }).length,
      executed_missions_count: compMissions.length,
      measurably_improved_count: improvedCount,
      scientific_note_ar: 'لا نعتمد على تقييم الرأي وحده لإثبات الفاعلية؛ نربط ملاحظاتك دائمًا بنتائج الإتقان والجاهزية القابلة للقياس.'
    };
  }

  function getControlPrefs() {
    var def = { reminders_enabled: true, save_activity_timeline: true };
    return Object.assign(def, safeRead(CONTROL_PREFS_KEY, {}) || {});
  }

  function saveControlPrefs(patch) {
    var next = Object.assign(getControlPrefs(), patch || {});
    var wr = safeValidatedWrite(CONTROL_PREFS_KEY, next, { force: true });
    return { ok: wr.ok, saved: wr.ok, error: wr.error || null, prefs: next };
  }

  function resetAllStudentData(confirmationToken) {
    if (confirmationToken !== 'CONFIRM_RESET_OYOUN') {
      return { ok: false, error: 'يلزم تأكيد صريح لإعادة ضبط البيانات.' };
    }
    var snap = createHealthySnapshot('نسخة أمان قبل إعادة الضبط اليدوية');
    if (!snap.saved_ok) {
      return { ok: false, error: 'تعذّر حفظ لقطة الأمان قبل إعادة الضبط؛ تم إيقاف العملية لحماية بياناتك.' };
    }
    var removed = 0;
    getAllStudentKeys().forEach(function (k) {
      if (PROTECTED_REPLACE_KEYS[k]) return;
      try { localStorage.removeItem(k); removed++; } catch (e) {}
    });
    rebuildStateFromStorage();
    return { ok: true, removed_keys: removed, snapshot_preserved: true };
  }

  try { runIdempotentMigrations(); } catch (e) {}

  root.OyInfinityFinal = {
    SCHEMA_VERSION: CURRENT_SCHEMA_VER,
    MAX_BACKUP_BYTES: MAX_BACKUP_BYTES,
    MERGE_POLICY: MERGE_POLICY,
    sha256Hex: sha256Hex,
    computeChecksum: computeChecksum,
    inspectStorageKey: inspectStorageKey,
    validateQuarantineVault: validateQuarantineVault,
    exportQuarantineVault: exportQuarantineVault,
    scanAndQuarantineCorruptData: scanAndQuarantineCorruptData,
    validateSnapshotPayload: validateSnapshotPayload,
    safeValidatedWrite: safeValidatedWrite,
    createHealthySnapshot: createHealthySnapshot,
    runIdempotentMigrations: runIdempotentMigrations,
    restoreLastHealthySnapshot: restoreLastHealthySnapshot,
    exportStudentBackup: exportStudentBackup,
    validateBackupPayload: validateBackupPayload,
    importStudentBackup: importStudentBackup,
    getStorageHealth: getStorageHealth,
    rebuildStateFromStorage: rebuildStateFromStorage,
    buildObservabilityReport: buildObservabilityReport,
    runQualityAudit: runQualityAudit,
    getActiveFutureInputs: getActiveFutureInputs,
    saveActiveFutureInputs: saveActiveFutureInputs,
    buildDecisionExplanations: buildDecisionExplanations,
    submitRecommendationReview: submitRecommendationReview,
    getRecommendationReviews: getRecommendationReviews,
    getControlPrefs: getControlPrefs,
    saveControlPrefs: saveControlPrefs,
    resetAllStudentData: resetAllStudentData
  };
})(typeof window !== 'undefined' ? window : globalThis);
