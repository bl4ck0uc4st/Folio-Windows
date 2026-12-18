import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';
const {chromium} = createRequire(import.meta.url)('playwright');
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out = path.join(root, 'test-output/pdf-tools');
const file = name => path.resolve(out,name);
const app = pathToFileURL(path.join(root, 'Folio-Windows.html')).href;
const browser = await chromium.launch({headless:true,executablePath:process.env.FOLIO_BROWSER_PATH || undefined,
  args:['--no-sandbox','--disable-dev-shm-usage']});
const ctx = await browser.newContext({acceptDownloads:true, viewport:{width:1440,height:1000},offline:true});
const page = await ctx.newPage();
const network = [], errors = [], downloads = [];
ctx.on('request', r => { if (/^https?:/.test(r.url())) network.push(r.url()); });
page.on('pageerror', e => errors.push(e.message));
page.on('download', d => downloads.push(d.suggestedFilename()));
page.setDefaultTimeout(12000);
const secret = '--Folio$ valid 456';
let count = 0;
function check(name, pass) { assert.ok(pass,name); ++count; console.log('PASS '+name); }
const el = sel => page.locator(sel);
const button = name => page.getByRole('button',{name,exact:true});
async function open(id, names) {
  if (await el('#mobile-home').isVisible()) await el('#mobile-home').click();
  await el('#tool-search').fill('');
  await el(`.nav-item[data-tool="${id}"]`).click();
  if (await el('.head-actions').getByText('Clear',{exact:true}).count()) await el('.head-actions').getByText('Clear',{exact:true}).click();
  await el('#file-input').setInputFiles([names].flat().map(file));
}
async function save(name) {
  const pending = page.waitForEvent('download',{timeout:25000});
  await el('#primary').click();
  const d = await pending;
  await d.saveAs(file(name));
  assert.equal(await d.failure(),null);
  await el('#busy').waitFor({state:'hidden'});
  return (await fs.stat(file(name))).size;
}
async function noDownload(message, selector='.field-error') {
  const before = downloads.length;
  await el('#primary').click();
  await el(selector).filter({hasText:message}).first().waitFor();
  await el('#busy').waitFor({state:'hidden'});
  check(message+' · no download',before===downloads.length);
}
async function fillPassword(value) {
  await el('.pdf-password').waitFor();
  for (const field of await el('.pdf-password input.text').all()) await field.fill(value);
}
try {
  await page.goto(app+'?pc=DESKTOP-FOLIO');
  await el('.desk-filter[data-group=protect]:visible').click();
  check('Protect PDF separates lock, reading and password removal',
    (await el('.tool-card:visible .tc-name').allTextContents()).join('|')==='Lock PDF|Unlock PDF|Remove PDF Password');
  await el('.desk-filter[data-group=all]:visible').click();
  await el('#tool-search').fill('remove pdf password');
  check('Remove password search finds only the permanent copy tool',await el('.tool-card:visible').count()===1 && await el('.tool-card:visible').getAttribute('data-tool')==='remove');
  await el('#tool-search').fill('IRCC');
  check('IRCC search returns the reader',await el('.tool-card:visible').count()===1 && await el('.tool-card:visible').getAttribute('data-tool')==='reader');
  await open('lock','source.pdf');
  await fillPassword(' ');
  await noDownload('Choose a password');
  await fillPassword('a'.repeat(128));
  await noDownload('127 bytes');
  await page.getByLabel('New password').fill('abc');
  await noDownload('don’t match');
  await fillPassword(secret);
  await save('locked.pdf');
  check('Password cleared after lock',await page.getByLabel('New password').inputValue()==='');
  await fillPassword(secret);
  await save('locked-again.pdf');
  check('Randomized ciphertext',!(await fs.readFile(file('locked.pdf'))).equals(await fs.readFile(file('locked-again.pdf'))));
  await open('unlock','locked.pdf');
  const prior=downloads.length;
  await el('#pw-input').fill(secret);
  await button('Open').click();
  await el('.pdf-paper canvas').waitFor();
  check('Unlock opens Reader with no download',page.url().endsWith('#/reader') && downloads.length===prior);
  await button('Remove PDF Password').click();
  await el('.pdf-password').waitFor();
  check('Reader forwards the protected file, never its password',await page.getByLabel('Current password').inputValue()==='' && (await el('.pdf-info-name').innerText()).includes('locked.pdf'));
  await noDownload('Enter the current password');
  await fillPassword('wrong');
  await noDownload('didn’t work');
  await fillPassword(secret);
  await save('unlocked.pdf');
  check('Download is clearly named and password field cleared',downloads.at(-1)==='locked (no password).pdf' && await page.getByLabel('Current password').inputValue()==='' && await el('.pdf-success').isVisible());
  await open('reader','unlocked.pdf');
  await el('.pdf-paper canvas').waitFor();
  check('Downloaded copy reopens with no password dialog',!await el('#pw-input').count() && !await button('Remove PDF Password').count());
  await open('remove','source.pdf');
  await fillPassword('arbitrary');
  await noDownload('already unlocked');
  for (const [source,pw,result] of [['existing-lock.pdf','sample-pass','legacy.pdf'],['restricted.pdf','owner-pass','owner.pdf']]) {
    await open('remove',source);
    await fillPassword(pw);
    await save(result);
    check('Remove password from '+source, (await fs.stat(file(result))).size>200);
  }
  await open('reader','locked.pdf');
  await el('#pw-input').fill(secret);
  await button('Open').click();
  await el('.pdf-paper canvas').waitFor();
  await button('Next').click();
  await el('.pdf-paper canvas').waitFor();
  check('Read page two of a locked PDF',await page.getByLabel('Page number').inputValue()==='2');
  await button('Previous').click();
  await el('.pdf-paper canvas').waitFor();
  await open('edit','dynamic.pdf');
  await el('.pdf-paper .xfaLayer').waitFor();
  check('Adobe form automatically redirected from Edit',page.url().endsWith('#/reader'));
  const text = await el('.xfaLayer').innerText();
  check('XFA content instead of the fallback page',text.includes('Visitor details form') && !text.includes('Please wait'));
  check('XFA controls are read-only',await el('.xfaLayer input:disabled').count()===1 && await el('.xfaLayer a[href]').count()===0);
  await page.getByLabel('Zoom').selectOption('1.25');
  await el('.pdf-paper .xfaLayer').waitFor();
  check('Zoom follows actual page size',Math.abs((await el('.pdf-paper').boundingBox()).width-765)<1);
  if (process.env.FOLIO_IRCC_SAMPLE) {
    await open('reader',path.resolve(process.env.FOLIO_IRCC_SAMPLE));
    await el('.xfaLayer').waitFor();
    const pages = Number(await page.getByLabel('Page number').getAttribute('max'));
    check('IMM 5257 has all five pages',pages===5);
    for (let i=1;i<=pages;i++) {
      await el('.xfaLayer').waitFor();
      const t = await el('.xfaLayer').innerText();
      check('IMM 5257 page '+i, t.length>400 && !/please wait/i.test(t) && (i>1 || /APPLICATION FOR VISITOR VISA/i.test(t)) &&
        await el('.xfaLayer :is(input,select,textarea):disabled').count()>0 && await el('.xfaLayer a[href]').count()===0);
      if(i<pages) await button('Next').click();
    }
  }
  await open('watermark','rotated.pdf');
  await el('.wm-preview canvas').waitFor();
  await page.getByLabel('Watermark text').fill('LOCAL COPY');
  await page.getByPlaceholder('All pages or 1, 3-5').fill('8');
  check('Invalid range blocks export',await el('#primary').isDisabled());
  await page.getByPlaceholder('All pages or 1, 3-5').fill('2-4,2');
  await el('.wm-stage').getByText('Preview · Page 2 of 4').waitFor();
  await save('text-marked.pdf');
  await button('Image').click();
  await page.getByLabel('Logo',{exact:true}).setInputFiles(file('logo.png'));
  await page.getByPlaceholder('All pages or 1, 3-5').fill('');
  await page.getByLabel('Position',{exact:true}).selectOption('top');
  await page.getByRole('slider',{name:'Angle'}).fill('0');
  await page.getByRole('slider',{name:'Opacity'}).fill('75');
  await save('logo-marked.pdf');
  check('Image watermark and text watermark export',downloads.filter(n => n==='rotated (watermarked).pdf').length===2);
  for (const [source,strength] of [['small','Lossless'],['text','Lossless'],['scan','Balanced'],['photo','Strong'],['source','Balanced']]) {
    await open('compress',source+'.pdf');
    await button(strength).click();
    const size = await save('smaller-'+source+'.pdf');
    const before = (await fs.stat(file(source+'.pdf'))).size;
    console.log('BYTES',source,before,size);
    check(source+': only smaller output, actual size shown',size<before &&
      await el('.result .size').getAttribute('title')===`${before} → ${size} bytes` && (await el('.saved').innerText()).includes('%'));
  }
  await open('compress','smaller-small.pdf');
  await button('Lossless').click();
  await noDownload('No smaller copy','.result');
  await open('compress',['small.pdf','scan.pdf']);
  await button('Balanced').click();
  await save('batch.zip');
  check('Batch includes both smaller PDFs',await el('.result .saved').count()===2);
  await open('compress','photo.pdf');
  await button('Strong').click();
  await el('.check input').check();
  await save('flatten-option.pdf');
  await open('compress','small.pdf');
  check('Flattening never sticks on a fresh PDF',!await el('.check input').isChecked());
  check('No password stored',await page.evaluate(pw=>![JSON.stringify(localStorage),JSON.stringify(sessionStorage),location.href].some(s=>s.includes(pw)),secret));
  assert.deepEqual(errors,[]);
  assert.deepEqual(network,[]);
  check('Offline, without HTTP requests or browser errors',true);
  console.log(count+' PDF browser checks passed.');
} catch (e) {
  console.error('UI:',(await el('#content').innerText()).slice(0,450),(await el('#toasts').innerText()).slice(-280),errors);
  throw e;
} finally { await browser.close(); }
