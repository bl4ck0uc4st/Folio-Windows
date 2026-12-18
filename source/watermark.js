/* The preview and export share the same transparent artwork and placement. */
ICON.watermark = svg('<path d="M4 10.5h3.6c.7-2-1-3.5-1-5.2a3.4 3.4 0 0 1 6.8 0c0 1.7-1.7 3.2-1 5.2H16a1.7 1.7 0 0 1 1.7 1.7V15H2.3v-2.8A1.7 1.7 0 0 1 4 10.5ZM4 18h12"/>');
function stampArt(st) {
  if (st.mode === 'image') return st.logo;
  const text = st.text.trim();
  if (!text) return null;
  const canvas = canvasFor(1,1);
  const ctx = canvas.getContext('2d');
  const family = 'bold 180px "Segoe UI", Arial, sans-serif';
  ctx.font = family;
  const width = Math.ceil(ctx.measureText(text).width)+40;
  const ratio = Math.min(1, 3200/width);
  canvas.width = Math.ceil(width*ratio);
  canvas.height = Math.ceil(260*ratio);
  ctx.scale(ratio,ratio);
  ctx.font = family;
  ctx.fillStyle = st.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text,width/2,137);
  return canvas;
}

function stampBox(w, hgt, image, st) {
  const angle = st.angle * Math.PI / 180, c = Math.cos(angle), s = Math.sin(angle);
  const across = image.width * Math.abs(c) + image.height * Math.abs(s);
  const down = image.height * Math.abs(c) + image.width * Math.abs(s);
  const k = Math.min(w * st.size/100 / across, hgt * .9 / down);
  const x = w/2;
  const y = st.position === 'top' ? hgt*.05 + down*k/2 :
    st.position === 'bottom' ? hgt*.95 - down*k/2 : hgt/2;
  return {x,y,width:image.width*k,height:image.height*k,angle,c,s};
}

async function saveWatermark(src, st, art, indices, progress) {
  const doc = await loadFresh(src);
  if (!doc) throw new Error('Folio cannot safely edit the original pages in this file.');
  const image = await doc.embedPng(await blobBytes(await canvasToBlob(art,'image/png')));
  for (const [n,i] of indices.entries()) {
    const page = doc.getPage(i), box = page.getCropBox(), r = norm(page.getRotation().angle);
    const {width:W,height:H} = box;
    const m = stampBox(r%180 ? H:W, r%180 ? W:H, art,st);
    // Transform the visible centre (top-left coordinates) to the native PDF
    // bottom-left image origin, accounting for the crop and page rotation.
    const vx = m.x - (m.width*m.c - m.height*m.s)/2;
    const vy = (r%180 ? W:H) - m.y - (m.width*m.s + m.height*m.c)/2;
    const [x,y] = r===90 ? [W-vy,vx] : r===180 ? [W-vx,H-vy] : r===270 ? [vy,H-vx] : [vx,vy];
    page.drawImage(image,{x:x+box.x,y:y+box.y,width:m.width,height:m.height,
      opacity:st.opacity/100,rotate:degrees(r+st.angle)});
    await progress.update(n+1,indices.length,`Watermarking page ${i+1}`);
  }
  download(await doc.save({updateFieldAppearances:false}), baseName(src.name)+' (watermarked).pdf');
}

defineTool({
  id:'watermark', group:'edit', order:4, icon:'watermark', multi:false,
  name:'Watermark PDF', title:'Watermark PDF',
  desc:'Preview a text or image watermark and apply it to selected pages.',
  blurb:'Stamp text or a logo on your pages.',
  dz:'Choose a PDF to mark with text or a PNG or JPG logo.',
  state:{srcId:null,mode:'text',text:'DRAFT',color:'#196961',size:64,angle:35,opacity:25,position:'center',ranges:'',logo:null},
  attach(src) { Object.assign(this.state,{srcId:src.id,ranges:'',text:'DRAFT',logo:null,mode:'text'}); },
  live:pdfIds,
  view() {
    const st = this.state, src = sources.get(st.srcId);
    if (!src) return {content:dropZone(this)};
    const canvas = canvasFor(1,1), preview = h('div',{class:'wm-preview'}, canvas);
    const pageNote = h('span',{class:'hint'}), err = h('div',{class:'field-error',role:'alert'});
    let art, selected, current = -1, base, attempt = 0;
    const save = primary('Add watermark', () => {
      if (!save.disabled) runJob('Adding watermark', b => saveWatermark(src,{...st},art,selected,b));
    },true);
    const redraw = async () => {
      const turn = ++attempt;
      save.disabled = true;
      const ranges = parseRanges(st.ranges,src.pages);
      selected = st.ranges.trim() ? unique(ranges.groups.flat()) : Array.from({length:src.pages},(_,i) => i);
      art = stampArt(st);
      err.textContent = ranges.error || (!selected.length ? 'Enter a page or range.' : !art ?
        (st.mode==='text' ? 'Enter watermark text.' : 'Choose a PNG or JPG logo.') : '');
      const index = selected[0] || 0;
      try {
        if (!base || index !== current) {
          const {canvas:next} = await renderPdfPage(src,index,{maxSide:1400});
          if (turn !== attempt || !canvas.isConnected) {freeCanvas(next); return;}
          freeCanvas(base);
          base = next;
          current = index;
        }
        canvas.width=base.width; canvas.height=base.height;
        const ctx=canvas.getContext('2d');
        ctx.drawImage(base,0,0);
        if (art && !ranges.error) {
          const m = stampBox(canvas.width,canvas.height,art,st);
          ctx.translate(m.x,m.y);
          ctx.rotate(-m.angle);
          ctx.globalAlpha = st.opacity/100;
          ctx.drawImage(art,-m.width/2,-m.height/2,m.width,m.height);
        }
        pageNote.textContent = `Preview · Page ${index+1} of ${src.pages}`;
        save.disabled = !!err.textContent;
      } catch {err.textContent = 'Couldn’t preview this page.';}
    };
    const label = (title,control) => h('label',{class:'pdf-label'},title,control);
    const set = key => e => {st[key]=e.target.value;redraw();};
    const slider = (title,key,min,max,unit) => {
      const readout = h('output',null,st[key]+unit);
      return label(h('span',{class:'wm-setting'},title,readout),
        h('input',{type:'range','aria-label':title,min,max,value:st[key],oninput:e=>{
          st[key]=Number(e.target.value);readout.textContent=st[key]+unit;redraw();
        }}));
    };
    const file = h('input',{type:'file',accept:'image/png,image/jpeg','aria-label':'Logo',onchange:async () => {
      const f=file.files[0]; if (!f) return;
      try {
        if (!['jpeg','png'].includes(sniffImage(new Uint8Array(await f.slice(0,16).arrayBuffer())))) throw new Error();
        const img=await blobToImage(f);
        if (!file.isConnected) return;
        const k=Math.min(1,2400/Math.max(img.naturalWidth,img.naturalHeight));
        const logo=canvasFor(img.naturalWidth*k,img.naturalHeight*k);
        logo.getContext('2d').drawImage(img,0,0,logo.width,logo.height);
        st.logo=logo;
        redraw();
      } catch {st.logo=null;redraw();toast('Choose a readable PNG or JPG logo.','error');}
    }});
    const controls = h('div',{class:'pdf-panel wm-controls'},
      seg([['text','Text'],['image','Image']], st.mode, v=>{st.mode=v;render();},'Watermark type'),
      st.mode==='text' ? h('div',{class:'wm-input'},
        label('Watermark text',h('input',{class:'text full',type:'text',maxlength:120,value:st.text,oninput:set('text')})),
        label('Color',h('input',{type:'color',value:st.color,oninput:set('color')}))) : label('PNG or JPG logo',file),
      slider('Size','size',5,90,'%'),slider('Opacity','opacity',1,100,'%'),slider('Angle','angle',-90,90,'°'),
      label('Position',h('select',{class:'select','aria-label':'Position',onchange:set('position')},['Top','Center','Bottom'].map(value=>
        h('option',{value:value.toLowerCase(),selected:st.position===value.toLowerCase()},value)))),
      label('Pages',h('input',{class:'text full',type:'text',value:st.ranges,placeholder:'All pages or 1, 3-5',oninput:set('ranges')})),
      src.signed && h('span',{class:'pdf-caution'},'A watermark can invalidate digital signatures.'),err);
    return {
      actions:[button('Choose another PDF',null,openPicker),clearBtn(()=>{Object.assign(st,{srcId:null,logo:null,text:'DRAFT',ranges:''});})],
      content:h('div',{class:'wm-layout'},h('div',{class:'wm-stage'},preview,pageNote),controls),
      bar:bar([h('span',{class:'pdf-filename',title:src.name},src.name)],[save]),
      after:redraw,
    };
  },
});
