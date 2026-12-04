import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Check,
  CheckCheck,
  Copy,
  FolderOpen,
  MessageSquare,
  Search,
  User,
  X,
} from 'lucide-react';
import { Participant, PicGroup } from '../types';
import {
  buildPicGroups,
  buildWhatsAppReceipt,
  formatTimeOnlyID,
  getMapLocation,
} from '../utils/certificateUtils';

interface PicCollectiveViewProps {
  participants: Participant[];
  onBulkHandover: (
    participantIds: string[],
    receiverName: string,
    note: string,
    groupLabel: string
  ) => void;
  onSelectParticipant: (p: Participant) => void;
  onNotify: (title: string, description?: string) => void;
}

export const PicCollectiveView: React.FC<PicCollectiveViewProps> = ({
  participants,
  onBulkHandover,
  onSelectParticipant,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'semua' | 'belum' | 'selesai'>('semua');
  const [activeGroupKey, setActiveGroupKey] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [receiverName, setReceiverName] = useState('');
  const [note, setNote] = useState('');

  const groups = useMemo(() => buildPicGroups(participants), [participants]);

  const filteredGroups = useMemo(() => {
    const q = search.trim().toLowerCase();
    return groups.filter((g) => {
      if (statusFilter === 'belum' && g.belum === 0) return false;
      if (statusFilter === 'selesai' && g.belum > 0) return false;
      if (!q) return true;
      return (
        g.sekolah.toLowerCase().includes(q) ||
        g.picNama.toLowerCase().includes(q) ||
        g.certRange.toLowerCase().includes(q) ||
        g.participants.some((p) => p.namaSantri.toLowerCase().includes(q))
      );
    });
  }, [groups, search, statusFilter]);

  const activeGroup: PicGroup | null = useMemo(
    () => groups.find((g) => g.key === activeGroupKey) ?? null,
    [groups, activeGroupKey]
  );

  // Initialize checklist when entering an institution group
  useEffect(() => {
    if (!activeGroup) return;
    const pendingIds = activeGroup.participants
      .filter((p) => !p.sudahDiambil)
      .map((p) => p.id);
    setSelectedIds(new Set(pendingIds));
    setReceiverName(activeGroup.picNama);
    setNote('');
  }, [activeGroup?.key]);

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllPending = () => {
    if (!activeGroup) return;
    const pending = activeGroup.participants.filter((p) => !p.sudahDiambil).map((p) => p.id);
    setSelectedIds(new Set(pending));
  };

  const handleCollectiveSubmit = () => {
    if (!activeGroup) return;
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;
    const finalReceiver = receiverName.trim() || activeGroup.picNama;
    onBulkHandover(ids, finalReceiver, note.trim(), `${activeGroup.sekolah} (${activeGroup.picNama})`);
    setSelectedIds(new Set());
  };

  const handleCopyWhatsApp = async (group: PicGroup) => {
    const handedOver = group.participants.filter((p) => p.sudahDiambil);
    const targetList =
      handedOver.length > 0
        ? handedOver
        : group.participants.filter((p) => selectedIds.has(p.id));

    const listToUse = targetList.length > 0 ? targetList : group.participants;
    const latestTime =
      handedOver.find((p) => p.waktuAmbil)?.waktuAmbil ?? new Date().toISOString();
    const rec =
      handedOver.find((p) => p.namaPengambil)?.namaPengambil ??
      (receiverName.trim() || group.picNama);

    const text = buildWhatsAppReceipt(group, listToUse, rec, latestTime);
    try {
      await navigator.clipboard.writeText(text);
      onNotify(
        'Tanda terima WhatsApp disalin',
        `${listToUse.length} sertifikat untuk ${group.sekolah} siap ditempel ke WA.`
      );
    } catch {
      onNotify('Gagal menyalin otomatis', 'Pastikan izin clipboard browser aktif.');
    }
  };

  // DETAIL WORKSPACE FOR SELECTED INSTITUTION
  if (activeGroup) {
    const pendingCount = activeGroup.participants.filter((p) => !p.sudahDiambil).length;
    const selectedPendingCount = activeGroup.participants.filter(
      (p) => !p.sudahDiambil && selectedIds.has(p.id)
    ).length;

    return (
      <div className="space-y-5 pb-10">
        {/* Back bar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveGroupKey(null)}
            className="min-h-[44px] px-3.5 rounded-xl bg-white border border-[#EFECE6] text-sm font-semibold text-[#18181B] hover:border-[#C59B27] inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Daftar Instansi</span>
          </button>

          <button
            type="button"
            onClick={() => handleCopyWhatsApp(activeGroup)}
            className="min-h-[44px] px-4 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-sm font-semibold inline-flex items-center gap-2 hover:bg-[#D1FAE5] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <MessageSquare className="w-4 h-4" />
            <span>Salin Tanda Terima WA</span>
          </button>
        </div>

        {/* Institution Summary Card */}
        <section className="luxury-card p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#8A6508] font-medium mb-1">
                <span>Mode Serah Terima Kolektif</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{activeGroup.certRange}</span>
                <span aria-hidden="true">·</span>
                <span>{activeGroup.maps.join(', ')}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#18181B]">
                {activeGroup.sekolah}
              </h2>
              <p className="text-sm text-[#64748B] mt-1">
                PIC Terdaftar: <strong className="text-[#18181B]">{activeGroup.picNama}</strong>
              </p>
            </div>

            <div className="sm:text-right shrink-0">
              <div className="text-2xl font-extrabold text-[#18181B] tabular-nums">
                {activeGroup.diambil} / {activeGroup.total}
              </div>
              <div className="text-xs text-[#64748B]">sertifikat sudah diserahkan</div>
            </div>
          </div>

          <div className="mt-4 h-2.5 bg-[#F4F1EA] rounded-full overflow-hidden">
            <div
              className="h-full gold-gradient-bar rounded-full transition-all duration-500"
              style={{ width: `${activeGroup.percent}%` }}
            />
          </div>

          {/* Receiver Input + Bulk Submit */}
          {pendingCount > 0 ? (
            <div className="mt-5 pt-5 border-t border-[#EFECE6] grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-5">
                <label className="block text-xs font-semibold text-[#64748B] mb-1.5">
                  Nama Penerima (PIC / Perwakilan)
                </label>
                <input
                  type="text"
                  value={receiverName}
                  onChange={(e) => setReceiverName(e.target.value)}
                  placeholder="Nama PIC atau perwakilan..."
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E6DFD1] text-sm text-[#18181B] focus:outline-none focus:bg-white focus:border-[#C59B27]"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-xs font-semibold text-[#64748B] mb-1.5">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Mis. Diambil wakil guru"
                  className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E6DFD1] text-sm text-[#18181B] focus:outline-none focus:bg-white focus:border-[#C59B27]"
                />
              </div>

              <div className="md:col-span-4">
                <button
                  type="button"
                  disabled={selectedPendingCount === 0}
                  onClick={handleCollectiveSubmit}
                  className="w-full min-h-[44px] px-4 rounded-xl gold-gradient text-[#1C1504] text-sm font-bold inline-flex items-center justify-center gap-2 shadow-[0_4px_14px_-4px_rgba(184,134,11,0.4)] hover:brightness-[0.97] active:scale-[0.99] disabled:opacity-45 transition-all cursor-pointer disabled:cursor-not-allowed"
                >
                  <CheckCheck className="w-4 h-4" />
                  <span>Serahkan Kolektif ({selectedPendingCount})</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-5 pt-4 border-t border-[#EFECE6] flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#047857]">
                <Check className="w-4 h-4" />
                <span>Seluruh sertifikat untuk instansi ini telah diserahkan.</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopyWhatsApp(activeGroup)}
                className="text-xs font-semibold text-[#8A6508] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Salin ulang tanda terima WA</span>
              </button>
            </div>
          )}
        </section>

        {/* Checklist of Students */}
        <section className="luxury-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EFECE6] bg-[#FAF9F6] flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#18181B]">
              Daftar Santri ({activeGroup.total} peserta)
            </h3>
            {pendingCount > 0 && (
              <div className="flex items-center gap-3 text-xs font-semibold">
                <button
                  type="button"
                  onClick={selectAllPending}
                  className="text-[#8A6508] hover:text-[#6B4D06] cursor-pointer"
                >
                  Pilih Semua Belum Diambil ({pendingCount})
                </button>
                <span aria-hidden="true" className="text-[#D6D0C4]">|</span>
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set())}
                  className="text-[#64748B] hover:text-[#18181B] cursor-pointer"
                >
                  Kosongkan
                </button>
              </div>
            )}
          </div>

          <div className="divide-y divide-[#F3EFE8]">
            {activeGroup.participants.map((p) => {
              const loc = getMapLocation(p.no);
              const isChecked = selectedIds.has(p.id);

              return (
                <div
                  key={p.id}
                  onClick={() => {
                    if (!p.sudahDiambil) toggleItem(p.id);
                    else onSelectParticipant(p);
                  }}
                  className={`px-5 py-3.5 flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    p.sudahDiambil
                      ? 'bg-[#FCFDFC] hover:bg-[#F5FBF8]'
                      : isChecked
                        ? 'bg-[#FDFBF5]'
                        : 'bg-white hover:bg-[#FAF9F6]'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {p.sudahDiambil ? (
                      <div className="w-6 h-6 rounded-lg bg-[#ECFDF5] text-[#047857] flex items-center justify-center shrink-0">
                        <Check className="w-4 h-4" />
                      </div>
                    ) : (
                      <div
                        className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors ${
                          isChecked
                            ? 'bg-[#B8860B] border-[#B8860B] text-white'
                            : 'border-[#D6D0C4] bg-white'
                        }`}
                      >
                        {isChecked && <Check className="w-3.5 h-3.5" />}
                      </div>
                    )}

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-[#FDF8EB] border border-[#F3E2B3] text-[#8A6508] text-xs font-semibold tabular-nums">
                          {p.noSertifikat}
                        </span>
                        <span className="text-xs text-[#64748B] tabular-nums">
                          {loc.mapShort} · Hal. {loc.pageInMap}
                        </span>
                      </div>
                      <p className="text-[15px] font-semibold text-[#18181B] mt-1 truncate">
                        {p.revisiNama || p.namaSantri}
                      </p>
                      {p.sudahDiambil && (
                        <p className="text-xs text-[#047857] mt-0.5">
                          Diterima {p.namaPengambil || activeGroup.picNama} · {formatTimeOnlyID(p.waktuAmbil)}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectParticipant(p);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#64748B] hover:text-[#18181B] hover:bg-[#F4F1EA] shrink-0 cursor-pointer"
                  >
                    Detail
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  // GROUP LIST OVERVIEW
  return (
    <div className="space-y-5 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#18181B]">
            Mode Kolektif PIC &amp; Instansi
          </h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            {groups.length} grup lembaga terdaftar — serahkan banyak sertifikat sekaligus dalam satu stempel waktu
          </p>
        </div>
      </div>

      {/* Search & Status Segmented Buttons */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#8A6508] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama sekolah, lembaga, PIC, atau santri..."
            className="w-full h-11 pl-11 pr-9 rounded-xl bg-white border border-[#E6DFD1] text-sm text-[#18181B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#C59B27]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-[#64748B] hover:text-[#18181B] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="inline-flex p-1 rounded-xl bg-white border border-[#EFECE6] self-start">
          {(
            [
              { id: 'semua', label: 'Semua' },
              { id: 'belum', label: 'Belum Tuntas' },
              { id: 'selesai', label: 'Selesai' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3.5 h-9 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-[#FDF8EB] text-[#8A6508]'
                  : 'text-[#64748B] hover:text-[#18181B]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Cards Grid */}
      {filteredGroups.length === 0 ? (
        <div className="luxury-card p-10 text-center">
          <Building2 className="w-8 h-8 text-[#D6D0C4] mx-auto mb-2" />
          <p className="text-sm font-semibold text-[#18181B]">Grup instansi tidak ditemukan</p>
          <p className="text-xs text-[#64748B] mt-1">Ubah kata kunci pencarian atau filter status.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredGroups.map((g) => {
            const isComplete = g.belum === 0;
            return (
              <article
                key={g.key}
                onClick={() => setActiveGroupKey(g.key)}
                className="luxury-card p-5 flex flex-col justify-between gap-4 hover:border-[#DFC98E] transition-all cursor-pointer group"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-[#FDF8EB] border border-[#F3E2B3] text-[#8A6508] text-xs font-semibold tabular-nums">
                      {g.certRange}
                    </span>
                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded-md ${
                        isComplete
                          ? 'bg-[#ECFDF5] text-[#047857]'
                          : 'bg-[#FFFBEB] text-[#B45309]'
                      }`}
                    >
                      {isComplete ? 'Selesai' : `Sisa ${g.belum}`}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-[#18181B] leading-snug group-hover:text-[#8A6508] transition-colors">
                    {g.sekolah}
                  </h3>

                  <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#64748B]">
                    <span className="inline-flex items-center gap-1">
                      <User className="w-3.5 h-3.5 text-[#94A3B8]" />
                      {g.picNama}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <FolderOpen className="w-3.5 h-3.5 text-[#94A3B8]" />
                      {g.maps.join(', ')}
                    </span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5 tabular-nums">
                    <span className="text-[#64748B]">Progres Pengambilan</span>
                    <span className="font-bold text-[#18181B]">
                      {g.diambil} / {g.total} ({g.percent}%)
                    </span>
                  </div>
                  <div className="h-2 bg-[#F4F1EA] rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isComplete ? 'bg-[#047857]' : 'gold-gradient-bar'
                      }`}
                      style={{ width: `${g.percent}%` }}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
