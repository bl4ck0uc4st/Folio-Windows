/* One disposable worker per job. No disk writes, user paths or diagnostic logs.
   This file is joined to the bundled Emscripten qpdf loader by pdf_engine.js. */
self.onmessage = async ({data: {wasm, input, operation, password, quality}}) => {
  let url, badPassword = false;
  // Keep all PDF diagnostics (including interactive command arguments) private.
  console.log = console.warn = () => {};
  console.error = (...parts) => { if (parts.some(s => /invalid password/i.test(String(s)))) badPassword = true; };
  const fail = error => self.postMessage({error});
  try {
    url = URL.createObjectURL(new Blob([wasm], {type: 'application/wasm'}));
    const mod = await Module({locateFile: () => url});
    const src = '/input.pdf', dst = '/output.pdf';
    mod.FS.writeFile(src, input);
    const call = (...args) => mod.callMain([src, ...args]);
    let args;
    if (operation === 'unlock') {
      const test = call('--password=' + password, '--is-encrypted');
      if (badPassword) return fail('password');
      if (test !== 0) return fail(test === 2 ? 'plain' : 'failed');
      args = ['--password=' + password, '--decrypt'];
    } else if (operation === 'lock') {
      const owner = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, '0')).join('');
      args = ['--encrypt', '--user-password=' + password, '--owner-password=' + owner, '--bits=256', '--'];
    } else if (operation === 'compress') {
      args = ['--object-streams=generate', '--compress-streams=y', '--recompress-flate', '--compression-level=9'];
      if (quality) args.push('--optimize-images', '--jpeg-quality=' + quality);
    } else return fail('failed');
    const status = call(...args, dst);
    if (status !== 0 && status !== 3) return fail(badPassword ? 'password' : 'failed');
    const bytes = mod.FS.readFile(dst);
    if (!bytes.length) return fail('failed');
    if (operation !== 'compress') {
      const encrypted = mod.callMain([dst, '--password=' + (operation === 'lock' ? password : ''), '--is-encrypted']);
      if (badPassword || encrypted !== (operation === 'lock' ? 0 : 2)) return fail('failed');
    }
    self.postMessage({bytes}, [bytes.buffer]);
  } catch {
    fail(badPassword ? 'password' : 'failed');
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
};
