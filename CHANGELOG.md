# Folio Windows update notes

## 1.4.2 - December 18, 2026 (Windows test build)

[Download Folio-Windows-Complete.zip for testing](https://github.com/bl4ck0uc4st/Folio-Windows/raw/refs/heads/testing-v1.4.2/dist/Folio-Windows-Complete.zip) · [Checks and SHA-256](CHECKS.txt)

This build is on `testing-v1.4.2` only. Existing installations on the stable update feed will not be prompted to install it. Scan the ZIP and extracted folder with Microsoft Defender. If Windows reports a threat, stop and leave it blocked.

- **Updater fix:** PowerShell is no longer required. Open **Update-Folio.html** in Edge or Chrome, or use **Updates → Check for updates** in Folio. If the previous launcher showed “running scripts is disabled,” extract this entire ZIP into a **new folder**. Leave Windows settings unchanged.
- The Folio logo opens the project on GitHub. **Made by Vraj Patel** links to the creator’s profile. **Download again** opens the complete ZIP page.
- The browser updater asks for your Folio folder only after you choose **Update now**. It verifies the page and backs up the prior version before replacing it.
- One complete ZIP includes the offline app, PC name launcher, updater and QR phone scanner. Phone scanning needs Python 3.8 or newer on the PC.
- Existing updaters still download only the page package and never install scripts. Upgrading only the HTML does not add missing helpers.
- The ZIP now shows the release date in Windows Explorer.
- A reported Defender detection identified `Folio-Windows.html` inside an earlier ZIP. Packaging does not resolve that alert. A Windows scan and review are pending.

## 1.4.1 - December 18, 2026

The browser package included the offline app page and three text files. Keep blocked downloads quarantined and leave Windows security settings enabled.

- The app no longer includes a Windows launcher, updater, Python helper or build tools. Phone scanning is available as a separate optional download.
- The optional updater uses a plain script subject to Windows policy. It accepts the new browser package format only, backs up the previous page and replaces only the HTML file. It never updates itself or installs commands from an app download.
- The 1.4.0 updater is retired. For download guidance, see the [current instructions](README.md#download-and-open).

## 1.4.0 - December 18, 2026 (superseded)

The original optional update prompt introduced **Update now**, **Later** and backup support. It used a single-file updater that is no longer distributed. See the current release notes above.

## 1.3.1 - December 17, 2026

**Edit a coloured word without changing the rest of the line.** In **Edit PDF → Edit text**, click the word or phrase you want to change. Type the replacement and press **Esc** to finish. Clear the box to delete the text, or press **Ctrl+Z** to undo.

![Original and edited PDFs showing a gold word on a striped gradient, translucent text, outlined letters and a slanted line](docs/screenshots/styled-text.png)

- Each colour and style gets its own selection. Replacements keep the original font, size, spacing, slant, opacity and outline where supported. When the font lacks a letter, Folio uses a compatible font for that letter where possible.
- Gradients, patterns and neighbouring text stay in place. A longer replacement can narrow to fit before the next style. Editing one copy of a repeated graphic leaves the other copies alone.
- Deleting a line now enables **Save PDF** even when it is the only change. Clicking text without changing it adds no undo step.

When Folio cannot match the underlying PDF text, it restores a small image of the background. The old words may remain searchable in that case. Use **Redact** to remove private information.

### Also included since 1.2

- **Lock PDF** and **Unlock PDF** add AES-256 password protection or remove it with the required password.
- **Watermark PDF** adds text or a logo to all pages or a selected range, with a preview.
- **PDF Reader** previews supported Adobe XFA forms, including the tested five-page IRCC IMM 5257 E form. XFA viewing is read-only. Use desktop Acrobat Reader for validation, barcodes and submission.
- **Compress PDF** compares actual file sizes and saves only smaller copies. Page flattening is optional.

[Current Windows instructions](README.md#download-and-open) · [Validation results and test environment](CHECKS.txt)
