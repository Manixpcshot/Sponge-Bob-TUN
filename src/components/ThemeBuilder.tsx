import React, { useState } from 'react';
import { Palette, RotateCcw, Save } from 'lucide-react';
import type { CustomThemeColors } from '../../electron/types';
import type { TranslationKeys } from '../i18n/fa';

interface ThemeBuilderProps {
  t: TranslationKeys;
  value: CustomThemeColors | null;
  onSave: (colors: CustomThemeColors) => void;
}

const DEFAULT_CUSTOM: CustomThemeColors = {
  bgApp: '#2b1b3d',
  bgSurface: '#3b2450',
  bgElevated: '#4a2d63',
  textPrimary: '#f5e9ff',
  accentYellow: '#f9c74f',
  accentPurple: '#c77dff',
  accentCyan: '#6ee7f2',
};

export const ThemeBuilder: React.FC<ThemeBuilderProps> = ({ t, value, onSave }) => {
  const [colors, setColors] = useState<CustomThemeColors>(value ?? DEFAULT_CUSTOM);

  const fields: Array<[keyof CustomThemeColors, string]> = [
    ['bgApp', t.themeBuilder.bgApp],
    ['bgSurface', t.themeBuilder.bgSurface],
    ['bgElevated', t.themeBuilder.bgElevated],
    ['textPrimary', t.themeBuilder.textPrimary],
    ['accentYellow', t.themeBuilder.accentYellow],
    ['accentPurple', t.themeBuilder.accentPurple],
    ['accentCyan', t.themeBuilder.accentCyan],
  ];

  return (
    <div
      className="rounded-2xl border p-4 space-y-3"
      style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="flex items-center gap-1.5">
        <Palette className="w-3.5 h-3.5" style={{ color: 'var(--accent-purple)' }} />
        <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
          {t.themeBuilder.title}
        </div>
      </div>
      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
        {t.themeBuilder.desc}
      </p>

      {/* Live preview strip */}
      <div
        className="rounded-xl p-3 flex items-center gap-2"
        style={{
          background: `linear-gradient(115deg, ${colors.bgApp}, ${colors.bgSurface})`,
          border: `1px solid ${colors.accentPurple}44`,
        }}
      >
        <div className="w-6 h-6 rounded-full" style={{ background: colors.accentYellow }} />
        <div className="w-6 h-6 rounded-full" style={{ background: colors.accentPurple }} />
        <div className="w-6 h-6 rounded-full" style={{ background: colors.accentCyan }} />
        <div className="text-xs font-bold" style={{ color: colors.textPrimary }}>
          {t.themeBuilder.preview}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {fields.map(([key, label]) => (
          <label
            key={key}
            className="flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
          >
            <span className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
              {label}
            </span>
            <input
              type="color"
              value={colors[key]}
              onChange={(e) => setColors({ ...colors, [key]: e.target.value })}
              className="w-8 h-8 rounded-lg border-0 bg-transparent cursor-pointer"
            />
          </label>
        ))}
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => onSave(colors)}
          className="flex-1 py-2 rounded-xl text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5"
          style={{ background: 'linear-gradient(135deg, var(--accent-yellow), var(--accent-purple))', color: '#0b0b12' }}
        >
          <Save className="w-3.5 h-3.5" />
          {t.themeBuilder.save}
        </button>
        <button
          type="button"
          onClick={() => setColors(DEFAULT_CUSTOM)}
          className="px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer flex items-center gap-1.5"
          style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {t.themeBuilder.reset}
        </button>
      </div>
    </div>
  );
};
