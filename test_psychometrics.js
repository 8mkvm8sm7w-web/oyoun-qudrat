#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const appDir = path.resolve(__dirname, '..');
const outDir = path.resolve(appDir, '../../artifacts/file_generation/ttl=63d/output/v98_deliverables');
fs.mkdirSync(outDir, { recursive: true });

const OyPsy = require(path.join(appDir, 'psychometrics-engine.js'));

// Load banks read-only into an isolated sandbox
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(appDir, 'quant-bank.js'), 'utf8'), ctx);
vm.runInNewContext(fs.readFileSync(path.join(appDir, 'verbal-bank.js'), 'utf8'), ctx);

const qBank = ctx.window.OYOUN_QUANT_BANK;
const vBank = ctx.window.OYOUN_VERBAL_BANK;

assert(Array.isArray(qBank) && qBank.length === 1272, 'Expected 1272 raw quant items');
assert(Array.isArray(vBank) && vBank.length === 1172, 'Expected 1172 raw verbal items');

const t0 = Date.now();
const state = OyPsy.initFromBanks(qBank, vBank, { seed: OyPsy.DEFAULT_SEED });
const elapsedMs = Date.now() - t0;

// 1. Counts & Quarantine exclusion
assert.strictEqual(state.counts.quant_eligible, 1268, 'Quant eligible must be 1268');
assert.strictEqual(state.counts.verbal_eligible, 1170, 'Verbal eligible must be 1170');
assert.strictEqual(state.counts.total_eligible, 2438, 'Total eligible must be 2438');
assert.strictEqual(state.counts.quarantined_excluded, 6, 'Quarantined excluded must be 6');
for (const qIdx of OyPsy.QUARANTINE_INDICES.quant) {
  assert(!state.items.some(it => it.bank === 'quant' && it.raw_index === qIdx), 'Quarantined quant item leaked: ' + qIdx);
}
for (const vIdx of OyPsy.QUARANTINE_INDICES.verbal) {
  assert(!state.items.some(it => it.bank === 'verbal' && it.raw_index === vIdx), 'Quarantined verbal item leaked: ' + vIdx);
}

// 2. 40 Distinct Synthetic Personas
assert.strictEqual(state.personas.length, 40, 'Must have exactly 40 synthetic personas');
const uniquePersonaIds = new Set(state.personas.map(p => p.id));
assert.strictEqual(uniquePersonaIds.size, 40, 'All 40 persona IDs must be unique');
const uniqueArchetypes = new Set(state.personas.map(p => p.archetype));
assert(uniqueArchetypes.size >= 14, 'Must cover at least 14 distinct archetypes, got ' + uniqueArchetypes.size);
assert(state.personas.every(p => p.is_synthetic === true), 'Every persona must be tagged is_synthetic=true');

// 3. Full Simulation (40 x 2438 = 97,520 responses)
assert.strictEqual(state.sim.n_responses, 97520, 'Must simulate 40 x 2438 = 97520 responses');
assert.strictEqual(state.sim.disclaimer, OyPsy.MANDATORY_DISCLAIMER_AR, 'Disclaimer mismatch');

// 4. Multi-seed stability (Seed 202601 vs Seed 202602)
const seedCmp = OyPsy.compareSeeds(state.items, state.personas, OyPsy.DEFAULT_SEED, OyPsy.ALT_SEED);
assert(seedCmp.p_value_corr >= 0.78, 'Expected high p_value correlation across seeds, got ' + seedCmp.p_value_corr);
assert(seedCmp.persona_score_corr >= 0.98, 'Expected high persona score correlation across seeds, got ' + seedCmp.persona_score_corr);

// 5. Independent Parameter Recovery Validation
const recovery = OyPsy.runParameterRecoveryTest(9802026);
assert(recovery.passed, 'Independent parameter recovery test must pass: ' + JSON.stringify(recovery));

// 6. EAP Ability Estimator Guard (<5 refused, >=5 computed)
const smallEap = OyPsy.estimateAbilityEAP(
  state.items.slice(0, 4).map(it => ({ id: it.id, ok: 1 })),
  state.itemById
);
assert.strictEqual(smallEap.sufficient, false, 'EAP must refuse reliable estimate when n < 5');
assert.strictEqual(smallEap.theta, null, 'EAP theta must be null when n < 5');

const validEap = OyPsy.estimateAbilityEAP(
  state.items.slice(0, 20).map((it, idx) => ({ id: it.id, ok: idx % 3 !== 0 ? 1 : 0 })),
  state.itemById
);
assert.strictEqual(validEap.sufficient, true, 'EAP must succeed for n=20');
assert(typeof validEap.theta === 'number' && typeof validEap.se === 'number' && validEap.se > 0, 'EAP must return theta and SE');

// 7. Synthetic Standardized Scoring & Distribution
const sampleAttempt = {
  section: 'mixed',
  answers: state.items.slice(0, 24).map((it, idx) => ({
    id: it.id,
    x: idx % 4 !== 0,
    ms: 42000
  }))
};
const scored = OyPsy.scoreAttemptWithDistribution(sampleAttempt, state);
assert(scored && scored.synthetic_oyoun_score >= 20 && scored.synthetic_oyoun_score <= 100, 'Synthetic score out of range');
assert.strictEqual(scored.disclaimer, OyPsy.MANDATORY_DISCLAIMER_AR, 'Scored attempt missing mandatory disclaimer');
assert(scored.distribution && scored.distribution.n_reference === 40, 'Reference distribution must be 40 synthetic personas');

// 8. Balanced Exam Blueprint Builder & Form Comparator
const formQuant = OyPsy.buildBalancedExam(state, { section: 'quant', count: 24, seed: 7701, formId: 'QUANT-BAL-24-A' });
const formVerbal = OyPsy.buildBalancedExam(state, { section: 'verbal', count: 24, seed: 7702, formId: 'VERBAL-BAL-24-A' });
const formMixA = OyPsy.buildBalancedExam(state, { section: 'mixed', count: 40, seed: 7711, formId: 'MIXED-BAL-40-A' });
const exclA = {};
formMixA.item_ids.forEach(id => { exclA[id] = true; });
const formMixB = OyPsy.buildBalancedExam(state, { section: 'mixed', count: 40, seed: 7712, formId: 'MIXED-BAL-40-B', excludeIds: exclA });
const formCmp = OyPsy.compareExamForms(formMixA, formMixB);
assert.strictEqual(formMixA.count, 40, 'Mixed Form A must have 40 items');
assert.strictEqual(formMixB.count, 40, 'Mixed Form B must have 40 items');
assert.strictEqual(formCmp.overlap_items, 0, 'Disjoint forms must have 0 overlap');

// 9. Anomaly Report (Read-Only)
assert.strictEqual(state.anomalies.read_only, true, 'Anomaly report must be read-only');
assert.strictEqual(state.anomalies.total_analyzed, 2438, 'Anomaly detector must analyze all 2438 items');

// 10. Planning Signals Integration
const planSig = OyPsy.getPlanningSignals([sampleAttempt], state);
assert(planSig.eap_overall.sufficient && planSig.directives.length >= 1, 'Planning signals must produce EAP and directives');

// 11. Export Raw JSON Deliverables
const tierDist = {};
const skillDist = {};
for (const it of state.items) {
  tierDist[it.difficulty_tier] = (tierDist[it.difficulty_tier] || 0) + 1;
  skillDist[it.skill] = (skillDist[it.skill] || 0) + 1;
}

fs.writeFileSync(
  path.join(outDir, 'synthetic_40_personas.json'),
  JSON.stringify({
    engine_version: OyPsy.ENGINE_VERSION,
    data_source: OyPsy.DATA_SOURCES.SYNTHETIC,
    disclaimer: OyPsy.MANDATORY_DISCLAIMER_AR,
    count: state.personas.length,
    archetypes_count: uniqueArchetypes.size,
    personas: state.personas
  }, null, 2),
  'utf8'
);

fs.writeFileSync(
  path.join(outDir, 'simulation_raw_seed202601.json'),
  JSON.stringify({
    engine_version: OyPsy.ENGINE_VERSION,
    seed: state.sim.seed,
    data_source: OyPsy.DATA_SOURCES.SYNTHETIC,
    disclaimer: OyPsy.MANDATORY_DISCLAIMER_AR,
    runtime_ms: elapsedMs,
    n_personas: state.sim.n_personas,
    n_items: state.sim.n_items,
    n_responses: state.sim.n_responses,
    summary: state.sim.summary,
    multi_seed_stability: seedCmp,
    parameter_recovery_validation: recovery,
    irt_model_study: OyPsy.IRT_MODEL_STUDY,
    persona_results: state.sim.personaResults
  }, null, 2),
  'utf8'
);

fs.writeFileSync(
  path.join(outDir, 'item_analysis_2438.json'),
  JSON.stringify({
    engine_version: OyPsy.ENGINE_VERSION,
    counts: state.counts,
    tier_distribution: tierDist,
    skill_distribution: skillDist,
    data_sources_used: [OyPsy.DATA_SOURCES.CONTENT, OyPsy.DATA_SOURCES.SYNTHETIC],
    real_data_status: state.realSummary.status_ar,
    items: state.items.map(it => {
      const copy = Object.assign({}, it);
      delete copy.norm_stem;
      return copy;
    })
  }, null, 2),
  'utf8'
);

fs.writeFileSync(
  path.join(outDir, 'item_anomalies_report.json'),
  JSON.stringify(state.anomalies, null, 2),
  'utf8'
);

fs.writeFileSync(
  path.join(outDir, 'balanced_exam_examples.json'),
  JSON.stringify({
    engine_version: OyPsy.ENGINE_VERSION,
    disclaimer: OyPsy.MANDATORY_DISCLAIMER_AR,
    examples: {
      quant_24: formQuant,
      verbal_24: formVerbal,
      mixed_40_form_a: formMixA,
      mixed_40_form_b: formMixB
    },
    exploratory_form_comparison: formCmp
  }, null, 2),
  'utf8'
);

console.log('=== OYOUN v9.8.0 PSYCHOMETRIC ENGINE VERIFICATION PASSED ===');
console.log(JSON.stringify({
  runtime_ms: elapsedMs,
  counts: state.counts,
  tier_distribution: tierDist,
  sim_summary: state.sim.summary,
  multi_seed_stability: {
    p_value_corr: seedCmp.p_value_corr,
    b_sim_corr: seedCmp.b_sim_corr,
    b_sim_rmse: seedCmp.b_sim_rmse,
    persona_score_corr: seedCmp.persona_score_corr,
    tier_exact_agreement_pct: seedCmp.tier_exact_agreement_pct
  },
  parameter_recovery: recovery,
  anomalies_counts: state.anomalies.counts,
  anomalies_flagged_items: state.anomalies.flagged_items_count,
  form_comparison: {
    diff_mean_b: formCmp.diff_mean_b,
    diff_sim_40_mean_pct: formCmp.diff_sim_40_mean_pct,
    verdict_ar: formCmp.verdict_ar
  }
}, null, 2));
