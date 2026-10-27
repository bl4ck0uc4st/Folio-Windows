"""Create non-personal camera/file-picker samples for browser tests."""
from pathlib import Path
from PIL import Image, ImageDraw

out = Path(__file__).resolve().parent.parent / 'test-output/fixtures'
out.mkdir(parents=True, exist_ok=True)
for n, color in [(1, '#0F716C'), (2, '#8C4367')]:
    image = Image.new('RGB', (1000, 1300), 'white')
    draw = ImageDraw.Draw(image)
    draw.rectangle((0, 0, 999, 160), fill=color)
    draw.text((80, 230), f'Sample phone page {n}', fill=color, font_size=48)
    draw.text((80, 340), 'Folio Windows local scan test', fill='#182D32', font_size=32)
    for y in range(470, 1120, 90):
        draw.rectangle((80, y, 900, y + 12), fill='#D8E4E3')
    image.save(out / f'phone-page-{n}.png')
print(out)
