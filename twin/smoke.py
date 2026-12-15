"""Browser smoke tests. Uses only the existing read-only status endpoint."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
import sys
root=Path(__file__).resolve().parent
out=root/'.work'
out.mkdir(exist_ok=True)
public='--public' in sys.argv
url=os.environ.get('PANEL_URL','http://127.0.0.1:5106/').rstrip('/')+'/'
errors=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    def open_page(w,h,flat=False):
        page=b.new_page(viewport={'width':w,'height':h},locale='zh-CN',reduced_motion='reduce',is_mobile=w<600,has_touch=w<600)
        page.on('pageerror',lambda err: errors.append(err.stack))
        page.on('console',lambda msg: errors.append(msg.text[:480]) if msg.type=='error' and not flat else None)
        if not public:
            page.route(url,lambda r:r.fulfill(path=out/'index.html',content_type='text/html'))
        if flat:
            page.add_init_script('''const orig=HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:orig.call(this,type,...args)}''')
        page.set_default_timeout(10000)
        # Observe the browser's real audio graph without replacing playback.
        page.add_init_script('''
        window.filters=[];window.pans=[];
        for(const [key,list] of [['createBiquadFilter',filters],['createStereoPanner',pans]]){
          const fn=AudioContext.prototype[key];
          AudioContext.prototype[key]=function(...args){const n=fn.apply(this,args);list.push(n);return n};
        }
        const compressor=AudioContext.prototype.createDynamicsCompressor;
        AudioContext.prototype.createDynamicsCompressor=function(...args){
          const n=compressor.apply(this,args);
          window.analyser=this.createAnalyser();n.connect(analyser);return n;
        };
        window.level=()=>{
          const samples=new Float32Array(analyser.fftSize);
          analyser.getFloatTimeDomainData(samples);
          return Math.sqrt(samples.reduce((s,v)=>s+v*v,0)/samples.length);
        }
        ''')
        page.goto(url,wait_until='domcontentloaded',timeout=45000)
        page.wait_for_selector('#sync[data-online=true]')
        page.wait_for_selector('#loader',state='hidden')
        assert page.locator('body.flat').count()==int(flat),errors
        assert page.locator('.kpi').count()==6
        return page
    page=open_page(1440,900)
    def shot(label):
        page.wait_for_timeout(400)
        page.screenshot(path=str(out/(('public-' if public else 'test-')+label+'.png')))
        print('OK',label,flush=True)
    page.wait_for_selector('#anchors button',state='visible')
    assert page.locator('#anchors button:visible').count()==4
    def check_level(name):
        page.wait_for_selector(f'body[data-level={name}]')
        page.wait_for_timeout(450)
    check_level('rack')
    assert not page.locator('#xray').count()
    shot('rack')
    page.click('#room')
    check_level('room')
    assert '11 / 12 U' in page.inner_text('#roomBadge')
    assert page.locator('#roomUnits button:visible').count()==4
    shot('room')
    page.click('#roomBadge')
    check_level('rack')
    assert page.get_attribute('#audio','aria-pressed')=='false'
    page.click('#audio')
    page.wait_for_selector('#audio[aria-pressed=true]')
    page.wait_for_function('filters[0].frequency.value<1100 && pans.length===3')
    if page.locator('#anchors [data-view]:not([data-view=router]) [data-online=true]').count():
        page.wait_for_function('level()>0.00001')
    print('rack audio',page.evaluate('[level(),filters[0].frequency.value]'),flush=True)
    page.mouse.click(830,430)
    check_level('exploded')
    assert page.locator('#anchors button:visible').count()==4
    assert not page.is_visible('#inspector')
    page.wait_for_function('filters[0].frequency.value>5000')
    print('open audio',page.evaluate('[level(),filters[0].frequency.value,pans.map(n=>n.pan.value)]'),flush=True)
    shot('exploded')
    page.mouse.move(639,210)
    page.keyboard.down('Space')
    assert page.locator('#lens').is_visible()
    shot('lens')
    page.keyboard.up('Space')
    page.mouse.click(639,210)
    check_level('inside')
    page.click('#audio')
    page.wait_for_selector('#audio[aria-pressed=false]')

    assert 'GPU-2' in page.inner_text('#device')
    assert page.is_visible('#heat')
    page.click('[data-metric=util]')
    page.click('[data-metric=temp]')
    for x,y,part in ((460,335,'cpu'),(510,330,'ram')):
        page.mouse.click(x,y)
        assert page.get_attribute(f'[data-part={part}]','aria-pressed')=='true'
        assert page.is_visible('#detail .partDetail')
    if 'Eagle Stream' in page.inner_text('#detail'):
        assert '系统识别' in page.inner_text('.partDetail')
    assert page.locator('.dimmGrid button').count()==16
    page.click('[data-socket="1"]')
    page.click('[data-dimm="13"]')
    assert '/gpu2/cpu2.dimm14' in page.inner_text('.partDetail')
    shot('xray')
    page.wait_for_selector('#portPins button:visible')
    assert page.locator('#portPins button:visible').count()==4
    assert page.locator('.portGrid [data-port]').count()==11
    def check_port(port,*texts):
        page.wait_for_selector(f'.portGrid [data-port="{port}"][aria-pressed=true]',state='attached',timeout=3000)
        detail=page.inner_text('.portDetail')
        assert all(t in detail for t in texts),detail
        assert page.get_attribute('body','data-level')=='inside'
        assert not page.is_visible('#connections')
    # Pick the hardware in the WebGL canvas, not only its HTML shortcuts.
    page.click('#rear')
    page.wait_for_selector('body.rear')
    page.wait_for_timeout(900)
    for x,y,key in [(294,335,'fan1'),(197,315,'cx70'),(332,486,'psu2'),(312,565,'ac2')]:
        page.mouse.click(x,y)
        page.wait_for_selector(f'.unitGrid [data-unit={key}][aria-pressed=true]',state='attached',timeout=3000)
        assert '/gpu2/'+key in page.inner_text('.portDetail'),page.inner_text('.portDetail')
    page.click('.jump [data-unit=psu2]')
    assert '单路状态' in page.inner_text('.portDetail')
    shot('rear')
    page.mouse.click(547,513)
    check_port(8,'LAN 3','未映射')
    page.mouse.click(509,520)
    check_port(6,'管理网','CCR2004')
    page.mouse.click(871,347)
    check_port(4,'25G DAC','Agent','ens9f1np1')
    page.click('.jump [data-unit=cx4]')
    assert 'ConnectX-4 Lx' in page.inner_text('.portDetail')
    page.click('.jump [data-port="5"]')
    check_port(5,'25G · 1','未映射')
    page.click('#rear')
    page.click('#portPins [data-port="2"]')
    check_port(2,'NDR 2','GPU-1','ibs108')
    shot('ports')
    page.click('[data-peer=gpu1]')
    check_port(2,'NDR 2','GPU-2')
    page.click('[data-peer=gpu2]')
    check_port(2,'NDR 2','GPU-1')
    page.click('[data-slot="3"]')
    assert page.get_attribute('[data-slot="3"]','aria-pressed')=='true'
    shot('card')
    page.click('#m4')
    page.wait_for_selector('body.monitor #sample')
    page.focus('#sample')
    page.keyboard.press('ArrowLeft')
    assert page.locator('figcaption output').text_content()
    shot('history')
    assert page.locator('#rowLabels button:visible').count()==4
    for i,id in enumerate(('gpu1','gpu2','agent','router')):
        label=page.locator(f'#rowLabels [data-view={id}]').bounding_box()
        page.mouse.click(label['x']+label['width']/2,173)
        page.wait_for_selector(f'body.monitor #statContent[data-device={id}]')
        assert page.locator('.tile').count()==(8 if i<2 else 4)
        page.click('[data-chart="6"]')
        assert 'CPU' in page.inner_text('.chartLabel')
    page.click('.allStats')
    page.click('#stats [data-view=gpu2]')
    page.click('[data-chart="4"]')
    page.wait_for_selector('body.monitor #statContent[data-device=gpu2]')
    shot('gpu-history')
    page.mouse.click(44,222)
    page.wait_for_selector('body:not(.monitor) #inspector')
    assert page.get_attribute('[data-slot="3"]','aria-pressed')=='true'
    page.mouse.click(130,450)
    check_level('exploded')
    page.mouse.click(130,450)
    check_level('rack')
    for mode in ('exploded','inside'):
        page.click('#anchors [data-view=agent]')
        check_level(mode)
    assert 'Agent' in page.inner_text('#device')
    assert not page.is_visible('#heat')
    page.click('[data-part=ram]')
    assert '内存' in page.inner_text('.partDetail')
    shot('agent')
    page.click('#portPins [data-port="4"]')
    check_port(4,'GPU-2','ens9f0np0')
    assert page.locator('#portPins button:visible').count()==3
    page.click('#dock [data-view=router]')
    assert 'RJ45' in page.inner_text('#detail')
    page.wait_for_selector('#portPins button:visible:has-text("RJ45")')
    assert page.locator('.portGrid [data-port]').count()==19
    assert page.locator('#portPins button:visible').count()==3
    page.mouse.click(521,496)
    check_port(13,'RJ45 · 13','未映射')
    page.mouse.click(520,505)
    check_port(12,'RJ45 · 14','未映射')
    page.click('#portPins [data-port="1"]')
    check_port(1,'GPU-2','ens31f0')
    page.click('.portGrid [data-port="17"]')
    check_port(17,'SFP+ · 2','未映射')
    page.click('#close')
    check_level('exploded')
    assert page.locator('nav button').count()==2
    page.click('#linkPanel')
    page.click('[data-link=lan3]')
    assert page.locator('#connections [data-link]').count()==7
    shot('connections')
    page.click('#linkPanel')
    assert page.get_attribute('body','data-level')=='exploded'
    page.click('#layers')
    page.uncheck('#labels')
    page.keyboard.press('Escape')
    page.click('#help')
    assert page.locator('#manual').is_visible()
    page.keyboard.press('Escape')
    page.close()
    page=open_page(390,844)
    check_level('rack')
    shot('mobile')
    page.tap('#room')
    page.tap('[data-machine=router]')
    check_level('inside')
    assert 'CCR2004' in page.inner_text('#device')
    page.tap('#close')
    page.tap('#rack')
    check_level('rack')
    for mode in ('exploded','inside'):
        page.tap('#dock [data-view=gpu2]')
        check_level(mode)
        if mode=='exploded':
            shot('mobile-exploded')
    page.tap('#portPins [data-port="6"]')
    check_port(6,'管理网','CCR2004')
    shot('mobile-port')
    page.tap('[data-slot="3"]')
    assert not page.locator('.portDetail').count()
    shot('mobile-card')
    page.tap('nav [data-tab=stats]')
    page.wait_for_selector('body.monitor #sample')
    shot('mobile-history')
    page.touchscreen.tap(242,146)
    page.wait_for_selector('body.monitor #statContent[data-device=agent]')
    page.tap('#rowLabels [data-view=gpu2]')
    page.wait_for_selector('body.monitor #statContent[data-device=gpu2]')
    page.touchscreen.tap(14,188)
    page.wait_for_selector('body:not(.monitor) #inspector')
    assert page.get_attribute('[data-slot="3"]','aria-pressed')=='true'
    page.tap('#close')
    check_level('exploded')
    page.close()
    if not public:
        page=open_page(1024,768,flat=True)
        page.click('#dock [data-view=gpu1]')
        assert '4U' in page.inner_text('#detail')
        shot('fallback')
        page.close()
    b.close()
assert not errors,errors
print('PASS',url,flush=True)
