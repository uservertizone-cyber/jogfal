import React, { useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  CloudUpload,
  Code2,
  Copy,
  Download,
  FileSpreadsheet,
  Image as ImageIcon,
  Link2,
  RefreshCw,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react';
import { ActivityLog, Participant, SyncConfig, SyncMeta } from '../types';
import { formatDateTimeID } from '../utils/certificateUtils';
import {
  APPS_SCRIPT_TEMPLATE,
  DEFAULT_SHEET_URL,
  exportDistributionCsv,
  exportDistributionExcel,
  parseGoogleSheetUrl,
} from '../utils/sheetsSync';

interface SyncImportViewProps {
  participants: Participant[];
  logs: ActivityLog[];
  syncConfig: SyncConfig;
  syncMeta: SyncMeta;
  isSyncing: boolean;
  customLogoUrl: string | null;
  onUpdateConfig: (partial: Partial<SyncConfig>) => void;
  onSyncNow: () => void;
  onPushAllToAppsScript: () => void;
  onTestAppsScript: (url: string) => Promise<void>;
  onUploadFile: (file: File) => Promise<void>;
  onUploadLogo: (dataUrl: string | null) => void;
  onNotify: (title: string, description?: string) => void;
}

export const SyncImportView: React.FC<SyncImportViewProps> = ({
  participants,
  logs,
  syncConfig,
  syncMeta,
  isSyncing,
  customLogoUrl,
  onUpdateConfig,
  onSyncNow,
  onPushAllToAppsScript,
  onTestAppsScript,
  onUploadFile,
  onUploadLogo,
  onNotify,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [showScriptCode, setShowScriptCode] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [testingScript, setTestingScript] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const parsedSheet = parseGoogleSheetUrl(syncConfig.sheetUrl);

  const handleFileChange = async (file: File | undefined) => {
    if (!file) return;
    await onUploadFile(file);
  };

  const handleLogoFile = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Format logo tidak sesuai', 'Pilih file gambar PNG, SVG, atau JPG.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadLogo(reader.result);
        onNotify('Logo Jogja Menghafal diperbarui', 'Logo baru langsung ditampilkan di header.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_TEMPLATE);
      setCopiedScript(true);
      onNotify('Kode Google Apps Script disalin', 'Tempel ke Ekstensi -> Apps Script di Spreadsheet Anda.');
      window.setTimeout(() => setCopiedScript(false), 2500);
    } catch {
      onNotify('Gagal menyalin kode', 'Silakan salin manual dari kotak kode di bawah.');
    }
  };

  return (
    <div className="space-y-6 pb-10 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#18181B]">
          Sinkronisasi, Import &amp; Pengaturan
        </h1>
        <p className="text-sm text-[#64748B] mt-0.5">
          Hubungkan Google Sheets &amp; Google Apps Script untuk sinkronisasi otomatis dua arah antar-HP panitia
        </p>
      </div>

      {/* 1. Google Sheets Primary Source */}
      <section className="luxury-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#FDF8EB] border border-[#F3E2B3] text-[#8A6508] flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#18181B]">
                Database Google Sheets (Sheet GABUNGAN)
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                {syncMeta.statusMessage}
                {syncMeta.lastSyncedAt && (
                  <>
                    {' '}· Sinkron terakhir:{' '}
                    <span className="tabular-nums font-medium text-[#18181B]">
                      {formatDateTimeID(syncMeta.lastSyncedAt)}
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isSyncing}
            onClick={onSyncNow}
            className="min-h-[44px] px-5 rounded-xl gold-gradient text-[#1C1504] text-sm font-bold inline-flex items-center justify-center gap-2 shadow-[0_4px_14px_-4px_rgba(184,134,11,0.4)] hover:brightness-[0.98] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Menyinkronkan...' : 'Sinkronkan Sekarang'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-1">
          <div className="md:col-span-9">
            <label className="block text-xs font-semibold text-[#64748B] mb-1.5">
              Link Google Spreadsheet Utama
            </label>
            <input
              type="url"
              value={syncConfig.sheetUrl}
              onChange={(e) => onUpdateConfig({ sheetUrl: e.target.value })}
              placeholder={DEFAULT_SHEET_URL}
              className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E6DFD1] text-sm text-[#18181B] focus:outline-none focus:bg-white focus:border-[#C59B27]"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-[#64748B] mb-1.5">
              Nama Sheet
            </label>
            <input
              type="text"
              value={syncConfig.sheetName}
              onChange={(e) => onUpdateConfig({ sheetName: e.target.value })}
              placeholder="GABUNGAN"
              className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E6DFD1] text-sm text-[#18181B] focus:outline-none focus:bg-white focus:border-[#C59B27]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B] pt-1">
          <span className="tabular-nums">
            Spreadsheet ID:{' '}
            <strong className="text-[#18181B]">{parsedSheet.spreadsheetId || 'Tidak terdeteksi'}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">
            GID: <strong className="text-[#18181B]">{parsedSheet.gid}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>Status serah terima lokal tidak pernah ditimpa saat sinkron ulang</span>
        </div>
      </section>

      {/* 2. Google Apps Script Real-Time Two-Way Sync */}
      <section className="luxury-card p-6 space-y-5">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#FDF8EB] border border-[#F3E2B3] text-[#8A6508] flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#18181B]">
              Sinkronisasi Real-Time Dua Arah (Google Apps Script)
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
              Setiap aksi panitia (Serahkan, Kolektif PIC, Undo, Revisi Nama, Tambah Susulan) langsung tertulis ke Google Sheet dan terbaca otomatis oleh HP panitia lain.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-8">
            <label className="block text-xs font-semibold text-[#64748B] mb-1.5">
              Google Apps Script Web App URL (akhiran /exec)
            </label>
            <div className="relative">
              <Link2 className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="url"
                value={syncConfig.appsScriptUrl}
                onChange={(e) => onUpdateConfig({ appsScriptUrl: e.target.value })}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-[#FAF9F6] border border-[#E6DFD1] text-sm text-[#18181B] focus:outline-none focus:bg-white focus:border-[#C59B27]"
              />
            </div>
          </div>

          <div className="md:col-span-4">
            <label className="block text-xs font-semibold text-[#64748B] mb-1.5">
              Nama Petugas Meja (Opsional)
            </label>
            <input
              type="text"
              value={syncConfig.panitiaName}
              onChange={(e) => onUpdateConfig({ panitiaName: e.target.value })}
              placeholder="Mis. Meja 1 — Afifah"
              className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E6DFD1] text-sm text-[#18181B] focus:outline-none focus:bg-white focus:border-[#C59B27]"
            />
          </div>
        </div>

        {/* Auto-sync toggle & Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-[#F3EFE8]">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={syncConfig.autoSyncEnabled}
                onChange={(e) => onUpdateConfig({ autoSyncEnabled: e.target.checked })}
                className="w-4 h-4 accent-[#B8860B] rounded cursor-pointer"
              />
              <span className="text-sm font-medium text-[#18181B]">
                Sinkron otomatis berkala
              </span>
            </label>

            {syncConfig.autoSyncEnabled && (
              <select
                value={syncConfig.autoSyncIntervalSec}
                onChange={(e) =>
                  onUpdateConfig({ autoSyncIntervalSec: Number(e.target.value) || 15 })
                }
                className="h-9 px-2.5 rounded-lg bg-[#FAF9F6] border border-[#E6DFD1] text-xs font-semibold text-[#18181B] focus:outline-none focus:border-[#C59B27]"
              >
                <option value={10}>Setiap 10 detik</option>
                <option value={15}>Setiap 15 detik</option>
                <option value={30}>Setiap 30 detik</option>
                <option value={60}>Setiap 60 detik</option>
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!syncConfig.appsScriptUrl.trim() || testingScript}
              onClick={async () => {
                setTestingScript(true);
                try {
                  await onTestAppsScript(syncConfig.appsScriptUrl.trim());
                } finally {
                  setTestingScript(false);
                }
              }}
              className="h-10 px-4 rounded-xl bg-white border border-[#E6DFD1] text-xs font-semibold text-[#18181B] hover:border-[#C59B27] disabled:opacity-45 cursor-pointer"
            >
              {testingScript ? 'Menguji...' : 'Uji Koneksi & Tarik Data'}
            </button>

            <button
              type="button"
              disabled={!syncConfig.appsScriptUrl.trim() || isSyncing}
              onClick={onPushAllToAppsScript}
              className="h-10 px-4 rounded-xl bg-[#18181B] text-white text-xs font-semibold hover:bg-[#27272A] disabled:opacity-45 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CloudUpload className="w-3.5 h-3.5" />
              <span>Kirim Semua Status ke Sheet</span>
            </button>
          </div>
        </div>

        {/* Ready-to-copy Apps Script Code Accordion */}
        <div className="rounded-xl border border-[#EFECE6] bg-[#FAF9F6] overflow-hidden">
          <button
            type="button"
            onClick={() => setShowScriptCode((prev) => !prev)}
            className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer hover:bg-[#F5F2EA] transition-colors"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-[#18181B]">
              <Code2 className="w-4 h-4 text-[#8A6508]" />
              <span>Panduan &amp; Kode Siap Pakai Google Apps Script (Code.gs)</span>
            </div>
            {showScriptCode ? (
              <ChevronUp className="w-4 h-4 text-[#64748B]" />
            ) : (
              <ChevronDown className="w-4 h-4 text-[#64748B]" />
            )}
          </button>

          {showScriptCode && (
            <div className="px-4 pb-4 pt-1 border-t border-[#EFECE6] space-y-3">
              <ol className="text-xs text-[#475569] space-y-1 list-decimal list-inside leading-relaxed">
                <li>Buka Google Spreadsheet database Jogja Menghafal 2026, pilih menu <strong>Ekstensi → Apps Script</strong>.</li>
                <li>Hapus kode bawaan, lalu salin dan tempel skrip di bawah ini ke file <strong>Code.gs</strong> dan simpan.</li>
                <li>Klik <strong>Terapkan (Deploy) → Deployment baru → Jenis: Aplikasi Web</strong>.</li>
                <li>Atur <strong>Jalankan sebagai: Saya</strong> dan <strong>Yang memiliki akses: Siapa saja (Anyone)</strong>, lalu klik Terapkan.</li>
                <li>Salin URL Aplikasi Web yang berakhiran <strong>/exec</strong> dan tempel di kolom URL di atas.</li>
              </ol>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="h-9 px-3.5 rounded-lg bg-[#FDF8EB] border border-[#F3E2B3] text-[#8A6508] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#FAF0D7] cursor-pointer"
                >
                  {copiedScript ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedScript ? 'Kode Disalin!' : 'Salin Kode Code.gs'}</span>
                </button>
              </div>

              <pre className="p-3.5 rounded-xl bg-[#18181B] text-[#F8FAFC] text-[11px] leading-relaxed overflow-x-auto max-h-72">
                {APPS_SCRIPT_TEMPLATE}
              </pre>
            </div>
          )}
        </div>
      </section>

      {/* 3. Drag & Drop Import + Export Reports */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Import .xlsx / .csv */}
        <section className="luxury-card p-6 flex flex-col justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#18181B]">
              Upload File Excel (.xlsx) atau CSV
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Otomatis membaca sheet <strong>GABUNGAN</strong> dan menggabungkan tanpa menghapus status serah terima yang sudah tercatat.
            </p>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const f = e.dataTransfer.files?.[0];
              void handleFileChange(f);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`rounded-2xl border-2 border-dashed p-7 text-center transition-colors cursor-pointer ${
              isDragging
                ? 'border-[#C59B27] bg-[#FDF8EB]'
                : 'border-[#E2DACB] bg-[#FAF9F6] hover:border-[#C59B27]'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              className="hidden"
              onChange={(e) => {
                void handleFileChange(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <Upload className="w-7 h-7 text-[#8A6508] mx-auto mb-2.5" />
            <p className="text-sm font-semibold text-[#18181B]">
              Seret file ke sini atau klik untuk memilih
            </p>
            <p className="text-xs text-[#64748B] mt-1">
              Mendukung .xlsx, .xls, dan .csv (sheet GABUNGAN)
            </p>
          </div>
        </section>

        {/* Export Reports & Branding Logo */}
        <div className="space-y-5">
          <section className="luxury-card p-6">
            <h2 className="text-base font-bold text-[#18181B]">
              Export Laporan Distribusi
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5 mb-4">
              Unduh rekap lengkap status ambil, nama pengambil, waktu serah terima, dan daftar revisi ejaan.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  exportDistributionExcel(participants, logs);
                  onNotify('Laporan Excel (.xlsx) diunduh', 'Berisi 4 sheet: Distribusi, Rekap PIC, Revisi, dan Log.');
                }}
                className="min-h-[44px] px-4 rounded-xl gold-gradient text-[#1C1504] text-sm font-bold inline-flex items-center justify-center gap-2 shadow-[0_4px_14px_-4px_rgba(184,134,11,0.35)] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  exportDistributionCsv(participants);
                  onNotify('Laporan CSV diunduh', 'File CSV kompatibel dengan Excel dan Google Sheets.');
                }}
                className="min-h-[44px] px-4 rounded-xl bg-white border border-[#E6DFD1] text-[#18181B] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:border-[#C59B27] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Export CSV</span>
              </button>
            </div>
          </section>

          {/* Logo Branding Upload */}
          <section className="luxury-card p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-[#18181B]">
                  Logo Jogja Menghafal 2026
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Opsional: unggah file logo PNG/SVG resmi agar tampil di header aplikasi.
                </p>
              </div>
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/svg+xml,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  handleLogoFile(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  className="h-10 px-3.5 rounded-xl bg-[#FDF8EB] border border-[#F3E2B3] text-[#8A6508] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#FAF0D7] cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4" />
                  <span>Upload Logo</span>
                </button>
                {customLogoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      onUploadLogo(null);
                      onNotify('Logo dikembalikan ke monogram emas');
                    }}
                    aria-label="Hapus logo kustom"
                    className="h-10 w-10 rounded-xl bg-white border border-[#EFECE6] text-[#64748B] hover:text-[#BE123C] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
