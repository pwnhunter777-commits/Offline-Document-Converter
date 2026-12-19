import {useCallback, useEffect, useRef, useState} from 'react';
import {DocumentsView} from './components/DocumentsView';
import {Header} from './components/Header';
import {HeroSection} from './components/HeroSection';
import {HistoryView} from './components/HistoryView';
import {QuickFileModal} from './components/QuickFileModal';
import {SecurityView} from './components/SecurityView';
import {SettingsView} from './components/SettingsView';
import {Sidebar} from './components/Sidebar';
import {ToastContainer} from './components/ToastContainer';
import {type CategoryFilter, ToolGrid} from './components/ToolGrid';
import {ToolWorkspace} from './components/tools/ToolWorkspace';
import {useOnlineStatus} from './hooks/useOnlineStatus';
import {TRANSLATIONS} from './i18n/translations';
import {
  EncryptionUnavailableError,
  isVaultPasswordEnabled,
  lockVaultSession,
} from './services/cryptoStore';
import {listVaultDocuments, saveDocumentToVault} from './services/documentVaultDb';
import {
  addHistoryRecord,
  clearHistoryRecords,
  deleteHistoryRecord,
  getHistoryRecords,
} from './services/historyDb';
import {
  revokeAllTrackedObjectUrls,
  revokeExpiredObjectUrls,
} from './services/resourceManager';
import {
  getSecurityPolicy,
  validateFileSecurity,
  type SecurityPolicyConfig,
  type ValidatedFileKind,
} from './services/security';
import {getSecurityEvents, logSecurityEvent} from './services/securityLog';
import {
  TOOL_DEFINITIONS,
  type ActiveView,
  type HistoryRecord,
  type HistoryStatus,
  type LanguageCode,
  type ThemeMode,
  type ToastMessage,
  type ToolId,
} from './types';
import {generateId} from './utils/format';

const THEME_STORAGE_KEY = 'odc-theme';
const LANG_STORAGE_KEY = 'odc-lang';
const TOAST_DURATION_MS = 4500;
const SINGLE_FILE_DOC_KINDS = new Set<ValidatedFileKind>(['docx', 'pptx', 'xlsx', 'csv']);

function getInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
  } catch {
    // ignore
  }
  return 'system';
}

function getInitialLanguage(): LanguageCode {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'ta') return saved;
  } catch {
    // ignore
  }
  return 'en';
}

const VALID_TOOL_IDS = new Set<string>(TOOL_DEFINITIONS.map((t) => t.id));

function parseHashRoute(): {view: ActiveView; toolId?: ToolId} {
  const hash = window.location.hash || '#/';
  if (hash === '#/documents') return {view: 'documents'};
  if (hash === '#/history') return {view: 'history'};
  if (hash === '#/security') return {view: 'security'};
  if (hash === '#/settings') return {view: 'settings'};
  if (hash.startsWith('#/tool/')) {
    const candidate = hash.slice('#/tool/'.length).split(/[?#]/)[0];
    if (VALID_TOOL_IDS.has(candidate)) {
      return {view: 'tool', toolId: candidate as ToolId};
    }
  }
  return {view: 'dashboard'};
}

function buildHashRoute(view: ActiveView, toolId?: ToolId): string {
  if (view === 'documents') return '#/documents';
  if (view === 'history') return '#/history';
  if (view === 'security') return '#/security';
  if (view === 'settings') return '#/settings';
  if (view === 'tool' && toolId) return `#/tool/${toolId}`;
  return '#/';
}

export default function App() {
  const initialRoute = parseHashRoute();
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [language, setLanguage] = useState<LanguageCode>(getInitialLanguage);
  const [activeView, setActiveView] = useState<ActiveView>(initialRoute.view);
  const [activeTool, setActiveTool] = useState<ToolId>(initialRoute.toolId ?? 'image-to-pdf');
  const [preloadedFiles, setPreloadedFiles] = useState<File[]>([]);
  const [quickFiles, setQuickFiles] = useState<File[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [history, setHistory] = useState<HistoryRecord[]>([]);
  const [vaultCount, setVaultCount] = useState(0);
  const [securityEventCount, setSecurityEventCount] = useState(0);
  const [policy, setPolicy] = useState<SecurityPolicyConfig>(() => getSecurityPolicy());
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const heroFileInputRef = useRef<HTMLInputElement>(null);
  const toastTimersRef = useRef<
    Map<string, {timer: ReturnType<typeof setTimeout> | null; remaining: number; startedAt: number}>
  >(new Map());
  const isOnline = useOnlineStatus();
  const t = TRANSLATIONS[language];

  const refreshStudioMetrics = useCallback(async () => {
    try {
      const [docs, events] = await Promise.all([listVaultDocuments(), getSecurityEvents()]);
      const activeDocs = docs.filter((d) => d.deletedAt === null);
      setVaultCount(activeDocs.length);
      setSecurityEventCount(events.length);
    } catch {
      // Non-fatal if IndexedDB is unavailable
    }
  }, []);

  // Sync browser Back/Forward with hash route
  useEffect(() => {
    const handleHashChange = () => {
      const next = parseHashRoute();
      setActiveView(next.view);
      if (next.view === 'tool' && next.toolId) {
        setActiveTool(next.toolId);
      } else {
        setPreloadedFiles([]);
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigateRoute = useCallback((view: ActiveView, toolId?: ToolId) => {
    const targetHash = buildHashRoute(view, toolId);
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    setActiveView(view);
    if (view === 'tool' && toolId) {
      setActiveTool(toolId);
    }
  }, []);

  // Apply Light / Dark / System theme cleanly
  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyClass = () => {
      const shouldBeDark = theme === 'dark' || (theme === 'system' && mediaQuery.matches);
      document.documentElement.classList.toggle('dark', shouldBeDark);
      const themeMeta = document.querySelector('meta[name="theme-color"]');
      if (themeMeta) {
        themeMeta.setAttribute('content', shouldBeDark ? '#0f172a' : '#2563eb');
      }
    };

    applyClass();
    mediaQuery.addEventListener('change', applyClass);
    return () => mediaQuery.removeEventListener('change', applyClass);
  }, [theme]);

  // Persist language
  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // ignore
    }
    document.documentElement.lang = language;
  }, [language]);

  // Load IndexedDB conversion history, vault count, and security event count
  useEffect(() => {
    void getHistoryRecords().then(setHistory).catch(() => {});
    void refreshStudioMetrics();
  }, [refreshStudioMetrics]);

  // Periodic automatic cleanup for tracked Object URLs based on configured security policy
  useEffect(() => {
    const interval = setInterval(() => {
      revokeExpiredObjectUrls(policy.autoCleanupMinutes * 60_000);
    }, 60_000);
    return () => clearInterval(interval);
  }, [policy.autoCleanupMinutes]);

  // Inactivity auto-lock for password-protected vaults
  useEffect(() => {
    const minutes = Math.max(1, Math.min(60, policy.autoLockMinutes || 5));
    let timer: ReturnType<typeof setTimeout> | null = null;
    const resetTimer = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        void isVaultPasswordEnabled().then((enabled) => {
          if (enabled) lockVaultSession();
        });
      }, minutes * 60_000);
    };
    const events: (keyof WindowEventMap)[] = ['mousemove', 'keydown', 'pointerdown', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, {passive: true}));
    resetTimer();
    return () => {
      if (timer) clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [policy.autoLockMinutes]);

  // Final cleanup on app unmount
  useEffect(() => {
    return () => {
      revokeAllTrackedObjectUrls();
    };
  }, []);

  const dismissToast = useCallback((id: string) => {
    const entry = toastTimersRef.current.get(id);
    if (entry?.timer) clearTimeout(entry.timer);
    toastTimersRef.current.delete(id);
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const startToastTimer = useCallback(
    (id: string, duration: number) => {
      const existing = toastTimersRef.current.get(id);
      if (existing?.timer) clearTimeout(existing.timer);
      const startedAt = Date.now();
      const timer = setTimeout(() => {
        dismissToast(id);
      }, duration);
      toastTimersRef.current.set(id, {timer, remaining: duration, startedAt});
    },
    [dismissToast]
  );

  const pauseToast = useCallback((id: string) => {
    const entry = toastTimersRef.current.get(id);
    if (!entry || !entry.timer) return;
    clearTimeout(entry.timer);
    const elapsed = Date.now() - entry.startedAt;
    entry.timer = null;
    entry.remaining = Math.max(800, entry.remaining - elapsed);
  }, []);

  const resumeToast = useCallback(
    (id: string) => {
      const entry = toastTimersRef.current.get(id);
      if (!entry || entry.timer !== null) return;
      startToastTimer(id, entry.remaining);
    },
    [startToastTimer]
  );

  const notify = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = generateId();
      setToasts((prev) => [...prev, {id, type, title, description}]);
      startToastTimer(id, TOAST_DURATION_MS);
    },
    [startToastTimer]
  );

  const handleRecordHistory = useCallback(
    async (entry: {
      fileName: string;
      outputFileName: string;
      toolId: ToolId;
      conversionType: string;
      inputSize: number;
      outputSize: number;
      status: HistoryStatus;
      note?: string;
    }) => {
      try {
        const record: HistoryRecord = {
          id: generateId(),
          timestamp: Date.now(),
          ...entry,
        };
        await addHistoryRecord(record);
        setHistory((prev) => [record, ...prev]);
      } catch {
        // Non-fatal if IndexedDB quota is unavailable
      }
    },
    []
  );

  const handleSaveToVault = useCallback(
    async (blob: Blob, fileName: string, kind: ValidatedFileKind, toolId: ToolId) => {
      try {
        await saveDocumentToVault(blob, {
          name: fileName,
          kind,
          sourceToolId: toolId,
        });
        await refreshStudioMetrics();
        notify('success', t.vaultSavedSuccess, fileName);
      } catch (err) {
        if (err instanceof EncryptionUnavailableError) {
          notify('error', t.vaultEncryptionError);
        } else {
          notify('error', t.vaultSaveFailed);
        }
      }
    },
    [notify, refreshStudioMetrics, t.vaultEncryptionError, t.vaultSaveFailed, t.vaultSavedSuccess]
  );

  const handleDeleteHistory = async (id: string) => {
    try {
      await deleteHistoryRecord(id);
      setHistory((prev) => prev.filter((r) => r.id !== id));
    } catch {
      notify('error', t.historyActionFailed);
    }
  };

  const handleClearHistory = async () => {
    try {
      await clearHistoryRecords();
      setHistory([]);
    } catch {
      notify('error', t.historyActionFailed);
    }
  };

  const handleClearCachedData = async () => {
    try {
      localStorage.removeItem(THEME_STORAGE_KEY);
      localStorage.removeItem(LANG_STORAGE_KEY);
    } catch {
      // ignore
    }
    setTheme('system');
    setLanguage('en');
    notify('success', t.settingsCacheCleared);
  };

  const handleFullOfflineReset = async () => {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((reg) => reg.unregister()));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    try {
      localStorage.removeItem(THEME_STORAGE_KEY);
      localStorage.removeItem(LANG_STORAGE_KEY);
    } catch {
      // ignore
    }
    window.location.reload();
  };

  const handleHeroFileSelection = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const currentPolicy = getSecurityPolicy();
    const selected = Array.from(fileList);

    if (selected.length > currentPolicy.maxBatchFiles) {
      void logSecurityEvent({
        category: 'size_limit_exceeded',
        severity: 'block',
        toolId: 'hero-quick-select',
        rule: 'max_batch_files',
        detail: `count=${selected.length}`,
      });
      void refreshStudioMetrics();
      notify('error', t.secFileTooLargeMsg);
      return;
    }

    const checks = await Promise.all(
      selected.map((f) =>
        validateFileSecurity(
          f,
          ['pdf', 'docx', 'pptx', 'xlsx', 'csv', 'image', 'html', 'txt'],
          currentPolicy
        )
      )
    );

    const failed = checks.find((c) => !c.valid || !c.kind);
    if (failed) {
      void logSecurityEvent({
        category:
          failed.reason === 'size_limit_exceeded'
            ? 'size_limit_exceeded'
            : failed.reason === 'zip_bomb' || failed.reason === 'ooxml_structure_invalid'
              ? 'zip_bomb_blocked'
              : 'validation_blocked',
        severity: 'block',
        toolId: 'hero-quick-select',
        rule: failed.reason ?? 'invalid_file',
        detail: failed.detail,
      });
      void refreshStudioMetrics();
      notify('error', failed.reason === 'size_limit_exceeded' ? t.secFileTooLargeMsg : t.invalidFileError);
      return;
    }

    const uniqueKinds = new Set(checks.map((c) => c.kind!));
    const singleDocMixed =
      selected.length > 1 &&
      Array.from(uniqueKinds).some((k) => SINGLE_FILE_DOC_KINDS.has(k));

    if (uniqueKinds.size > 1 || singleDocMixed) {
      notify('error', t.quickSelectMixedError);
      return;
    }

    setQuickFiles(selected);
  };

  const openTool = (toolId: ToolId, files: File[] = []) => {
    setPreloadedFiles(files);
    navigateRoute('tool', toolId);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const handleExploreTools = () => {
    const el = document.getElementById('tools-directory');
    if (el) {
      el.scrollIntoView({behavior: 'smooth'});
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-14 lg:pb-0">
      <Sidebar
        t={t}
        activeView={activeView}
        activeCategory={categoryFilter}
        vaultCount={vaultCount}
        historyCount={history.length}
        securityEventCount={securityEventCount}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onNavigate={(view) => {
          if (view !== 'tool') setPreloadedFiles([]);
          navigateRoute(view);
          window.scrollTo({top: 0, behavior: 'smooth'});
        }}
        onSelectCategory={(cat) => {
          setCategoryFilter(cat);
        }}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <Header
          t={t}
          activeView={activeView}
          activeToolTitle={activeView === 'tool' ? t.tools[activeTool].name : undefined}
          onNavigate={(view) => {
            if (view !== 'tool') setPreloadedFiles([]);
            navigateRoute(view);
            window.scrollTo({top: 0, behavior: 'smooth'});
          }}
          onOpenMobileMenu={() => setMobileSidebarOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          language={language}
          onLanguageChange={setLanguage}
          theme={theme}
          onThemeChange={setTheme}
          isOnline={isOnline}
        />

        <main className="flex-1">
          {activeView === 'dashboard' && (
            <>
              <HeroSection
                t={t}
                onExploreTools={handleExploreTools}
                onSelectFiles={() => heroFileInputRef.current?.click()}
                onDropFiles={(files) => void handleHeroFileSelection(files)}
                onOpenDocuments={() => navigateRoute('documents')}
                onSelectTool={(id) => openTool(id, [])}
              />
              <ToolGrid
                t={t}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                category={categoryFilter}
                onCategoryChange={setCategoryFilter}
                onSelectTool={(id) => openTool(id, [])}
              />
            </>
          )}

          {activeView === 'tool' && (
            <ToolWorkspace
              key={activeTool}
              toolId={activeTool}
              initialFiles={preloadedFiles}
              t={t}
              onBack={() => {
                setPreloadedFiles([]);
                navigateRoute('dashboard');
              }}
              onRecordHistory={handleRecordHistory}
              onNotify={notify}
              onSaveToVault={handleSaveToVault}
            />
          )}

          {activeView === 'documents' && (
            <DocumentsView
              t={t}
              language={language}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onOpenInTool={(toolId, files) => openTool(toolId, files)}
              onNotify={notify}
              onVaultChanged={() => void refreshStudioMetrics()}
            />
          )}

          {activeView === 'history' && (
            <HistoryView
              t={t}
              language={language}
              records={history}
              onDeleteRecord={(id) => void handleDeleteHistory(id)}
              onClearAll={() => void handleClearHistory()}
              onOpenTools={() => navigateRoute('dashboard')}
              onNotify={notify}
            />
          )}

          {activeView === 'security' && (
            <SecurityView
              t={t}
              language={language}
              onNotify={notify}
              onVaultWiped={async () => {
                setHistory([]);
                await refreshStudioMetrics();
              }}
              onPolicyUpdated={(nextPolicy) => {
                setPolicy(nextPolicy);
                void refreshStudioMetrics();
              }}
            />
          )}

          {activeView === 'settings' && (
            <SettingsView
              t={t}
              theme={theme}
              onThemeChange={setTheme}
              language={language}
              onLanguageChange={setLanguage}
              historyCount={history.length}
              onClearHistory={handleClearHistory}
              onClearCachedData={handleClearCachedData}
              onFullOfflineReset={handleFullOfflineReset}
            />
          )}
        </main>
      </div>

      {/* Hidden quick-select file input triggered from Hero */}
      <input
        ref={heroFileInputRef}
        type="file"
        multiple
        accept=".pdf,.docx,.pptx,.xlsx,.csv,.html,.htm,.txt,.jpg,.jpeg,.png,.webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,text/html,text/plain,image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          void handleHeroFileSelection(e.target.files);
          e.target.value = '';
        }}
      />

      <QuickFileModal
        open={quickFiles.length > 0}
        files={quickFiles}
        t={t}
        onClose={() => setQuickFiles([])}
        onSelectTool={(toolId, files) => {
          setQuickFiles([]);
          openTool(toolId, files);
        }}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={dismissToast}
        onPause={pauseToast}
        onResume={resumeToast}
      />
    </div>
  );
}
