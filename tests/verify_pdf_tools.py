"""Check exported bytes independently of the browser and its PDF libraries."""
from pathlib import Path
from zipfile import ZipFile
import fitz
from PIL import Image, ImageChops
from pypdf import PdfReader

out = Path(__file__).resolve().parents[1] / 'test-output' / 'pdf-tools'
secret = '--Folio$ valid 456'

def render(page):
    p = page.get_pixmap(alpha=False)
    return Image.frombytes('RGB',(p.width,p.height),p.samples)

def features(doc, rotated=False):
    assert len(doc)==4
    assert [p.rotation for p in doc] == ([0,90,180,270] if rotated else [0]*4)
    for i,p in enumerate(doc):
        assert 'Folio project notes - page '+str(i+1) in p.get_text()
    assert doc[0].get_links()[0]['uri']=='https://example.org/'
    assert [(w.field_name,w.field_value) for w in doc[0].widgets()]==[('department','Design')]

for name in ['locked','locked-again']:
    with fitz.open(out/(name+'.pdf')) as doc:
        assert doc.needs_pass and not doc.authenticate('wrong')
        assert doc.authenticate(secret) and '256-bit AES' in doc.metadata['encryption']
        features(doc)
    enc = PdfReader(out/(name+'.pdf')).trailer['/Encrypt']
    assert (enc['/R'],enc['/V'],enc['/Length']) == (6,5,256)
print('PASS AES-256, password enforcement, encrypted text, fields and links')

for name in ['unlocked','legacy','owner','smaller-source','text-marked','logo-marked']:
    path = out/(name+'.pdf')
    assert not PdfReader(path).is_encrypted
    with fitz.open(path) as doc:
        features(doc, rotated=name in ['legacy','owner','text-marked','logo-marked'])
print('PASS password removal, forms, links and text across exports')

with fitz.open(out / 'rotated.pdf') as original:
    for name in ['text-marked','logo-marked']:
        with fitz.open(out/(name+'.pdf')) as copy:
            for i,page in enumerate(copy):
                assert page.cropbox == original[i].cropbox
                actual = render(page)
                diff = ImageChops.difference(actual,render(original[i])).convert('L').point(lambda v: 255 if v > 12 else 0)
                bounds = diff.getbbox()
                if name=='text-marked' and i==0:
                    assert not bounds, 'Unselected page changed'
                    continue
                assert bounds and diff.histogram()[255] > 1000, (i,bounds)
                x1,y1,x2,y2 = bounds
                assert abs((x1+x2)/2-actual.width/2) < .06*actual.width
                if name=='text-marked':
                    assert abs((y1+y2)/2-actual.height/2)<.04*actual.height
                    assert len(page.get_images())==1
                else:
                    assert .04 < y1/actual.height < .10
                    assert y2 < actual.height*.5
                    assert actual.getpixel((actual.width//2,(y1+y2)//2))[0]>200
print('PASS text and logo placement on rotated, cropped and excluded pages')

for name in ['small','text','photo','scan','source']:
    path = out/(name+'.pdf')
    result = out/('smaller-'+name+'.pdf')
    assert 0 < result.stat().st_size < path.stat().st_size
    with fitz.open(path) as original, fitz.open(result) as copy:
        assert len(original)==len(copy)
        for p,q in zip(original,copy):
            assert p.rect==q.rect and p.get_text()==q.get_text()
            if name in ('photo','scan'):
                assert len(q.get_images())==1
                delta = ImageChops.difference(render(p),render(q)).convert('L')
                assert sum(n*i for i,n in enumerate(delta.histogram()))/(delta.width*delta.height)<15
            else:
                assert render(p).tobytes()==render(q).tobytes()
    print(f'PASS {name}: {path.stat().st_size:,} -> {result.stat().st_size:,} bytes, text and appearance checked')
with ZipFile(out/'batch.zip') as batch:
    assert batch.testzip() is None
    assert set(batch.namelist()) == {'small (compressed).pdf','scan (compressed).pdf'}
    for entry in batch.namelist():
        with fitz.open(stream=batch.read(entry),filetype='pdf') as doc:
            assert doc[0].get_text().strip()
with fitz.open(out/'flatten-option.pdf') as doc:
    assert len(doc)==1 and doc[0].get_images() and render(doc[0]).getextrema()[0][0]<100
    assert (out/'flatten-option.pdf').stat().st_size <= (out/'smaller-photo.pdf').stat().st_size
print('PASS batch ZIP and optional flattened candidate')
