import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { ActivityLog, DataSourceMode, KategoriType, Participant } from '../types';
import { buildPicGroups, formatCertNumber, formatDateTimeID, getMapLocation } from './certificateUtils';

export const DEFAULT_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1fuMB7TaTnI5KV53SM57dWn8zUYsqEbLe/edit?gid=694874492#gid=694874492';
export const DEFAULT_SHEET_NAME = 'GABUNGAN';
export const LOCAL_ATTACHED_CSV_URL =
  '/assets/aistudio/Data_Setting_Sertifikat_Jogja_Menghafal_2026_Final-v4_c4d725bc';

export interface ParsedSheetUrl {
  spreadsheetId: string | null;
  gid: string;
}

export function parseGoogleSheetUrl(url: string): ParsedSheetUrl {
  const trimmed = url.trim();
  const idMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  const gidMatch = trimmed.match(/[?#&]gid=(\d+)/);
  return {
    spreadsheetId: idMatch ? idMatch[1] : null,
    gid: gidMatch ? gidMatch[1] : '694874492',
  };
}

export function makeParticipantId(no: number, noSertifikat?: string): string {
  const cleanCert = (noSertifikat || '').trim();
  if (cleanCert) return cleanCert;
  return formatCertNumber(no);
}

function normalizeKategori(raw: unknown, picNama: string): KategoriType {
  const s = String(raw ?? '').trim().toLowerCase();
  if (s.includes('mandiri')) return 'mandiri';
  if (s.includes('instansi') || s.includes('lembaga') || s.includes('kolektif')) return 'instansi';
  return picNama.trim() ? 'instansi' : 'mandiri';
}

function parseBooleanish(val: unknown): boolean {
  if (typeof val === 'boolean') return val;
  const s = String(val ?? '').trim().toLowerCase();
  return s === 'true' || s === 'ya' || s === 'yes' || s === 'sudah' || s === 'sudah diambil' || s === '1';
}

function findColumnValue(row: Record<string, unknown>, candidates: string[]): unknown {
  const keys = Object.keys(row);
  for (const candidate of candidates) {
    const exact = keys.find((k) => k.trim().toLowerCase() === candidate.toLowerCase());
    if (exact !== undefined && row[exact] !== undefined) return row[exact];
  }
  for (const candidate of candidates) {
    const partial = keys.find((k) => k.trim().toLowerCase().includes(candidate.toLowerCase()));
    if (partial !== undefined && row[partial] !== undefined) return row[partial];
  }
  return '';
}

export function normalizeRowsToParticipants(rows: Record<string, unknown>[]): Participant[] {
  const result: Participant[] = [];
  let autoCounter = 1;

  for (const row of rows) {
    const rawNama = String(
      findColumnValue(row, ['NAMA SANTRI', 'nama santri', 'namaSantri', 'nama', 'peserta']) ?? ''
    ).trim();

    if (!rawNama) continue;
    // Skip duplicate header lines if embedded
    if (rawNama.toUpperCase() === 'NAMA SANTRI') continue;

    const rawNo = findColumnValue(row, ['No', 'NO', 'no', 'Nomor']);
    const parsedNo = Number.parseInt(String(rawNo ?? '').replace(/[^\d]/g, ''), 10);
    const no = Number.isFinite(parsedNo) && parsedNo > 0 ? parsedNo : autoCounter;
    autoCounter = Math.max(autoCounter + 1, no + 1);

    const sekolah = String(
      findColumnValue(row, ['Sekolah', 'SEKOLAH', 'Instansi', 'Lembaga', 'Asal Sekolah']) ?? ''
    ).trim();

    const picNama = String(
      findColumnValue(row, ['PIC Nama', 'PIC NAMA', 'picNama', 'PIC', 'Nama PIC']) ?? ''
    ).trim();

    const kategori = normalizeKategori(
      findColumnValue(row, ['Kategori', 'KATEGORI', 'Jalur', 'kategori']),
      picNama
    );

    const rawCert = String(
      findColumnValue(row, ['NO SERTIFIKAT', 'No Sertifikat', 'noSertifikat', 'Sertifikat']) ?? ''
    ).trim();
    const noSertifikat = rawCert || formatCertNumber(no);

    // Optional tracking columns if Google Sheet already has Apps Script sync columns
    const sudahDiambil = parseBooleanish(
      findColumnValue(row, ['Status Ambil', 'sudahDiambil', 'Sudah Diambil', 'Status'])
    );
    const namaPengambil = String(
      findColumnValue(row, ['Nama Pengambil', 'namaPengambil', 'Pengambil', 'Penerima']) ?? ''
    ).trim();
    const rawWaktu = String(
      findColumnValue(row, ['Waktu Ambil', 'waktuAmbil', 'Timestamp', 'Tanggal Ambil']) ?? ''
    ).trim();
    const catatan = String(
      findColumnValue(row, ['Catatan', 'catatan', 'Keterangan']) ?? ''
    ).trim();
    const revisiNama = String(
      findColumnValue(row, ['Revisi Nama', 'revisiNama', 'Koreksi Nama']) ?? ''
    ).trim();
    const perluCetakUlang =
      parseBooleanish(findColumnValue(row, ['Perlu Cetak Ulang', 'perluCetakUlang', 'Cetak Ulang'])) ||
      Boolean(revisiNama);
    const updatedAt = String(
      findColumnValue(row, ['Updated At', 'updatedAt']) ?? ''
    ).trim();
    const isSusulan = parseBooleanish(findColumnValue(row, ['Susulan', 'isSusulan'])) || no > 580;

    result.push({
      id: makeParticipantId(no, noSertifikat),
      no,
      namaSantri: rawNama.toUpperCase(),
      sekolah: sekolah || '-',
      kategori,
      picNama: kategori === 'mandiri' ? '' : picNama,
      noSertifikat,
      sudahDiambil,
      namaPengambil,
      waktuAmbil: rawWaktu || null,
      catatan,
      revisiNama,
      perluCetakUlang,
      isSusulan,
      updatedAt: updatedAt || undefined,
    });
  }

  return result.sort((a, b) => a.no - b.no);
}

/**
 * Merges freshly loaded sheet rows with local state.
 * CRITICAL RULE: Never overwrite already-recorded local handover statuses when syncing CSV,
 * and for Apps Script two-way sync, take the newest updatedAt or keep recorded handovers.
 */
export function mergeParticipantsPreservingHandover(
  incoming: Participant[],
  existing: Participant[],
  preferRemoteNewer = false
): Participant[] {
  const existingById = new Map<string, Participant>();
  const existingByNo = new Map<number, Participant>();

  for (const item of existing) {
    existingById.set(item.id, item);
    existingByNo.set(item.no, item);
  }

  const seenIds = new Set<string>();
  const merged: Participant[] = [];

  for (const remote of incoming) {
    const local = existingById.get(remote.id) ?? existingByNo.get(remote.no);
    seenIds.add(remote.id);

    if (!local) {
      merged.push(remote);
      continue;
    }

    const remoteTime = remote.updatedAt ? Date.parse(remote.updatedAt) : 0;
    const localTime = local.updatedAt ? Date.parse(local.updatedAt) : 0;
    const useRemoteTracking =
      preferRemoteNewer &&
      Number.isFinite(remoteTime) &&
      remoteTime > 0 &&
      remoteTime > (Number.isFinite(localTime) ? localTime : 0);

    if (useRemoteTracking) {
      merged.push({
        ...remote,
        id: local.id,
        sudahDiambil: remote.sudahDiambil,
        namaPengambil: remote.namaPengambil || local.namaPengambil,
        waktuAmbil: remote.waktuAmbil || local.waktuAmbil,
        catatan: remote.catatan || local.catatan,
        revisiNama: remote.revisiNama || local.revisiNama,
        perluCetakUlang: remote.perluCetakUlang || Boolean(remote.revisiNama),
      });
    } else {
      // Preserve local handover, notes, and revisions; update master fields from sheet
      merged.push({
        ...remote,
        id: local.id,
        sudahDiambil: local.sudahDiambil || remote.sudahDiambil,
        namaPengambil: local.namaPengambil || remote.namaPengambil,
        waktuAmbil: local.waktuAmbil || remote.waktuAmbil,
        catatan: local.catatan || remote.catatan,
        revisiNama: local.revisiNama || remote.revisiNama,
        perluCetakUlang: local.perluCetakUlang || remote.perluCetakUlang,
        isSusulan: local.isSusulan ?? remote.isSusulan,
        updatedAt: local.updatedAt || remote.updatedAt,
      });
    }
  }

  // Keep any locally added susulan participants not yet in the CSV
  for (const local of existing) {
    if (!seenIds.has(local.id) && local.isSusulan) {
      merged.push(local);
    }
  }

  return merged.sort((a, b) => a.no - b.no);
}

export function parseCsvText(csvText: string): Participant[] {
  const parsed = Papa.parse<Record<string, unknown>>(csvText, {
    header: true,
    skipEmptyLines: true,
  });
  return normalizeRowsToParticipants(parsed.data || []);
}

export async function parseUploadedFile(file: File, preferredSheet = DEFAULT_SHEET_NAME): Promise<{
  participants: Participant[];
  sheetUsed: string;
}> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.csv') || lower.endsWith('.txt')) {
    const text = await file.text();
    return {
      participants: parseCsvText(text),
      sheetUsed: 'CSV',
    };
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const targetName =
    workbook.SheetNames.find((name) => name.trim().toUpperCase() === preferredSheet.toUpperCase()) ??
    workbook.SheetNames.find((name) => name.toUpperCase().includes('GABUNG')) ??
    workbook.SheetNames[0];

  if (!targetName) {
    throw new Error('File Excel tidak memiliki sheet yang dapat dibaca.');
  }

  const worksheet = workbook.Sheets[targetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, { defval: '' });
  return {
    participants: normalizeRowsToParticipants(rows),
    sheetUsed: targetName,
  };
}

export interface SmartFetchResult {
  participants: Participant[];
  source: DataSourceMode;
  message: string;
  fallbackReason?: string;
}

async function fetchWithTimeout(url: string, timeoutMs = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal, cache: 'no-store' });
  } finally {
    window.clearTimeout(timer);
  }
}

export async function fetchFromAppsScript(appsScriptUrl: string): Promise<Participant[]> {
  const sep = appsScriptUrl.includes('?') ? '&' : '?';
  const res = await fetchWithTimeout(`${appsScriptUrl}${sep}action=getAll&t=${Date.now()}`, 10000);
  if (!res.ok) {
    throw new Error(`Apps Script merespons HTTP ${res.status}`);
  }
  const json = await res.json();
  if (json.ok === false) {
    throw new Error(json.error || 'Apps Script mengembalikan error.');
  }
  const rows: Record<string, unknown>[] = Array.isArray(json.data)
    ? json.data
    : Array.isArray(json)
      ? json
      : [];
  const parsed = normalizeRowsToParticipants(rows);
  if (parsed.length === 0) {
    throw new Error('Sheet pada Apps Script kosong atau format kolom belum sesuai.');
  }
  return parsed;
}

export async function smartLoadDatabase(options: {
  sheetUrl: string;
  sheetName: string;
  appsScriptUrl?: string;
}): Promise<SmartFetchResult> {
  const errors: string[] = [];

  // 0. If Apps Script Web App URL is configured, prioritize it for real-time two-way state
  if (options.appsScriptUrl && options.appsScriptUrl.trim().startsWith('http')) {
    try {
      const participants = await fetchFromAppsScript(options.appsScriptUrl.trim());
      return {
        participants,
        source: 'apps_script',
        message: `Tersinkron real-time via Apps Script (${participants.length} peserta)`,
      };
    } catch (err) {
      errors.push(`Apps Script: ${err instanceof Error ? err.message : 'Gagal terhubung'}`);
    }
  }

  const { spreadsheetId, gid } = parseGoogleSheetUrl(options.sheetUrl);

  if (spreadsheetId) {
    const sheetParam = encodeURIComponent(options.sheetName || DEFAULT_SHEET_NAME);
    const gvizUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${sheetParam}`;
    const exportUrl = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&gid=${gid}`;

    // Endpoint 1: GViz CSV sheet GABUNGAN
    try {
      const res = await fetchWithTimeout(gvizUrl, 7000);
      if (res.ok) {
        const text = await res.text();
        if (text && !text.trim().startsWith('<!DOCTYPE') && !text.trim().startsWith('<html')) {
          const parsed = parseCsvText(text);
          if (parsed.length > 0) {
            return {
              participants: parsed,
              source: 'google_sheets',
              message: `Berhasil menarik ${parsed.length} peserta dari Google Sheets (GViz ${options.sheetName})`,
            };
          }
        }
      }
      errors.push(`GViz HTTP ${res.status}`);
    } catch (err) {
      errors.push(`GViz: ${err instanceof Error ? err.message : 'CORS/Jaringan'}`);
    }

    // Endpoint 2: Fallback Export CSV by GID
    try {
      const res = await fetchWithTimeout(exportUrl, 7000);
      if (res.ok) {
        const text = await res.text();
        if (text && !text.trim().startsWith('<!DOCTYPE') && !text.trim().startsWith('<html')) {
          const parsed = parseCsvText(text);
          if (parsed.length > 0) {
            return {
              participants: parsed,
              source: 'google_sheets',
              message: `Berhasil menarik ${parsed.length} peserta dari Google Sheets (Export GID ${gid})`,
            };
          }
        }
      }
      errors.push(`Export CSV HTTP ${res.status}`);
    } catch (err) {
      errors.push(`Export CSV: ${err instanceof Error ? err.message : 'CORS/Jaringan'}`);
    }
  }

  // Fallback 3: Bundled authentic CSV attachment from user (325 real participants)
  try {
    const res = await fetchWithTimeout(LOCAL_ATTACHED_CSV_URL, 5000);
    if (res.ok) {
      const text = await res.text();
      const parsed = parseCsvText(text);
      if (parsed.length > 0) {
        return {
          participants: parsed,
          source: 'local_bundled',
          message: `Menggunakan data spreadsheet terlampir (${parsed.length} peserta Batch 1)`,
          fallbackReason:
            'Koneksi langsung ke Google Sheets dibatasi akses publik/CORS atau sedang offline. Data lampiran aktif digunakan — Anda dapat mengunggah file .xlsx/.csv terbaru kapan saja.',
        };
      }
    }
  } catch {
    // proceed to emergency seed
  }

  // Fallback 4: Emergency 25-row seed
  return {
    participants: EMERGENCY_SEED_PARTICIPANTS,
    source: 'seed',
    message: `Mode contoh aktif (${EMERGENCY_SEED_PARTICIPANTS.length} peserta sampel)`,
    fallbackReason:
      'Google Sheets sedang tidak dapat diakses langsung. Unggah file Excel (.xlsx/.csv) sheet GABUNGAN untuk memuat seluruh 580 peserta.',
  };
}

// ============================================================================
// GOOGLE APPS SCRIPT TWO-WAY WRITE ACTIONS (No-preflight text/plain POST)
// ============================================================================
export type AppsScriptWritePayload =
  | {
      action: 'updateParticipant';
      participant: Participant;
      panitia?: string;
    }
  | {
      action: 'bulkHandover';
      participants: Participant[];
      namaPengambil: string;
      waktuAmbil: string;
      catatan?: string;
      panitia?: string;
    }
  | {
      action: 'addParticipant';
      participant: Participant;
      panitia?: string;
    }
  | {
      action: 'syncAll';
      participants: Participant[];
      panitia?: string;
    };

async function sendAppsScriptPost(
  url: string,
  payload: AppsScriptWritePayload
): Promise<{ ok: boolean; message?: string }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 12000);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    const text = await response.text();
    try {
      const parsed = JSON.parse(text);
      return { ok: parsed.ok !== false, message: parsed.message || 'Tersimpan di Google Sheets' };
    } catch {
      return { ok: response.ok, message: response.ok ? 'Terkirim ke Apps Script' : `HTTP ${response.status}` };
    }
  } finally {
    window.clearTimeout(timer);
  }
}

export async function pushActionToAppsScript(
  appsScriptUrl: string,
  payload: AppsScriptWritePayload
): Promise<{ ok: boolean; message: string }> {
  const url = appsScriptUrl.trim();
  if (!url || !url.startsWith('http')) {
    return { ok: false, message: 'Apps Script belum dikonfigurasi' };
  }
  try {
    const result = await sendAppsScriptPost(url, payload);
    return { ok: result.ok, message: result.message || 'Sinkronisasi berhasil' };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Gagal mengirim ke Apps Script',
    };
  }
}

// ============================================================================
// EXPORT REPORTS (.xlsx & .csv)
// ============================================================================
export function exportDistributionExcel(participants: Participant[], logs: ActivityLog[]) {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Data Distribusi Lengkap
  const mainRows = participants.map((p) => {
    const loc = getMapLocation(p.no);
    return {
      No: p.no,
      'NO SERTIFIKAT': p.noSertifikat,
      'NAMA SANTRI': p.namaSantri,
      Sekolah: p.sekolah,
      Kategori: p.kategori,
      'PIC Nama': p.picNama,
      'Lokasi Fisik': loc.mapLabel,
      'Status Ambil': p.sudahDiambil ? 'Sudah Diambil' : 'Belum Diambil',
      'Nama Pengambil': p.namaPengambil || '',
      'Waktu Serah Terima': p.waktuAmbil ? formatDateTimeID(p.waktuAmbil) : '',
      Catatan: p.catatan || '',
      'Revisi Ejaan Nama': p.revisiNama || '',
      'Perlu Cetak Ulang': p.perluCetakUlang ? 'YA' : '',
      Susulan: p.isSusulan ? 'YA' : '',
    };
  });
  const wsMain = XLSX.utils.json_to_sheet(mainRows);
  XLSX.utils.book_append_sheet(wb, wsMain, 'Data Distribusi');

  // Sheet 2: Rekap Per Instansi / PIC
  const groups = buildPicGroups(participants);
  const picRows = groups.map((g, i) => ({
    No: i + 1,
    'Sekolah / Instansi': g.sekolah,
    'PIC Nama': g.picNama,
    'Rentang No Sertifikat': g.certRange,
    'Lokasi Map': g.maps.join(', '),
    'Total Peserta': g.total,
    'Sudah Diambil': g.diambil,
    'Belum Diambil': g.belum,
    'Progres (%)': `${g.percent}%`,
  }));
  const wsPic = XLSX.utils.json_to_sheet(picRows);
  XLSX.utils.book_append_sheet(wb, wsPic, 'Rekap Instansi PIC');

  // Sheet 3: Daftar Revisi Ejaan / Cetak Ulang
  const revisiRows = participants
    .filter((p) => p.perluCetakUlang || Boolean(p.revisiNama))
    .map((p, i) => ({
      No: i + 1,
      'NO SERTIFIKAT': p.noSertifikat,
      'Nama Awal': p.namaSantri,
      'Koreksi Ejaan Nama': p.revisiNama || '(Belum diisi)',
      Sekolah: p.sekolah,
      'PIC Nama': p.picNama,
      Catatan: p.catatan,
    }));
  const wsRevisi = XLSX.utils.json_to_sheet(
    revisiRows.length > 0
      ? revisiRows
      : [{ Info: 'Belum ada peserta yang memerlukan revisi ejaan / cetak ulang.' }]
  );
  XLSX.utils.book_append_sheet(wb, wsRevisi, 'Daftar Revisi Ejaan');

  // Sheet 4: Log Aktivitas
  const logRows = logs.map((l) => ({
    Waktu: formatDateTimeID(l.timestamp),
    Tipe: l.type,
    Aktivitas: l.title,
    Detail: l.detail,
    'Panitia / Penerima': l.actor || '',
  }));
  const wsLog = XLSX.utils.json_to_sheet(
    logRows.length > 0 ? logRows : [{ Info: 'Belum ada log aktivitas tercatat.' }]
  );
  XLSX.utils.book_append_sheet(wb, wsLog, 'Log Aktivitas');

  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `Laporan_Distribusi_Sertifikat_Jogja_Menghafal_2026_${stamp}.xlsx`);
}

export function exportDistributionCsv(participants: Participant[]) {
  const rows = participants.map((p) => ({
    No: p.no,
    'NAMA SANTRI': p.namaSantri,
    Sekolah: p.sekolah,
    Kategori: p.kategori,
    'PIC Nama': p.picNama,
    'NO SERTIFIKAT': p.noSertifikat,
    'Lokasi Fisik': getMapLocation(p.no).mapLabel,
    'Status Ambil': p.sudahDiambil ? 'Sudah Diambil' : 'Belum Diambil',
    'Nama Pengambil': p.namaPengambil,
    'Waktu Ambil': p.waktuAmbil ? formatDateTimeID(p.waktuAmbil) : '',
    Catatan: p.catatan,
    'Revisi Nama': p.revisiNama,
    'Perlu Cetak Ulang': p.perluCetakUlang ? 'YA' : '',
  }));

  const csv = Papa.unparse(rows);
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const stamp = new Date().toISOString().slice(0, 10);
  a.download = `Distribusi_Sertifikat_Jogja_Menghafal_2026_${stamp}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ============================================================================
// READY-TO-DEPLOY GOOGLE APPS SCRIPT (Code.gs) FOR TWO-WAY REAL-TIME SYNC
// ============================================================================
export const APPS_SCRIPT_TEMPLATE = `/**
 * Jogja Menghafal 2026 — Google Apps Script Two-Way Real-Time Sync
 * Cara Pasang:
 * 1. Buka Google Spreadsheet database -> menu Ekstensi -> Apps Script
 * 2. Tempel seluruh kode ini ke file Code.gs lalu simpan (Ctrl+S)
 * 3. Klik Terapkan (Deploy) -> Deployment baru -> Jenis: Aplikasi Web
 * 4. Jalankan sebagai: Saya (Me) | Yang memiliki akses: Siapa saja (Anyone)
 * 5. Salin URL Aplikasi Web (/exec) lalu tempel di menu Sinkronisasi aplikasi.
 */

const SHEET_NAME = 'GABUNGAN';
const TRACKING_HEADERS = [
  'Status Ambil',
  'Nama Pengambil',
  'Waktu Ambil',
  'Catatan',
  'Revisi Nama',
  'Perlu Cetak Ulang',
  'Updated At'
];

function getTargetSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  ensureTrackingHeaders_(sheet);
  return sheet;
}

function ensureTrackingHeaders_(sheet) {
  const lastCol = Math.max(sheet.getLastColumn(), 6);
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
  let colIndex = headers.length;
  TRACKING_HEADERS.forEach(function(h) {
    const exists = headers.some(function(existing) {
      return existing.trim().toLowerCase() === h.toLowerCase();
    });
    if (!exists) {
      colIndex += 1;
      sheet.getRange(1, colIndex).setValue(h);
      headers.push(h);
    }
  });
}

function getHeaderMap_(sheet) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  const map = {};
  headers.forEach(function(h, idx) {
    map[String(h).trim().toLowerCase()] = idx;
  });
  return { headers: headers, map: map };
}

function doGet(e) {
  try {
    const sheet = getTargetSheet_();
    const values = sheet.getDataRange().getValues();
    if (values.length < 2) {
      return jsonResponse_({ ok: true, data: [] });
    }
    const headers = values[0].map(function(h) { return String(h).trim(); });
    const rows = [];
    for (let i = 1; i < values.length; i++) {
      const rowObj = {};
      let hasName = false;
      for (let j = 0; j < headers.length; j++) {
        const key = headers[j];
        if (!key) continue;
        const val = values[i][j];
        rowObj[key] = val instanceof Date ? val.toISOString() : val;
        if (key.toLowerCase().indexOf('nama santri') !== -1 && String(val).trim() !== '') {
          hasName = true;
        }
      }
      if (hasName) rows.push(rowObj);
    }
    return jsonResponse_({ ok: true, count: rows.length, data: rows });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const payload = JSON.parse(e.postData.contents);
    const sheet = getTargetSheet_();
    const action = payload.action;

    if (action === 'updateParticipant' && payload.participant) {
      upsertParticipant_(sheet, payload.participant);
      return jsonResponse_({ ok: true, message: 'Status peserta diperbarui di Spreadsheet.' });
    }

    if (action === 'bulkHandover' && Array.isArray(payload.participants)) {
      payload.participants.forEach(function(p) {
        upsertParticipant_(sheet, p);
      });
      return jsonResponse_({ ok: true, message: payload.participants.length + ' sertifikat kolektif tersimpan.' });
    }

    if (action === 'addParticipant' && payload.participant) {
      upsertParticipant_(sheet, payload.participant);
      return jsonResponse_({ ok: true, message: 'Peserta susulan ditambahkan ke Spreadsheet.' });
    }

    if (action === 'syncAll' && Array.isArray(payload.participants)) {
      payload.participants.forEach(function(p) {
        if (p.sudahDiambil || p.revisiNama || p.catatan || p.isSusulan) {
          upsertParticipant_(sheet, p);
        }
      });
      return jsonResponse_({ ok: true, message: 'Sinkronisasi penuh berhasil.' });
    }

    return jsonResponse_({ ok: false, error: 'Aksi tidak dikenali: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function upsertParticipant_(sheet, p) {
  const info = getHeaderMap_(sheet);
  const map = info.map;
  const colCount = info.headers.length;
  const data = sheet.getDataRange().getValues();

  const certCol = map['no sertifikat'] !== undefined ? map['no sertifikat'] : 5;
  const noCol = map['no'] !== undefined ? map['no'] : 0;

  let targetRow = -1;
  for (let r = 1; r < data.length; r++) {
    const rowCert = String(data[r][certCol] || '').trim();
    const rowNo = Number(data[r][noCol]);
    if ((p.noSertifikat && rowCert === p.noSertifikat) || (p.no && rowNo === Number(p.no))) {
      targetRow = r + 1;
      break;
    }
  }

  const rowValues = targetRow > 0
    ? sheet.getRange(targetRow, 1, 1, colCount).getValues()[0]
    : new Array(colCount).fill('');

  const setIfCol = function(colName, val) {
    const idx = map[colName.toLowerCase()];
    if (idx !== undefined) rowValues[idx] = val;
  };

  setIfCol('no', p.no);
  setIfCol('nama santri', p.namaSantri);
  setIfCol('sekolah', p.sekolah);
  setIfCol('kategori', p.kategori);
  setIfCol('pic nama', p.picNama || '');
  setIfCol('no sertifikat', p.noSertifikat);
  setIfCol('status ambil', p.sudahDiambil ? 'Sudah Diambil' : 'Belum Diambil');
  setIfCol('nama pengambil', p.namaPengambil || '');
  setIfCol('waktu ambil', p.waktuAmbil || '');
  setIfCol('catatan', p.catatan || '');
  setIfCol('revisi nama', p.revisiNama || '');
  setIfCol('perlu cetak ulang', p.perluCetakUlang ? 'YA' : '');
  setIfCol('updated at', p.updatedAt || new Date().toISOString());

  if (targetRow > 0) {
    sheet.getRange(targetRow, 1, 1, colCount).setValues([rowValues]);
  } else {
    sheet.appendRow(rowValues);
  }
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
`;

// Emergency 25-row seed data if both Google Sheets and bundled CSV cannot be reached
export const EMERGENCY_SEED_PARTICIPANTS: Participant[] = normalizeRowsToParticipants([
  { No: 1, 'NAMA SANTRI': 'AKIFA AS SAHLA', Sekolah: 'SD Muhammadiyah Sokonandi', Kategori: 'instansi', 'PIC Nama': 'Cendrayani Oni Dahana', 'NO SERTIFIKAT': '001/JOGFAL/XII/2026' },
  { No: 2, 'NAMA SANTRI': 'ADRIAN DARREL SAPUTRA', Sekolah: 'SD Muhammadiyah Sokonandi', Kategori: 'instansi', 'PIC Nama': 'Cendrayani Oni Dahana', 'NO SERTIFIKAT': '002/JOGFAL/XII/2026' },
  { No: 18, 'NAMA SANTRI': 'ALDEBARAN ZHAFRAN ADITYA', Sekolah: 'SD Muhammadiyah Sapen', Kategori: 'instansi', 'PIC Nama': 'Sri Winarsih', 'NO SERTIFIKAT': '018/JOGFAL/XII/2026' },
  { No: 31, 'NAMA SANTRI': 'KEENAN ARSHAKA RASENDRIYA HERMAWAN', Sekolah: 'SD Muhammadiyah Sapen', Kategori: 'instansi', 'PIC Nama': 'Sri Winarsih', 'NO SERTIFIKAT': '031/JOGFAL/XII/2026' },
  { No: 49, 'NAMA SANTRI': 'WIJI NURYATI', Sekolah: 'Baqu Bendosari', Kategori: 'instansi', 'PIC Nama': 'Intarti Etik', 'NO SERTIFIKAT': '049/JOGFAL/XII/2026' },
  { No: 66, 'NAMA SANTRI': 'AIDA HAMIDA', Sekolah: 'SMP IT Al Khairaat', Kategori: 'instansi', 'PIC Nama': 'Zidnie Amalia', 'NO SERTIFIKAT': '066/JOGFAL/XII/2026' },
  { No: 71, 'NAMA SANTRI': 'LIYA TRIYANI', Sekolah: 'Ummida Masjid Jogokariyan', Kategori: 'instansi', 'PIC Nama': 'Difla Yustisia', 'NO SERTIFIKAT': '071/JOGFAL/XII/2026' },
  { No: 91, 'NAMA SANTRI': 'ALFIAN FADLAN ALFATHIN', Sekolah: 'Ma’had Tahfidzh Al Qur’an At Tasniim', Kategori: 'instansi', 'PIC Nama': 'Nury Ani', 'NO SERTIFIKAT': '091/JOGFAL/XII/2026' },
  { No: 121, 'NAMA SANTRI': 'SRIYATI', Sekolah: 'BAQU', Kategori: 'instansi', 'PIC Nama': 'Endang Purwanti Setyaningsih', 'NO SERTIFIKAT': '121/JOGFAL/XII/2026' },
  { No: 143, 'NAMA SANTRI': 'DAMARA FILZAH ARISRIAYANI', Sekolah: 'Rumah Tahfidz Ar-Royyaan', Kategori: 'instansi', 'PIC Nama': 'Celly Fania Lestari', 'NO SERTIFIKAT': '143/JOGFAL/XII/2026' },
  { No: 153, 'NAMA SANTRI': 'AISYAH ZAHROTUL NAFIS', Sekolah: 'Griya Tahfidz Al-Fatih', Kategori: 'instansi', 'PIC Nama': 'Aini Aswita S.Ag', 'NO SERTIFIKAT': '153/JOGFAL/XII/2026' },
  { No: 157, 'NAMA SANTRI': 'HUSNA SALSABILA MUAZZAROH', Sekolah: 'Griya Tahfidz Al-Fatih', Kategori: 'instansi', 'PIC Nama': 'Aini Aswita S.Ag', 'NO SERTIFIKAT': '157/JOGFAL/XII/2026' },
  { No: 176, 'NAMA SANTRI': 'KIM HANNA SYAHKIRA', Sekolah: 'TPA AL-FALAAH WIYORO', Kategori: 'instansi', 'PIC Nama': 'Nisa Nurlaili Habibah', 'NO SERTIFIKAT': '176/JOGFAL/XII/2026' },
  { No: 194, 'NAMA SANTRI': 'AURA FATTIYA PUTRI', Sekolah: "MI Ma'had Islamy", Kategori: 'instansi', 'PIC Nama': 'Alaik Widiastuti', 'NO SERTIFIKAT': '194/JOGFAL/XII/2026' },
  { No: 228, 'NAMA SANTRI': 'AQILLA ALFATUNISA', Sekolah: 'SD Muhammadiyah Argosari', Kategori: 'mandiri', 'PIC Nama': '', 'NO SERTIFIKAT': '228/JOGFAL/XII/2026' },
  { No: 231, 'NAMA SANTRI': 'NAURA SYIFA MECCA FARZANA', Sekolah: 'SD Muhammadiyah Kauman Yogyakarta', Kategori: 'mandiri', 'PIC Nama': '', 'NO SERTIFIKAT': '231/JOGFAL/XII/2026' },
  { No: 261, 'NAMA SANTRI': 'SARAHZA TAQIY ALTHAFUNNISA', Sekolah: 'SD Muhammadiyah Jogokariyan Yogyakarta', Kategori: 'mandiri', 'PIC Nama': '', 'NO SERTIFIKAT': '261/JOGFAL/XII/2026' },
  { No: 285, 'NAMA SANTRI': 'JUNDA ZAINUR FADHIYA', Sekolah: 'SMPIT BAITUSSALAM', Kategori: 'mandiri', 'PIC Nama': '', 'NO SERTIFIKAT': '285/JOGFAL/XII/2026' },
  { No: 288, 'NAMA SANTRI': 'HUSNA SALSABILA MUAZZAROH', Sekolah: 'Griya Tahfidz Al-Fatih', Kategori: 'mandiri', 'PIC Nama': '', 'NO SERTIFIKAT': '288/JOGFAL/XII/2026' },
  { No: 325, 'NAMA SANTRI': 'MARYAM MAHMUDAH', Sekolah: 'Sekolah Alam Tahfidz Unggulan (SATU)', Kategori: 'mandiri', 'PIC Nama': '', 'NO SERTIFIKAT': '325/JOGFAL/XII/2026' },
  { No: 350, 'NAMA SANTRI': 'HANIFAH', Sekolah: 'LKSA wiwin muslimah', Kategori: 'instansi', 'PIC Nama': 'Wiwin Muslimah', 'NO SERTIFIKAT': '350/JOGFAL/XII/2026' },
  { No: 412, 'NAMA SANTRI': 'HANIFAH', Sekolah: 'LKSA Omah Ngaji', Kategori: 'instansi', 'PIC Nama': 'Siti Rahayu', 'NO SERTIFIKAT': '412/JOGFAL/XII/2026' },
  { No: 486, 'NAMA SANTRI': 'MUHAMMAD FAIZ ALFARUQ', Sekolah: 'SDIT Luqman Al Hakim', Kategori: 'instansi', 'PIC Nama': 'Ahmad Fauzi', 'NO SERTIFIKAT': '486/JOGFAL/XII/2026' },
  { No: 540, 'NAMA SANTRI': 'AISYAH HUMAIRA AZZAHRA', Sekolah: 'Rumah Tahfidz Al-Ikhlas', Kategori: 'mandiri', 'PIC Nama': '', 'NO SERTIFIKAT': '540/JOGFAL/XII/2026' },
  { No: 580, 'NAMA SANTRI': 'ZAHRA KHAIRUNNISA PUTRI', Sekolah: 'SD Muhammadiyah Sapen', Kategori: 'mandiri', 'PIC Nama': '', 'NO SERTIFIKAT': '580/JOGFAL/XII/2026' },
]);
