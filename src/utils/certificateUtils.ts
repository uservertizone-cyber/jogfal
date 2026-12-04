import { MapLocation, Participant, PicGroup } from '../types';

export const LOCK_SLOT_NUMBERS = new Set<number>([285, 288]);

export function getMapLocation(no: number): MapLocation {
  if (no >= 1 && no <= 120) {
    return {
      batch: 1,
      batchLabel: 'Batch 1',
      mapNumber: 1,
      mapShort: 'Map 1',
      mapLabel: 'Batch 1 • Map 1 (Hal. 1–120)',
      pageInMap: no,
      rangeLabel: 'Hal. 1–120',
    };
  }
  if (no >= 121 && no <= 227) {
    return {
      batch: 1,
      batchLabel: 'Batch 1',
      mapNumber: 2,
      mapShort: 'Map 2',
      mapLabel: 'Batch 1 • Map 2 (Hal. 1–107)',
      pageInMap: no - 120,
      rangeLabel: 'Hal. 1–107',
    };
  }
  if (no >= 228 && no <= 325) {
    return {
      batch: 1,
      batchLabel: 'Batch 1',
      mapNumber: 3,
      mapShort: 'Map 3 Mandiri',
      mapLabel: 'Batch 1 • Map 3 Mandiri (Hal. 1–98)',
      pageInMap: no - 227,
      rangeLabel: 'Hal. 1–98',
    };
  }
  if (no >= 326 && no <= 485) {
    return {
      batch: 2,
      batchLabel: 'Batch 2',
      mapNumber: 4,
      mapShort: 'Map 4',
      mapLabel: 'Batch 2 • Map 4 (Hal. 1–160)',
      pageInMap: no - 325,
      rangeLabel: 'Hal. 1–160',
    };
  }
  if (no >= 486 && no <= 580) {
    return {
      batch: 2,
      batchLabel: 'Batch 2',
      mapNumber: 5,
      mapShort: 'Map 5',
      mapLabel: 'Batch 2 • Map 5 (Hal. 1–95)',
      pageInMap: no - 485,
      rangeLabel: 'Hal. 1–95',
    };
  }
  return {
    batch: 3,
    batchLabel: 'Susulan',
    mapNumber: 6,
    mapShort: 'Map Susulan',
    mapLabel: `Susulan • Map Tambahan (No. ${no})`,
    pageInMap: Math.max(1, no - 580),
    rangeLabel: `No. ${no}`,
  };
}

export function isLockSlot(no: number): boolean {
  return LOCK_SLOT_NUMBERS.has(no);
}

export function normalizeName(name: string): string {
  return name
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
}

export function buildDuplicateNameMap(participants: Participant[]): Map<string, Participant[]> {
  const counts = new Map<string, Participant[]>();
  for (const p of participants) {
    const key = normalizeName(p.namaSantri);
    if (!key) continue;
    const list = counts.get(key) ?? [];
    list.push(p);
    counts.set(key, list);
  }
  const duplicates = new Map<string, Participant[]>();
  for (const [key, list] of counts.entries()) {
    if (list.length > 1) {
      duplicates.set(key, list);
    }
  }
  return duplicates;
}

export function formatCertNumber(no: number): string {
  const padded = String(no).padStart(3, '0');
  return `${padded}/JOGFAL/XII/2026`;
}

export function getNextCertificateNumber(participants: Participant[]): { no: number; noSertifikat: string } {
  const maxExisting = participants.reduce((acc, p) => Math.max(acc, p.no), 0);
  const nextNo = Math.max(581, maxExisting + 1);
  return {
    no: nextNo,
    noSertifikat: formatCertNumber(nextNo),
  };
}

export function formatDateTimeID(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatTimeOnlyID(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function normalizeGroupKeyPart(val: string): string {
  return val
    .trim()
    .toLowerCase()
    .replace(/,\s*s\.?\s*pd\.?/gi, '')
    .replace(/,\s*s\.?\s*ag\.?/gi, '')
    .replace(/[.,'`’"]/g, '')
    .replace(/\s+/g, ' ');
}

export function buildPicGroups(participants: Participant[]): PicGroup[] {
  const instansiList = participants.filter((p) => p.kategori === 'instansi');
  const map = new Map<string, { sekolah: string; picNama: string; items: Participant[] }>();

  for (const p of instansiList) {
    const sekolahDisplay = p.sekolah.trim() || 'Instansi Tanpa Nama';
    const picDisplay = p.picNama.trim() || 'PIC Belum Tercatat';
    const key = `${normalizeGroupKeyPart(sekolahDisplay)}__${normalizeGroupKeyPart(picDisplay)}`;

    const existing = map.get(key);
    if (existing) {
      existing.items.push(p);
    } else {
      map.set(key, {
        sekolah: sekolahDisplay,
        picNama: picDisplay,
        items: [p],
      });
    }
  }

  const groups: PicGroup[] = [];
  for (const [key, value] of map.entries()) {
    const sorted = [...value.items].sort((a, b) => a.no - b.no);
    const total = sorted.length;
    const diambil = sorted.filter((p) => p.sudahDiambil).length;
    const belum = total - diambil;
    const percent = total > 0 ? Math.round((diambil / total) * 100) : 0;

    const firstNo = String(sorted[0].no).padStart(3, '0');
    const lastNo = String(sorted[sorted.length - 1].no).padStart(3, '0');
    const certRange = total === 1 ? `No. ${firstNo}` : `No. ${firstNo} – ${lastNo}`;

    const mapSet = new Set<string>();
    for (const p of sorted) {
      mapSet.add(getMapLocation(p.no).mapShort);
    }

    groups.push({
      key,
      sekolah: value.sekolah,
      picNama: value.picNama,
      participants: sorted,
      total,
      diambil,
      belum,
      percent,
      certRange,
      maps: Array.from(mapSet),
    });
  }

  return groups.sort((a, b) => {
    // Incomplete groups first, then by lowest cert number
    if (a.belum > 0 && b.belum === 0) return -1;
    if (a.belum === 0 && b.belum > 0) return 1;
    return (a.participants[0]?.no ?? 0) - (b.participants[0]?.no ?? 0);
  });
}

export function buildWhatsAppReceipt(
  group: PicGroup,
  handedOverParticipants: Participant[],
  receiverName: string,
  timestampIso: string
): string {
  const sorted = [...handedOverParticipants].sort((a, b) => a.no - b.no);
  const waktu = formatDateTimeID(timestampIso);
  const lines = sorted.map(
    (p, idx) =>
      `${idx + 1}. ${p.noSertifikat} — ${p.revisiNama ? `${p.revisiNama} (Revisi)` : p.namaSantri}`
  );

  return [
    '*TANDA TERIMA SERTIFIKAT*',
    '*JOGJA MENGHAFAL 2026*',
    '────────────────────────',
    `Lembaga / Sekolah : ${group.sekolah}`,
    `PIC Terdaftar     : ${group.picNama}`,
    `Diterima Oleh     : ${receiverName || group.picNama}`,
    `Waktu Serah Terima: ${waktu}`,
    `Jumlah Diserahkan : ${sorted.length} dari ${group.total} sertifikat`,
    '',
    '*Daftar Sertifikat:*',
    ...lines,
    '',
    'Terima kasih atas partisipasi dalam Jogja Menghafal 2026.',
    '_Panitia Distribusi Sertifikat Jogja Menghafal 2026_',
  ].join('\n');
}
