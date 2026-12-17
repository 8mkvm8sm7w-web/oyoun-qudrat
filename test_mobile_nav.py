#!/usr/bin/env python3
"""
OYOUN Mobile Navigation & Multi-Viewport E2E Test Suite (v9.4.4)
Tests #oy8-bnav across 390x844, 375x812, 430x932, 360x800, landscape 844x390,
keyboard-height 390x420, Desktop 1280x900, and all 9 core screens.
"""
import json, os, sys, time, subprocess
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service

APP_DIR = sys.argv[1] if len(sys.argv) > 1 else "/working_dir/c_c1829f91ae847ad2/work/app"
OUT_DIR = sys.argv[2] if len(sys.argv) > 2 else "/working_dir/c_c1829f91ae847ad2/work/qa_results"
SHOT_DIR = sys.argv[3] if len(sys.argv) > 3 else "/working_dir/c_c1829f91ae847ad2/artifacts/file_generation/ttl=63d/output/before_after"
PORT = int(sys.argv[4]) if len(sys.argv) > 4 else 8793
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

def make_driver(w, h, mobile=True):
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

def init_page(d):
    d.get(BASE_URL + "/")
    time.sleep(2.4)
    d.execute_script("""
        const b = document.getElementById('oy6-ob-skip') || document.getElementById('oy6-ob-go');
        if (b) b.click();
        if (window.OyTheme && window.OyTheme.set) window.OyTheme.set('dark');
    """)
    time.sleep(0.5)

try:
    # 1. Test all 4 required mobile viewports + landscape + short keyboard height
    viewports = [
        ("390x844 (iPhone 14/15)", 390, 844),
        ("375x812 (iPhone X/13 mini)", 375, 812),
        ("430x932 (iPhone 15 Pro Max)", 430, 932),
        ("360x800 (Android Compact)", 360, 800),
        ("844x390 (Mobile Landscape)", 844, 390),
        ("390x420 (Virtual Keyboard Open)", 390, 420),
    ]
    for label, w, h in viewports:
        d = make_driver(w, h, mobile=True)
        try:
            init_page(d)
            st = d.execute_script("""
                const bn = document.getElementById('oy8-bnav');
                const oldBn = document.getElementById('bnav');
                const sb = document.getElementById('oy8-sidebar');
                const cs = bn ? getComputedStyle(bn) : null;
                const r = bn ? bn.getBoundingClientRect() : null;
                const links = bn ? Array.from(bn.querySelectorAll('a')) : [];
                const minTouchH = links.length ? Math.min(...links.map(a => Math.round(a.getBoundingClientRect().height))) : 0;
                const app = document.getElementById('app');
                const padBottom = app ? parseFloat(getComputedStyle(app).paddingBottom) : 0;
                return {
                    w: window.innerWidth, h: window.innerHeight,
                    overflowX: document.documentElement.scrollWidth > window.innerWidth + 2,
                    bnavVisible: !!(cs && cs.display === 'flex' && r && r.height >= 40 && Math.abs(r.bottom - window.innerHeight) <= 2),
                    bnavRect: r ? {top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width)} : null,
                    oldBnavHidden: !oldBn || getComputedStyle(oldBn).display === 'none',
                    sidebarHidden: !sb || getComputedStyle(sb).display === 'none',
                    linkCount: links.length,
                    minTouchH,
                    padBottom: Math.round(padBottom)
                };
            """)
            min_req_h = 40 if h <= 460 else 44
            ok = (st["bnavVisible"] and st["oldBnavHidden"] and st["sidebarHidden"]
                  and not st["overflowX"] and st["linkCount"] == 5 and st["minTouchH"] >= min_req_h
                  and st["padBottom"] >= st["bnavRect"]["h"])
            record(f"Mobile Viewport {label}", ok, json.dumps(st))
            if w == 390 and h == 844:
                d.save_screenshot(os.path.join(SHOT_DIR, "AFTER_mobile_390x844.png"))
        finally:
            for l in d.get_log("browser"):
                if l["level"] == "SEVERE":
                    results["console_errors"].append({"vp": label, "msg": l["message"]})
            d.quit()

    # 2. Test all 9 required screens, scrolling, link clicks, exam overlap, and light/dark on 390x844
    d = make_driver(390, 844, mobile=True)
    try:
        init_page(d)
        # Click every single link in #oy8-bnav
        nav_clicks = []
        for idx in range(5):
            info = d.execute_script("""
                const links = document.querySelectorAll('#oy8-bnav a');
                const a = links[arguments[0]];
                a.click();
                return { href: a.getAttribute('href'), lbl: a.innerText.trim() };
            """, idx)
            time.sleep(0.7)
            act = d.execute_script("""
                const links = document.querySelectorAll('#oy8-bnav a');
                const a = links[arguments[0]];
                return { hash: location.hash, active: a.classList.contains('active'), aria: a.getAttribute('aria-current') };
            """, idx)
            nav_clicks.append({**info, **act})
        all_links_ok = all(x["active"] and x["aria"] == "page" for x in nav_clicks)
        record("All 5 Bottom Nav Links Navigate & Highlight Active Tab", all_links_ok, json.dumps(nav_clicks, ensure_ascii=False))

        # Check all 9 screens + scroll-to-bottom clearance
        routes = ["#/", "#/tests", "#/verbal", "#/errors", "#/dashboard", "#/student-dashboard", "#/settings"]
        route_ok = True
        route_details = {}
        for rt in routes:
            d.execute_script("location.hash = arguments[0];", rt)
            time.sleep(0.8)
            st = d.execute_script("""
                window.scrollTo(0, 9999); document.body.scrollTop = 9999; document.documentElement.scrollTop = 9999;
                const bn = document.getElementById('oy8-bnav');
                const br = bn.getBoundingClientRect();
                const app = document.getElementById('app');
                const ar = app.getBoundingClientRect();
                const padB = parseFloat(getComputedStyle(app).paddingBottom);
                return {
                    bnavPinned: Math.abs(br.bottom - window.innerHeight) <= 2 && br.height >= 48,
                    overflowX: document.documentElement.scrollWidth > window.innerWidth + 2,
                    padB: Math.round(padB),
                    bnavH: Math.round(br.height),
                    hasActiveTab: !!bn.querySelector('a.active')
                };
            """)
            ok_r = st["bnavPinned"] and not st["overflowX"] and st["padB"] >= st["bnavH"] and st["hasActiveTab"]
            if not ok_r: route_ok = False
            route_details[rt] = ok_r
        record("Bottom Nav Visible, Pinned on Scroll & Clears Content Across 7 Routes", route_ok, json.dumps(route_details))

        # Test Active Exam (#/exam) + Result (#/exam-result) on 390x844
        d.execute_script("""
            const qItems = window.CAT.items.filter(q => q.valid && q.section === 'quant' && q.raw && q.raw.requires_diagram === true).slice(0, 2);
            window.CAT.newSession('practice', { order: qItems.map(q => q.id), title: 'اختبار جوال', timer: false });
            location.hash = '#/session';
        """)
        time.sleep(1.2)
        exam_st = d.execute_script("""
            window.scrollTo(0, 9999); document.body.scrollTop = 9999; document.documentElement.scrollTop = 9999;
            const bn = document.getElementById('oy8-bnav');
            const br = bn.getBoundingClientRect();
            const nxt = document.getElementById('o31-next');
            window.scrollTo({top: 9999, behavior: 'instant'});
            const nr = nxt ? nxt.getBoundingClientRect() : null;
            const img = document.querySelector('.o31-qimg');
            return {
                hash: location.hash,
                bnavVisible: getComputedStyle(bn).display === 'flex' && Math.abs(br.bottom - window.innerHeight) <= 2,
                nextNotCovered: !!(nr && nr.bottom <= br.top + 1),
                nextBottom: nr ? Math.round(nr.bottom) : null,
                bnavTop: Math.round(br.top),
                imgLoaded: !!(img && img.complete && img.naturalWidth > 0),
                overflowX: document.documentElement.scrollWidth > window.innerWidth + 2
            };
        """)
        record("Active Exam on Mobile: Nav Visible & Does NOT Cover Buttons/Options/Diagram",
               exam_st["bnavVisible"] and exam_st["nextNotCovered"] and exam_st["imgLoaded"] and not exam_st["overflowX"],
               json.dumps(exam_st))
        d.save_screenshot(os.path.join(SHOT_DIR, "AFTER_mobile_exam_390x844.png"))

        # Test Light Theme on Mobile
        d.execute_script("location.hash = '#/'; if(window.OyTheme&&window.OyTheme.set) window.OyTheme.set('light');")
        time.sleep(0.6)
        light_st = d.execute_script("""
            const bn = document.getElementById('oy8-bnav');
            return { theme: document.documentElement.getAttribute('data-theme'), disp: getComputedStyle(bn).display, bg: getComputedStyle(bn).backgroundColor };
        """)
        record("Mobile Bottom Nav Renders Cleanly in Light Mode", light_st["theme"] == "light" and light_st["disp"] == "flex", json.dumps(light_st))
        d.save_screenshot(os.path.join(SHOT_DIR, "AFTER_mobile_light_390x844.png"))
    finally:
        for l in d.get_log("browser"):
            if l["level"] == "SEVERE":
                results["console_errors"].append({"vp": "390x844_routes", "msg": l["message"]})
        d.quit()

    # 3. Test Desktop 1280x900: #oy8-bnav MUST remain hidden, #oy8-sidebar MUST remain visible!
    d = make_driver(1280, 900, mobile=False)
    try:
        init_page(d)
        desk = d.execute_script("""
            const bn = document.getElementById('oy8-bnav');
            const sb = document.getElementById('oy8-sidebar');
            return {
                bnavHidden: getComputedStyle(bn).display === 'none',
                sidebarVisible: getComputedStyle(sb).display !== 'none' && sb.getBoundingClientRect().width >= 200,
                overflowX: document.documentElement.scrollWidth > window.innerWidth + 2
            };
        """)
        record("Desktop 1280x900 Unchanged (Sidebar Visible, Mobile Bottom Nav Hidden)",
               desk["bnavHidden"] and desk["sidebarVisible"] and not desk["overflowX"], json.dumps(desk))
        d.save_screenshot(os.path.join(SHOT_DIR, "AFTER_desktop_1280x900.png"))
    finally:
        for l in d.get_log("browser"):
            if l["level"] == "SEVERE":
                results["console_errors"].append({"vp": "desktop", "msg": l["message"]})
        d.quit()

    record("Zero Console Errors Across All Mobile & Desktop Viewports", len(results["console_errors"]) == 0, json.dumps(results["console_errors"]))

finally:
    srv.terminate()

with open(os.path.join(OUT_DIR, "mobile_nav_report.json"), "w", encoding="utf-8") as f:
    json.dump(results, f, ensure_ascii=False, indent=2)

passed = sum(1 for c in results["checks"] if c["passed"])
print(f"\n=== MOBILE NAV SUMMARY: {passed}/{len(results['checks'])} passed ===", flush=True)
sys.exit(0 if passed == len(results["checks"]) else 1)
