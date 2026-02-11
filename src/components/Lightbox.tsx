// Filename: src/components/Lightbox.tsx
import React, { ReactNode, useEffect } from 'react';

type LightboxProps = {
  title?: string;
  open: boolean;
  onClose: () => void;
  children?: ReactNode;
  headerAction?: ReactNode;
};

export default function Lightbox({ title, open, onClose, children, headerAction }: LightboxProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (open) {
      document.addEventListener('keydown', onKey);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = 'unset';
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 md:p-6">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 w-full max-w-4xl max-h-[90vh] sm:max-h-[85vh] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        <div className="flex-shrink-0 p-4 sm:p-6 border-b border-slate-200">
          <div className="flex items-center justify-between">
            <h3 className="text-lg sm:text-xl font-semibold">{title}</h3>
            <div className="flex items-center gap-2">
              {headerAction}
              <button
                className="text-gray-500 hover:text-gray-700 p-2 hover:bg-slate-100 rounded-lg transition-colors"
                onClick={onClose}
                aria-label="close"
              >
                <svg className="w-5 h-5 sm:w-6 sm:h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">{children}</div>
      </div>
    </div>
  );
}
