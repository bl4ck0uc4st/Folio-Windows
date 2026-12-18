/* The Windows launcher handles updates. This page has no internet access. */
const FOLIO_VERSION = '__FOLIO_VERSION__';

function updateInfoRow() {
  return h('div', {class: 'folio-version'},
    h('span', null, 'Folio Windows ' + FOLIO_VERSION),
    button('Updates', null, showUpdateInfo, 'btn quiet small', 'How to update Folio Windows'));
}

function showUpdateInfo() {
  openModal({
    title: 'Folio Windows ' + FOLIO_VERSION,
    body: h('div', {class: 'folio-update-info'},
      h('p', null, h('strong', null, 'You’re using the offline version. '),
        'Updates add features and fixes. Folio never uploads your PDFs, scans or signatures. They stay on your PC.'),
      h('p', null, h('strong', null, 'Check now. '),
        'Open Update-Folio.cmd in your Folio folder. If a newer version is available, choose Update now. Folio will reopen when it’s ready.'),
      h('p', null, h('strong', null, 'When you start Folio. '),
        'Start-Folio.cmd checks for a new version. Choose Later to keep working. Open Folio-Windows.html directly to skip all checks.'),
      h('p', {class: 'hint'}, 'Only the Windows updater contacts GitHub. GitHub receives normal connection details such as your IP address. The updater never sends your computer name or file names.')),
    actions: [{label: 'Done', primary: true, value: true}],
  });
}
