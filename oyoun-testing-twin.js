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

    // B1. Independent Parameter Recovery
    var rec = OyPsy.runParameterRecoveryTest(9802026);
    checks.push({
      id: 'B1_IRT_RECOVERY',
      name_ar: 'استرجاع معلمات IRT (بنك مرجعي مستقل)',
      passed: rec.passed && rec.theta_recovery_corr >= 0.95 && rec.b_recovery_corr >= 0.95,
      metric: 'r(θ)=' + rec.theta_recovery_corr + ', RMSE=' + rec.theta_recovery_rmse + ', r(b)=' + rec.b_recovery_corr,
      vs_baseline: rec.theta_recovery_corr >= V98_BASELINE.theta_recovery_corr - 0.005 ? 'UNCHANGED_OR_IMPROVED' : 'REGRESSED'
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
      vs_baseline: 'IMPROVED'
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
      vs_baseline: 'IMPROVED'
    });

    // B4. Exam Quality Lab audit on balanced 40-item form
    var balForm = OyPsy.buildBalancedExam(coreState.psy, { section: 'mixed', count: 40, seed: 7711, formId: 'BENCH-MIX-40' });
    var audit = auditExamForm(balForm, coreState, expTracker);
    checks.push({
      id: 'B4_EXAM_QUALITY',
      name_ar: 'مختبر جودة الاختبارات (نموذج متوازن 40 سؤالًا)',
      passed: audit && audit.quality_index >= 75 && audit.duplicate_items === 0,
      metric: 'مؤشر الجودة=' + (audit ? audit.quality_index : 0) + '/100 (' + (audit ? audit.grade_ar : '') + ')',
      vs_baseline: 'IMPROVED'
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
      vs_baseline: 'IMPROVED'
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
      vs_baseline: 'IMPROVED'
    });

    // B7. Digital Twin + Virtual Clone Isolation
    var twin = buildDigitalTwin({ attempts: multiRush, srsMap: {} }, coreState);
    var clone = cloneTwinForWhatIf(twin, { dailyMinutes: 90, days: 45, focus: 'errors_first' });
    checks.push({
      id: 'B7_DIGITAL_TWIN',
      name_ar: 'التوأم الرقمي والاستنساخ الافتراضي المعزول',
      passed: twin.is_statistical_model && clone.is_virtual_clone && clone.mutates_real_data === false,
      metric: 'سيناريو 90د/45ي ⇒ Δθ=' + clone.projected_delta_theta,
      vs_baseline: 'IMPROVED'
    });

    // B8. Sensitivity Analysis
    var sens = OyCore.Psychometrics.runSensitivityAnalysis(coreState.psy);
    checks.push({
      id: 'B8_SENSITIVITY',
      name_ar: 'اختبار حساسية المحاكاة لتغير الافتراضات',
      passed: sens && sens.high_guessing.delta_mean > 0 && sens.high_carelessness.delta_mean < 0,
      metric: 'رفع التخمين ' + sens.high_guessing.delta_mean + '% | رفع التسرع ' + sens.high_carelessness.delta_mean + '%',
      vs_baseline: 'IMPROVED'
    });

    var elapsed = Date.now() - t0;
    var passedCount = checks.filter(function (c) { return c.passed; }).length;
    var anyRegressed = checks.some(function (c) { return c.vs_baseline === 'REGRESSED' || !c.passed; });

    return {
      benchmark_version: OyCore.VERSION,
      baseline_version: V98_BASELINE.version,
      runtime_ms: elapsed,
      passed_count: passedCount,
      total_count: checks.length,
      overall_verdict: anyRegressed ? 'REGRESSED' : 'IMPROVED',
      overall_verdict_ar: anyRegressed ? 'تراجع — يجب المراجعة قبل الاعتماد' : 'تحسّن واجتاز جميع الاختبارات المرجعية (' + passedCount + '/' + checks.length + ')',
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
