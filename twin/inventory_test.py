"""Simulate DAC moves and DIMM changes in a local staged build. No host access."""
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
sys.path.insert(0, str(root.parent))
import demo
from panel import NODES_META

url = os.environ.get('PANEL_URL', 'http://127.0.0.1:5106/').rstrip('/') + '/'
data = demo.snapshot(NODES_META)
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    pg = b.new_page(viewport={'width': 1440, 'height': 900}, locale='zh-CN')
    pg.set_default_timeout(15000)
    pg.on('pageerror', lambda e: errors.append(e.stack))
    pg.route(url, lambda r: r.fulfill(path=root/'.work/index.html', content_type='text/html'))
    pg.route('**/api/status', lambda r: r.fulfill(json=data))
    pg.goto(url)
    pg.wait_for_selector('#loader', state='hidden')
    pg.click('#anchors [data-view=agent]')
    pg.wait_for_selector('body[data-level=exploded] #anchors button:visible')
    pg.click('#dock [data-view=agent]')
    pg.click('#portPins [data-port="4"]')
    assert 'GPU-2' in pg.inner_text('.portDetail')
    assert '演示配对' in pg.inner_text('.portDetail')
    assert '14 / 32' in pg.inner_text('#detail')
    # Keep the selected jack fixed, move the cables and change one module.
    data['dac_peers']['gpu1']['agent'] = 'ens9f0np0'
    data['dac_peers']['gpu2']['agent'] = 'ens9f1np1'
    data['nodes'][2]['layout']['dimm_mib'][0][1] = 32768
    data['ts'] += 5
    pg.wait_for_selector('.portDetail:has-text("GPU-1")')
    pg.wait_for_selector('#portPins [data-port="4"][aria-pressed=true]:has-text("GPU-1")')
    assert '15 / 32' in pg.inner_text('#detail')
    pg.click('#portPins [data-port="5"]')
    assert 'ens9f1np1' in pg.inner_text('.portDetail')
    data['dac_peers'] = {}
    data['ts'] += 5
    pg.wait_for_selector('.portDetail:has-text("接线示意")')
    assert 'GPU-2' in pg.inner_text('.portDetail')
    pg.click('#dock [data-view=gpu1]')
    pg.wait_for_selector('#portPins button:visible:has-text("NDR 1")')
    assert '24 / 32' in pg.inner_text('#detail')
    pg.click('[data-slot="3"]')
    pg.wait_for_timeout(600)
    assert 'GPU 3' in pg.inner_text('#detail')
    pg.click('#close')
    pg.wait_for_selector('body[data-level=exploded] #anchors button:visible')
    pg.click('#rack')
    pg.wait_for_selector('body[data-level=rack] #anchors button:visible')
    assert not errors, errors
    b.close()
print('PASS: animated views, port reassignment, DIMMs, loss of evidence, rack return')
