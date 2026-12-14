"""Test loss of browser connectivity and the graphics context, without touching a host."""
from pathlib import Path
import os
import sys
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    page=b.new_page(viewport={'width':1440,'height':900},locale='zh-CN',reduced_motion='reduce')
    errors=[]
    page.on('pageerror',lambda e:errors.append(e.stack))
    url=os.environ.get('PANEL_URL','http://127.0.0.1:5106/').rstrip('/')+'/'
    if '--staged' in sys.argv:
        page.route(url,lambda r:r.fulfill(path=Path(__file__).parent/'.work/index.html',content_type='text/html'))
    page.goto(url)
    page.wait_for_selector('#sync[data-online=true]')
    page.wait_for_selector('#loader',state='hidden')
    for level in ('exploded','inside'):
        page.click('#anchors [data-view=gpu2]')
        page.wait_for_selector(f'body[data-level={level}]')
        page.wait_for_selector('#anchors button:visible' if level=='exploded' else '#anchors[hidden]',state='attached')
    # Wait until the GPU frame has reached the same pose as the DOM inspector.
    page.mouse.move(524,400)
    page.wait_for_selector('#tip:has-text("GPU 3")',timeout=6000)
    page.mouse.click(524,400)
    selected=page.locator('.slots [aria-pressed=true]')
    assert selected.get_attribute('data-slot',timeout=3000)=='3'
    print('raycast selected GPU 3',flush=True)
    page.route('**/api/status',lambda r:r.abort())
    page.wait_for_selector('#sync[data-online=retry]', timeout=13000)
    assert page.inner_text('#sync')=='同步延迟' and '重试中' in page.inner_text('#detail')
    assert selected.get_attribute('data-slot')=='3'
    print('retaining sample on first missed request',flush=True)
    page.wait_for_function('document.querySelector("#sync").textContent==="正在重连"',timeout=20000)
    assert selected.get_attribute('data-slot')=='3' and '暂无遥测' in page.inner_text('#detail')
    print('stale values hidden after repeated failure',flush=True)
    page.unroute('**/api/status')
    page.wait_for_selector('#sync[data-online=true]',timeout=13000)
    assert selected.get_attribute('data-slot')=='3'
    print('restored',page.inner_text('#sync'),flush=True)
    page.click('#close')
    page.wait_for_timeout(800)
    page.evaluate('window.ext=document.querySelector("#world").getContext("webgl2").getExtension("WEBGL_lose_context");window.ext.loseContext()')
    page.wait_for_selector('#fallback:visible')
    page.wait_for_timeout(500)
    page.evaluate('window.ext.restoreContext()')
    page.wait_for_selector('#anchors button:visible',timeout=12000)
    print('context recovered',flush=True)
    assert not errors,errors
    b.close()
