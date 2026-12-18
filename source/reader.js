/* Keep dynamic forms away from tools that only see the fallback page. */
function attachPdfSources(tool, list) {
  for (const src of list) {
    if (tool.id !== 'reader' && src.xfa) {
      if (list.length === 1 && S.tool === tool.id) {
        TOOL.reader.attach(src);
        go('reader');
        toast('Opened the Adobe form in PDF Reader to keep its fields and scripts intact.', 'info', 7500);
      } else {
        toast(`Skipped “${src.name}”. Open this Adobe form in PDF Reader.`, 'warn', 8500);
      }
    } else if (src.encrypted && ['lock','watermark','compress'].includes(tool.id)) {
      toast(`Save a password-free copy of “${src.name}” first to keep its text and forms.`, 'warn', 9500,
        {label:'Remove PDF Password', run:() => { go('remove'); addFiles([src.file]); }});
    } else {
      tool.attach(src);
    }
  }
}

// Show PDF.js's layout only. No active links, scripts, HTML injection, form
// submission or external resources, even if the form describes such actions.
function readOnlyXfa(root, vp) {
  const tags = new Set('div p span b i em strong sub sup u br ol ul li a img label button input textarea select option svg path line rect ellipse circle polygon polyline g'.split(' '));
  const attrs = new Set('class id type alt role aria-label aria-level aria-required aria-checked width height x y x1 y1 x2 y2 rx ry cx cy r d points fill stroke viewBox value selected checked title textContent'.split(' '));
  const safeValue = v => typeof v === 'string' && !/url\s*\(|\\|@import|expression\s*\(/i.test(v);
  function clean(node) {
    if (!node || node.name === '#text') return node;
    if (!tags.has(node.name)) return null;
    const attr = {};
    for (const [key,value] of Object.entries(node.attributes || {})) {
      if (value == null) continue;
      if (key === 'style') {
        attr.style = Object.fromEntries(Object.entries(value).filter(([k,v]) =>
          /^[a-zA-Z-]+$/.test(k) && k !== 'cssText' && k !== 'behavior' &&
          (typeof v === 'number' || safeValue(v)) && !(k === 'position' && /fixed|sticky/i.test(v))));
      } else if (key === 'class' && Array.isArray(value)) attr.class = value.filter(c => /^xfa\w+$/.test(c));
      else if (key === 'xmlns' && value === 'http://www.w3.org/2000/svg') attr.xmlns = value;
      else if (key === 'src' && node.name === 'img' && /^(blob:|data:image\/(jpeg|png|gif|webp);base64,)/i.test(value)) attr.src = value;
      else if (key === 'type' && node.name === 'input') attr.type = ['radio','checkbox'].includes(value) ? value : 'text';
      else if (attrs.has(key) && !(['fill','stroke'].includes(key) && !safeValue(value))) attr[key] = value;
    }
    return {name:node.name, value:node.value, attributes:attr, children:(node.children || []).map(clean).filter(Boolean)};
  }
  const div = h('div', {inert:true});
  const tree = clean(root);
  if (!tree || !tree.children.length) throw new Error('Empty form');
  pdfjsLib.XfaLayer.render({xfaHtml:tree, viewport:vp, div, linkService:{addLinkAttributes(){}}});
  for (const control of $$('input, textarea, select, button', div)) control.disabled = true;
  return div;
}

defineTool({
  id:'reader', group:'organize', order:-1, icon:'eye', name:'PDF Reader', title:'PDF Reader',
  desc:'View PDFs and supported Adobe XFA forms on this PC.',
  blurb:'Open PDFs and Adobe forms, including IRCC.',
  multi:false, dz:'Choose a PDF, including a form that normally shows “Please wait…”.',
  state:{srcId:null, page:1, zoom:0},
  attach(src) { Object.assign(this.state, {srcId:src.id, page:1, zoom:0}); },
  live:pdfIds,
  view() {
    const st = this.state, src = sources.get(st.srcId);
    if (!src) return {content:dropZone(this)};
    const page = st.page;
    const prev = button('Previous', null, () => turn(page - 1), 'btn small');
    const next = button('Next', null, () => turn(page + 1), 'btn small');
    prev.disabled = page === 1;
    next.disabled = page === src.pages;
    const turn = n => {
      st.page = clamp(Math.trunc(n) || 1, 1, src.pages);
      render(); $('#content').scrollTop = 0;
    };
    const pageInput = numberInput(page,{min:1,max:src.pages,label:'Page number',onChange:turn,width:'65px'});
    pageInput.addEventListener('keydown',e => { if (e.key === 'Enter') pageInput.blur(); });
    const zoom = h('select', {class:'select', 'aria-label':'Zoom'}, [0,.75,1,1.25,1.5,2,3].map(n =>
      h('option', {selected:st.zoom === n, value:String(n)}, n ? Math.round(n*100)+'%' : 'Fit width')));
    zoom.onchange = () => { st.zoom = Number(zoom.value); render(); };
    const surface = h('div', {class:'pdf-paper', 'aria-label':`Page ${page}`}, hint('Opening page…'));
    const stage = h('div', {class:'pdf-reader'}, surface);
    const warning = 'Read-only Adobe form. Scripts and validation are off. Use the original in desktop Acrobat Reader to fill, validate and generate IRCC barcodes.';
    const status = h('span', {class:'pdf-filename', title:src.name}, src.name);
    return {
      actions:[
        ...(src.encrypted ? [button('Remove PDF Password', 'unlock', () => {
          go('remove'); addFiles([src.file]);
        })] : []),
        ...pdfActions(this)
      ],
      toolbar: h('div', {class:'pdf-reader-header'}, status, src.xfa && h('span', {class:'pdf-caution'}, warning)),
      content:stage,
      bar:bar([prev,field('Page',pageInput),summary('of '+src.pages),next], [field('Zoom',zoom)]),
      after:async () => {
        try {
          const pd = await getPdfjs(src);
          const pdfPage = await pd.getPage(page);
          const options = {scale:1, dontFlip:pd.isPureXfa};
          const unit = pdfPage.getViewport(options);
          const scale = st.zoom || Math.min(2, Math.max(0.1, (stage.clientWidth-6)/unit.width));
          const vp = pdfPage.getViewport({...options, scale});
          let view;
          if (pd.isPureXfa) {
            view = readOnlyXfa(await pdfPage.getXfa(), vp);
          } else {
            if (src.xfa && src.pages === 1) {
              const content = await pdfPage.getTextContent();
              if (/please\s*wait/i.test(content.items.map(i => i.str).join(' '))) throw new Error('Unsupported form');
            }
            const factor = Math.min(2, Math.max(1.5, window.devicePixelRatio || 1));
            const result = await renderPdfPage(src, page-1, {dpi:72*scale*factor});
            view = result.canvas;
          }
          if (!surface.isConnected) return;
          Object.assign(surface.style, {width:vp.width+'px', height:vp.height+'px'});
          surface.replaceChildren(view);
        } catch {
          surface.replaceChildren(h('p', {class:'pdf-caution'}, src.xfa
            ? 'This Adobe form can’t be previewed here. Open the original PDF in desktop Adobe Acrobat Reader.'
            : 'Couldn’t display this page. Try another page or check the original PDF.'));
        }
      },
    };
  },
});
