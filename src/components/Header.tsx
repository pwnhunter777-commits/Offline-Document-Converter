import React, {useEffect, useRef, useState} from 'react';
import {
  Clock,
  FolderOpen,
  Globe,
  Grid,
  Menu,
  Monitor,
  Moon,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import type {TranslationDictionary} from '../i18n/translations';
import type {ActiveView, LanguageCode, ThemeMode} from '../types';
import {PWAInstallButton} from './PWAInstallButton';

interface HeaderProps {
  t: TranslationDictionary;
  activeView: ActiveView;
  activeToolTitle?: string;
  onNavigate: (view: ActiveView) => void;
  onOpenMobileMenu: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  theme: ThemeMode;
  onThemeChange: (theme: ThemeMode) => void;
  isOnline: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  t,
  activeView,
  activeToolTitle,
  onNavigate,
  onOpenMobileMenu,
  searchQuery,
  onSearchChange,
  language,
  onLanguageChange,
  theme,
  onThemeChange,
  isOnline,
}) => {
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const desktopSearchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        desktopSearchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const cycleTheme = () => {
    const order: ThemeMode[] = ['light', 'dark', 'system'];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    onThemeChange(next);
  };

  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;
  const themeText =
    theme === 'dark' ? t.themeDark : theme === 'light' ? t.themeLight : t.themeSystem;

  const viewHeading =
    activeView === 'documents'
      ? t.navDocuments
      : activeView === 'history'
        ? t.navHistory
        : activeView === 'security'
          ? t.navSecurity
          : activeView === 'settings'
            ? t.navSettings
            : activeView === 'tool' && activeToolTitle
              ? activeToolTitle
              : t.appName;

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md">
        <div className="px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3 lg:gap-8">
          {/* Zone 1: Menu button + contextual view title */}
          <div className="flex items-center gap-2.5 min-w-0 shrink">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label={t.sidebarMenuTitle}
              className="lg:hidden inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <img
              src="/assets/aistudio/image_1eddb680.png"
              alt={t.appName}
              className="lg:hidden w-7 h-7 object-contain shrink-0"
            />

            <span className="font-display font-bold text-sm sm:text-base tracking-tight text-slate-900 dark:text-white whitespace-nowrap truncate max-w-[160px] sm:max-w-xs">
              {viewHeading}
            </span>
          </div>

          {/* Zone 2: Global tool & document search */}
          <div className="hidden md:flex items-center flex-1 max-w-md">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={desktopSearchRef}
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (activeView !== 'dashboard' && activeView !== 'documents') {
                    onNavigate('dashboard');
                  }
                }}
                placeholder={t.searchPlaceholder}
                aria-label={t.searchPlaceholder}
                className="w-full h-9 pl-9 pr-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label={t.clearSearch}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Zone 3: Language, Theme, Install */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileSearchOpen((v) => !v)}
              aria-label={t.searchPlaceholder}
              aria-expanded={mobileSearchOpen}
              className={`md:hidden inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-lg border transition-colors shrink-0 cursor-pointer ${
                mobileSearchOpen
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => onLanguageChange(language === 'en' ? 'ta' : 'en')}
              aria-label={t.languageLabel}
              title={t.languageLabel}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
              <span>{language === 'en' ? 'EN' : 'தமிழ்'}</span>
            </button>

            <button
              type="button"
              onClick={cycleTheme}
              aria-label={`${t.themeLabel}: ${themeText}`}
              title={`${t.themeLabel}: ${themeText}`}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ThemeIcon className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300 shrink-0" />
              <span className="hidden xl:inline">{themeText}</span>
            </button>

            <PWAInstallButton t={t} />
          </div>
        </div>

        {/* Expandable mobile search */}
        {mobileSearchOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 px-4 py-2.5 bg-white dark:bg-slate-900">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                autoFocus
                value={searchQuery}
                onChange={(e) => {
                  onSearchChange(e.target.value);
                  if (activeView !== 'dashboard' && activeView !== 'documents') {
                    onNavigate('dashboard');
                  }
                }}
                placeholder={t.searchPlaceholder}
                aria-label={t.searchPlaceholder}
                className="w-full h-10 pl-9 pr-8 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label={t.clearSearch}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Real Offline Indicator Banner */}
        {!isOnline && (
          <div className="border-t border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/60 px-4 py-1.5 text-center text-xs font-medium text-amber-900 dark:text-amber-200 flex items-center justify-center gap-2">
            <WifiOff className="w-3.5 h-3.5 shrink-0" />
            <span>{t.offlineBanner}</span>
          </div>
        )}
      </header>

      {/* Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md grid grid-cols-5"
      >
        {(
          [
            {id: 'dashboard', icon: Grid, label: t.navTools},
            {id: 'documents', icon: FolderOpen, label: t.navDocuments},
            {id: 'history', icon: Clock, label: t.navHistory},
            {id: 'security', icon: ShieldCheck, label: t.navSecurity},
            {id: 'settings', icon: Settings, label: t.navSettings},
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active =
            activeView === item.id || (item.id === 'dashboard' && activeView === 'tool');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer px-1 ${
                active
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate max-w-full">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
