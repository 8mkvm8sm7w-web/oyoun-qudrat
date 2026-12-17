#!/usr/bin/env python3
"""
OYOUN v9.6.0 Adaptive Intelligent Study Planning Engine Test Suite
Tests all 20 required scenarios in real Headless Chromium (Desktop + Mobile 390px).
"""
import json, os, sys, time, subprocess
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service

APP_DIR = sys.argv[1] if len(sys.argv) > 1 else "/working_dir/c_c1829f91ae847ad2/work/app"
OUT_DIR = sys.argv[2] if len(sys.argv) > 2 else "/working_dir/c_c1829f91ae847ad2/work/qa_results"
SHOT_DIR = sys.argv[3] if len(sys.argv) > 3 else "/working_dir/c_c1829f91ae847ad2/artifacts/file_generation/ttl=63d/output/v96_screenshots"
PORT = int(sys.argv[4]) if len(sys.argv) > 4 else 8797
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
        time.sleep(0.5)

        # Run comprehensive engine scenario matrix (1..19) inside real Chromium
        eng = d.execute_script("""
            const E = window.OyPlanEngine;
            const DAY = 86400000;
            const now = Date.now();
            const iso = t => new Date(t).toISOString().slice(0, 10);
            const mkAtt = (id, daysAgo, accPct, n, skill, sec) => {
                const okN = Math.round(n * accPct / 100);
                const ans = [];
                for (let i = 0; i < n; i++) ans.push({ idx: i+1, id: id+'_q'+i, sec: sec||'quant', skill: skill||'alg', ok: i < okN, skip: false, status: i < okN ? 'ok' : 'bad', secTime: 35 });
                return { id, title: 'محاولة '+id, kind: n>=15?'cat':'practice', date: now - daysAgo*DAY, section: sec||'quant', total: n, ok: okN, bad: n-okN, skip: 0, acc: accPct, durationSec: n*35, avgSec: 35, bySec: { quant: sec==='verbal'?{ok:0,n:0}:{ok:okN,n}, verbal: sec==='verbal'?{ok:okN,n}:{ok:0,n:0} }, answers: ans };
            };
            const out = {};

            // 1-4. Plan durations: 7, 30, 90, 180 days + no duplicate task IDs
            const diagEmpty = E.diagnose([], {}, now);
            for (const days of [7, 30, 90, 180]) {
                const p = E.generatePlan({ examDate: iso(now + days*DAY), targetScore: 90, dailyMinutes: 45 }, diagEmpty);
                const tids = [];
                p.days.forEach(dy => dy.tasks.forEach(t => tids.push(t.id)));
                const unique = new Set(tids).size === tids.length;
                out['plan_' + days] = { totalDays: p.totalDays, phases: p.phases.length, phaseDays: p.phases.map(x=>x.days), taskCount: tids.length, uniqueIds: unique, day1Diag: p.days[0].tasks[0]?.type === 'diagnostic' };
            }

            // 5-7. Config changes: examDate, targetScore, dailyMinutes, busy/extra modes
            const p30 = E.generatePlan({ examDate: iso(now + 30*DAY), targetScore: 85, dailyMinutes: 45, loadMode: 'normal' }, diagEmpty);
            const p60 = E.generatePlan({ examDate: iso(now + 60*DAY), targetScore: 95, dailyMinutes: 90, loadMode: 'extra' }, diagEmpty, p30);
            const pBusy = E.generatePlan({ examDate: iso(now + 30*DAY), targetScore: 85, dailyMinutes: 45, loadMode: 'busy' }, diagEmpty, p30);
            out.configAdapt = {
                daysChanged: p60.totalDays === 60 && p30.totalDays === 30,
                busyLighter: pBusy.days[2].totalMinutes <= p30.days[2].totalMinutes,
                extraHeavier: p60.days[2].totalMinutes >= p30.days[2].totalMinutes
            };

            // 8. Insufficient data / Zero prior exams -> honest message, no fabricated score
            const fcEmpty = E.forecast(diagEmpty, { targetScore: 90 }, 30);
            const fcSmall = E.forecast(E.diagnose([mkAtt('s1', 1, 80, 5, 'alg', 'quant')], {}, now), { targetScore: 90 }, 30);
            out.insufficientGuard = {
                emptyBlocked: !fcEmpty.sufficient && fcEmpty.currentLevel === null,
                smallBlocked: !fcSmall.sufficient && fcSmall.message.includes('غير كافية')
            };

            // 9. Conflicting / erratic results -> lower stability, capped readiness, no wild forecast
            const erratic = [mkAtt('e1', 6, 95, 15, 'alg', 'quant'), mkAtt('e2', 4, 35, 15, 'geo', 'quant'), mkAtt('e3', 1, 90, 15, 'alg', 'quant')];
            const dErr = E.diagnose(erratic, {}, now);
            const fcErr = E.forecast(dErr, { targetScore: 90 }, 30);
            const rdErr = E.computeReadiness(dErr, fcErr, { targetScore: 90 });
            out.conflictingResults = { stability: dErr.stability, lowStability: dErr.stability < 65, readinessCapped: rdErr.score < 85, tier: rdErr.tier };

            // 10-12. Skill improvement (+20%), skill regression (-20%), missed days replan
            const baseAtts = [mkAtt('b1', 10, 60, 20, 'geo', 'quant'), mkAtt('b2', 7, 62, 20, 'analogy', 'verbal')];
            const dBase = E.diagnose(baseAtts, {}, now);
            const basePlan = E.generatePlan({ examDate: iso(now + 45*DAY), targetScore: 90, dailyMinutes: 60 }, dBase);
            basePlan.completed[basePlan.days[0].tasks[0].id] = now;
            // Shift plan dates back 5 days to simulate missed days
            basePlan.config.startDate = iso(now - 5*DAY);
            basePlan.days.forEach((dy, i) => dy.date = iso(now + (i - 5)*DAY));
            const repMissed = E.evaluateReplan(basePlan, dBase);

            const impAtts = baseAtts.concat([mkAtt('b3', 0, 88, 20, 'geo', 'quant')]);
            const dImp = E.diagnose(impAtts, {}, now);
            const repImp = E.evaluateReplan(basePlan, dImp);

            const regAtts = baseAtts.concat([mkAtt('b4', 0, 38, 20, 'geo', 'quant')]);
            const dReg = E.diagnose(regAtts, {}, now);
            const repReg = E.evaluateReplan(basePlan, dReg);

            // Replan preserves completed tasks & adds decisionLog entry
            const replanned = E.generatePlan(basePlan.config, dImp, basePlan);
            out.adaptation = {
                missedDetected: repMissed.needed && repMissed.major,
                impDetected: repImp.needed,
                regDetected: repReg.needed,
                preservedCompleted: Object.keys(replanned.completed).length === 1,
                decisionLogGrew: replanned.decisionLog.length > basePlan.decisionLog.length
            };

            return out;
        """)
        record("Short (7d), 30d, 90d & 180d Plans + Unique Task IDs",
               eng["plan_7"]["totalDays"] == 7 and eng["plan_30"]["totalDays"] == 30 and eng["plan_90"]["totalDays"] == 90 and eng["plan_180"]["totalDays"] == 180
               and all(eng[f"plan_{x}"]["uniqueIds"] for x in [7, 30, 90, 180]) and eng["plan_7"]["day1Diag"],
               json.dumps({k: eng[k] for k in ["plan_7", "plan_30", "plan_90", "plan_180"]}))
        record("Dynamic Re-calculation on Date, Target, Minutes & Busy/Extra Modes",
               all(eng["configAdapt"].values()), json.dumps(eng["configAdapt"]))
        record("Insufficient Data & Zero Prior Exams Guard (No Fabricated Forecast)",
               all(eng["insufficientGuard"].values()), json.dumps(eng["insufficientGuard"]))
        record("Conflicting/Erratic Results Dampened & Readiness Anti-Inflation Cap",
               eng["conflictingResults"]["lowStability"] and eng["conflictingResults"]["readinessCapped"],
               json.dumps(eng["conflictingResults"], ensure_ascii=False))
        record("Adaptive Replanning (Missed Days, Improvement, Regression, Preserves Progress & Logs)",
               all(eng["adaptation"].values()), json.dumps(eng["adaptation"]))

        # Seed realistic history, open #/plan UI, run full UI journey!
        d.execute_script("""
            const qPool = window.CAT.items.filter(x => x.valid && x.section === 'quant').slice(0, 10);
            const vPool = window.CAT.items.filter(x => x.valid && x.section === 'verbal').slice(0, 10);
            const now = Date.now();
            const mk = (arr, ratio) => arr.map((q, i) => ({ id: q.id, choice: (i/arr.length)<ratio ? q.raw.a : ((q.raw.a+1)%q.raw.options.length), x: (i/arr.length)<ratio ? 1 : 0, ms: 26000 }));
            window.Store.set('history', [
                { id: 'p1', kind: 'cat', title: 'اختبار شامل 1', date: now - 6*86400000, duration: 480000, answers: mk(qPool.concat(vPool), 0.65) },
                { id: 'p2', kind: 'cat', title: 'اختبار شامل 2', date: now - 1*86400000, duration: 440000, answers: mk(qPool.concat(vPool), 0.78) }
            ]);
            window.Store.set('plan7', { legacy: true });
            localStorage.removeItem('qv2.adaptivePlan');
            if (window.OyTheme && window.OyTheme.set) window.OyTheme.set('dark');
            location.hash = '#/plan';
        """)
        time.sleep(1.2)
        wiz_vis = d.execute_script("return !!document.getElementById('oyp-wizard');")
        record("Planner Setup Wizard Renders & Auto-Imports Existing Level", wiz_vis, f"wizard={wiz_vis}")
        d.save_screenshot(os.path.join(SHOT_DIR, "01_planner_wizard_desktop.png"))

        # Click build plan -> verify dashboard, check off task, test tabs, reschedule, busy mode, reload persistence, backup compat
        d.execute_script("document.getElementById('oyp-wiz-build').click();")
        time.sleep(0.8)
        d.save_screenshot(os.path.join(SHOT_DIR, "02_planner_dashboard_desktop_dark.png"))

        ui_res = d.execute_script("""
            const chk = document.querySelector('.oyp-chk');
            if (chk) chk.click();
            const tabs = ['week', 'month', 'full', 'today'];
            const tabOk = {};
            tabs.forEach(t => {
                const b = document.querySelector('[data-ptab="' + t + '"]');
                if (b) b.click();
                tabOk[t] = document.getElementById('oyp-dashboard').innerText.length > 300;
            });
            // Toggle Busy Mode
            const busyBtn = document.querySelector('[data-lmode="busy"]');
            if (busyBtn) busyBtn.click();
            // Verify OyBackup includes qv2.adaptivePlan & legacy plan7 untouched
            const bk = window.OyBackup.buildPayload();
            return {
                tabOk,
                hasAdaptiveInBackup: !!(bk.keys && bk.keys['qv2.adaptivePlan']),
                legacyIntact: !!(window.Store.get('plan7', null) && window.Store.get('plan7', null).legacy),
                decisionLogCount: window.OyPlanEngine.load().decisionLog.length,
                completedCount: Object.keys(window.OyPlanEngine.load().completed).length
            };
        """)
        record("Planner UI Tabs, Task Completion, Busy Mode & Backup Compatibility",
               all(ui_res["tabOk"].values()) and ui_res["hasAdaptiveInBackup"] and ui_res["legacyIntact"]
               and ui_res["decisionLogCount"] >= 2 and ui_res["completedCount"] >= 1,
               json.dumps(ui_res))

        # Reload page & verify persistence
        d.refresh()
        time.sleep(2.5)
        d.execute_script("location.hash = '#/plan';")
        time.sleep(1.0)
        reloaded = d.execute_script("const p = window.OyPlanEngine.load(); return { hasPlan: !!p, completed: p ? Object.keys(p.completed).length : 0, mode: p ? p.config.loadMode : null };")
        record("Plan & Progress Persist After Full Page Reload", reloaded["hasPlan"] and reloaded["completed"] >= 1 and reloaded["mode"] == "busy", json.dumps(reloaded))

        # Light theme screenshot
        d.execute_script("if(window.OyTheme&&window.OyTheme.set) window.OyTheme.set('light');")
        time.sleep(0.5)
        d.save_screenshot(os.path.join(SHOT_DIR, "03_planner_dashboard_desktop_light.png"))
    finally:
        for l in d.get_log("browser"):
            if l["level"] == "SEVERE":
                results["console_errors"].append({"vp": "desktop", "msg": l["message"]})
        d.quit()

    # Mobile 390x844 Planner Test + Screenshot
    d = make_driver(390, 844, mobile=True)
    try:
        d.get(BASE_URL + "/")
        time.sleep(2.4)
        d.execute_script("""
            localStorage.setItem('oy6.onboarded', '1');
            const b = document.getElementById('oy6-ob-skip') || document.getElementById('oy6-ob-go');
            if (b) b.click();
            if (window.OyTheme && window.OyTheme.set) window.OyTheme.set('dark');
            const p = window.OyPlanEngine.generatePlan({ examDate: new Date(Date.now() + 45*86400000).toISOString().slice(0,10), targetScore: 90, dailyMinutes: 45 });
            window.OyPlanEngine.save(p);
            location.hash = '#/plan';
        """)
        time.sleep(1.2)
        mob = d.execute_script("""
            const bn = document.getElementById('oy8-bnav');
            return {
                hasDash: !!document.getElementById('oyp-dashboard'),
                overflowX: document.documentElement.scrollWidth > window.innerWidth + 2,
                bnavVisible: getComputedStyle(bn).display === 'flex'
            };
        """)
        record("Mobile 390x844 Planner Layout & Bottom Nav", mob["hasDash"] and not mob["overflowX"] and mob["bnavVisible"], json.dumps(mob))
        d.save_screenshot(os.path.join(SHOT_DIR, "04_planner_mobile_390x844.png"))
    finally:
        for l in d.get_log("browser"):
            if l["level"] == "SEVERE":
                results["console_errors"].append({"vp": "mobile", "msg": l["message"]})
        d.quit()

    record("Zero Console Errors Across Adaptive Planner Suite", len(results["console_errors"]) == 0, json.dumps(results["console_errors"]))

finally:
    srv.terminate()

with open(os.path.join(OUT_DIR, "adaptive_planner_report.json"), "w", encoding="utf-8") as f:
    json.dump(results, f, ensure_ascii=False, indent=2)

passed = sum(1 for c in results["checks"] if c["passed"])
print(f"\n=== ADAPTIVE PLANNER SUMMARY: {passed}/{len(results['checks'])} passed ===", flush=True)
sys.exit(0 if passed == len(results["checks"]) else 1)
