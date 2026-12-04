"""Ek Table v4 automated checks (a guest's journey, as a stranger would use it).
Usage: python tests/test_app.py http://127.0.0.1:8080/ [chromium,firefox,webkit]
Exit code 0 = all passed. Screenshots of failures go to test-results/."""
import sys, os
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8080/'
BROWSERS = (sys.argv[2] if len(sys.argv) > 2 else 'chromium').split(',')
VIEWS = {'phone-small': (320, 640), 'phone': (390, 844), 'laptop': (1440, 900)}
os.makedirs('test-results', exist_ok=True)
results = []

def fresh(pg):
    pg.goto(URL); pg.wait_for_timeout(500); pg.evaluate("localStorage.clear()"); pg.reload(); pg.wait_for_timeout(700)

def join(pg, name='Priya'):
    pg.fill('#nm', name); pg.click('[data-form=join] button[type=submit]'); pg.wait_for_timeout(300)
    for _ in range(3):
        if pg.locator('[data-act=gnext]').count(): pg.click('[data-act=gnext]'); pg.wait_for_timeout(150)

def add(pg, dish, who=None, qty=1):
    pg.click(f'[data-act=add][data-v={dish}]'); pg.wait_for_timeout(150)
    if who: pg.click(f'[data-act=f-for][data-v={who}]')
    for _ in range(qty - 1): pg.click('[data-act=f-inc]')
    pg.click('[data-act=f-add]'); pg.wait_for_timeout(150)

def add_nani(pg):
    pg.click('[data-act=add][data-v=dal_tadka]'); pg.click('[data-act=newperson]'); pg.fill('#pn', 'Nani')
    pg.click('[data-act=need][data-v=jain]'); pg.click('[data-act=psave]'); pg.wait_for_timeout(200)

def t_join_and_guide(pg):
    fresh(pg); assert pg.locator('#nm').is_visible(), 'name box not visible'
    pg.fill('#nm', 'Priya'); pg.click('[data-form=join] button[type=submit]'); pg.wait_for_timeout(300)
    assert pg.locator('.guide').count() == 1, 'welcome guide did not appear'
    pg.click('[data-act=gskip]'); pg.wait_for_timeout(200)
    assert pg.locator('.dish').count() >= 30, 'menu did not show dishes'

def t_jain_warning(pg):
    fresh(pg); join(pg); add_nani(pg)
    assert pg.locator('.warnbox').count() == 1, 'no warning when adding a non-Jain dish for Nani (Jain)'
    pg.click('[data-act=swap][data-v=jain_dal_tadka]'); pg.wait_for_timeout(150)
    assert pg.locator('.warnbox').count() == 0, 'warning still shown after choosing the Jain dish'
    pg.click('[data-act=f-add]')
    st = pg.evaluate("EK.state"); nani = [p for p in st['people'] if p['name'] == 'Nani'][0]
    assert any(c['dish'] == 'jain_dal_tadka' and c['for'] == nani['id'] for c in st['cart']), 'Jain dal not in cart for Nani'

def t_send_confirm_track(pg):
    fresh(pg); join(pg); add(pg, 'paneer_tikka'); add(pg, 'sweet_lassi', 'TABLE', 2)
    pg.click('[data-act=tab][data-v=table]'); pg.click('[data-act=send]'); pg.wait_for_timeout(300)
    assert pg.locator('.trk').count() == 1, 'tracker did not appear after sending'
    pg.evaluate("EK.confirmAll()"); pg.evaluate("EK.advance(5)"); pg.wait_for_timeout(1300)
    assert 'Confirmed' in pg.locator('.trk').inner_text() or 'kitchen' in pg.locator('.trk').inner_text().lower(), 'tracker did not move on after Ravi confirmed'
    pg.evaluate("EK.advance(60)"); pg.wait_for_timeout(1300)
    assert 'All served' in pg.locator('.trk').inner_text(), 'round not shown as served'

def t_double_send(pg):
    fresh(pg); join(pg); add(pg, 'masala_chai'); pg.click('[data-act=tab][data-v=table]')
    pg.evaluate("document.querySelector('[data-act=send]').click(); const b=document.querySelector('[data-act=send]'); b && b.click();")
    pg.wait_for_timeout(300); n = pg.evaluate("EK.state.rounds.length")
    assert n == 1, f'double tap on Send made {n} rounds'

def t_bill(pg):
    fresh(pg); join(pg); add(pg, 'paneer_tikka'); add(pg, 'sweet_lassi', 'TABLE', 2); add(pg, 'butter_naan', 'TABLE', 2)
    pg.click('[data-act=tab][data-v=table]'); pg.click('[data-act=send]'); pg.evaluate("EK.confirmAll()")
    pg.click('[data-act=tab][data-v=bill]'); pg.wait_for_timeout(300)
    # 320 + 240 + 140 = 700; Starter Combo 580 saves 120 -> 580; GST 5% = 29 -> 609
    txt = pg.locator('#main').inner_text()
    assert '609' in txt and '120' in txt, 'bill total or combo saving wrong (expected ₹609 with ₹120 combo saving)'
    pg.click('[data-act=sc][data-v="5"]'); pg.wait_for_timeout(200)
    assert '₹639' in pg.locator('#main').inner_text(), 'service charge 5% not applied correctly (expected ₹639)'

def t_reload_keeps(pg):
    fresh(pg); join(pg); add(pg, 'paneer_tikka'); n = pg.evaluate("EK.state.cart.length")
    pg.reload(); pg.wait_for_timeout(800)
    assert pg.evaluate("EK.state.cart.length") == n and pg.evaluate("!!EK.state.me"), 'order lost after reload'

def t_large_text_fit(pg):
    fresh(pg); join(pg); add(pg, 'paneer_tikka'); pg.evaluate("EK.state.big=true; EK.render()")
    for tab in ['menu', 'table', 'track', 'bill']:
        pg.click(f'[data-act=tab][data-v={tab}]'); pg.wait_for_timeout(200)
        over = pg.evaluate("(()=>{const m=document.querySelector('#main'); return m.scrollWidth-m.clientWidth})()")
        assert over <= 2, f'{tab}: content spills sideways by {over}px with large text'

def t_hindi(pg):
    fresh(pg); pg.click('[data-act=lang][data-v=hi]'); pg.wait_for_timeout(200)
    assert 'टेबल' in pg.locator('#app').inner_text(), 'Hindi not shown'

def t_waiter(pg):
    fresh(pg); join(pg); add(pg, 'paneer_tikka')
    pg.click('[data-act=tab][data-v=table]'); pg.click('[data-act=role][data-v=waiter]'); pg.wait_for_timeout(300)
    pg.click('[data-act=role][data-v=guest]'); pg.wait_for_timeout(200); pg.click('[data-act=tab][data-v=table]'); pg.click('[data-act=send]')
    pg.click('[data-act=role][data-v=waiter]'); pg.wait_for_timeout(300)
    assert pg.locator('[data-act=wconfirm]').count() == 1, 'round not visible on the waiter screen'
    pg.evaluate("document.querySelector('[data-act=wconfirm]').click()"); pg.wait_for_timeout(300)
    assert pg.evaluate("!!EK.state.rounds[0].confirmedAt"), 'waiter could not confirm the round'

def t_staff_views(pg):
    fresh(pg); join(pg)
    for r in ['kitchen', 'counter', 'waiter', 'guest']:
        pg.click(f'[data-act=role][data-v={r}]'); pg.wait_for_timeout(250)
        assert pg.locator('.rolebar [aria-current]').inner_text().strip().lower().startswith(r[:4]), f'{r} view did not open'

def t_photos(pg):
    fresh(pg); join(pg); pg.wait_for_timeout(5000)
    for _ in range(6): pg.mouse.wheel(0, 1500); pg.wait_for_timeout(600)
    broken = pg.evaluate("[...document.querySelectorAll('img.photo')].filter(i=>i.complete && i.naturalWidth===0).length")
    loaded = pg.evaluate("[...document.querySelectorAll('img.photo')].filter(i=>i.naturalWidth>0).length")
    print(f'   photos loaded: {loaded}')
    assert broken == 0, f'{broken} dish photos are broken (should fall back to drawings)'

CHECKS = [('join-and-guide', t_join_and_guide), ('jain-warning-and-swap', t_jain_warning), ('send-confirm-track', t_send_confirm_track),
          ('double-send-one-round', t_double_send), ('bill-combo-gst-service', t_bill), ('reload-keeps-order', t_reload_keeps),
          ('large-text-fits', t_large_text_fit), ('hindi', t_hindi), ('waiter-confirms', t_waiter), ('staff-views-open', t_staff_views), ('dish-photos-or-fallback', t_photos)]

with sync_playwright() as p:
    for bname in BROWSERS:
        exe = os.environ.get('PW_CHROMIUM') if bname == 'chromium' else None
        browser = getattr(p, bname).launch(**({'executable_path': exe, 'args': ['--no-sandbox']} if exe else {}))
        for vname, (w, h) in VIEWS.items():
            ctx = browser.new_context(viewport={'width': w, 'height': h}); pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e, errs=errs: errs.append(str(e)[:200]))
            pg.on('dialog', lambda d: d.accept())
            tag = f'{bname}-{vname}'
            for name, fn in CHECKS:
                try: fn(pg); results.append((tag, name, 'PASS', ''))
                except Exception as e:
                    results.append((tag, name, 'FAIL', str(e).split('\n')[0][:250]))
                    try: pg.screenshot(path=f'test-results/{tag}-{name}.png')
                    except Exception: pass
            results.append((tag, 'no-js-errors', 'PASS' if not errs else 'FAIL', '; '.join(errs[:3])))
            ctx.close()
        browser.close()

fails = [r for r in results if r[2] == 'FAIL']
lines = ['| Browser / screen | Check | Result | Detail |', '|---|---|---|---|'] + [f'| {a} | {b} | {"✅" if c=="PASS" else "❌"} {c} | {d} |' for a, b, c, d in results]
report = f'## Ek Table automated checks: {len(results)-len(fails)} passed, {len(fails)} failed\n\n' + '\n'.join(lines) + '\n'
open('test-results/report.md', 'w').write(report); print(report)
if os.environ.get('GITHUB_STEP_SUMMARY'): open(os.environ['GITHUB_STEP_SUMMARY'], 'a').write(report)
sys.exit(1 if fails else 0)
