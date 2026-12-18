/* Read what the renderer paints, before it substitutes browser glyph metrics.
   Text extraction alone can merge different colours into a single word. */
const editorBlends = new Map(['Multiply', 'Screen', 'Overlay', 'Darken', 'Lighten', 'ColorDodge',
  'ColorBurn', 'HardLight', 'SoftLight', 'Difference', 'Exclusion', 'Hue', 'Saturation', 'Color', 'Luminosity']
  .map(name => [name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase(), name]));

const editorSegments = (src, index) => renderQueue(() => editorReadPage(src, index));
async function editorReadPage(src, index) {
  const page = await (await getPdfjs(src)).getPage(index + 1);
  const vp = page.getViewport({scale: 1});
  const scale = fitScale(vp.width, vp.height, 1, 6e6, 4000);
  const glyphs = [], items = [];
  const canvas = canvasFor(vp.width * scale, vp.height * scale);
  const ctx = canvas.getContext('2d', {alpha: false});
  ctx.folioGlyph = (gfx, glyph, paint, x, y, advance) => {
    const state = gfx.current, face = state.font, mode = state.textRenderingMode;
    const em = state.fontSize / state.fontSizeScale;
    const id = glyphs.length;
    glyphs.push({code: glyph.originalCharCode, bytes: face.composite ? 2 : 1,
      advance: advance / em, depth: gfx.baseTransformStack.length});
    if (face.vertical || mode > 2 || state.patternFill || gfx.smaskStack.length ||
        !glyph.unicode || (!glyph.isInFont && !face.missingFile && glyph.unicode.trim())) return;
    if ((mode === 1 || !state.fillAlpha) && (mode === 0 || !state.strokeAlpha)) return;
    let m = paint.getTransform();
    for (let n = gfx.groupStack.length - 1; n >= 0; n--)
      m = gfx.groupStack[n].getTransform().multiply(m);
    if (!(m.a > 0 && m.d > 0) || Math.abs(m.b) > .001 * m.a) return;
    const size = m.d * em / scale, horizontalScale = m.a / m.d;
    const left = (m.a * x + m.c * y + m.e) / scale, baseline = (m.b * x + m.d * y + m.f) / scale;
    const w = advance * m.a / scale, str = cleanText(glyph.unicode);
    if (!str || !Number.isFinite(size + left + baseline + w) || size < .1 ||
        left + w < 0 || left > vp.width || baseline < -size || baseline > vp.height + size) return;
    const fontRef = state.folioFontRef, font = fontOf(page, {}, fontRef);
    const style = {
      fontRef, size, horizontalScale, skew: m.c / m.d,
      tracking: state.charSpacing / state.fontSize,
      wordSpacing: face.composite ? 0 : state.wordSpacing / state.fontSize,
      color: mode === 1 ? state.strokeColor : state.fillColor,
      opacity: state.fillAlpha, blend: editorBlends.get(paint.globalCompositeOperation),
      renderMode: mode, strokeColor: mode ? state.strokeColor : null,
      strokeWidth: mode ? state.lineWidth * m.d / (scale * state.fontSizeScale * (state.textMatrixScale || 1)) : 0,
      strokeOpacity: mode ? state.strokeAlpha : 1,
    };
    if (!hexToRgb(style.color) || (mode && !hexToRgb(style.strokeColor))) return;
    items.push({id, str, x: left, y: baseline, w, style, font,
      asc: size * clamp(face.ascent || .85, .6, 1.4),
      desc: size * clamp(-face.descent || .22, .12, .6)});
  };
  try {
    await page.render({canvasContext: ctx, viewport: page.getViewport({scale}),
      annotationMode: pdfjsLib.AnnotationMode.ENABLE}).promise;
  } finally { freeCanvas(canvas); page.cleanup(); }
  const segments = [];
  items.sort((a, b) => a.y - b.y || a.x - b.x);
  for (let i = 0; i < items.length;) {
    const first = items[i];
    let j = i + 1;
    while (j < items.length && items[j].y - first.y < .2) j++;
    const row = items.slice(i, j).sort((a, b) => a.x - b.x);
    let cur = null;
    for (const it of row) {
      const gap = cur ? it.x - (cur.x + cur.w) : 0;
      const em = it.style.size * it.style.horizontalScale;
      if (!cur || gap > .8 * em || gap < -.45 * em ||
          !Object.keys(it.style).every(k => cur[k] === it.style[k])) {
        if (!it.str.trim()) continue;
        if (cur && it.x > cur.x) cur.room = Math.max(cur.inkWidth, it.x - cur.x - .10 * cur.size);
        cur = {...it.style, font: it.font, x: it.x, y: it.y, asc: it.asc, desc: it.desc,
          w: 0, text: '', ids: [], room: vp.width - it.x};
        segments.push(cur);
      } else if (gap > .13 * em && !/\s$/.test(cur.text) && !/^\s/.test(it.str)) cur.text += ' ';
      cur.text += it.str;
      cur.w = it.x + it.w - cur.x;
      cur.ids.push(it.id);
      if (it.str.trim()) cur.inkWidth = cur.w;
    }
    i = j;
  }
  for (const seg of segments) {
    seg.text = seg.text.trimEnd();
    seg.w = seg.inkWidth;
  }
  // Page-only data: keep the original byte sequence out of undo snapshots.
  Object.defineProperty(segments, 'glyphs', {value: glyphs});
  return segments;
}

function editorOmissions(objects, segments) {
  const ids = new Set();
  for (const obj of objects) {
    if (obj.kind !== 'cover') continue;
    const seg = segments[Number(obj.seg.split(':')[1])];
    for (const id of seg.ids) ids.add(id);
  }
  return ids;
}

function editorHideGlyphs(ids) {
  let index = 0;
  return () => ids.has(index++);
}

async function editorReplace(ed, i, seg, key) {
  const src = ed.src, target = ed.pageEls[i];
  if (ed.pendingSegment) return;
  ed.pendingSegment = key;
  try {
    const style = await editorMatchedStyle(src, i, seg);
    if (src !== ed.src || target !== ed.pageEls[i] || ed.st.mode !== 'edittext' || ed.editing) return;
    const before = ed.snap(), cover = {id: uid('o'), page: i, kind: 'cover', seg: key};
    const text = {id: uid('o'), page: i, type: 'text', text: seg.text, originalText: seg.text,
      ...style, size: seg.size, bold: !!seg.font.bold, italic: !!seg.font.italic, x: seg.x, cover: cover.id};
    text.baseRatio = editorBaseline(text);
    text.y = seg.y - text.baseRatio * text.size;
    text.originalStyle = {font: text.font, bold: text.bold, italic: text.italic, size: text.size, color: text.color,
      x: text.x, y: text.y};
    ed.st.objs.push(cover, text);
    ed._pendingBefore = before;
    ed.startEdit(text, true);
  } catch (e) { console.warn(e); toast('Could not open this text for editing.', 'error'); }
  finally { ed.pendingSegment = null; }
}

/* Keep a live, lossless background when a line is open or replaced. Re-render
   only when the edited glyph set changes, not on every keystroke or drag. */
function editorBackground(ed, index) {
  const el = ed.pageEls[index], src = ed.src, side = el._side;
  if (!side || !src) return;
  const covers = ed.st.objs.filter(o => o.page === index && o.kind === 'cover');
  const key = side + ':' + covers.map(o => o.seg).join(',');
  if (el._renderKey === key) return;
  el._renderKey = key;
  const draw = async () => {
    let next;
    if (covers.length) {
      const ids = editorOmissions(covers, await ed.segments(index));
      next = await renderQueue(async () => {
        if (el._renderKey !== key) return;
        const {canvas} = await renderPdfPage(src, index, {maxSide: side, folioGlyph: editorHideGlyphs(ids)});
        return canvas;
      });
      if (!next) return;
    } else {
      next = h('img', {alt: '', draggable: 'false', src: await getThumb(src, index, side)});
      await next.decode();
    }
    if (el._renderKey !== key || ed.src !== src) { if (next.tagName === 'CANVAS') freeCanvas(next); return; }
    next.className = 'ed-bg';
    const old = el._img;
    old.replaceWith(next);
    el._img = next;
    if (old.tagName === 'CANVAS') freeCanvas(old);
    el.classList.add('loaded');
  };
  draw().catch(error => {
    if (el._renderKey !== key) return;
    el._renderKey = null;
    console.warn(error);
    toast('Could not refresh the page preview.', 'error');
  });
}

function editorResetFonts(ed) {
  if (!ed.st.srcId || ed.tool.id !== 'edit') return;
  for (const [key, record] of editorSourceFonts) {
    if (!key.startsWith(ed.st.srcId + '/')) continue;
    if (record.face) document.fonts.delete(record.face);
    editorSourceFonts.delete(key);
  }
}
