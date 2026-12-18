"""Package the portable app, optional phone scanner, source and instructions."""
from pathlib import Path
import hashlib
import json
import re
import zipfile

root = Path(__file__).resolve().parent.parent
pkg = json.loads((root / 'package.json').read_text(encoding='utf-8'))
version = pkg['version']
if not re.fullmatch(r'(?:0|[1-9][0-9]{0,4})(?:\.(?:0|[1-9][0-9]{0,4})){2}', version):
    raise ValueError('Invalid release version')
if not re.fullmatch(r'[ -~]{1,145}', pkg['updateSummary']):
    raise ValueError('Keep the updater summary to 145 printable ASCII characters')
if f'<meta name="folio-version" content="{version}">'.encode() not in (root / 'Folio-Windows.html').read_bytes()[:8192]:
    raise ValueError('Rebuild the HTML with the current release version')
source = root / 'source'
updater = ((source / 'updater_header.cmd').read_text(encoding='ascii') + '\n# Folio updater code\n'
           + (source / 'updater.ps1').read_text(encoding='ascii'))
if (root / 'Update-Folio.cmd').read_text(encoding='ascii') != updater:
    raise ValueError('Rebuild the standalone updater before packaging')
files = [root / name for name in [
    'Folio-Windows.html', 'Start-Folio.cmd', 'Update-Folio.cmd', 'Start-Phone-Scan.cmd',
    'folio-scan-helper.py', 'READ-ME-FIRST.txt', 'CREDITS.txt', 'CHECKS.txt',
    'source/updater.ps1', 'source/updater_header.cmd',
    'source/NOTICES.txt', 'package.json', 'package-lock.json',
]] + sorted((root / 'source').glob('*.py')) + sorted((root / 'source').glob('*.js')) + sorted((root / 'source').glob('*.css'))
destination = root / 'dist/Folio-Windows.zip'
destination.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(destination, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
    for file in files:
        data = file.read_bytes()
        if file.suffix in ('.cmd', '.txt'):
            data = data.replace(b'\r\n', b'\n').replace(b'\n', b'\r\n')
        elif file.suffix in ('.ps1', '.json', '.js', '.css', '.py'):
            data = data.replace(b'\r\n', b'\n')
        archive.writestr(file.relative_to(root).as_posix(), data)
with zipfile.ZipFile(destination) as archive:
    assert archive.testzip() is None
    updater_bytes = archive.read('Update-Folio.cmd')
print(f'Packaged {destination} ({destination.stat().st_size:,} bytes; {len(files)} files)')
standalone = destination.with_name('Folio-Updater.zip')
with zipfile.ZipFile(standalone, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
    archive.writestr('Update-Folio.cmd', updater_bytes)
print(f'Packaged {standalone} ({standalone.stat().st_size:,} bytes; updater only)')
manifest = {
    'schema': 1, 'name': pkg['name'], 'version': version,
    'summary': pkg['updateSummary'], 'bytes': destination.stat().st_size,
    'sha256': hashlib.sha256(destination.read_bytes()).hexdigest(),
}
destination.with_name('update.json').write_bytes((json.dumps(manifest, indent=2) + '\n').encode('ascii'))
print(f"Update {version}: {manifest['sha256']}")
