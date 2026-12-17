#!/usr/bin/env python3
"""
OYOUN v9.7.0 Five Integrated Intelligent Learning Systems Test Suite
Tests all 13 required student scenarios, What-If non-destructiveness,
One-Click Replan + Undo, Mastery Map 6 tiers, Reliability & Prediction Log,
Next Best Action, Real Impact Panel, and Desktop + Mobile 390px UI.
"""
import json, os, sys, time, subprocess
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service

APP_DIR = sys.argv[1] if len(sys.argv) > 1 else "/working_dir/c_c1829f91ae847ad2/work/app"
OUT_DIR = sys.argv[2] if len(sys.argv) > 2 else "/working_dir/c_c1829f91ae847ad2/work/qa_results"
SHOT_DIR = sys.argv[3] if len(sys.argv) > 3 else "/working_dir/c_c1829f91ae847ad2/artifacts/file_generation/ttl=63d/output/v97_screenshots"
PORT = int(sys.argv[4]) if len(sys.argv) > 4 else 8799
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(SHOT_DIR, exist_ok=True)
BASE_URL = f"http://oyoun.test:{PORT}"

results = {"checks": [], "console_errors": []}
def record(name, passed, detail=""):
    results["checks"].append({"name": name, "passed": bool(passed), "detail": str(detail)})
    print(f"[{'PASS' if passed else 'FAIL'}] {name}: {detail}", flush=True)

node_srv = r"""
const http = require('http'), fs = require('fs'), path = require('path');
const root = process.argv[1], port = Number(process.argv[2]);
const mime = {'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png'};
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (p === '/') p = '/index.html';
  const fp = path.join(root, p);
  if (!fs.existsSync(fp)) { res.writeHead(404); res.end('404'); return; }
  res.writeHead(200, {'Content-Type': mime[path.extname(fp)] || 'application/octet-stream', 'Content-Length': fs.statSync(fp).size});
  fs.createReadStream(fp).pipe(res);
}).listen(port, '127.0.0.1');
"""
srv = subprocess.Popen(["node", "-e", node_srv, APP_DIR, str(PORT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)

def make_driver(w, h, mobile=False):
    opts = Options()
    opts.binary_location = "/usr/bin/chromium"
    opts.add_argument("--headless=new")
    opts.add_argument("--no-sandbox")
    opts.add_argument("--disable-dev-shm-usage")
    opts.add_argument("--disable-gpu")
    opts.add_argument(f"--window-size={w},{h}")
    opts.add_argument("--host-resolver-rules=MAP oyoun.test 127.0.0.1")
    opts.add_argument(f"--unsafely-treat-insecure-origin-as-secure={BASE_URL}")
    if mobile:
        opts.add_experimental_option("mobileEmulation", {
            "deviceMetrics": {"width": w, "height": h, "pixelRatio": 3.0},
            "userAgent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
        })
    opts.set_capability("goog:loggingPrefs", {"browser": "ALL"})
    d = webdriver.Chrome(service=Service("/usr/bin/chromedriver"), options=opts)
    d.set_script_timeout(15)
    return d

try:
    d = make_driver(1280, 900, mobile=False)
    try:
        d.get(BASE_URL + "/")
        time.sleep(2.5)
        d.execute_script("localStorage.setItem('oy6.onboarded','1'); const b=document.getElementById('oy6-ob-skip')||document.getElementById('oy6-ob-go'); if(b)b.click();")
        time.sleep(0.4)

        sc = d.execute_script("""
            const I = window.OyIntelligence, E = window.OyPlanEngine;
            const DAY = 86400000, now = Date.now();
            const mkAtt = (id, daysAgo, accPct, n, skill, sec) => {
                const okN = Math.round(n * accPct / 100);
                const ans = [];
                for (let i = 0; i < n; i++) ans.push({ idx: i+1, id: id+'_q'+i, sec: sec||'quant', skill: skill||'alg', ok: i < okN, skip: false, status: i < okN ? 'ok' : 'bad', secTime: 40 });
                return { id, title: 'اختبار '+id, kind: n>=15?'cat':'practice', date: now - daysAgo*DAY, section: sec||'quant', total: n, ok: okN, bad: n-okN, skip: 0, acc: accPct, durationSec: n*40, avgSec: 40, bySec: { quant: sec==='verbal'?{ok:0,n:0}:{ok:okN,n}, verbal: sec==='verbal'?{ok:okN,n}:{ok:0,n:0} }, answers: ans };
            };
            const out = {};

            // 1. New student (zero data)
            const m0 = I.buildMasteryMap([]);
            const r0 = I.evaluateForecastReliability([], null, false);
            const nba0 = I.nextBestAction([], null);
            out.newStudent = { allUnmeasured: m0.skills.every(s => s.tierKey === 'unmeasured'), relInsuff: r0.reliabilityTier === 'غير كافية', nbaDiag: nba0.type === 'diagnostic' };

            // 2. Little data (2 questions in alg -> needs_diag, never mastered!)
            const mSmall = I.buildMasteryMap([mkAtt('sm1', 1, 100, 2, 'alg', 'quant')]);
            const algSmall = mSmall.skills.find(s => s.id === 'alg');
            const rSmall = I.evaluateForecastReliability([mkAtt('sm1', 1, 100, 2, 'alg', 'quant')], null, false);
            out.littleData = { algNeedsDiag: algSmall.tierKey === 'needs_diag', forecastBlocked: !rSmall.sufficient };

            // 3. Rich stable student -> stable mastery + high/med reliability
            const richAtts = [
                mkAtt('r1', 10, 88, 20, 'alg', 'quant'),
                mkAtt('r2', 7, 90, 20, 'geo', 'quant'),
                mkAtt('r3', 4, 86, 20, 'analogy', 'verbal'),
                mkAtt('r4', 1, 90, 20, 'reading', 'verbal')
            ];
            const mRich = I.buildMasteryMap(richAtts);
            const rRich = I.evaluateForecastReliability(richAtts, null, false);
            out.richStable = { stableCount: mRich.stableCount, hasStable: mRich.stableCount >= 2, relGood: rRich.reliabilityTier === 'موثوقية متوسطة' || rRich.reliabilityTier === 'موثوقية عالية', measured: rRich.measuredLevel };

            // 4. Erratic results -> lower reliability / flagged oscillation
            const errAtts = [mkAtt('e1', 6, 95, 15, 'alg', 'quant'), mkAtt('e2', 3, 35, 15, 'alg', 'quant'), mkAtt('e3', 1, 90, 15, 'alg', 'quant')];
            const rErr = I.evaluateForecastReliability(errAtts, null, false);
            out.erratic = { tier: rErr.reliabilityTier, flaggedOsc: rErr.downReasons.some(x => x.includes('تذبذب')) };

            // 5. Strong Quant, Weak Verbal -> bottleneck is Verbal + section gap flagged
            const qvAtts = [mkAtt('q1', 4, 92, 15, 'alg', 'quant'), mkAtt('v1', 2, 40, 15, 'reading', 'verbal'), mkAtt('v2', 1, 45, 15, 'analogy', 'verbal')];
            const mQV = I.buildMasteryMap(qvAtts);
            const rQV = I.evaluateForecastReliability(qvAtts, null, false);
            out.strongQWeakV = { bottleneckSec: mQV.bottleneck && mQV.bottleneck.sec, bottleneckIsVerbal: mQV.bottleneck && mQV.bottleneck.sec === 'verbal', gapFlagged: rQV.downReasons.some(x => x.includes('فارق')) };

            // 6. What-If Simulator strictly non-destructive
            const realPlan = E.generatePlan({ examDate: new Date(now + 45*DAY).toISOString().slice(0,10), targetScore: 90, dailyMinutes: 45 }, E.diagnose(richAtts));
            E.save(realPlan);
            const beforeStr = localStorage.getItem(E.STORAGE_KEY);
            const sim = I.simulateWhatIf({ dailyMinutes: 90, focusBalance: 'verbal_more', pauseDays: 5, extraWeeklyMock: true, examDateDeltaDays: 15, boostSkillId: 'reading', boostDeltaPct: 15 }, richAtts, realPlan);
            const afterStr = localStorage.getItem(E.STORAGE_KEY);
            out.whatIfSafe = { unchanged: beforeStr === afterStr, simRan: !!sim && sim.simulated.weeklyMinutes > sim.baseline.weeklyMinutes, hasAssumptions: sim.assumptions.length >= 3 };

            // 7. One-Click Replan Preview -> Apply -> Undo restores exact previous plan!
            const prev = I.previewReplan({ targetScore: 95, dailyMinutes: 60 });
            const applied = I.applyReplan(prev);
            const planAfterApply = E.load();
            const undone = I.undoLastReplan();
            const planAfterUndo = E.load();
            out.replanUndo = {
                previewOk: !!(prev && prev.changed.length && prev.preserved.length),
                appliedOk: applied && planAfterApply.config.targetScore === 95,
                undoneOk: undone && planAfterUndo.config.targetScore === 90
            };

            // 8. Student who finished today's tasks & solved >=25 Q today -> Smart Rest NBA
            const donePlan = E.generatePlan({ examDate: new Date(now + 30*DAY).toISOString().slice(0,10), targetScore: 90, dailyMinutes: 45 }, E.diagnose(richAtts));
            donePlan.days[0].tasks.forEach(t => donePlan.completed[t.id] = now);
            const todayHeavy = richAtts.concat([mkAtt('td1', 0, 88, 28, 'alg', 'quant')]);
            const nbaRest = I.nextBestAction(todayHeavy, donePlan);
            out.smartRest = { type: nbaRest.type, isRest: nbaRest.type === 'rest' };

            // 9. Corrupted intelligenceState JSON resilience
            localStorage.setItem(I.STATE_KEY, '{BROKEN_JSON');
            const relAfterCorrupt = I.evaluateForecastReliability(richAtts, realPlan, false);
            out.corruptSafe = { recovered: !!relAfterCorrupt && Array.isArray(relAfterCorrupt.history) };

            return out;
        """)

        record("New Student (Zero Data) Handling", all(sc["newStudent"].values()), json.dumps(sc["newStudent"]))
        record("Little Data Guard (No Premature Mastery / No Fake Forecast)", all(sc["littleData"].values()), json.dumps(sc["littleData"]))
        record("Rich Stable Results (Stable Mastery + High/Med Reliability)", sc["richStable"]["hasStable"] and sc["richStable"]["relGood"], json.dumps(sc["richStable"], ensure_ascii=False))
        record("Erratic/Oscillating Results Flagged by Reliability Engine", sc["erratic"]["flaggedOsc"], json.dumps(sc["erratic"], ensure_ascii=False))
        record("Strong Quant / Weak Verbal Bottleneck & Gap Detection", sc["strongQWeakV"]["bottleneckIsVerbal"] and sc["strongQWeakV"]["gapFlagged"], json.dumps(sc["strongQWeakV"]))
        record("What-If Simulator Strictly Non-Destructive (Real Plan Untouched)", all(sc["whatIfSafe"].values()), json.dumps(sc["whatIfSafe"]))
        record("One-Click Replan Preview -> Apply -> Undo Preserves History", all(sc["replanUndo"].values()), json.dumps(sc["replanUndo"]))
        record("Heavy Study Day Triggers Smart Rest Next Best Action", sc["smartRest"]["isRest"], json.dumps(sc["smartRest"]))
        record("Corrupted intelligenceState JSON Clean Recovery", sc["corruptSafe"]["recovered"], json.dumps(sc["corruptSafe"]))

        # 10. Live UI Journey: Dashboard "ماذا أذاكر الآن؟" + Planner 5-Systems Hub + Backup Compatibility
        d.execute_script("""
            const qPool = window.CAT.items.filter(x => x.valid && x.section === 'quant').slice(0, 12);
            const vPool = window.CAT.items.filter(x => x.valid && x.section === 'verbal').slice(0, 12);
            const now = Date.now();
            const mk = (arr, ratio) => arr.map((q, i) => ({ id: q.id, choice: (i/arr.length)<ratio ? q.raw.a : ((q.raw.a+1)%q.raw.options.length), x: (i/arr.length)<ratio ? 1 : 0, ms: 28000 }));
            window.Store.set('history', [
                { id: 'u1', kind: 'cat', title: 'محاكاة 1', date: now - 8*86400000, duration: 500000, answers: mk(qPool.concat(vPool), 0.62) },
                { id: 'u2', kind: 'cat', title: 'محاكاة 2', date: now - 2*86400000, duration: 460000, answers: mk(qPool.concat(vPool), 0.80) }
            ]);
            const p = window.OyPlanEngine.generatePlan({ examDate: new Date(now + 45*86400000).toISOString().slice(0,10), targetScore: 90, dailyMinutes: 45 });
            window.OyPlanEngine.save(p);
            if (window.OyTheme && window.OyTheme.set) window.OyTheme.set('dark');
            location.hash = '#/dashboard';
        """)
        time.sleep(1.2)
        d.execute_script("const b = document.getElementById('oy97-btn-nba'); if(b) b.click();")
        time.sleep(0.4)
        nba_ui = d.execute_script("return (document.getElementById('oy97-dash-nba-out')||{}).innerText?.length > 80;")
        record("Dashboard 'ماذا أذاكر الآن؟' Button Renders Live Recommendation", nba_ui, f"rendered={nba_ui}")
        d.save_screenshot(os.path.join(SHOT_DIR, "01_dashboard_nba_desktop.png"))

        d.execute_script("location.hash = '#/plan';")
        time.sleep(1.2)
        hub_tabs = d.execute_script("""
            const hub = document.getElementById('oy97-hub');
            if (!hub) return {ok: false};
            const res = {};
            for (const t of ['nba', 'mastery', 'whatif', 'replan', 'impact']) {
                const b = hub.querySelector('[data-htab="' + t + '"]');
                if (b) b.click();
                res[t] = hub.innerText.length > 150;
            }
            // Run What-If in UI
            hub.querySelector('[data-htab="whatif"]').click();
            const simBtn = hub.querySelector('#oy97-run-sim');
            if (simBtn) simBtn.click();
            res.simUiOut = (hub.querySelector('#oy97-sim-out')||{}).innerText?.length > 80;
            // Switch to mastery for screenshot
            hub.querySelector('[data-htab="mastery"]').click();
            const bk = window.OyBackup.buildPayload();
            res.backupHasIntel = !!(bk.keys && bk.keys['qv2.intelligenceState'] && bk.keys['qv2.adaptivePlan']);
            return res;
        """)
        record("Planner 5-Systems Hub Tabs, Live What-If UI & Backup Compatibility",
               all(hub_tabs.values()), json.dumps(hub_tabs))
        d.execute_script("const h = document.getElementById('oy97-hub'); if(h) h.scrollIntoView({behavior:'instant'});")
        time.sleep(0.3)
        d.save_screenshot(os.path.join(SHOT_DIR, "02_mastery_map_desktop.png"))
    finally:
        for l in d.get_log("browser"):
            if l["level"] == "SEVERE":
                results["console_errors"].append({"vp": "desktop", "msg": l["message"]})
        d.quit()

    # Mobile 390x844 Check
    d = make_driver(390, 844, mobile=True)
    try:
        d.get(BASE_URL + "/")
        time.sleep(2.3)
        d.execute_script("""
            localStorage.setItem('oy6.onboarded', '1');
            const b = document.getElementById('oy6-ob-skip') || document.getElementById('oy6-ob-go');
            if (b) b.click();
            const p = window.OyPlanEngine.generatePlan({ examDate: new Date(Date.now() + 30*86400000).toISOString().slice(0,10), targetScore: 90, dailyMinutes: 45 });
            window.OyPlanEngine.save(p);
            location.hash = '#/plan';
        """)
        time.sleep(1.2)
        m_st = d.execute_script("""
            const hub = document.getElementById('oy97-hub');
            if (hub) hub.scrollIntoView({behavior:'instant'});
            return {
                hasHub: !!hub,
                overflowX: document.documentElement.scrollWidth > window.innerWidth + 2,
                bnavVisible: getComputedStyle(document.getElementById('oy8-bnav')).display === 'flex'
            };
        """)
        record("Mobile 390x844 5-Systems Hub + Bottom Nav + Zero Overflow", m_st["hasHub"] and not m_st["overflowX"] and m_st["bnavVisible"], json.dumps(m_st))
        d.save_screenshot(os.path.join(SHOT_DIR, "03_five_systems_mobile_390x844.png"))
    finally:
        for l in d.get_log("browser"):
            if l["level"] == "SEVERE":
                results["console_errors"].append({"vp": "mobile", "msg": l["message"]})
        d.quit()

    record("Zero Console Errors Across 5-Systems Suite", len(results["console_errors"]) == 0, json.dumps(results["console_errors"]))

finally:
    srv.terminate()

with open(os.path.join(OUT_DIR, "five_systems_report.json"), "w", encoding="utf-8") as f:
    json.dump(results, f, ensure_ascii=False, indent=2)

passed = sum(1 for c in results["checks"] if c["passed"])
print(f"\n=== FIVE SYSTEMS v9.7.0 SUMMARY: {passed}/{len(results['checks'])} passed ===", flush=True)
sys.exit(0 if passed == len(results["checks"]) else 1)
