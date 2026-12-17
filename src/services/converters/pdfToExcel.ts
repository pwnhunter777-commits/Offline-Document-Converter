import JSZip from 'jszip';
import {destroyPdfDocument, loadPdfDocument, yieldToMainThread} from '../pdfEngine';

export interface ExtractedSheetPage {
  sheetName: string;
  rows: string[][];
}

export interface PdfToExcelResult {
  xlsxBlob: Blob;
  csvBlob: Blob;
  sheets: ExtractedSheetPage[];
  totalRows: number;
  pageCount: number;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function columnLetter(colIndex: number): string {
  let n = colIndex + 1;
  let col = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    col = String.fromCharCode(65 + rem) + col;
    n = Math.floor((n - 1) / 26);
  }
  return col;
}

function escapeCsvCell(value: string): string {
  // Prefix formula triggers on CSV export to neutralize spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildXlsxFromSheets(sheets: ExtractedSheetPage[]): Promise<Blob> {
  const zip = new JSZip();
  const safeSheets = sheets.length > 0 ? sheets : [{sheetName: 'Page 1', rows: [['']]}];

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
  ${safeSheets
    .map(
      (_, i) =>
        `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
    )
    .join('\n  ')}
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
  );

  zip.file(
    'xl/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>
  <fills count="1"><fill><patternFill patternType="none"/></fill></fills>
  <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs>
</styleSheet>`
  );

  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    ${safeSheets
      .map(
        (s, i) =>
          `<sheet name="${escapeXml(s.sheetName.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
      )
      .join('\n    ')}
  </sheets>
</workbook>`
  );

  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${safeSheets
    .map(
      (_, i) =>
        `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
    )
    .join('\n  ')}
  <Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );

  safeSheets.forEach((sheet, idx) => {
    const rowsXml = sheet.rows
      .map((row, rIdx) => {
        const rowNum = rIdx + 1;
        const cellsXml = row
          .map((cell, cIdx) => {
            const ref = `${columnLetter(cIdx)}${rowNum}`;
            const trimmed = cell.trim();
            const asNum =
              trimmed !== '' && /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(trimmed) ? Number(trimmed) : NaN;
            if (!Number.isNaN(asNum) && Number.isFinite(asNum)) {
              return `<c r="${ref}"><v>${asNum}</v></c>`;
            }
            const safeVal = /^[=+\-@]/.test(cell) ? `'${cell}` : cell;
            return `<c r="${ref}" t="inlineStr"><is><t>${escapeXml(safeVal)}</t></is></c>`;
          })
          .join('');
        return `<row r="${rowNum}">${cellsXml}</row>`;
      })
      .join('');

    zip.file(
      `xl/worksheets/sheet${idx + 1}.xml`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>${rowsXml}</sheetData>
</worksheet>`
    );
  });

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}

export async function convertPdfToExcel(
  file: File,
  onProgress?: (current: number, total: number) => void,
  password?: string,
  signal?: AbortSignal
): Promise<PdfToExcelResult> {
  const buffer = await file.arrayBuffer();
  const pdfDoc = await loadPdfDocument(buffer, password);
  const total = pdfDoc.numPages;
  const sheets: ExtractedSheetPage[] = [];
  let totalRows = 0;

  try {
    for (let p = 1; p <= total; p++) {
      if (signal?.aborted) {
        throw new DOMException('Operation cancelled', 'AbortError');
      }

      const page = await pdfDoc.getPage(p);
      const textContent = await page.getTextContent();

      interface CellToken {
        text: string;
        x: number;
        y: number;
        width: number;
        fontSize: number;
      }

      const tokens: CellToken[] = [];
      for (const item of textContent.items) {
        if (!('str' in item)) continue;
        const text = item.str.trim();
        if (!text) continue;
        const tr = item.transform;
        const fontSize = Math.max(6, Math.hypot(tr[0], tr[1]) || Math.abs(tr[3]) || 10);
        tokens.push({
          text,
          x: tr[4],
          y: tr[5],
          width: typeof item.width === 'number' ? item.width : text.length * fontSize * 0.5,
          fontSize,
        });
      }

      // Cluster into visual rows by Y coordinate
      tokens.sort((a, b) => b.y - a.y);
      const rowBands: Array<{y: number; maxFont: number; items: CellToken[]}> = [];
      for (const tok of tokens) {
        const last = rowBands[rowBands.length - 1];
        if (last && Math.abs(last.y - tok.y) <= Math.max(last.maxFont, tok.fontSize) * 0.5) {
          last.items.push(tok);
          last.maxFont = Math.max(last.maxFont, tok.fontSize);
        } else {
          rowBands.push({y: tok.y, maxFont: tok.fontSize, items: [tok]});
        }
      }

      const rows: string[][] = [];
      for (const band of rowBands) {
        band.items.sort((a, b) => a.x - b.x);
        const cells: string[] = [];
        let currentCell = '';
        let prevEndX: number | null = null;

        for (const item of band.items) {
          if (!currentCell) {
            currentCell = item.text;
          } else {
            const gap = prevEndX !== null ? item.x - prevEndX : 0;
            // Column split threshold: large horizontal gap starts a new spreadsheet column
            if (gap > Math.max(14, item.fontSize * 1.4)) {
              cells.push(currentCell.trim());
              currentCell = item.text;
            } else {
              currentCell += (gap > item.fontSize * 0.14 ? ' ' : '') + item.text;
            }
          }
          prevEndX = item.x + item.width;
        }
        if (currentCell.trim()) {
          cells.push(currentCell.trim());
        }
        if (cells.length > 0) {
          rows.push(cells);
        }
      }

      page.cleanup();
      totalRows += rows.length;
      sheets.push({
        sheetName: `Page ${p}`,
        rows: rows.length > 0 ? rows : [['(No selectable text found on this page)']],
      });
      onProgress?.(p, total);
      await yieldToMainThread();
    }

    const xlsxBlob = await buildXlsxFromSheets(sheets);
    const csvLines: string[] = [];
    for (const s of sheets) {
      if (sheets.length > 1) {
        csvLines.push(escapeCsvCell(`--- ${s.sheetName} ---`));
      }
      for (const row of s.rows) {
        csvLines.push(row.map(escapeCsvCell).join(','));
      }
    }
    const csvBlob = new Blob([csvLines.join('\r\n')], {type: 'text/csv;charset=utf-8'});

    return {
      xlsxBlob,
      csvBlob,
      sheets,
      totalRows,
      pageCount: total,
    };
  } finally {
    await destroyPdfDocument(pdfDoc);
  }
}
