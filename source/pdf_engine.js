/* In-memory qpdf, loaded only when an operation needs it. */
let engineScript, engineBinary;
function runPdfEngine(operation, input, options = {}) {
  if (!engineScript) {
    const decode = id => fflate.unzlibSync(base64ToBytes($(id).textContent));
    engineBinary = decode('#engine-wasm');
    engineScript = URL.createObjectURL(new Blob([decode('#engine-js'), '\n', $('#engine-worker').textContent], {type:'text/javascript'}));
  }
  return new Promise((resolve, reject) => {
    const worker = new Worker(engineScript);
    const stop = () => { clearTimeout(timeout); worker.terminate(); };
    const fail = (code) => {
      stop();
      const message = {
        password: 'That password didn’t work. Check it and try again.',
        plain: 'This PDF is already unlocked. No password needs to be removed.',
        failed: 'Folio could not process this PDF. Check that the file opens normally and that WebAssembly is enabled.',
      }[code];
      reject(Object.assign(new Error(message), {code}));
    };
    const timeout = setTimeout(() => fail('failed'), 180000);
    worker.onerror = worker.onmessageerror = () => fail('failed');
    worker.onmessage = ({data}) => {
      if (data.error) return fail(data.error);
      stop();
      resolve(data.bytes);
    };
    try { worker.postMessage({operation, input, wasm: engineBinary, ...options}); }
    catch { fail('failed'); }
  });
}

function pdfActions(tool) {
  return [button('Choose another PDF', null, openPicker), clearBtn(() => { tool.state.srcId = null; })];
}
function pdfIds() { return this.state.srcId ? [this.state.srcId] : []; }
function pdfInfoCard(src, visual) {
  return h('div', {class:'pdf-info'}, visual,
    h('div', {class:'pdf-info-name'}, h('strong', {title:src.name}, src.name),
      h('span', {class:'hint'}, src.pages ? describe(src) : fmtSize(src.size))));
}
function pdfPasswordError(input, confirm) {
  if (input.includes('\0')) return 'A password cannot contain a null character.';
  if (confirm === undefined) return input.length ? '' : 'Enter the current password.';
  if (!input.trim()) return 'Choose a password to open your PDF.';
  if (new TextEncoder().encode(input).length > 127) return 'Use at most 127 bytes (fewer characters for some languages).';
  if (input !== confirm) return 'The passwords don’t match.';
  return '';
}

ICON.unlock = svg('<rect x="4" y="8.5" width="12" height="9" rx="2"/><path d="M6.8 8.5V6a3.2 3.2 0 0 1 6.3-.8M10 12v2"/>');
// A one-time open uses the Reader's normal password dialog. No export here.
defineTool({
  id:'unlock', group:'protect', order:2, icon:'unlock', name:'Unlock PDF', title:'Unlock PDF',
  desc:'Open a PDF for reading on this PC. The file keeps its password.',
  blurb:'Read a protected document without making a copy.',
  dz:'Enter the current password to open this PDF in Reader.',
  multi:false,
  view() {
    return {content:dropZone(this, button('Remove PDF Password', null, () => go('remove'), 'btn quiet',
      'Save a separate copy that opens without a password'))};
  },
  attach(src) {
    TOOL.reader.attach(src);
    go('reader');
  },
});
for (const locking of [true, false]) {
  const name = locking ? 'Lock PDF' : 'Remove PDF Password';
  defineTool({
    id: locking ? 'lock' : 'remove', group: 'protect', order: locking ? 1 : 3, icon: locking ? 'lock' : 'unlock',
    name, title: name, multi: false,
    desc: locking ? 'Require a password to open a new copy of your PDF.' : 'Save a new PDF that opens without a password. The original stays protected.',
    blurb: locking ? 'Protect a PDF with a password.' : 'Permanently remove the password from a new copy.',
    dz: locking ? 'Choose an unlocked PDF to protect with AES-256.' : 'Choose a protected PDF and enter its current password once.',
    state: {srcId:null},
    // Removal accepts the encrypted bytes directly. Do not ask for a password
    // twice or keep credentials in a source, preference or tool state.
    rawPdf: !locking,
    attach(src) { this.state.srcId = src.id; },
    live: pdfIds,
    view() {
      const src = sources.get(this.state.srcId);
      if (!src) return {content:dropZone(this)};
      const pass = label => h('input', {type:'password', class:'text full', 'aria-label':label, autocomplete:'new-password', spellcheck:'false'});
      const pw = pass(locking ? 'New password' : 'Current password');
      const confirm = locking ? pass('Confirm password') : null;
      const error = h('div', {class:'field-error', role:'alert'});
      const success = h('div', {class:'pdf-success', role:'status', hidden:true});
      pw.addEventListener('input', () => { success.hidden=true; error.textContent=''; });
      const show = check('Show password', false, yes => {
        for (const input of [pw, confirm]) if (input) input.type = yes ? 'text' : 'password';
      });
      const submit = async () => {
        if (jobRunning) return;
        success.hidden = true;
        error.textContent = pdfPasswordError(pw.value, confirm?.value);
        if (error.textContent) { (confirm && pw.value !== confirm.value ? confirm : pw).focus(); return; }
        await runJob(locking ? 'Locking PDF' : 'Removing PDF password', async () => {
          try {
            const bytes = await runPdfEngine(this.id, src.bytes, {password:pw.value});
            const filename = baseName(src.name) + (locking ? ' (locked).pdf' : ' (no password).pdf');
            download(bytes, filename);
            pw.value = '';
            if (confirm) confirm.value = '';
            if (show.querySelector('input').checked) show.querySelector('input').click();
            if (!locking) {
              success.replaceChildren(h('strong',null,'Password removed from the copy.'),
                h('span',null,'“' + filename + '” opens without a password. Check your browser’s downloads for the file.'));
              success.hidden = false;
            }
          } catch (e) {
            error.textContent = e.message;
            pw.focus(); pw.select();
          }
        }, {rerender:false});
      };
      const fieldFor = input => h('label', {class:'pdf-label'}, input.getAttribute('aria-label'), input);
      const panel = h('section', {class:'pdf-panel pdf-password', onkeydown:e => {
        if (e.key === 'Enter' && e.target.matches('input.text')) { e.preventDefault(); submit(); }
      }},
        pdfInfoCard(src, toolMark(this)),
        (src.signed || !locking) && h('p', {class:'pdf-caution'}, 'Rewriting a signed PDF can invalidate digital signatures.'),
        fieldFor(pw), confirm && fieldFor(confirm), show,
        h('p', {class:'hint'}, locking
          ? 'AES-256 encryption. Keep the password somewhere safe. Folio doesn’t store it and can’t recover it.'
          : 'Folio checks the new copy for encryption before download. For a PDF with editing restrictions only, enter the owner password.'),
        error, primary(locking ? name : 'Save without password', submit), success);
      return {actions:pdfActions(this), content:panel, after:() => pw.focus()};
    },
  });
}
