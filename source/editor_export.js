/* Retain the original graphics and neighbouring text. Only rewrite a page
   when every text-show operand matches the renderer's source character codes.
   Replace removed glyphs by their advances (TJ numbers in thousandths of an
   em), so following words remain at their original positions. */
function editorRewriteText(page, segments, ids) {
  const ctx = page.doc.context, contents = page.node.Contents();
  const streams = contents instanceof PDFArray ? contents.asArray().map(item => ctx.lookup(item)) : [contents];
  const glyphs = segments.glyphs;
  let pos = 0, removed = 0;
  function strip(value, depth) {
    if (value instanceof PDFNumber) return [value.toString()];
    if (!(value instanceof PDFString || value instanceof PDFHexString)) throw Error('Unexpected text operand');
    const bytes = value.asBytes(), parts = [];
    let hex = '', shift = 0;
    function flush() {
      if (hex) parts.push('<' + hex + '>');
      if (shift) parts.push(String(Math.round(-shift * 1e6) / 1000));
      hex = ''; shift = 0;
    }
    for (let n = 0; n < bytes.length;) {
      const id = pos++, glyph = glyphs[id];
      if (!glyph || glyph.depth !== depth || !Number.isFinite(glyph.advance)) throw Error('Unmatched glyph');
      const code = glyph.bytes === 2 ? bytes[n++] * 256 + bytes[n++] : bytes[n++];
      if (code !== glyph.code) throw Error('Text mapping differs');
      if (ids.has(id)) {
        if (hex) flush();
        shift += glyph.advance;
        removed++;
      } else {
        if (shift) flush();
        hex += code.toString(16).padStart(glyph.bytes * 2, '0');
      }
    }
    flush();
    return parts;
  }
  const encoder = new TextEncoder();
  let budget = 32 * 1024 * 1024, forms = 0;
  function rewrite(stream, resources, depth) {
    if (!(stream instanceof PDFRawStream) || depth > 8) throw Error('Unsupported page stream');
    const raw = editorDecodeStream(stream);
    if (!raw || (budget -= raw.length) < 0) throw Error('Content stream limit');
    const parser = PDFLib.PDFObjectParser.forBytes(raw, ctx), reader = parser.bytes;
    const changes = [];
    let operand, start;
    while (!reader.done()) {
      parser.skipWhitespaceAndComments();
      if (reader.done()) break;
      const offset = reader.offset(), ch = String.fromCharCode(reader.peek());
      if ('(/<[.+-0123456789'.includes(ch)) {
        start = offset;
        operand = parser.parseObject();
      } else {
        let op = '';
        while (!reader.done() && !/[\x00\t\n\f\r ()<>\[\]\/%]/.test(String.fromCharCode(reader.peek()))) {
          op += String.fromCharCode(reader.next());
          if (op.length > 32) throw Error('Unexpected operator');
        }
        if (!op || op === 'BI') throw Error('Unsupported inline content');
        if (op === 'Do') {
          const objects = resources.lookup(N('XObject'));
          const object = objects?.lookup(operand);
          if (!object?.dict) throw Error('Missing resource');
          if (object.dict.lookup(N('Subtype')) === N('Form')) {
            if (++forms > 2048) throw Error('Too many forms');
            const local = (object.dict.lookup(N('Resources')) || resources).clone();
            const edited = rewrite(object, local, depth + 1);
            if (edited) {
              // Rewrite just this invocation, even when the form and its
              // resource dictionary are shared with another page or logo.
              const copy = ctx.flateStream(edited);
              for (const [key, value] of object.dict.entries()) {
                if (!['Length', 'Filter', 'DecodeParms', 'Resources'].includes(editorPdfName(key)))
                  copy.dict.set(key, value);
              }
              copy.dict.set(N('Resources'), local);
              const name = objects.uniqueKey('EditedForm'), updated = objects.clone();
              updated.set(name, ctx.register(copy));
              resources.set(N('XObject'), updated);
              changes.push({start, end: reader.offset(), bytes: encoder.encode(' ' + name + ' Do ')});
            }
          }
        } else if (['Tj', 'TJ', "'", '"'].includes(op)) {
          if ((op === 'TJ') !== (operand instanceof PDFArray)) throw Error('Invalid text operand');
          const before = removed;
          const parts = (op === 'TJ' ? operand.asArray() : [operand]).flatMap(v => strip(v, depth));
          const line = op === "'" || op === '"' ? ' () ' + op : '';
          if (removed !== before) changes.push({start, end: reader.offset(),
            bytes: encoder.encode(line + ' [' + parts.join(' ') + '] TJ ')});
        }
        operand = null;
      }
      if (reader.offset() <= offset) throw Error('Could not read page content');
    }
    if (!changes.length) return null;
    const edited = new Uint8Array(changes.reduce((length, c) => length + c.bytes.length - (c.end - c.start), raw.length));
    let src = 0, dst = 0;
    for (const change of changes) {
      edited.set(raw.subarray(src, change.start), dst);
      dst += change.start - src;
      edited.set(change.bytes, dst);
      dst += change.bytes.length;
      src = change.end;
    }
    edited.set(raw.subarray(src), dst);
    return edited;
  }
  const resources = page.node.Resources()?.clone();
  let replacements;
  try { replacements = streams.map(stream => rewrite(stream, resources, 0)); }
  catch { return false; }
  if (removed !== ids.size || pos !== glyphs.length) return false;
  // A content stream may be shared with another page; never mutate it in place.
  const refs = replacements.map((data, n) => data ? ctx.register(ctx.flateStream(data))
    : contents instanceof PDFArray ? contents.get(n) : page.node.get(N('Contents')));
  page.node.set(N('Contents'), ctx.obj(refs));
  if (resources) page.node.set(N('Resources'), resources);
  return true;
}

/* Measure the ink, including overhanging italics and outlines. Clip the
   restored background around it; never use a sampled colour or the browser's
   letter outlines as a mask (another PDF viewer can use different glyphs). */
function editorInkBox(original, clean, scale, size) {
  const {width: w, height: h} = clean;
  const before = new Uint32Array(original.data.buffer), after = new Uint32Array(clean.data.buffer);
  let x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (before[p] === after[p]) continue;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1);
      y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1);
    }
  }
  if (x0 >= x1 || y0 >= y1) return null;
  const pad = Math.ceil(scale * Math.max(1.5, size * .13));
  return [Math.max(0, x0 - pad), Math.max(0, y0 - pad), Math.min(w, x1 + pad), Math.min(h, y1 + pad)];
}

/* When the source text cannot be mapped safely, restore just its pixels, with
   ALL selected glyphs suppressed, before drawing any new objects. */
async function editorPaintBackground(pc, src, index, segments, covers, ids) {
  const page = await (await getPdfjs(src)).getPage(index + 1);
  try {
    for (const obj of covers) {
      const s = segments[Number(obj.seg.split(':')[1])];
      const pad = Math.max(2, s.size * (.35 + Math.abs(s.skew)) + s.strokeWidth);
      const left = Math.max(0, Math.floor(s.x - pad));
      const top = Math.max(0, Math.floor(s.y - s.asc - pad));
      const right = Math.min(pc.width, Math.ceil(s.x + s.w + pad));
      const bottom = Math.min(pc.height, Math.ceil(s.y + s.desc + pad));
      const w = right - left, h = bottom - top;
      if (w <= 0 || h <= 0) continue;
      const scale = fitScale(w, h, 4, 6e6, 7200);
      const canvas = canvasFor(w * scale, h * scale);
      try {
        const ctx = canvas.getContext('2d', {willReadFrequently: true});
        const options = {canvasContext: ctx, viewport: page.getViewport({scale}),
          transform: [1, 0, 0, 1, -left * scale, -top * scale],
          annotationMode: pdfjsLib.AnnotationMode.DISABLE};
        await page.render(options).promise;
        const original = ctx.getImageData(0, 0, canvas.width, canvas.height);
        ctx.folioGlyph = editorHideGlyphs(ids);
        await page.render(options).promise;
        const clean = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const bounds = editorInkBox(original, clean, scale, s.size);
        if (!bounds) continue;
        const [x0, y0, x1, y1] = bounds;
        const patch = canvasFor(x1 - x0, y1 - y0);
        try {
          patch.getContext('2d').drawImage(canvas, -x0, -y0);
          pc.image(rasterXObject(pc.doc, patch), left + x0 / scale, top + y0 / scale,
            patch.width / scale, patch.height / scale);
        } finally { freeCanvas(patch); }
      } finally { freeCanvas(canvas); }
    }
  } finally { page.cleanup(); }
}

async function editorBuildPages(ed, src, objects, progress) {
  const edits = new Map(), redactions = new Map();
  for (const o of objects) {
    const groups = o.kind === 'redact' ? redactions : o.kind === 'cover' ? edits : null;
    if (!groups) continue;
    if (!groups.has(o.page)) groups.set(o.page, []);
    groups.get(o.page).push(o);
  }
  const changes = new Map();
  for (const [index, covers] of edits) {
    const segments = await ed.segments(index);
    changes.set(index, {covers, segments, ids: editorOmissions(covers, segments)});
  }
  const flatten = changes.size && !(await getLib(src));
  const doc = await buildDoc(allRefs(src), null, progress, {
    raster: ({index}) => {
      const redact = redactions.get(index), change = changes.get(index);
      if (!redact && !(flatten && change)) return null;
      return {folioGlyph: change && editorHideGlyphs(change.ids), paint(ctx, scale) {
        ctx.fillStyle = '#000';
        for (const r of redact || []) ctx.fillRect(r.x * scale, r.y * scale, r.w * scale, r.h * scale);
      }};
    },
  });
  const fonts = new PdfFonts(doc), pages = doc.getPages(), embedded = new Map();
  for (let i = 0; i < pages.length; i++) {
    const list = objects.filter(o => o.page === i && o.kind !== 'cover' && o.kind !== 'redact');
    const change = changes.get(i), page = pages[i];
    const rewrite = change && !redactions.has(i) && !flatten;
    const paint = rewrite && !editorRewriteText(page, change.segments, change.ids);
    if (!list.length && !paint) continue;
    const pc = new PCanvas(doc, page, fonts);
    if (paint) await editorPaintBackground(pc, src, i, change.segments, change.covers, change.ids);
    for (const o of list) await drawEditorObject(pc, doc, o, embedded);
    pc.finish();
    await progress.update(i + 1, pages.length, `Writing page ${i + 1} of ${pages.length}`);
  }
  return doc;
}
