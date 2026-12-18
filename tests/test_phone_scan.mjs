import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {spawn} from 'node:child_process';

const require = createRequire(import.meta.url);
const {chromium} = require('playwright');
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out = path.join(root, 'test-output/phone-scan');
await fs.mkdir(out, {recursive: true});
const token = '0123456789abcdef0123456789abcdef', origin = 'http://127.0.0.1:47321';
const app = pathToFileURL(path.join(root, 'Folio-Windows.html')).href;
const samples = path.join(root, 'test-output/fixtures');
const files = ['phone-page-1.png', 'phone-page-2.png'];
const helper = spawn(process.env.FOLIO_PYTHON || 'python', ['-u', path.join(root, 'folio-scan-helper.py'), token, '--no-open'], {
  env: {...process.env, COMPUTERNAME: 'DESKTOP-FOLIO'}, stdio: ['ignore', 'pipe', 'pipe'],
});
let helperLog = '';
helper.stdout.on('data', b => { helperLog += b; });
helper.stderr.on('data', b => { helperLog += b; });
const results = [], errors = [], unexpected = [];
function check(name, pass) {
  results.push({name, pass: !!pass}); console.log((pass ? 'PASS ' : 'FAIL ') + name); assert.ok(pass, name);
}
async function until(fn, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await fn()) return;
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('Scanner state timed out: ' + helperLog);
}
async function state() { return (await fetch(origin + '/api/state?t=' + token)).json(); }
let browser;
try {
  await until(async () => { try { return (await state()).ok; } catch { return false; } });
  browser = await chromium.launch({headless: true,
    ...(process.env.FOLIO_BROWSER_PATH ? {executablePath: process.env.FOLIO_BROWSER_PATH} : {}),
    args: ['--no-sandbox', '--disable-dev-shm-usage']});
  const dc = await browser.newContext({viewport: {width: 1440, height: 960}, acceptDownloads: true, timezoneId: 'America/Edmonton'});
  await dc.route(/^https?:\/\//, route => {
    if (new URL(route.request().url()).origin === origin) return route.continue();
    unexpected.push(route.request().url()); return route.abort();
  });
  const desktop = await dc.newPage();
  desktop.on('pageerror', e => errors.push('Desktop: ' + e.message));
  await desktop.goto(app + '?pc=DESKTOP-FOLIO&scanToken=' + token + '#/scan');
  await desktop.waitForSelector('.scan-pill.ready');
  check('Windows launch token pairs with the local helper', await desktop.locator('.scan-url').innerText() === (await state()).phoneUrl);
  check('Pairing token is removed from the address bar', !desktop.url().includes('scanToken'));
  check('The phone QR code is displayed', await desktop.locator('.qr svg').count() === 1);
  const phoneUrl = (await state()).phoneUrl;
  const pc = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, deviceScaleFactor: 2});
  await pc.route(/^https?:\/\//, route => {
    if (new URL(route.request().url()).origin === new URL(phoneUrl).origin) return route.continue();
    unexpected.push(route.request().url()); return route.abort();
  });
  const phone = await pc.newPage();
  phone.on('pageerror', e => errors.push('Phone: ' + e.message));
  await phone.goto(phoneUrl);
  await phone.waitForFunction(() => document.getElementById('connection-label').textContent.startsWith('Connected'));
  check('Phone page connects at the QR address', (await phone.locator('#connection-label').innerText()).includes('DESKTOP-FOLIO'));
  check('Take photo requests the rear-facing camera', await phone.locator('#cam').getAttribute('capture') === 'environment');
  await phone.setInputFiles('#cam', path.join(samples, files[0]));
  await desktop.waitForFunction(() => PDFToolkit.TOOL.scan.state.pages.length === 1 && PDFToolkit.TOOL.scan.state.pages.every(p => !p.busy));
  check('Phone photo appears automatically on the PC', await desktop.evaluate(() => PDFToolkit.TOOL.scan.state.pages[0].source === 'phone'));
  await phone.setInputFiles('#lib', path.join(samples, files[1]));
  await desktop.waitForFunction(() => PDFToolkit.TOOL.scan.state.pages.length === 2 && PDFToolkit.TOOL.scan.state.pages.every(p => !p.busy));
  await phone.waitForFunction(() => !document.getElementById('save').disabled);
  check('Additional pages keep capture order', await desktop.evaluate(() => PDFToolkit.TOOL.scan.state.pages[0].id.endsWith('-p1') && PDFToolkit.TOOL.scan.state.pages[1].id.endsWith('-p2')));
  check('Both screens have the same page count', await phone.locator('#pages .pg').count() === 2 && await desktop.locator('.scan-grid .tile').count() === 2);
  await desktop.getByRole('button', {name: 'Original', exact: true}).click();
  await desktop.waitForFunction(() => PDFToolkit.TOOL.scan.state.pages.every(p => !p.busy));
  await desktop.screenshot({path: path.join(out, 'scan-to-pdf.png'), animations: 'disabled'});
  await phone.screenshot({path: path.join(out, 'phone-scanner.png'), animations: 'disabled'});
  await phone.getByRole('button', {name: /Send to PC/}).click();
  await phone.waitForSelector('#done:not([hidden])');
  await desktop.waitForFunction(() => PDFToolkit.TOOL.scan.state.done);
  check('Phone completion reaches the PC', await phone.locator('#done h1').innerText() === 'Sent to your PC');
  await dc.setOffline(true);
  const saving = desktop.waitForEvent('download'); await desktop.click('#primary'); const download = await saving;
  await download.saveAs(path.join(out, 'phone-scan.pdf'));
  check('Received scans export while offline', await download.failure() === null);
  await desktop.waitForSelector('#busy', {state: 'hidden'}); await dc.setOffline(false);
  await phone.reload(); await phone.waitForSelector('#done:not([hidden])');
  await phone.getByRole('button', {name: 'Scan more pages', exact: true}).click(); await phone.waitForSelector('#scan:not([hidden])');
  check('Phone reload keeps the received scan', await phone.locator('#pages .pg').count() === 2);
  check('Phone previews are restored from the helper', (await phone.locator('#pages .ph').first().evaluate(el => getComputedStyle(el).backgroundImage)).includes('/page?id='));
  await desktop.locator('.scan-grid .tile').first().hover();
  await desktop.locator('.scan-grid .tile').first().getByRole('button', {name: 'Remove page', exact: true}).click();
  await until(async () => (await state()).pages.length === 1);
  await phone.waitForFunction(() => document.querySelectorAll('#pages .pg').length === 1);
  check('Desktop deletion updates phone and helper', await desktop.locator('.scan-grid .tile').count() === 1);
  await phone.getByRole('button', {name: 'Remove page 1', exact: true}).click();
  await desktop.waitForFunction(() => PDFToolkit.TOOL.scan.state.pages.length === 0);
  check('Phone deletion updates the PC', await desktop.locator('#primary').isDisabled());
  await desktop.setInputFiles('#file-input', path.join(samples, files[0]));
  await phone.setInputFiles('#cam', path.join(samples, files[1]));
  await desktop.waitForFunction(() => PDFToolkit.TOOL.scan.state.pages.length === 2 && PDFToolkit.TOOL.scan.state.pages.every(p => !p.busy));
  check('PC imports combine with phone scans', await desktop.evaluate(() => PDFToolkit.TOOL.scan.state.pages.some(p => p.source === 'local') && PDFToolkit.TOOL.scan.state.pages.some(p => p.source === 'phone')));
  const resetPath = origin + '/api/reset**'; await dc.route(resetPath, route => route.abort());
  await desktop.getByRole('button', {name: 'New scan', exact: true}).click();
  await desktop.waitForFunction(() => !PDFToolkit.TOOL.scan.resetting);
  check('Failed reset preserves current pages', await desktop.evaluate(() => PDFToolkit.TOOL.scan.state.pages.length === 2 && PDFToolkit.TOOL.scan.state.pages.every(p => !p.busy)));
  await dc.unroute(resetPath);
  const oldSession = (await state()).session;
  await desktop.getByRole('button', {name: 'New scan', exact: true}).click();
  await desktop.waitForFunction(() => PDFToolkit.TOOL.scan.state.pages.length === 0);
  await phone.waitForFunction(() => document.querySelectorAll('#pages .pg').length === 0);
  check('New scan clears both screens and helper memory', (await state()).pages.length === 0);
  const stale = await fetch(phoneUrl + '/upload?s=' + oldSession, {method: 'POST', headers: {'Content-Type': 'image/png'}, body: await fs.readFile(path.join(samples, files[0]))});
  check('Stale uploads cannot reappear in a new scan', stale.status === 409 && (await state()).pages.length === 0);
  await desktop.evaluate(() => PDFToolkit.go('home'));
  check('Leaving Scan to PDF stops polling', await desktop.evaluate(() => PDFToolkit.TOOL.scan.timer === null));
  const ids = await desktop.evaluate(() => Object.keys(PDFToolkit.TOOL));
  for (const id of ids) { await desktop.evaluate(id => PDFToolkit.go(id), id); assert.equal(await desktop.locator('#tool-head h1').count(), 1); }
  check('All 23 tool screens open, including both password actions', ids.length === 23 && ids.includes('unlock') && ids.includes('remove'));
  await desktop.evaluate(() => PDFToolkit.go('scan')); await desktop.waitForSelector('.qr svg');
  check('Returning restores the scanner connection', await desktop.evaluate(() => !!PDFToolkit.TOOL.scan.timer));
  const blocked = await desktop.evaluate(async () => {
    const r = {};
    for (const [name, url] of [['internet', 'https://example.invalid/test'], ['otherLocalhost', 'http://127.0.0.1:47322/test'], ['lan', 'http://192.0.2.1/test']]) {
      try { await fetch(url); r[name] = false; } catch { r[name] = true; }
    }
    return r;
  });
  for (const [name, pass] of Object.entries(blocked)) check('CSP blocks ' + name + ' outside the helper exception', pass);
  await desktop.getByRole('button', {name: 'Stop phone scanning', exact: true}).click();
  await until(async () => helper.exitCode !== null); await desktop.waitForSelector('.scan-pill.off');
  check('Stop phone scanning shuts down the helper', helper.exitCode === 0);
  const instructions = await desktop.locator('.scan-steps').innerText();
  check('Phone setup uses the included launcher without another ZIP', instructions.includes('Start-Phone-Scan.cmd') && instructions.includes('Python') && !instructions.includes('.zip'));
  check('Helper reports received photos cleared from memory', helperLog.includes('cleared from the helper'));
  check('No application JavaScript errors', errors.length === 0);
  check('No unapproved HTTP requests', unexpected.length === 0);
} finally {
  if (browser) await browser.close(); if (helper.exitCode === null) helper.kill('SIGINT');
  await fs.writeFile(path.join(out, 'results.json'), JSON.stringify({results, errors, unexpected, helperLog}, null, 2));
}
console.log(`${results.length} phone-scanning checks passed.`);
