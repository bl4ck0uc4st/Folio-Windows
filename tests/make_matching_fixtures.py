from pathlib import Path
import base64
import io
import json
import re
import zlib

import fitz
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas
from reportlab.lib.colors import HexColor

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'test-output' / 'fixtures'
OUT.mkdir(parents=True, exist_ok=True)
html = (ROOT / 'Folio-Windows.html').read_text(encoding='utf-8')
font_data = json.loads(re.search(r'<script type="application/json" id="font-data">(.*?)</script>', html, re.S)[1])
for family, style in [('carlito', 'regular'), ('caladea', 'italic')]:
    data = zlib.decompress(base64.b64decode(font_data[family][style]['ttf']))
    path = OUT / f'{family}-{style}.ttf'
    path.write_bytes(data)
    pdfmetrics.registerFont(TTFont(family, str(path)))

c = canvas.Canvas(str(OUT / 'standard.pdf'), pagesize=(612, 792))
t = c.beginText(72, 692)
t.setFont('Helvetica', 11.3)
t.setHorizScale(85)
t.setCharSpace(1.2)
t.setFillColorRGB(.1, .3, .65)
t.textOut('Original text style')
c.drawText(t)
c.setFont('Helvetica', 12)
c.setFillColorRGB(0, 0, 0)
c.drawString(72, 620, 'Regular')
c.setFont('Helvetica-Bold', 12)
c.drawString(115, 620, 'Bold')
c.setFont('Times-Italic', 13.75)
c.setFillColorRGB(.6, .1, .2)
c.drawString(72, 550, 'Serif italic sample')
c.save()

c = canvas.Canvas(str(OUT / 'embedded.pdf'), pagesize=(612, 792))
c.setFont('carlito', 18.25)
c.setFillColorRGB(.15, .25, .55)
c.drawString(72, 692, 'Original embedded style')
c.setFont('caladea', 15.35)
c.drawString(72, 620, 'Italic embedded style')
c.save()

doc = fitz.open()
page = doc.new_page(width=612, height=792)
page.insert_font(fontname='OriginalCID', fontfile=str(OUT / 'carlito-regular.ttf'))
page.insert_text((72, 100), 'Original CID text style', fontname='OriginalCID', fontsize=16.75, color=(.2, .3, .6))
doc.save(OUT / 'cid.pdf')


def styled(path, final=False, form=False):
    c = canvas.Canvas(str(OUT / path), pagesize=(540, 420))
    c.setFillColor(HexColor('#faf6ef'))
    c.rect(0, 0, 540, 420, stroke=False, fill=True)
    c.saveState()
    clip = c.beginPath()
    clip.rect(27, 266, 486, 128)
    c.clipPath(clip, stroke=False)
    c.linearGradient(27, 300, 513, 340, [HexColor('#112446'), HexColor('#046c74')])
    c.setLineWidth(.55)
    c.setStrokeColor(HexColor('#576b8a'))
    for x in range(-60, 530, 12):
        c.line(x, 266, x + 75, 394)
    c.restoreState()
    if form:
        c.beginForm('banner', 0, 0, 540, 420)
    t = c.beginText(55, 349)
    t.setFont('Helvetica-BoldOblique', 24)
    t.setFillColor(HexColor('#ffffff'))
    t.textOut('Your ')
    t.setFillColor(HexColor('#ffbf44'))
    # Font and baseline do not change between these three colour runs.
    t.textOut('pass' if final else 'ticket ')
    if final:
        t.setTextOrigin(55 + pdfmetrics.stringWidth('Your ticket ', 'Helvetica-BoldOblique', 24), 349)
    t.setFillColor(HexColor('#8fffc8'))
    t.textOut('is ready')
    c.drawText(t)
    c.saveState()
    c.setFillColor(HexColor('#efffff'))
    c.setFillAlpha(.76)
    c.setFont('Times-Italic', 19.25)
    c.drawString(55, 295, 'Updated booking' if final else 'Original booking confirmation')
    c.restoreState()
    if form:
        c.endForm()
        c.doForm('banner')
        c.saveState()
        c.translate(265, -172)
        c.scale(.8, .8)
        c.doForm('banner')
        c.restoreState()
    c.saveState()
    c.setLineWidth(.8)
    t = c.beginText(55, 215)
    t.setFont('Helvetica-Bold', 28)
    t.setTextRenderMode(2)
    t.setFillColor(HexColor('#ffd5af'))
    t.setStrokeColor(HexColor('#97253f'))
    t.textOut('Approved' if final else 'Pending review')
    c.drawText(t)
    c.restoreState()
    c.saveState()
    c.setFillColor(HexColor('#3868a4'))
    c.setBlendMode('Multiply')
    t = c.beginText()
    t.setTextTransform(1, 0, .22, 1, 55, 154)
    t.setFont('Helvetica', 18)
    t.setCharSpace(.7)
    t.setWordSpace(2.4)
    t.textOut('New value' if final else 'Change this value')
    c.drawText(t)
    c.restoreState()
    c.setFillColor(HexColor('#772b56'))
    c.setFont('caladea', 20)
    c.drawString(55, 98, 'Embedded italic')
    c.setFont('Courier', 14)
    c.setFillColor(HexColor('#176861'))
    if not final:
        c.drawString(55, 50, 'Delete this line')
    c.save()


styled('styles.pdf')
styled('expected.pdf', final=True)
styled('form-banner.pdf', form=True)

# A page with an inline image exercises visual-only restoration when
# ordinary PDF text operands cannot be safely rewritten.
c = canvas.Canvas(str(OUT / 'inline.pdf'), pagesize=(540, 420))
c.setFillColor(HexColor('#22405c'))
c.rect(0, 0, 540, 420, stroke=False, fill=True)
c.addLiteral('BI /W 1 /H 1 /BPC 8 /CS /RGB /F /AHx ID FF8800> EI')
c.setFillColor(HexColor('#ffffff'))
c.setFont('Courier-Bold', 22)
c.drawString(60, 304, 'Change me')
c.drawString(205, 304, 'Leave me')
c.save()
print(OUT)
