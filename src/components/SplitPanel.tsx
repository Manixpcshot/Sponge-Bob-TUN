import React, { useState } from 'react';
import { Copy, Globe, MessageCircle, Share2, Smartphone } from 'lucide-react';
import type { TranslationKeys } from '../i18n/fa';

interface SplitPanelProps {
  t: TranslationKeys;
  socksPort: number;
  httpPort: number;
  enableSystemProxy: boolean;
  bypassLan: boolean;
  onUpdateSettings: (patch: { enableSystemProxy?: boolean; bypassLan?: boolean }) => Promise<unknown> | unknown;
}

export const SplitPanel: React.FC<SplitPanelProps> = ({
  t,
  socksPort,
  httpPort,
  enableSystemProxy,
  bypassLan,
  onUpdateSettings,
}) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const httpUrl = `http://127.0.0.1:${httpPort}`;
  const socksUrl = `socks5://127.0.0.1:${socksPort}`;

  const copy = (key: string, value: string) => {
    void navigator.clipboard.writeText(value).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    });
  };

  const apps = [
    { key: 'browser', Icon: Globe, title: t.split.browser, desc: t.split.browserDesc },
    { key: 'telegram', Icon: MessageCircle, title: t.split.telegram, desc: t.split.telegramDesc },
    { key: 'mobile', Icon: Smartphone, title: t.split.mobile, desc: t.split.mobileDesc },
    { key: 'other', Icon: Share2, title: t.split.other, desc: t.split.otherDesc },
  ];

  return (
    <div
      className="rounded-2xl border p-4 space-y-3"
      style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
        {t.split.title}
      </div>
      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
        {t.split.desc}
      </p>

      {/* Local proxy URLs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {[
          { key: 'http', label: 'HTTP', value: httpUrl },
          { key: 'socks', label: 'SOCKS5', value: socksUrl },
        ].map((u) => (
          <button
            key={u.key}
            type="button"
            onClick={() => copy(u.key, u.value)}
            className="rounded-xl border px-3 py-2 flex items-center justify-between text-xs cursor-pointer"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            <span className="font-mono truncate" dir="ltr">
              {u.label}: {u.value}
            </span>
            <Copy className="w-3.5 h-3.5 shrink-0" />
          </button>
        ))}
      </div>
      {copiedKey && (
        <div className="text-[10px] font-semibold" style={{ color: 'var(--accent-yellow)' }}>
          {t.split.copied}
        </div>
      )}

      {/* Per-app guidance */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {apps.map(({ key, Icon, title, desc }) => (
          <div
            key={key}
            className="rounded-xl border p-3"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <Icon className="w-3.5 h-3.5" style={{ color: 'var(--accent-cyan)' }} />
              <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                {title}
              </div>
            </div>
            <div className="text-[10px] leading-4" style={{ color: 'var(--text-muted)' }}>
              {desc}
            </div>
          </div>
        ))}
      </div>

      {/* Quick toggles */}
      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="button"
          onClick={() => void onUpdateSettings({ enableSystemProxy: !enableSystemProxy })}
          className="px-3 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer"
          style={{
            backgroundColor: enableSystemProxy ? 'var(--accent-yellow)' : 'var(--bg-input)',
            color: enableSystemProxy ? '#0f172a' : 'var(--text-secondary)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {t.split.systemProxy}: {enableSystemProxy ? t.split.on : t.split.off}
        </button>
        <button
          type="button"
          onClick={() => void onUpdateSettings({ bypassLan: !bypassLan })}
          className="px-3 py-1.5 rounded-xl text-[11px] font-bold border cursor-pointer"
          style={{
            backgroundColor: bypassLan ? 'var(--accent-yellow)' : 'var(--bg-input)',
            color: bypassLan ? '#0f172a' : 'var(--text-secondary)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {t.split.bypassLan}: {bypassLan ? t.split.on : t.split.off}
        </button>
      </div>
    </div>
  );
};
