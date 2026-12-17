import {jsPDF} from 'jspdf';
import {yieldToMainThread} from '../pdfEngine';
import {inspectZipContainerSafety, sanitizeHtmlStrict} from '../security';

export interface ParsedSheet {
  name: string;
  rows: string[][];
}

export interface ExcelPreviewResult {
  sheets: ParsedSheet[];
  previewHtml: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function colRefToIndex(ref: string): number {
  const letters = ref.replace(/[^A-Z]/gi, '').toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, col - 1);
}

export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const ch = csvText[i];
    const next = csvText[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        current += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(current);
      current = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(current);
      rows.push(row);
      row = [];
      current = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(current);
      rows.push(row);
      row = [];
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.length > 0 || row.length > 0) {
    row.push(current);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

export async function parseSpreadsheetFile(file: File): Promise<ExcelPreviewResult> {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  let sheets: ParsedSheet[] = [];

  if (ext === 'csv') {
    const text = await file.text();
    const rows = parseCsvRows(text);
    sheets = [{name: 'Sheet 1', rows: rows.length > 0 ? rows : [['']]}];
  } else {
    const buffer = await file.arrayBuffer();
    const safeZip = await inspectZipContainerSafety(buffer, 'xlsx');
    if (!safeZip.ok || !safeZip.zip) {
      throw new Error('Invalid or unsafe XLSX spreadsheet archive.');
    }
    const zip = safeZip.zip;
    const parser = new DOMParser();

    // Parse shared strings
    const sharedStrings: string[] = [];
    const ssXml = await zip.file('xl/sharedStrings.xml')?.async('text');
    if (ssXml) {
      const ssDoc = parser.parseFromString(ssXml, 'application/xml');
      const siNodes = ssDoc.getElementsByTagName('si');
      for (let i = 0; i < siNodes.length; i++) {
        const tNodes = siNodes[i].getElementsByTagName('t');
        let joined = '';
        for (let j = 0; j < tNodes.length; j++) {
          joined += tNodes[j].textContent ?? '';
        }
        sharedStrings.push(joined);
      }
    }

    // Parse workbook sheet ordering and rels
    const wbXml = await zip.file('xl/workbook.xml')?.async('text');
    const relsXml = await zip.file('xl/_rels/workbook.xml.rels')?.async('text');
    const relMap = new Map<string, string>();
    if (relsXml) {
      const relDoc = parser.parseFromString(relsXml, 'application/xml');
      const relNodes = relDoc.getElementsByTagName('Relationship');
      for (let i = 0; i < relNodes.length; i++) {
        const id = relNodes[i].getAttribute('Id');
        const target = relNodes[i].getAttribute('Target');
        if (id && target) {
          const cleanTarget = target.replace(/^\/+/, '').replace(/^\.\.\//, '');
          relMap.set(id, cleanTarget.startsWith('xl/') ? cleanTarget : `xl/${cleanTarget}`);
        }
      }
    }

    const sheetEntries: Array<{name: string; path: string}> = [];
    if (wbXml) {
      const wbDoc = parser.parseFromString(wbXml, 'application/xml');
      const sheetNodes = wbDoc.getElementsByTagName('sheet');
      for (let i = 0; i < sheetNodes.length; i++) {
        const name = sheetNodes[i].getAttribute('name') || `Sheet ${i + 1}`;
        const rId =
          sheetNodes[i].getAttribute('r:id') ||
          sheetNodes[i].getAttributeNS(
            'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
            'id'
          );
        const path = (rId && relMap.get(rId)) || `xl/worksheets/sheet${i + 1}.xml`;
        sheetEntries.push({name, path});
      }
    }

    if (sheetEntries.length === 0) {
      sheetEntries.push({name: 'Sheet 1', path: 'xl/worksheets/sheet1.xml'});
    }

    for (const entry of sheetEntries) {
      const sheetXml = await zip.file(entry.path)?.async('text');
      if (!sheetXml) continue;
      const doc = parser.parseFromString(sheetXml, 'application/xml');
      const rowNodes = doc.getElementsByTagName('row');
      const rows: string[][] = [];

      for (let r = 0; r < rowNodes.length; r++) {
        const cells = rowNodes[r].getElementsByTagName('c');
        const rowArr: string[] = [];
        for (let c = 0; c < cells.length; c++) {
          const cell = cells[c];
          const ref = cell.getAttribute('r');
          const colIdx = ref ? colRefToIndex(ref) : c;
          const cellType = cell.getAttribute('t');

          let val = '';
          if (cellType === 'inlineStr') {
            val = cell.getElementsByTagName('t')[0]?.textContent ?? '';
          } else if (cellType === 's') {
            const idxStr = cell.getElementsByTagName('v')[0]?.textContent ?? '';
            const ssIdx = Number(idxStr);
            val = Number.isInteger(ssIdx) && sharedStrings[ssIdx] !== undefined ? sharedStrings[ssIdx] : '';
          } else if (cellType === 'b') {
            val = cell.getElementsByTagName('v')[0]?.textContent === '1' ? 'TRUE' : 'FALSE';
          } else {
            val = cell.getElementsByTagName('v')[0]?.textContent ?? '';
          }

          while (rowArr.length <= colIdx) rowArr.push('');
          rowArr[colIdx] = val;
        }
        if (rowArr.some((v) => v.trim().length > 0)) {
          rows.push(rowArr);
        }
      }

      sheets.push({
        name: entry.name,
        rows: rows.length > 0 ? rows : [['(Empty worksheet)']],
      });
    }
  }

  // Render strictly sanitized HTML preview (limit preview table to first 80 rows per sheet for UI smoothness)
  const rawHtml = sheets
    .map((sheet) => {
      const previewRows = sheet.rows.slice(0, 80);
      const colCount = Math.max(1, ...previewRows.map((r) => r.length));
      const bodyRows = previewRows
        .map((r, rIdx) => {
          const tag = rIdx === 0 ? 'th' : 'td';
          const tds = Array.from({length: colCount}, (_, c) => `<${tag}>${escapeHtml(r[c] ?? '')}</${tag}>`).join('');
          return `<tr>${tds}</tr>`;
        })
        .join('');
      return `<h3>${escapeHtml(sheet.name)}</h3><table><tbody>${bodyRows}</tbody></table>`;
    })
    .join('');

  return {
    sheets,
    previewHtml: sanitizeHtmlStrict(rawHtml).html,
  };
}

function isWinAnsi(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 9 || code === 10 || code === 13) continue;
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) continue;
    return false;
  }
  return true;
}

export async function convertSheetsToPdf(
  sheets: ParsedSheet[],
  orientation: 'landscape' | 'portrait' = 'landscape',
  onProgress?: (pct: number) => void,
  signal?: AbortSignal
): Promise<Blob> {
  const pdf = new jsPDF({unit: 'mm', format: 'a4', orientation, compress: true});
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 12;
  const usableWidth = pageWidth - margin * 2;
  let firstPage = true;

  for (let sIdx = 0; sIdx < sheets.length; sIdx++) {
    if (signal?.aborted) {
      throw new DOMException('Operation cancelled', 'AbortError');
    }
    const sheet = sheets[sIdx];
    const colCount = Math.max(1, Math.min(14, ...sheet.rows.map((r) => r.length)));
    const colWidth = usableWidth / colCount;
    const headerRow = sheet.rows[0] ?? [];

    if (!firstPage) pdf.addPage();
    firstPage = false;

    let y = margin + 4;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12);
    pdf.setTextColor(15, 23, 42);
    pdf.text(isWinAnsi(sheet.name) ? sheet.name : `Sheet ${sIdx + 1}`, margin, y);
    y += 6;

    const drawTableRow = (cells: string[], isHeader: boolean) => {
      const safeCells = Array.from({length: colCount}, (_, c) => {
        const val = cells[c] ?? '';
        return isWinAnsi(val) ? val : val.replace(/[^\x20-\x7e\xa0-\xff]/g, '?');
      });
      pdf.setFont('helvetica', isHeader ? 'bold' : 'normal');
      pdf.setFontSize(8.5);
      const wrappedCols = safeCells.map((txt) =>
        pdf.splitTextToSize(txt || ' ', Math.max(8, colWidth - 2.5)) as string[]
      );
      const maxLines = Math.max(1, ...wrappedCols.map((l) => l.length));
      const rowHeight = Math.max(6.2, maxLines * 3.8 + 2.4);

      if (y + rowHeight > pageHeight - margin) {
        pdf.addPage();
        y = margin + 4;
        if (!isHeader && headerRow.length > 0) {
          drawTableRow(headerRow, true);
        }
      }

      for (let c = 0; c < colCount; c++) {
        const x = margin + c * colWidth;
        pdf.setFillColor(isHeader ? 241 : 255, isHeader ? 245 : 255, isHeader ? 249 : 255);
        pdf.setDrawColor(203, 213, 225);
        pdf.setLineWidth(0.2);
        pdf.rect(x, y, colWidth, rowHeight, isHeader ? 'FD' : 'D');
        pdf.setTextColor(15, 23, 42);
        wrappedCols[c].forEach((line, lIdx) => {
          pdf.text(line, x + 1.2, y + 4 + lIdx * 3.8);
        });
      }
      y += rowHeight;
    };

    for (let rIdx = 0; rIdx < sheet.rows.length; rIdx++) {
      if (signal?.aborted) {
        throw new DOMException('Operation cancelled', 'AbortError');
      }
      drawTableRow(sheet.rows[rIdx], rIdx === 0);
      if (rIdx % 40 === 0) await yieldToMainThread();
    }

    onProgress?.(Math.round(((sIdx + 1) / Math.max(1, sheets.length)) * 100));
  }

  return pdf.output('blob');
}
