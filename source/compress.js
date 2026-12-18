/* Compare actual files. A small reduction can make the difference at an upload limit. */
async function smallerPdf(src, level, flatten, progress, label) {
  let best = {size:src.size, bytes:null, note:'No smaller copy at this setting'};
  function keep(bytes, note) {
    if (bytes && bytes.length > 0 && bytes.length < best.size) best = {size:bytes.length, bytes, note};
  }
  await progress.update(null, null, label + ': optimizing PDF structure…');
  const compact = await runPdfEngine('compress', src.bytes);
  keep(compact, 'Lossless');
  if (level) {
    await progress.update(null, null, label + ': optimizing embedded images…');
    // qpdf handles raw and Flate images (e.g. PNG scans), inline images,
    // and JPEGs. Also test the original JPEGs at lower pixel dimensions.
    const imageCopy = await runPdfEngine('compress', src.bytes, {quality:Math.round(level.q*100)});
    keep(imageCopy, 'Optimized images');
    const reduced = await shrinkImages(src, level, progress, label);
    if (reduced) {
      keep(reduced.bytes, 'Resized images');
      keep(await runPdfEngine('compress', reduced.bytes), 'Resized images');
    }
    if (flatten) keep(await flattenPdf(src, level, progress, label), 'Flattened to images');
  }
  return {...best, name:baseName(src.name)+' (compressed).pdf'};
}
function savedSize(src, r) {
  const saved = src.size - r.size, pct = saved * 100 / src.size;
  return `${fmtSize(saved)} saved · ${pct < .1 ? '<0.1' : pct.toFixed(1)}%`;
}

defineTool({
  id:'compress', group:'optimize', order:1, icon:'compress',
  name:'Compress PDF', title:'Compress PDF',
  desc:'Reduce file size and keep the smallest copy. Your original stays intact.',
  blurb:'Shrink files for email and online forms.',
  accept:['pdf'], multi:true, dz:'Choose one or more files. Photos and scans usually shrink the most.',
  state:{items:[], level:'balanced', flatten:false, results:{}},
  loadPrefs(p,pick) { this.state.level = pick(p.level, ['lossless','light','balanced','strong'], 'balanced'); },
  savePrefs() { return {level:this.state.level}; },
  attach(src) { this.state.items.push({key:uid(), srcId:src.id}); this.state.results = {}; this.state.flatten = false; },
  live() { return itemsLive(this.state.items); },
  view() {
    const st = this.state;
    if (!st.items.length) return {content:dropZone(this)};
    const rows = h('div', {class:'rows compress-rows'}, st.items.map(it => {
      const src = sources.get(it.srcId), r = st.results[it.key];
      const result = r && (r.bytes
        ? [h('span', {class:'size', title:`${src.size} → ${r.size} bytes`}, `${fmtSize(src.size)} → ${fmtSize(r.size)}`),
          h('span', {class:'saved'}, savedSize(src,r))]
        : h('span', {class:'none'}, r.note));
      return h('div', {class:'row'},
        h('div', {class:'slot'}, sheet(src,0)),
        h('div', null, h('div', {class:'row-name', title:src.name}, src.name),
          h('div', {class:'row-meta'}, describe(src), r?.bytes && ' · '+r.note,
            src.signed && h('span', {class:'warn'}, ' · Rewriting can invalidate signatures'))),
        h('div', {class:'result'}, result),
        h('div', {class:'row-actions'}, r?.bytes && button('Save','download',() => download(r.bytes,r.name),'btn small'),
          iconBtn('x','Remove',() => removeItem(st,it.key))));
    }));
    const strengths = [['lossless','Lossless'],['light','Light'],['balanced','Balanced'],['strong','Strong']];
    const note = st.level === 'lossless' ? 'Optimizes internal PDF data without reducing image quality.'
      : st.flatten ? 'Also try turning pages into images. A flattened copy loses selectable text, links and interactive fields.'
        : 'Keeps text, links and form fields. Higher strength trades image detail for smaller files.';
    const controls = [
      field('Strength',seg(strengths,st.level,v => {st.level=v; st.results={}; st.flatten=false; savePrefs(); render();},'Compression strength')),
      st.level !== 'lossless' && check('Flatten pages',st.flatten,v => {st.flatten=v; st.results={}; render();}),
    ];
    const saved = Object.values(st.results).filter(r => r.bytes).length;
    const total = st.items.length;
    const summaryText = Object.keys(st.results).length ? `${saved} of ${total} smaller` : plural(total, 'file');
    return {
      actions:[addMoreBtn(),clearBtn(() => {st.items=[];st.results={};st.flatten=false;})],
      content:h('div',null,rows,h('p',{class:st.flatten?'pdf-caution':'hint'},note)),
      bar:bar(controls,[summary(summaryText),primary(total > 1 ? 'Compress PDFs':'Compress PDF',() => this.run())]),
    };
  },
  async run() {
    const st = this.state;
    st.results = {};
    await runJob('Compressing', async b => {
      const outputs = [];
      for (const [index,it] of st.items.entries()) {
        const src = sources.get(it.srcId);
        try {
          const r = await smallerPdf(src, LEVELS[st.level], st.flatten, b, `File ${index+1} of ${st.items.length}`);
          st.results[it.key] = r;
          if (r.bytes) outputs.push({name:r.name, data:r.bytes});
        } catch {
          st.results[it.key] = {note:'Couldn’t compress this PDF'};
        }
      }
      if (outputs.length === 0) {
        const failed = Object.values(st.results).some(r => r.note.startsWith('Couldn’t'));
        toast(failed ? 'Couldn’t finish compression. Check the file and enable WebAssembly in your browser.'
          : 'No smaller copy at these settings. Your original is unchanged.', 'warn', 8000);
      } else if (st.items.length === 1) download(outputs[0].data, outputs[0].name);
      else {
        await b.update(null,null,'Packing the smaller files…');
        download(await makeZip(outputs), 'Compressed PDFs.zip');
      }
    });
  },
});
