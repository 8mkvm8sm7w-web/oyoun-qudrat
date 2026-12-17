#!/usr/bin/env python3
"""
OYOUN Phase 6 Repeatable PWA & Service Worker Cache Test Suite
Tests first install, core asset caching, ?nocache=1 bypass, true offline mode,
SW version update, old cache deletion, and zero version mixing in real Chromium.
"""
import json, os, shutil, sys, time, subprocess, tempfile
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service

APP_DIR = sys.argv[1] if len(sys.argv) > 1 else "/working_dir/c_c1829f91ae847ad2/work/app"
OUT_DIR = sys.argv[2] if len(sys.argv) > 2 else "/working_dir/c_c1829f91ae847ad2/work/qa_results"
PORT = int(sys.argv[3]) if len(sys.argv) > 3 else 8777
os.makedirs(OUT_DIR, exist_ok=True)
BASE_URL = f"http://oyoun.test:{PORT}"

results = {"checks": []}
def record(name, passed, detail=""):
    results["checks"].append({"name": name, "passed": bool(passed), "detail": str(detail)})
    print(f"[{'PASS' if passed else 'FAIL'}] {name}: {detail}", flush=True)

# Copy app to a temp directory so we can test SW update without touching APP_DIR
stage_dir = tempfile.mkdtemp(prefix="oyoun_pwa_test_")
shutil.copytree(APP_DIR, stage_dir, dirs_exist_ok=True)

node_srv_code = '''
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
  res.writeHead(200, {'Content-Type': mime[ext] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache'});
  fs.createReadStream(fp).pipe(res);
}).listen(port, '127.0.0.1');
'''
srv = subprocess.Popen(["node", "-e", node_srv_code, stage_dir, str(PORT)], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.0)

opts = Options()
opts.binary_location = "/usr/bin/chromium"
opts.add_argument("--headless=new")
opts.add_argument("--no-sandbox")
opts.add_argument("--disable-dev-shm-usage")
prof_dir = os.path.join(OUT_DIR, f"_tmp_chrome_pwa_{PORT}")
shutil.rmtree(prof_dir, ignore_errors=True)
os.makedirs(prof_dir, exist_ok=True)
opts.add_argument("--disable-gpu")
opts.add_argument(f"--user-data-dir={prof_dir}")
opts.add_argument("--window-size=1280,900")
opts.add_argument("--host-resolver-rules=MAP oyoun.test 127.0.0.1")
opts.add_argument(f"--unsafely-treat-insecure-origin-as-secure={BASE_URL}")
driver = webdriver.Chrome(service=Service("/usr/bin/chromedriver"), options=opts)
driver.set_script_timeout(30)

try:
    # 1. First install & wait for SW ready + cache population
    driver.get(BASE_URL + "/")
    time.sleep(4.0)
    sw_info = driver.execute_async_script("""
        const done = arguments[0];
        (async () => {
            try {
                const reg = await navigator.serviceWorker.ready;
                const keys = await caches.keys();
                const assets = [];
                for (const k of keys) {
                    const c = await caches.open(k);
                    const reqs = await c.keys();
                    assets.push({ cache: k, count: reqs.length, urls: reqs.map(r => new URL(r.url).pathname) });
                }
                done({ ok: !!reg.active, state: reg.active && reg.active.state, keys, assets });
            } catch (e) {
                done({ ok: false, err: e.message });
            }
        })();
    """)
    record("SW First Install & Activation", sw_info.get("ok") and sw_info.get("state") == "activated", json.dumps({"state": sw_info.get("state"), "keys": sw_info.get("keys")}))
    first_cache = sw_info.get("keys", [None])[0]
    cached_count = sw_info["assets"][0]["count"] if sw_info.get("assets") else 0
    record("Core Assets Cached (7 Core Assets)", cached_count >= 7, f"cache={first_cache}, count={cached_count}")

    # 2. Reload so page is controlled by SW, then test ?nocache=1 bypass
    driver.refresh()
    time.sleep(2.5)
    ctrl = driver.execute_script("return !!navigator.serviceWorker.controller;")
    record("Page Controlled by Active Service Worker", ctrl, f"controller={ctrl}")

    nocache_res = driver.execute_async_script("""
        const done = arguments[0];
        (async () => {
            const resp = await fetch('./manifest.webmanifest?nocache=1');
            const status = resp.status;
            const keys = await caches.keys();
            let polluted = false;
            for (const k of keys) {
                const c = await caches.open(k);
                const m = await c.match('./manifest.webmanifest?nocache=1');
                if (m) polluted = true;
            }
            done({ ok: status === 200 && !polluted, status, polluted });
        })();
    """)
    record("?nocache=1 Bypasses Cache Read & Write", nocache_res.get("ok"), json.dumps(nocache_res))

    # 3. True Offline Test (CDP Network.emulateNetworkConditions offline=True)
    driver.execute_cdp_cmd("Network.enable", {})
    driver.execute_cdp_cmd("Network.emulateNetworkConditions", {
        "offline": True, "latency": 0, "downloadThroughput": 0, "uploadThroughput": 0
    })
    driver.get(BASE_URL + "/")
    time.sleep(2.5)
    off_res = driver.execute_script("""
        const app = document.getElementById('app');
        return {
            onLine: navigator.onLine,
            textLen: (app ? app.innerText : '').trim().length,
            quant: (window.OYOUN_QUANT_BANK || []).length,
            verbal: (window.OYOUN_VERBAL_BANK || []).length
        };
    """)
    record("Offline Mode Loads Full App & Both Banks From Cache", off_res["textLen"] > 400 and off_res["quant"] == 1272 and off_res["verbal"] == 1172, json.dumps(off_res))

    # Re-enable network
    driver.execute_cdp_cmd("Network.emulateNetworkConditions", {
        "offline": False, "latency": 0, "downloadThroughput": -1, "uploadThroughput": -1
    })

    # 4. Simulate New Release Update: bump CACHE_NAME in stage_dir/sw.js & verify old cache deletion + no version mixing
    sw_path = os.path.join(stage_dir, "sw.js")
    with open(sw_path, "r", encoding="utf-8") as f:
        sw_src = f.read()
    new_cache_name = "oyoun-shell-v9.4.99-test"
    sw_src_new = sw_src.replace(first_cache, new_cache_name)
    with open(sw_path, "w", encoding="utf-8") as f:
        f.write(sw_src_new)

    upd_res = driver.execute_async_script("""
        const done = arguments[0];
        (async () => {
            try {
                const reg = await navigator.serviceWorker.getRegistration();
                await reg.update();
                // Wait up to 8s for new SW to activate and evict old cache
                for (let i = 0; i < 16; i++) {
                    const keys = await caches.keys();
                    if (keys.includes('oyoun-shell-v9.4.99-test') && keys.length === 1) {
                        return done({ ok: true, keys });
                    }
                    await new Promise(r => setTimeout(r, 500));
                }
                const keys = await caches.keys();
                done({ ok: false, keys });
            } catch (e) {
                done({ ok: false, err: e.message });
            }
        })();
    """)
    record("SW Update Activates New Version & Evicts Old Cache (No Version Mixing)", upd_res.get("ok"), json.dumps(upd_res))

finally:
    driver.quit()
    srv.terminate()
    shutil.rmtree(stage_dir, ignore_errors=True)
    shutil.rmtree(prof_dir, ignore_errors=True)

with open(os.path.join(OUT_DIR, "pwa_sw_report.json"), "w", encoding="utf-8") as f:
    json.dump(results, f, ensure_ascii=False, indent=2)

passed = sum(1 for c in results["checks"] if c["passed"])
print(f"\n=== PWA/SW SUMMARY: {passed}/{len(results['checks'])} passed ===", flush=True)
sys.exit(0 if passed == len(results["checks"]) else 1)
