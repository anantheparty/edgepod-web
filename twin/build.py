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
for asset in ['style.css', 'audio.js', 'app.js', 'ports.js', 'monitor.js', 'navigation.js', 'scene.js', 'wiring.js', 'scanner.js', 'hardware.js', 'platform.js', 'rack.js', 'geist-LICENSE']:
    document = document.replace(f'{{{{{asset}}}}}', (root / asset).read_text())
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
