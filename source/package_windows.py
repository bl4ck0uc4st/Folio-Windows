"""Build one complete Windows download and the existing page-only update feed."""
from pathlib import Path
import datetime
import hashlib
import json
import re
import zipfile

root = Path(__file__).resolve().parent.parent
pkg = json.loads((root / 'package.json').read_text(encoding='utf-8'))
version = pkg['version']
if pkg.get('updateChannel') not in ('review', 'stable'):
    raise ValueError('Select the review or stable update channel')
if not re.fullmatch(r'(?:0|[1-9][0-9]{0,4})(?:\.(?:0|[1-9][0-9]{0,4})){2}', version):
    raise ValueError('Invalid release version')
if not re.fullmatch(r'[ -~]{1,145}', pkg['updateSummary']):
    raise ValueError('Keep the updater summary to 145 printable ASCII characters')
if f'<meta name="folio-version" content="{version}">'.encode() not in (root / 'Folio-Windows.html').read_bytes()[:8192]:
    raise ValueError('Rebuild the HTML with the current release version')
updater = (root / 'Update-Folio.html').read_text(encoding='utf-8')
link = f'/blob/{pkg.get("downloadRef", "main")}/dist/Folio-Windows-Complete.zip'
if f'const BUNDLED_VERSION = "{version}";' not in updater or link not in updater:
    raise ValueError('Set the matching version and download link in Update-Folio.html')
# Only package known files. Never collect user files or backups with globs.
dist = root / 'dist'
dist.mkdir(exist_ok=True)
release_day = datetime.date.fromisoformat(pkg['releaseDate'])
stamp = (release_day.year, release_day.month, release_day.day, 12, 0, 0)


def package(filename, entries):
    target = dist / filename
    with zipfile.ZipFile(target, 'w') as archive:
        for name, path in entries.items():
            data = (root / path).read_bytes()
            if name == 'NOTICES.txt':
                data += b'\n' + (root / 'source/glacier/dm-sans-OFL.txt').read_bytes()
            if name.endswith(('.cmd', '.txt', '.py')):
                data = data.replace(b'\r\n', b'\n')
                if name.endswith(('.cmd', '.txt')):
                    data = data.replace(b'\n', b'\r\n')
            # Fixed timestamps make two builds from identical inputs comparable.
            archive.writestr(zipfile.ZipInfo(name, stamp), data, compress_type=zipfile.ZIP_DEFLATED, compresslevel=9)
    with zipfile.ZipFile(target) as archive:
        if archive.testzip() is not None or archive.namelist() != list(entries):
            raise ValueError('Archive verification failed: ' + filename)
    print(f'{filename}: {target.stat().st_size:,} bytes; {len(entries)} files')
    return target


app_files = {
    'Folio-Windows.html': 'Folio-Windows.html',
    'READ-ME-FIRST.txt': 'READ-ME-FIRST.txt',
    'CREDITS.txt': 'CREDITS.txt',
    'NOTICES.txt': 'source/NOTICES.txt',
}
windows_files = {name: name for name in (
    'Start-Folio.cmd', 'Update-Folio.cmd', 'Start-Phone-Scan.cmd',
    'folio-scan-helper.py', 'Update-Folio.html',
)}
complete = package('Folio-Windows-Complete.zip', {**app_files, **windows_files})
print('Complete SHA-256:', hashlib.sha256(complete.read_bytes()).hexdigest())
# 1.4.1 clients use this exact URL. Keep scripts out of the update path.
destination = package('Folio-Windows.zip', app_files)
page = (root / 'Folio-Windows.html').read_bytes()
manifest = {
    'schema': 2, 'name': pkg['name'], 'version': version,
    'summary': pkg['updateSummary'], 'bytes': destination.stat().st_size,
    'sha256': hashlib.sha256(destination.read_bytes()).hexdigest(),
    'pageBytes': len(page), 'pageSha256': hashlib.sha256(page).hexdigest(),
}
# Old launchers ignore unknown fields, so a flag alone would still offer a test build.
# Withhold every installable top-level version and digest until release review.
feed = manifest if pkg['updateChannel'] == 'stable' else {
    'schema': 2, 'name': pkg['name'], 'paused': True, 'candidate': manifest,
}
destination.with_name('update.json').write_bytes((json.dumps(feed, indent=2) + '\n').encode('ascii'))
print(f"{pkg['updateChannel']} {version}: {manifest['sha256']}")
