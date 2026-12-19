// @vitest-environment jsdom
import React, {act} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import JSZip from 'jszip';
import {PDFDocument} from 'pdf-lib';
import {afterEach, beforeAll, describe, expect, it, vi} from 'vitest';
import {ConfirmDialog} from '../components/ConfirmDialog';
import {FileUploadZone} from '../components/FileUploadZone';
import {QuickFileModal} from '../components/QuickFileModal';
import {SettingsView} from '../components/SettingsView';
import {PdfSignTool} from '../components/tools/PdfSignTool';
import {TRANSLATIONS} from '../i18n/translations';
import {parseSpreadsheetFile} from '../services/converters/excelToPdf';
import {extractPdfPages} from '../services/converters/extractPdfPages';
import {mergePdfFiles} from '../services/converters/mergePdf';
import {buildTextDocx, buildTextPdf} from '../services/converters/ocrService';
import {buildXlsxFromSheets} from '../services/converters/pdfToExcel';
import {removePdfPages} from '../services/converters/removePdfPages';
import {rotatePdfPages} from '../services/converters/rotatePdf';
import {splitPdfByGroups} from '../services/converters/splitPdf';
import {HistoryView} from '../components/HistoryView';
import {Sidebar} from '../components/Sidebar';
import {EncryptionUnavailableError, encryptPayloadStrict} from '../services/cryptoStore';
import {saveDocumentToVault} from '../services/documentVaultDb';
import {
  DEFAULT_SECURITY_POLICY,
  inspectZipContainerSafety,
  sanitizeFilename,
  sanitizeHtmlStrict,
  saveSecurityPolicy,
} from '../services/security';
import {downloadBlob} from '../utils/format';

// Enable React 19 act() test environment flag
(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

const SAMPLE_PNG_BYTES = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='),
  (c) => c.charCodeAt(0)
);

async function makePdf(name: string, pages = 1): Promise<File> {
  const doc = await PDFDocument.create();
  for (let i = 0; i < pages; i++) {
    const p = doc.addPage([400, 600]);
    p.drawText(`Page ${i + 1}`, {x: 40, y: 520, size: 14});
  }
  const bytes = await doc.save();
  return new File([bytes as unknown as BlobPart], name, {type: 'application/pdf'});
}

function renderInDom(element: React.ReactElement): {
  container: HTMLDivElement;
  unmount: () => Promise<void>;
} {
  const container = document.createElement('div');
  document.body.appendChild(container);
  let root: Root | null = null;
  act(() => {
    root = createRoot(container);
    root.render(element);
  });
  return {
    container,
    unmount: async () => {
      await act(async () => {
        root?.unmount();
      });
      container.remove();
    },
  };
}

beforeAll(() => {
  if (typeof URL.createObjectURL !== 'function') {
    URL.createObjectURL = vi.fn(() => `blob:unit/${Math.random().toString(36).slice(2)}`);
  }
  if (typeof URL.revokeObjectURL !== 'function') {
    URL.revokeObjectURL = vi.fn();
  }
  if (typeof window.matchMedia !== 'function') {
    window.matchMedia = vi.fn().mockImplementation(() => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  }
});

afterEach(() => {
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('download helper & converter bugfix regressions', () => {
  it('rejects empty blobs, triggers sequential downloads safely, and catches click failures', () => {
    expect(downloadBlob(new Blob([]), 'empty.pdf')).toBe(false);

    const clickMock = vi.fn();
    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = origCreateElement(tagName);
      if (tagName === 'a') {
        el.click = clickMock;
      }
      return el;
    });

    expect(downloadBlob(new Blob(['%PDF-1.7'], {type: 'application/pdf'}), '../evil<1>.pdf')).toBe(
      true
    );
    expect(downloadBlob(new Blob(['second'], {type: 'text/plain'}), 'second.txt')).toBe(true);
    expect(clickMock).toHaveBeenCalledTimes(2);

    clickMock.mockImplementationOnce(() => {
      throw new Error('Blocked');
    });
    expect(downloadBlob(new Blob(['third'], {type: 'text/plain'}), 'third.txt')).toBe(false);
  });

  it('resolves leading-slash /xl/worksheets/sheet1.xml targets cleanly in excelToPdf', async () => {
    const zip = new JSZip();
    zip.file(
      'xl/workbook.xml',
      `<workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
        <sheets><sheet name="Ledger" sheetId="1" r:id="rId1"/></sheets>
      </workbook>`
    );
    zip.file(
      'xl/_rels/workbook.xml.rels',
      `<Relationships><Relationship Id="rId1" Target="/xl/worksheets/sheet1.xml"/></Relationships>`
    );
    zip.file(
      'xl/worksheets/sheet1.xml',
      `<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Account Code</t></is></c></row></sheetData></worksheet>`
    );
    const bytes = await zip.generateAsync({type: 'uint8array'});
    const file = new File([bytes as unknown as BlobPart], 'ledger.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });

    const parsed = await parseSpreadsheetFile(file);
    expect(parsed.sheets).toHaveLength(1);
    expect(parsed.sheets[0].name).toBe('Ledger');
    expect(parsed.sheets[0].rows[0]).toEqual(['Account Code']);
  });

  it('keeps leading-zero strings like 00123 as inlineStr in generated XLSX', async () => {
    const xlsxBlob = await buildXlsxFromSheets([
      {sheetName: 'Codes', rows: [['Code', 'Amount'], ['00123', '420']]},
    ]);
    const zip = await JSZip.loadAsync(await xlsxBlob.arrayBuffer());
    const sheetXml = await zip.file('xl/worksheets/sheet1.xml')?.async('text');
    expect(sheetXml).toContain('<c r="A2" t="inlineStr"><is><t>00123</t></is></c>');
    expect(sheetXml).toContain('<c r="B2"><v>420</v></c>');
  });

  it('builds edited OCR PDF and DOCX exports from updated text', async () => {
    const edited = 'Edited OCR text verified offline.';
    const pdfBlob = await buildTextPdf(edited);
    expect(pdfBlob.size).toBeGreaterThan(200);
    const doc = await PDFDocument.load(await pdfBlob.arrayBuffer());
    expect(doc.getPageCount()).toBe(1);

    const docxBlob = await buildTextDocx(edited);
    const zip = await JSZip.loadAsync(await docxBlob.arrayBuffer());
    const xml = await zip.file('word/document.xml')?.async('text');
    expect(xml).toContain('Edited OCR text verified offline.');
  });

  it('honors AbortSignal across PDF organize converters', async () => {
    const pdf = await makePdf('sample.pdf', 2);
    const controller = new AbortController();
    controller.abort();

    await expect(mergePdfFiles([pdf, pdf], undefined, controller.signal)).rejects.toThrow(/cancel/i);
    await expect(
      splitPdfByGroups(pdf, [[1], [2]], undefined, controller.signal)
    ).rejects.toThrow(/cancel/i);
    await expect(rotatePdfPages(pdf, 90, 'all', controller.signal)).rejects.toThrow(/cancel/i);
    await expect(removePdfPages(pdf, [1], controller.signal)).rejects.toThrow(/cancel/i);
    await expect(extractPdfPages(pdf, [1], controller.signal)).rejects.toThrow(/cancel/i);
  });
});

describe('UI component interaction & guard tests', () => {
  it('handles ConfirmDialog confirm, cancel, and Escape key presses', async () => {
    const onCancel = vi.fn();
    const onConfirm = vi.fn();
    const view = renderInDom(
      <ConfirmDialog
        open
        message="Confirm deletion?"
        t={TRANSLATIONS.en}
        onCancel={onCancel}
        onConfirm={onConfirm}
      />
    );

    const buttons = Array.from(view.container.querySelectorAll('button'));
    expect(buttons).toHaveLength(2);

    await act(async () => {
      buttons[1].click();
    });
    expect(onConfirm).toHaveBeenCalledTimes(1);

    await act(async () => {
      buttons[0].click();
    });
    expect(onCancel).toHaveBeenCalledTimes(1);

    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
    });
    expect(onCancel).toHaveBeenCalledTimes(2);
    await view.unmount();
  });

  it('shows mixed-file error cleanly inside QuickFileModal when PDFs and images are mixed', async () => {
    const pdf = await makePdf('a.pdf');
    const png = new File([SAMPLE_PNG_BYTES], 'b.png', {type: 'image/png'});
    const onClose = vi.fn();
    const view = renderInDom(
      <QuickFileModal
        open
        files={[pdf, png]}
        t={TRANSLATIONS.en}
        onClose={onClose}
        onSelectTool={vi.fn()}
      />
    );

    expect(view.container.textContent).toContain(TRANSLATIONS.en.quickSelectMixedError);
    await view.unmount();
  });

  it('skips duplicate files on FileUploadZone and reports info', async () => {
    const pdf = await makePdf('dup.pdf');
    const onFilesAdded = vi.fn();
    const onInfo = vi.fn();
    const view = renderInDom(
      <FileUploadZone
        t={TRANSLATIONS.en}
        accept=".pdf,application/pdf"
        expectedKind="pdf"
        multiple
        files={[{id: '1', file: pdf}]}
        onFilesAdded={onFilesAdded}
        onRemoveFile={vi.fn()}
        supportedLabel="PDF"
        onValidationError={vi.fn()}
        onInfo={onInfo}
      />
    );

    const input = view.container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(input).not.toBeNull();

    await act(async () => {
      Object.defineProperty(input, 'files', {value: [pdf], configurable: true});
      input.dispatchEvent(new Event('change', {bubbles: true}));
      await new Promise((r) => setTimeout(r, 30));
    });

    expect(onFilesAdded).not.toHaveBeenCalled();
    expect(onInfo).toHaveBeenCalledWith(TRANSLATIONS.en.duplicateFileSkipped);
    await view.unmount();
  });

  it('renders visual-signature notice on PdfSignTool', async () => {
    const view = renderInDom(
      <PdfSignTool
        t={TRANSLATIONS.en}
        onRecordHistory={vi.fn(async () => {})}
        onNotify={vi.fn()}
      />
    );
    const pdf = await makePdf('contract.pdf');
    await act(async () => {
      await view.unmount();
    });
    const viewWithFile = renderInDom(
      <PdfSignTool
        t={TRANSLATIONS.en}
        initialFiles={[pdf]}
        onRecordHistory={vi.fn(async () => {})}
        onNotify={vi.fn()}
      />
    );
    expect(viewWithFile.container.textContent).toContain(TRANSLATIONS.en.signVisualOnlyNotice);
    await viewWithFile.unmount();
  });

  it('distinguishes clearing UI preferences from full offline cache reset in SettingsView', async () => {
    const onClearCachedData = vi.fn(async () => {});
    const onFullOfflineReset = vi.fn(async () => {});
    const view = renderInDom(
      <SettingsView
        t={TRANSLATIONS.en}
        theme="light"
        onThemeChange={vi.fn()}
        language="en"
        onLanguageChange={vi.fn()}
        historyCount={2}
        onClearHistory={vi.fn(async () => {})}
        onClearCachedData={onClearCachedData}
        onFullOfflineReset={onFullOfflineReset}
      />
    );

    const buttons = Array.from(view.container.querySelectorAll('button'));
    const clearPrefsBtn = buttons.find((b) =>
      b.textContent?.includes(TRANSLATIONS.en.settingsClearCacheBtn)
    );
    expect(clearPrefsBtn).toBeDefined();

    await act(async () => {
      clearPrefsBtn?.click();
    });
    expect(view.container.textContent).toContain(TRANSLATIONS.en.settingsClearCacheConfirm);

    const proceedBtn = Array.from(view.container.querySelectorAll('button')).find(
      (b) => b.textContent === TRANSLATIONS.en.confirmProceed
    );
    await act(async () => {
      proceedBtn?.click();
    });
    expect(onClearCachedData).toHaveBeenCalledTimes(1);
    expect(onFullOfflineReset).not.toHaveBeenCalled();

    const resetOfflineBtn = Array.from(view.container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(TRANSLATIONS.en.settingsFullResetBtn)
    );
    await act(async () => {
      resetOfflineBtn?.click();
    });
    expect(view.container.textContent).toContain(TRANSLATIONS.en.settingsFullResetConfirm);
    await view.unmount();
  });
});

describe('strict encryption, ZIP traversal/bomb, Tamil filenames, and i18n parity', () => {
  it('preserves Tamil Unicode filenames while stripping path traversal and reserved chars', () => {
    expect(sanitizeFilename('../../தமிழ்_ஆவணம்?.pdf')).toBe('தமிழ்_ஆவணம்_.pdf');
    expect(sanitizeFilename('..\\..\\evil<name>.docx')).toBe('evil_name_.docx');
  });

  it('rejects backslash traversal, drive-letter paths, and high compression ratio ZIP bombs', async () => {
    const badSlashZip = new JSZip();
    badSlashZip.file('..\\evil.txt', 'x');
    badSlashZip.file('word/document.xml', '<w:document/>');
    const badSlashBuf = await badSlashZip.generateAsync({type: 'arraybuffer'});
    expect((await inspectZipContainerSafety(badSlashBuf, 'docx')).ok).toBe(false);

    const badDriveZip = new JSZip();
    badDriveZip.file('C:/windows/system32/cmd.exe', 'x');
    badDriveZip.file('word/document.xml', '<w:document/>');
    const badDriveBuf = await badDriveZip.generateAsync({type: 'arraybuffer'});
    expect((await inspectZipContainerSafety(badDriveBuf, 'docx')).ok).toBe(false);

    // Highly compressible 2 MB repeated text mimics a zip bomb ratio > 100x
    const bombZip = new JSZip();
    bombZip.file('word/document.xml', 'A'.repeat(2 * 1024 * 1024));
    const bombBuf = await bombZip.generateAsync({
      type: 'arraybuffer',
      compression: 'DEFLATE',
      compressionOptions: {level: 9},
    });
    const bombCheck = await inspectZipContainerSafety(bombBuf, 'docx');
    expect(bombCheck.ok).toBe(false);
    expect(bombCheck.reason).toBe('zip_bomb');
  });

  it('strips formaction and xlink:href attributes in strict HTML sanitizer', () => {
    const res = sanitizeHtmlStrict(
      '<p>Safe</p><a href="https://example.org" formaction="javascript:alert(1)" xlink:href="javascript:alert(2)">Link</a>'
    );
    expect(res.html).not.toContain('formaction');
    expect(res.html).not.toContain('xlink:href');
    expect(res.html).not.toContain('javascript:');
  });

  it('fails closed in encryptPayloadStrict and saveDocumentToVault when encryption is enabled without Web Crypto/IndexedDB', async () => {
    saveSecurityPolicy({...DEFAULT_SECURITY_POLICY, encryptLocalRecords: true});
    const originalIndexedDb = globalThis.indexedDB;
    Object.defineProperty(globalThis, 'indexedDB', {
      value: undefined,
      configurable: true,
    });
    try {
      await expect(encryptPayloadStrict({secret: 'sample'})).rejects.toBeInstanceOf(
        EncryptionUnavailableError
      );
      const blob = new Blob(['%PDF-1.7'], {type: 'application/pdf'});
      await expect(
        saveDocumentToVault(blob, {name: 'secret.pdf', kind: 'pdf'})
      ).rejects.toBeInstanceOf(EncryptionUnavailableError);
    } finally {
      Object.defineProperty(globalThis, 'indexedDB', {
        value: originalIndexedDb,
        configurable: true,
      });
    }
  });

  it('maintains identical top-level and tool key parity between English and Tamil translations', () => {
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    const taKeys = Object.keys(TRANSLATIONS.ta).sort();
    expect(taKeys).toEqual(enKeys);

    const enToolIds = Object.keys(TRANSLATIONS.en.tools).sort();
    const taToolIds = Object.keys(TRANSLATIONS.ta.tools).sort();
    expect(taToolIds).toEqual(enToolIds);
  });

  it('supports filtering and export failure notification in HistoryView', async () => {
    const onNotify = vi.fn();
    const onDeleteRecord = vi.fn();
    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
      const el = origCreateElement(tagName);
      if (tagName === 'a') {
        el.click = () => {
          throw new Error('Blocked');
        };
      }
      return el;
    });

    const view = renderInDom(
      <HistoryView
        t={TRANSLATIONS.en}
        language="en"
        records={[
          {
            id: 'h1',
            timestamp: Date.now(),
            fileName: 'tamil_doc.pdf',
            outputFileName: 'தமிழ்_ஆவணம்.docx',
            toolId: 'pdf-to-word',
            conversionType: 'PDF to Word',
            inputSize: 1024,
            outputSize: 2048,
            status: 'success',
          },
        ]}
        onDeleteRecord={onDeleteRecord}
        onClearAll={vi.fn()}
        onOpenTools={vi.fn()}
        onNotify={onNotify}
      />
    );

    expect(view.container.textContent).toContain('தமிழ்_ஆவணம்.docx');
    const exportBtn = Array.from(view.container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(TRANSLATIONS.en.historyExportJson)
    );
    expect(exportBtn).toBeDefined();
    await act(async () => {
      exportBtn?.click();
    });
    expect(onNotify).toHaveBeenCalledWith('error', TRANSLATIONS.en.downloadFailedError);

    const deleteBtn = view.container.querySelector(
      `button[aria-label="${TRANSLATIONS.en.historyDeleteRecord}"]`
    ) as HTMLButtonElement | null;
    expect(deleteBtn).not.toBeNull();
    await act(async () => {
      deleteBtn?.click();
    });
    expect(onDeleteRecord).toHaveBeenCalledWith('h1');
    await view.unmount();
  });

  it('renders the official brand logo inside Sidebar and navigates cleanly', async () => {
    const onNavigate = vi.fn();
    const view = renderInDom(
      <Sidebar
        t={TRANSLATIONS.en}
        activeView="dashboard"
        activeCategory="all"
        vaultCount={3}
        historyCount={4}
        securityEventCount={1}
        mobileOpen={false}
        onCloseMobile={vi.fn()}
        onNavigate={onNavigate}
        onSelectCategory={vi.fn()}
      />
    );

    const logo = view.container.querySelector('img[src="/assets/aistudio/image_1eddb680.png"]');
    expect(logo).not.toBeNull();

    const docsBtn = Array.from(view.container.querySelectorAll('button')).find((b) =>
      b.textContent?.includes(TRANSLATIONS.en.navDocuments)
    );
    expect(docsBtn).toBeDefined();
    await act(async () => {
      docsBtn?.click();
    });
    expect(onNavigate).toHaveBeenCalledWith('documents');
    await view.unmount();
  });
});
