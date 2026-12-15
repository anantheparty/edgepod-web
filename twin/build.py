"""Assemble a standalone dashboard. Deploy with python3 build.py --deploy."""
from base64 import b64encode
from pathlib import Path
import sys
import os

root = Path(__file__).resolve().parent
stage = root / '.work'
stage.mkdir(exist_ok=True)
document = (root / 'shell.html').read_text()
logo = 'data:image/svg+xml;base64,' + b64encode((root / 'logo.svg').read_bytes()).decode()
document = document.replace('{{logo-url}}', logo)
for asset in ['style.css', 'audio.js', 'app.js', 'inventory.mjs', 'profiles.mjs', 'rack-map.mjs', 'rack-map.css', 'ports.js', 'modules.js', 'floating.mjs', 'monitor.js', 'navigation.js', 'scene.js', 'wiring.js', 'scanner.js', 'hardware.js', 'backplane.js', 'facility.js', 'platform.js', 'rack.js', 'geist-LICENSE']:
    source = (root / asset).read_text()
    if asset.endswith('.mjs'):
        source = source.replace('export function ', 'function ').replace('export const ', 'const ')
    document = document.replace(f'{{{{{asset}}}}}', source)
document = document.replace('{{geist}}', b64encode((root / 'geist.woff2').read_bytes()).decode())
for name in ['rack', 'rack-portrait']:
    document = document.replace('{{' + name + '}}', b64encode((root / (name + '.webp')).read_bytes()).decode())
output = stage / 'index.html'
output.write_text(document)
if '--deploy' in sys.argv:
    public = root.parent / 'index.html'
    if public.exists() and public.read_text() != document:
        (stage / f'backup-{public.stat().st_mtime_ns}.html').write_bytes(public.read_bytes())
    os.replace(output, public)
