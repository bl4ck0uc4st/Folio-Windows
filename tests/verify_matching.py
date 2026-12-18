from pathlib import Path
import json

import fitz
from PIL import Image, ImageChops
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'test-output'
results = []


def check(name, condition):
    results.append({'name': name, 'pass': bool(condition)})
    print(('PASS ' if condition else 'FAIL ') + name)
    assert condition, name


for name, old, replacement, expected in [
    ('standard', 'Original text style', 'Updated text style', 'Helvetica'),
    ('embedded', 'Original embedded style', 'Original embedded styles', 'Carlito'),
    ('cid', 'Original CID text style', 'Original CID text styles', 'Carlito'),
]:
    source = fitz.open(OUT / 'fixtures' / f'{name}.pdf')
    edited = fitz.open(OUT / f'{name}-edited.pdf')
    def spans(doc):
        return [span for block in doc[0].get_text('dict')['blocks'] if 'lines' in block for line in block['lines'] for span in line['spans']]
    original = next(s for s in spans(source) if s['text'] == old)
    changed = next(s for s in spans(edited) if s['text'] == replacement)
    check(name + ': edited text uses the original PDF font', changed['font'] == original['font'] and expected in changed['font'])
    check(name + ': exact size retained on export', abs(changed['size'] - original['size']) < .01)
    colour_error = max(abs(((changed['color'] >> shift) & 255) - ((original['color'] >> shift) & 255)) for shift in (0, 8, 16))
    check(name + ': text colour matches within one display level', colour_error <= 1)
    check(name + ': baseline position retained', max(abs(changed['origin'][i] - original['origin'][i]) for i in (0, 1)) < .05)
    reader = PdfReader(OUT / f'{name}-edited.pdf')
    check(name + ': output remains a valid selectable-text PDF', replacement in reader.pages[0].extract_text())
    check(name + ': original words removed from page content', old not in reader.pages[0].extract_text().replace(replacement, ''))
    stream = reader.pages[0].get_contents().get_data()
    check(name + ': no invalid text coordinates', b'NaN' not in stream and b'Infinity' not in stream)
    if name == 'standard':
        # Text after the edited line retains its original fonts and positions.
        for text in ['Regular', 'Bold', 'Serif italic sample']:
            a = next(s for s in spans(source) if s['text'] == text)
            b = next(s for s in spans(edited) if s['text'] == text)
            check('Untouched neighbouring text: ' + text, a['font'] == b['font'] and a['bbox'] == b['bbox'])

def render(doc, scale=3):
    p = doc[0].get_pixmap(matrix=fitz.Matrix(scale, scale))
    return Image.frombytes('RGB', (p.width, p.height), p.samples)


with fitz.open(OUT / 'styles-edited.pdf') as styled, fitz.open(OUT / 'fixtures/expected.pdf') as expected:
    words = styled[0].get_text()
    check('Edits and deletion replace only the selected text',
          all(s in words for s in ('Your', 'is ready', 'pass', 'Approved', 'Updated booking', 'New value')) and
          all(s not in words for s in ('ticket', 'Delete this line', 'Pending review', 'Original booking', 'Change this value')))
    check('Striped gradient and text stay vector', not styled[0].get_images() and len(styled[0].get_drawings()) > 40)
    actual, target = render(styled), render(expected)
    diff = ImageChops.difference(actual, target)
    for start, end, description in [
        (0, 92, 'Three colours, bold italics, neighbours and stripe continuity'),
        (92, 160, 'Semitransparent light serif on a gradient'),
        (160, 230, 'Independent stroke and fill colour'),
        (230, 300, 'Synthetic slant, multiply blend, word and letter spacing'),
        (300, 420, 'Untouched embedded font and deletion on nonwhite paper'),
    ]:
        region = diff.crop((0, start * 3, actual.width, end * 3))
        check(description + ': matches independently typeset reference at 216 dpi',
              max(high for low, high in region.getextrema()) <= 3)
    with fitz.open(OUT / 'form-banner-edited.pdf') as repeated:
        check('Repeated form edited only at the chosen occurrence', repeated[0].get_text().count('ticket') == 1
              and repeated[0].get_text().count('pass') == 1 and not repeated[0].get_images())
        delta = ImageChops.difference(render(repeated), target).crop((90, 126, 1100, 261))
        check('Repeated form keeps vector gradient and neighbouring words', max(b for a, b in delta.getextrema()) <= 3)

with fitz.open(OUT / 'mixed-subset.pdf') as mixed:
    runs = [r for r in mixed[0].get_texttrace() if r['font'] == 'Caladea-Italic']
    check('Both sides of the unsupported character keep the subset', len(runs) == 3 and
          runs[0]['chars'][0][2] == (55., 322.) and 'Embedded é italic' in mixed[0].get_text())
    content = mixed[0].read_contents()
    check('Only the unsupported glyph uses the compatible font',
          content.count(b'<e9> Tj') == 1 and content.index(b'<456D62656464656420>') < content.index(b'<e9>') < content.index(b'<206974616C6963>'))

with fitz.open(OUT / 'styles-redacted.pdf') as hidden:
    check('Redacted source text is gone and the replacement stays selectable', hidden[0].get_text().strip() == 'pass')
    check('Restoring the banner does not paint over a redaction',
          render(hidden).crop((180, 310, 900, 391)).getextrema() == ((0, 0),) * 3 and len(hidden[0].get_images()) == 1)

with fitz.open(OUT / 'inline-edited.pdf') as fallback, fitz.open(OUT / 'fixtures/inline.pdf') as inline:
    for scale in [1, 3]:
        result, original = render(fallback, scale), render(inline, scale)
        region = result.crop(tuple(i * scale for i in (95, 90, 191, 125)))
        check(f'Inline-image fallback clears original ink at {72 * scale} dpi',
              all(high - low <= 2 for low, high in region.getextrema()) and 'OK' in fallback[0].get_text())
        check(f'Inline-image fallback leaves adjacent word intact at {72 * scale} dpi',
              not ImageChops.difference(result, original).crop((200 * scale, 0, result.width, result.height)).getbbox())

(OUT / 'matching-file-results.json').write_text(json.dumps({'results': results}, indent=2))
print(f'{len(results)} exported-file checks passed.')
