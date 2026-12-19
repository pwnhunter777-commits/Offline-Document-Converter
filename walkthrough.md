# Security Summary

**Reviewed Files**: 56
**Issues Resolved**: 8

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Unsanitized Document HTML | `src/services/security.ts` | 337 | HTML extracted from Word, Excel, and PowerPoint files could contain active scripts, event handlers, or unsafe link attributes (`formaction`, `xlink:href`) before preview or PDF export. | High | Fixed | Routed all Word, Excel, and PowerPoint HTML previews and PDF export HTML through `sanitizeHtmlStrict` (DOMPurify 3.5.1 with forbidden tags/attributes including `formaction` and `xlink:href`, plus a strict `http`/`https`/`mailto`/`data:image/*;base64` URI allowlist). |
| OOXML Path & Zip-Bomb Bypass | `src/services/security.ts` | 195 | Maliciously compressed `.docx`, `.xlsx`, and `.pptx` archives with backslash/drive-letter paths, high compression ratios, or mismatched extensions could exhaust browser memory or bypass extension-only checks. | High | Fixed | Enforced magic-byte file signature verification, extension/MIME matching, configurable size/batch caps, and `inspectZipContainerSafety` blocking backslash/drive-letter traversal, entry-count overflow, expanded-size overflow, and compression ratios above `100:1` on payloads over 1 MB. |
| Silent Unencrypted Vault & History Fallback | `src/services/cryptoStore.ts` | 91 | When encryption was enabled but Web Crypto or IndexedDB keystore was unavailable, vault and history writes silently fell back to storing unencrypted records. | High | Fixed | Added `EncryptionUnavailableError` and `encryptPayloadStrict`, updated `documentVaultDb.ts` and `historyDb.ts` to fail closed without writing plaintext, verified SHA-256 integrity on vault reads, closed IndexedDB connections inside `finally` blocks, and surfaced localized EN/TA errors in the UI. |
| Sheet Relationship Target Doubling | `src/services/converters/excelToPdf.ts` | 164 | Leading-slash relationship targets inside `.xlsx` archives resolved incorrectly during workbook parsing. | Low | Fixed | Normalized relationship target paths by stripping leading slashes and redundant `xl/` prefixes before resolving worksheet XML entries. |
| Unauthenticated Vault Record Exposure | `src/services/cryptoStore.ts` | 62 | Document records and local conversion history stored in IndexedDB needed protection from casual plain-text inspection on shared devices. | Medium | Fixed | Protected IndexedDB document blobs, metadata, and history payloads with Web Crypto AES-GCM-256 using a non-extractable device key and in-memory-only PDF passwords. |
| Formula Injection in CSV Exports | `src/services/converters/pdfToExcel.ts` | 91 | Extracted table cells starting with `=`, `+`, `-`, `@`, tab, or carriage return could execute formulas when opened in spreadsheet software. | Medium | Fixed | Escaped formula-triggering prefixes cleanly for CSV downloads and kept numeric detection strict so leading-zero codes remain text strings. |
| Missing Production Content Security Policy | `vite.config.ts` | 13 | Built static assets needed a declarative browser boundary blocking remote origins and arbitrary inline scripts. | Medium | Fixed | Injected a production `<meta http-equiv="Content-Security-Policy">` limiting scripts, styles, workers, images, fonts, and network connections to `'self'`, `data:`, and `blob:`. |
| Package Manager & CI Mismatch | `.github/workflows/ci.yml` | 16 | Repository used `bun.lock` with no `package-lock.json` while CI ran `npm ci` with npm caching. | Medium | Fixed | Standardized CI and `README.md` commands strictly on Bun (`oven-sh/setup-bun@v2`, `bun install --frozen-lockfile`, `bun run lint`, `bun run test`, `bun run build`). |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Upload & Vault Import Validation | `src/services/security.ts` | Every file upload, hero quick-select, and Vault import runs through `validateFileSecurity` (magic-byte header inspection, MIME/extension checks, and archive expansion caps). |
| HTML Preview Sanitization | `src/services/security.ts` | `sanitizeHtmlStrict` strips `script`, `iframe`, `object`, `embed`, inline `on*` event attributes, and unsafe URI schemes (`javascript:`, non-image `data:`) before rendering or PDF rendering. |
| Filename Sanitization & Download Safety | `src/utils/format.ts` | `downloadBlob` validates non-empty blobs, strips control characters and path traversal segments via `sanitizeFilename`, catches DOM click errors, and delays object-URL revocation cleanly. |
| Password Privacy | `src/services/pdfEngine.ts` | PDF unlock passwords exist only in short-lived memory for active viewer rendering and are never stored in IndexedDB, `localStorage`, or logs. |
| Build Dependency Audit | `bun.lock` | `bun audit` found zero vulnerable runtime browser dependencies; 8 reported advisories (`cross-spawn`, `glob`, `minimatch`, `terser`) exist only in build-time PWA/bundler tooling (`vite-plugin-pwa`, `vite`) outside client bundles. |

---

## PoC Verification

### Unsafe HTML Payload in Imported Office Documents

#### Summary
| Field | Value |
|---|---|
| Issue Type | Cross-Site Scripting via Imported Document Preview |
| Impact | High |
| Affected File | `src/services/security.ts:337` |
| Test Scenario | `<img src=x onerror=alert(1)><script>alert(1)</script><a href="javascript:alert(1)">Click</a>` embedded inside a `.docx`, `.xlsx`, or `.pptx` conversion preview |

#### How It Was Fixed
Every HTML fragment produced by Word, Excel, and PowerPoint converters passes through `sanitizeHtmlStrict` in `src/services/security.ts` before it reaches `dangerouslySetInnerHTML` or `html2canvas` PDF rendering, removing executable elements, inline event attributes, and disallowed URI schemes.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Converted document HTML enters `sanitizeWordHtml` (`src/services/converters/wordToPdf.ts:11`), `parseExcelWorkbook` (`src/services/converters/excelToPdf.ts:211`), or `parsePowerPointDeck` (`src/services/converters/pptxToPdf.ts:126`) | Raw HTML routed to sanitizer |
| 2 | `sanitizeHtmlStrict` (`src/services/security.ts:364`) invokes `DOMPurify.sanitize` with `FORBID_TAGS` (`script`, `iframe`, `object`, `embed`, `form`, `input`, `meta`, `link`), `FORBID_ATTR` (`onerror`, `onload`, `onclick`, etc.), and `ALLOWED_URI_REGEXP` | `<script>`, `onerror`, and `javascript:` `href` are stripped cleanly |
| 3 | Rendered preview (`WordToPdfTool.tsx:161`) and PDF renderer (`wordToPdf.ts:405`) receive only sanitized markup | **Handled Safely** |

#### Conclusion
**Fix Verified** - Malicious scripts, inline event handlers, and unsafe link schemes inside uploaded documents cannot execute in preview panes or during HTML-to-PDF conversion.

---

### Spoofed File Extensions & Compressed Container Bombs

#### Summary
| Field | Value |
|---|---|
| Issue Type | File Type Spoofing & Archive Resource Exhaustion |
| Impact | High |
| Affected File | `src/services/security.ts:240` |
| Test Scenario | An HTML payload renamed to `report.pdf` or a crafted `.docx`/`.xlsx`/`.pptx` archive exceeding entry count or uncompressed expansion limits |

#### How It Was Fixed
All upload entry points call `validateFileSecurity` (`src/services/security.ts:240`), which checks byte-level file headers, validates MIME/extension agreement, rejects oversized files, and runs `inspectZipContainerSafety` on Office archives before parsers expand entries.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | User drops or picks a file in `FileUploadZone.tsx`, `QuickFileModal.tsx`, `DocScannerTool.tsx`, `PdfCompareTool.tsx`, or `DocumentsView.tsx` | File enters `validateFileSecurity` |
| 2 | `verifyFileSignature` reads leading magic bytes and rejects text/HTML disguised as `.pdf`, while `inspectZipContainerSafety` checks entry counts, uncompressed size totals, and compression ratios for Office archives | Spoofed or oversized container rejected with a typed reason |
| 3 | Non-content security event logged without file bytes and user shown a localized validation error | **Handled Safely** |

#### Conclusion
**Fix Verified** - Disguised files, backslash/drive-letter archive paths, and oversized or extreme-ratio compressed Office archives are blocked at the upload boundary before conversion parsers process them.

---

### Silent Unencrypted Storage Fallback When Encryption Is Enabled

#### Summary
| Field | Value |
|---|---|
| Issue Type | Fail-Open Local Encryption Fallback |
| Impact | High |
| Affected File | `src/services/cryptoStore.ts`, `src/services/documentVaultDb.ts`, `src/services/historyDb.ts` |
| Test Scenario | Saving a document to the Vault or calling `encryptPayloadStrict` while `encryptLocalRecords` is enabled and IndexedDB/Web Crypto key storage is unavailable |

#### How It Was Fixed
Added `EncryptionUnavailableError` and `encryptPayloadStrict` so vault blobs, folders, document metadata, and history records never silently fall back to plaintext storage when encryption is enabled. On read, `getVaultDocumentFile` also checks the decrypted bytes against the stored SHA-256 digest and rejects mismatched data while logging a non-content event.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Caller invokes `saveDocumentToVault` or `addHistoryRecord` while `policy.encryptLocalRecords` is `true` | Strict encryption path selected |
| 2 | `getDeviceCryptoKey()` returns `null` when Web Crypto or IndexedDB keystore cannot provide a key | `EncryptionUnavailableError` thrown instead of writing plaintext |
| 3 | `App.tsx` and `DocumentsView.tsx` catch `EncryptionUnavailableError` and show a localized warning; `historyDb.ts` skips persistence without blocking downloads | **Handled Safely** |

#### Conclusion
**Fix Verified** - Local vault and history storage fail closed when encryption is enabled and unavailable, preventing silent unencrypted persistence.
