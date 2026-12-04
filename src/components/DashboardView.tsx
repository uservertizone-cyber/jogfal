import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Copy,
  FileWarning,
  FolderOpen,
  History,
  UserCheck,
  Users,
} from 'lucide-react';
import { ActivityLog, NavTab, Participant, ParticipantFilter } from '../types';
import {
  buildDuplicateNameMap,
  buildPicGroups,
  formatTimeOnlyID,
  getMapLocation,
  isLockSlot,
} from '../utils/certificateUtils';

interface DashboardViewProps {
  participants: Participant[];
  logs: ActivityLog[];
  onNavigate: (tab: NavTab) => void;
  onJumpToFilter: (filter: ParticipantFilter, mapFilter?: number | null) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  participants,
  logs,
  onNavigate,
  onJumpToFilter,
}) => {
  const stats = useMemo(() => {
    const total = participants.length;
    const diambil = participants.filter((p) => p.sudahDiambil).length;
    const belum = total - diambil;
    const percent = total > 0 ? Math.round((diambil / total) * 1000) / 10 : 0;

    const picGroups = buildPicGroups(participants);
    const instansiAll = participants.filter((p) => p.kategori === 'instansi');
    const instansiDone = instansiAll.filter((p) => p.sudahDiambil).length;
    const mandiriAll = participants.filter((p) => p.kategori === 'mandiri');
    const mandiriDone = mandiriAll.filter((p) => p.sudahDiambil).length;

    const batch1All = participants.filter((p) => getMapLocation(p.no).batch === 1);
    const batch1Done = batch1All.filter((p) => p.sudahDiambil).length;
    const batch2All = participants.filter((p) => getMapLocation(p.no).batch === 2);
    const batch2Done = batch2All.filter((p) => p.sudahDiambil).length;
    const susulanAll = participants.filter((p) => getMapLocation(p.no).batch === 3);

    const maps = [
      { mapNumber: 1, title: 'Map 1', subtitle: 'Batch 1 · No. 001–120 (Hal. 1–120)' },
      { mapNumber: 2, title: 'Map 2', subtitle: 'Batch 1 · No. 121–227 (Hal. 1–107)' },
      { mapNumber: 3, title: 'Map 3 Mandiri', subtitle: 'Batch 1 · No. 228–325 (Hal. 1–98)' },
      { mapNumber: 4, title: 'Map 4', subtitle: 'Batch 2 · No. 326–485 (Hal. 1–160)' },
      { mapNumber: 5, title: 'Map 5', subtitle: 'Batch 2 · No. 486–580 (Hal. 1–95)' },
    ].map((m) => {
      const items = participants.filter((p) => getMapLocation(p.no).mapNumber === m.mapNumber);
      const done = items.filter((p) => p.sudahDiambil).length;
      return {
        ...m,
        total: items.length,
        done,
        percent: items.length > 0 ? Math.round((done / items.length) * 100) : 0,
      };
    });

    const lockSlots = participants.filter((p) => isLockSlot(p.no));
    const duplicateMap = buildDuplicateNameMap(participants);
    let duplicateCount = 0;
    for (const list of duplicateMap.values()) duplicateCount += list.length;

    const reprintCount = participants.filter((p) => p.perluCetakUlang || Boolean(p.revisiNama)).length;

    return {
      total,
      diambil,
      belum,
      percent,
      picGroupCount: picGroups.length,
      picCompletedGroups: picGroups.filter((g) => g.belum === 0).length,
      instansiAll: instansiAll.length,
      instansiDone,
      mandiriAll: mandiriAll.length,
      mandiriDone,
      batch1All: batch1All.length,
      batch1Done,
      batch2All: batch2All.length,
      batch2Done,
      susulanCount: susulanAll.length,
      maps,
      lockSlotsCount: lockSlots.length,
      duplicateCount,
      duplicateGroupCount: duplicateMap.size,
      reprintCount,
    };
  }, [participants]);

  const recentLogs = logs.slice(0, 5);

  return (
    <div className="space-y-6 pb-8">
      {/* Editorial Hero Progress Anchor */}
      <section className="luxury-card p-6 sm:p-7 relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-medium text-[#8A6508] tracking-wide mb-1.5">
              Ringkasan Distribusi Sertifikat
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#18181B] text-balance">
              Progres Serah Terima Jogja Menghafal 2026
            </h1>
          </div>
          <div className="flex items-baseline gap-2.5 shrink-0">
            <span className="text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums gold-text-gradient">
              {stats.percent.toFixed(1)}%
            </span>
            <span className="text-sm text-[#64748B] tabular-nums">
              ({stats.diambil} / {stats.total} sertifikat)
            </span>
          </div>
        </div>

        {/* Main Gold Gradient Progress Bar */}
        <div className="w-full h-3.5 bg-[#F4F1EA] rounded-full overflow-hidden">
          <div
            className="h-full gold-gradient-bar rounded-full transition-all duration-500 ease-out"
            style={{ width: `${Math.min(100, stats.percent)}%` }}
          />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-[#64748B]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="tabular-nums">
              Sisa <strong className="font-semibold text-[#18181B]">{stats.belum}</strong> belum diambil
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              <strong className="font-semibold text-[#18181B]">{stats.picCompletedGroups}</strong> dari{' '}
              {stats.picGroupCount} grup instansi tuntas
            </span>
            {stats.susulanCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  <strong className="font-semibold text-[#8A6508]">{stats.susulanCount}</strong> peserta susulan
                </span>
              </>
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigate('peserta')}
            className="inline-flex items-center gap-1.5 font-semibold text-[#8A6508] hover:text-[#6B4D06] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Buka Pencarian Peserta
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* 4 KPI Cards with Delicate Gold Top Accent */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onJumpToFilter('semua')}
          className="luxury-card overflow-hidden text-left group hover:border-[#E2CFA0] transition-colors cursor-pointer"
        >
          <div className="h-[3px] w-full gold-gradient-bar" />
          <div className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-[#64748B]">Total Sertifikat</span>
              <Users className="w-4 h-4 text-[#B8860B]" />
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#18181B] tabular-nums">
              {stats.total}
            </div>
            <p className="mt-2 text-xs text-[#64748B] truncate">
              {stats.instansiAll} Instansi · {stats.mandiriAll} Mandiri
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onJumpToFilter('sudah')}
          className="luxury-card overflow-hidden text-left group hover:border-[#A7F3D0] transition-colors cursor-pointer"
        >
          <div className="h-[3px] w-full gold-gradient-bar" />
          <div className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-[#64748B]">Sudah Diserahkan</span>
              <CheckCircle2 className="w-4 h-4 text-[#047857]" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#047857] tabular-nums">
                {stats.diambil}
              </span>
              <span className="text-xs font-semibold text-[#047857] bg-[#ECFDF5] px-2 py-0.5 rounded-md tabular-nums">
                {stats.percent.toFixed(0)}%
              </span>
            </div>
            <p className="mt-2 text-xs text-[#64748B]">Tercatat dengan stempel waktu</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onJumpToFilter('belum')}
          className="luxury-card overflow-hidden text-left group hover:border-[#FDE68A] transition-colors cursor-pointer"
        >
          <div className="h-[3px] w-full gold-gradient-bar" />
          <div className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-[#64748B]">Belum Diambil</span>
              <Clock className="w-4 h-4 text-[#B45309]" />
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#B45309] tabular-nums">
              {stats.belum}
            </div>
            <p className="mt-2 text-xs text-[#64748B]">Menunggu serah terima di meja</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('pic')}
          className="luxury-card overflow-hidden text-left group hover:border-[#E2CFA0] transition-colors cursor-pointer"
        >
          <div className="h-[3px] w-full gold-gradient-bar" />
          <div className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-[#64748B]">Grup Instansi / PIC</span>
              <Building2 className="w-4 h-4 text-[#8A6508]" />
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#18181B] tabular-nums">
              {stats.picGroupCount}
            </div>
            <p className="mt-2 text-xs text-[#64748B] tabular-nums">
              {stats.picCompletedGroups} selesai kolektif
            </p>
          </div>
        </button>
      </section>

      {/* 2-Column Analytical Breakdown: Kategori/Batch + Lokasi Map Fisik */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Instansi vs Mandiri + Batch 1 vs Batch 2 */}
        <div className="luxury-card p-6 flex flex-col justify-between gap-6">
          <div>
            <h2 className="text-base font-bold tracking-tight text-[#18181B]">
              Distribusi Jalur &amp; Batch Cetak
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Klik kategori untuk memfilter daftar peserta secara langsung
            </p>
          </div>

          <div className="space-y-5">
            {/* Instansi */}
            <button
              type="button"
              onClick={() => onJumpToFilter('instansi')}
              className="w-full text-left group cursor-pointer"
            >
              <div className="flex items-center justify-between text-sm mb-1.5">
                <span className="font-semibold text-[#18181B] group-hover:text-[#8A6508] transition-colors">
                  Jalur Instansi / PIC
                </span>
                <span className="text-xs text-[#64748B] tabular-nums">
                  <strong className="text-[#18181B]">{stats.instansiDone}</strong> / {stats.instansiAll}{' '}
                  ({stats.instansiAll > 0 ? Math.round((stats.instansiDone / stats.instansiAll) * 100) : 0}%)
                </span>
              </div>
              <div className="h-2.5 bg-[#F4F1EA] rounded-full overflow-hidden">
                <div
                  className="h-full gold-gradient-bar rounded-full transition-all duration-500"
                  style={{
                    width: `${stats.instansiAll > 0 ? (stats.instansiDone / stats.instansiAll) * 100 : 0}%`,
                  }}
                />
              </div>
            </button>

            {/* Mandiri */}
            <button
              type="button"
              onClick={() => onJumpToFilter('mandiri')}
              className="w-full text-left group cursor-pointer"
            >
              <div className="flex items-center justify-between text-sm mb-1.5">
                <span className="font-semibold text-[#18181B] group-hover:text-[#8A6508] transition-colors">
                  Jalur Mandiri
                </span>
                <span className="text-xs text-[#64748B] tabular-nums">
                  <strong className="text-[#18181B]">{stats.mandiriDone}</strong> / {stats.mandiriAll}{' '}
                  ({stats.mandiriAll > 0 ? Math.round((stats.mandiriDone / stats.mandiriAll) * 100) : 0}%)
                </span>
              </div>
              <div className="h-2.5 bg-[#F4F1EA] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[#18181B] rounded-full transition-all duration-500"
                  style={{
                    width: `${stats.mandiriAll > 0 ? (stats.mandiriDone / stats.mandiriAll) * 100 : 0}%`,
                  }}
                />
              </div>
            </button>

            <div className="border-t border-[#EFECE6] pt-5 grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => onJumpToFilter('batch1')}
                className="text-left p-4 rounded-xl bg-[#FAF9F6] border border-[#EFECE6] hover:border-[#E2CFA0] transition-colors cursor-pointer"
              >
                <div className="text-xs font-medium text-[#64748B]">Batch 1 (No. 001–325)</div>
                <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-2xl font-extrabold text-[#18181B]">{stats.batch1Done}</span>
                  <span className="text-xs text-[#64748B]">/ {stats.batch1All}</span>
                </div>
                <div className="mt-2.5 h-1.5 bg-[#EBE6DA] rounded-full overflow-hidden">
                  <div
                    className="h-full gold-gradient-bar rounded-full"
                    style={{
                      width: `${stats.batch1All > 0 ? (stats.batch1Done / stats.batch1All) * 100 : 0}%`,
                    }}
                  />
                </div>
              </button>

              <button
                type="button"
                onClick={() => onJumpToFilter('batch2')}
                className="text-left p-4 rounded-xl bg-[#FAF9F6] border border-[#EFECE6] hover:border-[#E2CFA0] transition-colors cursor-pointer"
              >
                <div className="text-xs font-medium text-[#64748B]">Batch 2 (No. 326–580)</div>
                <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-2xl font-extrabold text-[#18181B]">{stats.batch2Done}</span>
                  <span className="text-xs text-[#64748B]">/ {stats.batch2All}</span>
                </div>
                <div className="mt-2.5 h-1.5 bg-[#EBE6DA] rounded-full overflow-hidden">
                  <div
                    className="h-full gold-gradient-bar rounded-full"
                    style={{
                      width: `${stats.batch2All > 0 ? (stats.batch2Done / stats.batch2All) * 100 : 0}%`,
                    }}
                  />
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Physical Map Breakdown */}
        <div className="luxury-card p-6 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2 mb-4">
            <div>
              <h2 className="text-base font-bold tracking-tight text-[#18181B]">
                Peta Lokasi Map Fisik (Map 1–5)
              </h2>
              <p className="text-xs text-[#64748B] mt-0.5">
                Panduan cepat posisi lembaran sertifikat di meja panitia
              </p>
            </div>
            <FolderOpen className="w-4 h-4 text-[#B8860B] shrink-0 mt-1" />
          </div>

          <div className="divide-y divide-[#F3EFE8]">
            {stats.maps.map((m) => (
              <button
                key={m.mapNumber}
                type="button"
                onClick={() => onJumpToFilter('semua', m.mapNumber)}
                className="w-full py-3 first:pt-1 last:pb-0 flex items-center justify-between gap-4 text-left hover:bg-[#FAF9F6] -mx-2 px-2 rounded-lg transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#18181B]">{m.title}</span>
                    <span className="text-xs text-[#64748B] truncate">{m.subtitle}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <div className="hidden sm:block w-20 h-1.5 bg-[#F4F1EA] rounded-full overflow-hidden">
                    <div
                      className="h-full gold-gradient-bar rounded-full"
                      style={{ width: `${m.percent}%` }}
                    />
                  </div>
                  <span className="text-xs font-semibold text-[#18181B] tabular-nums w-16 text-right">
                    {m.done} / {m.total}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Bottom Row: Attention Checks + Recent Activity */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        {/* Perhatian Panitia */}
        <div className="luxury-card p-6">
          <h2 className="text-base font-bold tracking-tight text-[#18181B] mb-1">
            Perhatian &amp; Verifikasi Panitia
          </h2>
          <p className="text-xs text-[#64748B] mb-4">
            Data khusus yang memerlukan pemeriksaan ekstra saat penyerahan
          </p>

          <div className="divide-y divide-[#F3EFE8]">
            <button
              type="button"
              onClick={() => onJumpToFilter('cek_khusus')}
              className="w-full py-3.5 first:pt-1 flex items-center justify-between gap-4 text-left hover:bg-[#FFF1F2]/40 -mx-2 px-2 rounded-lg transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#FFF1F2] text-[#BE123C] flex items-center justify-center shrink-0 mt-0.5">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#18181B]">
                    Slot Pengunci Batch 1 (No. 285 &amp; 288)
                  </div>
                  <div className="text-xs text-[#64748B] mt-0.5">
                    JUNDA ZAINUR FADHIYA &amp; HUSNA SALSABILA MUAZZAROH
                  </div>
                </div>
              </div>
              <span className="text-sm font-bold text-[#BE123C] tabular-nums shrink-0">
                {stats.lockSlotsCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onJumpToFilter('nama_sama')}
              className="w-full py-3.5 flex items-center justify-between gap-4 text-left hover:bg-[#FDF8EB]/50 -mx-2 px-2 rounded-lg transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#FDF8EB] text-[#8A6508] flex items-center justify-center shrink-0 mt-0.5">
                  <Copy className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#18181B]">
                    Deteksi Nama Santri Sama
                  </div>
                  <div className="text-xs text-[#64748B] mt-0.5">
                    {stats.duplicateGroupCount} nama kembar — pastikan kecocokan Sekolah &amp; PIC
                  </div>
                </div>
              </div>
              <span className="text-sm font-bold text-[#8A6508] tabular-nums shrink-0">
                {stats.duplicateCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onJumpToFilter('revisi')}
              className="w-full py-3.5 last:pb-1 flex items-center justify-between gap-4 text-left hover:bg-[#FAF9F6] -mx-2 px-2 rounded-lg transition-colors cursor-pointer"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#FAF9F6] border border-[#EFECE6] text-[#18181B] flex items-center justify-center shrink-0 mt-0.5">
                  <FileWarning className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#18181B]">
                    Revisi Ejaan / Perlu Cetak Ulang
                  </div>
                  <div className="text-xs text-[#64748B] mt-0.5">
                    Daftar koreksi nama yang diajukan saat verifikasi
                  </div>
                </div>
              </div>
              <span className="text-sm font-bold text-[#18181B] tabular-nums shrink-0">
                {stats.reprintCount}
              </span>
            </button>
          </div>
        </div>

        {/* Aktivitas Terkini */}
        <div className="luxury-card p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold tracking-tight text-[#18181B]">
                  Aktivitas Terkini
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Catatan serah terima dan sinkronisasi terakhir
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('log')}
                className="text-xs font-semibold text-[#8A6508] hover:text-[#6B4D06] whitespace-nowrap shrink-0 cursor-pointer"
              >
                Lihat Semua
              </button>
            </div>

            {recentLogs.length === 0 ? (
              <div className="py-10 text-center">
                <History className="w-8 h-8 text-[#D6D0C4] mx-auto mb-2" />
                <p className="text-sm font-medium text-[#18181B]">Belum ada aktivitas tercatat</p>
                <p className="text-xs text-[#64748B] mt-1">
                  Setiap serah terima sertifikat akan tercatat otomatis di sini.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#F3EFE8]">
                {recentLogs.map((log) => (
                  <div key={log.id} className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <UserCheck className="w-4 h-4 text-[#B8860B] shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#18181B] truncate">{log.title}</p>
                        <p className="text-xs text-[#64748B] truncate">{log.detail}</p>
                      </div>
                    </div>
                    <span className="text-xs text-[#64748B] tabular-nums shrink-0">
                      {formatTimeOnlyID(log.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
