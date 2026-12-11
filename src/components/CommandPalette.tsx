import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Terminal } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { TranslationKeys } from '../i18n/fa';
import { filterPaletteEntries, type PaletteEntry } from '../commandPalette';

export interface PaletteCommand extends PaletteEntry {
  icon?: LucideIcon;
  onRun: () => void;
}

export interface PaletteGroup {
  label: string;
  commands: PaletteCommand[];
}

interface CommandPaletteProps {
  t: TranslationKeys;
  open: boolean;
  groups: PaletteGroup[];
  onClose: () => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ t, open, groups, onClose }) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // flat ranked list across groups (groups keep headers)
  const rankedGroups = useMemo(() => {
    return groups
      .map((g) => ({ label: g.label, commands: filterPaletteEntries(g.commands, query) }))
      .filter((g) => g.commands.length > 0);
  }, [groups, query]);

  const flat = useMemo(() => rankedGroups.flatMap((g) => g.commands), [rankedGroups]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      // focus after paint
      const id = window.setTimeout(() => inputRef.current?.focus(), 10);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => (flat.length === 0 ? 0 : (i + 1) % flat.length));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => (flat.length === 0 ? 0 : (i - 1 + flat.length) % flat.length));
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        const cmd = flat[activeIndex];
        if (cmd) {
          onClose();
          cmd.onRun();
        }
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, flat, activeIndex, onClose]);

  // keep the active row visible
  useEffect(() => {
    const el = listRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    el?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, rankedGroups]);

  if (!open) return null;

  let rowIndex = -1;
  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center pt-[12vh] px-4"
      style={{ background: 'rgba(5, 8, 18, 0.62)', backdropFilter: 'blur(6px)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-xl rounded-2xl border overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--accent-purple)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.5)',
        }}
      >
        {/* Search input */}
        <div className="flex items-center gap-2 px-4 py-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--accent-cyan)' }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.palette.placeholder}
            className="flex-1 bg-transparent outline-none text-sm"
            style={{ color: 'var(--text-primary)' }}
          />
          <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded" style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}>
            Esc
          </kbd>
        </div>

        {/* Results */}
        <div ref={listRef} className="max-h-[52vh] overflow-y-auto py-2">
          {flat.length === 0 && (
            <div className="px-4 py-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              {t.palette.empty}
            </div>
          )}
          {rankedGroups.map((group) => (
            <div key={group.label} className="mb-1">
              <div className="px-4 py-1 text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
                {group.label}
              </div>
              {group.commands.map((cmd) => {
                rowIndex += 1;
                const index = rowIndex;
                const active = index === activeIndex;
                const Icon = cmd.icon ?? Terminal;
                return (
                  <button
                    key={cmd.id}
                    type="button"
                    data-active={active}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => {
                      onClose();
                      cmd.onRun();
                    }}
                    className="w-full flex items-center gap-2.5 px-4 py-2 text-start cursor-pointer transition"
                    style={{
                      backgroundColor: active ? 'var(--accent-purple)' : 'transparent',
                      color: active ? '#ffffff' : 'var(--text-primary)',
                    }}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: active ? '#ffffff' : 'var(--accent-cyan)' }} />
                    <span className="text-xs font-semibold truncate">{cmd.label}</span>
                    {cmd.hint && (
                      <span className="text-[10px] truncate ms-auto" style={{ color: active ? 'rgba(255,255,255,0.8)' : 'var(--text-muted)' }}>
                        {cmd.hint}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="px-4 py-2 border-t flex items-center gap-3 text-[10px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
          <span>↑↓</span>
          <span>↵</span>
          <span className="ms-auto">Ctrl+K</span>
        </div>
      </div>
    </div>
  );
};
