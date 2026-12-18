# Folio Windows update notes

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
