"""Ek Table automated checks. Runs in GitHub Actions (or locally) against a local web server.
Usage: python tests/test_app.py http://127.0.0.1:8080/ [chromium,firefox,webkit]
Exit code 0 = all passed. Screenshots of failures go to test-results/."""
import sys, os, json, traceback
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8080/'
BROWSERS = (sys.argv[2] if len(sys.argv) > 2 else 'chromium').split(',')
VIEWS = {'phone-small': (320, 640), 'phone': (390, 844), 'laptop': (1440, 900)}
IGNORE = ('fonts.googleapis', 'fonts.gstatic', 'ERR_TUNNEL', 'ERR_NAME_NOT_RESOLVED', 'net::ERR_INTERNET_DISCONNECTED')
os.makedirs('test-results', exist_ok=True)
results = []

def run(name, fn, page, tag):
    try:
        fn(page); results.append((tag, name, 'PASS', ''))
    except Exception as e:
        results.append((tag, name, 'FAIL', str(e)[:300]))
        try: page.screenshot(path=f'test-results/{tag}-{name}.png')
        except Exception: pass

def fresh(page):
    page.goto(URL); page.wait_for_timeout(1200)
    page.evaluate("()=>{ try{ localStorage.clear(); }catch(e){} }"); page.reload(); page.wait_for_timeout(1200)

def to_scene(page, sid):
    i = page.evaluate("id=>EK_DEBUG.SCENES.findIndex(s=>s.id===id)", sid)
    assert i >= 0, f'scene {sid} not found'
    page.evaluate("i=>EK_DEBUG.enterScene(i,true)", i)
    page.evaluate("()=>{EK_DEBUG.playScene(); for(let k=0;k<12;k++){const S=EK_DEBUG.STORY(), sc=EK_DEBUG.SCENES[S.scene]; if(S.step<sc.steps.length) EK_DEBUG.doMyTap();}}")
    page.wait_for_timeout(300)

# ---- the checks ----
def t_loads(page):
    fresh(page)
    assert page.locator('#frames').count() == 1, 'app shell missing'
    assert page.evaluate("()=>!!window.EK_DEBUG"), 'app script did not start'

def t_all_scenes(page):
    fresh(page); n = page.evaluate("()=>EK_DEBUG.SCENES.length")
    page.evaluate("()=>EK_DEBUG.enterScene(0,true)")
    for i in range(n):
        if i: page.evaluate("()=>EK_DEBUG.nextScene()")
        page.evaluate("()=>{EK_DEBUG.playScene(); for(let k=0;k<12;k++){const S=EK_DEBUG.STORY(), sc=EK_DEBUG.SCENES[S.scene]; if(S.step<sc.steps.length) EK_DEBUG.doMyTap();}}")
    assert n >= 50, f'only {n} scenes'

def t_bill_total(page):
    fresh(page); to_scene(page, 'S42')
    page.evaluate("()=>{EK_DEBUG.setPrimary('rahul',null); EK_DEBUG.devPatch('rahul',{tab:'bill',lang:'en',size:1});}")
    page.wait_for_timeout(800)
    txt = page.locator('#frame-0').inner_text()
    assert '7,347' in txt, 'bill total ₹7,347 not shown on the Bill tab'

def t_one_round_on_double_send(page):
    fresh(page); to_scene(page, 'S12')
    rounds = page.evaluate("()=>EK_DEBUG.getState().s.rounds.length")
    assert rounds == 1, f'expected 1 round after double Send, got {rounds}'

def t_reload_keeps_order(page):
    fresh(page); to_scene(page, 'S11')
    before = page.evaluate("()=>Object.keys(EK_DEBUG.getState().s.items).length")
    page.reload(); page.wait_for_timeout(1500)
    after = page.evaluate("()=>Object.keys(EK_DEBUG.getState().s.items).length")
    assert before > 0 and after == before, f'items before reload {before}, after {after}'

def t_tracker(page):
    fresh(page); to_scene(page, 'S27')
    page.evaluate("()=>{EK_DEBUG.setPrimary('priya',null); EK_DEBUG.devPatch('priya',{tab:'table',lang:'en',size:1});}")
    page.wait_for_timeout(800)
    assert page.locator('#frame-0 .trk').count() >= 1, 'live order tracker not shown after round confirmed'

def t_no_sideways_scroll_big_text(page):
    fresh(page); to_scene(page, 'S11')
    page.evaluate("()=>{EK_DEBUG.setPrimary('priya',null); EK_DEBUG.devPatch('priya',{tab:'table',size:2});}")
    page.wait_for_timeout(800)
    over = page.evaluate("()=>{const m=document.querySelector('#frame-0 .g-main'); return m? m.scrollWidth - m.clientWidth : 0}")
    assert over <= 2, f'content spills sideways by {over}px at 200% text'

def t_languages(page):
    fresh(page); to_scene(page, 'S05')
    for lang in ['hi', 'kn', 'ta', 'te', 'en']:
        page.evaluate("l=>{EK_DEBUG.setPrimary('priya',null); EK_DEBUG.devPatch('priya',{lang:l, tab:'menu'});}", lang)
        page.wait_for_timeout(400)
        assert page.locator('#frame-0 .g').count() == 1, f'guest app did not render in {lang}'

CHECKS = [('loads', t_loads), ('all-54-scenes', t_all_scenes), ('bill-total', t_bill_total), ('double-send-one-round', t_one_round_on_double_send),
          ('reload-keeps-order', t_reload_keeps_order), ('live-tracker', t_tracker), ('no-sideways-scroll-200pct', t_no_sideways_scroll_big_text), ('5-languages', t_languages)]

with sync_playwright() as p:
    for bname in BROWSERS:
        exe = os.environ.get('PW_CHROMIUM') if bname == 'chromium' else None
        browser = getattr(p, bname).launch(**({'executable_path': exe, 'args': ['--no-sandbox']} if exe else {}))
        for vname, (w, h) in VIEWS.items():
            ctx = browser.new_context(viewport={'width': w, 'height': h})
            page = ctx.new_page(); errs = []
            page.on('pageerror', lambda e, errs=errs: errs.append('JS error: ' + str(e)[:200]))
            page.on('console', lambda m, errs=errs: m.type == 'error' and not any(x in m.text for x in IGNORE) and errs.append('console: ' + m.text[:200]))
            tag = f'{bname}-{vname}'
            checks = CHECKS if vname != 'laptop' else CHECKS[:2]
            for name, fn in checks: run(name, fn, page, tag)
            results.append((tag, 'no-js-errors', 'PASS' if not errs else 'FAIL', '; '.join(errs[:3])))
            ctx.close()
        browser.close()

fails = [r for r in results if r[2] == 'FAIL']
lines = ['| Browser / screen | Check | Result | Detail |', '|---|---|---|---|'] + [f'| {a} | {b} | {"✅" if c=="PASS" else "❌"} {c} | {d} |' for a, b, c, d in results]
report = f'## Ek Table automated checks: {len(results)-len(fails)} passed, {len(fails)} failed\n\n' + '\n'.join(lines) + '\n'
open('test-results/report.md', 'w').write(report); print(report)
if os.environ.get('GITHUB_STEP_SUMMARY'): open(os.environ['GITHUB_STEP_SUMMARY'], 'a').write(report)
sys.exit(1 if fails else 0)
