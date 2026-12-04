import React, { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { KategoriType, Participant } from '../types';
import { getNextCertificateNumber } from '../utils/certificateUtils';

interface AddParticipantModalProps {
  isOpen: boolean;
  participants: Participant[];
  onClose: () => void;
  onAddParticipant: (participant: Participant) => void;
}

export const AddParticipantModal: React.FC<AddParticipantModalProps> = ({
  isOpen,
  participants,
  onClose,
  onAddParticipant,
}) => {
  const [namaSantri, setNamaSantri] = useState('');
  const [sekolah, setSekolah] = useState('');
  const [kategori, setKategori] = useState<KategoriType>('mandiri');
  const [picNama, setPicNama] = useState('');
  const [catatan, setCatatan] = useState('');
  const [markTakenNow, setMarkTakenNow] = useState(false);

  const nextInfo = getNextCertificateNumber(participants);

  useEffect(() => {
    if (isOpen) {
      setNamaSantri('');
      setSekolah('');
      setKategori('mandiri');
      setPicNama('');
      setCatatan('');
      setMarkTakenNow(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaSantri.trim()) return;

    const now = new Date().toISOString();
    const newParticipant: Participant = {
      id: nextInfo.noSertifikat,
      no: nextInfo.no,
      namaSantri: namaSantri.trim().toUpperCase(),
      sekolah: sekolah.trim() || '-',
      kategori,
      picNama: kategori === 'instansi' ? picNama.trim() : '',
      noSertifikat: nextInfo.noSertifikat,
      sudahDiambil: markTakenNow,
      namaPengambil: markTakenNow
        ? kategori === 'instansi' && picNama.trim()
          ? picNama.trim()
          : namaSantri.trim().toUpperCase()
        : '',
      waktuAmbil: markTakenNow ? now : null,
      catatan: catatan.trim() || 'Peserta susulan',
      revisiNama: '',
      perluCetakUlang: false,
      isSusulan: true,
      updatedAt: now,
    };

    onAddParticipant(newParticipant);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-[#18181B]/40 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tambah Peserta Susulan"
        className="relative z-10 w-full max-w-lg bg-white rounded-2xl border border-[#EFECE6] shadow-2xl overflow-hidden"
      >
        <div className="h-[3px] w-full gold-gradient-bar" />
        <div className="px-6 py-4 border-b border-[#EFECE6] flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[#18181B]">
              Tambah Peserta Susulan
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Nomor sertifikat lanjutan dibuat otomatis oleh sistem
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="w-9 h-9 rounded-xl bg-[#FAF9F6] hover:bg-[#F3EFE8] flex items-center justify-center text-[#18181B] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3.5 rounded-xl bg-[#FDF8EB] border border-[#F3E2B3] flex items-center justify-between">
            <span className="text-xs font-medium text-[#8A6508]">Nomor Sertifikat Otomatis</span>
            <span className="text-sm font-bold text-[#8A6508] tracking-wide tabular-nums">
              {nextInfo.noSertifikat}
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#64748B] mb-1.5">
              Nama Lengkap Santri *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={namaSantri}
              onChange={(e) => setNamaSantri(e.target.value)}
              placeholder="Contoh: MUHAMMAD FATHAN AL-GHIFARI"
              className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E6DFD1] text-sm text-[#18181B] uppercase focus:outline-none focus:bg-white focus:border-[#C59B27]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#64748B] mb-1.5">
                Sekolah / Lembaga
              </label>
              <input
                type="text"
                value={sekolah}
                onChange={(e) => setSekolah(e.target.value)}
                placeholder="Nama sekolah / TPA / Umum"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E6DFD1] text-sm text-[#18181B] focus:outline-none focus:bg-white focus:border-[#C59B27]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#64748B] mb-1.5">
                Jalur Pendaftaran
              </label>
              <select
                value={kategori}
                onChange={(e) => setKategori(e.target.value as KategoriType)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E6DFD1] text-sm font-medium text-[#18181B] focus:outline-none focus:bg-white focus:border-[#C59B27]"
              >
                <option value="mandiri">Mandiri</option>
                <option value="instansi">Instansi / PIC</option>
              </select>
            </div>
          </div>

          {kategori === 'instansi' && (
            <div>
              <label className="block text-xs font-semibold text-[#64748B] mb-1.5">
                Nama PIC Instansi
              </label>
              <input
                type="text"
                value={picNama}
                onChange={(e) => setPicNama(e.target.value)}
                placeholder="Nama penanggung jawab instansi"
                className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E6DFD1] text-sm text-[#18181B] focus:outline-none focus:bg-white focus:border-[#C59B27]"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-[#64748B] mb-1.5">
              Catatan (Opsional)
            </label>
            <input
              type="text"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Mis. Daftar ulang di lokasi"
              className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F6] border border-[#E6DFD1] text-sm text-[#18181B] focus:outline-none focus:bg-white focus:border-[#C59B27]"
            />
          </div>

          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              checked={markTakenNow}
              onChange={(e) => setMarkTakenNow(e.target.checked)}
              className="w-4 h-4 accent-[#B8860B] rounded cursor-pointer"
            />
            <span className="text-xs font-semibold text-[#18181B]">
              Langsung tandai sebagai Sudah Diambil
            </span>
          </label>

          <div className="pt-3 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl bg-white border border-[#EFECE6] text-sm font-semibold text-[#64748B] hover:text-[#18181B] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl gold-gradient text-[#1C1504] text-sm font-bold inline-flex items-center gap-2 shadow-[0_4px_14px_-4px_rgba(184,134,11,0.35)] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Simpan Peserta Susulan</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
