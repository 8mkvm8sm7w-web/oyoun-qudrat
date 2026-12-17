#!/usr/bin/env python3
"""Real Chromium 156 E2E & Visual Verification for OYOUN v9.8.0 Advanced Psychometric Engine."""
import json
import os
import pathlib
import socket
import subprocess
import sys
import time
from selenium import webdriver
from selenium.webdriver.chrome.options import Options
from selenium.webdriver.chrome.service import Service
from selenium.webdriver.common.by import By

APP_DIR = pathlib.Path('/working_dir/c_c1829f91ae847ad2/work/app')
SHOT_DIR = pathlib.Path('/working_dir/c_c1829f91ae847ad2/artifacts/file_generation/ttl=63d/output/v98_screenshots')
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
        time.sleep(2.2)

        # Dismiss onboarding modal if shown
        driver.execute_script("""
          var b = document.getElementById('oy6-ob-skip');
          if (b) b.click();
        """)
        time.sleep(0.5)

        # 1. Verify OyPsychometrics loaded & engine invariants in real browser
        info = driver.execute_script("""
          var eng = window.OyPsychometrics;
          if (!eng) return { ok: false, err: 'OyPsychometrics missing' };
          var st = eng.getState();
          if (!st) return { ok: false, err: 'getState null' };
          return {
            ok: true,
            version: st.version,
            total: st.counts.total_eligible,
            quant: st.counts.quant_eligible,
            verbal: st.counts.verbal_eligible,
            quarantined: st.counts.quarantined_excluded,
            personas: st.personas.length,
            responses: st.sim.n_responses,
            flagged: st.anomalies.flagged_items_count,
            sampleIds: st.items.slice(0, 18).map(function(x){ return x.id; })
          };
        """)
        assert info['ok'], info
        assert info['total'] == 2438 and info['quant'] == 1268 and info['verbal'] == 1170, info
        assert info['quarantined'] == 6 and info['personas'] == 40 and info['responses'] == 97520, info

        # 2. Seed a realistic 18-item attempt using real eligible IDs & verify Results Screen distribution section
        driver.execute_script("""
          var ids = arguments[0];
          var answers = ids.map(function(id, idx){
            return { id: id, choice: 0, ok: idx % 3 !== 0, correct: idx % 3 !== 0, x: idx % 3 !== 0, ms: 38000 + (idx % 4) * 5000 };
          });
          var att = {
            id: 'att-v98-demo',
            kind: 'exam',
            section: 'mixed',
            date: Date.now(),
            started: Date.now() - 600000,
            ended: Date.now(),
            ok: answers.filter(function(a){ return a.x; }).length,
            total: answers.length,
            score: Math.round((answers.filter(function(a){ return a.x; }).length / answers.length) * 100),
            answers: answers
          };
          var hist = JSON.parse(localStorage.getItem('qv2.history') || '[]');
          hist.unshift(att);
          localStorage.setItem('qv2.history', JSON.stringify(hist));
        """, info['sampleIds'])

        driver.get(base + '#/result/att-v98-demo')
        time.sleep(1.4)
        res_check = driver.execute_script("""
          var el = document.getElementById('oy98-results-dist');
          if (!el) return { found: false };
          el.scrollIntoView({ behavior: 'instant', block: 'center' });
          var txt = el.innerText || '';
          return {
            found: true,
            hasTitle: txt.indexOf('التحليل الإحصائي لتوزيع الدرجات') !== -1,
            hasSynthScore: txt.indexOf('درجة OYOUN المعيارية التجريبية') !== -1,
            hasDisclaimer: txt.indexOf('هذه النتائج مبنية على محاكاة إحصائية لطلاب افتراضيين داخل OYOUN') !== -1,
            svgCount: el.querySelectorAll('svg').length
          };
        """)
        assert res_check['found'] and res_check['hasTitle'] and res_check['hasSynthScore'] and res_check['hasDisclaimer'] and res_check['svgCount'] >= 1, res_check
        time.sleep(0.3)
        driver.save_screenshot(str(SHOT_DIR / 'results_distribution_desktop.png'))

        # 3. Verify Psychometrics-to-Planning integration in #/plan
        driver.get(base + '#/plan')
        time.sleep(1.3)
        plan_check = driver.execute_script("""
          var el = document.getElementById('oy98-plan-signals');
          return { found: !!el, textLen: el ? el.innerText.length : 0 };
        """)
        assert plan_check['found'] and plan_check['textLen'] > 60, plan_check

        # 4. Verify #/psychometrics Dashboard + all 5 tabs
        driver.get(base + '#/psychometrics')
        time.sleep(1.2)
        dash_overview = driver.execute_script("""
          var el = document.getElementById('oy98-dashboard');
          if (!el) return { found: false };
          return {
            found: true,
            svgs: el.querySelectorAll('svg').length,
            has2438: (el.innerText || '').indexOf('2438') !== -1,
            hasDisclaimer: (el.innerText || '').indexOf('هذه النتائج مبنية على محاكاة إحصائية لطلاب افتراضيين داخل OYOUN') !== -1
          };
        """)
        assert dash_overview['found'] and dash_overview['svgs'] >= 2 and dash_overview['has2438'] and dash_overview['hasDisclaimer'], dash_overview
        driver.save_screenshot(str(SHOT_DIR / 'psychometrics_overview_desktop.png'))

        # Tab: Personas (40 rows)
        driver.execute_script("document.querySelector('[data-tab=\"personas\"]').click();")
        time.sleep(0.5)
        p_rows = driver.execute_script("return document.querySelectorAll('#oy98-dashboard tbody tr').length;")
        assert p_rows == 40, f'Expected 40 persona rows, got {p_rows}'

        # Tab: IRT & Balanced Forms + regenerate button
        driver.execute_script("document.querySelector('[data-tab=\"irt\"]').click();")
        time.sleep(0.5)
        irt_ok = driver.execute_script("""
          var t = document.getElementById('oy98-dashboard').innerText;
          var btn = document.getElementById('oy98-regen-forms');
          if (btn) btn.click();
          return t.indexOf('1PL') !== -1 && t.indexOf('2PL') !== -1 && t.indexOf('3PL') !== -1 && !!btn;
        """)
        assert irt_ok, 'IRT tab check failed'
        time.sleep(0.4)
        driver.save_screenshot(str(SHOT_DIR / 'psychometrics_irt_forms_desktop.png'))

        # Tab: Anomalies -> click first item button -> jumps to Inspector
        driver.execute_script("document.querySelector('[data-tab=\"anomalies\"]').click();")
        time.sleep(0.5)
        driver.execute_script("document.querySelector('#oy98-dashboard .oy98-inspect-btn').click();")
        time.sleep(0.5)
        insp_ok = driver.execute_script("""
          var t = document.getElementById('oy98-dashboard').innerText;
          return t.indexOf('بطاقة السؤال:') !== -1 && t.indexOf('مبرر معامل التخمين:') !== -1;
        """)
        assert insp_ok, 'Item inspector check failed'
        driver.save_screenshot(str(SHOT_DIR / 'psychometrics_inspector_desktop.png'))

        # 5. Mobile viewport (390x844) checks
        driver.set_window_size(390, 844)
        time.sleep(0.5)
        mob_psy = driver.execute_script("""
          var nav = document.getElementById('oy8-bnav');
          var nr = nav ? nav.getBoundingClientRect() : null;
          return {
            overflow: document.documentElement.scrollWidth - window.innerWidth,
            bnavVisible: !!(nr && nr.height >= 48 && nr.bottom <= window.innerHeight + 2)
          };
        """)
        assert mob_psy['overflow'] <= 4, f'Mobile horizontal overflow on #/psychometrics: {mob_psy}'
        assert mob_psy['bnavVisible'], f'Bottom nav not visible on mobile #/psychometrics: {mob_psy}'
        driver.save_screenshot(str(SHOT_DIR / 'psychometrics_mobile.png'))

        driver.get(base + '#/result/att-v98-demo')
        time.sleep(1.2)
        driver.execute_script("var el=document.getElementById('oy98-results-dist'); if(el) el.scrollIntoView({behavior:'instant',block:'start'});")
        time.sleep(0.4)
        mob_res = driver.execute_script("return document.documentElement.scrollWidth - window.innerWidth;")
        assert mob_res <= 4, f'Mobile horizontal overflow on results: {mob_res}'
        driver.save_screenshot(str(SHOT_DIR / 'results_distribution_mobile.png'))

        # 6. Check 0 SEVERE browser console errors
        logs = driver.get_log('browser')
        severe = [l for l in logs if l.get('level') == 'SEVERE']
        assert len(severe) == 0, f'SEVERE console errors: {severe}'

        print('PASS: OYOUN v9.8.0 Psychometrics Browser E2E (8/8 checks, 0 SEVERE console errors, 5 screenshots saved)')
    finally:
        if driver:
            driver.quit()
        srv.terminate()

if __name__ == '__main__':
    main()
