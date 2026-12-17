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
    var synthScore = Math.round(clamp(60 + 10 * z, 20, 100));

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
      synthetic_oyoun_score: synthScore,
      percentile: percentile,
      eap: eap,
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
