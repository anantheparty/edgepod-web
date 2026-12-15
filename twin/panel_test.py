"""Exercise a real pointer, touchscreen and keyboard across telemetry refreshes."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent
url=os.environ.get('PANEL_URL','http://127.0.0.1:5106/').rstrip('/')+'/'
errors=[]
with sync_playwright() as p:
    browser=p.chromium.launch(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    for mobile in (False,True):
        pg=browser.new_page(viewport={'width':390,'height':844} if mobile else {'width':1280,'height':800},
                            is_mobile=mobile,has_touch=mobile,reduced_motion='reduce')
        pg.set_default_timeout(12000)
        pg.on('pageerror',lambda e:errors.append(e.stack))
        pg.route(url,lambda r:r.fulfill(path=root/'.work/index.html',content_type='text/html'))
        pg.goto(url)
        pg.wait_for_selector('#loader',state='hidden')
        pg.wait_for_selector('#sync[data-online=true]')
        pg.click('#dock [data-view=agent]')
        pg.wait_for_selector('body[data-level=exploded] #anchors button:visible')
        def offset(selector):
            return pg.eval_on_selector(selector,'e=>e.offsetTop')
        def drag(selector,amount):
            box=pg.locator(selector).bounding_box()
            x,y=box['x']+box['width']/2,box['y']+9
            if mobile:
                session=pg.context.new_cdp_session(pg)
                for event,delta in [('touchStart',0),('touchMove',amount/2),('touchMove',amount),('touchEnd',0)]:
                    points=[] if event=='touchEnd' else [{'x':x,'y':y+delta}]
                    session.send('Input.dispatchTouchEvent',dict(type=event,touchPoints=points))
                session.detach()
            else:
                pg.mouse.move(x,y)
                pg.mouse.down()
                pg.mouse.move(x,y+amount,steps=4)
                pg.mouse.up()
            pg.wait_for_timeout(180)
        pg.click('#linkPanel')
        before=offset('#connections')
        drag('#moveLinks',75)
        assert abs(offset('#connections')-before-75)<3,(mobile,before,offset('#connections'))
        pg.click('#linkPanel')
        pg.click('#dock [data-view=agent]')
        pg.wait_for_selector('#portPins button:visible')
        pg.click('#rear')
        pg.click('.unitGrid [data-unit=psu1]')
        before=offset('#inspector')
        delta=-145 if mobile else 164
        drag('#moveInfo',delta)
        y=offset('#inspector')
        assert abs(y-before-delta)<3,(mobile,before,y)
        pg.wait_for_timeout(5300)
        assert offset('#inspector')==y and '/agent/psu1' in pg.inner_text('.portDetail')
        drag('#moveInfo',-delta)
        assert abs(offset('#inspector')-before)<3
        pg.focus('#moveInfo')
        pg.keyboard.press('ArrowDown')
        assert abs(offset('#inspector')-before-24)<3
        pg.keyboard.press('End')
        pg.set_viewport_size({'width':844,'height':390} if mobile else {'width':940,'height':600})
        pg.wait_for_timeout(500)
        bounds=pg.locator('#moveInfo').bounding_box()
        assert bounds and bounds['y']+bounds['height']<pg.viewport_size['height'],bounds
        pg.keyboard.press('Home')
        assert offset('#inspector')<30
        pg.click('#close')
        pg.click('#linkPanel')
        assert pg.is_visible('#moveLinks')
        print('PASS', 'touch' if mobile else 'mouse', 'resize, key controls and selection after refresh',flush=True)
        pg.close()
    browser.close()
assert not errors,errors
