// Run after packaging. No GitHub traffic, native picker or user folders.
import {after,before,test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {chromium} from 'playwright';

const app = new URL('../Folio-Windows.html', import.meta.url);
const updater = new URL('../Update-Folio.html', import.meta.url);
const repo = 'https://github.com/bl4ck0uc4st/Folio-Windows';
const base = 'https://raw.githubusercontent.com/bl4ck0uc4st/Folio-Windows/main/';
const feed = base + 'dist/update.json';
const published = JSON.parse(await readFile(new URL('../dist/update.json', import.meta.url)));
const release = published.paused ? published.candidate : published;
const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url)));
const pageBytes = await readFile(app);
const download = repo + '/blob/' + (pkg.downloadRef || 'main') + '/dist/Folio-Windows-Complete.zip';
const fixture = 'http://localhost/Update-Folio.html';
let browser;
before(async () => {
  browser = await chromium.launch({chromiumSandbox:true, ...(process.env.FOLIO_BROWSER_PATH ?
    {executablePath:resolve(process.env.FOLIO_BROWSER_PATH)} : {})});
});
after(async () => browser?.close());

async function view(t, info=release, data=pageBytes) {
  const ctx = await browser.newContext();
  const requests = [], errors = [];
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  page.on('pageerror',e=>errors.push(e.message));
  t.after(async () => { await ctx.close(); assert.deepEqual(errors, []); });
  await ctx.route(/^https?:/,async route => {
    const req = route.request(), url = req.url();
    if (url === fixture) return route.fulfill({body:await readFile(updater),contentType:'text/html'});
    requests.push(url);
    if (req.method() !== 'GET' || req.headers().referer || req.headers().cookie || req.postData()) errors.push('Unexpected request metadata');
    const headers = {'Access-Control-Allow-Origin':'*'};
    if (url === feed && info) return route.fulfill({json:info,headers});
    if (url === base+'Folio-Windows.html') return route.fulfill({body:data,headers});
    if (url.startsWith('https://github.com/')) return route.fulfill({contentType:'text/html',body:'<title>GitHub</title>'});
    return route.abort();
  });
  return {page,requests};
}

test('home links open verified destinations in a separate tab and app stays offline', async t => {
  const {page,requests} = await view(t);
  await page.goto(app.href+'?pc=LOCAL-PC');
  assert.match(await page.locator('footer.folio-version').innerText(), /Made by Vraj Patel/);
  assert.deepEqual(requests,[]);
  for (const [selector,target] of [['.brand',repo],['footer a:first-of-type[title="Vraj Patel on GitHub"]','https://github.com/bl4ck0uc4st'],['footer > a',download]]) {
    const [tab] = await Promise.all([page.waitForEvent('popup'),page.locator(selector).click()]);
    await tab.waitForLoadState();
    assert.equal(tab.url(),target);
    assert.equal(await tab.evaluate(()=>window.opener),null);
    await tab.close();
  }
  await page.getByRole('button',{name:'Updates',exact:true}).click();
  const dialog = page.getByRole('dialog');
  assert.equal(await dialog.getByText('Download Folio again on GitHub').getAttribute('href'),download);
  assert.equal(requests.length,3);
  const [tab] = await Promise.all([page.waitForEvent('popup'),dialog.getByText('Check for updates',{exact:true}).click()]);
  await tab.getByText('Folio is up to date').waitFor({timeout:5000});
  assert.equal(tab.url(),updater.href+'#version='+pkg.version);
  assert.equal(requests.at(-1),feed);
});

test('review packages cannot reach new or legacy automatic update clients', async t => {
  assert.equal(release.version,pkg.version);
  if (pkg.updateChannel === 'stable') { assert.equal(published.paused,undefined); return; }
  assert.equal(published.paused,true);
  for (const k of ['version','sha256','bytes','pageBytes','pageSha256']) assert.ok(!(k in published));
  const {page,requests}=await view(t,published);
  await page.goto(updater.href+'#version=1.0.0');
  await page.getByText('Updates are paused').waitFor();
  assert.equal(await page.locator('#install').isVisible(),false);
  assert.deepEqual(requests,[feed]);
});

test('manual check against an older schema-2 release never offers a downgrade', async t => {
  const {page,requests} = await view(t,{name:'folio-windows',schema:2,version:'1.4.1',summary:'Previous version'});
  await page.goto(updater.href);
  await page.getByText('You’re ahead of the latest release').waitFor();
  assert.equal(await page.locator('#install').isVisible(),false);
  assert.deepEqual(requests,[feed]);
});

for (const [label,info] of [['offline',null],['invalid',{...release,version:'1.4.2-beta'}],['current',release],['paused',{...release,paused:true,version:'9.0.0'}]]) {
  test('startup opens the local app with its greeting when '+label,async t=>{
    const {page,requests} = await view(t,info);
    await page.goto(updater.href+'#startup=1&pc=TEST-PC',{waitUntil:'commit'});
    await page.waitForURL(app.href+'?pc=TEST-PC');
    assert.match(await page.locator('#home-greeting').innerText(),/TEST-PC/);
    assert.deepEqual(requests,[feed]);
  });
}

test('later and cancelled picker do not download a page',async t=>{
  const {page,requests}=await view(t,{...release,version:'1.10.0'});
  await page.addInitScript(()=>{ window.showDirectoryPicker=async()=>{throw new DOMException('Cancelled','AbortError');}; });
  await page.goto(updater.href+'#startup=1&pc=TEST-PC');
  await page.getByText('Update now',{exact:true}).click();
  await page.getByText('Later',{exact:true}).click();
  await page.waitForURL(app.href+'?pc=TEST-PC');
  assert.deepEqual(requests,[feed]);
});

// Use Chromium's private temporary filesystem for real handles; a file: page
// can use a picker but cannot allocate an origin-private test filesystem.
for(const mode of ['install','hash mismatch','wrong version','source checkout','already installed','backup write failed']) {
  test('page replacement: '+mode,async t=>{
    const {page,requests}=await view(t);
    await page.goto(fixture);
    const result=await page.evaluate(async ({info,mode})=>{
      const dir=await navigator.storage.getDirectory();
      const handle=await dir.getFileHandle(APP,{create:true});
      const old=mode==='already installed'?info.version:'1.2.3';
      const text='<!doctype html>\n'+OFFLINE_POLICY+'\n<meta name="folio-version" content="'+old+'">\n<title>Folio Windows</title>';
      await writePage(handle,text);
      const pdf=await dir.getFileHandle('Private.pdf',{create:true});
      await writePage(pdf,'private');
      if(mode==='source checkout') await dir.getDirectoryHandle('.git',{create:true});
      if(mode==='hash mismatch') info.pageSha256='f'.repeat(64);
      if(mode==='wrong version') info.version='9.9.9';
      if(mode==='backup write failed') {
        FileSystemFileHandle.prototype.createWritable=async()=>{throw Error('Could not write backup')};
      }
      let backup='',error='';
      try{backup=await installPage(dir,info,()=>{});}catch(e){error=e.message;}
      const saved=backup && await (await dir.getDirectoryHandle(backup)).getFileHandle(APP);
      const bytes=await readPage(handle);
      return {error,unchanged:(await handle.getFile()).size===text.length && await (await handle.getFile()).text()===text,
        digest:await digest(bytes),backup:saved && (await (await saved.getFile()).text())===text,
        pdf:await (await pdf.getFile()).text()};
    },{info:release,mode});
    assert.equal(result.pdf,'private');
    if(mode==='install'){
      assert.equal(result.error,'');
      assert.equal(result.digest,release.pageSha256);
      assert.equal(result.backup,true);
    }else{
      assert.ok(result.error);
      assert.ok(result.unchanged);
    }
    assert.deepEqual(requests,['source checkout','already installed'].includes(mode)?[]:[base+'Folio-Windows.html']);
  });
}
