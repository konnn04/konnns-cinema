'use client';

import { useEffect } from 'react';
import { Sliders, X } from 'lucide-react';
import { useSettingsModalStore } from '@/lib/stores/useSettingsModalStore';
import { useLanguage } from '@/hooks/useLanguage';
import SettingsPanel from './SettingsPanel';

// Mounted once in app/layout.tsx. Anything can open it via
// useSettingsModalStore.getState().openSettings().
export default function SettingsModal() {
  const open = useSettingsModalStore((s) => s.open);
  const close = useSettingsModalStore((s) => s.closeSettings);
  const { t } = useLanguage();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, close]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-0 sm:p-6 bg-black/80 backdrop-blur-sm"
      onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}
      role="dialog"
      aria-modal="true"
      aria-label={t('nav.settings')}
    >
      <div className="relative w-full sm:max-w-3xl h-full sm:h-auto sm:max-h-[90vh] flex flex-col bg-cinema-bg border border-zinc-800 shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-900 shrink-0">
          <h2 className="flex items-center gap-2 font-serif font-black italic text-lg tracking-tight text-white uppercase">
            <Sliders size={18} className="text-[#E2B646]" />
            {t('settings.title')}
          </h2>
          <button
            onClick={close}
            className="p-1.5 text-zinc-500 hover:text-white transition-colors cursor-pointer"
            aria-label={t('common.cancel')}
          >
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto overscroll-contain p-4 sm:p-6">
          <SettingsPanel />
        </div>
      </div>
    </div>
  );
}
