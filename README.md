<p align="center">
  <img src="docs/glacier.svg" width="78" alt="Folio’s folded blue F">
</p>

<h1 align="center">Folio Windows</h1>

<p align="center">
  <strong>23 PDF tools. Your files stay on your PC.</strong><br>
  Edit, sign, merge and protect PDFs in Edge or Chrome. No account, installer or cloud upload.
</p>

<p align="center">
  <a href="https://github.com/bl4ck0uc4st/Folio-Windows/raw/refs/heads/main/dist/Folio-Windows-Complete.zip"><strong>Download Folio-Windows-Complete.zip</strong></a><br>
  Glacier 1.5.0 · Windows preview · 1.50 MiB<br>
  <a href="#privacy">Privacy</a> · <a href="docs/GUIDE.md">User guide</a> · <a href="CHANGELOG.md">Update notes</a>
</p>

> **Windows preview:** An earlier download triggered Microsoft Defender. The cause is unresolved and this build has not been tested with Defender. Scan the ZIP and extracted folder before use. Leave blocked files blocked. Automatic updates are paused. [Checks and SHA-256](CHECKS.txt)

| Glacier Light | Glacier Dark |
| :---: | :---: |
| [![Glacier Light with a daytime mountain illustration, quick actions and favorite tools](docs/screenshots/home-light.png)](docs/screenshots/home-light.png) | [![Glacier Dark with a moonlit lake, mint lettering and the same layout](docs/screenshots/home-dark.png)](docs/screenshots/home-dark.png) |

## Privacy

**Open `Folio-Windows.html` directly for offline use.** Your browser processes documents on your PC, even with Wi-Fi turned off. Folio never uploads your PDFs, passwords, signatures or scans to the internet.

- **On your PC:** Folio remembers preferences, favorites and recent tool names in this browser. It saves a signature only if you choose **Remember on this PC**. Use the shield icon to clear remembered signatures. Save results outside synced folders if you want only local copies.
- **Phone scanning:** Photos go directly from your phone to your PC over your private network. No internet connection is needed.
- **Updates:** The optional launcher and updater contact GitHub for release information and approved downloads. GitHub sees normal connection details, such as your IP address. No document names, PC name or file contents are sent.

## Download and open

1. Get the **complete ZIP** above. Choose **Extract All** into a new folder and keep all nine files together. GitHub’s **Code → Download ZIP** is the source code.
2. Open `Folio-Windows.html` in Edge or Chrome. For a greeting with your PC name and optional update checks, use `Start-Folio.cmd`.
3. Drop a PDF to read it, drop several to merge, or press **Ctrl+K** to find a tool. Use **Light** or **Dark** to switch themes.

**Scan from your phone:** Run `Start-Phone-Scan.cmd` on the PC, scan the QR code and take a photo. Each page appears in Folio. This optional feature needs Python 3.8+ on the PC and a shared private network. [Setup guide](docs/GUIDE.md#scan-from-your-phone)

## Protect PDF

| Choose | What happens |
| --- | --- |
| **Lock PDF** | Save a new copy with a password. |
| **Unlock PDF** | Open the PDF in Reader for this session. The file stays protected. |
| **Remove PDF Password** | Enter the current password and choose **Save without password**. The new copy opens without a prompt. The original stays protected. |

## Update notes

| Version | What changed |
| --- | --- |
| **1.5.0 · Glacier** | New logo, light and dark themes, favorites, direct file opening and separate password removal. |
| 1.4.0–1.4.2 | Optional updates and backups, then a complete Windows ZIP with a browser updater that needs no PowerShell. |
| 1.3–1.3.1 | Styled text editing, password protection, watermarks, XFA preview and compression that checks the saved size. |
| 1.2 | QR phone scanning with pages arriving on the PC. |
| 1.0–1.1 | Portable Windows app, personal greetings and matching existing PDF text. |

[Full history](CHANGELOG.md) · [Build and test](docs/BUILD.md) · [Credits](CREDITS.txt)

Made by [Vraj Patel](https://github.com/bl4ck0uc4st).
