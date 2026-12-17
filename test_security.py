#!/usr/bin/env python3
"""
OYOUN Phase 4 Repeatable Security Audit & Untrusted Input Test Suite
Tests XSS, URL parameter injection, image URL scheme guards, backup/restore
sanitization, and prototype pollution in real Headless Chromium.
"""
import base64, json, os, sys, time, subprocess, urllib.parse
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service

APP_DIR = sys.argv[1] if len(sys.argv) > 1 else "/working_dir/c_c1829f91ae847ad2/work/app"
OUT_DIR = sys.argv[2] if len(sys.argv) > 2 else "/working_dir/c_c1829f91ae847ad2/work/qa_results"
PORT = int(sys.argv[3]) if len(sys.argv) > 3 else 8775
os.makedirs(OUT_DIR, exist_ok=True)
BASE_URL = f"http://oyoun.test:{PORT}"

results = {"checks": []}
def record(name, passed, detail=""):
    results["checks"].append({"name": name, "passed": bool(passed), "detail": str(detail)})
    print(f"[{'PASS' if passed else 'FAIL'}] {name}: {detail}", flush=True)

srv = subprocess.Popen(
    ["python3", "-m", "http.server", str(PORT), "--bind", "127.0.0.1"],
    cwd=APP_DIR, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL
)
time.sleep(1.0)

opts = Options()
opts.binary_location = "/usr/bin/chromium"
opts.add_argument("--headless=new")
opts.add_argument("--no-sandbox")
opts.add_argument("--disable-dev-shm-usage")
opts.add_argument("--disable-gpu")
opts.add_argument("--window-size=1280,900")
opts.add_argument("--host-resolver-rules=MAP oyoun.test 127.0.0.1")
opts.add_argument(f"--unsafely-treat-insecure-origin-as-secure={BASE_URL}")
driver = webdriver.Chrome(service=Service("/usr/bin/chromedriver"), options=opts)
driver.set_script_timeout(15)

try:
    driver.get(BASE_URL + "/")
    time.sleep(2.8)

    # 1. Image URL scheme guard check
    img_guard = driver.execute_script("""
        const f = window.oyIsSafeImgUrl;
        if (!f) return {ok: false, reason: 'missing oyIsSafeImgUrl'};
        const cases = [
            ['javascript:alert(1)', false],
            ['JAVASCRIPT:alert(1)', false],
            ['data:text/html,<script>alert(1)</script>', false],
            ['data:image/svg+xml,<svg onload=alert(1)>', false],
            ['//evil.example/x.png', false],
            ['data:image/webp;base64,UklGRg==', true],
            ['data:image/png;base64,iVBORw==', true],
            ['icon-192.png', true],
            ['https://example.com/a.png', true]
        ];
        const res = cases.map(([u, exp]) => ({u, exp, got: !!f(u), ok: !!f(u) === exp}));
        return {ok: res.every(r => r.ok), res};
    """)
    record("Image URL Scheme Guard (oyIsSafeImgUrl)", img_guard["ok"], json.dumps([r for r in img_guard.get("res", []) if not r["ok"]]))

    # 2. Prototype pollution & bad key rejection in importCode & OyBackup.parse
    proto_res = driver.execute_script("""
        const payload = {
            v: 1, id: 'OYN-TEST', name: '<img src=x onerror=window.__xss=1>',
            keys: {
                '__proto__': '{"polluted":true}',
                'constructor': 'bad',
                'qv2.keys': '{}',
                'arbitrary.key': 'bad',
                'qv2.studentName': JSON.stringify('<img src=x onerror=window.__xss=1>')
            }
        };
        const code = 'OYN1:' + btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
        const r = window.OySync.importCode(code, false);
        return {
            ok: r.ok && !Object.prototype.polluted && localStorage.getItem('arbitrary.key') === null && localStorage.getItem('qv2.keys') === null,
            r, polluted: !!Object.prototype.polluted, arb: localStorage.getItem('arbitrary.key')
        };
    """)
    record("Backup Import Rejects __proto__ / Arbitrary Keys", proto_res["ok"], json.dumps(proto_res))

    # 3. Untrusted localStorage / restored backup XSS test across Home, #/more, #/dashboard, #/settings
    xss_payload = '"><img src=x onerror="window.__oy_xss_fired=(window.__oy_xss_fired||0)+1">'
    driver.execute_script("""
        window.__oy_xss_fired = 0;
        const p = arguments[0];
        localStorage.setItem('oy6.onboarded', '1');
        localStorage.setItem('qv2.studentName', JSON.stringify(p));
        localStorage.setItem('qv2.accountId', JSON.stringify(p));
        localStorage.setItem('qv2.userPrefs', JSON.stringify({
            dailyGoal: p, weeklyGoal: p, examDate: p, studyTrack: 'foundation'
        }));
        localStorage.setItem('oy6.profile', JSON.stringify({
            name: p, track: p, dailyGoalQ: p, weeklyGoalDays: p, targetScore: p, examDate: p
        }));
        localStorage.setItem('qv2.history', JSON.stringify([{
            id: p, kind: 'practice', title: p, date: Date.now(), duration: 1000,
            score: p, answers: [{id: 'q_0', choice: 0, x: 1, ms: 500}]
        }]));
    """, xss_payload)

    fired_routes = {}
    for route in ["#/", "#/more", "#/dashboard", "#/settings", "#/student-dashboard", "#/errors"]:
        driver.execute_script("window.__oy_xss_fired = 0; location.hash = arguments[0];", route)
        time.sleep(1.0)
        cnt = driver.execute_script("return window.__oy_xss_fired || 0;")
        fired_routes[route] = cnt
    total_xss = sum(fired_routes.values())
    record("Zero XSS from Untrusted localStorage/Backup Across All Routes", total_xss == 0, json.dumps(fired_routes))

    # 4. Untrusted ?oyc= challenge URL XSS test
    mal_oyc = {
        "v": 1,
        "ids": ["q_0", "<img src=x onerror=window.__oy_xss_oyc=1>"],
        "sender": {
            "name": "<img src=x onerror=window.__oy_xss_oyc=1>",
            "score": "<img src=x onerror=window.__oy_xss_oyc=1>",
            "time": "<img src=x onerror=window.__oy_xss_oyc=1>"
        }
    }
    oyc_b64 = base64.b64encode(json.dumps(mal_oyc).encode()).decode()
    driver.get(BASE_URL + "/?oyc=" + urllib.parse.quote(oyc_b64) + "#/student-challenge")
    time.sleep(2.5)
    oyc_xss = driver.execute_script("return window.__oy_xss_oyc || 0;")
    record("Zero XSS from Untrusted ?oyc= Challenge URL", oyc_xss == 0, f"oyc_xss_fired={oyc_xss}")

finally:
    driver.quit()
    srv.terminate()

with open(os.path.join(OUT_DIR, "security_report.json"), "w", encoding="utf-8") as f:
    json.dump(results, f, ensure_ascii=False, indent=2)

passed = sum(1 for c in results["checks"] if c["passed"])
print(f"\n=== SECURITY SUMMARY: {passed}/{len(results['checks'])} passed ===", flush=True)
sys.exit(0 if passed == len(results["checks"]) else 1)
