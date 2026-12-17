#!/usr/bin/env python3
"""
OYOUN v9.5.0 Next-Gen Results, SVG Charts, Dashboard & Achievements Test Suite
Tests empty data, single attempt, multi-attempt trends, two-attempt comparison,
all chart types & tabs, quarantine exclusion, dark/light, and 4 mobile viewports.
"""
import json, os, sys, time, subprocess
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service

APP_DIR = sys.argv[1] if len(sys.argv) > 1 else "/working_dir/c_c1829f91ae847ad2/work/app"
OUT_DIR = sys.argv[2] if len(sys.argv) > 2 else "/working_dir/c_c1829f91ae847ad2/work/qa_results"
SHOT_DIR = sys.argv[3] if len(sys.argv) > 3 else "/working_dir/c_c1829f91ae847ad2/artifacts/file_generation/ttl=63d/output/v95_screenshots"
PORT = int(sys.argv[4]) if len(sys.argv) > 4 else 8796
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

def seed_attempts(d):
    d.execute_script("""
        localStorage.setItem('oy6.onboarded', '1'); const ob=document.getElementById('oy6-ob-skip')||document.getElementById('oy6-ob-go'); if(ob) ob.click();
        const qPool = window.CAT.items.filter(x => x.valid && x.section === 'quant').slice(0, 8);
        const vPool = window.CAT.items.filter(x => x.valid && x.section === 'verbal').slice(0, 6);
        const now = Date.now();
        const mkAns = (arr, rightRatio, baseMs) => arr.map((q, i) => {
            const ok = (i / arr.length) < rightRatio;
            return { id: q.id, choice: ok ? q.raw.a : ((q.raw.a + 1) % q.raw.options.length), x: ok ? 1 : 0, ms: baseMs + (i % 4) * 9000 };
        });
        const hist = [
            { id: 'att-1', kind: 'practice', title: 'اختبار كمي + لفظي #1', date: now - 5*86400000, duration: 420000, answers: mkAns(qPool.slice(0,5).concat(vPool.slice(0,5)), 0.6, 28000) },
            { id: 'att-2', kind: 'practice', title: 'اختبار كمي + لفظي #2', date: now - 2*86400000, duration: 380000, answers: mkAns(qPool.slice(0,6).concat(vPool.slice(0,4)), 0.7, 24000) },
            { id: 'att-3', kind: 'practice', title: 'اختبار شامل (كمي + لفظي)', date: now - 3600000, duration: 350000, answers: mkAns(qPool.slice(0,6).concat(vPool.slice(0,6)), 0.83, 21000) }
        ];
        window.Store.set('history', hist);
        if (window.OyTheme && window.OyTheme.set) window.OyTheme.set('dark');
    """)

try:
    # === DESKTOP TESTS ===
    d = make_driver(1280, 900, mobile=False)
    try:
        d.get(BASE_URL + "/")
        time.sleep(2.5)
        d.execute_script("localStorage.setItem('oy6.onboarded', '1'); const ob=document.getElementById('oy6-ob-skip')||document.getElementById('oy6-ob-go'); if(ob) ob.click();")

        # 1. Empty Data Safety
        d.execute_script("location.hash = '#/dashboard';")
        time.sleep(1.2)
        empty_st = d.execute_script("""
            const txt = (document.getElementById('app')||document.body).innerText;
            const achs = window.OyAnalytics.computeAchievements();
            return {
                hasNaN: txt.includes('NaN') || txt.includes('undefined'),
                earnedZero: achs.filter(a => a.earned).length === 0,
                hasCal: !!document.querySelector('.oy95-cal30'),
                hasNoDataMsg: txt.includes('محاولتين') || txt.includes('لا يوجد بعد')
            };
        """)
        record("Empty Data Safety (Zero NaN/undefined, 0 Fake Achievements)", not empty_st["hasNaN"] and empty_st["earnedZero"] and empty_st["hasCal"], json.dumps(empty_st))

        # 2. Quarantine strictness inside OyAnalytics
        q_excl = d.execute_script("""
            const qBadId = window.OYOUN_QUARANTINE.ids[0];
            const norm = window.OyAnalytics.normalizeAttempt({
                id: 'q-test', title: 'test', date: Date.now(),
                answers: [{ id: qBadId, choice: 0, x: 1, ms: 1000 }]
            });
            return { normIsNull: norm === null, qBadId };
        """)
        record("OyAnalytics Strictly Excludes Quarantined Questions", q_excl["normIsNull"], json.dumps(q_excl))

        # 3. Multi-Attempt Results Screen & All 4 Distribution Tabs + Heatmap + Time Bars + Comparator
        seed_attempts(d)
        d.execute_script("location.hash = '#/result/att-3';")
        time.sleep(1.3)
        res_st = d.execute_script("""
            const root = document.querySelector('#app .oyr-er');
            const tabs = Array.from(root.querySelectorAll('[data-oy95-dt]'));
            const tabResults = {};
            tabs.forEach(t => {
                t.click();
                const k = t.getAttribute('data-oy95-dt');
                const body = root.querySelector('[data-oy95-dist-body]');
                tabResults[k] = body && body.innerHTML.length > 80;
            });
            if (tabs[0]) tabs[0].click();
            return {
                tabResults,
                hasHeatmap: !!root.querySelector('.oy95-heatmap'),
                hasTimeBars: !!root.querySelector('#er-time svg.oy95-svg'),
                hasCompareSec: !!root.querySelector('#er-compare'),
                hasComparator: !!root.querySelector('#oy95-res-cmp [data-cmp-out] .oy95-kpi-row'),
                hasPrintHdr: !!root.querySelector('.oy95-print-hdr'),
                hasNaN: root.innerText.includes('NaN') || root.innerText.includes('undefined')
            };
        """)
        record("Results Screen: All 4 Chart Tabs, Heatmap, Time Chart, Comparator & Print Header",
               all(res_st["tabResults"].values()) and res_st["hasHeatmap"] and res_st["hasTimeBars"]
               and res_st["hasCompareSec"] and res_st["hasComparator"] and res_st["hasPrintHdr"] and not res_st["hasNaN"],
               json.dumps(res_st))
        d.save_screenshot(os.path.join(SHOT_DIR, "AFTER_desktop_result_dark.png"))

        # Scroll down to capture comparison & charts section too
        d.execute_script("const c = document.getElementById('er-compare'); if(c) c.scrollIntoView({behavior:'instant'});")
        time.sleep(0.3)
        d.save_screenshot(os.path.join(SHOT_DIR, "AFTER_desktop_result_compare.png"))

        # 4. Dashboard: Resume, Quant vs Verbal Dual Trend, Comparator, 30-Day Cal, Achievements
        d.execute_script("location.hash = '#/dashboard';")
        time.sleep(1.3)
        dash_st = d.execute_script("""
            const p = document.querySelector('#app .oy8-page');
            const achs = window.OyAnalytics.computeAchievements();
            return {
                hasResume: p.innerText.includes('أكمل من حيث توقفت'),
                hasDualTrend: p.querySelectorAll('.oy95-panel svg.oy95-svg path').length >= 2,
                hasComparator: !!p.querySelector('#oy95-dash-cmp [data-cmp-out] .oy95-kpi-row'),
                calDays: p.querySelectorAll('.oy95-cal-day').length,
                achCards: p.querySelectorAll('.oy95-ach-card').length,
                earnedCount: achs.filter(a => a.earned).length,
                hasNaN: p.innerText.includes('NaN') || p.innerText.includes('undefined')
            };
        """)
        record("Dashboard: Quick Resume, Quant/Verbal Trends, Comparator, 30-Day Cal & Achievements",
               dash_st["hasResume"] and dash_st["hasDualTrend"] and dash_st["hasComparator"]
               and dash_st["calDays"] == 30 and dash_st["achCards"] == 6 and dash_st["earnedCount"] >= 2 and not dash_st["hasNaN"],
               json.dumps(dash_st))
        d.save_screenshot(os.path.join(SHOT_DIR, "AFTER_desktop_dashboard_dark.png"))

        # 5. Mistake Notebook Analytics (No FSRS mutation)
        d.execute_script("location.hash = '#/errors';")
        time.sleep(1.2)
        err_st = d.execute_script("""
            const box = document.getElementById('oy95-err-analytics');
            return { hasChart: !!(box && box.querySelectorAll('.oy95-hbar-row').length > 0), histLenStill3: window.Store.history().length === 3 };
        """)
        record("Mistake Notebook Skill Error Chart & Zero Fake Attempts", err_st["hasChart"] and err_st["histLenStill3"], json.dumps(err_st))

        # 6. Light Theme Adaptation on Results
        d.execute_script("if(window.OyTheme&&window.OyTheme.set) window.OyTheme.set('light'); location.hash = '#/result/att-3';")
        time.sleep(1.0)
        d.save_screenshot(os.path.join(SHOT_DIR, "AFTER_desktop_result_light.png"))
        record("Light Theme Adaptation on Results Screen", d.execute_script("return document.documentElement.getAttribute('data-theme') === 'light';"), "theme=light")
    finally:
        for l in d.get_log("browser"):
            if l["level"] == "SEVERE":
                results["console_errors"].append({"vp": "desktop", "msg": l["message"]})
        d.quit()

    # === 4 MOBILE VIEWPORTS ON RESULTS & DASHBOARD ===
    for w, h in [(360, 800), (375, 812), (390, 844), (430, 932)]:
        d = make_driver(w, h, mobile=True)
        try:
            d.get(BASE_URL + "/")
            time.sleep(2.3)
            seed_attempts(d)
            d.execute_script("location.hash = '#/result/att-3';")
            time.sleep(1.2)
            m_res = d.execute_script("""
                const bn = document.getElementById('oy8-bnav');
                return {
                    overflowX: document.documentElement.scrollWidth > window.innerWidth + 2,
                    bnavVisible: getComputedStyle(bn).display === 'flex',
                    hasCompare: !!document.getElementById('er-compare')
                };
            """)
            if w == 390 and h == 844:
                d.save_screenshot(os.path.join(SHOT_DIR, "AFTER_mobile_result_390x844.png"))
            d.execute_script("location.hash = '#/dashboard';")
            time.sleep(1.2)
            m_dash = d.execute_script("""
                const bn = document.getElementById('oy8-bnav');
                return {
                    overflowX: document.documentElement.scrollWidth > window.innerWidth + 2,
                    bnavVisible: getComputedStyle(bn).display === 'flex',
                    hasAch: !!document.querySelector('.oy95-ach-grid')
                };
            """)
            if w == 390 and h == 844:
                d.save_screenshot(os.path.join(SHOT_DIR, "AFTER_mobile_dashboard_390x844.png"))
            ok = (not m_res["overflowX"] and m_res["bnavVisible"] and m_res["hasCompare"]
                  and not m_dash["overflowX"] and m_dash["bnavVisible"] and m_dash["hasAch"])
            record(f"Mobile {w}x{h} Results & Dashboard + Bottom Nav", ok, json.dumps({"res": m_res, "dash": m_dash}))
        finally:
            for l in d.get_log("browser"):
                if l["level"] == "SEVERE":
                    results["console_errors"].append({"vp": f"{w}x{h}", "msg": l["message"]})
            d.quit()

    record("Zero Console Errors Across All v9.5.0 Analytics Tests", len(results["console_errors"]) == 0, json.dumps(results["console_errors"]))

finally:
    srv.terminate()

with open(os.path.join(OUT_DIR, "analytics_v95_report.json"), "w", encoding="utf-8") as f:
    json.dump(results, f, ensure_ascii=False, indent=2)

passed = sum(1 for c in results["checks"] if c["passed"])
print(f"\n=== ANALYTICS v9.5.0 SUMMARY: {passed}/{len(results['checks'])} passed ===", flush=True)
sys.exit(0 if passed == len(results["checks"]) else 1)
