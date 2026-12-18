/* The Windows launcher handles updates. This page has no internet access. */
const FOLIO_VERSION = '__FOLIO_VERSION__';
const FOLIO_PROFILE = 'https://github.com/bl4ck0uc4st';
const FOLIO_REPO = FOLIO_PROFILE + '/Folio-Windows';
const FOLIO_DOWNLOAD = FOLIO_REPO + '/blob/__DOWNLOAD_REF__/dist/Folio-Windows-Complete.zip';
function folioLink(label, href, title) {
  return h('a', {class:'folio-link', href, target: '_blank', rel: 'noopener noreferrer', title}, label);
}

function updateInfoRow() {
  return h('footer', {class: 'folio-version'},
    h('span', null, 'Made by ', folioLink('Vraj Patel', FOLIO_PROFILE, 'Vraj Patel on GitHub')),
    folioLink('Download again', FOLIO_DOWNLOAD, 'Get the complete ZIP on GitHub'),
    h('span', {class: 'folio-build'}, 'Folio Windows ' + FOLIO_VERSION,
      button('Updates', null, showUpdateInfo, 'btn quiet small', 'How to update Folio Windows')));
}

function showUpdateInfo() {
  openModal({
    title: 'Folio Windows ' + FOLIO_VERSION,
    body: h('div', {class: 'folio-update-info'},
      h('p', null, h('strong', null, 'You’re using the offline version. '),
        'Updates add features and fixes. Folio never uploads your PDFs, scans or signatures. They stay on your PC.'),
      h('p', null, h('strong', null, 'Check for updates. '),
        'Open Start-Folio.cmd to check at launch or Update-Folio.cmd to check now. Open Folio-Windows.html directly to skip checks.'),
      h('p', null, folioLink('Check for updates', 'Update-Folio.html#version=' + FOLIO_VERSION, 'Open the local updater in a new tab'),
        ' opens the updater included in the complete ZIP. No PowerShell is required.'),
      h('p', null, h('strong', null, 'Need the full app? '),
        'Updates replace only the PDF page. Folio-Windows-Complete.zip includes the Windows launcher, updater and phone scanner. ',
        folioLink('Download Folio again on GitHub', FOLIO_DOWNLOAD, 'Get a complete copy')),
      h('p', {class: 'hint'}, 'The updater checks GitHub. Your PC name and file names stay on this PC. GitHub links open in a new tab only when clicked.')),
    actions: [{label: 'Done', primary: true, value: true}],
  });
}
