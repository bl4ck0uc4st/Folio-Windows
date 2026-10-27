"""Inspect the saved phone-scan PDF using independent PDF/image readers."""
from pathlib import Path
from pypdf import PdfReader
import fitz

out = Path(__file__).resolve().parent.parent / 'test-output/phone-scan'
path = out / 'phone-scan.pdf'
reader = PdfReader(path)
assert len(reader.pages) == 2
assert not reader.is_encrypted
for page in reader.pages:
    assert float(page.mediabox.width) > 0 and float(page.mediabox.height) > 0
    assert len(page.images) == 1
    image = page.images[0].image
    image.load()
    assert min(image.size) > 100
for page in fitz.open(path):
    pixmap = page.get_pixmap(matrix=fitz.Matrix(.75, .75))
    assert len(set(pixmap.samples)) > 20
print('Verified two PDF pages, image contents, dimensions and independent rendering.')
