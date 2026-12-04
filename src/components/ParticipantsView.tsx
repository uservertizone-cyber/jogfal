import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileEdit,
  Plus,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { Participant, ParticipantFilter } from '../types';
import {
  buildDuplicateNameMap,
  formatTimeOnlyID,
  getMapLocation,
  isLockSlot,
  normalizeName,
} from '../utils/certificateUtils';

interface ParticipantsViewProps {
  participants: Participant[];
  activeFilter: ParticipantFilter;
  onFilterChange: (filter: ParticipantFilter) => void;
  activeMapFilter: number | null;
  onMapFilterChange: (mapNum: number | null) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onQuickHandover: (participant: Participant) => void;
  onSelectParticipant: (participant: Participant) => void;
  onOpenAddModal: () => void;
}

const FILTER_OPTIONS: { id: ParticipantFilter; label: string }[] = [
  { id: 'semua', label: 'Semua' },
  { id: 'belum', label: 'Belum Diambil' },
  { id: 'sudah', label: 'Sudah Diambil' },
  { id: 'batch1', label: 'Batch 1' },
  { id: 'batch2', label: 'Batch 2' },
  { id: 'instansi', label: 'Instansi' },
  { id: 'mandiri', label: 'Mandiri' },
  { id: 'cek_khusus', label: 'Perlu Cek (285/288)' },
  { id: 'nama_sama', label: 'Nama Sama' },
  { id: 'revisi', label: 'Cetak Ulang' },
];

const PAGE_SIZE = 30;

export const ParticipantsView: React.FC<ParticipantsViewProps> = ({
  participants,
  activeFilter,
  onFilterChange,
  activeMapFilter,
  onMapFilterChange,
  searchQuery,
  onSearchChange,
  onQuickHandover,
  onSelectParticipant,
  onOpenAddModal,
}) => {
  const [page, setPage] = useState(1);

  const duplicateMap = useMemo(() => buildDuplicateNameMap(participants), [participants]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const numericQuery = q.replace(/^0+/, '');

    return participants.filter((p) => {
      const loc = getMapLocation(p.no);

      // Map filter (when jumped from dashboard)
      if (activeMapFilter !== null && loc.mapNumber !== activeMapFilter) {
        return false;
      }

      // Main chip filter
      switch (activeFilter) {
        case 'belum':
          if (p.sudahDiambil) return false;
          break;
        case 'sudah':
          if (!p.sudahDiambil) return false;
          break;
        case 'batch1':
          if (loc.batch !== 1) return false;
          break;
        case 'batch2':
          if (loc.batch !== 2) return false;
          break;
        case 'instansi':
          if (p.kategori !== 'instansi') return false;
          break;
        case 'mandiri':
          if (p.kategori !== 'mandiri') return false;
          break;
        case 'cek_khusus':
          if (!isLockSlot(p.no)) return false;
          break;
        case 'nama_sama':
          if (!duplicateMap.has(normalizeName(p.namaSantri))) return false;
          break;
        case 'revisi':
          if (!p.perluCetakUlang && !p.revisiNama) return false;
          break;
        default:
          break;
      }

      if (!q) return true;

      const paddedNo = String(p.no).padStart(3, '0');
      const matchCert =
        p.noSertifikat.toLowerCase().includes(q) ||
        paddedNo.includes(q) ||
        (numericQuery !== '' && String(p.no) === numericQuery);
      const matchName =
        p.namaSantri.toLowerCase().includes(q) ||
        (p.revisiNama && p.revisiNama.toLowerCase().includes(q));
      const matchSchool = p.sekolah.toLowerCase().includes(q);
      const matchPic = p.picNama.toLowerCase().includes(q);
      const matchMap = loc.mapLabel.toLowerCase().includes(q);

      return matchCert || matchName || matchSchool || matchPic || matchMap;
    });
  }, [participants, activeFilter, activeMapFilter, searchQuery, duplicateMap]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pageItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const handleSearch = (val: string) => {
    onSearchChange(val);
    setPage(1);
  };

  const handleFilterClick = (f: ParticipantFilter) => {
    onFilterChange(f);
    setPage(1);
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Sticky Search & Filter Bar */}
      <div className="sticky top-[56px] lg:top-0 z-20 bg-[#FAF9F6]/95 backdrop-blur-md pt-1 pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 border-b border-[#EFECE6]/80">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#8A6508] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder="Cari nama santri, nomor (mis. 031), sekolah, atau PIC..."
              className="w-full h-12 pl-11 pr-10 rounded-xl bg-white border border-[#E6DFD1] text-[15px] text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#C59B27] focus:ring-2 focus:ring-[#F3D98B]/40 transition-all shadow-[0_2px_10px_-4px_rgba(184,134,11,0.08)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => handleSearch('')}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#18181B] hover:bg-[#FAF9F6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenAddModal}
            className="h-12 px-4 rounded-xl gold-gradient text-[#1C1504] font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-[0_4px_14px_-4px_rgba(184,134,11,0.4)] hover:brightness-[0.98] active:scale-[0.99] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Susulan</span>
          </button>
        </div>

        {/* Horizontal Interactive Filter Strip */}
        <div className="mt-3 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {FILTER_OPTIONS.map((opt) => {
            const isActive = activeFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleFilterClick(opt.id)}
                className={`px-3.5 h-9 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-[#FDF8EB] text-[#8A6508] border-[#E6C775] font-semibold shadow-[0_1px_4px_rgba(184,134,11,0.1)]'
                    : 'bg-white text-[#64748B] border-[#EFECE6] hover:text-[#18181B] hover:border-[#DED7C8]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        {/* Active Map Filter Banner + Result Summary */}
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
          <div className="flex items-center gap-2">
            <span className="tabular-nums">
              Menampilkan <strong className="text-[#18181B]">{filtered.length}</strong> dari{' '}
              {participants.length} peserta
            </span>
            {activeMapFilter !== null && (
              <button
                type="button"
                onClick={() => {
                  onMapFilterChange(null);
                  setPage(1);
                }}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FDF8EB] border border-[#F3E2B3] text-[#8A6508] font-medium cursor-pointer"
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>Filter: Map {activeMapFilter}</span>
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
          {totalPages > 1 && (
            <span className="tabular-nums">
              Halaman {safePage} dari {totalPages}
            </span>
          )}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="luxury-card p-12 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#FDF8EB] border border-[#F3E2B3] text-[#8A6508] flex items-center justify-center mx-auto mb-3">
            <Search className="w-5 h-5" />
          </div>
          <h3 className="text-base font-bold text-[#18181B]">Peserta tidak ditemukan</h3>
          <p className="text-sm text-[#64748B] mt-1 max-w-md mx-auto">
            Tidak ada data yang cocok dengan kata kunci atau filter yang dipilih. Coba reset filter atau ketik 3 digit nomor sertifikat.
          </p>
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              onFilterChange('semua');
              onMapFilterChange(null);
              setPage(1);
            }}
            className="mt-4 px-4 py-2.5 rounded-xl bg-white border border-[#E6DFD1] text-sm font-semibold text-[#18181B] hover:border-[#C59B27] transition-colors cursor-pointer"
          >
            Reset Pencarian &amp; Filter
          </button>
        </div>
      ) : (
        <>
          {/* DESKTOP TABLE VIEW (md and up) */}
          <div className="hidden md:block luxury-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF9F6] border-b border-[#EFECE6] text-xs font-semibold text-[#64748B]">
                    <th className="py-3.5 pl-5 pr-3 whitespace-nowrap">No. Sertifikat</th>
                    <th className="py-3.5 px-3">Nama Santri</th>
                    <th className="py-3.5 px-3">Sekolah &amp; PIC</th>
                    <th className="py-3.5 px-3 whitespace-nowrap">Lokasi Fisik</th>
                    <th className="py-3.5 px-3 whitespace-nowrap">Status</th>
                    <th className="py-3.5 pl-3 pr-5 text-right whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EFE8] text-sm">
                  {pageItems.map((p) => {
                    const loc = getMapLocation(p.no);
                    const locked = isLockSlot(p.no);
                    const isDup = duplicateMap.has(normalizeName(p.namaSantri));

                    return (
                      <tr
                        key={p.id}
                        onClick={() => onSelectParticipant(p)}
                        className="hover:bg-[#FDFBF7] transition-colors cursor-pointer group"
                      >
                        <td className="py-3.5 pl-5 pr-3 align-top whitespace-nowrap">
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-[#FDF8EB] border border-[#F3E2B3] text-[#8A6508] text-xs font-semibold tracking-wide tabular-nums">
                            {p.noSertifikat}
                          </span>
                        </td>

                        <td className="py-3.5 px-3 align-top">
                          <div className="font-semibold text-[#18181B] text-[15px] leading-snug group-hover:text-[#8A6508] transition-colors">
                            {p.revisiNama ? (
                              <>
                                <span>{p.revisiNama}</span>
                                <span className="block text-xs font-normal text-[#94A3B8] line-through">
                                  {p.namaSantri}
                                </span>
                              </>
                            ) : (
                              p.namaSantri
                            )}
                          </div>

                          {(locked || isDup || p.perluCetakUlang || p.isSusulan) && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                              {locked && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FFF1F2] text-[#BE123C] font-medium">
                                  <AlertTriangle className="w-3 h-3 shrink-0" />
                                  Slot Pengunci Batch 1 — Cek Panitia
                                </span>
                              )}
                              {isDup && (
                                <span className="inline-flex items-center gap-1 text-[#8A6508] font-medium">
                                  <Copy className="w-3 h-3 shrink-0" />
                                  Nama sama — cek Sekolah/PIC
                                </span>
                              )}
                              {p.perluCetakUlang && (
                                <span className="inline-flex items-center gap-1 text-[#B45309] font-medium">
                                  <FileEdit className="w-3 h-3 shrink-0" />
                                  Perlu Cetak Ulang
                                </span>
                              )}
                              {p.isSusulan && (
                                <span className="text-[#8A6508] font-medium">· Susulan</span>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-3 align-top max-w-[260px]">
                          <div className="text-[#18181B] font-medium leading-snug">{p.sekolah}</div>
                          <div className="text-xs text-[#64748B] mt-0.5 flex items-center gap-1.5">
                            <span>{p.kategori === 'instansi' ? 'Instansi' : 'Mandiri'}</span>
                            {p.picNama && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">PIC: {p.picNama}</span>
                              </>
                            )}
                          </div>
                        </td>

                        <td className="py-3.5 px-3 align-top whitespace-nowrap">
                          <div className="text-xs font-semibold text-[#18181B]">{loc.mapShort}</div>
                          <div className="text-xs text-[#64748B] tabular-nums mt-0.5">
                            {loc.batchLabel} · Hal. {loc.pageInMap}
                          </div>
                        </td>

                        <td className="py-3.5 px-3 align-top whitespace-nowrap">
                          {p.sudahDiambil ? (
                            <div>
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ECFDF5] text-[#047857] text-xs font-semibold">
                                <Check className="w-3.5 h-3.5" />
                                Sudah Diambil
                              </span>
                              <div className="text-[11px] text-[#64748B] mt-1 tabular-nums truncate max-w-[140px]">
                                {p.namaPengambil || 'Penerima'} · {formatTimeOnlyID(p.waktuAmbil)}
                              </div>
                            </div>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#FFFBEB] text-[#B45309] text-xs font-semibold">
                              Belum Diambil
                            </span>
                          )}
                        </td>

                        <td
                          className="py-3.5 pl-3 pr-5 align-top text-right whitespace-nowrap"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {p.sudahDiambil ? (
                            <button
                              type="button"
                              onClick={() => onSelectParticipant(p)}
                              className="h-9 px-3.5 rounded-lg bg-white border border-[#E6DFD1] text-xs font-semibold text-[#18181B] hover:border-[#C59B27] transition-colors cursor-pointer"
                            >
                              Detail
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onQuickHandover(p)}
                              className="h-9 px-4 rounded-lg gold-gradient text-[#1C1504] text-xs font-bold shadow-[0_2px_10px_-2px_rgba(184,134,11,0.35)] hover:brightness-[0.97] active:scale-[0.98] transition-all cursor-pointer"
                            >
                              Serahkan
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* MOBILE THUMB-FRIENDLY CARD LIST (< md) */}
          <div className="md:hidden space-y-3">
            {pageItems.map((p) => {
              const loc = getMapLocation(p.no);
              const locked = isLockSlot(p.no);
              const isDup = duplicateMap.has(normalizeName(p.namaSantri));

              return (
                <article
                  key={p.id}
                  onClick={() => onSelectParticipant(p)}
                  className="luxury-card p-4 active:scale-[0.995] transition-transform cursor-pointer"
                >
                  {/* Top Row: Certificate Number + Physical Map */}
                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="inline-block px-2.5 py-1 rounded-lg bg-[#FDF8EB] border border-[#F3E2B3] text-[#8A6508] text-xs font-semibold tracking-wide tabular-nums">
                      {p.noSertifikat}
                    </span>
                    <span className="text-xs font-medium text-[#64748B] tabular-nums">
                      {loc.mapShort} · Hal. {loc.pageInMap}
                    </span>
                  </div>

                  {/* Student Name */}
                  <h3 className="text-[16px] font-semibold text-[#18181B] leading-snug">
                    {p.revisiNama || p.namaSantri}
                  </h3>
                  {p.revisiNama && (
                    <p className="text-xs text-[#94A3B8] line-through">{p.namaSantri}</p>
                  )}

                  {/* School & PIC Metadata */}
                  <p className="mt-1 text-xs text-[#64748B] leading-relaxed">
                    <span className="text-[#334155] font-medium">{p.sekolah}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{p.kategori === 'instansi' ? `PIC: ${p.picNama || '-'}` : 'Mandiri'}</span>
                  </p>

                  {/* Alerts if any */}
                  {(locked || isDup || p.perluCetakUlang) && (
                    <div className="mt-2.5 space-y-1.5">
                      {locked && (
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#FFF1F2] text-[#BE123C] text-xs font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          <span>Slot Pengunci Batch 1 — Cek Panitia</span>
                        </div>
                      )}
                      {isDup && (
                        <div className="flex items-center gap-1.5 text-xs font-medium text-[#8A6508]">
                          <Copy className="w-3.5 h-3.5 shrink-0" />
                          <span>Nama sama — cek Sekolah/PIC</span>
                        </div>
                      )}
                      {p.perluCetakUlang && (
                        <div className="flex items-center gap-1.5 text-xs font-medium text-[#B45309]">
                          <FileEdit className="w-3.5 h-3.5 shrink-0" />
                          <span>Perlu Cetak Ulang</span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Bottom Action Row: 44px+ Thumb-Friendly Buttons */}
                  <div
                    className="mt-3.5 pt-3 border-t border-[#F3EFE8] flex items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {p.sudahDiambil ? (
                      <button
                        type="button"
                        onClick={() => onSelectParticipant(p)}
                        className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#ECFDF5] text-[#047857] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        <span className="truncate">
                          Sudah Diambil ({formatTimeOnlyID(p.waktuAmbil)})
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onQuickHandover(p)}
                        className="flex-1 min-h-[44px] px-4 rounded-xl gold-gradient text-[#1C1504] text-sm font-bold inline-flex items-center justify-center gap-2 shadow-[0_4px_14px_-4px_rgba(184,134,11,0.35)] active:scale-[0.98] transition-transform cursor-pointer"
                      >
                        <Check className="w-4 h-4" />
                        <span>Serahkan</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onSelectParticipant(p)}
                      className="min-h-[44px] px-4 rounded-xl bg-white border border-[#E6DFD1] text-sm font-medium text-[#18181B] cursor-pointer"
                    >
                      Detail
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => {
                  setPage((prev) => Math.max(1, prev - 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="min-h-[44px] px-4 rounded-xl bg-white border border-[#EFECE6] text-sm font-medium text-[#18181B] disabled:opacity-40 hover:border-[#C59B27] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Sebelumnya</span>
              </button>

              <span className="text-xs sm:text-sm font-medium text-[#64748B] tabular-nums">
                Hal. <strong className="text-[#18181B]">{safePage}</strong> / {totalPages}
              </span>

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => {
                  setPage((prev) => Math.min(totalPages, prev + 1));
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="min-h-[44px] px-4 rounded-xl bg-white border border-[#EFECE6] text-sm font-medium text-[#18181B] disabled:opacity-40 hover:border-[#C59B27] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <span>Berikutnya</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
