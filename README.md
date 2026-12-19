# Offline Document Studio

A privacy-first, 100% browser-based Progressive Web App (PWA) for converting, editing, signing, comparing, scanning, and managing PDF, Office, and image documents locally on your device.

**Zero server uploads. Zero external APIs. Works offline.**

## Tools & Features Included (21 Tools)

### Convert
1. **Image to PDF** — Combine JPG, PNG, and WEBP images into PDF with EXIF orientation handling, configurable page size, orientation, margins, and image fit.
2. **PDF to Word** — Extract text, headings, paragraphs, bullet lists, and embedded images from text-based PDFs into an editable `.docx` file.
3. **Word to PDF** — Convert sanitized `.docx` HTML content into paginated A4 PDF pages with selectable vector text, tables, lists, images, and Tamil script support.
4. **PDF to Excel** — Extract tables and structured rows from PDF documents into `.xlsx` workbooks and formula-safe `.csv` exports.
5. **Excel to PDF** — Parse `.xlsx` and `.csv` spreadsheets into clean tables and export paginated landscape or portrait PDFs.
6. **PowerPoint to PDF** — Extract text and slide structure from `.pptx` presentations into previewable HTML and widescreen PDFs.
7. **PDF to Image** — Export selected or all PDF pages as PNG or JPG images individually or bundled as a ZIP archive.
8. **OCR (Text Recognition)** — Recognize English and Tamil text from scanned PDFs and images offline via bundled Tesseract WebAssembly and traineddata assets, with editable text export (TXT, DOCX, searchable PDF).

### Organize & Compress
9. **Merge PDF** — Combine multiple PDF files in custom order into a single document with cancellation support.
10. **Split PDF** — Split a PDF by custom page ranges, individual pages, or selected pages with ZIP bundle download.
11. **Rotate PDF** — Rotate all or selected pages by 90°, 180°, or 270°.
12. **Remove PDF Pages** — Visually pick pages or enter ranges to remove unwanted pages.
13. **Extract PDF Pages** — Extract selected pages or ranges into a new PDF document.
14. **Compress PDF** — Lossless metadata/stream cleanup (default) or calibrated JPEG raster downsampling.
15. **Compress Image** — Re-encode JPG, PNG, and WEBP images locally with quality, dimension caps, and ZIP download.

### Security & Utilities
16. **Sign PDF** — Place drawn, typed, or PNG/JPG visual signatures onto any PDF page (visual placement, not cryptographic PKI certificates).
17. **Watermark PDF** — Stamp diagonal or tiled text watermarks across PDF pages with opacity, font size, rotation, and color options.
18. **PDF Metadata Editor** — Inspect, edit, or scrub PDF document metadata fields cleanly.
19. **Compare PDFs** — Diff text changes across two PDF documents page-by-page and export JSON diff reports.
20. **Document Scanner** — Capture from webcam or import photos, apply grayscale/B&W filters, and export multi-page PDFs.
21. **QR & Barcode Generator** — Generate QR codes and 1D barcodes offline and export as PNG, SVG, or PDF.

### Workspace Modules
- **My Documents Vault** — Offline IndexedDB storage with folders, search, favorites, recycle bin, bulk ZIP export, and optional Web Crypto AES-GCM-256 encryption.
- **Local History** — Searchable metadata-only log of conversions (never storing file contents).
- **Security & Privacy Center** — Configurable upload/archive size limits, tracked Object URL memory cleanup, key shredding, and non-content security event logs.
- **Settings** — English and Tamil (`தமிழ்`) languages, Light/Dark/System themes, preference reset, and full offline cache reset.

## Privacy & Offline Architecture

- **Local Browser Processing**: All conversions run strictly in your browser using client-side JavaScript, WebAssembly (`tesseract.js`), Web Workers (`pdfjs-dist`), HTML5 Canvas, Web Crypto, IndexedDB, and `localStorage`.
- **Offline Ready (PWA)**: Built with `vite-plugin-pwa` and Workbox precaching for fonts (`DM Sans`, `Plus Jakarta Sans`, `Noto Sans Tamil`, `JetBrains Mono`), PDF standard fonts, `pdf.worker`, and Tesseract `.wasm` + `eng`/`tam` `.traineddata.gz` files.
- **Upload & HTML Security**: Enforces magic-byte signatures, MIME/extension validation, Office ZIP-container expansion limits, production Content Security Policy headers, formula-safe CSV escaping, and `DOMPurify` HTML sanitization.

## Known Client-Side Limitations

- **Encrypted / Password-Protected PDFs**: Viewer previews support password unlock in memory, whereas structural PDF editors (`Merge`, `Split`, `Rotate`, `Remove`, `Extract`, `Compress`, `Sign`, `Watermark`, `Metadata`) require unencrypted PDFs because `pdf-lib` cannot modify AES/RC4-encrypted documents.
- **PDF Signatures**: Adds visual drawn, typed, or image signatures onto PDF pages rather than cryptographic PKI digital certificates.
- **Scanned / Image-Only PDFs**: Use **OCR** rather than **PDF to Word** or **PDF to Excel** when a PDF has no selectable embedded text layer.
- **Large Documents**: Processing memory is bounded by browser tab RAM; configurable file-size and batch limits are managed in the **Security** view.

## Tech Stack

- React 19 + TypeScript + Vite 8 + Tailwind CSS v4
- `pdf-lib` & `pdfjs-dist` (PDF editing and rendering)
- `jspdf` & `html2canvas` (PDF generation)
- `mammoth` & `docx` (Word reading and writing)
- `tesseract.js` + `@tesseract.js-data/eng` + `@tesseract.js-data/tam` (Offline OCR)
- `qrcode` & `jsbarcode` (QR and barcode graphics)
- `dompurify` (HTML sanitization)
- `jszip` (Multi-file ZIP and OOXML parsing)
- `vitest` & `jsdom` (Unit and component interaction testing)

## Local Development

Uses **Bun** as the single package manager (`bun.lock`).

```bash
bun install --frozen-lockfile
bun run dev
```

### Scripts

- `bun run dev` — Start local development server on port `3000`
- `bun run lint` — Run TypeScript type checking (`tsc --noEmit`)
- `bun run test` — Run unit and component tests (`vitest run`)
- `bun run build` — Build production bundle and PWA Service Worker into `dist/`
- `bun run preview` — Preview the production build locally

## Browser Support

Modern Chromium (Chrome, Edge, Brave), Firefox, and Safari browsers supporting Web Workers, IndexedDB, Web Crypto, `createImageBitmap`, and HTML5 Canvas. Camera scanning requires browser webcam permission (`getUserMedia`).
