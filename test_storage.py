#!/usr/bin/env python3
"""
OYOUN Phase 5 Repeatable Storage & Persistence Test Suite
Tests save, restore, export, import, localStorage failure, corrupted JSON,
legacy schema, QuotaExceededError rollback, and version update persistence.
"""
import json, os, sys, time, subprocess
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service

APP_DIR = sys.argv[1] if len(sys.argv) > 1 else "/working_dir/c_c1829f91ae847ad2/work/app"
OUT_DIR = sys.argv[2] if len(sys.argv) > 2 else "/working_dir/c_c1829f91ae847ad2/work/qa_results"
PORT = int(sys.argv[3]) if len(sys.argv) > 3 else 8776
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
opts.set_capability("goog:loggingPrefs", {"browser": "ALL"})
driver = webdriver.Chrome(service=Service("/usr/bin/chromedriver"), options=opts)
driver.set_script_timeout(15)

try:
    driver.get(BASE_URL + "/")
    time.sleep(2.8)

    # 1. Save, Export & Restore (OyBackup v3 + OySync OYN1)
    sr_res = driver.execute_script("""
        localStorage.setItem('oy6.onboarded', '1');
        window.Store.set('studentName', 'سالم للاختبار');
        window.Store.set('history', [{id:'t1', kind:'practice', title:'اختبار تخزين', date:Date.now(), duration:5000, answers:[{id:'q_0', choice:0, x:1, ms:1200}]}]);
        const payload = window.OyBackup.buildPayload();
        const code = window.OySync.buildCode();
        // Clear & restore via OyBackup
        localStorage.clear();
        const parsed = window.OyBackup.parse(JSON.stringify(payload));
        const r1 = window.OyBackup.restore(parsed);
        const nameAfterBk = window.Store.studentName();
        const histAfterBk = window.Store.history().length;
        // Clear & restore via OySync code
        localStorage.clear();
        const r2 = window.OySync.importCode(code, false);
        const nameAfterCode = window.Store.studentName();
        const histAfterCode = window.Store.history().length;
        return {
            ok: r1.ok && r2.ok && nameAfterBk === 'سالم للاختبار' && histAfterBk === 1 && nameAfterCode === 'سالم للاختبار' && histAfterCode === 1,
            r1: r1.restored, r2: r2.count, nameAfterBk, histAfterBk, nameAfterCode, histAfterCode
        };
    """)
    record("Save, Export & Restore (JSON v3 + OYN1 Code)", sr_res["ok"], json.dumps(sr_res, ensure_ascii=False))

    # 2. Legacy Backup Schema (v1 / Store.exportAll shape)
    leg_res = driver.execute_script("""
        const legacy = {
            accountId: 'OYN-LEG1-2345',
            studentName: 'طالب قديم',
            history: [{id:'old1', kind:'cat', title:'جلسة قديمة', date: 1700000000000, duration: 9000, answers:[{id:'q_1', choice:1, x:1, ms:2000}]}],
            calib: {}, settings: {perQ: 45}
        };
        try {
            const p = window.OyBackup.parse(JSON.stringify(legacy));
            const r = window.OyBackup.restore(p);
            return { ok: r.ok && window.Store.history().length === 1 && window.Store.studentName() === 'طالب قديم', format: p.sourceFormat, restored: r.restored };
        } catch(e) { return { ok: false, err: e.message }; }
    """)
    record("Legacy Backup Format Migration/Restore", leg_res["ok"], json.dumps(leg_res, ensure_ascii=False))

    # 3. Corrupted localStorage data resilience
    driver.execute_script("""
        localStorage.setItem('qv2.history', '{BROKEN_JSON');
        localStorage.setItem('qv2.game', 'NOT_JSON');
        localStorage.setItem('qv2.userPrefs', '[[[bad');
        localStorage.setItem('oy6.profile', '{bad');
        localStorage.setItem('qv2.srs', 'null');
    """)
    driver.refresh()
    time.sleep(2.8)
    corrupt_res = driver.execute_script("""
        const app = document.getElementById('app');
        const txt = (app ? app.innerText : '').trim();
        return { ok: txt.length > 300, textLen: txt.length, hasNaN: txt.includes('المستوى NaN') || txt.includes('undefined نقطة') };
    """)
    js_errs_corrupt = [l for l in driver.get_log("browser") if l["level"] == "SEVERE" and l["source"] != "network"]
    record("Corrupted localStorage Resilience (No Crash / No Blank)", corrupt_res["ok"] and len(js_errs_corrupt) == 0, f"state={corrupt_res}, js_errs={len(js_errs_corrupt)}")

    # 4. Corrupted backup import rejection
    bad_imp = driver.execute_script("""
        const r1 = window.OySync.importCode('INVALID_CODE', false);
        const r2 = window.OySync.importCode('OYN1:!!!notbase64!!!', false);
        let r3err = null;
        try { window.OyBackup.parse('{broken json'); } catch(e) { r3err = e.message; }
        return { ok: !r1.ok && !r2.ok && !!r3err, r1: r1.error, r2: r2.error, r3: r3err };
    """)
    record("Corrupted Backup Payloads Cleanly Rejected", bad_imp["ok"], json.dumps(bad_imp, ensure_ascii=False))

    # 5. QuotaExceededError atomic rollback test
    quota_res = driver.execute_script("""
        localStorage.clear();
        localStorage.setItem('oy6.onboarded', '1');
        window.Store.set('studentName', 'بيانات أصلية محمية');
        window.Store.set('history', [{id:'orig', kind:'practice', title:'أصلي', date:Date.now(), duration:1000, answers:[{id:'q_0', choice:0, x:1, ms:500}]}]);
        const bigPayload = {
            format: 'oyoun-backup', schemaVersion: 3,
            keys: {
                'qv2.studentName': JSON.stringify('مخرب'),
                'qv2.history': JSON.stringify([{id:'new', answers:[]}])
            }
        };
        const parsed = window.OyBackup.parse(JSON.stringify(bigPayload));
        // Mock setItem to throw QuotaExceededError on the 2nd write
        const origSet = Storage.prototype.setItem;
        let writes = 0, rolledBackErr = null;
        Storage.prototype.setItem = function(k, v) {
            writes++;
            if (writes === 2) {
                const err = new DOMException('Quota exceeded', 'QuotaExceededError');
                throw err;
            }
            return origSet.call(this, k, v);
        };
        try {
            window.OyBackup.restore(parsed);
        } catch(e) {
            rolledBackErr = e.message;
        } finally {
            Storage.prototype.setItem = origSet;
        }
        const nameNow = window.Store.studentName();
        const histNow = window.Store.history();
        return {
            ok: !!rolledBackErr && nameNow === 'بيانات أصلية محمية' && histNow.length === 1 && histNow[0].id === 'orig',
            err: rolledBackErr, nameNow, histId: histNow[0] && histNow[0].id
        };
    """)
    record("QuotaExceededError Atomic Rollback Preserves Existing Data", quota_res["ok"], json.dumps(quota_res, ensure_ascii=False))

    # 6. localStorage total failure (SecurityError) resilience
    ls_fail = driver.execute_script("""
        const origGet = Storage.prototype.getItem;
        const origSet = Storage.prototype.setItem;
        Storage.prototype.getItem = function() { throw new DOMException('Blocked', 'SecurityError'); };
        Storage.prototype.setItem = function() { throw new DOMException('Blocked', 'SecurityError'); };
        let threw = false, hVal = null;
        try {
            hVal = window.Store.history();
            window.Store.set('testKey', {a:1});
        } catch(e) {
            threw = e.message;
        } finally {
            Storage.prototype.getItem = origGet;
            Storage.prototype.setItem = origSet;
        }
        return { ok: !threw && Array.isArray(hVal), threw, isArr: Array.isArray(hVal) };
    """)
    record("localStorage Failure (SecurityError) Handled Gracefully", ls_fail["ok"], json.dumps(ls_fail))

    # 7. Site update with existing saved student data (reload with ?nocache=1)
    driver.get(BASE_URL + "/?nocache=1")
    time.sleep(2.8)
    upd_res = driver.execute_script("""
        return {
            name: window.Store.studentName(),
            histLen: window.Store.history().length,
            histId: (window.Store.history()[0] || {}).id
        };
    """)
    record("Saved Student Data Intact Across Site Reload/Update", upd_res["name"] == "بيانات أصلية محمية" and upd_res["histLen"] == 1 and upd_res["histId"] == "orig", json.dumps(upd_res, ensure_ascii=False))

finally:
    driver.quit()
    srv.terminate()

with open(os.path.join(OUT_DIR, "storage_report.json"), "w", encoding="utf-8") as f:
    json.dump(results, f, ensure_ascii=False, indent=2)

passed = sum(1 for c in results["checks"] if c["passed"])
print(f"\n=== STORAGE SUMMARY: {passed}/{len(results['checks'])} passed ===", flush=True)
sys.exit(0 if passed == len(results["checks"]) else 1)
