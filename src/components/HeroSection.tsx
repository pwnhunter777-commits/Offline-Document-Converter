import React from 'react';
import {ArrowDown, FolderOpen} from 'lucide-react';
import type {TranslationDictionary} from '../i18n/translations';
import {TOOL_DEFINITIONS} from '../types';

interface HeroSectionProps {
  t: TranslationDictionary;
  vaultCount: number;
  historyCount: number;
  cryptoActive: boolean;
  onExploreTools: () => void;
  onSelectFiles: () => void;
  onOpenDocuments: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  t,
  vaultCount,
  historyCount,
  cryptoActive,
  onExploreTools,
  onSelectFiles,
  onOpenDocuments,
}) => {
  return (
    <section className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-12">
        <div className="max-w-3xl">
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 dark:text-white text-balance leading-[1.12]">
            {t.heroTitle}
          </h1>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onExploreTools}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-6 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t.exploreTools}</span>
              <ArrowDown className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onSelectFiles}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderOpen className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>{t.selectFiles}</span>
            </button>

            <button
              type="button"
              onClick={onOpenDocuments}
              className="inline-flex items-center justify-center gap-2 min-h-[46px] px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{t.openDocuments}</span>
            </button>
          </div>
        </div>

        {/* Real Studio summary row */}
        <div className="mt-9 pt-7 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-5">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.studioStatsTools}</p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
              {TOOL_DEFINITIONS.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.studioStatsDocs}</p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
              {vaultCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.studioStatsHistory}</p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
              {historyCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t.studioStatsEncryption}</p>
            <p className="mt-1 font-display text-base font-semibold text-slate-900 dark:text-white">
              {cryptoActive ? 'AES-GCM-256' : 'IndexedDB Local'}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
