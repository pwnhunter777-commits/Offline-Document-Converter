import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  CheckCircle2,
  Download,
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import type {TranslationDictionary} from '../i18n/translations';
import {
  disableVaultPasswordLock,
  enableVaultPasswordLock,
  evaluatePasswordStrength,
  isVaultPasswordEnabled,
  isWebCryptoSupported,
  lockVaultSession,
  shredDeviceKey,
} from '../services/cryptoStore';
import {
  clearEntireVault,
  exportEncryptedVaultBackup,
  importEncryptedVaultBackup,
} from '../services/documentVaultDb';
import {clearHistoryRecords} from '../services/historyDb';
import {
  getTrackedObjectUrlCount,
  revokeAllTrackedObjectUrls,
} from '../services/resourceManager';
import {
  getSecurityPolicy,
  resetSecurityPolicy,
  saveSecurityPolicy,
  type SecurityPolicyConfig,
} from '../services/security';
import {
  clearSecurityEvents,
  getSecurityEvents,
  logSecurityEvent,
  type SecurityEventRecord,
} from '../services/securityLog';
import type {LanguageCode} from '../types';
import {downloadBlob, formatDate} from '../utils/format';
import {ConfirmDialog} from './ConfirmDialog';

interface SecurityViewProps {
  t: TranslationDictionary;
  language: LanguageCode;
  onNotify: (type: 'success' | 'error' | 'warning' | 'info', title: string, desc?: string) => void;
  onVaultWiped: () => Promise<void>;
  onPolicyUpdated?: (policy: SecurityPolicyConfig) => void;
}

export const SecurityView: React.FC<SecurityViewProps> = ({
  t,
  language,
  onNotify,
  onVaultWiped,
  onPolicyUpdated,
}) => {
  const [policy, setPolicy] = useState<SecurityPolicyConfig>(() => getSecurityPolicy());
  const [events, setEvents] = useState<SecurityEventRecord[]>([]);
  const [trackedUrlCount, setTrackedUrlCount] = useState<number>(() => getTrackedObjectUrlCount());
  const [confirmShred, setConfirmShred] = useState(false);

  const [lockEnabled, setLockEnabled] = useState(false);
  const [vaultPw, setVaultPw] = useState('');
  const [vaultPwBusy, setVaultPwBusy] = useState(false);

  const [backupPw, setBackupPw] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement>(null);

  const webCryptoSupported = isWebCryptoSupported();
  const vaultStrength = evaluatePasswordStrength(vaultPw);
  const backupStrength = evaluatePasswordStrength(backupPw);

  const refreshEvents = useCallback(async () => {
    const [loaded, enabled] = await Promise.all([getSecurityEvents(), isVaultPasswordEnabled()]);
    setEvents(loaded);
    setLockEnabled(enabled);
    setTrackedUrlCount(getTrackedObjectUrlCount());
  }, []);

  useEffect(() => {
    void refreshEvents();
  }, [refreshEvents]);

  const handleSavePolicy = async (e: React.FormEvent) => {
    e.preventDefault();
    const saved = saveSecurityPolicy(policy);
    setPolicy(saved);
    onPolicyUpdated?.(saved);
    await logSecurityEvent({
      category: 'policy_updated',
      severity: 'info',
      rule: 'policy_saved',
      detail: `maxMb=${saved.maxFileSizeMb},batch=${saved.maxBatchFiles},lockMin=${saved.autoLockMinutes}`,
    });
    onNotify('success', t.secPolicySaved);
    await refreshEvents();
  };

  const handleResetPolicy = async () => {
    const defaults = resetSecurityPolicy();
    setPolicy(defaults);
    onPolicyUpdated?.(defaults);
    await logSecurityEvent({
      category: 'policy_updated',
      severity: 'info',
      rule: 'policy_reset',
    });
    onNotify('info', t.secPolicySaved);
    await refreshEvents();
  };

  const handleEnableVaultLock = async () => {
    if (vaultPw.length < 6) {
      onNotify('warning', t.vaultPasswordTooShort);
      return;
    }
    setVaultPwBusy(true);
    try {
      await enableVaultPasswordLock(vaultPw);
      setVaultPw('');
      setLockEnabled(true);
      await logSecurityEvent({
        category: 'policy_updated',
        severity: 'info',
        rule: 'vault_password_enabled',
      });
      onNotify('success', t.vaultLockEnabledToast);
      await refreshEvents();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : t.vaultEncryptionError);
    } finally {
      setVaultPwBusy(false);
    }
  };

  const handleDisableVaultLock = async () => {
    if (!vaultPw) {
      onNotify('warning', t.vaultPasswordPlaceholder);
      return;
    }
    setVaultPwBusy(true);
    try {
      const ok = await disableVaultPasswordLock(vaultPw);
      if (!ok) {
        onNotify('error', t.passwordIncorrectError);
        return;
      }
      setVaultPw('');
      setLockEnabled(false);
      await logSecurityEvent({
        category: 'policy_updated',
        severity: 'warn',
        rule: 'vault_password_disabled',
      });
      onNotify('info', t.vaultLockDisabledToast);
      await refreshEvents();
    } finally {
      setVaultPwBusy(false);
    }
  };

  const handleExportBackup = async () => {
    if (backupPw.length < 6) {
      onNotify('warning', t.vaultPasswordTooShort);
      return;
    }
    setBackupBusy(true);
    try {
      const blob = await exportEncryptedVaultBackup(backupPw);
      const name = `document_vault_backup_${new Date().toISOString().slice(0, 10)}.odcvault`;
      if (!downloadBlob(blob, name)) {
        onNotify('error', t.downloadFailedError);
      } else {
        onNotify('success', t.secBackupExportedToast, name);
      }
      await refreshEvents();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : t.conversionFailed);
    } finally {
      setBackupBusy(false);
    }
  };

  const handleRestoreBackup = async (file: File | undefined) => {
    if (!file) return;
    if (backupPw.length < 6) {
      onNotify('warning', t.vaultPasswordTooShort);
      return;
    }
    setBackupBusy(true);
    try {
      const res = await importEncryptedVaultBackup(file, backupPw);
      await onVaultWiped();
      await refreshEvents();
      onNotify(
        'success',
        t.secBackupRestoredToast,
        `${res.docsRestored} docs · ${res.foldersRestored} folders${
          res.skippedIntegrity > 0 ? ` · ${res.skippedIntegrity} skipped` : ''
        }`
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : t.corruptedFileError);
    } finally {
      setBackupBusy(false);
    }
  };

  const handleCleanTempMemory = () => {
    const cleared = revokeAllTrackedObjectUrls();
    setTrackedUrlCount(getTrackedObjectUrlCount());
    onNotify('success', t.secCleanedToast, `URLs revoked: ${cleared}`);
  };

  const handleShredAndWipe = async () => {
    setConfirmShred(false);
    await shredDeviceKey();
    await Promise.all([clearEntireVault(), clearHistoryRecords(), clearSecurityEvents()]);
    revokeAllTrackedObjectUrls();
    await logSecurityEvent({
      category: 'key_shredded',
      severity: 'warn',
      rule: 'device_key_shredded',
    });
    await onVaultWiped();
    await refreshEvents();
    onNotify('success', t.secKeyShreddedToast);
  };

  const handleExportEvents = () => {
    const payload = JSON.stringify(events, null, 2);
    if (
      !downloadBlob(
        new Blob([payload], {type: 'application/json'}),
        `studio_security_log_${new Date().toISOString().slice(0, 10)}.json`
      )
    ) {
      onNotify('error', t.downloadFailedError);
    }
  };

  const strengthColor = (level: string) =>
    level === 'strong'
      ? 'bg-emerald-500'
      : level === 'good'
        ? 'bg-blue-500'
        : level === 'fair'
          ? 'bg-amber-500'
          : 'bg-rose-500';

  const safeguards = [
    {
      label: 'File signature, MIME, extension & archive safety checks',
      status: 'Active on upload and Vault import',
      active: true,
    },
    {
      label: 'Preview content sanitization (strips scripts & unsafe URLs)',
      status: 'Active on Word, Excel, Slide & HTML previews',
      active: true,
    },
    {
      label: 'Encrypted local storage (device key in browser keystore)',
      status:
        webCryptoSupported && policy.encryptLocalRecords
          ? 'Protected'
          : webCryptoSupported
            ? 'Turned off in settings'
            : 'Unavailable in this browser',
      active: webCryptoSupported && policy.encryptLocalRecords,
    },
    {
      label: 'Vault password lock (in-memory unlock key only)',
      status: lockEnabled ? `Enabled (auto-lock ${policy.autoLockMinutes}m)` : 'Not configured',
      active: lockEnabled,
    },
    {
      label: 'Integrity verification & secure deletion',
      status: 'SHA-256 checks on read/restore · overwrite before delete',
      active: true,
    },
    {
      label: 'PDF password storage policy',
      status: 'Never saved to disk',
      active: true,
    },
  ];

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t.secTitle}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{t.secSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={handleCleanTempMemory}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <Trash2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <span>
            {t.secCleanNowBtn} (<span className="font-mono tabular-nums">{trackedUrlCount}</span>)
          </span>
        </button>
      </div>

      {/* Vault Password Protection */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {t.secVaultLockTitle}
            </h2>
          </div>
          {lockEnabled && (
            <button
              type="button"
              onClick={() => {
                lockVaultSession();
                onNotify('info', t.vaultLockedTitle);
              }}
              className="min-h-[36px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t.vaultLockNowBtn}
            </button>
          )}
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">{t.secVaultLockDesc}</p>

        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
          <div className="flex-1 w-full space-y-1.5">
            <input
              type="password"
              value={vaultPw}
              onChange={(e) => setVaultPw(e.target.value)}
              placeholder={lockEnabled ? t.secCurrentPasswordPlaceholder : t.vaultPasswordPlaceholder}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
            />
            {vaultPw && (
              <div className="flex items-center gap-2">
                <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all ${strengthColor(vaultStrength.level)}`}
                    style={{width: `${Math.max(15, (vaultStrength.score / 4) * 100)}%`}}
                  />
                </div>
                <span className="text-[11px] font-medium capitalize text-slate-500">
                  {vaultStrength.level}
                </span>
              </div>
            )}
          </div>
          {!lockEnabled ? (
            <button
              type="button"
              disabled={vaultPwBusy || !webCryptoSupported}
              onClick={() => void handleEnableVaultLock()}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>{t.secEnableLockBtn}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={vaultPwBusy}
              onClick={() => void handleDisableVaultLock()}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 rounded-xl border border-rose-200 dark:border-rose-900/70 text-rose-600 dark:text-rose-400 text-sm font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-50 cursor-pointer"
            >
              <Unlock className="w-4 h-4" />
              <span>{t.secDisableLockBtn}</span>
            </button>
          )}
        </div>
      </div>

      {/* Encrypted Backup & Restore */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {t.secBackupTitle}
          </h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">{t.secBackupDesc}</p>

        <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-end">
          <div className="flex-1 w-full space-y-1.5">
            <input
              type="password"
              value={backupPw}
              onChange={(e) => setBackupPw(e.target.value)}
              placeholder={t.secBackupPassphrasePlaceholder}
              className="w-full h-11 px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
            />
            {backupPw && (
              <div className="flex items-center gap-2">
                <div className="flex-1 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all ${strengthColor(backupStrength.level)}`}
                    style={{width: `${Math.max(15, (backupStrength.score / 4) * 100)}%`}}
                  />
                </div>
                <span className="text-[11px] font-medium capitalize text-slate-500">
                  {backupStrength.level}
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            disabled={backupBusy || !webCryptoSupported}
            onClick={() => void handleExportBackup()}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{t.secExportBackupBtn}</span>
          </button>
          <input
            ref={restoreInputRef}
            type="file"
            accept=".odcvault,application/json"
            className="hidden"
            onChange={(e) => {
              void handleRestoreBackup(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={backupBusy || !webCryptoSupported}
            onClick={() => restoreInputRef.current?.click()}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            <span>{t.secRestoreBackupBtn}</span>
          </button>
        </div>
      </div>

      {/* Verified Runtime Safeguards */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {t.secSafeguardsTitle}
          </h2>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {safeguards.map((item) => (
            <div key={item.label} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    item.active ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-500'
                  }`}
                />
                <span className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  {item.label}
                </span>
              </div>
              <span className="text-xs font-mono text-slate-500 dark:text-slate-400 pl-6 sm:pl-0">
                {item.status}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Configurable Resource Limits & Privacy Policy */}
      <form
        onSubmit={(e) => void handleSavePolicy(e)}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
      >
        <div className="flex items-center gap-2">
          <Sliders className="w-5 h-5 text-blue-600 dark:text-blue-400" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            {t.secPolicyTitle}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              {t.secMaxFileSizeLabel}
            </label>
            <input
              type="number"
              min={10}
              max={500}
              value={policy.maxFileSizeMb}
              onChange={(e) =>
                setPolicy((p) => ({...p, maxFileSizeMb: Number(e.target.value) || 10}))
              }
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              {t.secMaxBatchFilesLabel}
            </label>
            <input
              type="number"
              min={2}
              max={100}
              value={policy.maxBatchFiles}
              onChange={(e) =>
                setPolicy((p) => ({...p, maxBatchFiles: Number(e.target.value) || 2}))
              }
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              {t.secMaxZipExpandedLabel}
            </label>
            <input
              type="number"
              min={20}
              max={500}
              value={policy.maxZipExpandedMb}
              onChange={(e) =>
                setPolicy((p) => ({...p, maxZipExpandedMb: Number(e.target.value) || 20}))
              }
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              {t.secAutoCleanLabel}
            </label>
            <input
              type="number"
              min={5}
              max={240}
              value={policy.autoCleanupMinutes}
              onChange={(e) =>
                setPolicy((p) => ({...p, autoCleanupMinutes: Number(e.target.value) || 5}))
              }
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              {t.secAutoLockLabel}
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={policy.autoLockMinutes}
              onChange={(e) =>
                setPolicy((p) => ({...p, autoLockMinutes: Number(e.target.value) || 5}))
              }
              className="w-full h-11 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <div className="space-y-3 pt-2">
          <label className="flex items-center gap-3 text-sm text-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={policy.stripMetadataOnExport}
              onChange={(e) =>
                setPolicy((p) => ({...p, stripMetadataOnExport: e.target.checked}))
              }
              className="w-4 h-4 rounded border-slate-300 text-blue-600"
            />
            <span>{t.secStripMetadataLabel}</span>
          </label>

          <label className="flex items-center gap-3 text-sm text-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={policy.encryptLocalRecords}
              disabled={!webCryptoSupported}
              onChange={(e) =>
                setPolicy((p) => ({...p, encryptLocalRecords: e.target.checked}))
              }
              className="w-4 h-4 rounded border-slate-300 text-blue-600 disabled:opacity-40"
            />
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>{t.secEncryptStorageLabel}</span>
            </span>
          </label>
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors cursor-pointer"
            >
              <span>{t.secSavePolicyBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleResetPolicy()}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t.confirmCancel} / Reset
            </button>
          </div>

          <button
            type="button"
            onClick={() => setConfirmShred(true)}
            className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-900/70 text-sm font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
          >
            <KeyRound className="w-4 h-4" />
            <span>{t.secShredKeyBtn}</span>
          </button>
        </div>
      </form>

      {/* Non-content Security Event Log */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-blue-600 dark:text-blue-400" />
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              {t.secEventsTitle} (<span className="font-mono tabular-nums">{events.length}</span>)
            </h2>
          </div>

          {events.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportEvents}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.secExportEventsBtn}</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  await clearSecurityEvents();
                  await refreshEvents();
                }}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900/70 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{t.secClearEventsBtn}</span>
              </button>
            </div>
          )}
        </div>

        {events.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400 py-4">{t.secEventsEmpty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-4 font-semibold">{t.historyColDate}</th>
                  <th className="py-2 pr-4 font-semibold">Severity</th>
                  <th className="py-2 pr-4 font-semibold">Category</th>
                  <th className="py-2 pr-4 font-semibold">Rule</th>
                  <th className="py-2 font-semibold">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {events.slice(0, 50).map((ev) => (
                  <tr key={ev.id}>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDate(ev.timestamp, language)}
                    </td>
                    <td className="py-2.5 pr-4 uppercase font-semibold">
                      <span
                        className={
                          ev.severity === 'block'
                            ? 'text-rose-600 dark:text-rose-400'
                            : ev.severity === 'warn'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-blue-600 dark:text-blue-400'
                        }
                      >
                        {ev.severity}
                      </span>
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-slate-800 dark:text-slate-200">
                      {ev.category}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-slate-700 dark:text-slate-300">
                      {ev.rule}
                    </td>
                    <td className="py-2.5 font-mono text-slate-500 dark:text-slate-400">
                      {[ev.toolId, ev.detail].filter(Boolean).join(' · ') || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmShred}
        message={t.secShredKeyConfirm}
        t={t}
        onCancel={() => setConfirmShred(false)}
        onConfirm={() => void handleShredAndWipe()}
      />
    </section>
  );
};
