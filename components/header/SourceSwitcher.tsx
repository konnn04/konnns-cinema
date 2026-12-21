'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Database } from 'lucide-react';
import { api } from '@/lib/api';
import type { SourceInfo } from '@/lib/providers/types';
import { getSourceId, setSourceId } from '@/lib/source';
import { useLanguage } from '@/hooks/useLanguage';

interface Props {
  /** 'compact': header dropdown. 'full': inline buttons (settings). */
  variant?: 'compact' | 'full';
}

// Lists whatever sources the server has registered, so adding a provider on
// the server makes it show up here with no UI change.
export default function SourceSwitcher({ variant = 'compact' }: Props) {
  const { t } = useLanguage();
  const [sources, setSources] = useState<SourceInfo[]>([]);
  const [active, setActive] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    api.getSources()
      .then((res) => {
        if (cancelled) return;
        setSources(res.sources);
        const saved = getSourceId();
        setActive(res.sources.some((s) => s.id === saved) ? saved : res.default);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const choose = (id: string) => {
    setOpen(false);
    if (id === active) return;
    setSourceId(id);
    setActive(id);
    // Catalogs differ per source and pages fetch on mount: a reload is the
    // simplest way to guarantee nothing stale from the old source stays on screen.
    window.location.reload();
  };

  if (sources.length < 2) return null;
  const current = sources.find((s) => s.id === active);

  if (variant === 'full') {
    return (
      <div className="flex gap-2 shrink-0 flex-wrap justify-end">
        {sources.map((s) => (
          <button
            key={s.id}
            onClick={() => choose(s.id)}
            className={`px-4 py-2 rounded-none text-xs font-mono font-bold uppercase border transition-colors cursor-pointer ${
              active === s.id
                ? 'border-[#E2B646] bg-[#E2B646]/10 text-white'
                : 'border-zinc-850 bg-zinc-950 text-zinc-500 hover:text-zinc-300'
            }`}
          >
            {s.label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 text-zinc-400 hover:text-[#E2B646] transition-colors cursor-pointer"
        title={t('settings.source_label')}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <Database size={15} />
        <span className="hidden lg:inline text-[10px] font-mono font-bold uppercase">{current?.label}</span>
        <ChevronDown size={11} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <ul role="listbox" className="absolute right-0 top-full mt-3 w-44 bg-zinc-950 border border-zinc-800 z-50 shadow-2xl">
          <li className="px-3 py-2 text-[9px] uppercase tracking-wider text-zinc-600 border-b border-zinc-900">
            {t('settings.source_label')}
          </li>
          {sources.map((s) => (
            <li key={s.id} role="option" aria-selected={s.id === active}>
              <button
                onClick={() => choose(s.id)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2.5 text-xs text-zinc-300 hover:bg-zinc-900 hover:text-white cursor-pointer text-left"
              >
                <span>{s.label}</span>
                {s.id === active && <Check size={12} className="text-[#E2B646]" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
