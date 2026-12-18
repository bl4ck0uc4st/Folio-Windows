"""Synthetic, local-only inputs for Windows PDF tools."""
from pathlib import Path
from io import BytesIO
import random
import fitz
from PIL import Image, ImageDraw
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader
from pypdf import PdfWriter
from pypdf.generic import ArrayObject, BooleanObject, DecodedStreamObject, DictionaryObject, NameObject

OUT = Path(__file__).resolve().parents[1] / 'test-output' / 'pdf-tools'
OUT.mkdir(parents=True, exist_ok=True)

def start(name):
    return canvas.Canvas(str(OUT / name), pagesize=(612,792), pageCompression=0, invariant=True)

c = start('source.pdf')
for i in range(1, 5):
    c.setFont('Helvetica-Bold', 18)
    c.drawString(72, 700, 'Folio project notes - page ' + str(i))
    c.setFont('Helvetica', 11)
    c.drawString(72, 660, 'Review the attached proposal before Friday.')
    if i == 1:
        c.linkURL('https://example.org/', (72,655,290,675))
        c.acroForm.textfield(name='department', value='Design',x=72,y=590,width=160,height=24)
    c.showPage()
c.save()
doc = fitz.open(OUT / 'source.pdf')
for i,p in enumerate(doc):
    p.set_cropbox(fitz.Rect(18,20,590,762))
    p.set_rotation(90*i)
doc.save(OUT / 'rotated.pdf')
doc.save(OUT / 'existing-lock.pdf', encryption=fitz.PDF_ENCRYPT_AES_128, owner_pw='owner-pass', user_pw='sample-pass')
doc.save(OUT / 'restricted.pdf', encryption=fitz.PDF_ENCRYPT_AES_256, owner_pw='owner-pass', user_pw='', permissions=fitz.PDF_PERM_PRINT)
doc.close()
logo = Image.new('RGBA', (160,80), (0,0,0,0))
ImageDraw.Draw(logo).polygon(((20,4),(144,42),(20,72)),fill=(244,48,42,255))
logo.save(OUT / 'logo.png')

c = start('small.pdf')
c.drawString(66, 700, 'A small document')
c.save()
c = start('text.pdf')
for i in range(6):
    for j in range(45):
        c.drawString(62,744-15*j,'Project report: keep this text selectable. Page %d, row %d.' % (i+1,j+1))
    c.showPage()
c.save()

# A scan-like page with seeded paper grain, fine lines and a sharp text layer.
rng = random.Random(9081)
paper = Image.frombytes('L', (1300,1700),rng.randbytes(1300*1700)).point(lambda p: 212+p//6)
draw = ImageDraw.Draw(paper)
for n in range(15):
    draw.line((110,300+n*68,1190,300+n*68), fill=81,width=3)
draw.rectangle((110,120,700,210),fill=69)
for filename,kind in [('scan.pdf','PNG'),('photo.pdf','JPEG')]:
    f = BytesIO()
    paper.convert('RGB').save(f,kind,quality=97)
    f.seek(0)
    c = start(filename)
    c.drawImage(ImageReader(f),0,0,width=612,height=792)
    c.setFont('Helvetica-Bold',17)
    c.drawString(60,515,'Selectable notes over a scan')
    c.save()

# Single-page dynamic XFA document with an ordinary PDF placeholder.
c = start('fallback.pdf')
c.drawString(40,750,'Please wait... The viewer cannot display this form.')
c.save()
writer = PdfWriter(clone_from=OUT / 'fallback.pdf')
xfa = DecodedStreamObject()
xfa.set_data(b'''<xdp:xdp xmlns:xdp="http://ns.adobe.com/xdp/">
<template xmlns="http://www.xfa.org/schema/xfa-template/3.3/">
<subform name="form1" layout="tb">
<pageSet><pageArea name="First"><contentArea x="24pt" y="24pt" w="560pt" h="744pt"/>
<medium stock="letter" short="612pt" long="792pt"/></pageArea></pageSet>
<subform name="Details" layout="position" w="500pt" h="280pt">
<draw name="Title" x="10pt" y="20pt" w="460pt" h="38pt"><value><text>Visitor details form</text></value><font typeface="Arial" size="16pt"/></draw>
<field name="Surname" x="10pt" y="80pt" w="300pt" h="28pt"><ui><textEdit/></ui><value><text>Sample</text></value></field>
</subform></subform></template></xdp:xdp>''')
writer.root_object.update({
    NameObject('/NeedsRendering'): BooleanObject(True),
    NameObject('/AcroForm'): DictionaryObject({NameObject('/Fields'): ArrayObject(),NameObject('/XFA'):writer._add_object(xfa)})
})
writer.write(OUT / 'dynamic.pdf')
print(OUT)
