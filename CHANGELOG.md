# Folio Windows update notes

[Current download](README.md#download-and-open) · [User guide](docs/GUIDE.md) · [Checks and SHA-256](CHECKS.txt)

## 1.5.0 — Glacier · December 18, 2026 (Windows preview)

- **One layout, two themes.** The folded F logo and mountain scene now appear with a daylight palette or a night sky and bright mint accents. Change themes while a file is open. Folio remembers the choice on this PC.
- **Get to a file faster.** Drop one PDF to read, several to merge, or photos and supported Office files to convert. Pin favorite tools, switch between grid and list, or use Ctrl+K to search. Recent lists tools only.
- **Protect PDF has three actions.** Lock PDF encrypts a new copy. Unlock PDF now opens Reader for this session. To keep a copy without a password, choose **Remove PDF Password**, enter the current password, then choose **Save without password**. This action is also available from Reader when viewing an encrypted file. The original stays protected.
- **One Windows download.** The complete ZIP contains the PDF app, browser updater, launcher and optional scanner. Both packages contain the same Glacier page. The smaller package is reserved for older updaters. An earlier Defender report remains unresolved; automatic updates are paused for this preview.

## 1.4.2 - December 18, 2026 (Windows test build)

- **Updater fix:** PowerShell is no longer required. Open **Update-Folio.html** in Edge or Chrome, or use **Updates → Check for updates** in Folio. If the previous launcher showed “running scripts is disabled,” extract this entire ZIP into a **new folder**. Leave Windows settings unchanged.
- The Folio logo opens the project on GitHub. **Made by Vraj Patel** links to the creator’s profile. **Download again** opens the complete ZIP page.
- The browser updater asks for your Folio folder only after you choose **Update now**. It verifies the page and backs up the prior version before replacing it.
- One complete ZIP includes the offline app, PC name launcher, updater and QR phone scanner. Phone scanning needs Python 3.8 or newer on the PC.
- Existing updaters still download only the page package and never install scripts. Upgrading only the HTML does not add missing helpers.
- The ZIP now shows the release date in Windows Explorer.
- A reported Defender detection identified `Folio-Windows.html` inside an earlier ZIP. Packaging does not resolve that alert. A Windows scan and review are pending.

## 1.4.1 - December 18, 2026

The browser package included the offline app page and three text files. Keep blocked downloads quarantined and leave Windows security settings enabled.

- That browser package did not include the launcher, updater or Python helper. Phone scanning was a separate optional download.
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

## 1.3 - PDF tools

- **Lock PDF** and **Unlock PDF** add AES-256 password protection or remove it with the required password.
- **Watermark PDF** adds text or a logo to all pages or a selected range, with a preview.
- **PDF Reader** previews supported Adobe XFA forms, including the tested five-page IRCC IMM 5257 E form. XFA viewing is read-only. Use desktop Acrobat Reader for validation, barcodes and submission.
- **Compress PDF** compares actual file sizes and saves only smaller copies. Page flattening is optional.

## 1.2.0 - October 27, 2026

A local Windows helper pairs with a phone by QR code. Photos appear on the PC in capture order, ready to review, reorder and export.

## 1.1.0 - October 18, 2026

The launcher supplies the PC name locally. Greetings follow the computer clock and can use a custom name. Editing started matching the original text’s font, size, colour and baseline.

## 1.0 - October 18, 2026

The first Windows edition bundled local PDF tools in a portable HTML page for Edge and Chrome.
