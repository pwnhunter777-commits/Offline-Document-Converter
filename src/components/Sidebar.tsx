import React, {useEffect} from 'react';
import {
  Clock,
  FileText,
  FolderOpen,
  Grid,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {TranslationDictionary} from '../i18n/translations';
import {TOOL_DEFINITIONS, type ActiveView, type ToolCategory} from '../types';

interface SidebarProps {
  t: TranslationDictionary;
  activeView: ActiveView;
  activeCategory: 'all' | ToolCategory;
  vaultCount: number;
  historyCount: number;
  securityEventCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onNavigate: (view: ActiveView) => void;
  onSelectCategory: (cat: 'all' | ToolCategory) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  t,
  activeView,
  activeCategory,
  vaultCount,
  historyCount,
  securityEventCount,
  mobileOpen,
  onCloseMobile,
  onNavigate,
  onSelectCategory,
}) => {
  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const navItems: Array<{
    id: ActiveView;
    label: string;
    icon: React.ComponentType<{className?: string}>;
    count?: number;
  }> = [
    {id: 'dashboard', label: t.navTools, icon: Grid, count: TOOL_DEFINITIONS.length},
    {id: 'documents', label: t.navDocuments, icon: FolderOpen, count: vaultCount},
    {id: 'history', label: t.navHistory, icon: Clock, count: historyCount},
    {id: 'security', label: t.navSecurity, icon: ShieldCheck, count: securityEventCount},
    {id: 'settings', label: t.navSettings, icon: Settings},
  ];

  const categories: Array<{id: 'all' | ToolCategory; label: string}> = [
    {id: 'all', label: t.filterAll},
    {id: 'convert', label: t.filterConvert},
    {id: 'organize', label: t.filterOrganize},
    {id: 'optimize', label: t.filterOptimize},
    {id: 'security', label: t.filterSecurity},
    {id: 'utilities', label: t.filterUtilities},
  ];

  const content = (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer"
        >
          <span className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </span>
          <span className="font-display font-bold text-sm tracking-tight text-slate-900 dark:text-white truncate">
            {t.appShortName}
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label={t.close}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div>
          <p className="px-3 mb-2 text-xs font-semibold text-slate-400 dark:text-slate-500">
            {t.sidebarMenuTitle}
          </p>
          <nav aria-label={t.sidebarMenuTitle} className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                activeView === item.id || (item.id === 'dashboard' && activeView === 'tool');
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onNavigate(item.id);
                    onCloseMobile();
                  }}
                  className={`w-full min-h-[40px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
          <p className="px-3 mb-2 text-xs font-semibold text-slate-400 dark:text-slate-500">
            {t.allToolsHeading}
          </p>
          <div className="space-y-1">
            {categories.map((cat) => {
              const isCatActive = activeView === 'dashboard' && activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    onSelectCategory(cat.id);
                    onNavigate('dashboard');
                    onCloseMobile();
                  }}
                  className={`w-full min-h-[36px] px-3 py-1.5 rounded-lg text-left text-xs font-medium transition-colors cursor-pointer ${
                    isCatActive
                      ? 'text-blue-600 dark:text-blue-400 bg-slate-100 dark:bg-slate-800'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/50 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent 240px Studio Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        {content}
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex bg-slate-950/50 backdrop-blur-xs"
          onClick={onCloseMobile}
        >
          <div className="w-72 max-w-[85vw] h-full" onClick={(e) => e.stopPropagation()}>
            {content}
          </div>
        </div>
      )}
    </>
  );
};
