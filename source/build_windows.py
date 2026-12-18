#!/usr/bin/env python3
"""Build a Windows, local-first adaptation of bl4ck0uc4st/folio.

Usage: python build_windows.py PATH_TO_UPSTREAM [OUTPUT_DIRECTORY]
Uses the upstream prebuilt HTML and the pinned qpdf-wasm npm package.
The upstream source and prebuilt HTML must belong to commit
1c4edf9a3542ccf86e14593af7c030b00f7f93ef (the version inspected for this build).
"""
from pathlib import Path
import base64
import hashlib
import json
import zlib
import re
import sys

UPSTREAM_COMMIT = "1c4edf9a3542ccf86e14593af7c030b00f7f93ef"


def replace_once(text, old, new):
    if text.count(old) != 1:
        raise ValueError(f"Expected one match for {old[:110]!r}")
    return text.replace(old, new, 1)


def windows_text(text):
    for old, new in [
        ("⇧⌘Z", "Ctrl+Shift+Z"), ("⌘Z", "Ctrl+Z"),
        ("⌘D", "Ctrl+D"), ("'⌘'", "'Ctrl'"),
        ("this Mac", "this PC"), ("your Mac", "your PC"),
        ("THIS MAC", "THIS PC"), ("Command-K", "Ctrl+K"),
    ]:
        text = text.replace(old, new)
    return text


def source_text(name):
    return (Path(__file__).parent / name).read_text(encoding="utf-8")


def embed_engine(html, project):
    # Bundled at build time. The portable app never reads the npm directory.
    dist = project / 'node_modules/@neslinesli93/qpdf-wasm/dist'
    payloads = []
    for name, digest in [
        ('qpdf.js', 'c0e8fe62e0c3385dd8cb5d6b613f74d87a4138a3a3343e2add45a067a14d0884'),
        ('qpdf.wasm', '69a17eecb26ef73e6b853487500802b18523c7b453382de0063bb2d387edb6bd'),
    ]:
        data = (dist / name).read_bytes()
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError(f'Expected qpdf-wasm 0.3.1: {name}')
        payloads.append(base64.b64encode(zlib.compress(data, 9)).decode('ascii'))
    notices = source_text('NOTICES.txt') + '\n' + source_text('glacier/dm-sans-OFL.txt')
    worker = source_text('pdf_worker.js')
    if re.search(r'</script|<!--', notices + worker, re.I):
        raise ValueError("Unexpected script terminator")
    payload = (f'<script type="text/plain" id="engine-notices">{notices}</script>\n'
               f'<script type="text/plain" id="engine-js">{payloads[0]}</script>\n'
               f'<script type="text/plain" id="engine-wasm">{payloads[1]}</script>\n'
               f'<script type="text/plain" id="engine-worker">{worker}</script>\n')
    html = replace_once(html, "script-src 'unsafe-inline' blob:;", "script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:;")
    return replace_once(html, '<script type="application/json" id="font-data">', payload + '<script type="application/json" id="font-data">')


def patch_pdf_renderer(html):
    # The pinned PDF.js display renderer has the actual font, colour and
    # transform even for text painted onto transparency-group canvases.
    # Observe before browser-specific width corrections; when skipping a glyph
    # keep the renderer's normal text advancement. Opt in per editor render.
    html = replace_once(html, "this.ctx=t;this.current=new CanvasExtraState(",
        "/* Folio Windows: optional editor glyph callback. */this.folioGlyph=t.folioGlyph;this.ctx=t;this.current=new CanvasExtraState(")
    setter = "setFont(t,e){const n=this.commonObjs.get(t),r=this.current;"
    html = replace_once(html, setter, setter + "r.folioFontRef=t;")
    annotation = "beginAnnotation(t,e,n,s,a){this.#ce();"
    html = replace_once(html, annotation, annotation + "this.folioAnnotation=true;")
    html = replace_once(html, "endAnnotation(){if(this.annotationCanvas)",
        "endAnnotation(){this.folioAnnotation=false;if(this.annotationCanvas)")
    before = "if(n.remeasure&&A>0){const t=1e3*o.measureText(s)"
    html = replace_once(html, before,
        "const folioHide=this.folioGlyph&&!this.folioAnnotation&&this.contentVisible&&this.folioGlyph(this,e,o,p,_,(A*b+r*d)/l);" + before)
    return replace_once(html, "if(this.contentVisible&&(e.isInFont||n.missingFile))if(v&&!u)",
        "if(!folioHide&&this.contentVisible&&(e.isInFont||n.missingFile))if(v&&!u)")


def patch_editor(text):
    text = replace_once(text,
        "const ED_FONTS = [['helvetica', 'Sans'], ['times', 'Serif'], ['courier', 'Mono']];",
        "const ED_FONTS = [['helvetica', 'Sans'], ['times', 'Serif'], ['courier', 'Mono'], ['carlito', 'Calibri'], ['caladea', 'Cambria']];")
    text = text.replace("function baselineRatio(family, bold, italic) {", "function baselineRatio(family, bold, italic, cssOverride) {")
    text = replace_once(text, "const key = family + (bold ? 'b' : '') + (italic ? 'i' : '');", "const key = family + (bold ? 'b' : '') + (italic ? 'i' : '') + (cssOverride || '');")
    text = replace_once(text, "${CSS_FAMILY[family]}", "${cssOverride || CSS_FAMILY[family] || CSS_FAMILY.helvetica}")
    text = text[:text.index("/* Groups the words")] + text[text.index("function emptyEditorState()"):]
    text = replace_once(text, "    this.samples = new Map();\n", "")
    text = replace_once(text, "    this.samples.clear();\n", "")
    text = replace_once(text, " this.samples.clear(); this.segCache.clear();", " this.segCache.clear();")
    text = replace_once(text, "  async load(src) {", "  async load(src) {\n    editorResetFonts(this);")
    text = replace_once(text, "  clear() { Object.assign(this.st,", "  clear() { editorResetFonts(this); Object.assign(this.st,")
    text = replace_once(text, "pageText(this.src, i).then((t) => textSegments(t.items)).catch(() => [])",
        "editorSegments(this.src, i).catch(error => { console.warn(error); return []; })")
    start = text.index("    let sample = this.samples.get(i);")
    end = text.index("  }\n\n  /* ----- Pointer handling", start)
    text = text[:start] + "    await editorReplace(this, i, seg, key);\n" + text[end:]
    start = text.index("    getThumb(this.src, i, side).then")
    text = text[:start] + "    editorBackground(this, i);\n" + text[text.index("    if (this.st.mode", start):]
    text = replace_once(text, "    const kids = [];\n    for (const o of this.st.objs) {",
        "    editorBackground(this, i);\n    const kids = [];\n    for (const o of this.st.objs) {\n      if (o.kind === 'cover') continue;")
    text = replace_once(text, "const n = st.objs.filter((o) => o.kind !== 'cover').length;",
        "const paired = new Set(st.objs.map(o => o.cover));\n    const n = st.objs.filter(o => !paired.has(o.id)).length;")
    text = replace_once(text, "Click any line of text to change it.", "Click a word or phrase to edit it. Each colour and style has its own box.")
    start = text.index("    const redactPages = new Map();")
    end = text.index("      download(await saveDoc(doc, b)", start)
    text = text[:start] + """    await runJob('Saving', async (b) => {
      const doc = await editorBuildPages(this, src, objs, b);
""" + text[end:]
    text = replace_once(text,
        "Object.assign(el.style, { left: px(o.x), top: px(o.y), font: edFont(o, k), color: o.color });",
        "Object.assign(el.style, { left: px(o.x), top: px(o.y), color: o.color }, editorTextAppearance(o, o.text, k));")
    text = replace_once(text,
        "textWidth(winNormalize(l || ' '), f)", "editorTextWidth(o, l || ' ')")
    text = replace_once(text,
        "Object.assign(ta.style, { left: `${o.x * k}px`, top: `${o.y * k}px`, font: edFont(o, k), color: o.color });",
        "Object.assign(ta.style, { left: `${o.x * k}px`, top: `${o.y * k}px`, color: o.color }, editorTextAppearance(o, ta.value, k));")
    text = replace_once(text,
        "const w = Math.max(...lines.map((l) => textWidth(winNormalize(l || ' '), { family: o.font, bold: o.bold, italic: o.italic, size: o.size })), o.size * 2);\n      ta.style.width = `${(w + o.size * 1.2) * k}px`;",
        "const appearance = editorTextAppearance(o, ta.value, k);\n      Object.assign(ta.style, appearance);\n      const horizontal = parseFloat(appearance.transform.slice(7)) || 1;\n      const w = Math.max(...lines.map((l) => editorTextWidth(o, l || ' ')), o.size * 2);\n      ta.style.width = `${(w / horizontal + o.size * 1.2) * k}px`;")
    text = replace_once(text,
        "      if (!o.text.trim()) {\n        this.st.objs = this.st.objs.filter((x) => x.id !== o.id && x.id !== o.cover);",
        "      const unchanged = o.cover && o.text === o.originalText && Object.entries(o.originalStyle || {}).every(([key, value]) => o[key] === value);\n      if (unchanged || !o.text.trim()) {\n        this.st.objs = this.st.objs.filter((x) => x.id !== o.id && !(unchanged && x.id === o.cover));")
    text = replace_once(text,
        "Object.assign(this.editing.el.style, { font: edFont(o, this.scale), color: o.color });",
        "Object.assign(this.editing.el.style, { color: o.color }, editorTextAppearance(o, this.editing.el.value, this.scale));")
    text = replace_once(text,
        "    const o = this.selObj;\n    if ((k === 'Delete'",
        "    if (mod && k.toLowerCase() === 'y') { e.preventDefault(); this.redo(); return true; }\n    const o = this.selObj;\n    if ((k === 'Delete'")
    text = replace_once(text,
        "      const size = numberInput(cur.size,",
        "      if (cur.sourceFontName) out.push(h('span', { class: 'ed-original-style', title: 'Keeps the original PDF font when its glyphs are available' }, cur.sourceFontName));\n      const size = numberInput(cur.size,")
    start = text.index("    const base = baselineRatio(o.font")
    end = text.index("  } else if (o.type === 'rect'", start)
    text = text[:start] + "    editorDrawText(pc, o, lines);\n" + text[end:]
    return "\n".join([source_text("editor_text.js"), source_text("editor_runs.js"), source_text("editor_export.js"), text])


def phone_scan(text):
    # Retain upstream detection, crop, cleanup, rotation, and PDF creation.
    text = text[text.index("const SCAN_FILTERS"):]
    text = replace_once(text,
        "desc: 'Use your phone’s camera to scan paper documents. Photos travel over your own Wi‑Fi straight to this Mac.',",
        "desc: 'Scan with your phone and watch pages appear here over your own Wi-Fi. Straighten, clean up, and save the PDF on this PC.',")
    text = replace_once(text,
        "blurb: 'Scan paper with your phone. Pages straighten and clean up automatically.',",
        "blurb: 'Scan with your phone. Pages appear on this PC automatically.',")
    text = replace_once(text, "session: null, done: false,", "session: null, generation: 0, done: false,")
    text = replace_once(text, "  leave() { clearInterval(this.timer); this.timer = null; },\n", "")
    start = text.index("  /* ----- Talking to the helper ----- */")
    end = text.index("  /* ----- Views ----- */", start)
    text = text[:start] + "  ...PHONE_SCAN_METHODS,\n" + text[end:]
    start = text.index("  renderConnect() {")
    end = text.index("  renderPages(initial) {", start)
    text = text[:start] + text[end:]
    text = replace_once(text,
        "      st.seen.add(p.id);",
        "      st.seen.add(p.id);\n      helperFetch(`/api/delete?id=${encodeURIComponent(p.id)}`, { method: 'POST' }).catch(() => {});")
    return source_text("phone_scan.js") + "\n" + text


PRIVACY_HANDLER = """  $('#stamp').addEventListener('click', () => {
    openModal({
      title: 'Your files stay on this PC',
      body: h('div', { class: 'local-privacy' },
        h('p', null, 'Folio Windows opens the files you choose, processes them in your browser, and saves results through your browser’s download controls.'),
        h('ul', null,
          h('li', null, 'PDF tools and existing-image imports work with Wi-Fi turned off. Receiving new phone scans needs your private Wi-Fi, but no internet connection.'),
          h('li', null, 'The optional Windows launcher checks GitHub for updates. It never sends your files, file names, PC name or signatures. Opening Folio-Windows.html does not check for updates.'),
          h('li', null, 'The page blocks internet connections. Scan to PDF can connect only to the scanner helper on this PC (127.0.0.1:47321). Your phone sends photos directly to that helper over your private Wi-Fi.'),
          h('li', null, 'Opened documents and received scans are held in memory. Save your PDF, stop phone scanning, and close Folio when finished.'),
          h('li', null, 'Tool settings stay in this browser. A signature is remembered only if you select “Remember on this PC”.'),
          h('li', null, 'For files to remain only on this PC, choose a folder outside OneDrive, Dropbox, or other synced locations when saving.')),
        h('p', { class: 'hint' }, 'This page controls its own connections. Your browser, extensions, and Windows have their own settings.'),
        button('Forget saved signatures', 'trash', () => {
          try { localStorage.removeItem(SIG_KEY); } catch { /* storage unavailable */ }
          sigCurrent.signature = null;
          sigCurrent.initials = null;
          toast('Remembered signatures cleared. Signatures already placed on a page stay on that page.', 'ok');
        }, 'btn small')),
      actions: [{ label: 'Done', primary: true, value: true }],
    });
  });"""


def patch_desktop(text):
    # Keep the upstream tool registry, file queue, editor and routing.
    logo = (Path(__file__).resolve().parents[1] / 'docs/glacier.svg').read_text(encoding='utf-8').strip()
    modules = ['updates.js', 'glacier/icons.js', 'glacier/scene.js', 'glacier/desktop.js']
    desktop = 'const GLACIER_MARK = ' + json.dumps(logo) + ';\n' + '\n'.join(source_text(p) for p in modules)
    start = text.index("function greeting() {", text.index("const TOOL_WORDS"))
    text = text[:start] + desktop + '\n\n' + text[text.index("/* ---------- Garbage collection", start):]
    start = text.index("function buildNav() {")
    text = text[:start] + text[text.index("function init() {", start):]
    start = text.index("/* The home screen is a list of tools")
    text = text[:start] + text[text.index("const KIND_WORDS =", start):]
    for before, after in [
        ("  buildNav();", "  buildDesktop();"),
        ("  $('#mobile-home').addEventListener('click', () => go('home'));", ""),
        ("  const v = t ? t.view() : homeView();", "  syncDesktop(t);\n  const v = t ? t.view() : homeView();"),
        ("  if (!t) { pickToolFirst(); return; }", ""),
        ("  if (S.tool === 'home') { pickToolFirst(); return addChain; }",
         "  if (S.tool === 'home') {\n    addChain = addChain.then(() => importAtHome(files)).catch(e => toast(e.message, 'error'));\n    return addChain;\n  }"),
        ("const accepts = () => !!TOOL[S.tool]", "const accepts = () => S.tool === 'home' || !!TOOL[S.tool]"),
        ("$('#drop-target').textContent = t ? t.title : '';", "$('#drop-target').textContent = t ? t.title : 'Folio';"),
        ("class: 'dz-art', html: DZ_ART", "class: 'dz-art', html: GLACIER_SCENE"),
        ("class: 'head-title' }, toolIcon(t, true)", "class: 'head-title' }, toolMark(t)"),
    ]:
        text = replace_once(text, before, after)
    return text


def patch_module(name, text):
    if name == "41-scan.js":
        text = phone_scan(text)
    elif name == "10-shell.js":
        text = replace_once(text, "  { id: 'topdf', name: 'Convert to PDF' },",
            "  { id: 'protect', name: 'Protect' },\n  { id: 'topdf', name: 'Convert to PDF' },")
        text = replace_once(text, "optimize: 1, topdf: 2, frompdf: 3", "optimize: 1, protect: 3, topdf: 2, frompdf: 3")
        text = replace_once(text, "const TOOL_WORDS = {", """const TOOL_WORDS = {
  reader: 'read view open adobe acrobat reader xfa ircc immigration forms please wait',
  lock: 'encrypt security password protect', unlock: 'unlock open read temporary password protect',
  remove: 'remove pdf password protection decrypt unprotect save copy permanently',
  watermark: 'stamp logo text overlay copyright confidential draft',""")
        text = replace_once(text, "  const srcs = await openSources(list);\n  for (const src of srcs) tool.attach(src);",
            "  const srcs = await openSources(list, tool);\n  attachPdfSources(tool, srcs);")
        text = replace_once(text, "async function openSources(list) {", "async function openSources(list, tool) {")
        text = replace_once(text, "const src = await createSource(f, kind);", "const src = await createSource(f, kind, tool);")
        text = text.replace("open it in Preview and use File › Print › Save as PDF first.",
                            "use Remove PDF Password to save a copy first.")
        text = replace_once(text, "const USER_NAME = 'Vraj';", source_text("greeting.js"))
        text = replace_once(text, "scan: 'phone camera paper document'",
            "scan: 'phone mobile camera wifi QR local image scanner paper cleanup document'")
        text = patch_desktop(text)
        start = text.index("  $('#stamp').addEventListener('click', () => {")
        end = text.index("  render();", start)
        text = text[:start] + PRIVACY_HANDLER + "\n" + text[end:]
        text = replace_once(text,
            "document.title = t ? `${t.title} – Folio` : 'Folio';",
            "document.title = t ? `${t.title} – Folio Windows` : 'Folio Windows';")
    elif name == "02-sources.js":
        text = replace_once(text, "noText = false, background =", "noText = false, folioGlyph, background =")
        text = replace_once(text, "  const counter = { n: 0 };", "  if (folioGlyph) ctx.folioGlyph = folioGlyph;\n  const counter = { n: 0 };")
        text = replace_once(text, 'async function createSource(file, kind) {', 'async function createSource(file, kind, tool) {')
        text = replace_once(text, '    src.encrypted = looksEncrypted(src.bytes);', '''    src.encrypted = looksEncrypted(src.bytes);
    if (tool?.rawPdf) {
      if (indexOfBytes(src.bytes.subarray(0, 1024), PDF_SIG) < 0) {
        toast('Choose a valid PDF file.', 'error'); return null;
      }
      sources.set(src.id, src);
      return src;
    }
    src.readForms = !!tool;''')
        text = replace_once(text, '      src.pages = pd.numPages;', '''      src.pages = pd.numPages;
      const info = await pd.getMetadata().then(m => m.info).catch(() => null);
      if (info) {
        src.encrypted = !!info.EncryptFilterName;
        src.xfa = !!info.IsXFAPresent || pd.isPureXfa;
        src.signed = !!info.IsSignaturesPresent;
      }''')
        text = replace_once(text, "enableXfa: false,", "enableXfa: !!src.readForms,")
        text = replace_once(text,
            'Open Folio in Safari for HEIC photos.',
            'Save the photo as JPG or PNG first, then add it again.')
    elif name == "03-pdfbuild.js":
        text = replace_once(text, "rot, dpi, quality, paint) {", "rot, dpi, quality, paint, folioGlyph) {")
        text = replace_once(text, "index, { dpi, extraRot: rot });", "index, { dpi, extraRot: rot, folioGlyph });")
        text = replace_once(text, "special && special.paint));", "special && special.paint, special && special.folioGlyph));")
        text = replace_once(text, "if (smaller.length > stored * 0.92) continue;", "if (smaller.length >= stored) continue;")
        text = replace_once(text, "if (d.get(N('Decode')) || d.lookup(N('Mask')) instanceof PDFArray) return false;",
                            "if (d.get(N('Decode')) || d.get(N('Mask')) || d.get(N('SMask'))) return false;")
        text = replace_once(text, "  const bytes = await doc.save({ useObjectStreams: true, addDefaultPage: false });",
                            "  if (!replaced) return null;\n  const bytes = await doc.save({ useObjectStreams: true, addDefaultPage: false, updateFieldAppearances: false });")
    elif name == "26-compress-toimg-numbers.js":
        text = source_text("compress.js") + "\n" + text[text.index("/* ---------- PDF to JPG ---------- */"):]
    elif name == "99-init.js":
        text = "\n".join(source_text(t) for t in ["pdf_engine.js", "reader.js", "watermark.js"]) + "\n" + text
    elif name == "01-ui.js":
        text = replace_once(text,
            'Saved “${name}” to Downloads (${fmtSize(blob.size)}).',
            'Download ready: “${name}” (${fmtSize(blob.size)}). Check your browser’s downloads or save dialog.')
    elif name == "31-sign.js":
        start = text.index("const SIG_FONTS = [")
        end = text.index("const SIG_INKS", start)
        text = text[:start] + """const SIG_FONTS = [
  ['"Segoe Script", "Lucida Handwriting", cursive', 'Segoe Script'],
  ['"Lucida Handwriting", "Segoe Script", cursive', 'Lucida Handwriting'],
  ['"Brush Script MT", "Segoe Script", cursive', 'Brush Script'],
  ['"Monotype Corsiva", "Segoe Script", cursive', 'Monotype Corsiva'],
  ['"Comic Sans MS", cursive', 'Comic Sans'],
];
""" + text[end:]
    elif name == "30-editor.js":
        text = patch_editor(text)
    elif name == "50-pdfread.js":
        text = replace_once(text, "      font.name = name;", "      font.name = name; font.sourceName = String(f.name || '');")
        text = replace_once(text, "angle: Math.atan2(m[1], m[0]),", "angle: Math.atan2(m[1], m[0]), horizontalScale: Math.hypot(m[0], m[1]) / size,")
    elif name == "67-xlsx.js":
        # CSV and workbooks without explicit styles have no indent value.
        # The original multiplied undefined by 9, producing NaN PDF coordinates.
        text = replace_once(text,
            "    const pad = 2 + xf.indent * 9;",
            "    const pad = 2 + (Number.isFinite(xf.indent) ? xf.indent : 0) * 9;")
    text = windows_text(text)
    text = text.replace("h('kbd', null, 'Ctrl'), ' ', h('kbd', null, 'O')", "h('kbd', null, 'Ctrl'), ' + ', h('kbd', null, 'O')")
    # Keep this adaptation's browser settings separate from the original app.
    text = text.replace("pdf-toolkit/v2", "folio-windows/v1")
    text = text.replace("pdf-toolkit/signatures", "folio-windows/signatures")
    return text


def build(upstream, output):
    upstream, output = Path(upstream).resolve(), Path(output).resolve()
    output.mkdir(parents=True, exist_ok=True)
    html = (upstream / "dist/Folio.html").read_text(encoding="utf-8")
    if html.count("/* ===== 00-util.js ===== */") != 1:
        raise ValueError("Expected Folio 1.0.0's prebuilt HTML module markers")
    html = patch_pdf_renderer(html)
    # Replace exactly the application script, retaining the bundled fonts.
    pattern = r"<script>\s*\(function \(\) \{\s*/\* ===== 00-util\.js ===== \*/.*?</script>"
    app = "(function () {\n" + "\n".join(
        f"/* ===== {p.name} ===== */\n" + patch_module(p.name, p.read_text(encoding="utf-8"))
        for p in sorted((upstream / "src/js").glob("*.js"))) + "\n})();\n"
    project = Path(__file__).resolve().parent.parent
    package = json.loads((project / 'package.json').read_text(encoding='utf-8'))
    version = package['version']
    if not re.fullmatch(r'[0-9]{1,5}\.[0-9]{1,5}\.[0-9]{1,5}', version):
        raise ValueError('Expected a three-part Folio version')
    app = replace_once(app, '__FOLIO_VERSION__', version)
    download_ref = package.get('downloadRef', 'main')
    if download_ref not in ('main', 'testing-v' + version):
        raise ValueError('Expected main or this version’s testing branch')
    app = replace_once(app, '__DOWNLOAD_REF__', download_ref)
    if re.search(r"</script|<!--", app, re.I):
        raise ValueError("Application contains an HTML script terminator")
    html, count = re.subn(pattern, lambda m: "<script>\n" + app + "</script>", html, flags=re.S)
    if count != 1:
        raise ValueError(f"Expected one application script; got {count}")
    html = windows_text(html)
    html = html.replace('Files are never uploaded', 'Never sent to the cloud')
    html = html.replace('files are never uploaded', 'files are never sent to the cloud')
    if "connect-src http://127.0.0.1:47321 blob: data:;" not in html:
        raise ValueError("Expected the pinned loopback-only network policy")
    html = replace_once(html, "<title>Folio</title>", "<title>Folio Windows</title>")
    html = replace_once(html, "<title>Folio Windows</title>",
        f'<meta name="folio-version" content="{version}">\n<title>Folio Windows</title>')
    html = replace_once(html, '<html lang="en">', '<html lang="en" data-theme="light">')
    html = replace_once(html, '<title>Folio Windows</title>', '<title>Folio Windows</title>\n<link rel="icon" id="app-icon">')
    start = html.index('<aside class="sidebar">')
    end = html.index('<main class="main">', start)
    html = html[:start] + '<aside class="sidebar" aria-label="Folio"></aside>\n' + html[end:]
    # The scanner is a separate file in the complete ZIP.
    html = embed_engine(html, Path(__file__).resolve().parent.parent)
    html, count = re.subn(r'<script type="text/plain" id="scan-helper-src">.*?</script>',
                         '', html, count=1, flags=re.S)
    if count != 1:
        raise ValueError("Embedded helper not found")
    css = (Path(__file__).parent / "windows.css").read_text(encoding="utf-8")
    css += source_text('glacier/glacier.css')
    for weight, face in [(400, 'regular'), (700, 'bold')]:
        font = (project / 'source' / 'glacier' / f'dm-{face}.woff').read_bytes()
        data = base64.b64encode(font).decode('ascii')
        css += f'\n@font-face{{font-family:Desk;font-weight:{weight};font-display:swap;src:url(data:font/woff;base64,{data}) format("woff")}}'
    html = replace_once(html, "</style>", source_text('xfa.css') + css + "\n</style>")
    html = re.sub(r"(?m)^//# sourceMappingURL=.*$", "", html)
    target = output / "Folio-Windows.html"
    target.write_bytes(html.encode("utf-8"))
    (output / "application-check.js").write_text(app, encoding="utf-8")
    print(f"Built {target} ({target.stat().st_size:,} bytes)")
    return target


if __name__ == "__main__":
    if len(sys.argv) not in (2, 3):
        raise SystemExit(__doc__)
    build(sys.argv[1], sys.argv[2] if len(sys.argv) == 3 else Path(__file__).resolve().parent.parent)
