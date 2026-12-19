import React, {useState} from 'react';
import {
  ArrowDown,
  ArrowRight,
  FolderOpen,
  Layers,
  LayoutTemplate,
  PenLine,
  ScanText,
  Upload,
} from 'lucide-react';
import type {TranslationDictionary} from '../i18n/translations';
import {type ToolId} from '../types';

interface HeroSectionProps {
  t: TranslationDictionary;
  onExploreTools: () => void;
  onSelectFiles: () => void;
  onDropFiles: (files: FileList) => void;
  onOpenDocuments: () => void;
  onSelectTool: (toolId: ToolId) => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  t,
  onExploreTools,
  onSelectFiles,
  onDropFiles,
  onOpenDocuments,
  onSelectTool,
}) => {
  const [isDragging, setIsDragging] = useState(false);

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget === e.target) setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onDropFiles(e.dataTransfer.files);
    }
  };

  return (
    <section className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        {/* Top Row: Editorial Heading + Interactive Drag & Drop Zone */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <div className="lg:col-span-7 space-y-5">
            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-white text-balance leading-[1.14]">
              {t.heroTitle}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
              {t.heroDescription}
            </p>

            {/* Primary & Quick Action Triggers */}
            <div className="pt-1 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onExploreTools}
                className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{t.exploreTools}</span>
                <ArrowDown className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onOpenDocuments}
                className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FolderOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                <span>{t.openDocuments}</span>
              </button>
            </div>

            <div className="pt-1">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
                {t.dashQuickActions}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onSelectTool('pdf-editor')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-400 dark:hover:border-blue-600 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer"
                >
                  <PenLine className="w-3.5 h-3.5" />
                  <span>{t.tools['pdf-editor'].name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTool('batch-convert')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-400 dark:hover:border-blue-600 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{t.tools['batch-convert'].name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTool('ocr-tool')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-400 dark:hover:border-blue-600 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer"
                >
                  <ScanText className="w-3.5 h-3.5" />
                  <span>{t.tools['ocr-tool'].name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTool('doc-templates')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-blue-400 dark:hover:border-blue-600 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer"
                >
                  <LayoutTemplate className="w-3.5 h-3.5" />
                  <span>{t.tools['doc-templates'].name}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Interactive Drag & Drop Upload Zone */}
          <div className="lg:col-span-5">
            <div
              role="button"
              tabIndex={0}
              onClick={onSelectFiles}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectFiles();
                }
              }}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`group flex flex-col items-center justify-center text-center min-h-[196px] p-6 rounded-xl border-2 border-dashed transition-colors cursor-pointer ${
                isDragging
                  ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/30'
                  : 'border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/40 hover:border-blue-400 dark:hover:border-blue-600'
              }`}
            >
              <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200/70 dark:border-blue-900/60 flex items-center justify-center mb-3 text-blue-600 dark:text-blue-400">
                <Upload className="w-5 h-5" />
              </div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {t.dashDropTitle}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">
                {t.dashDropSubtitle}
              </p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 group-hover:underline">
                <span>{t.selectFiles}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
};

