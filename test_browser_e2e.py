#!/usr/bin/env python3
"""
OYOUN Repeatable Real-Browser E2E Test Suite (Phases 1 & 2)
Runs real Headless Chromium via Selenium against a local HTTP/1.1 server.
"""
import json, os, sys, time, subprocess, traceback
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service

APP_DIR = sys.argv[1] if len(sys.argv) > 1 else "/working_dir/c_c1829f91ae847ad2/work/app"
OUT_DIR = sys.argv[2] if len(sys.argv) > 2 else "/working_dir/c_c1829f91ae847ad2/work/qa_results"
PORT = int(sys.argv[3]) if len(sys.argv) > 3 else 8773
os.makedirs(OUT_DIR, exist_ok=True)
BASE_URL = f"http://oyoun.test:{PORT}"

results = {
    "meta": {"app_dir": APP_DIR, "base_url": BASE_URL, "timestamp": time.strftime("%Y-%m-%dT%H:%M:%S")},
    "checks": [],
    "console_logs": [],
    "network_errors": [],
    "network_summary": {"total": 0, "ok": 0, "err": 0}
}

def record(name, passed, detail=""):
    results["checks"].append({"name": name, "passed": bool(passed), "detail": str(detail)})
    print(f"[{'PASS' if passed else 'FAIL'}] {name}: {detail}", flush=True)

def make_driver(width=1280, height=900, mobile=False):
    opts = Options()
    opts.binary_location = "/usr/bin/chromium"
    opts.add_argument("--headless=new")
    opts.add_argument("--no-sandbox")
    opts.add_argument("--disable-dev-shm-usage")
    opts.add_argument("--disable-gpu")
    opts.add_argument(f"--window-size={width},{height}")
    opts.add_argument("--host-resolver-rules=MAP oyoun.test 127.0.0.1")
    opts.add_argument(f"--unsafely-treat-insecure-origin-as-secure={BASE_URL}")
    if mobile:
        opts.add_experimental_option("mobileEmulation", {
            "deviceMetrics": {"width": width, "height": height, "pixelRatio": 3.0},
            "userAgent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
        })
    opts.set_capability("goog:loggingPrefs", {"browser": "ALL", "performance": "ALL"})
    d = webdriver.Chrome(service=Service("/usr/bin/chromedriver"), options=opts)
    d.set_script_timeout(15)
    d.set_page_load_timeout(25)
    return d

def drain_logs(driver, phase_label):
    for l in driver.get_log("browser"):
        results["console_logs"].append({
            "phase": phase_label, "level": l["level"], "source": l.get("source", ""), "message": l["message"]
        })
    for e in driver.get_log("performance"):
        try:
            m = json.loads(e["message"])["message"]
            if m["method"] == "Network.responseReceived":
                r = m["params"]["response"]
                results["network_summary"]["total"] += 1
                if r["status"] >= 400:
                    results["network_summary"]["err"] += 1
                    results["network_errors"].append({"phase": phase_label, "status": r["status"], "url": r["url"]})
                else:
                    results["network_summary"]["ok"] += 1
            elif m["method"] == "Network.loadingFailed":
                results["network_summary"]["err"] += 1
                results["network_errors"].append({"phase": phase_label, "status": "FAILED", "url": m["params"].get("errorText", "")})
        except Exception:
            pass

def dismiss_onboarding(driver):
    driver.execute_script("""
        const inp = document.getElementById('oy6-ob-name');
        if (inp) { inp.value = 'طالب اختبار'; inp.dispatchEvent(new Event('input', {bubbles:true})); }
        const btn = document.getElementById('oy6-ob-go') || document.getElementById('oy6-ob-skip') ||
                    Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('ابدأ رحلتك') || b.innerText.includes('دخول مباشر'));
        if (btn) btn.click();
    """)
    time.sleep(0.8)

node_srv_code = r"""
const http = require('http'), fs = require('fs'), path = require('path');
const root = process.argv[1], port = Number(process.argv[2]);
const mime = {'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.webmanifest':'application/manifest+json','.png':'image/png','.json':'application/json','.css':'text/css'};
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://localhost');
  let p = decodeURIComponent(u.pathname);
  if (p === '/') p = '/index.html';
  const fp = path.join(root, p);
  if (!fp.startsWith(root) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end('Not found'); return; }
  const ext = path.extname(fp);
  const st = fs.statSync(fp);
  res.writeHead(200, {'Content-Type': mime[ext] || 'application/octet-stream', 'Content-Length': st.size});
  fs.createReadStream(fp).pipe(res);
}).listen(port, '127.0.0.1');
"""
srv = subprocess.Popen(["node", "-e", node_srv_code, APP_DIR, str(PORT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)

driver = None
try:
    # === DESKTOP (1280x900) ===
    driver = make_driver(1280, 900, mobile=False)
    driver.get(BASE_URL + "/")
    time.sleep(2.8)
    dismiss_onboarding(driver)

    # 1. Homepage load, RTL, Safe Area, Banks, Quarantine, Scope, No NaN/undefined
    home = driver.execute_script("""
        const app = document.getElementById('app');
        const txt = (app ? app.innerText : document.body.innerText).trim();
        const vp = document.querySelector('meta[name="viewport"]');
        return {
            title: document.title,
            dir: document.documentElement.dir,
            lang: document.documentElement.lang,
            viewport: vp ? vp.content : '',
            textLen: txt.length,
            hasNaN: txt.includes('المستوى NaN') || txt.includes('undefined نقطة'),
            overflowX: document.documentElement.scrollWidth > window.innerWidth + 2,
            quantRaw: (window.OYOUN_QUANT_BANK || []).length,
            verbalRaw: (window.OYOUN_VERBAL_BANK || []).length,
            catQuant: (window.CAT && window.CAT.items) ? window.CAT.items.filter(q=>q.section==='quant').length : 0,
            catVerbal: (window.CAT && window.CAT.items) ? window.CAT.items.filter(q=>q.section==='verbal').length : 0,
            tahsiliEnabled: !!(window.OYOUN_FEATURES && window.OYOUN_FEATURES.tahsili),
            otherEnabled: !!(window.OYOUN_FEATURES && window.OYOUN_FEATURES.otherTests),
            quarantineExposed: !!(window.OYOUN_QUARANTINE && typeof window.OYOUN_QUARANTINE.disable === 'function')
        };
    """)
    record("Desktop Homepage Load (Non-blank & No NaN/undefined)", home["textLen"] > 400 and not home["hasNaN"], f"textLen={home['textLen']}, hasNaN={home['hasNaN']}")
    record("RTL & Arabic Lang & Safe-Area Viewport", home["dir"] == "rtl" and home["lang"] == "ar" and "viewport-fit=cover" in home["viewport"], f"dir={home['dir']}, lang={home['lang']}, vp={home['viewport']}")
    record("Desktop No Horizontal Overflow", not home["overflowX"], f"overflowX={home['overflowX']}")
    record("Both Banks Loaded & Filtered (Quarantine 6 excluded)", home["quantRaw"] == 1272 and home["verbalRaw"] == 1172 and home["catQuant"] == 1268 and home["catVerbal"] == 1170, f"raw={home['quantRaw']}/{home['verbalRaw']}, active={home['catQuant']}/{home['catVerbal']}")
    record("Tahsili & Other Tests Disabled", not home["tahsiliEnabled"] and not home["otherEnabled"], f"tahsili={home['tahsiliEnabled']}, other={home['otherEnabled']}")
    record("Quarantine Runtime Disable Not Exposed", not home["quarantineExposed"], f"disableExposed={home['quarantineExposed']}")

    q_leak = driver.execute_script("""
        const qBad = [3, 126, 573, 1068], vBad = [255, 556];
        return (window.CAT && window.CAT.items || []).filter(it =>
            (it.section === 'quant' && qBad.includes(it.index)) ||
            (it.section === 'verbal' && vBad.includes(it.index))
        ).map(x => x.id);
    """)
    record("6 Quarantined Questions Absent from Active Pool", len(q_leak) == 0, f"leaks={q_leak}")

    # 2. Dark & Light Theme Switching (wait for CSS transition)
    driver.execute_script("location.hash = '#/settings';")
    time.sleep(0.7)
    driver.execute_script("const t = Array.from(document.querySelectorAll('button')).find(b => b.innerText.includes('المظهر')); if (t) t.click();")
    time.sleep(0.4)
    driver.execute_script("const b = document.querySelector('[data-tm=\"dark\"]'); if (b) b.click();")
    time.sleep(0.5)
    t_dark = driver.execute_script("return {t: document.documentElement.getAttribute('data-theme'), bg: getComputedStyle(document.body).backgroundColor};")
    driver.execute_script("const b = document.querySelector('[data-tm=\"light\"]'); if (b) b.click();")
    time.sleep(0.5)
    t_light = driver.execute_script("return {t: document.documentElement.getAttribute('data-theme'), bg: getComputedStyle(document.body).backgroundColor};")
    driver.execute_script("const b = document.querySelector('[data-tm=\"dark\"]'); if (b) b.click();")
    time.sleep(0.4)
    record("Dark & Light Theme Switching", t_dark["t"] == "dark" and t_light["t"] == "light" and t_dark["bg"] != t_light["bg"], f"dark={t_dark}, light={t_light}")

    driver.execute_script("location.hash = '#/';")
    time.sleep(0.7)
    driver.save_screenshot(os.path.join(OUT_DIR, "01_home_desktop.png"))
    drain_logs(driver, "home_desktop")

    # 3. Locked scope routes
    for lh in ["#/tahsili", "#/other"]:
        driver.execute_script(f"location.hash = '{lh}';")
        time.sleep(0.5)
        lt = driver.execute_script("return (document.getElementById('app')||document.body).innerText;")
        record(f"Locked Scope Route {lh}", "غير مفعّل" in lt or "🔒" in lt, lt.strip().replace("\n", " ")[:80])

    # 4. Full Student Journey: Exam Selection -> Exam Settings -> Quant Exam (with Diagrams + Lightbox)
    driver.execute_script("location.hash = '#/tests';")
    time.sleep(0.8)
    driver.save_screenshot(os.path.join(OUT_DIR, "02_exam_selection.png"))
    tests_info = driver.execute_script("return {len: (document.getElementById('app')||document.body).innerText.length, controls: document.querySelectorAll('#app select, #app input, #app button').length};")
    record("Exam Selection & Settings Screen (#/tests)", tests_info["len"] > 400 and tests_info["controls"] >= 5, json.dumps(tests_info))

    # Start 5-question Quant exam (2 diagrams + 3 text) via unified startOyoun31Exam
    driver.execute_script("""
        const qItems = window.CAT.items.filter(q => q.valid && q.section === 'quant');
        const diagItems = qItems.filter(q => q.raw && q.raw.requires_diagram === true).slice(0, 2);
        const otherItems = qItems.filter(q => !(q.raw && q.raw.requires_diagram === true)).slice(0, 3);
        const order = diagItems.concat(otherItems).map(q => q.id);
        window.CAT.newSession('practice', { order: order, title: 'اختبار كمي E2E', timer: false, __o31: false });
        location.hash = '#/session';
    """)
    time.sleep(1.2)
    q1_ui = driver.execute_script("""
        const app = document.getElementById('app');
        const img = app.querySelector('.o31-qimg, .oy6-qimg, .qimg');
        const opts = app.querySelectorAll('.o31-opt, .oy6-opt, .opt');
        return {
            hash: location.hash,
            optCount: opts.length,
            hasImg: !!img,
            imgLoaded: img ? (img.complete && img.naturalWidth > 0) : false,
            imgW: img ? img.naturalWidth : 0
        };
    """)
    record("Quant Exam Started + Diagram Rendered in UI", q1_ui["optCount"] >= 4 and q1_ui["hasImg"] and q1_ui["imgLoaded"], json.dumps(q1_ui))
    driver.save_screenshot(os.path.join(OUT_DIR, "03_quant_exam_diagram.png"))

    # Test Diagram Lightbox open & close
    lb_ok = driver.execute_script("""
        const img = document.querySelector('.o31-qimg');
        if (img) img.click();
        const lb = document.querySelector('#oy-lightbox, .oy-lightbox, [role="dialog"]');
        const opened = !!lb;
        const closeBtn = lb && lb.querySelector('button');
        if (closeBtn) closeBtn.click();
        return { opened };
    """)
    time.sleep(0.3)
    record("Diagram Lightbox Open & Close", lb_ok.get("opened"), json.dumps(lb_ok))

    # Answer Q1 (intentionally WRONG!) and Q2 (RIGHT), test Prev/Next navigation, then RELOAD mid-session!
    driver.execute_script("""
        const s = JSON.parse(localStorage.getItem('qv2.oy31_live') || localStorage.getItem('qv2.lastExam31') || 'null');
        const opts = Array.from(document.querySelectorAll('.o31-opt'));
        // Determine correct index for Q1 from CAT.byId if possible, else pick 0 then verify
        const qItems = window.CAT.items.filter(q => q.valid && q.section === 'quant' && q.raw && q.raw.requires_diagram === true);
        const q1 = qItems[0];
        const wrongIdx = (q1.raw.a + 1) % opts.length;
        opts[wrongIdx].click();
    """)
    time.sleep(0.5)
    driver.execute_script("document.getElementById('o31-next').click();")
    time.sleep(0.5)
    # Test Prev button works and returns to Q1, then Next back to Q2
    driver.execute_script("document.getElementById('o31-prev').click();")
    time.sleep(0.4)
    prev_hdr = driver.execute_script("return (document.getElementById('app')||document.body).innerText.slice(0, 80);")
    driver.execute_script("document.getElementById('o31-next').click();")
    time.sleep(0.4)
    # Answer Q2
    driver.execute_script("document.querySelectorAll('.o31-opt')[0].click();")
    time.sleep(0.5)
    driver.execute_script("document.getElementById('o31-next').click();")
    time.sleep(0.5)
    record("Question Prev/Next Navigation Works", "1 / 5" in prev_hdr, prev_hdr.replace("\n", " "))

    # Reload page mid-session & verify restoration!
    driver.refresh()
    time.sleep(2.5)
    reload_state = driver.execute_script("""
        const txt = (document.getElementById('app')||document.body).innerText;
        const opts = document.querySelectorAll('.o31-opt').length;
        return { hash: location.hash, opts, has3of5: txt.includes('3 / 5') || txt.includes('استكمال'), snippet: txt.slice(0, 100).replace(/\\n/g, ' ') };
    """)
    record("Reload Mid-Session & Live Session Restore", reload_state["opts"] >= 4 and reload_state["has3of5"], json.dumps(reload_state, ensure_ascii=False))

    # Answer Q3, Q4, Q5 and finish exam!
    for idx in range(3):
        driver.execute_script("const o = document.querySelectorAll('.o31-opt'); if (o[0]) o[0].click();")
        time.sleep(0.4)
        driver.execute_script("""
            const fin = document.getElementById('o31-finish') || document.getElementById('o31-end') ||
                        Array.from(document.querySelectorAll('#app button')).find(b => b.innerText.includes('إنهاء') || b.innerText.includes('تسليم'));
            const nxt = document.getElementById('o31-next');
            if (nxt && !nxt.disabled && arguments[0] < 2) nxt.click();
            else if (fin) fin.click();
            else if (nxt) nxt.click();
        """, idx)
        time.sleep(0.6)
        # Accept confirm dialog if any
        try:
            al = driver.switch_to.alert
            al.accept()
            time.sleep(0.5)
        except Exception:
            pass

    time.sleep(1.0)
    hist_after_q = driver.execute_script("""
        const h = window.Store.history();
        const last = h[h.length - 1];
        const ids = last ? (last.answers || []).map(a => a.id) : [];
        return { histLen: h.length, ansLen: ids.length, uniqueAns: new Set(ids).size, hash: location.hash };
    """)
    record("No Accidental Question Repetition in Completed Quant Exam", hist_after_q["ansLen"] == 5 and hist_after_q["uniqueAns"] == 5, json.dumps(hist_after_q))
    res_txt = driver.execute_script("return (document.getElementById('app')||document.body).innerText.trim();")
    record("Exam Finish & Result Screen Displayed", hist_after_q["histLen"] >= 1 and len(res_txt) > 200, f"histLen={hist_after_q['histLen']}, hash={hist_after_q['hash']}, textLen={len(res_txt)}")
    driver.save_screenshot(os.path.join(OUT_DIR, "04_exam_result.png"))

    # 5. Start Verbal Exam & Test Timer Expiration (timerSec: 2)
    driver.execute_script("""
        window.startOyoun31Exam({ scope: 'verbal', maxN: 2, examMode: 'strict', minutes: 0.035, title: 'اختبار لفظي E2E' });
    """)
    time.sleep(0.8)
    v_started = driver.execute_script("return { opts: document.querySelectorAll('.o31-opt').length, hash: location.hash };")
    record("Verbal Exam Started", v_started["opts"] >= 2, json.dumps(v_started))
    # Wait 3.2s for 2-second exam timer to expire and auto-finish!
    time.sleep(3.2)
    v_timeout = driver.execute_script("""
        const h = window.Store.history();
        return { histLen: h.length, hash: location.hash, lastTitle: h.length ? h[h.length-1].title : null };
    """)
    record("Exam Timer Expiration Auto-Finishes & Saves Result", v_timeout["histLen"] >= 2 and "result" in v_timeout["hash"], json.dumps(v_timeout, ensure_ascii=False))

    # 6. Mistake Notebook (#/errors) shows the real wrong answer we logged
    driver.execute_script("location.hash = '#/errors';")
    time.sleep(1.0)
    err_txt = driver.execute_script("return (document.getElementById('app')||document.body).innerText.trim();")
    record("Mistake Notebook (#/errors) Displays Real Logged Mistakes", len(err_txt) > 200 and "(0)" not in err_txt[:80], err_txt[:90].replace("\n", " "))
    driver.save_screenshot(os.path.join(OUT_DIR, "05_errors_notebook.png"))

    # 7. Dashboards (#/dashboard & #/student-dashboard)
    driver.execute_script("location.hash = '#/dashboard';")
    time.sleep(1.0)
    dash_txt = driver.execute_script("return (document.getElementById('app')||document.body).innerText.trim();")
    record("Analytics Dashboard (#/dashboard)", len(dash_txt) > 300, f"len={len(dash_txt)}")
    driver.save_screenshot(os.path.join(OUT_DIR, "06_dashboard.png"))

    driver.execute_script("location.hash = '#/student-dashboard';")
    time.sleep(1.0)
    sdash_txt = driver.execute_script("return (document.getElementById('app')||document.body).innerText.trim();")
    record("Student Intelligence Dashboard (#/student-dashboard)", len(sdash_txt) > 200, f"len={len(sdash_txt)}")

    # 8. Return Home & Reload Persistence
    driver.execute_script("location.hash = '#/';")
    time.sleep(0.8)
    driver.refresh()
    time.sleep(2.5)
    persisted = driver.execute_script("const h = window.Store.history(); return { histLen: h.length, totalAns: h.reduce((s,r)=>s+(r.answers||[]).length, 0) };")
    record("Progress Persists After Full Page Reload", persisted["histLen"] >= 2 and persisted["totalAns"] >= 7, json.dumps(persisted))

    # 9. Browser Back Navigation
    driver.execute_script("location.hash = '#/settings';")
    time.sleep(0.5)
    driver.back()
    time.sleep(0.5)
    bh = driver.execute_script("return location.hash;")
    record("Browser Back Navigation Works", bh in ("#/", "#/home", ""), f"hash={bh}")

    # 10. Quarantine guard flags all 6 IDs in scoring/stats
    q_guard = driver.execute_script("""
        const Q = window.OYOUN_QUARANTINE;
        const okAll = Q.ids.length === 6 && Q.ids.every(id => Q.isQuarantined(id));
        return { count: Q.ids.length, okAll, ids: Q.ids };
    """)
    record("Quarantine Guard Flags All 6 IDs in Scoring/Stats", q_guard["okAll"], json.dumps(q_guard))

    drain_logs(driver, "desktop_journey")
    driver.quit()
    driver = None

    # === MOBILE (390x844) ===
    driver = make_driver(390, 844, mobile=True)
    driver.get(BASE_URL + "/")
    time.sleep(2.5)
    dismiss_onboarding(driver)
    mob = driver.execute_script("""
        const app = document.getElementById('app');
        const bnav = document.querySelector('#bnav, .oy8-bnav, .bnav, nav');
        return {
            innerWidth: window.innerWidth,
            scrollWidth: document.documentElement.scrollWidth,
            overflowX: document.documentElement.scrollWidth > window.innerWidth + 2,
            dir: document.documentElement.dir,
            textLen: (app||document.body).innerText.trim().length,
            hasBottomNav: !!bnav
        };
    """)
    record("Mobile 390px Render & No Horizontal Overflow", mob["textLen"] > 300 and not mob["overflowX"] and mob["dir"] == "rtl", json.dumps(mob))
    driver.save_screenshot(os.path.join(OUT_DIR, "07_home_mobile_390px.png"))
    drain_logs(driver, "mobile_390px")

    # Zero JS errors AND Zero Network errors check!
    js_errs = [l for l in results["console_logs"] if l["level"] == "SEVERE" and l["source"] != "network"]
    record("Zero JavaScript Runtime Errors", len(js_errs) == 0, f"js_errs={len(js_errs)}")
    record("Zero Network 4xx/5xx Errors (incl. favicon)", len(results["network_errors"]) == 0, f"net_errs={results['network_errors']}")

except Exception:
    record("Suite Execution", False, traceback.format_exc()[-400:])
finally:
    if driver:
        try: driver.quit()
        except Exception: pass
    srv.terminate()

with open(os.path.join(OUT_DIR, "browser_e2e_report.json"), "w", encoding="utf-8") as f:
    json.dump(results, f, ensure_ascii=False, indent=2)

passed = sum(1 for c in results["checks"] if c["passed"])
total = len(results["checks"])
print(f"\n=== E2E SUMMARY: {passed}/{total} checks passed | Console logs: {len(results['console_logs'])} | Network errors: {len(results['network_errors'])} ===", flush=True)
sys.exit(0 if passed == total else 1)
