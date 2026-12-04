import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  FileEdit,
  History,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import { ActivityLog, ActivityType } from '../types';
import { formatDateTimeID } from '../utils/certificateUtils';

interface ActivityLogViewProps {
  logs: ActivityLog[];
  onClearLogs: () => void;
}

const TYPE_META: Record<
  ActivityType,
  { label: string; colorClass: string; icon: React.ComponentType<{ className?: string }> }
> = {
  handover: { label: 'Serah Terima', colorClass: 'bg-[#ECFDF5] text-[#047857]', icon: CheckCircle2 },
  collective: { label: 'Kolektif PIC', colorClass: 'bg-[#FDF8EB] text-[#8A6508]', icon: Users },
  undo: { label: 'Pembatalan', colorClass: 'bg-[#FFF1F2] text-[#BE123C]', icon: RotateCcw },
  revision: { label: 'Revisi Ejaan', colorClass: 'bg-[#FFFBEB] text-[#B45309]', icon: FileEdit },
  add: { label: 'Susulan', colorClass: 'bg-[#FDF8EB] text-[#8A6508]', icon: PlusCircle },
  sync: { label: 'Sinkronisasi', colorClass: 'bg-[#F8FAFC] text-[#475569]', icon: RefreshCw },
  import: { label: 'Import File', colorClass: 'bg-[#F8FAFC] text-[#475569]', icon: RefreshCw },
};

export const ActivityLogView: React.FC<ActivityLogViewProps> = ({ logs, onClearLogs }) => {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ActivityType>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((log) => {
      if (typeFilter !== 'all' && log.type !== typeFilter) return false;
      if (!q) return true;
      return (
        log.title.toLowerCase().includes(q) ||
        log.detail.toLowerCase().includes(q) ||
        (log.actor && log.actor.toLowerCase().includes(q))
      );
    });
  }, [logs, query, typeFilter]);

  return (
    <div className="space-y-5 pb-10 max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#18181B]">Log Aktivitas Panitia</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Riwayat serah terima, revisi ejaan, penambahan susulan, dan sinkronisasi database
          </p>
        </div>

        {logs.length > 0 && (
          <button
            type="button"
            onClick={onClearLogs}
            className="h-10 px-3.5 rounded-xl bg-white border border-[#EFECE6] text-xs font-semibold text-[#64748B] hover:text-[#BE123C] hover:border-[#FECDD3] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Bersihkan Log</span>
          </button>
        )}
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#8A6508] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari aktivitas, nama santri, nomor sertifikat, atau penerima..."
            className="w-full h-11 pl-11 pr-4 rounded-xl bg-white border border-[#E6DFD1] text-sm text-[#18181B] focus:outline-none focus:border-[#C59B27]"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | ActivityType)}
          className="h-11 px-3.5 rounded-xl bg-white border border-[#E6DFD1] text-sm font-medium text-[#18181B] focus:outline-none focus:border-[#C59B27]"
        >
          <option value="all">Semua Aktivitas</option>
          <option value="handover">Serah Terima Satuan</option>
          <option value="collective">Kolektif PIC</option>
          <option value="revision">Revisi Ejaan</option>
          <option value="undo">Pembatalan (Undo)</option>
          <option value="add">Peserta Susulan</option>
          <option value="sync">Sinkronisasi</option>
          <option value="import">Import File</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="luxury-card p-12 text-center">
          <History className="w-9 h-9 text-[#D6D0C4] mx-auto mb-2.5" />
          <h3 className="text-base font-bold text-[#18181B]">Belum ada riwayat aktivitas</h3>
          <p className="text-xs text-[#64748B] mt-1">
            Aksi yang Anda lakukan akan muncul secara kronologis di halaman ini.
          </p>
        </div>
      ) : (
        <div className="luxury-card divide-y divide-[#F3EFE8] overflow-hidden">
          {filtered.map((log) => {
            const meta = TYPE_META[log.type] || TYPE_META.sync;
            const Icon = meta.icon;
            return (
              <div key={log.id} className="p-4 sm:p-5 flex items-start gap-3.5">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${meta.colorClass}`}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#18181B]">{log.title}</span>
                    <span className="text-xs text-[#64748B] tabular-nums">
                      {formatDateTimeID(log.timestamp)}
                    </span>
                  </div>
                  <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">{log.detail}</p>
                  <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[#64748B]">
                    <span className="font-semibold text-[#8A6508]">{meta.label}</span>
                    {log.actor && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Oleh/Penerima: {log.actor}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
