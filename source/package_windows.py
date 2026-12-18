"""Package the portable app, optional phone scanner, source and instructions."""
from pathlib import Path
import zipfile

root = Path(__file__).resolve().parent.parent
files = [root / name for name in [
    'Folio-Windows.html', 'Start-Folio.cmd', 'Start-Phone-Scan.cmd',
    'folio-scan-helper.py', 'READ-ME-FIRST.txt', 'CREDITS.txt', 'CHECKS.txt',
    'source/NOTICES.txt', 'package.json', 'package-lock.json',
]] + sorted((root / 'source').glob('*.py')) + sorted((root / 'source').glob('*.js')) + sorted((root / 'source').glob('*.css'))
destination = root / 'dist/Folio-Windows.zip'
destination.parent.mkdir(exist_ok=True)
with zipfile.ZipFile(destination, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as archive:
    for file in files:
        data = file.read_bytes()
        if file.suffix in ('.cmd', '.txt'):
            data = data.replace(b'\r\n', b'\n').replace(b'\n', b'\r\n')
        archive.writestr(file.relative_to(root).as_posix(), data)
with zipfile.ZipFile(destination) as archive:
    assert archive.testzip() is None
print(f'Packaged {destination} ({destination.stat().st_size:,} bytes; {len(files)} files)')
