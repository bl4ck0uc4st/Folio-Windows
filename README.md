# Folio Windows

Offline PDF tools for Windows, maintained by [Vraj Patel](https://github.com/bl4ck0uc4st).

Merge, split, edit, sign, compress, and convert documents on your own computer. The application is a self-contained HTML file with its PDF libraries and fonts included. It runs in Microsoft Edge or Google Chrome without an installer or account. Phone scanning uses an optional local helper on the PC.

## Download and open

**1.4.2 is for Windows testing only.** A Defender report identified `Folio-Windows.html` inside an earlier ZIP. The cause is still under review. This build has not been scanned with Microsoft Defender. Leave protection on and do not run blocked files. [Checks and limitations](CHECKS.txt)

[Download Folio-Windows-Complete.zip for testing](https://github.com/bl4ck0uc4st/Folio-Windows/raw/refs/heads/testing-v1.4.2/dist/Folio-Windows-Complete.zip) (1.43 MiB) · [Update notes](CHANGELOG.md)

Scan the ZIP and the extracted folder with Microsoft Defender before opening any files. If Windows blocks either, stop and check Protection history. The SHA-256 below identifies this build; it is not an antivirus verdict.

`f5abb17a4d7e53a946193b9efaaa990c6a1972d5d4514891f9ba72ba5eb052e0`

The nine files include the PDF app, Windows launcher, updater and phone scanner. This test branch does not change the automatic update offered to existing installations. The following instructions describe normal use after review.

1. Choose **Extract All** into a new folder. Keep all nine files together. Use a new folder if you previously downloaded the PowerShell test build.
2. Open **Folio-Windows.html** in Edge or Chrome for offline PDF tools, or use **Start-Folio.cmd** for the PC name greeting and update prompts.
3. For [phone scanning](#scan-from-your-phone), use **Start-Phone-Scan.cmd**. Only this feature needs Python 3.8 or newer on the PC.

## Optional updates

**No PowerShell or Python is needed to update.** Open **Update-Folio.html** in Edge or Chrome, use its **Update-Folio.cmd** shortcut, or choose **Updates → Check for updates** in the app. Older copies need this complete ZIP once to replace their Windows launcher and updater.

- **Start-Folio.cmd** uses Edge or Chrome for the PC name and optional update prompt. If GitHub is unreachable, the launcher continues offline. To skip startup checks, open the PDF page directly or place an empty **Folio-Offline.txt** beside the launcher.
- **Update now** asks you to select the extracted Folio folder. Save your work first. Folio checks the download size, SHA-256, version and offline policy. It saves and verifies a backup in `Folio-backup-…`, then replaces only **Folio-Windows.html**. The folder picker may request permission to make changes. Choose **Later** to skip the download.
- **Your PDFs stay on this PC.** The separate updater reads public version information and, only after approval, the new HTML page. GitHub receives normal connection details such as your IP address. The updater sends no documents, scans, signatures, file names or PC name.
- **Project links** open in a new tab. The Folio logo opens the repository, **Vraj Patel** opens the GitHub profile, and **Download again** opens the complete ZIP on GitHub.

## New in 1.3.1

**Edit text** now separates different colours even within one line. Replacements inherit the original lettering and preserve the artwork behind the text. [See a before-and-after comparison](#edit-existing-text).

[Read the December 17 update notes](CHANGELOG.md) for the editor fixes, PDF protection, watermarking, XFA preview and compression improvements.

## New in 1.3

- **PDF Reader** opens ordinary PDFs and previews supported Adobe XFA forms that otherwise show “Please wait…”. Use the page controls and zoom to review the form. Folio does not run document scripts. For IRCC validation, barcode generation and submission, open the original in desktop Acrobat Reader. See [IRCC's instructions](https://ircc.canada.ca/english/helpcentre/answer.asp?qnum=767).
- **Lock PDF** saves a separate AES-256 encrypted copy. Enter a new password twice and keep it safe. **Unlock PDF** requires the current password and saves an unencrypted copy without converting pages to pictures. For a PDF that opens without a password but restricts changes, use the owner password. Folio does not store or recover passwords.
- **Watermark PDF** previews text or a PNG/JPG logo. Adjust size, opacity, angle and placement. Leave Pages blank for the whole file or enter a range like `1, 3-5`.
- **Compress PDF** compares actual file sizes and saves only smaller copies. **Lossless** optimizes internal PDF data. **Light**, **Balanced** and **Strong** also try image compression. **Flatten pages** adds a candidate that turns pages into images and loses selectable text, links and fields. This option starts off for each new file.

Keep the original of any digitally signed PDF. Rewriting it can invalidate its certificate signature. Open dynamic forms directly in PDF Reader.

## Scan from your phone

**Phone camera → pages appear automatically on your PC → save a local PDF.**

1. Keep the files from the complete ZIP together. Install **Python 3.8 or newer** on the PC if needed. The helper uses only the standard library.
2. Connect the phone and PC to the **same trusted private Wi-Fi/network**. The PC can use Ethernet on the same network.
3. Open **Start-Phone-Scan.cmd** from the extracted ZIP. Keep its console window open. It starts the local scanner and opens Scan to PDF in Edge or Chrome.
4. Scan the QR code with the phone camera and open the link. Choose **Take photo** for each page, or **Choose from Photos**.
5. The pages appear in Folio on the PC as they arrive. Tap **Send to PC** on the phone when finished. On the PC, review, crop, rotate, reorder, or clean up the pages, then choose **Create PDF**.
6. Choose **Stop phone scanning**, or close the scanner console window, when finished.

If Windows Firewall asks, allow Python on your **Private** network. If Edge or Chrome asks for local-network access, allow it for this local app. The launcher does not change firewall rules or browser security settings.

Photos travel directly from phone to PC over local HTTP. Use a trusted private network. The helper saves no photos to disk: they stay in memory until **New scan**, shutdown, or its 30-minute inactivity timeout. The browser keeps received pages until cleared or closed. No internet connection, cloud service, or account is needed.

The PDF tools and existing-image imports still work without Python or Wi-Fi. The browser page does not contain or generate a Python program.

If the phone cannot open the link, check that both devices use the same network and avoid isolated guest Wi-Fi. For a VPN or multiple adapters, run `python folio-scan-helper.py --address 192.168.1.20`, replacing the example with your PC's own private IPv4 address. If the scanner is already running, use its existing browser tab or close its console window before restarting.

## Screenshots from 1.2

Click an image to open it at full size. These are browser captures in Chromium on Linux, using sample documents; the phone view uses mobile emulation. QR codes shown are from ended test sessions: generate a new code on your PC. `DESKTOP-FOLIO` is an example PC name; your greeting follows your own PC name and local time.

| Home - light mode | Home - dark mode |
| --- | --- |
| [![All 18 local PDF tools and the automatic PC-name greeting in light mode](docs/screenshots/home-light.png)](docs/screenshots/home-light.png) | [![The home screen and local PDF tools in dark mode](docs/screenshots/home-dark.png)](docs/screenshots/home-dark.png) |

| Edit existing PDF text | Sign a PDF |
| --- | --- |
| [![The PDF editor changes the review status while retaining the original bold teal text style](docs/screenshots/edit-text.png)](docs/screenshots/edit-text.png) | [![A typed visual signature placed on a sample approval page](docs/screenshots/sign-pdf.png)](docs/screenshots/sign-pdf.png) |

The editing example changes **Ready for local review** to **Ready for final review**, preserving the original font, 16.25-point size and colour.

| Merge PDFs | Phone scans arriving on the PC |
| --- | --- |
| [![Three sample PDF documents ready to combine in the merge tool](docs/screenshots/merge-pdf.png)](docs/screenshots/merge-pdf.png) | [![QR pairing and two phone scans received automatically on the PC](docs/screenshots/scan-to-pdf.png)](docs/screenshots/scan-to-pdf.png) |

<details>
<summary>Phone scanner view</summary>

[<img src="docs/screenshots/phone-scanner.png" width="390" alt="Phone scanner with Take photo, received pages and Send to PC">](docs/screenshots/phone-scanner.png)

</details>

## Personal greeting

The [optional launcher](#optional-updates) can detect the Windows PC name locally. The home page shows **Good morning**, **Good afternoon**, or **Good evening** using that computer's local time, and updates while the app remains open.

Choose **Personalize** beside the greeting to use your own display name instead. Leave it blank to return to the detected PC name. The name is saved only in that browser on that PC. Opening the HTML directly uses the last saved name; a browser cannot read the Windows computer name on its own.

## Edit existing text

Choose **Edit PDF → Edit text**. Click the box around the colour or style you want to change. Type the replacement and press **Esc** to finish. Clear the box to delete those words. Use **Ctrl+Z** to undo. Leaving text unchanged adds no undo step.

[![The gold word ticket changes to pass on a striped gradient. The transparent italic subtitle, outlined heading and slanted blue text also retain their styles.](docs/screenshots/styled-text.png)](docs/screenshots/styled-text.png)

The example shows the original PDF and the saved result. Folio reads each letter's colour, font, size, slant, outline, opacity and spacing. If an embedded font lacks a new character, only the missing characters use a compatible font when possible. Long replacements can narrow to fit before the next style or the edge of the page. Neighbouring text stays in place.

For supported horizontal text, Folio removes the original letters from the page content and keeps the background intact. If it cannot match the PDF's underlying text safely, it restores a small image of the background and places the replacement on top. In that case original words may remain searchable. Use **Redact** to remove private information. Scans, text converted to artwork, and some custom fonts or effects may not be editable or may look different.

## Tools

| Group | Tools |
| --- | --- |
| Organize | PDF Reader, merge PDFs and images, split or extract pages, delete pages, reorder, rotate, crop |
| Edit and sign | Edit text, add notes, highlight, draw, add shapes or pictures, white-out, redact, sign, add page numbers, watermark |
| Optimize | Compress PDF |
| Protect | Lock PDF, Unlock PDF |
| Convert to PDF | Images, phone scanning over private Wi-Fi, local scan/photo cleanup, Word, PowerPoint, Excel, CSV/TSV |
| Convert from PDF | JPG/PNG, Word, PowerPoint, Excel |

## Privacy and local storage

- PDF processing happens in your browser on your computer. The phone resizes photos locally before sending them directly to your PC.
- The desktop page blocks internet and other LAN connections. Its only HTTP exception is `http://127.0.0.1:47321`, the optional scanner helper on this PC. In-memory `blob:` and `data:` resources are also allowed.
- The [Windows updater](#optional-updates) runs separately. No background updater or service is installed.
- PDF tools and PC image imports work without Wi-Fi. Receiving new phone scans needs a local network, but no internet connection.
- The desktop API requires a pairing token and a loopback connection. The phone uses a separate temporary secret link; it cannot open the desktop API or browse PC files.
- Opened documents and received scans are held in memory. Stop the scanner and close Folio when finished.
- Tool preferences stay in your browser. Signatures are remembered only when you select **Remember on this PC**. The privacy stamp includes a control to forget saved signatures.
- Save the app and exported files outside OneDrive, Dropbox, network shares, and other synchronized folders if you want them only on this computer.

The app uses your browser's download controls. Enable the browser's option to ask where to save downloads if you want to choose a folder each time. Browser extensions, Windows, and backup or sync software have their own settings.

## Windows shortcuts

| Shortcut | Action |
| --- | --- |
| Ctrl+O | Add files to the current tool |
| Ctrl+K | Find a tool |
| / | Find a tool from the home screen |
| Ctrl+Z | Undo in the editor or page organizer |
| Ctrl+Shift+Z | Redo in the editor |
| Ctrl+Y | Redo in the editor |
| Ctrl+D | Duplicate the selected annotation |
| Delete | Remove a selected annotation or page where supported |

## Limitations

- Office conversion reconstructs layouts. Complex documents can differ from Microsoft Office's own PDF export.
- Unsupported Office charts and EMF/WMF pictures can appear as placeholders.
- Scanned PDFs need an existing text layer for editable text extraction; OCR is not included.
- Convert unsupported HEIC photos to JPG or PNG before importing.
- Remove password protection from Office files before importing.
- Drawn or typed signatures are visual signatures, not certificate-based cryptographic signatures.

## Validation

Checks cover all 22 screens, password protection and removal, XFA preview, watermarks, compression, PC-name greetings, font matching and phone scanning. Independent readers verify exports. See [CHECKS.txt](CHECKS.txt) for measurements and limitations.

Phone-scanning tests use two browser contexts and the actual Python helper to check uploads, automatic arrival, capture order, removal from both screens, reloads, new scans, stale uploads, offline PDF export, shutdown, and the loopback-only network exception.

Browser tests use Chromium on Linux. Updater tests use simulated GitHub responses and temporary local folders. Windows folder prompts, batch launchers, live update delivery, firewall prompts and physical phone camera capture still need testing on their target devices.

## Source and rebuilding

This edition adapts [Folio](https://github.com/bl4ck0uc4st/folio) at commit `1c4edf9a3542ccf86e14593af7c030b00f7f93ef`. The application source and bundled libraries are also present inside `Folio-Windows.html`.

To rebuild, obtain the upstream repository at that commit, install Python 3 and Node.js, and run these commands in the Windows project. The build verifies the pinned qpdf WebAssembly files and embeds them for offline use.

```powershell
npm ci --ignore-scripts
python source\build_windows.py C:\path\to\folio C:\path\to\output
```

The PDF tools require only the HTML file and a browser. Python is needed for the optional phone scanner and for rebuilding. The upstream source is needed only for rebuilding.

See [CREDITS.txt](CREDITS.txt) for upstream and bundled-project attribution.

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

The PDF tests include a synthetic XFA file. To also check the five-page visitor visa form, set `FOLIO_IRCC_SAMPLE` to a local blank IMM 5257 E PDF before running the tests. No immigration forms or user documents are distributed with Folio.

### Prepare a release

Set `version`, `releaseDate` (YYYY-MM-DD), `downloadRef` and `updateSummary` in `package.json`. Match the version and ZIP link in `Update-Folio.html`. Use `main` for stable releases. Sync the lockfile and rebuild into the repository root. Update the instructions and checks. On Windows with current Defender security intelligence, run:

```powershell
python source/package_windows.py
npm run test:updater
powershell.exe -NoProfile -File tests\test_defender.ps1
```

The last check is a maintainer-only Windows test and is not distributed. It scans both ZIPs, their extracted contents and the HTML page without launching Folio. Stop on a scan error or detection. Review Protection history and resolve the earlier alert before releasing. Test the launchers on Windows in a fresh folder after review.

For a reviewed release, publish `dist/Folio-Windows-Complete.zip` as the one user download. Include `dist/Folio-Windows.zip` and `dist/update.json` alongside the matching source for existing updater clients. The smaller archive contains only the app page and three notices. Never use the complete ZIP as an update payload.
