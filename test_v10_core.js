#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const appDir = path.resolve(__dirname, '..');
const outDir = path.resolve(appDir, '../../artifacts/file_generation/ttl=63d/output/v10_deliverables');
fs.mkdirSync(outDir, { recursive: true });

const OyPsy = require(path.join(appDir, 'psychometrics-engine.js'));
const OyCore = require(path.join(appDir, 'oyoun-core.js'));
require(path.join(appDir, 'oyoun-learning-intel.js'));
require(path.join(appDir, 'oyoun-testing-twin.js'));

// Load banks read-only
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(appDir, 'quant-bank.js'), 'utf8'), ctx);
vm.runInNewContext(fs.readFileSync(path.join(appDir, 'verbal-bank.js'), 'utf8'), ctx);

const t0 = Date.now();
const state = OyCore.buildFromBanks(ctx.window.OYOUN_QUANT_BANK, ctx.window.OYOUN_VERBAL_BANK, { seed: OyPsy.DEFAULT_SEED });
const buildMs = Date.now() - t0;

// 1. Item DNA & Quarantine integrity
assert.strictEqual(state.dna.list.length, 2438, 'Item DNA must cover all 2438 eligible items');
assert(state.dna.list.every(it => it.subskill && it.cognitive_steps >= 1 && it.cognitive_steps <= 5), 'Every Item DNA must have subskill and cognitive_steps');
assert.strictEqual(state.psy.counts.quarantined_excluded, 6, '6 quarantined items must remain excluded');
assert.strictEqual(state.fit.total, 2438, 'Item Fit must cover 2438 items');

// 2. ICC & TIF
const sampleItem = state.dna.list[10];
const icc = OyCore.Psychometrics.computeICC(sampleItem);
assert(icc.points.length === 13 && icc.points[12].p_3pl > icc.points[0].p_3pl, 'ICC must be monotonically increasing');
const bal40 = OyPsy.buildBalancedExam(state.psy, { section: 'mixed', count: 40, seed: 7711, formId: 'V10-BAL-40' });
const tif = OyCore.Psychometrics.computeTIF(bal40.item_ids.map(id => state.dna.byId[id]));
assert(tif.length === 11 && tif[5].tif > 0, 'TIF must be positive');

// 3. Skill Graph
assert(OyCore.SkillGraph.edges.length === 14, 'Expected 14 documented skill dependency edges');
const rc = OyCore.SkillGraph.findRootCauseSkills({ pct: { n: 6, ok: 2, acc: 33 }, word: { n: 6, ok: 2, acc: 33 }, arith: { n: 6, ok: 3, acc: 50 } });
assert(rc.length >= 1 && rc[0].root_skill === 'arith', 'Root cause detector should identify arith as foundational');

// 4. Growth Tracker (single attempt guard + multi-attempt true improvement)
const singleGrowth = OyCore.GrowthTracker.analyze([{ id: 'a1', date: Date.now(), answers: state.dna.list.slice(0, 8).map(it => ({ id: it.id, ok: true, ms: 35000 })) }], state);
assert.strictEqual(singleGrowth.classification, 'insufficient', 'Single attempt must not claim true growth');

const multiGrowth = OyCore.GrowthTracker.analyze([
  { id: 'a1', date: Date.now() - 86400000 * 14, answers: state.dna.list.slice(0, 25).map((it, i) => ({ id: it.id, ok: i % 4 === 0, ms: 55000 })) },
  { id: 'a2', date: Date.now(), answers: state.dna.list.slice(25, 50).map((it, i) => ({ id: it.id, ok: i % 10 !== 0, ms: 38000 })) }
], state);
assert.strictEqual(multiGrowth.classification, 'true_improvement', 'Large statistically significant gain must classify as true_improvement');

// 5. Forgetting Predictor
const srsSample = {};
state.dna.list.slice(0, 6).forEach((it, idx) => {
  srsSample[it.id] = { last: Date.now() - 86400000 * (idx * 3 + 2), s: 3, due: Date.now() - 1000 };
});
const fRep = OyCore.Forgetting.predict(srsSample, { skills: [] }, state);
assert(fRep.total_tracked_cards === 6 && fRep.top_reviews.length === 6, 'Forgetting predictor must rank tracked cards');

// 6. Run full OYOUN Benchmark Lab
const bench = OyCore.BenchmarkLab.run(state);
assert.strictEqual(bench.passed_count, bench.total_count, 'All Benchmark Lab checks must pass: ' + JSON.stringify(bench));
assert.strictEqual(bench.overall_verdict, 'IMPROVED', 'Benchmark verdict must be IMPROVED');

// 7. Sensitivity Analysis
const sens = OyCore.Psychometrics.runSensitivityAnalysis(state.psy);
const examAudit = OyCore.ExamLab.auditForm(bal40, state, {});

// 8. Export JSON Deliverables
fs.writeFileSync(path.join(outDir, 'item_dna_2438.json'), JSON.stringify({
  core_version: OyCore.VERSION,
  schema_version: OyCore.SCHEMA_VERSION,
  total_items: state.dna.list.length,
  fit_summary: { good_fit: state.fit.good_fit_count, review_fit: state.fit.review_fit_count },
  items: state.dna.list.map(it => Object.assign({}, it, { fit: state.fit.byId[it.id] }))
}, null, 2), 'utf8');

fs.writeFileSync(path.join(outDir, 'skill_dependency_graph.json'), JSON.stringify({
  core_version: OyCore.VERSION,
  edges_count: OyCore.SkillGraph.edges.length,
  edges: OyCore.SkillGraph.edges
}, null, 2), 'utf8');

fs.writeFileSync(path.join(outDir, 'icc_tif_samples.json'), JSON.stringify({
  core_version: OyCore.VERSION,
  sample_item_icc: icc,
  balanced_40_tif: tif,
  balanced_40_quality_audit: examAudit
}, null, 2), 'utf8');

fs.writeFileSync(path.join(outDir, 'sensitivity_and_benchmark_v10.json'), JSON.stringify({
  core_version: OyCore.VERSION,
  build_ms: buildMs,
  sensitivity_analysis: sens,
  benchmark_lab: bench
}, null, 2), 'utf8');

console.log('=== OYOUN v10.0.0 CORE & BENCHMARK LAB PASSED ===');
console.log(JSON.stringify({
  build_ms: buildMs,
  dna_items: state.dna.list.length,
  fit_good: state.fit.good_fit_count,
  fit_review: state.fit.review_fit_count,
  exam_quality_index: examAudit.quality_index,
  benchmark_verdict: bench.overall_verdict,
  benchmark_passed: bench.passed_count + '/' + bench.total_count,
  benchmark_ms: bench.runtime_ms,
  checks: bench.checks.map(c => ({ id: c.id, passed: c.passed, metric: c.metric }))
}, null, 2));
