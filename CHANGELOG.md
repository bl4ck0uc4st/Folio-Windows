# Folio Windows update notes

## 1.4.1 - December 18, 2026

**Open Folio-Windows.html directly.** The standard [Folio-Windows.zip](https://github.com/bl4ck0uc4st/Folio-Windows/raw/refs/heads/main/dist/Folio-Windows.zip) includes the offline app page and three text files. Extract into a new folder. PDF processing stays on the PC.

Microsoft Defender blocked a reported 1.4.0 ZIP download. The report named the archive only. The cause has not been confirmed. Keep blocked downloads quarantined and leave Windows security settings enabled.

- The app no longer includes a Windows launcher, updater, Python helper or build tools. Phone scanning is available as a separate optional download.
- The optional updater uses a plain script subject to Windows policy. It accepts the new browser package format only, backs up the previous page and replaces only the HTML file. It never updates itself or installs commands from an app download.
- The 1.4.0 updater is retired. For manual updates and separate downloads, see the [current instructions](README.md#download-and-open).

## 1.4.0 - December 18, 2026 (superseded)

The original optional update prompt introduced **Update now**, **Later** and backup support. It used a single-file updater that is no longer distributed. Follow the 1.4.1 instructions above.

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

### Update on Windows

[Download Folio-Windows.zip](https://github.com/bl4ck0uc4st/Folio-Windows/raw/refs/heads/main/dist/Folio-Windows.zip), choose **Extract All** into a new folder, and open **Start-Folio.cmd**. PDF processing stays on your PC.

[Validation results and test environment](CHECKS.txt)
