"""Build the browser app and two independent, optional Windows add-ons."""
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
# A strict list keeps optional system tools out of the browser package.
dist = root / 'dist'
dist.mkdir(exist_ok=True)


def package(filename, entries):
    target = dist / filename
    with zipfile.ZipFile(target, 'w') as archive:
        for name, path in entries.items():
            data = (root / path).read_bytes()
            if name.endswith(('.cmd', '.txt')):
                data = data.replace(b'\r\n', b'\n').replace(b'\n', b'\r\n')
            # Fixed timestamps make two builds from identical inputs comparable.
            archive.writestr(zipfile.ZipInfo(name), data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    with zipfile.ZipFile(target) as archive:
        if archive.testzip() is not None or archive.namelist() != list(entries):
            raise ValueError('Archive verification failed: ' + filename)
    print(f'{filename}: {target.stat().st_size:,} bytes; {len(entries)} files')
    return target


destination = package('Folio-Windows.zip', {
    'Folio-Windows.html': 'Folio-Windows.html',
    'READ-ME-FIRST.txt': 'READ-ME-FIRST.txt',
    'CREDITS.txt': 'CREDITS.txt',
    'NOTICES.txt': 'source/NOTICES.txt',
})
package('Folio-Updater.zip', {name: name for name in (
    'Start-Folio.cmd', 'Update-Folio.cmd', 'source/updater.ps1',
)})
package('Folio-Phone-Scan.zip', {name: name for name in (
    'Start-Phone-Scan.cmd', 'folio-scan-helper.py',
)})
manifest = {
    'schema': 2, 'name': pkg['name'], 'version': version,
    'summary': pkg['updateSummary'], 'bytes': destination.stat().st_size,
    'sha256': hashlib.sha256(destination.read_bytes()).hexdigest(),
}
destination.with_name('update.json').write_bytes((json.dumps(manifest, indent=2) + '\n').encode('ascii'))
print(f"Update {version}: {manifest['sha256']}")
