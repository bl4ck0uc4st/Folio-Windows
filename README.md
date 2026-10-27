# Folio Windows

Offline PDF tools for Windows, maintained by [Vraj Patel](https://github.com/bl4ck0uc4st).

Merge, split, edit, sign, compress, and convert documents on your own computer. The application is a self-contained HTML file with its PDF libraries and fonts included. It runs in Microsoft Edge or Google Chrome without an installer or account. Phone scanning uses an optional local helper on the PC.

## Download and open

1. [Download Folio-Windows.zip](https://github.com/bl4ck0uc4st/Folio-Windows/raw/refs/heads/main/dist/Folio-Windows.zip).
2. Right-click the ZIP and choose **Extract All**.
3. Open **Start-Folio.cmd**, or open **Folio-Windows.html** with Edge or Chrome.
4. Choose a tool and add your files.

The launcher selects an installed Edge or Chrome browser. It does not install software or request administrator access. You can also use the HTML file by itself.

## Scan from your phone

**Phone camera → pages appear automatically on your PC → save a local PDF.**

1. Install **Python 3.8 or newer** on the PC if needed. The helper uses only Python's standard library; no extra packages are required.
2. Connect the phone and PC to the **same trusted private Wi-Fi/network**. The PC can use Ethernet on the same network.
3. Open **Start-Phone-Scan.cmd** from the extracted ZIP. Keep its console window open. It starts the local scanner and opens Scan to PDF in Edge or Chrome.
4. Scan the QR code with the phone camera and open the link. Choose **Take photo** for each page, or **Choose from Photos**.
5. The pages appear in Folio on the PC as they arrive. Tap **Send to PC** on the phone when finished. On the PC, review, crop, rotate, reorder, or clean up the pages, then choose **Create PDF**.
6. Choose **Stop phone scanning**, or close the scanner console window, when finished.

If Windows Firewall asks, allow Python on your **Private** network. If Edge or Chrome asks for local-network access, allow it for this local app. The launcher does not change firewall rules or browser security settings.

Photos travel directly from phone to PC over local HTTP. Use a trusted private network. The helper saves no photos to disk: they stay in memory until **New scan**, shutdown, or its 30-minute inactivity timeout. The browser keeps received pages until cleared or closed. No internet connection, cloud service, or account is needed.

The PDF tools and existing-image imports still work without Python or Wi-Fi. For a standalone HTML copy, expand **Using just the HTML file?** in Scan to PDF for the helper download and PowerShell command.

If the phone cannot open the link, check that both devices use the same network and avoid isolated guest Wi-Fi. For a VPN or multiple adapters, run `python folio-scan-helper.py --address 192.168.1.20`, replacing the example with your PC's own private IPv4 address. If the scanner is already running, use its existing browser tab or close its console window before restarting.

## Screenshots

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

Open **Start-Folio.cmd** to detect the Windows PC name locally. The home page shows **Good morning**, **Good afternoon**, or **Good evening** using that computer's local time, and updates while the app remains open.

Choose **Personalize** beside the greeting to use your own display name instead. Leave it blank to return to the detected PC name. The name is saved only in that browser on that PC. Opening the HTML directly uses the last saved name; a browser cannot read the Windows computer name on its own.

## Edit existing text

Choose **Edit PDF → Edit text**, then select the words to change. The editor keeps the original font when its replacement characters are available, together with the fractional font size, colour, baseline, horizontal scaling, and character spacing. Adjacent words with different fonts or styles stay separate.

Clicking a line and leaving it unchanged does not replace it or add an undo step. If an embedded font subset lacks a new character, the editor uses a compatible font for that replacement.

## Tools

| Group | Tools |
| --- | --- |
| Organize | Merge PDFs and images, split or extract pages, delete pages, reorder, rotate, crop |
| Edit and sign | Edit text, add notes, highlight, draw, add shapes or pictures, white-out, redact, sign, add page numbers |
| Optimize | Compress PDF |
| Convert to PDF | Images, phone scanning over private Wi-Fi, local scan/photo cleanup, Word, PowerPoint, Excel, CSV/TSV |
| Convert from PDF | JPG/PNG, Word, PowerPoint, Excel |

## Privacy and local storage

- PDF processing happens in your browser on your computer. The phone resizes photos locally before sending them directly to your PC.
- The desktop page blocks internet and other LAN connections. Its only HTTP exception is `http://127.0.0.1:47321`, the optional scanner helper on this PC. In-memory `blob:` and `data:` resources are also allowed.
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

Current checks cover all 18 tool screens, PC-name greetings, existing-text font matching, and phone-scanning workflows. Exported text PDFs and phone-scan PDFs are checked with independent readers. See [CHECKS.txt](CHECKS.txt) for results.

Phone-scanning tests use two browser contexts and the actual Python helper to check uploads, automatic arrival, capture order, removal from both screens, reloads, new scans, stale uploads, offline PDF export, shutdown, and the loopback-only network exception.

Tests ran in Chromium 153 on Linux. Native Windows, firewall prompts, and physical iPhone/Android camera capture were not available for testing. The Windows launchers were reviewed statically. See [CHECKS.txt](CHECKS.txt) for current results.

## Source and rebuilding

This edition adapts [Folio](https://github.com/bl4ck0uc4st/folio) at commit `1c4edf9a3542ccf86e14593af7c030b00f7f93ef`. The application source and bundled libraries are also present inside `Folio-Windows.html`.

To rebuild the Windows adaptation, obtain the upstream repository at that commit and run:

```powershell
python source\build_windows.py C:\path\to\folio C:\path\to\output
```

The PDF tools require only the HTML file and a browser. Python is needed for the optional phone scanner and for rebuilding. The upstream source is needed only for rebuilding.

See [CREDITS.txt](CREDITS.txt) for upstream and bundled-project attribution.

### Run development tests

These tools are needed only for development:

```sh
npm install
npx playwright install chromium
python -m pip install -r tests/requirements.txt
python tests/make_matching_fixtures.py
python tests/make_phone_fixtures.py
python tests/test_phone_helper.py
npm test
python tests/verify_matching.py
python tests/verify_phone_scan.py
```

Build the portable ZIP with `python source/package_windows.py` after rebuilding the app and updating its instructions.
