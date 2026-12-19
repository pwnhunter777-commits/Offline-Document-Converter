import React, {useMemo, useState} from 'react';
import {Download, FolderPlus, Loader2, Printer} from 'lucide-react';
import {convertHtmlToPdf} from '../../services/converters/textHtmlConverters';
import {escapeHtml} from '../../services/security';
import {downloadBlob, formatBytes} from '../../utils/format';
import type {ToolProps} from './toolProps';

type TemplateKey = 'invoice' | 'receipt' | 'resume' | 'letter' | 'meeting-notes';

interface TemplateFields {
  title: string;
  org: string;
  recipient: string;
  date: string;
  reference: string;
  body: string;
  amount: string;
}

const DEFAULT_TEMPLATES: Record<TemplateKey, TemplateFields> = {
  invoice: {
    title: 'INVOICE',
    org: 'Studio Services Ltd.',
    recipient: 'Client Name / Company',
    date: new Date().toISOString().slice(0, 10),
    reference: 'INV-2026-001',
    body: '1. Document Processing Services — 1 × 5,000\n2. Design & Layout Review — 1 × 2,500\n\nPayment terms: Net 15 days.',
    amount: '₹ 7,500.00',
  },
  receipt: {
    title: 'PAYMENT RECEIPT',
    org: 'Studio Services Ltd.',
    recipient: 'Customer Name',
    date: new Date().toISOString().slice(0, 10),
    reference: 'RCP-2026-001',
    body: 'Received with thanks towards Invoice #INV-2026-001 via Bank Transfer.',
    amount: '₹ 7,500.00',
  },
  resume: {
    title: 'FULL NAME',
    org: 'Software Engineer · City, Country',
    recipient: 'email@example.com · +91 00000 00000',
    date: 'Updated 2026',
    reference: 'RESUME',
    body: 'SUMMARY\nExperienced builder focused on reliable, accessible web software.\n\nEXPERIENCE\n• Senior Developer (2023–Present) — Led frontend architecture & performance.\n• Web Developer (2020–2023) — Shipped responsive customer tools.\n\nEDUCATION\nB.E. Computer Science',
    amount: '',
  },
  letter: {
    title: 'FORMAL LETTER',
    org: 'Sender Name & Address',
    recipient: 'Recipient Name & Organization',
    date: new Date().toISOString().slice(0, 10),
    reference: 'Subject: Official Request',
    body: 'Dear Sir/Madam,\n\nI am writing to formally request review of the attached documents. Please let me know if any additional information is required.\n\nSincerely,\nSender Name',
    amount: '',
  },
  'meeting-notes': {
    title: 'MEETING MINUTES',
    org: 'Product & Engineering Team',
    recipient: 'Attendees: Team Members',
    date: new Date().toISOString().slice(0, 10),
    reference: 'Weekly Sync',
    body: 'AGENDA\n• Project milestones review\n• QA and offline reliability\n\nDECISIONS\n• Ship v2.0 after final verification.\n\nACTION ITEMS\n• Complete documentation update.',
    amount: '',
  },
};

export const DocTemplatesTool: React.FC<ToolProps> = ({
  t,
  onRecordHistory,
  onNotify,
  onSaveToVault,
}) => {
  const [tplKey, setTplKey] = useState<TemplateKey>('invoice');
  const [fields, setFields] = useState<TemplateFields>(DEFAULT_TEMPLATES.invoice);
  const [exporting, setExporting] = useState(false);
  const [outBlob, setOutBlob] = useState<Blob | null>(null);

  const selectTemplate = (key: TemplateKey) => {
    setTplKey(key);
    setFields(DEFAULT_TEMPLATES[key]);
    setOutBlob(null);
  };

  const renderedHtml = useMemo(() => {
    const paragraphs = escapeHtml(fields.body)
      .split(/\r?\n/)
      .map((line) => (line.trim() ? `<p style="margin:0 0 6px 0;">${line}</p>` : '<p style="margin:0 0 8px 0;">&nbsp;</p>'))
      .join('');
    const amountBlock = fields.amount.trim()
      ? `<div style="margin-top:24px;padding:14px 18px;border:1px solid #cbd5e1;border-radius:8px;display:flex;justify-content:space-between;font-weight:700;font-size:16px;"><span>Total</span><span>${escapeHtml(fields.amount)}</span></div>`
      : '';
    return `
      <div style="font-family:'DM Sans','Noto Sans Tamil',system-ui,sans-serif;color:#0f172a;padding:16px;">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f172a;padding-bottom:14px;margin-bottom:20px;">
          <div>
            <h1 style="margin:0;font-size:24px;letter-spacing:-0.02em;">${escapeHtml(fields.title)}</h1>
            <p style="margin:4px 0 0;color:#475569;font-size:13px;">${escapeHtml(fields.org)}</p>
          </div>
          <div style="text-align:right;font-size:12px;color:#475569;">
            <div><strong>${escapeHtml(fields.reference)}</strong></div>
            <div>${escapeHtml(fields.date)}</div>
          </div>
        </div>
        <div style="margin-bottom:18px;font-size:13px;color:#334155;">
          <strong>To / Contact:</strong> ${escapeHtml(fields.recipient)}
        </div>
        <div style="font-size:14px;line-height:1.65;">${paragraphs}</div>
        ${amountBlock}
      </div>
    `;
  }, [fields]);

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const blob = await convertHtmlToPdf(renderedHtml, {pageSize: 'a4', orientation: 'portrait'});
      const fileName = `${tplKey}_${fields.date || 'doc'}.pdf`;
      setOutBlob(blob);
      if (!downloadBlob(blob, fileName)) {
        onNotify('error', t.downloadFailed);
      } else {
        onNotify('success', t.conversionSuccess, fileName);
      }
      await onRecordHistory({
        fileName: `${tplKey} template`,
        outputFileName: fileName,
        toolId: 'doc-templates',
        conversionType: t.tools['doc-templates'].name,
        inputSize: new Blob([renderedHtml]).size,
        outputSize: blob.size,
        status: 'success',
      });
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : t.conversionFailed);
    } finally {
      setExporting(false);
    }
  };

  const outName = `${tplKey}_${fields.date || 'doc'}.pdf`;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2 print-hidden">
        {(Object.keys(DEFAULT_TEMPLATES) as TemplateKey[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => selectTemplate(key)}
            className={`min-h-[38px] px-4 rounded-xl text-xs font-semibold capitalize border transition-colors cursor-pointer ${
              tplKey === key
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            {key.replace('-', ' ')}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs print-hidden">
          {(['title', 'org', 'recipient', 'reference', 'date', 'amount'] as const).map((field) => (
            <label key={field} className="block space-y-1">
              <span className="font-semibold capitalize text-slate-600 dark:text-slate-300">{field}</span>
              <input
                type={field === 'date' ? 'text' : 'text'}
                value={fields[field]}
                onChange={(e) => setFields((prev) => ({...prev, [field]: e.target.value}))}
                className="w-full min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
              />
            </label>
          ))}
          <label className="block space-y-1">
            <span className="font-semibold text-slate-600 dark:text-slate-300">Body</span>
            <textarea
              value={fields.body}
              onChange={(e) => setFields((prev) => ({...prev, body: e.target.value}))}
              rows={7}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3 text-sm text-slate-900 dark:text-white"
            />
          </label>
        </div>

        <div className="space-y-4">
          <div
            className="print-area rounded-2xl border border-slate-200 dark:border-slate-700 bg-white p-6 min-h-[420px] shadow-xs"
            dangerouslySetInnerHTML={{__html: renderedHtml}}
          />

          <div className="flex flex-wrap items-center gap-3 print-hidden">
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportPdf()}
              className="inline-flex items-center gap-2 min-h-[42px] px-5 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{t.edExportPdf}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>{t.printDocument}</span>
            </button>
            {outBlob && onSaveToVault && (
              <button
                type="button"
                onClick={() => void onSaveToVault(outBlob, outName, 'pdf', 'doc-templates')}
                className="inline-flex items-center gap-2 min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <FolderPlus className="w-4 h-4 text-blue-600" />
                <span>{t.saveToVault} ({formatBytes(outBlob.size)})</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
