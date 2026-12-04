export type KategoriType = 'instansi' | 'mandiri';

export interface Participant {
  id: string; // e.g. "001" or unique key based on no + noSertifikat
  no: number;
  namaSantri: string;
  sekolah: string;
  kategori: KategoriType;
  picNama: string;
  noSertifikat: string;

  // Handover & verification state (preserved across sheet syncs)
  sudahDiambil: boolean;
  namaPengambil: string;
  waktuAmbil: string | null; // ISO string
  catatan: string;

  // Spelling revision & reprint
  revisiNama: string;
  perluCetakUlang: boolean;

  // Supplementary participant flag
  isSusulan?: boolean;
  updatedAt?: string; // ISO string for two-way sync conflict resolution
}

export interface MapLocation {
  batch: 1 | 2 | 3; // 3 = Susulan
  batchLabel: string;
  mapNumber: number;
  mapShort: string; // e.g. "Map 1"
  mapLabel: string; // e.g. "Batch 1 • Map 1 (Hal. 1–120)"
  pageInMap: number;
  rangeLabel: string;
}

export type ActivityType =
  | 'handover'
  | 'undo'
  | 'collective'
  | 'revision'
  | 'add'
  | 'sync'
  | 'import';

export interface ActivityLog {
  id: string;
  timestamp: string; // ISO string
  type: ActivityType;
  title: string;
  detail: string;
  actor?: string;
  count?: number;
  certNumbers?: string[];
}

export interface PicGroup {
  key: string;
  sekolah: string;
  picNama: string;
  participants: Participant[];
  total: number;
  diambil: number;
  belum: number;
  percent: number;
  certRange: string;
  maps: string[];
}

export type NavTab = 'dashboard' | 'peserta' | 'pic' | 'sinkronisasi' | 'log';

export type ParticipantFilter =
  | 'semua'
  | 'belum'
  | 'sudah'
  | 'batch1'
  | 'batch2'
  | 'instansi'
  | 'mandiri'
  | 'cek_khusus'
  | 'revisi'
  | 'nama_sama';

export interface SyncConfig {
  sheetUrl: string;
  sheetName: string;
  appsScriptUrl: string;
  autoSyncEnabled: boolean;
  autoSyncIntervalSec: number;
  panitiaName: string;
}

export type DataSourceMode =
  | 'apps_script'
  | 'google_sheets'
  | 'uploaded_file'
  | 'local_bundled'
  | 'seed';

export interface SyncMeta {
  source: DataSourceMode;
  lastSyncedAt: string | null;
  statusMessage: string;
  isFallbackBannerVisible: boolean;
  fallbackReason?: string;
  pendingWrites: number;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: 'gold' | 'emerald' | 'rose';
  undoAction?: () => void;
  undoLabel?: string;
}
