import React from 'react';
import { CheckCircle2, RotateCcw, X } from 'lucide-react';
import { ToastItem } from '../types';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto sm:w-[390px] z-50 flex flex-col gap-2.5 pointer-events-none"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto bg-white border border-[#E8D5A3] rounded-2xl shadow-[0_12px_32px_-8px_rgba(184,134,11,0.22)] overflow-hidden"
        >
          <div className="h-[3px] w-full gold-gradient-bar" />
          <div className="p-3.5 sm:p-4 flex items-start gap-3">
            <div className="w-8 h-8 rounded-xl bg-[#FDF8EB] text-[#8A6508] flex items-center justify-center shrink-0 mt-0.5">
              <CheckCircle2 className="w-4 h-4" />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#18181B] leading-snug">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">{toast.description}</p>
              )}

              {toast.undoAction && (
                <button
                  type="button"
                  onClick={() => {
                    toast.undoAction?.();
                    onDismiss(toast.id);
                  }}
                  className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FDF8EB] border border-[#F3E2B3] text-xs font-bold text-[#8A6508] hover:bg-[#FAF0D7] transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{toast.undoLabel || 'Batalkan (Undo)'}</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Tutup notifikasi"
              className="w-7 h-7 rounded-lg text-[#94A3B8] hover:text-[#18181B] hover:bg-[#FAF9F6] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
