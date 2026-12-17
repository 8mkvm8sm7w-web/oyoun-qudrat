#!/usr/bin/env python3
"""Real Chromium 156 E2E & Visual Verification for OYOUN v10.0.0 Next-Gen Intelligence Center."""
import json
import pathlib
import socket
import subprocess
import time
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service

APP_DIR = pathlib.Path('/working_dir/c_c1829f91ae847ad2/work/app')
SHOT_DIR = pathlib.Path('/working_dir/c_c1829f91ae847ad2/artifacts/file_generation/ttl=63d/output/v10_screenshots')
SHOT_DIR.mkdir(parents=True, exist_ok=True)

def free_port():
    s = socket.socket()
    s.bind(('127.0.0.1', 0))
    p = s.getsockname()[1]
    s.close()
    return p

def start_node_server(port):
    js = f"""
const http = require('http');
const fs = require('fs');
const path = require('path');
const root = {json.dumps(str(APP_DIR))};
const mime = {{'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.png':'image/png','.css':'text/css'}};
http.createServer((req, res) => {{
  let u = decodeURIComponent((req.url || '/').split('?')[0]);
  if (u === '/') u = '/index.html';
  const fp = path.join(root, u);
  if (!fp.startsWith(root) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {{
    res.writeHead(404); res.end('Not found'); return;
  }}
  const ext = path.extname(fp);
  res.writeHead(200, {{'Content-Type': mime[ext] || 'application/octet-stream'}});
  fs.createReadStream(fp).pipe(res);
}}).listen({port}, '127.0.0.1');
"""
    return subprocess.Popen(['node', '-e', js], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def make_driver(port, width=1366, height=900):
    opts = Options()
    opts.binary_location = '/usr/bin/chromium'
    opts.add_argument('--headless=new')
    opts.add_argument('--no-sandbox')
    opts.add_argument('--disable-dev-shm-usage')
    opts.add_argument('--disable-gpu')
    opts.add_argument(f'--window-size={width},{height}')
    opts.add_argument('--host-resolver-rules=MAP oyoun.test 127.0.0.1')
    opts.add_argument(f'--unsafely-treat-insecure-origin-as-secure=http://oyoun.test:{port}')
    opts.set_capability('goog:loggingPrefs', {'browser': 'ALL'})
    return webdriver.Chrome(service=Service('/usr/bin/chromedriver'), options=opts)

def main():
    port = free_port()
    srv = start_node_server(port)
    time.sleep(0.6)
    driver = None
    try:
        driver = make_driver(port, 1366, 900)
        base = f'http://oyoun.test:{port}/index.html'
        driver.get(base)
        time.sleep(2.0)
        driver.execute_script("var b=document.getElementById('oy6-ob-skip'); if(b) b.click();")
        time.sleep(0.4)

        # 1. Verify OyCore & all 11 subsystems loaded
        core_info = driver.execute_script("""
          var C = window.OyCore;
          if (!C) return { ok: false };
          var st = C.getState();
          return {
            ok: true,
            version: C.VERSION,
            schema: C.SCHEMA_VERSION,
            dnaCount: st && st.dna ? st.dna.list.length : 0,
            hasSkillGraph: !!C.SkillGraph,
            hasErrorIntel: !!C.ErrorIntel,
            hasMastery: !!C.Mastery,
            hasForgetting: !!C.Forgetting,
            hasGrowth: !!C.GrowthTracker,
            hasCat2: !!C.CAT2,
            hasExamLab: !!C.ExamLab,
            hasTwin: !!C.DigitalTwin,
            hasPlannerBridge: !!C.PlannerBridge,
            hasBenchmark: !!C.BenchmarkLab,
            idsA: st.dna.list.slice(0, 15).map(x => x.id),
            idsB: st.dna.list.slice(15, 35).map(x => x.id)
          };
        """)
        assert core_info['ok'] and core_info['dnaCount'] == 2438, core_info
        for k in ['hasSkillGraph', 'hasErrorIntel', 'hasMastery', 'hasForgetting', 'hasGrowth', 'hasCat2', 'hasExamLab', 'hasTwin', 'hasPlannerBridge', 'hasBenchmark']:
            assert core_info[k], f'Missing module {k}'

        # Seed 2 multi-day realistic attempts + FSRS entries
        driver.execute_script("""
          var idsA = arguments[0], idsB = arguments[1];
          var now = Date.now();
          var att1 = {
            id: 'v10-att-1', kind: 'exam', section: 'mixed', date: now - 86400000 * 7,
            answers: idsA.map((id, i) => ({ id, choice: 0, ok: i % 2 === 0, correct: i % 2 === 0, x: i % 2 === 0, ms: i % 3 === 0 ? 7000 : 42000 }))
          };
          var att2 = {
            id: 'v10-att-2', kind: 'exam', section: 'mixed', date: now - 3600000,
            answers: idsB.map((id, i) => ({ id, choice: 0, ok: i % 4 !== 0, correct: i % 4 !== 0, x: i % 4 !== 0, ms: 36000 }))
          };
          localStorage.setItem('qv2.history', JSON.stringify([att2, att1]));
          var srs = {};
          idsA.slice(0, 5).forEach((id, i) => { srs[id] = { last: now - 86400000 * (i + 4), s: 3, due: now - 1000 }; });
          localStorage.setItem('qv2.srs', JSON.stringify(srs));
        """, core_info['idsA'], core_info['idsB'])

        # 2. Visit #/intelligence -> Tab 1: Twin + What Should I Study Now + Replan Preview/Apply/Rollback
        driver.get(base + '#/intelligence')
        time.sleep(1.3)
        t1 = driver.execute_script("""
          var el = document.getElementById('oy10-intel-center');
          var txt = el ? el.innerText : '';
          return {
            found: !!el,
            hasWhatNow: txt.indexOf('ماذا أذاكر الآن؟') !== -1,
            hasTwin: txt.indexOf('التوأم الرقمي للطالب') !== -1,
            hasClone: txt.indexOf('استنساخ افتراضي') !== -1
          };
        """)
        has_ch = driver.execute_script("return document.getElementById('oy10-intel-center').innerText.indexOf('التحديات الموجهة') !== -1;")
        assert t1['found'] and t1['hasWhatNow'] and t1['hasTwin'] and t1['hasClone'] and has_ch, (t1, has_ch)
        driver.save_screenshot(str(SHOT_DIR / 'v10_twin_whatnow_desktop.png'))

        # Test Replan preview -> apply -> rollback
        driver.execute_script("document.getElementById('oy10-preview-replan').click();")
        time.sleep(0.3)
        driver.execute_script("document.getElementById('oy10-apply-replan').click();")
        time.sleep(0.3)
        rb_ok = driver.execute_script("""
          document.getElementById('oy10-rollback-btn').click();
          return (document.getElementById('oy10-intel-center').innerText || '').indexOf('تمت الاستعادة الآمنة') !== -1;
        """)
        assert rb_ok, 'Rollback did not confirm safe restoration'

        # 3. Tab 2: Skill Dependency Graph & Mastery
        driver.execute_script("document.querySelector('[data-v10tab=\"skills\"]').click();")
        time.sleep(0.4)
        t2 = driver.execute_script("var t=document.getElementById('oy10-intel-center').innerText; return t.indexOf('خريطة ترابط المهارات')!==-1 && t.indexOf('التحقق من الإتقان')!==-1;")
        has_fgt = driver.execute_script("return document.getElementById('oy10-intel-center').innerText.indexOf('التنبؤ بالنسيان') !== -1;")
        assert t2 and has_fgt, 'Skills/Mastery/Forgetting tab failed'
        driver.save_screenshot(str(SHOT_DIR / 'v10_skills_mastery_desktop.png'))

        # 4. Tab 3: Errors & Ability Growth Tracker
        driver.execute_script("document.querySelector('[data-v10tab=\"errors\"]').click();")
        time.sleep(0.4)
        t3 = driver.execute_script("var el=document.getElementById('oy10-intel-center'); return el.innerText.indexOf('متتبع تطور القدرة')!==-1 && el.querySelectorAll('svg').length>=1;")
        assert t3, 'Errors/Growth tab failed'

        # 5. Tab 4: CAT 2.0 & Exam Quality Lab (ICC + TIF SVGs)
        driver.execute_script("document.querySelector('[data-v10tab=\"cat_lab\"]').click();")
        time.sleep(0.4)
        driver.execute_script("document.getElementById('oy10-run-cat2').click();")
        time.sleep(0.4)
        t4 = driver.execute_script("""
          var el = document.getElementById('oy10-intel-center');
          return el.innerText.indexOf('سبب التوقف:') !== -1 && el.innerText.indexOf('مؤشر الجودة:') !== -1 && el.querySelectorAll('svg').length >= 2;
        """)
        driver.execute_script("document.getElementById('oy10-start-live-cat2').click();")
        time.sleep(0.4)
        live_ok = driver.execute_script('''
          var box = document.getElementById('oy10-live-cat2-box');
          var opt = box && box.querySelector('.oy10-cat2-opt');
          if (!opt) return false;
          opt.click();
          return true;
        ''')
        time.sleep(0.3)
        live_prog = driver.execute_script("return (document.getElementById('oy10-intel-center').innerText || '').indexOf('سؤال رقم: 2') !== -1;")
        assert t4 and live_ok and live_prog, f'CAT 2.0 Live failed: t4={t4}, live_ok={live_ok}, live_prog={live_prog}'
        driver.save_screenshot(str(SHOT_DIR / 'v10_cat2_examlab_desktop.png'))

        # 6. Tab 5: Benchmark Lab
        driver.execute_script("document.querySelector('[data-v10tab=\"benchmark\"]').click();")
        time.sleep(0.5)
        t5 = driver.execute_script("var t=document.getElementById('oy10-intel-center').innerText; return t.indexOf('8/8')!==-1 && t.indexOf('PASS')!==-1;")
        assert t5, 'Benchmark Lab tab failed'
        driver.save_screenshot(str(SHOT_DIR / 'v10_benchmark_desktop.png'))

        # 7. Mobile viewport (390x844)
        driver.set_window_size(390, 844)
        time.sleep(0.4)
        mob = driver.execute_script("""
          var nav = document.getElementById('oy8-bnav');
          var nr = nav ? nav.getBoundingClientRect() : null;
          return {
            overflow: document.documentElement.scrollWidth - window.innerWidth,
            bnavVisible: !!(nr && nr.height >= 48 && nr.bottom <= window.innerHeight + 2)
          };
        """)
        assert mob['overflow'] <= 4 and mob['bnavVisible'], mob
        driver.save_screenshot(str(SHOT_DIR / 'v10_intelligence_mobile.png'))

        # 8. Zero SEVERE console errors
        severe = [l for l in driver.get_log('browser') if l.get('level') == 'SEVERE']
        assert len(severe) == 0, f'SEVERE console errors: {severe}'

        print('PASS: OYOUN v10.0.0 Intelligence Center Browser E2E (8/8 checks, 0 SEVERE console errors, 5 screenshots saved)')
    finally:
        if driver:
            driver.quit()
        srv.terminate()

if __name__ == '__main__':
    main()
