# Building Folio Windows

This edition adapts [Folio](https://github.com/bl4ck0uc4st/folio) at commit `1c4edf9a3542ccf86e14593af7c030b00f7f93ef`. The application source and bundled libraries are also present inside `Folio-Windows.html`.

To rebuild, obtain the upstream repository at that commit, install Python 3 and Node.js, and run these commands in the Windows project. The build verifies the pinned qpdf WebAssembly files and embeds them for offline use.

```powershell
npm ci --ignore-scripts
python source\build_windows.py C:\path\to\folio C:\path\to\output
```

The PDF tools require only the HTML file and a browser. Python is needed for the optional phone scanner and for rebuilding. The upstream source is needed only for rebuilding.

See [CREDITS.txt](../CREDITS.txt) for upstream and bundled-project attribution.

### Run development tests

These tools are needed only for development:

```sh
npm ci --ignore-scripts
npx playwright install chromium
python -m pip install -r tests/requirements.txt
python tests/make_matching_fixtures.py
python tests/make_phone_fixtures.py
python tests/make_pdf_tools_fixtures.py
python tests/test_phone_helper.py
npm test
python tests/verify_matching.py
python tests/verify_phone_scan.py
python tests/verify_pdf_tools.py
```

Set `FOLIO_SCREENSHOTS=1` when running `node tests/test_glacier.mjs` to refresh the screenshots with the synthetic document. Set `FOLIO_BROWSER_PATH` to use a local Chromium binary.

The PDF tests include a synthetic XFA file. To also check the five-page visitor visa form, set `FOLIO_IRCC_SAMPLE` to a local blank IMM 5257 E PDF before running the tests. No immigration forms or user documents are distributed with Folio.

### Prepare a release

Use `updateChannel: review` until Windows checks pass. This keeps the package fingerprints in `candidate` and prevents all existing clients from installing a preview. Set `version`, `releaseDate` (YYYY-MM-DD), `downloadRef` and `updateSummary` in `package.json`. Match the version and ZIP link in `Update-Folio.html`. Use `main` for stable releases. Sync the lockfile and rebuild into the repository root. Update the instructions and checks. On Windows with current Defender security intelligence, run:

```powershell
python source/package_windows.py
npm run test:updater
powershell.exe -NoProfile -File tests\test_defender.ps1
```

The last check is a maintainer-only Windows test and is not distributed. It scans both ZIPs, their extracted contents and the HTML page without launching Folio. Stop on a scan error or detection. Review Protection history and resolve the earlier alert before releasing. Test the launchers on Windows in a fresh folder after review.

After review, set `updateChannel` to `stable`, package again, confirm the scanned ZIP hashes are unchanged and test the new feed. Publish `dist/Folio-Windows-Complete.zip` as the one user download. Include `dist/Folio-Windows.zip` and `dist/update.json` alongside the matching source for existing updater clients. The smaller archive contains only the app page and three notices. Never use the complete ZIP as an update payload.
