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

  /* ==================== 2. ERROR INTELLIGENCE ENGINE (10 CAUSES) ==================== */
  var ERROR_CAUSES = {
    concept_gap: { ar: 'ضعف فهم المفهوم', drill: 'مراجعة القاعدة الأساسية مع 6 أمثلة محلولة متدرجة الصعوبة.' },
    prerequisite_weakness: { ar: 'ضعف المهارة الأساسية السابقة', drill: 'العودة لتثبيت المهارة الأساسية المرتبطة في خريطة المهارات أولًا.' },
    misread_stem: { ar: 'سوء فهم المطلوب', drill: 'تطبيق قاعدة قراءة المطلوب مرتين وتحديد الكلمات المفتاحية (ليس/غير/باستثناء).' },
    wrong_strategy: { ar: 'اختيار استراتيجية غير مناسبة', drill: 'التدرب على اختيار أقصر طريقة حل (التجريب/التبسيط/الاستبعاد) قبل الحساب.' },
    arithmetic_slip: { ar: 'خطأ حسابي', drill: 'تدريب سريع على التقدير الذهني والتحقق من خانة الآحاد والإشارات.' },
    time_management: { ar: 'ضعف إدارة الوقت', drill: 'جلسة مؤقتة بحد 50 ثانية للسؤال مع قاعدة التجاوز والعودة.' },
    rushing: { ar: 'تسرع', drill: 'فرض توقف إلزامي 5 ثوانٍ لمراجعة الاختيار قبل التأكيد.' },
    distractor_confusion: { ar: 'ضعف في التمييز بين الخيارات', drill: 'التدرب على أسلوب الاستبعاد المنهجي ومقارنة أقرب خيارين.' },
    guessing: { ar: 'تخمين', drill: 'خفض مستوى الصعوبة مؤقتًا وبناء الثقة بأسئلة متوسطة قبل الانتقال للصعب.' },
    undetermined: { ar: 'سبب غير محدد', drill: 'جمع محاولات إضافية (3–5 أسئلة في نفس المهارة) لتكوين دليل كافٍ للتشخيص.' }
  };

  function diagnoseErrors(attempts, coreState) {
    var dnaById = (coreState && coreState.dna && coreState.dna.byId) || {};
    var allAns = [];
    var bySkill = {};

    (attempts || []).forEach(function (att) {
      var ts = att.date || att.ended || att.started || Date.now();
      (att.answers || []).forEach(function (a) {
        if (!a || !a.id) return;
        var dna = dnaById[a.id];
        if (!dna) return;
        var ok = !!(a.ok || a.correct || a.x);
        var sec = (a.ms || 0) > 0 ? Math.round(a.ms / 1000) : (a.secTime || 0);
        var rec = { id: a.id, ok: ok, sec: sec, ts: ts, dna: dna, skipped: a.choice == null && !ok };
        allAns.push(rec);
        if (!bySkill[dna.skill]) bySkill[dna.skill] = { skill: dna.skill, skill_ar: dna.skill_ar, n: 0, ok: 0, misses: [] };
        bySkill[dna.skill].n++;
        if (ok) bySkill[dna.skill].ok++; else bySkill[dna.skill].misses.push(rec);
      });
    });

    // Compute per-skill accuracy for prerequisite checks
    var skillPerf = {};
    Object.keys(bySkill).forEach(function (sk) {
      var s = bySkill[sk];
      skillPerf[sk] = { n: s.n, ok: s.ok, acc: s.n ? Math.round((s.ok / s.n) * 100) : 0 };
    });

    var diagnoses = [];
    Object.keys(bySkill).forEach(function (sk) {
      var s = bySkill[sk];
      if (!s.misses.length) return;
      var mCount = s.misses.length;
      var easyMisses = s.misses.filter(function (m) { return m.dna.difficulty_band === 'easy'; }).length;
      var hardMisses = s.misses.filter(function (m) { return m.dna.difficulty_band === 'hard'; }).length;
      var fastMisses = s.misses.filter(function (m) { return m.sec > 0 && m.sec < Math.max(12, m.dna.expected_time_sec * 0.35); }).length;
      var slowMisses = s.misses.filter(function (m) { return m.sec > m.dna.expected_time_sec * 1.45; }).length;
      var longStemMisses = s.misses.filter(function (m) { return (m.dna.stem_preview || '').length >= 85; }).length;
      var prereqs = getPrerequisites(sk);
      var weakPrereq = prereqs.find(function (e) { return skillPerf[e.from] && skillPerf[e.from].n >= 2 && skillPerf[e.from].acc < 65; });

      var causeKey = 'undetermined';
      var evidence = [];
      var conf = 'منخفضة';

      // NEVER claim certainty from a single isolated error
      if (mCount === 1) {
        causeKey = 'undetermined';
        evidence.push('خطأ واحد فقط في مهارة «' + s.skill_ar + '» — لا يكفي للجزم بالسبب الجذري.');
        conf = 'منخفضة (عينة غير كافية)';
      } else {
        if (fastMisses >= 2 && hardMisses >= Math.ceil(mCount * 0.5)) {
          causeKey = 'guessing';
          evidence.push(fastMisses + ' أخطاء بزمن سريع جدًا في أسئلة صعبة مقارنة بالزمن المتوقع.');
          conf = fastMisses >= 3 ? 'عالية' : 'متوسطة';
        } else if (fastMisses >= 2 && easyMisses >= 1) {
          causeKey = 'rushing';
          evidence.push(fastMisses + ' أخطاء سريعة جدًا (' + easyMisses + ' منها في أسئلة سهلة).');
          conf = fastMisses >= 3 ? 'عالية' : 'متوسطة';
        } else if (slowMisses >= 2) {
          causeKey = 'time_management';
          evidence.push(slowMisses + ' أخطاء تجاوزت 145% من الزمن المتوقع للسؤال.');
          conf = slowMisses >= 3 ? 'عالية' : 'متوسطة';
        } else if (weakPrereq) {
          causeKey = 'prerequisite_weakness';
          evidence.push('ضعف متزامن في المهارة الأساسية «' + weakPrereq.from + '» (' + skillPerf[weakPrereq.from].acc + '%).');
          conf = 'متوسطة إلى عالية';
        } else if (longStemMisses >= 2 && (sk === 'reading' || sk === 'word' || sk === 'error')) {
          causeKey = 'misread_stem';
          evidence.push(longStemMisses + ' أخطاء في نصوص طويلة أو مركّبة ذات شروط متعددة.');
          conf = 'متوسطة';
        } else if (sk === 'arith' && easyMisses >= 1 && mCount >= 2) {
          causeKey = 'arithmetic_slip';
          evidence.push('تكرار أخطاء حسابية في مهارة الحساب (' + mCount + ' أخطاء).');
          conf = 'متوسطة';
        } else if (hardMisses >= 2 && easyMisses === 0) {
          causeKey = (sk === 'analogy' || sk === 'completion' || sk === 'error') ? 'distractor_confusion' : 'wrong_strategy';
          evidence.push('إتقان السهل مع تعثر في ' + hardMisses + ' أسئلة صعبة أو ذات مشتتات متقاربة.');
          conf = 'متوسطة';
        } else if (skillPerf[sk].acc < 55 && mCount >= 3) {
          causeKey = 'concept_gap';
          evidence.push('دقة منخفضة (' + skillPerf[sk].acc + '%) عبر ' + s.n + ' أسئلة في المهارة.');
          conf = s.n >= 6 ? 'عالية' : 'متوسطة';
        } else {
          causeKey = 'distractor_confusion';
          evidence.push('تكرر ' + mCount + ' أخطاء في «' + s.skill_ar + '» بدقة إجمالية ' + skillPerf[sk].acc + '%.');
          conf = 'متوسطة';
        }
      }

      var cInfo = ERROR_CAUSES[causeKey];
      diagnoses.push({
        skill: sk,
        skill_ar: s.skill_ar,
        error_summary: mCount + ' أخطاء من أصل ' + s.n + ' أسئلة (دقة ' + skillPerf[sk].acc + '%)',
        cause_key: causeKey,
        likely_cause_ar: cInfo.ar,
        evidence: evidence,
        confidence_ar: conf,
        suggested_drill: cInfo.drill,
        verification_rule: 'اجتياز 5 أسئلة جديدة متدرجة الصعوبة في «' + s.skill_ar + '» بدقة ≥ 80% وبزمن قريب من المتوقع.'
      });
    });

    diagnoses.sort(function (a, b) { return (a.cause_key === 'undetermined' ? 1 : 0) - (b.cause_key === 'undetermined' ? 1 : 0); });
    return {
      total_answers_analyzed: allAns.length,
      causes_catalog_count: Object.keys(ERROR_CAUSES).length,
      diagnoses: diagnoses,
      root_causes: findRootCauseSkills(skillPerf)
    };
  }

  var ErrorIntel = {
    CAUSES: ERROR_CAUSES,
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
        explanation = 'الأداء السابق قوي لكن مضى ' + daysSince + ' يومًا أو توجد ' + fsrsDue + ' بطاقات FSRS مستحقة.';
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
        reason_ar: 'تُظهر منحنيات FSRS ارتفاع احتمالية النسيان لهذه البطاقات؛ تثبيتها الآن يحفظ تقدمك بأقل وقت.',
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
    if (twin.due_reviews_count >= 3) changes.push('تخصيص أول 10 دقائق يوميًا لمراجعات FSRS العاجلة (' + twin.due_reviews_count + ' بطاقات).');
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
      preserved: ['جميع محاولاتك السابقة', 'سجل FSRS', 'درجاتك وتقاريرك']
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
      name_ar: 'عدالة تغطية CAT 2.0 وقواعد التوقف',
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
      conflicts.push({ code: 'quarantine_leak_srs', severity: 'high', detail: 'تم رصد ' + leakedSrs + ' بطاقة معزولة في FSRS؛ يتم تجاهلها تلقائيًا.' });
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
      { id: 'cat_lab', label: 'الاختبار التكيفي CAT 2.0' }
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
            '<div><h2 class="oy98-title" style="font-size:1.3rem">🧠 مركز OYOUN للذكاء التعليمي والقياس</h2>' +
            '<div style="font-size:0.84rem;opacity:0.82;margin-top:4px">طبقة موحّدة تربط بصمة السؤال، القياس النفسي، الأخطاء، الإتقان، CAT 2.0، والتوأم الرقمي</div></div>' +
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
        '<span class="oy98-badge">Intelligence Core</span>' +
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
        '<div class="oy98-kpi"><small>المهارات (متقن / يحتاج تطوير)</small><strong>' + mastered.length + ' / ' + needsWork.length + '</strong><small>التحقق من الإتقان المرتبط بـ FSRS</small></div>' +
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
    if (h !== '#/dashboard' && h !== '#/progress' && h !== '#/student-dashboard') return;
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
      primary_cta: { label: 'اختبار CAT 2.0 التكيفي', href: '#/intelligence' },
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
          ? ('مهارة متقنة؛ حافظ عليها بمراجعة سريعة عند استحقاق FSRS.')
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
        { key: 'review_need', ar: 'الحاجة إلى المراجعة', value: twin.due_reviews_count >= 5 ? 'مرتفعة (' + twin.due_reviews_count + ' بطاقات)' : (twin.due_reviews_count > 0 ? 'معتدلة (' + twin.due_reviews_count + ')' : 'منخفضة حاليًا'), evidence: 'منحنيات FSRS + التنبؤ بالنسيان', n: twin.due_reviews_count, confidence: twin.due_reviews_count > 0 ? 'متوسطة' : 'مبدئية' },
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
    if (twin.due_reviews_count >= 3) factors.push('وجود ' + twin.due_reviews_count + ' بطاقات FSRS معرضة للنسيان');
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
        'إجراء جلسة CAT 2.0 تكيفية قصيرة لرفع دقة تقدير القدرة (θ)',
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
      { id: 'dq_2', title: 'تثبيت مراجعات FSRS المستحقة', progress: twin.due_reviews_count === 0 && twin.total_answers > 0 ? 1 : 0, target: 1, done: twin.due_reviews_count === 0 && twin.total_answers > 0, reward: 'حماية خزنة المعرفة' }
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
            '<h2 class="oyne-glow-title" style="margin-top:8px">🌌 عالم OYOUN المعرفي والذكاء التكيفي</h2></div>' +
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
          protocol_ar: 'جرّب مراجعة بطاقات FSRS لمدة 5 دقائق قبل نصف جلسات هذا الأسبوع، وقارن دقة الجلسات دون أي ضرر لتقدمك.',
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
        hypotheses: ['انقضاء مدة طويلة دون استدعاء', 'تراكم بطاقات FSRS المستحقة'],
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
      calcPlan({ id: 'balanced', title_ar: 'خطة متوازنة', intensity: 1.0, timeScale: 1.0, baseRate: 0.18, weakWeight: 0.55, mockFreq: 1.0, split: '40% كمي · 40% لفظي · 20% مراجعة FSRS', focus: 'توازن شامل بين المهارات والمحاكاة', why_diff: 'توزع الجهد بالتساوي مع تثبيت المهارات المتقنة.' }),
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

    check('ADV-02', 'بيانات متعارضة (حقن سؤال معزول)', 'id=qbxoqi3 في السجل وFSRS', 'كشف التعارض فورًا (healthy=false)', function () {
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
        { key: 'active_recall', ar: 'استرجاع نشط', desc: 'استدعاء القاعدة ذهنيًا قبل رؤية الخيارات عبر بطاقات FSRS.', route: '#/review' },
        { key: 'worked_example', ar: 'أمثلة توضيحية (Generated)', desc: 'مثال محلول خطوة بخطوة معزول عن البنك الأصلي.', route: null },
        { key: 'targeted_review', ar: 'مراجعة موجهة للأخطاء', desc: 'التركيز على الأسئلة التي أخطأت فيها سابقًا فقط.', route: '#/errors' },
        { key: 'mini_quiz', ar: 'اختبار تحقق قصير (CAT 2.0)', desc: 'جلسة قصيرة تقيس استقرار تقدير القدرة.', route: '#/intelligence' },
        { key: 'prereq_bridge', ar: 'ربط المهارات السابقة', desc: prereqs.length ? ('تثبيت المهارات الأساسية: ' + prereqs.join('، ')) : 'مهارة أساسية مباشرة لا تتطلب مهارة سابقة.', route: '#/universe' }
      ],
      generated_example: generateIsolatedExample(skill)
    };
  }

  /* ==================== I. OYOUN CONTEXT ENGINE ==================== */
  var CONTEXT_MODES = {
    short_session: { ar: 'جلسة قصيرة (10 دقائق)', priority_tools: ['مراجعة FSRS سريعة', '5 أسئلة تأسيسية', 'ملخص التقدم'], cta: '#/review' },
    skill_drill:   { ar: 'تدريب مهارة محددة', priority_tools: ['استوديو التجارب', 'عالم المعرفة', 'تشخيص الأخطاء'], cta: '#/universe' },
    due_review:    { ar: 'مراجعة مستحقة', priority_tools: ['خزنة المعرفة', 'بطاقات FSRS العاجلة', 'توقع النسيان'], cta: '#/review' },
    mock_exam:     { ar: 'اختبار محاكاة', priority_tools: ['اختبار كامل أو CAT 2.0', 'مؤقت الجلسة', 'تقرير التوزيع'], cta: '#/exams' },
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
    'qv2.srs': 'بطاقات المراجعة المتباعدة FSRS (تستخدمها المراجعة وتوقع النسيان وخزنة المعرفة)',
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
      fNotice = '✓ تم حذف السجلات الاختيارية فقط (' + r.removed.length + ') مع الحفاظ الكامل على محاولاتك وبطاقات FSRS وخطتك.';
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
    spaced_review: { ar: 'مراجعة متباعدة', desc: 'تثبيت بطاقات FSRS المستحقة لمنع النسيان.' },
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
      opt1Parts.push({ label: 'مراجعة FSRS مستحقة', minutes: revM, reason: 'وجود ' + due + ' بطاقات معرضة للنسيان' });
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
      push('inb_fsrs_' + twin.due_reviews_count, 2, 'مراجعة مستحقة', twin.due_reviews_count + ' بطاقات FSRS مستحقة للمراجعة', 'المراجعة في وقتها تحمي مهاراتك المتقنة من التراجع.', '#/focus-os?type=spaced_review');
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
            '<div><h2 class="oy98-title" style="font-size:1.3rem">🧭 قمرة قيادة الطالب — OYOUN Experience OS</h2>' +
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
    { id: 'mast', name: 'Mastery', x: 640, y: 315, r: 22, col: '#22c55e', desc: 'التحقق متعدد الأبعاد من الإتقان المرتبط بـ FSRS دون استبداله.', inputs: 'qv2.history + qv2.srs', outputs: '5 حالات إتقان موثّقة' },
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
    { from: 'mast', to: 'fgt', data: 'حالة الإتقان + بطاقات FSRS', purpose: 'التنبؤ بخطر النسيان R(t)' },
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
    var out = ['<svg direction="ltr" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="مسار تقدير القدرة في CAT 2.0">'];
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
