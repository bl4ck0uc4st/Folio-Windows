/* Optional phone scanning: the desktop talks only to the helper on this PC. */
const SCAN_ORIGIN = 'http://127.0.0.1:47321';
const PAIR_KEY = 'folio-windows/scan-pair';
let memoryPair = null;
const launchPair = new URLSearchParams(location.search).get('scanToken');
if (/^[0-9a-f]{32}$/.test(launchPair || '')) {
  memoryPair = launchPair;
  try { localStorage.setItem(PAIR_KEY, launchPair); } catch { /* session only */ }
  try {
    const clean = new URL(location.href);
    clean.searchParams.delete('scanToken');
    history.replaceState(null, '', clean.href);
  } catch { /* Some browsers restrict file URL history changes. */ }
}
function pairToken() {
  if (memoryPair) return memoryPair;
  try { memoryPair = localStorage.getItem(PAIR_KEY); } catch { /* private session */ }
  if (!/^[0-9a-f]{32}$/.test(memoryPair || '')) {
    memoryPair = randomToken(16);
    try { localStorage.setItem(PAIR_KEY, memoryPair); } catch { /* session only */ }
  }
  return memoryPair;
}
const helperCommand = () => `py -3 "$HOME\\Downloads\\folio-scan-helper.py" ${pairToken()} --no-open`;
function helperSource() {
  return new TextDecoder().decode(base64ToBytes($('#scan-helper-src').textContent.trim()));
}
async function helperFetch(path, opts = {}, timeout = 5000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  try {
    const sep = path.includes('?') ? '&' : '?';
    const res = await fetch(`${SCAN_ORIGIN}${path}${sep}t=${pairToken()}`, { ...opts, cache: 'no-store', signal: ctl.signal });
    if (!res.ok) throw new Error(`Local scanner returned ${res.status}`);
    return res;
  } finally { clearTimeout(timer); }
}
function qrSvg(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text); qr.make();
  const n = qr.getModuleCount();
  let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 4} ${r + 4}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges" aria-label="Scan with your phone camera"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#111"/></svg>`;
}
const PHONE_SCAN_METHODS = {
  leave() { clearInterval(this.timer); this.timer = null; },
  startPolling() {
    if (this.timer) return;
    this.timer = setInterval(() => this.poll(), 1500);
    this.poll();
  },
  async poll() {
    if (this.polling || this.resetting) return;
    this.polling = true;
    const st = this.state, generation = st.generation;
    try {
      const info = await (await helperFetch('/api/state')).json();
      if (!this.timer || this.resetting || st.generation !== generation) return;
      if (!info.ok || !Array.isArray(info.pages) || !/^http:\/\/(?:\d{1,3}\.){3}\d{1,3}:47321\/p\/[A-Za-z0-9_-]+$/.test(info.phoneUrl || '')) throw new Error('Invalid local scanner response');
      const changed = !st.helper || st.helper.phoneUrl !== info.phoneUrl;
      if (st.session !== null && st.session !== info.session) {
        st.generation++;
        st.seen.clear(); st.fetching.clear(); st.done = false;
      }
      st.session = info.session;
      st.helper = info;
      const prev = st.conn;
      st.conn = info.phoneSeen != null && info.phoneSeen < 10 ? 'phone' : 'ready';
      const ids = new Set(info.pages.map(p => p.id));
      const removed = st.pages.filter(p => p.source === 'phone' && !ids.has(p.id));
      for (const p of removed) if (p.thumb) URL.revokeObjectURL(p.thumb);
      st.pages = st.pages.filter(p => !removed.includes(p));
      let added = false;
      for (const p of info.pages) {
        if (st.seen.has(p.id) || st.fetching.has(p.id)) continue;
        const epoch = st.generation;
        const slot = { key: uid(), id: p.id, source: 'phone', blob: null, quad: null, rot: 0, filter: null, thumb: null, busy: true };
        st.fetching.add(p.id); st.pages.push(slot); added = true;
        helperFetch(`/api/page?id=${encodeURIComponent(p.id)}`, {}, 20000)
          .then(r => r.blob())
          .then(blob => {
            if (st.generation !== epoch || !st.pages.includes(slot)) return;
            st.seen.add(p.id);
            return this.addPage({ blob, slot });
          })
          .catch(() => {
            st.pages = st.pages.filter(x => x !== slot);
            this.renderPages();
          })
          .finally(() => { if (st.generation === epoch) st.fetching.delete(p.id); });
      }
      if (removed.length || added) this.renderPages();
      if (info.done && !st.done && info.pages.length) toast(`Your phone sent ${plural(info.pages.length, 'page')}. Check them, then create the PDF.`, 'ok', 7000);
      st.done = !!info.done;
      if (changed || prev !== st.conn) this.renderConnect();
    } catch {
      if (st.generation === generation && !this.resetting) {
        const changed = st.conn !== 'off';
        st.conn = 'off'; st.helper = null;
        if (changed) this.renderConnect();
      }
    } finally { this.polling = false; }
  },
  async newScan() {
    if (this.resetting) return;
    this.resetting = true;
    const st = this.state;
    try {
      if (st.conn !== 'off') {
        const reset = await (await helperFetch('/api/reset', { method: 'POST' })).json();
        st.session = reset.session;
      }
      st.generation++;
      for (const p of st.pages) if (p.thumb) URL.revokeObjectURL(p.thumb);
      st.pages = []; st.seen.clear(); st.fetching.clear(); st.done = false;
      render();
    } catch {
      toast('Could not start a new scan. Your current pages are still here. Check the scanner window and try again.', 'warn');
    } finally { this.resetting = false; }
  },
  async stopHelper() {
    try { await helperFetch('/api/stop', { method: 'POST' }); }
    catch { toast('If the scanner window is still open, close it to stop phone scanning.', 'warn'); }
    this.state.conn = 'off'; this.state.helper = null;
    this.renderConnect();
  },
  renderConnect() {
    const el = this.connectEl;
    if (!el) return;
    const st = this.state;
    const labels = { off: 'Connect your phone', ready: 'Ready for your phone', phone: 'Phone connected' };
    const kids = [h('span', { class: `scan-pill ${st.conn === 'phone' ? 'on' : st.conn}` }, h('i'), labels[st.conn])];
    if (st.conn === 'off') {
      kids.push(
        h('h2', { class: 'local-scan-title' }, 'Scan on your phone. See it here.'),
        h('ol', { class: 'scan-steps' },
          h('li', null, h('strong', null, 'Open Start-Phone-Scan.cmd'), h('span', null, 'Find it beside Folio-Windows.html in the extracted ZIP. It starts the local scanner and opens this screen. Python 3 is required on the PC.')),
          h('li', null, h('strong', null, 'Use the same Wi-Fi'), h('span', null, 'Connect your phone and PC to the same private network. Keep the scanner window open.')),
          h('li', null, h('strong', null, 'Scan the QR code'), h('span', null, 'The code appears here when the scanner connects. Take photos on your phone; pages arrive automatically.'))),
        h('details', { class: 'scan-manual' }, h('summary', null, 'Using just the HTML file?'),
          h('p', { class: 'scan-fine' }, 'Save the helper to Downloads. Open PowerShell and run this command:'),
          button('Save scan helper', 'download', () => download(helperSource(), 'folio-scan-helper.py'), 'btn small'),
          h('div', { class: 'cmd' }, h('code', null, helperCommand()), button('Copy', 'copy', async () => {
            toast(await copyText(helperCommand()) ? 'Copied. Paste into PowerShell and press Enter.' : 'Select and copy the command.', 'ok');
          }, 'btn small'))));
    } else {
      const url = st.helper.phoneUrl;
      kids.push(h('div', { class: 'qr', html: qrSvg(url) }),
        h('p', { class: 'scan-lead' }, st.conn === 'phone' ? 'Take photos on your phone. Pages appear here as they arrive.' : 'Scan this code with your phone camera, then open the link.'),
        h('p', { class: 'scan-fine' }, 'Same private Wi-Fi. No internet or account needed. Tap Send to PC on the phone when finished, then Create PDF here.'),
        h('p', { class: 'scan-url' }, url),
        button('Stop phone scanning', null, () => this.stopHelper(), 'btn quiet small'));
    }
    kids.push(h('div', { class: 'scan-tip' }, ico('image'), h('p', null, 'You can also add document photos saved on this PC.')));
    el.replaceChildren(...kids);
  },
};
