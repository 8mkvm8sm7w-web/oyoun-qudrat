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
