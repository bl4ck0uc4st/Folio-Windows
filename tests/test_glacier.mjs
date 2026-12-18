// Exercise the real app with synthetic local files. Only refresh published images on request.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {readFile,mkdir,copyFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const out=resolve(root,'docs/screenshots');
const preview=pathToFileURL(resolve(root,'Folio-Windows.html')).href+'?pc=Vraj';
const temp=resolve(root,'test-output/design');
await mkdir(temp,{recursive:true});
const which=process.env.FOLIO_BROWSER_PATH;
const browser=await chromium.launch({chromiumSandbox:true,executablePath:which || undefined});
const options={viewport:{width:1440,height:956},timezoneId:'America/Edmonton',reducedMotion:'reduce'};
const looks=['light','dark'];
const errors=[];
async function newPage(look) {
  const page=await browser.newPage(options);
  page.setDefaultTimeout(6000);
  await page.route(/^https?:/,r=>{
    if(new URL(r.request().url()).hostname !== '127.0.0.1') errors.push('Unexpected request: '+r.request().url().slice(0,90));
    return r.abort();
  });
  page.on('pageerror',e=>errors.push(e.message.slice(0,130)));
  await page.clock.setFixedTime(new Date('2026-12-18T16:32:00Z'));
  await page.goto(preview);
  assert.equal(await page.getAttribute('html','data-theme'),'light');
  await page.click('.theme-choice[data-theme='+look+']');
  await page.reload();
  assert.equal(await page.getAttribute('html','data-theme'),look);
  assert.equal(await page.getAttribute('.theme-choice[data-theme='+look+']','aria-pressed'),'true');
  await ready(page);
  return page;
}
async function ready(page){
  await page.mouse.move(0,0);
  await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
}
async function snap(page,path) {
  await ready(page);
  await page.screenshot({path,animations:'disabled'});
}
async function checkGeometry(p,look,width) {
  const failures=await p.evaluate(()=>{
    const problems=[];
    for(const s of ['body','#content','.desk-top','.home','.tool-head','#bar','.desk-cta','.shortcut','.tc-name']) {
      for(const el of document.querySelectorAll(s)){
        if(el.clientWidth && el.scrollWidth>el.clientWidth+2) problems.push(s+' overflows '+(el.scrollWidth-el.clientWidth));
      }
    }
    const headers=['.brand','.theme-picker','.desk-top-search','.desk-person','.desk-privacy','#mobile-home'];
    const controls=headers.map(k=>[k,document.querySelector(k).getBoundingClientRect()]).filter(([,b])=>b.width);
    for(let i=0;i<controls.length;i++){
      const [s,b]=controls[i];
      if(b.left<0 || b.top<0 || b.right>innerWidth+1 || b.bottom>innerHeight+1)problems.push(s+' clipped');
      for(const [s2,c] of controls.slice(i+1))
        if(b.right>c.left && b.left<c.right && b.top<c.bottom && b.bottom>c.top)problems.push(s+' intersects '+s2);
    }
    return problems;
  });
  if(failures.length)errors.push(look+' '+width+': '+failures.join(', '));
}
async function pick(p,fn,files) {
  const waiting=p.waitForEvent('filechooser');
  await fn();
  await (await waiting).setFiles(files);
}
async function inspect(p,name) {
  const look=name;
  const visibleCards=p.locator('.tool-card:visible');
  const group=cat=>p.locator('.desk-filter[data-group="'+cat+'"]:visible').first();
  const home=()=>p.click('#mobile-home');
  const cards=()=>visibleCards.evaluateAll(nodes=>nodes.map(n=>n.dataset.tool));
  const all=await cards();
  assert.equal(new Set(all).size,23);
  assert.equal(await p.getAttribute('.brand','href'),'https://github.com/bl4ck0uc4st/Folio-Windows');
  assert.equal(await p.getByRole('link',{name:'Vraj Patel'}).getAttribute('href'),'https://github.com/bl4ck0uc4st');
  assert.equal(await p.innerText('#home-greeting'),'Good morning, Vraj.');
  assert.equal(await p.locator('.desk-mark svg').count(),1);
  await snap(p,resolve(temp,'home-'+name+'.png'));
  for(const [width,height] of [[1440,956],[1280,720],[1060,768],[992,710],[821,630],[768,650],[621,660],[430,760],[390,844],[360,740],[320,650]]) {
    await p.setViewportSize({width,height});await ready(p);
    await checkGeometry(p,look,width);
    if(width===390) await snap(p,resolve(temp,name+'-narrow.png'));
  }
  await p.setViewportSize({width:390,height:844});
  await p.locator('.save-tool').first().click();
  await group('saved').click();
  assert.deepEqual(await cards(),['reader']);
  await p.setViewportSize(options.viewport);
  await p.locator('.save-tool:visible').click();
  assert.equal(await visibleCards.count(),0);
  await group('all').click();
  await p.locator('.layout-view[data-layout=list]').click();
  assert.equal(await p.getAttribute('.directory','data-layout'),'list');
  await p.locator('.layout-view[data-layout=grid]').click();
  await p.fill('#tool-search','remove pdf password');
  await p.click('.theme-choice[data-theme='+(look==='light'?'dark':'light')+']');
  assert.deepEqual(await cards(),['remove']);
  await p.click('.theme-choice[data-theme='+look+']');
  await p.fill('#tool-search','');
  const seen=new Set();
  for(const cat of ['organize','edit','convert','protect','optimize']) {
    await group(cat).click(); (await cards()).forEach(x=>seen.add(x));
  }
  assert.deepEqual(seen,new Set(all));
  await group('all').click();
  await p.keyboard.press('Control+k');
  await p.keyboard.type('IRCC');
  assert.deepEqual(await cards(),['reader']);
  await p.keyboard.press('Escape');
  assert.equal(await visibleCards.count(),23);
  for (const id of all) {
    await p.click('.tool-card[data-tool="'+id+'"]');
    await p.waitForSelector('.main[data-tool="'+id+'"] #tool-head h1');
    await home();
  }
  await p.click('.open-scan');
  await p.waitForSelector('.main[data-tool=scan]');
  await p.keyboard.press('Control+k');
  assert.equal(await p.evaluate(()=>document.activeElement.id),'tool-search');
  console.log(name+': all 23 tools, filters, stars, keyboard, responsive layouts');
  const pdf=await examplePdf(p);
  const file={name:'Coast.pdf',mimeType:'application/pdf',buffer:pdf};
  await p.click('.shortcut-edit');
  await p.setInputFiles('#file-input',file);
  await p.waitForSelector('.ed-page.loaded');
  await snap(p,resolve(temp,name+'-editor.png'));
  await home();
  await pick(p,()=>p.click('.open-doc'),file);
  await p.waitForSelector('.main[data-tool=reader] .pdf-paper canvas');
  await home();
  await pick(p,()=>p.keyboard.press('Control+o'),[file,{...file,name:'Coast II.pdf'}]);
  await p.waitForSelector('.main[data-tool=merge] .grid > :nth-child(2)');
  const download=p.waitForEvent('download');
  await p.click('#bar .primary');
  const result=await (await download).path();
  const input=[...await readFile(result)];
  assert.equal(await p.evaluate(async bytes=>(await PDFLib.PDFDocument.load(new Uint8Array(bytes))).getPageCount(),input),2);
  await home();
  const data=await p.evaluateHandle(()=>{
    const dt=new DataTransfer();
    const canvas=document.createElement('canvas');
    canvas.width=96;canvas.height=120;
    return new Promise(r=>canvas.toBlob(blob=>{dt.items.add(new File([blob],'card.png',{type:'image/png'}));r(dt);}));
  });
  await p.dispatchEvent('body','dragover',{dataTransfer:data});
  assert.equal(await p.isVisible('#drop-overlay'),true);
  await p.dispatchEvent('body','drop',{dataTransfer:data});
  await p.waitForSelector('.main[data-tool=images] .grid');
  await home();
  await pick(p,()=>p.click('.open-doc'),{name:'Plan.csv',mimeType:'text/csv',buffer:Buffer.from('City,Day\nVictoria,1')});
  await p.waitForSelector('.main[data-tool=xls2pdf]');
  await home();
  await p.click('.shortcut-edit');
  await p.waitForSelector('.ed-page.loaded');
  const original=await p.locator('.ed-page').elementHandle();
  await p.click('.theme-choice[data-theme='+(look==='light'?'dark':'light')+']');
  assert.equal(await original.evaluate(el=>el===document.querySelector('.ed-page')),true);
  await p.click('.theme-choice[data-theme='+look+']');
  for(const [width,height] of [[1440,956],[1024,768],[821,648],[390,844],[320,648]]){
    await p.setViewportSize({width,height});await ready(p);
    // Wait for the editor's debounced fit-to-width calculation, including on expansion.
    await p.waitForFunction(()=>{
      const width = document.querySelector('#content').clientWidth;
      const paper = document.querySelector('.ed-page').getBoundingClientRect().width;
      return paper<=width && paper>=Math.min(width-80,850);
    });
    await checkGeometry(p,look+' editor',width);
  }
  console.log(name+': PDF Reader, saved and re-opened 2-page merge, PNG drop, CSV open, same editor document on design change');
}

// A made-up local report, identical in all three editor screenshots.
async function examplePdf(p) {
  return Buffer.from(await p.evaluate(async()=>{
    const {PDFDocument,StandardFonts,rgb}=PDFLib;
    const pdf=await PDFDocument.create();
    const page=pdf.addPage([612,792]);
    const [regular,bold,book,italic]=await Promise.all([StandardFonts.Helvetica,StandardFonts.HelveticaBold,StandardFonts.TimesRoman,StandardFonts.TimesRomanItalic].map(n=>pdf.embedFont(n)));
    const col=hex=>rgb(...hex.match(/../g).map(x=>parseInt(x,16)/255));
    const navy='18393e',paper='fffcf3',green='22665e',rust='bf482f';
    const rect=(x,y,width,height,fill)=>page.drawRectangle({x,y:792-y-height,width,height,color:col(fill)});
    const txt=(str,x,y,size,font=regular,fill=navy)=>page.drawText(str,{x,y:792-y,font,size,color:col(fill)});
    rect(0,0,612,792,paper);
    txt('FIELD NOTES     /     06',38,31,9,bold,green);
    txt('BRITISH COLUMBIA    *    CANADA',427,31,8,bold,green);
    rect(38,42,536,.7,navy);
    txt('The Pacific Coast',36,108,63,book);
    txt('A field guide to the west side of Vancouver Island',40,136,18,italic,green);
    rect(38,158,536,180,'f9d7aa');
    page.drawCircle({x:395,y:792-217,size:38,color:col('f7794f')});
    const path=(d,c)=>page.drawSvgPath(d,{x:38,y:792-158,color:col(c)});
    path('M0 59L44 47L89 65L115 62L184 86L229 70L303 88L347 84L388 94L432 59L450 53L512 26L536 37V120H0Z','abaca0');
    path('M0 31L44 48L87 78L211 104L285 116H0Z M536 41L405 85L358 108L260 116H536Z','568682');
    rect(38,263,536,75,'74b3b0');
    path('M536 62L502 68L476 89L423 94L400 102L387 112H536Z M0 50L70 69L103 96L173 106L198 119H0Z','2a6465');
    path('M0 109L42 96L125 119L158 132L129 136L187 154L211 180H0Z M536 89L486 117L428 133L416 142L488 144L462 157L403 180H536Z',navy);
    for(let i=0;i<36;i++){
      const y=269+((i*19)%66),x=355+Math.sin(i*3.8)*.8*(y-265);
      rect(x,y,4+(i*13)%38,1.2,'ffdaa0');
    }
    for(let i=0;i<26;i++){
      const x=38+5*i, y=254+1.45*i;
      const h=24+Math.cos(i*4)*11+Math.sin(i*.4)*8+19*(1-i/26);
      const pine='M0 0L-4 15L-2 14L-6 28L-3 26L-9 40H9L3 26L6 28L2 14L4 15Z';
      page.drawSvgPath(pine,{x:x+15,y:792-y+h,scale:h/38,color:col(navy)});
    }
    txt('01     /     ON THE WATER',38,370,9,bold,rust);
    txt('Where the forest meets the tide',37,410,35,book);
    txt('Morning arrives slowly on this stretch of coast. The first light catches the edge',38,438,13);
    txt('of the headland before it reaches the narrow beach below.',38,458,13);
    return [...await pdf.save()];
  }));
}

try {
  for(const name of looks) {
    const page=await newPage(name);
    try {await inspect(page,name);}finally{await page.close();}
  }
  assert.deepEqual(errors,[]);
  if (process.env.FOLIO_SCREENSHOTS==='1') {
    for (const name of ['home-dark','home-light','light-editor','dark-editor']) {
      await copyFile(resolve(temp,name+'.png'),resolve(out,name+'.png'));
    }
  }
} catch(e) {
  console.error('UI checks:',errors,e);process.exitCode=1;
} finally { await browser.close(); }
