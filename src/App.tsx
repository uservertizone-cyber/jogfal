import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Building2,
  Database,
  History,
  Info,
  LayoutDashboard,
  RefreshCw,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  ActivityLog,
  ActivityType,
  NavTab,
  Participant,
  ParticipantFilter,
  SyncConfig,
  SyncMeta,
  ToastItem,
} from './types';
import {
  DEFAULT_SHEET_NAME,
  DEFAULT_SHEET_URL,
  fetchFromAppsScript,
  mergeParticipantsPreservingHandover,
  parseUploadedFile,
  pushActionToAppsScript,
  smartLoadDatabase,
} from './utils/sheetsSync';
import { BrandEmblem } from './components/BrandEmblem';
import { DashboardView } from './components/DashboardView';
import { ParticipantsView } from './components/ParticipantsView';
import { PicCollectiveView } from './components/PicCollectiveView';
import { SyncImportView } from './components/SyncImportView';
import { ActivityLogView } from './components/ActivityLogView';
import { ParticipantDetailDrawer } from './components/ParticipantDetailDrawer';
import { AddParticipantModal } from './components/AddParticipantModal';
import { ToastContainer } from './components/ToastContainer';

const STORAGE_KEYS = {
  participants: 'jm2026_participants_v1',
  logs: 'jm2026_logs_v1',
  config: 'jm2026_sync_config_v1',
  logo: 'jm2026_custom_logo_v1',
};

const DEFAULT_CONFIG: SyncConfig = {
  sheetUrl: DEFAULT_SHEET_URL,
  sheetName: DEFAULT_SHEET_NAME,
  appsScriptUrl: '',
  autoSyncEnabled: true,
  autoSyncIntervalSec: 15,
  panitiaName: '',
};

function safeReadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [participants, setParticipants] = useState<Participant[]>(() =>
    safeReadStorage<Participant[]>(STORAGE_KEYS.participants, [])
  );
  const [logs, setLogs] = useState<ActivityLog[]>(() =>
    safeReadStorage<ActivityLog[]>(STORAGE_KEYS.logs, [])
  );
  const [syncConfig, setSyncConfig] = useState<SyncConfig>(() => ({
    ...DEFAULT_CONFIG,
    ...safeReadStorage<Partial<SyncConfig>>(STORAGE_KEYS.config, {}),
  }));
  const [customLogoUrl, setCustomLogoUrl] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEYS.logo);
    } catch {
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState<NavTab>('dashboard');
  const [activeFilter, setActiveFilter] = useState<ParticipantFilter>('semua');
  const [activeMapFilter, setActiveMapFilter] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedParticipantId, setSelectedParticipantId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMeta, setSyncMeta] = useState<SyncMeta>({
    source: 'local_bundled',
    lastSyncedAt: null,
    statusMessage: 'Memuat database Jogja Menghafal 2026...',
    isFallbackBannerVisible: false,
    pendingWrites: 0,
  });

  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const bannerUploadInputRef = useRef<HTMLInputElement>(null);

  // Persist state to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.participants, JSON.stringify(participants));
    } catch {
      // ignore storage quota errors
    }
  }, [participants]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(logs.slice(0, 250)));
    } catch {
      // ignore
    }
  }, [logs]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.config, JSON.stringify(syncConfig));
    } catch {
      // ignore
    }
  }, [syncConfig]);

  const handleUploadLogo = useCallback((dataUrl: string | null) => {
    setCustomLogoUrl(dataUrl);
    try {
      if (dataUrl) window.localStorage.setItem(STORAGE_KEYS.logo, dataUrl);
      else window.localStorage.removeItem(STORAGE_KEYS.logo);
    } catch {
      // ignore
    }
  }, []);

  const addToast = useCallback(
    (item: Omit<ToastItem, 'id'>, durationMs = 5500) => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [{ ...item, id }, ...prev].slice(0, 3));
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, durationMs);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const appendLog = useCallback(
    (type: ActivityType, title: string, detail: string, actor?: string, count?: number) => {
      const entry: ActivityLog = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        type,
        title,
        detail,
        actor: actor || syncConfig.panitiaName || undefined,
        count,
      };
      setLogs((prev) => [entry, ...prev].slice(0, 250));
    },
    [syncConfig.panitiaName]
  );

  // Smart Database Sync
  const runSync = useCallback(
    async (silent = false) => {
      setIsSyncing(true);
      try {
        const result = await smartLoadDatabase({
          sheetUrl: syncConfig.sheetUrl,
          sheetName: syncConfig.sheetName,
          appsScriptUrl: syncConfig.appsScriptUrl,
        });

        setParticipants((prev) =>
          mergeParticipantsPreservingHandover(
            result.participants,
            prev,
            result.source === 'apps_script'
          )
        );

        const now = new Date().toISOString();
        setSyncMeta({
          source: result.source,
          lastSyncedAt: now,
          statusMessage: result.message,
          isFallbackBannerVisible:
            result.source === 'local_bundled' || result.source === 'seed',
          fallbackReason: result.fallbackReason,
          pendingWrites: 0,
        });

        if (!silent) {
          appendLog('sync', 'Sinkronisasi Database', result.message);
          addToast({
            title:
              result.source === 'apps_script' || result.source === 'google_sheets'
                ? 'Database berhasil disinkronkan'
                : 'Data lokal siap digunakan',
            description: result.message,
          });
        }
      } catch (err) {
        if (!silent) {
          addToast({
            title: 'Sinkronisasi tertunda',
            description:
              err instanceof Error ? err.message : 'Periksa koneksi internet atau unggah file Excel.',
          });
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [syncConfig.sheetUrl, syncConfig.sheetName, syncConfig.appsScriptUrl, appendLog, addToast]
  );

  // Initial smart load on mount
  const didInitRef = useRef(false);
  useEffect(() => {
    if (didInitRef.current) return;
    didInitRef.current = true;
    void runSync(true);
  }, [runSync]);

  // Real-time background polling when Apps Script URL & auto-sync are enabled
  useEffect(() => {
    if (!syncConfig.autoSyncEnabled || !syncConfig.appsScriptUrl.trim().startsWith('http')) {
      return;
    }
    const intervalMs = Math.max(10, syncConfig.autoSyncIntervalSec || 15) * 1000;
    const timer = window.setInterval(async () => {
      try {
        const remote = await fetchFromAppsScript(syncConfig.appsScriptUrl.trim());
        setParticipants((prev) => mergeParticipantsPreservingHandover(remote, prev, true));
        setSyncMeta((prev) => ({
          ...prev,
          source: 'apps_script',
          lastSyncedAt: new Date().toISOString(),
          statusMessage: `Tersinkron otomatis via Apps Script (${remote.length} peserta)`,
          isFallbackBannerVisible: false,
        }));
      } catch {
        // Silent retry on next interval
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [syncConfig.autoSyncEnabled, syncConfig.appsScriptUrl, syncConfig.autoSyncIntervalSec]);

  // Background push helper to Apps Script (non-blocking optimistic UI)
  const syncWriteIfConfigured = useCallback(
    async (
      payload: Parameters<typeof pushActionToAppsScript>[1],
      notifyError = false
    ) => {
      if (!syncConfig.appsScriptUrl.trim().startsWith('http')) return;
      const res = await pushActionToAppsScript(syncConfig.appsScriptUrl.trim(), payload);
      if (!res.ok && notifyError) {
        addToast({
          title: 'Tersimpan lokal (Apps Script offline)',
          description: res.message,
        });
      }
    },
    [syncConfig.appsScriptUrl, addToast]
  );

  // 1-Tap Quick Handover with Undo Toast
  const handleQuickHandover = useCallback(
    (participant: Participant) => {
      const prevSnapshot = { ...participant };
      const now = new Date().toISOString();
      const receiver =
        participant.kategori === 'instansi' && participant.picNama
          ? participant.picNama
          : participant.namaSantri;

      const updated: Participant = {
        ...participant,
        sudahDiambil: true,
        namaPengambil: receiver,
        waktuAmbil: now,
        updatedAt: now,
      };

      setParticipants((prev) => prev.map((p) => (p.id === participant.id ? updated : p)));

      appendLog(
        'handover',
        `Serah Terima ${participant.noSertifikat}`,
        `${participant.namaSantri} (${participant.sekolah})`,
        receiver
      );

      void syncWriteIfConfigured({
        action: 'updateParticipant',
        participant: updated,
        panitia: syncConfig.panitiaName,
      });

      addToast({
        title: `Diserahkan: ${participant.namaSantri}`,
        description: `${participant.noSertifikat} · Penerima: ${receiver}`,
        undoLabel: 'Batalkan (Undo)',
        undoAction: () => {
          const undoTime = new Date().toISOString();
          const reverted: Participant = { ...prevSnapshot, updatedAt: undoTime };
          setParticipants((prev) => prev.map((p) => (p.id === prevSnapshot.id ? reverted : p)));
          appendLog(
            'undo',
            `Batal Serah Terima ${prevSnapshot.noSertifikat}`,
            `Status ${prevSnapshot.namaSantri} dikembalikan ke Belum Diambil`
          );
          void syncWriteIfConfigured({
            action: 'updateParticipant',
            participant: reverted,
            panitia: syncConfig.panitiaName,
          });
        },
      });
    },
    [appendLog, addToast, syncWriteIfConfigured, syncConfig.panitiaName]
  );

  // Save Participant Changes from Detail Drawer
  const handleSaveParticipant = useCallback(
    (updated: Participant, actionKind: 'handover' | 'undo' | 'revision' | 'update') => {
      setParticipants((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));

      if (actionKind === 'handover') {
        appendLog(
          'handover',
          `Serah Terima ${updated.noSertifikat}`,
          `${updated.namaSantri} — ${updated.sekolah}`,
          updated.namaPengambil
        );
        addToast({
          title: 'Serah terima tercatat',
          description: `${updated.noSertifikat} · ${updated.namaSantri}`,
        });
      } else if (actionKind === 'undo') {
        appendLog(
          'undo',
          `Undo Pengambilan ${updated.noSertifikat}`,
          `${updated.namaSantri} dikembalikan ke Belum Diambil`
        );
        addToast({
          title: 'Status pengambilan dibatalkan',
          description: `${updated.noSertifikat} kembali berstatus Belum Diambil.`,
        });
      } else if (actionKind === 'revision') {
        appendLog(
          'revision',
          `Revisi Ejaan ${updated.noSertifikat}`,
          `${updated.namaSantri} -> ${updated.revisiNama || '(Tandai Cetak Ulang)'}`
        );
        addToast({
          title: 'Revisi ejaan disimpan',
          description: `${updated.noSertifikat} ditandai Perlu Cetak Ulang.`,
        });
      } else {
        addToast({
          title: 'Perubahan peserta disimpan',
          description: updated.noSertifikat,
        });
      }

      void syncWriteIfConfigured({
        action: 'updateParticipant',
        participant: updated,
        panitia: syncConfig.panitiaName,
      });
    },
    [appendLog, addToast, syncWriteIfConfigured, syncConfig.panitiaName]
  );

  // Bulk Collective Handover (PIC Mode)
  const handleBulkHandover = useCallback(
    (participantIds: string[], receiverName: string, note: string, groupLabel: string) => {
      const idSet = new Set(participantIds);
      const now = new Date().toISOString();
      const updatedBatch: Participant[] = [];

      setParticipants((prev) =>
        prev.map((p) => {
          if (!idSet.has(p.id)) return p;
          const nextItem: Participant = {
            ...p,
            sudahDiambil: true,
            namaPengambil: receiverName,
            waktuAmbil: now,
            catatan: note || p.catatan,
            updatedAt: now,
          };
          updatedBatch.push(nextItem);
          return nextItem;
        })
      );

      appendLog(
        'collective',
        `Kolektif PIC (${participantIds.length} sertifikat)`,
        groupLabel,
        receiverName,
        participantIds.length
      );

      void syncWriteIfConfigured({
        action: 'bulkHandover',
        participants: updatedBatch,
        namaPengambil: receiverName,
        waktuAmbil: now,
        catatan: note,
        panitia: syncConfig.panitiaName,
      });

      addToast({
        title: `${participantIds.length} sertifikat diserahkan kolektif`,
        description: `Penerima: ${receiverName} · ${groupLabel}`,
      });
    },
    [appendLog, addToast, syncWriteIfConfigured, syncConfig.panitiaName]
  );

  // Add Supplementary Participant
  const handleAddParticipant = useCallback(
    (newP: Participant) => {
      setParticipants((prev) => [...prev, newP].sort((a, b) => a.no - b.no));
      appendLog(
        'add',
        `Peserta Susulan ${newP.noSertifikat}`,
        `${newP.namaSantri} (${newP.sekolah})`,
        newP.sudahDiambil ? newP.namaPengambil : undefined
      );

      void syncWriteIfConfigured({
        action: 'addParticipant',
        participant: newP,
        panitia: syncConfig.panitiaName,
      });

      addToast({
        title: 'Peserta susulan ditambahkan',
        description: `${newP.noSertifikat} — ${newP.namaSantri}`,
      });
    },
    [appendLog, addToast, syncWriteIfConfigured, syncConfig.panitiaName]
  );

  // Upload Excel / CSV File
  const handleUploadFile = useCallback(
    async (file: File) => {
      try {
        const { participants: imported, sheetUsed } = await parseUploadedFile(
          file,
          syncConfig.sheetName
        );
        if (imported.length === 0) {
          addToast({
            title: 'Data tidak terbaca',
            description: 'Pastikan file memiliki kolom NAMA SANTRI dan NO SERTIFIKAT.',
          });
          return;
        }

        setParticipants((prev) => mergeParticipantsPreservingHandover(imported, prev, false));
        const now = new Date().toISOString();
        setSyncMeta({
          source: 'uploaded_file',
          lastSyncedAt: now,
          statusMessage: `Diimpor dari ${file.name} (sheet ${sheetUsed}, ${imported.length} peserta)`,
          isFallbackBannerVisible: false,
          pendingWrites: 0,
        });

        appendLog(
          'import',
          `Import File (${imported.length} peserta)`,
          `${file.name} — sheet ${sheetUsed}`
        );

        addToast({
          title: `Berhasil memuat ${imported.length} peserta`,
          description: `Dibaca dari ${file.name} (${sheetUsed}). Status ambil sebelumnya tetap aman.`,
        });
      } catch (err) {
        addToast({
          title: 'Gagal membaca file',
          description: err instanceof Error ? err.message : 'Format file tidak didukung.',
        });
      }
    },
    [syncConfig.sheetName, appendLog, addToast]
  );

  // Test & Pull Apps Script Connection
  const handleTestAppsScript = useCallback(
    async (url: string) => {
      try {
        const remote = await fetchFromAppsScript(url);
        setParticipants((prev) => mergeParticipantsPreservingHandover(remote, prev, true));
        setSyncMeta({
          source: 'apps_script',
          lastSyncedAt: new Date().toISOString(),
          statusMessage: `Terhubung real-time ke Apps Script (${remote.length} peserta)`,
          isFallbackBannerVisible: false,
          pendingWrites: 0,
        });
        appendLog('sync', 'Koneksi Apps Script Aktif', `Berhasil menarik ${remote.length} peserta.`);
        addToast({
          title: 'Apps Script terhubung!',
          description: `Berhasil menarik ${remote.length} peserta. Sinkronisasi dua arah kini aktif.`,
        });
      } catch (err) {
        addToast({
          title: 'Gagal terhubung ke Apps Script',
          description:
            err instanceof Error
              ? err.message
              : 'Pastikan deployment Web App diatur ke "Siapa saja (Anyone)".',
        });
      }
    },
    [appendLog, addToast]
  );

  // Push Full State to Apps Script
  const handlePushAllToAppsScript = useCallback(async () => {
    setIsSyncing(true);
    try {
      const res = await pushActionToAppsScript(syncConfig.appsScriptUrl, {
        action: 'syncAll',
        participants,
        panitia: syncConfig.panitiaName,
      });
      if (res.ok) {
        appendLog('sync', 'Push Penuh ke Spreadsheet', res.message);
        addToast({
          title: 'Seluruh status terkirim ke Spreadsheet',
          description: res.message,
        });
      } else {
        addToast({
          title: 'Gagal mengirim ke Apps Script',
          description: res.message,
        });
      }
    } finally {
      setIsSyncing(false);
    }
  }, [syncConfig.appsScriptUrl, syncConfig.panitiaName, participants, appendLog, addToast]);

  const handleJumpToFilter = useCallback(
    (filter: ParticipantFilter, mapFilter: number | null = null) => {
      setActiveFilter(filter);
      setActiveMapFilter(mapFilter);
      setActiveTab('peserta');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const selectedParticipant =
    participants.find((p) => p.id === selectedParticipantId) ?? null;

  const totalCount = participants.length;
  const takenCount = participants.filter((p) => p.sudahDiambil).length;

  const DESKTOP_NAV: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'peserta', label: 'Data Peserta', icon: Users },
    { id: 'pic', label: 'Mode Kolektif PIC', icon: Building2 },
    { id: 'sinkronisasi', label: 'Sinkronisasi & Import', icon: Database },
    { id: 'log', label: 'Log Aktivitas', icon: History },
  ];

  const MOBILE_TABS: { id: NavTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
    { id: 'peserta', label: 'Peserta', icon: Users },
    { id: 'pic', label: 'PIC', icon: Building2 },
    { id: 'sinkronisasi', label: 'Data', icon: Database },
  ];

  const pageTitleMap: Record<NavTab, string> = {
    dashboard: 'Dashboard',
    peserta: 'Data Peserta',
    pic: 'Mode Kolektif PIC',
    sinkronisasi: 'Sinkronisasi & Import',
    log: 'Log Aktivitas',
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#18181B] flex flex-col lg:flex-row">
      {/* Hidden input for 1-click upload from fallback banner */}
      <input
        ref={bannerUploadInputRef}
        type="file"
        accept=".xlsx,.xls,.csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleUploadFile(f);
          e.target.value = '';
        }}
      />

      {/* DESKTOP LEFT SIDEBAR */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-[#EFECE6] z-30">
        {/* Brand Header */}
        <div className="px-5 py-6 border-b border-[#F3EFE8] flex items-center gap-3">
          <BrandEmblem customLogoUrl={customLogoUrl} size="md" />
          <div className="min-w-0">
            <div className="text-[15px] font-extrabold tracking-tight text-[#18181B] truncate">
              Jogja Menghafal
            </div>
            <div className="text-xs font-medium text-[#8A6508] tabular-nums">
              Distribusi Sertifikat 2026
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {DESKTOP_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`w-full h-11 px-3.5 rounded-xl flex items-center gap-3 text-sm transition-all cursor-pointer relative ${
                  isActive
                    ? 'bg-[#FDF8EB] text-[#8A6508] font-bold'
                    : 'text-[#475569] font-medium hover:bg-[#FAF9F6] hover:text-[#18181B]'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${
                    isActive ? 'text-[#B8860B]' : 'text-[#94A3B8]'
                  }`}
                />
                <span className="truncate whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Bottom Compact Summary */}
        <div className="p-4 border-t border-[#F3EFE8] space-y-3">
          <div className="px-3 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EFECE6]">
            <div className="flex items-center justify-between text-xs text-[#64748B] mb-1.5">
              <span>Progres Serah Terima</span>
              <span className="font-bold text-[#18181B] tabular-nums">
                {totalCount > 0 ? Math.round((takenCount / totalCount) * 100) : 0}%
              </span>
            </div>
            <div className="h-1.5 bg-[#EBE6DA] rounded-full overflow-hidden">
              <div
                className="h-full gold-gradient-bar rounded-full transition-all duration-500"
                style={{
                  width: `${totalCount > 0 ? (takenCount / totalCount) * 100 : 0}%`,
                }}
              />
            </div>
            <div className="mt-1.5 text-[11px] text-[#64748B] tabular-nums">
              {takenCount} dari {totalCount} sertifikat
            </div>
          </div>
        </div>
      </aside>

      {/* MAIN COLUMN */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* MOBILE TOP APP BAR (< lg) */}
        <header className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-white/95 backdrop-blur-md border-b border-[#EFECE6] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandEmblem customLogoUrl={customLogoUrl} size="sm" />
            <span className="text-[15px] font-bold tracking-tight text-[#18181B] truncate">
              Jogja Menghafal 2026
            </span>
          </div>

          <button
            type="button"
            disabled={isSyncing}
            onClick={() => void runSync(false)}
            aria-label="Sinkronkan Database"
            className="min-h-[40px] px-3 rounded-xl bg-[#FDF8EB] border border-[#F3E2B3] text-[#8A6508] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>Sinkron</span>
          </button>
        </header>

        {/* DESKTOP TOP BAR (lg+) */}
        <header className="hidden lg:flex items-center justify-between gap-8 px-8 h-16 bg-white/80 backdrop-blur-md border-b border-[#EFECE6] sticky top-0 z-20">
          <div className="flex items-center gap-2 text-sm whitespace-nowrap shrink-0">
            <span className="text-[#64748B]">Jogja Menghafal 2026</span>
            <span className="text-[#CBD5E1]" aria-hidden="true">/</span>
            <span className="font-bold text-[#18181B]">{pageTitleMap[activeTab]}</span>
          </div>

          <button
            type="button"
            disabled={isSyncing}
            onClick={() => void runSync(false)}
            className="h-10 px-4 rounded-xl bg-white border border-[#E6DFD1] hover:border-[#C59B27] text-xs font-semibold text-[#18181B] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#8A6508] ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Database'}</span>
          </button>
        </header>

        {/* MAIN CONTENT VIEWPORT */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-24 lg:pb-10">
          {/* Polite Fallback Banner when Google Sheets CORS/Offline */}
          {syncMeta.isFallbackBannerVisible && (
            <div className="mb-5 p-4 rounded-2xl bg-[#FDF8EB] border border-[#F3E2B3] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <Info className="w-4 h-4 text-[#8A6508] shrink-0 mt-0.5" />
                <div className="text-xs text-[#6B4D06] leading-relaxed">
                  <strong className="font-bold text-[#18181B] block sm:inline sm:mr-1.5">
                    {syncMeta.statusMessage}.
                  </strong>
                  <span>{syncMeta.fallbackReason}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => bannerUploadInputRef.current?.click()}
                  className="h-9 px-3.5 rounded-lg gold-gradient text-[#1C1504] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Excel (.xlsx / .csv)</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSyncMeta((prev) => ({ ...prev, isFallbackBannerVisible: false }))
                  }
                  aria-label="Tutup pesan"
                  className="w-8 h-8 rounded-lg text-[#8A6508] hover:bg-[#F7EBC9] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Active Route View */}
          {activeTab === 'dashboard' && (
            <DashboardView
              participants={participants}
              logs={logs}
              onNavigate={setActiveTab}
              onJumpToFilter={handleJumpToFilter}
            />
          )}

          {activeTab === 'peserta' && (
            <ParticipantsView
              participants={participants}
              activeFilter={activeFilter}
              onFilterChange={setActiveFilter}
              activeMapFilter={activeMapFilter}
              onMapFilterChange={setActiveMapFilter}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onQuickHandover={handleQuickHandover}
              onSelectParticipant={(p) => setSelectedParticipantId(p.id)}
              onOpenAddModal={() => setIsAddModalOpen(true)}
            />
          )}

          {activeTab === 'pic' && (
            <PicCollectiveView
              participants={participants}
              onBulkHandover={handleBulkHandover}
              onSelectParticipant={(p) => setSelectedParticipantId(p.id)}
              onNotify={(title, description) => addToast({ title, description })}
            />
          )}

          {activeTab === 'sinkronisasi' && (
            <SyncImportView
              participants={participants}
              logs={logs}
              syncConfig={syncConfig}
              syncMeta={syncMeta}
              isSyncing={isSyncing}
              customLogoUrl={customLogoUrl}
              onUpdateConfig={(partial) =>
                setSyncConfig((prev) => ({ ...prev, ...partial }))
              }
              onSyncNow={() => void runSync(false)}
              onPushAllToAppsScript={() => void handlePushAllToAppsScript()}
              onTestAppsScript={handleTestAppsScript}
              onUploadFile={handleUploadFile}
              onUploadLogo={handleUploadLogo}
              onNotify={(title, description) => addToast({ title, description })}
            />
          )}

          {activeTab === 'log' && (
            <ActivityLogView
              logs={logs}
              onClearLogs={() => {
                setLogs([]);
                addToast({ title: 'Log aktivitas dibersihkan' });
              }}
            />
          )}
        </main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION BAR (4 Tabs, >=44px touch targets) */}
      <nav
        aria-label="Navigasi utama"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#EFECE6] pb-safe"
      >
        <div className="grid grid-cols-4 h-16">
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive =
              activeTab === tab.id || (tab.id === 'sinkronisasi' && activeTab === 'log');
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="relative flex flex-col items-center justify-center min-h-[44px] gap-1 cursor-pointer"
              >
                {isActive && (
                  <span className="absolute top-0 left-4 right-4 h-[3px] rounded-b-full gold-gradient-bar" />
                )}
                <Icon
                  className={`w-[21px] h-[21px] transition-colors ${
                    isActive ? 'text-[#B8860B]' : 'text-[#94A3B8]'
                  }`}
                />
                <span
                  className={`text-[11px] tracking-tight ${
                    isActive ? 'font-bold text-[#8A6508]' : 'font-medium text-[#64748B]'
                  }`}
                >
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Participant Detail Drawer / Mobile Bottom Sheet */}
      <ParticipantDetailDrawer
        participant={selectedParticipant}
        allParticipants={participants}
        onClose={() => setSelectedParticipantId(null)}
        onSaveParticipant={handleSaveParticipant}
        onSwitchParticipant={(p) => setSelectedParticipantId(p.id)}
      />

      {/* Add Supplementary Participant Modal */}
      <AddParticipantModal
        isOpen={isAddModalOpen}
        participants={participants}
        onClose={() => setIsAddModalOpen(false)}
        onAddParticipant={handleAddParticipant}
      />

      {/* Elegant White-Gold Toast with Undo */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
