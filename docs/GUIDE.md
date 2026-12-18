# Folio Windows guide

[Download and open](../README.md#download-and-open) · [Privacy](../README.md#privacy) · [Update notes](../CHANGELOG.md)

## Glacier

Choose **Light** or **Dark** at the bottom of the sidebar. In a narrow window use the sun or moon at the top. Both themes leave the original colours in your document alone. Use the profile icon to change your greeting. Clear the display name to return to the name supplied by the optional Windows launcher.

**Open files** or drop a file on the home screen. One PDF goes to Reader. Several PDFs, or PDFs with images, go to Merge. Photos and supported Office files open in their converters. To edit or sign, select the tool first. Use a star to save a favorite. **Recent** remembers which tools you used, not the files you opened.

## Protect PDF

- **Lock PDF** saves an AES-256 encrypted copy with a new password. Keep the password somewhere safe. Folio cannot recover it.
- **Unlock PDF** opens the protected original in Reader for this session. Closing the tab ends the session. The file still requires its password.
- **Remove PDF Password** saves a new copy. Enter the current password and choose **Save without password**. For `Invoice.pdf`, open `Invoice (no password).pdf` from your downloads. Anyone with the copy can read it. Keep the original if you need the protected version. If the original opens but restricts editing, use the owner password. Rewriting a digitally signed PDF can invalidate its certificate signature.

## PDF Reader and editing

Reader can preview supported Adobe XFA forms, including the tested five-page IMM 5257 E. This preview cannot run form scripts, validate forms or generate barcodes. For those tasks, use the original PDF in desktop Acrobat Reader.

## Edit existing text

Choose **Edit PDF → Edit text**. Click the box around the colour or style you want to change. Type the replacement and press **Esc** to finish. Clear the box to delete those words. Use **Ctrl+Z** to undo. Leaving text unchanged adds no undo step.

[![The gold word ticket changes to pass on a striped gradient. The transparent italic subtitle, outlined heading and slanted blue text also retain their styles.](screenshots/styled-text.png)](screenshots/styled-text.png)

The example shows the original PDF and the saved result. Folio reads each letter's colour, font, size, slant, outline, opacity and spacing. If an embedded font lacks a new character, only the missing characters use a compatible font when possible. Long replacements can narrow to fit before the next style or the edge of the page. Neighbouring text stays in place.

For supported horizontal text, Folio removes the original letters from the page content and keeps the background intact. If it cannot match the PDF's underlying text safely, it restores a small image of the background and places the replacement on top. In that case original words may remain searchable. Use **Redact** to remove private information. Scans, text converted to artwork, and some custom fonts or effects may not be editable or may look different.

| Light editor | Dark editor |
| --- | --- |
| [![Edit PDF in light mode](screenshots/light-editor.png)](screenshots/light-editor.png) | [![Edit PDF in dark mode](screenshots/dark-editor.png)](screenshots/dark-editor.png) |

## Watermark and compress

- **Watermark PDF** previews text or a PNG/JPG logo. Adjust size, opacity, angle and placement. Leave Pages blank for the whole file or enter a range like `1, 3-5`.
- **Compress PDF** compares actual file sizes and saves only smaller copies. **Lossless** optimizes internal PDF data. **Light**, **Balanced** and **Strong** also try image compression. **Flatten pages** adds a candidate that turns pages into images and loses selectable text, links and fields. This option starts off for each new file.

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

[PC scan screen](screenshots/scan-to-pdf.png) · [Phone screen](screenshots/phone-scanner.png). These show a closed test session. Use the QR code shown by your own PC.

## Optional updates

**The Glacier preview is a manual download.** Updates are paused during Windows review. With a reviewed release, use **Updates → Check for updates** or `Update-Folio.html`. No PowerShell is required. `Start-Folio.cmd` can check on startup. To skip this, open `Folio-Windows.html` directly or place an empty `Folio-Offline.txt` next to the launcher.

Save your work before an update. Select **Update now** and choose your extracted Folio folder, or choose **Later** to skip. The browser asks for folder access, verifies the downloaded page and saves the existing page in a `Folio-backup-…` folder before replacing only `Folio-Windows.html`. Use a fresh complete ZIP for new versions of the launcher, updater or scanner.

## Windows shortcuts

| Shortcut | Action |
| --- | --- |
| Ctrl+O | Open files from home or add files to the current tool |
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
