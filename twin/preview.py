"""Bake the neutral model before any live data are applied."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
from base64 import b64decode
folder=Path(__file__).resolve().parent/".work"
with sync_playwright() as p:
    b=p.chromium.launch(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
    for portrait in (False,True):
        w,h=(440,898) if portrait else (1080,746)
        page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=1,reduced_motion='reduce')
        page.on('pageerror',lambda e:print(e))
        src=(folder/'index.html').read_text().replace('renderMetrics();refresh();setInterval(refresh,5000);','renderMetrics();')
        src=src.replace('renderer.render(scene,camera);','renderer.setClearColor(0x101023,1);renderer.render(scene,camera);window.cover=canvas.toDataURL("image/webp",.76);')
        page.route(os.environ.get('PANEL_URL','http://127.0.0.1:5106/').rstrip('/')+'/',lambda r:r.fulfill(body=src,content_type='text/html'))
        page.goto(os.environ.get('PANEL_URL','http://127.0.0.1:5106/').rstrip('/')+'/')
        page.wait_for_function('window.cover')
        data=page.evaluate('window.cover')
        f=folder.parent/('rack-portrait.webp' if portrait else 'rack.webp')
        f.write_bytes(b64decode(data.split(',')[1]))
        print(f,len(data))
        page.close()
