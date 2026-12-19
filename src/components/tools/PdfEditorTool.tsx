import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowRight,
  Bookmark,
  BookmarkPlus,
  Copy,
  Download,
  Eraser,
  Highlighter,
  ImagePlus,
  Loader2,
  Minus,
  MousePointer2,
  PenTool,
  Printer,
  RotateCw,
  Square,
  Circle,
  Strikethrough,
  Trash2,
  Type,
  Underline,
  Undo2,
  FolderPlus,
  GripVertical,
} from 'lucide-react';
import {
  exportEditedPdf,
  type AnnotationKind,
  type EditorAnnotation,
  type EditorBookmark,
  type EditorPageItem,
  type EditorPageNumberOptions,
} from '../../services/converters/pdfEditor';
import {
  destroyPdfDocument,
  isPdfEncryptedError,
  loadPdfDocument,
  renderPdfPageToDataUrl,
} from '../../services/pdfEngine';
import {downloadBlob, generateId, stripExtension} from '../../utils/format';
import {FileUploadZone, type UploadedFileItem} from '../FileUploadZone';
import type {ToolProps} from './toolProps';

type EditorToolMode = 'select' | AnnotationKind;

const TOOL_COLORS = ['#2563eb', '#dc2626', '#16a34a', '#ca8a04', '#0f172a', '#9333ea'];

export const PdfEditorTool: React.FC<ToolProps> = ({
  t,
  initialFiles = [],
  onRecordHistory,
  onNotify,
  onSaveToVault,
}) => {
  const [files, setFiles] = useState<UploadedFileItem[]>([]);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [pages, setPages] = useState<EditorPageItem[]>([]);
  const [thumbnails, setThumbnails] = useState<Record<number, string>>({});
  const [activePageId, setActivePageId] = useState<string | null>(null);
  const [dragPageIdx, setDragPageIdx] = useState<number | null>(null);

  const [mode, setMode] = useState<EditorToolMode>('text');
  const [color, setColor] = useState('#2563eb');
  const [fontSize, setFontSize] = useState(16);
  const [strokeWidth, setStrokeWidth] = useState(2.5);
  const [textInput, setTextInput] = useState('Note');
  const [annotations, setAnnotations] = useState<EditorAnnotation[]>([]);
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);

  const [bookmarks, setBookmarks] = useState<EditorBookmark[]>([]);
  const [bmTitle, setBmTitle] = useState('');
  const [pageNumbers, setPageNumbers] = useState<EditorPageNumberOptions>({
    enabled: false,
    position: 'bottom-center',
    fontSize: 10,
    prefix: '',
  });

  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [exportedBlob, setExportedBlob] = useState<Blob | null>(null);
  const [exportedName, setExportedName] = useState('');
  const [previewMode, setPreviewMode] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const drawingRef = useRef<{
    id: string;
    kind: EditorToolMode;
    startX: number;
    startY: number;
  } | null>(null);
  const loadedFileIdRef = useRef<string | null>(null);

  const loadSourcePdf = useCallback(
    async (file: File) => {
      setLoadingPdf(true);
      setExportedBlob(null);
      try {
        const buffer = await file.arrayBuffer();
        const doc = await loadPdfDocument(buffer);
        try {
          const total = doc.numPages;
          const nextPages: EditorPageItem[] = [];
          const nextThumbs: Record<number, string> = {};
          const renderCap = Math.min(total, 60);
          for (let p = 1; p <= renderCap; p++) {
            const {dataUrl} = await renderPdfPageToDataUrl(doc, p, 1.0, 'image/jpeg', 0.82);
            nextThumbs[p - 1] = dataUrl;
            nextPages.push({id: generateId(), sourcePageIndex: p - 1, rotationOffset: 0});
          }
          for (let p = renderCap + 1; p <= total; p++) {
            nextPages.push({id: generateId(), sourcePageIndex: p - 1, rotationOffset: 0});
          }
          setThumbnails(nextThumbs);
          setPages(nextPages);
          setActivePageId(nextPages[0]?.id ?? null);
          setAnnotations([]);
          setBookmarks([]);
          setSelectedAnnId(null);
          setPreviewMode(false);
        } finally {
          await destroyPdfDocument(doc);
        }
      } catch (err) {
        onNotify(
          'error',
          isPdfEncryptedError(err) ? t.encryptedPdfError : t.corruptedFileError
        );
        setFiles([]);
        setPages([]);
        setActivePageId(null);
      } finally {
        setLoadingPdf(false);
      }
    },
    [onNotify, t.corruptedFileError, t.encryptedPdfError]
  );

  useEffect(() => {
    if (initialFiles.length > 0 && files.length === 0) {
      const f = initialFiles[0];
      const id = generateId();
      loadedFileIdRef.current = id;
      setFiles([{id, file: f}]);
      void loadSourcePdf(f);
    }
  }, [initialFiles, files.length, loadSourcePdf]);

  const activePage = useMemo(
    () => pages.find((p) => p.id === activePageId) ?? pages[0] ?? null,
    [pages, activePageId]
  );

  const activePageIndex = activePage ? pages.findIndex((p) => p.id === activePage.id) : -1;
  const activeAnnotations = useMemo(
    () => (activePage ? annotations.filter((a) => a.pageId === activePage.id) : []),
    [annotations, activePage]
  );

  const getRelativePoint = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return {x: 0.5, y: 0.5};
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePage || previewMode || mode === 'select' || mode === 'image') return;
    const pt = getRelativePoint(e);
    setExportedBlob(null);

    if (mode === 'text') {
      const newAnn: EditorAnnotation = {
        id: generateId(),
        pageId: activePage.id,
        kind: 'text',
        x: pt.x,
        y: pt.y,
        text: textInput.trim() || 'Text',
        color,
        fontSize,
        opacity: 1,
      };
      setAnnotations((prev) => [...prev, newAnn]);
      setSelectedAnnId(newAnn.id);
      return;
    }

    const id = generateId();
    const base: EditorAnnotation =
      mode === 'freehand'
        ? {
            id,
            pageId: activePage.id,
            kind: 'freehand',
            x: pt.x,
            y: pt.y,
            points: [pt],
            color,
            strokeWidth,
            opacity: 1,
          }
        : mode === 'line' || mode === 'arrow'
          ? {
              id,
              pageId: activePage.id,
              kind: mode,
              x: pt.x,
              y: pt.y,
              x2: pt.x,
              y2: pt.y,
              color,
              strokeWidth,
              opacity: 1,
            }
          : {
              id,
              pageId: activePage.id,
              kind: mode,
              x: pt.x,
              y: pt.y,
              width: 0.01,
              height: 0.01,
              color,
              strokeWidth,
              opacity: mode === 'highlight' ? 0.35 : 1,
            };

    drawingRef.current = {id, kind: mode, startX: pt.x, startY: pt.y};
    setAnnotations((prev) => [...prev, base]);
    setSelectedAnnId(id);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const active = drawingRef.current;
    if (!active) return;
    const pt = getRelativePoint(e);
    setAnnotations((prev) =>
      prev.map((ann) => {
        if (ann.id !== active.id) return ann;
        if (active.kind === 'freehand') {
          return {...ann, points: [...(ann.points ?? []), pt]};
        }
        if (active.kind === 'line' || active.kind === 'arrow') {
          return {...ann, x2: pt.x, y2: pt.y};
        }
        return {
          ...ann,
          x: Math.min(active.startX, pt.x),
          y: Math.min(active.startY, pt.y),
          width: Math.max(0.01, Math.abs(pt.x - active.startX)),
          height: Math.max(0.01, Math.abs(pt.y - active.startY)),
        };
      })
    );
  };

  const handleStagePointerUp = () => {
    drawingRef.current = null;
  };

  const handleInsertImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activePage) return;
    if (!/^image\/(png|jpeg|jpg)$/i.test(file.type)) {
      onNotify('warning', t.invalidFileError);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const newAnn: EditorAnnotation = {
        id: generateId(),
        pageId: activePage.id,
        kind: 'image',
        x: 0.25,
        y: 0.25,
        width: 0.26,
        height: 0.16,
        color,
        opacity: 1,
        imageDataUrl: reader.result,
      };
      setAnnotations((prev) => [...prev, newAnn]);
      setSelectedAnnId(newAnn.id);
      setExportedBlob(null);
    };
    reader.readAsDataURL(file);
  };

  const rotateActivePage = () => {
    if (!activePage) return;
    setPages((prev) =>
      prev.map((p) =>
        p.id === activePage.id ? {...p, rotationOffset: (p.rotationOffset + 90) % 360} : p
      )
    );
    setExportedBlob(null);
  };

  const duplicateActivePage = () => {
    if (!activePage || activePageIndex < 0) return;
    const copy: EditorPageItem = {
      id: generateId(),
      sourcePageIndex: activePage.sourcePageIndex,
      rotationOffset: activePage.rotationOffset,
    };
    setPages((prev) => {
      const next = [...prev];
      next.splice(activePageIndex + 1, 0, copy);
      return next;
    });
    setActivePageId(copy.id);
    setExportedBlob(null);
  };

  const deleteActivePage = () => {
    if (!activePage || pages.length <= 1) return;
    const nextPages = pages.filter((p) => p.id !== activePage.id);
    setPages(nextPages);
    setAnnotations((prev) => prev.filter((a) => a.pageId !== activePage.id));
    setActivePageId(nextPages[Math.min(activePageIndex, nextPages.length - 1)]?.id ?? null);
    setExportedBlob(null);
  };

  const handlePageDrop = (targetIdx: number) => {
    if (dragPageIdx === null || dragPageIdx === targetIdx) {
      setDragPageIdx(null);
      return;
    }
    setPages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragPageIdx, 1);
      next.splice(targetIdx, 0, moved);
      return next;
    });
    setDragPageIdx(null);
    setExportedBlob(null);
  };

  const addBookmark = () => {
    if (activePageIndex < 0 || !bmTitle.trim()) return;
    setBookmarks((prev) => [
      ...prev,
      {id: generateId(), title: bmTitle.trim(), pageNumber: activePageIndex + 1},
    ]);
    setBmTitle('');
    setExportedBlob(null);
  };

  const undoLast = () => {
    if (!activePage) return;
    setAnnotations((prev) => {
      for (let i = prev.length - 1; i >= 0; i--) {
        if (prev[i].pageId === activePage.id) {
          return prev.filter((_, idx) => idx !== i);
        }
      }
      return prev;
    });
    setExportedBlob(null);
  };

  const handleExport = async () => {
    const src = files[0]?.file;
    if (!src || pages.length === 0) return;
    setExporting(true);
    setProgress(5);
    try {
      const blob = await exportEditedPdf(
        src,
        pages,
        annotations,
        bookmarks,
        pageNumbers,
        (pct) => setProgress(pct)
      );
      const outName = `${stripExtension(src.name)}_edited.pdf`;
      setExportedBlob(blob);
      setExportedName(outName);
      if (!downloadBlob(blob, outName)) {
        onNotify('error', t.downloadFailed);
      } else {
        onNotify('success', t.conversionSuccess, outName);
      }
      await onRecordHistory({
        fileName: src.name,
        outputFileName: outName,
        toolId: 'pdf-editor',
        conversionType: t.tools['pdf-editor'].name,
        inputSize: src.size,
        outputSize: blob.size,
        status: 'success',
        note: `${pages.length}p · ${annotations.length} ann · ${bookmarks.length} bm`,
      });
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : t.conversionFailed);
      await onRecordHistory({
        fileName: src.name,
        outputFileName: '',
        toolId: 'pdf-editor',
        conversionType: t.tools['pdf-editor'].name,
        inputSize: src.size,
        outputSize: 0,
        status: 'error',
      });
    } finally {
      setExporting(false);
      setProgress(null);
    }
  };

  const toolButtons: Array<{id: EditorToolMode; label: string; icon: React.ReactNode}> = [
    {id: 'select', label: t.edSelect, icon: <MousePointer2 className="w-4 h-4" />},
    {id: 'text', label: t.edText, icon: <Type className="w-4 h-4" />},
    {id: 'highlight', label: t.edHighlight, icon: <Highlighter className="w-4 h-4" />},
    {id: 'underline', label: t.edUnderline, icon: <Underline className="w-4 h-4" />},
    {id: 'strikethrough', label: t.edStrike, icon: <Strikethrough className="w-4 h-4" />},
    {id: 'rect', label: t.edRect, icon: <Square className="w-4 h-4" />},
    {id: 'ellipse', label: t.edEllipse, icon: <Circle className="w-4 h-4" />},
    {id: 'line', label: t.edLine, icon: <Minus className="w-4 h-4" />},
    {id: 'arrow', label: t.edArrow, icon: <ArrowRight className="w-4 h-4" />},
    {id: 'freehand', label: t.edDraw, icon: <PenTool className="w-4 h-4" />},
  ];

  return (
    <div className="space-y-5">
      {files.length === 0 ? (
        <FileUploadZone
          t={t}
          accept=".pdf,application/pdf"
          expectedKind="pdf"
          files={files}
          supportedLabel="PDF"
          toolId="pdf-editor"
          onFilesAdded={(added) => {
            const f = added[0];
            if (!f) return;
            const id = generateId();
            setFiles([{id, file: f}]);
            void loadSourcePdf(f);
          }}
          onRemoveFile={() => {
            setFiles([]);
            setPages([]);
            setActivePageId(null);
          }}
          onValidationError={(msg) => onNotify('error', msg)}
        />
      ) : loadingPdf ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 flex flex-col items-center gap-3 text-slate-600 dark:text-slate-300">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
          <span className="text-sm">{t.processing}</span>
        </div>
      ) : (
        <>
          {/* Toolbar */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {toolButtons.map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  title={btn.label}
                  onClick={() => setMode(btn.id)}
                  className={`inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    mode === btn.id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {btn.icon}
                  <span className="hidden sm:inline">{btn.label}</span>
                </button>
              ))}

              <input
                ref={imageInputRef}
                type="file"
                accept="image/png,image/jpeg"
                className="hidden"
                onChange={handleInsertImage}
              />
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" />
                <span className="hidden sm:inline">{t.edInsertImage}</span>
              </button>

              <div className="h-5 w-px bg-slate-200 dark:bg-slate-700 mx-1 hidden sm:block" />

              <button
                type="button"
                onClick={undoLast}
                title={t.edUndo}
                className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              {selectedAnnId && (
                <button
                  type="button"
                  onClick={() => {
                    setAnnotations((prev) => prev.filter((a) => a.id !== selectedAnnId));
                    setSelectedAnnId(null);
                  }}
                  title={t.edDeleteSelected}
                  className="inline-flex items-center gap-1 min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                >
                  <Eraser className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setPreviewMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg text-xs font-medium border cursor-pointer ${
                  previewMode
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {previewMode ? t.edEditMode : t.edPreviewChanges}
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer print-hidden"
                title={t.printDocument}
              >
                <Printer className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              <div className="flex items-center gap-1.5">
                {TOOL_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={hex}
                    onClick={() => setColor(hex)}
                    className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                      color === hex ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'
                    }`}
                    style={{backgroundColor: hex}}
                  />
                ))}
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent"
                  aria-label="Custom color"
                />
              </div>

              {mode === 'text' && (
                <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                  <input
                    type="text"
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder={t.edTextPlaceholder}
                    className="flex-1 min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs"
                  />
                  <select
                    value={fontSize}
                    onChange={(e) => setFontSize(Number(e.target.value))}
                    className="min-h-[34px] px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs"
                  >
                    {[10, 12, 14, 16, 20, 24, 32].map((s) => (
                      <option key={s} value={s}>{s}pt</option>
                    ))}
                  </select>
                </div>
              )}

              {mode !== 'text' && mode !== 'select' && (
                <label className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
                  <span>{t.edStrokeWidth}</span>
                  <input
                    type="range"
                    min={1}
                    max={8}
                    step={0.5}
                    value={strokeWidth}
                    onChange={(e) => setStrokeWidth(Number(e.target.value))}
                    className="w-20"
                  />
                  <span className="font-mono tabular-nums">{strokeWidth}</span>
                </label>
              )}
            </div>
          </div>

          {/* Workspace grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Pages rail */}
            <aside className="lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-3 print-hidden">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t.edPages} ({pages.length})
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={rotateActivePage}
                    title={t.edRotatePage}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={duplicateActivePage}
                    title={t.edDuplicatePage}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={pages.length <= 1}
                    onClick={deleteActivePage}
                    title={t.edDeletePage}
                    className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-600 hover:text-rose-600 disabled:opacity-30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 lg:grid-cols-2 gap-2 max-h-[420px] overflow-y-auto pr-1">
                {pages.map((p, idx) => (
                  <div
                    key={p.id}
                    draggable
                    onDragStart={() => setDragPageIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handlePageDrop(idx)}
                    onClick={() => setActivePageId(p.id)}
                    className={`relative rounded-xl border p-1.5 cursor-pointer transition-colors ${
                      p.id === activePage?.id
                        ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="aspect-[3/4] rounded-lg bg-slate-100 dark:bg-slate-800 overflow-hidden flex items-center justify-center">
                      {thumbnails[p.sourcePageIndex] ? (
                        <img
                          src={thumbnails[p.sourcePageIndex]}
                          alt={`Page ${idx + 1}`}
                          className="w-full h-full object-contain transition-transform"
                          style={{transform: `rotate(${p.rotationOffset}deg)`}}
                        />
                      ) : (
                        <span className="text-xs font-mono text-slate-400">#{idx + 1}</span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center justify-between px-0.5 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      <span>{idx + 1}</span>
                      <GripVertical className="w-3 h-3 opacity-50" />
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{t.edDragReorderHint}</p>
            </aside>

            {/* Interactive Canvas */}
            <div className="lg:col-span-6 flex flex-col items-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 p-4 overflow-auto">
              {activePage && (
                <div
                  ref={stageRef}
                  onPointerDown={handleStagePointerDown}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerUp}
                  className={`relative w-full max-w-[540px] bg-white shadow-sm rounded-lg overflow-hidden select-none print-area ${
                    previewMode || mode === 'select' ? 'cursor-default' : 'cursor-crosshair'
                  }`}
                >
                  {thumbnails[activePage.sourcePageIndex] ? (
                    <img
                      src={thumbnails[activePage.sourcePageIndex]}
                      alt={`Page ${activePageIndex + 1}`}
                      draggable={false}
                      className="w-full h-auto block pointer-events-none"
                      style={{transform: `rotate(${activePage.rotationOffset}deg)`}}
                    />
                  ) : (
                    <div className="aspect-[3/4] flex items-center justify-center text-slate-400">
                      Page {activePageIndex + 1}
                    </div>
                  )}

                  {/* SVG & DOM annotations overlay */}
                  <svg
                    viewBox="0 0 100 100"
                    preserveAspectRatio="none"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  >
                    {activeAnnotations.map((ann) => {
                      const x = ann.x * 100;
                      const y = ann.y * 100;
                      const w = (ann.width ?? 0.1) * 100;
                      const h = (ann.height ?? 0.04) * 100;
                      if (ann.kind === 'highlight') {
                        return (
                          <rect
                            key={ann.id}
                            x={x}
                            y={y}
                            width={w}
                            height={h}
                            fill={ann.color}
                            fillOpacity={0.35}
                          />
                        );
                      }
                      if (ann.kind === 'underline') {
                        return (
                          <line
                            key={ann.id}
                            x1={x}
                            y1={y + h}
                            x2={x + w}
                            y2={y + h}
                            stroke={ann.color}
                            strokeWidth={0.5}
                          />
                        );
                      }
                      if (ann.kind === 'strikethrough') {
                        return (
                          <line
                            key={ann.id}
                            x1={x}
                            y1={y + h / 2}
                            x2={x + w}
                            y2={y + h / 2}
                            stroke={ann.color}
                            strokeWidth={0.5}
                          />
                        );
                      }
                      if (ann.kind === 'rect') {
                        return (
                          <rect
                            key={ann.id}
                            x={x}
                            y={y}
                            width={w}
                            height={h}
                            fill="none"
                            stroke={ann.color}
                            strokeWidth={Math.max(0.35, (ann.strokeWidth ?? 2) * 0.25)}
                          />
                        );
                      }
                      if (ann.kind === 'ellipse') {
                        return (
                          <ellipse
                            key={ann.id}
                            cx={x + w / 2}
                            cy={y + h / 2}
                            rx={Math.max(0.5, w / 2)}
                            ry={Math.max(0.5, h / 2)}
                            fill="none"
                            stroke={ann.color}
                            strokeWidth={Math.max(0.35, (ann.strokeWidth ?? 2) * 0.25)}
                          />
                        );
                      }
                      if (ann.kind === 'line' || ann.kind === 'arrow') {
                        const x2 = (ann.x2 ?? ann.x + 0.1) * 100;
                        const y2 = (ann.y2 ?? ann.y) * 100;
                        const angle = Math.atan2(y2 - y, x2 - x);
                        const len = 3;
                        return (
                          <g key={ann.id}>
                            <line
                              x1={x}
                              y1={y}
                              x2={x2}
                              y2={y2}
                              stroke={ann.color}
                              strokeWidth={Math.max(0.35, (ann.strokeWidth ?? 2) * 0.25)}
                            />
                            {ann.kind === 'arrow' && (
                              <>
                                <line
                                  x1={x2}
                                  y1={y2}
                                  x2={x2 - len * Math.cos(angle - Math.PI / 6)}
                                  y2={y2 - len * Math.sin(angle - Math.PI / 6)}
                                  stroke={ann.color}
                                  strokeWidth={Math.max(0.35, (ann.strokeWidth ?? 2) * 0.25)}
                                />
                                <line
                                  x1={x2}
                                  y1={y2}
                                  x2={x2 - len * Math.cos(angle + Math.PI / 6)}
                                  y2={y2 - len * Math.sin(angle + Math.PI / 6)}
                                  stroke={ann.color}
                                  strokeWidth={Math.max(0.35, (ann.strokeWidth ?? 2) * 0.25)}
                                />
                              </>
                            )}
                          </g>
                        );
                      }
                      if (ann.kind === 'freehand' && ann.points && ann.points.length >= 2) {
                        const d = ann.points
                          .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x * 100} ${pt.y * 100}`)
                          .join(' ');
                        return (
                          <path
                            key={ann.id}
                            d={d}
                            fill="none"
                            stroke={ann.color}
                            strokeWidth={Math.max(0.35, (ann.strokeWidth ?? 2) * 0.25)}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        );
                      }
                      return null;
                    })}
                  </svg>

                  {activeAnnotations.map((ann) => {
                    if (ann.kind === 'text') {
                      return (
                        <div
                          key={ann.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedAnnId(ann.id);
                          }}
                          className={`absolute whitespace-pre-wrap leading-tight px-1 rounded cursor-pointer ${
                            selectedAnnId === ann.id ? 'ring-1 ring-blue-500' : ''
                          }`}
                          style={{
                            left: `${ann.x * 100}%`,
                            top: `${ann.y * 100}%`,
                            color: ann.color,
                            fontSize: `${Math.max(10, Math.round((ann.fontSize ?? 16) * 0.85))}px`,
                          }}
                        >
                          {ann.text}
                        </div>
                      );
                    }
                    if (ann.kind === 'image' && ann.imageDataUrl) {
                      return (
                        <img
                          key={ann.id}
                          src={ann.imageDataUrl}
                          alt="Inserted"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedAnnId(ann.id);
                          }}
                          className={`absolute object-contain cursor-pointer ${
                            selectedAnnId === ann.id ? 'ring-2 ring-blue-500' : ''
                          }`}
                          style={{
                            left: `${ann.x * 100}%`,
                            top: `${ann.y * 100}%`,
                            width: `${(ann.width ?? 0.25) * 100}%`,
                            height: `${(ann.height ?? 0.15) * 100}%`,
                          }}
                        />
                      );
                    }
                    return null;
                  })}

                  {pageNumbers.enabled && (
                    <div
                      className={`absolute text-[11px] font-mono text-slate-600 pointer-events-none px-2 py-1 ${
                        pageNumbers.position === 'bottom-center'
                          ? 'bottom-1 left-1/2 -translate-x-1/2'
                          : pageNumbers.position === 'bottom-right'
                            ? 'bottom-1 right-2'
                            : 'top-1 right-2'
                      }`}
                    >
                      {pageNumbers.prefix}
                      {activePageIndex + 1} / {pages.length}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bookmarks & Page Numbers panel */}
            <aside className="lg:col-span-3 space-y-4 print-hidden">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <Bookmark className="w-4 h-4 text-blue-600" />
                  <span>{t.edBookmarks}</span>
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={bmTitle}
                    onChange={(e) => setBmTitle(e.target.value)}
                    placeholder={t.edBookmarkPlaceholder}
                    className="flex-1 min-w-0 min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={addBookmark}
                    className="min-h-[34px] px-2.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 cursor-pointer"
                    title={t.edAddBookmark}
                  >
                    <BookmarkPlus className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {bookmarks.length === 0 ? (
                    <p className="text-xs text-slate-400">{t.edNoBookmarks}</p>
                  ) : (
                    bookmarks.map((bm) => (
                      <div
                        key={bm.id}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            const target = pages[bm.pageNumber - 1];
                            if (target) setActivePageId(target.id);
                          }}
                          className="truncate text-left text-slate-800 dark:text-slate-200 hover:text-blue-600 cursor-pointer"
                        >
                          {bm.title} <span className="font-mono text-slate-400">p.{bm.pageNumber}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setBookmarks((prev) => prev.filter((b) => b.id !== bm.id))}
                          className="text-slate-400 hover:text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs">
                <label className="flex items-center justify-between font-semibold text-slate-800 dark:text-slate-100 cursor-pointer">
                  <span>{t.edPageNumbers}</span>
                  <input
                    type="checkbox"
                    checked={pageNumbers.enabled}
                    onChange={(e) =>
                      setPageNumbers((prev) => ({...prev, enabled: e.target.checked}))
                    }
                    className="rounded"
                  />
                </label>
                {pageNumbers.enabled && (
                  <div className="space-y-2">
                    <select
                      value={pageNumbers.position}
                      onChange={(e) =>
                        setPageNumbers((prev) => ({
                          ...prev,
                          position: e.target.value as EditorPageNumberOptions['position'],
                        }))
                      }
                      className="w-full min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    >
                      <option value="bottom-center">Bottom Center</option>
                      <option value="bottom-right">Bottom Right</option>
                      <option value="top-right">Top Right</option>
                    </select>
                    <input
                      type="text"
                      value={pageNumbers.prefix}
                      onChange={(e) =>
                        setPageNumbers((prev) => ({...prev, prefix: e.target.value}))
                      }
                      placeholder="Prefix (e.g. Page )"
                      className="w-full min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={exporting || pages.length === 0}
                  onClick={() => void handleExport()}
                  className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                >
                  {exporting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="font-mono tabular-nums">{progress ?? 0}%</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      <span>{t.edExportPdf}</span>
                    </>
                  )}
                </button>

                {exportedBlob && onSaveToVault && (
                  <button
                    type="button"
                    onClick={() => void onSaveToVault(exportedBlob, exportedName, 'pdf', 'pdf-editor')}
                    className="w-full inline-flex items-center justify-center gap-2 min-h-[40px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4 text-blue-600" />
                    <span>{t.saveToVault}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setFiles([]);
                    setPages([]);
                    setAnnotations([]);
                    setBookmarks([]);
                    setExportedBlob(null);
                    setActivePageId(null);
                  }}
                  className="w-full min-h-[38px] rounded-xl text-xs font-medium text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {t.resetFiles}
                </button>
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  );
};
