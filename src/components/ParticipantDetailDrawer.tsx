import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FileEdit,
  FolderOpen,
  RotateCcw,
  Save,
  X,
} from 'lucide-react';
import { Participant } from '../types';
import {
  formatDateTimeID,
  getMapLocation,
  isLockSlot,
  normalizeName,
} from '../utils/certificateUtils';

interface ParticipantDetailDrawerProps {
  participant: Participant | null;
  allParticipants: Participant[];
  onClose: () => void;
  onSaveParticipant: (updated: Participant, actionKind: 'handover' | 'undo' | 'revision' | 'update') => void;
  onSwitchParticipant: (p: Participant) => void;
}

export const ParticipantDetailDrawer: React.FC<ParticipantDetailDrawerProps> = ({
  participant,
  allParticipants,
  onClose,
  onSaveParticipant,
  onSwitchParticipant,
}) => {
  const [namaPengambil, setNamaPengambil] = useState('');
  const [catatan, setCatatan] = useState('');
  const [revisiNama, setRevisiNama] = useState('');
  const [perluCetakUlang, setPerluCetakUlang] = useState(false);

  useEffect(() => {
    if (!participant) return;
    setNamaPengambil(
      participant.namaPengambil ||
        (participant.kategori === 'instansi' ? participant.picNama : participant.namaSantri)
    );
    setCatatan(participant.catatan || '');
    setRevisiNama(participant.revisiNama || '');
    setPerluCetakUlang(Boolean(participant.perluCetakUlang || participant.revisiNama));
  }, [participant]);

  if (!participant) return null;

  const loc = getMapLocation(participant.no);
  const locked = isLockSlot(participant.no);
  const sameNamePeers = allParticipants.filter(
    (p) =>
      p.id !== participant.id &&
      normalizeName(p.namaSantri) === normalizeName(participant.namaSantri)
  );

  const handleMarkHandedOver = () => {
    const now = new Date().toISOString();
    onSaveParticipant(
      {
        ...participant,
        sudahDiambil: true,
        namaPengambil: namaPengambil.trim() || participant.picNama || participant.namaSantri,
        waktuAmbil: participant.waktuAmbil || now,
        catatan: catatan.trim(),
        revisiNama: revisiNama.trim().toUpperCase(),
        perluCetakUlang: perluCetakUlang || Boolean(revisiNama.trim()),
        updatedAt: now,
      },
      'handover'
    );
  };

  const handleUndoHandover = () => {
    const now = new Date().toISOString();
    onSaveParticipant(
      {
        ...participant,
        sudahDiambil: false,
        namaPengambil: '',
        waktuAmbil: null,
        catatan: catatan.trim(),
        revisiNama: revisiNama.trim().toUpperCase(),
        perluCetakUlang: perluCetakUlang || Boolean(revisiNama.trim()),
        updatedAt: now,
      },
      'undo'
    );
  };

  const handleSaveDetails = () => {
    const now = new Date().toISOString();
    const cleanedRevision = revisiNama.trim().toUpperCase();
    const isRevChange =
      cleanedRevision !== (participant.revisiNama || '') ||
      (perluCetakUlang || Boolean(cleanedRevision)) !== Boolean(participant.perluCetakUlang);

    onSaveParticipant(
      {
        ...participant,
        namaPengambil: participant.sudahDiambil ? namaPengambil.trim() : participant.namaPengambil,
        catatan: catatan.trim(),
        revisiNama: cleanedRevision,
        perluCetakUlang: perluCetakUlang || Boolean(cleanedRevision),
        updatedAt: now,
      },
      isRevChange ? 'revision' : 'update'
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end lg:items-stretch lg:justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#18181B]/35 backdrop-blur-[2px] transition-opacity"
        onClick={onClose}
      />

      {/* Panel: Bottom Sheet on Mobile, Right Drawer on Desktop */}
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={`Detail Sertifikat ${participant.namaSantri}`}
        className="relative z-10 w-full lg:max-w-lg bg-white rounded-t-3xl lg:rounded-none lg:rounded-l-2xl border-t lg:border-t-0 lg:border-l border-[#EFECE6] shadow-2xl max-h-[90vh] lg:max-h-screen flex flex-col overflow-hidden"
      >
        {/* Mobile grab handle */}
        <div className="lg:hidden pt-3 pb-1 flex justify-center">
          <div className="w-10 h-1.5 rounded-full bg-[#E2DACB]" />
        </div>

        {/* Drawer Header */}
        <div className="px-6 py-4 border-b border-[#EFECE6] flex items-center justify-between gap-3">
          <div>
            <span className="inline-block px-2.5 py-1 rounded-lg bg-[#FDF8EB] border border-[#F3E2B3] text-[#8A6508] text-xs font-bold tracking-wide tabular-nums">
              {participant.noSertifikat}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail"
            className="w-10 h-10 rounded-xl bg-[#FAF9F6] hover:bg-[#F3EFE8] text-[#18181B] flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Identity & Physical Map */}
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              {participant.sudahDiambil ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ECFDF5] text-[#047857] text-xs font-semibold">
                  <Check className="w-3.5 h-3.5" />
                  Sudah Diambil
                </span>
              ) : (
                <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-[#FFFBEB] text-[#B45309] text-xs font-semibold">
                  Belum Diambil
                </span>
              )}

              {participant.perluCetakUlang && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] text-xs font-semibold">
                  <FileEdit className="w-3.5 h-3.5" />
                  Perlu Cetak Ulang
                </span>
              )}
            </div>

            <h2 className="text-xl font-bold tracking-tight text-[#18181B] leading-snug">
              {participant.revisiNama || participant.namaSantri}
            </h2>
            {participant.revisiNama && (
              <p className="text-xs text-[#94A3B8] line-through mt-0.5">
                Nama awal: {participant.namaSantri}
              </p>
            )}

            <div className="mt-3 text-sm text-[#475569] space-y-1">
              <div>
                <span className="text-[#64748B]">Sekolah / Lembaga: </span>
                <strong className="font-semibold text-[#18181B]">{participant.sekolah}</strong>
              </div>
              <div>
                <span className="text-[#64748B]">Jalur: </span>
                <strong className="font-semibold text-[#18181B] capitalize">
                  {participant.kategori}
                </strong>
                {participant.picNama && (
                  <>
                    <span className="text-[#64748B]"> · PIC: </span>
                    <strong className="font-semibold text-[#18181B]">{participant.picNama}</strong>
                  </>
                )}
              </div>
            </div>

            {/* Physical Map Box */}
            <div className="mt-4 p-4 rounded-xl bg-[#FAF9F6] border border-[#EFECE6] flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#FDF8EB] border border-[#F3E2B3] text-[#8A6508] flex items-center justify-center shrink-0">
                  <FolderOpen className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs text-[#64748B]">Lokasi Fisik Sertifikat</div>
                  <div className="text-sm font-bold text-[#18181B]">{loc.mapLabel}</div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-[11px] text-[#64748B]">Urutan di Map</div>
                <div className="text-base font-extrabold text-[#8A6508] tabular-nums">
                  Hal. {loc.pageInMap}
                </div>
              </div>
            </div>

            {/* Lock Slot Warning */}
            {locked && (
              <div className="mt-3 p-3.5 rounded-xl bg-[#FFF1F2] border border-[#FECDD3] text-[#BE123C] text-xs leading-relaxed flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <strong className="font-bold block">Slot Pengunci Batch 1 — Cek Panitia</strong>
                  Nomor urut {participant.no} adalah penanda batas susunan Batch 1. Verifikasi kesesuaian nama dan sekolah sebelum diserahkan.
                </div>
              </div>
            )}

            {/* Same-name peer detector */}
            {sameNamePeers.length > 0 && (
              <div className="mt-3 p-3.5 rounded-xl bg-[#FDF8EB] border border-[#F3E2B3] text-[#8A6508] text-xs space-y-2">
                <div className="flex items-center gap-1.5 font-bold">
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                  <span>Nama sama terdeteksi — pastikan Sekolah &amp; PIC sesuai</span>
                </div>
                <div className="space-y-1.5">
                  {sameNamePeers.map((peer) => (
                    <button
                      key={peer.id}
                      type="button"
                      onClick={() => onSwitchParticipant(peer)}
                      className="w-full text-left px-3 py-2 rounded-lg bg-white/80 hover:bg-white border border-[#F3E2B3] flex items-center justify-between gap-2 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <span className="font-bold text-[#18181B] tabular-nums">
                          {peer.noSertifikat}
                        </span>
                        <span className="text-[#64748B] block truncate">
                          {peer.sekolah} {peer.picNama ? `· PIC: ${peer.picNama}` : '· Mandiri'}
                        </span>
                      </div>
                      <span className="text-[11px] font-semibold text-[#8A6508] shrink-0">
                        Buka →
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Handover Form */}
          <div className="pt-5 border-t border-[#EFECE6] space-y-4">
            <h3 className="text-sm font-bold text-[#18181B]">Pencatatan Serah Terima</h3>

            {participant.sudahDiambil && participant.waktuAmbil && (
              <div className="text-xs text-[#047857] bg-[#ECFDF5] px-3.5 py-2.5 rounded-xl tabular-nums">
                Tercatat diambil pada <strong>{formatDateTimeID(participant.waktuAmbil)}</strong>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#64748B] mb-1.5">
                Nama Pengambil / Perwakilan
              </label>
              <input
                type="text"
                value={namaPengambil}
                onChange={(e) => setNamaPengambil(e.target.value)}
                placeholder="Isi nama pengambil sertifikat..."
                className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E6DFD1] text-sm text-[#18181B] focus:outline-none focus:bg-white focus:border-[#C59B27]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#64748B] mb-1.5">
                Catatan Panitia (Opsional)
              </label>
              <textarea
                rows={2}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Mis. Diambil orang tua / titip wali kelas..."
                className="w-full p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E6DFD1] text-sm text-[#18181B] focus:outline-none focus:bg-white focus:border-[#C59B27] resize-none"
              />
            </div>
          </div>

          {/* Spelling Revision Section */}
          <div className="pt-5 border-t border-[#EFECE6] space-y-3">
            <div>
              <h3 className="text-sm font-bold text-[#18181B]">Revisi Ejaan &amp; Cetak Ulang</h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Jika ada kesalahan ketik pada sertifikat tercetak, isi koreksi nama di bawah.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#64748B] mb-1.5">
                Koreksi Ejaan Nama Santri
              </label>
              <input
                type="text"
                value={revisiNama}
                onChange={(e) => {
                  const val = e.target.value;
                  setRevisiNama(val);
                  if (val.trim()) setPerluCetakUlang(true);
                }}
                placeholder="Kosongkan jika ejaan sudah benar"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E6DFD1] text-sm text-[#18181B] uppercase focus:outline-none focus:bg-white focus:border-[#C59B27]"
              />
            </div>

            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={perluCetakUlang}
                onChange={(e) => setPerluCetakUlang(e.target.checked)}
                className="w-4 h-4 accent-[#B8860B] rounded cursor-pointer"
              />
              <span className="text-xs font-semibold text-[#18181B]">
                Tandai sebagai &ldquo;Perlu Cetak Ulang&rdquo;
              </span>
            </label>
          </div>
        </div>

        {/* Sticky Footer Actions */}
        <div className="px-6 py-4 border-t border-[#EFECE6] bg-[#FAF9F6] pb-safe flex flex-col sm:flex-row gap-2.5">
          {participant.sudahDiambil ? (
            <>
              <button
                type="button"
                onClick={handleSaveDetails}
                className="flex-1 min-h-[46px] px-4 rounded-xl gold-gradient text-[#1C1504] text-sm font-bold inline-flex items-center justify-center gap-2 shadow-[0_4px_14px_-4px_rgba(184,134,11,0.35)] cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Perubahan</span>
              </button>
              <button
                type="button"
                onClick={handleUndoHandover}
                className="min-h-[46px] px-4 rounded-xl bg-white border border-[#FECDD3] text-[#BE123C] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#FFF1F2] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Undo Ambil</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleMarkHandedOver}
                className="flex-1 min-h-[46px] px-4 rounded-xl gold-gradient text-[#1C1504] text-sm font-bold inline-flex items-center justify-center gap-2 shadow-[0_4px_14px_-4px_rgba(184,134,11,0.35)] cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Serahkan Sertifikat</span>
              </button>
              <button
                type="button"
                onClick={handleSaveDetails}
                className="min-h-[46px] px-4 rounded-xl bg-white border border-[#E6DFD1] text-[#18181B] text-sm font-semibold inline-flex items-center justify-center gap-2 hover:border-[#C59B27] cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Catatan</span>
              </button>
            </>
          )}
        </div>
      </aside>
    </div>
  );
};
