import React from 'react';
import { motion } from 'framer-motion';
import { LayoutDashboard, Power, Wifi } from 'lucide-react';
import type { AppSnapshot, PublicServerInfo } from '../../electron/types';
import type { TranslationKeys } from '../i18n/fa';

interface SimpleModeProps {
  t: TranslationKeys;
  snapshot: AppSnapshot;
  onConnect: () => void;
  onDisconnect: () => void;
  onSelectServer: (id: string) => void;
  onExitSimple: () => void;
}

export const SimpleMode: React.FC<SimpleModeProps> = ({
  t,
  snapshot,
  onConnect,
  onDisconnect,
  onSelectServer,
  onExitSimple,
}) => {
  const connected = snapshot.connectionState === 'connected';
  const busy =
    snapshot.connectionState === 'connecting' || snapshot.connectionState === 'reconnecting';
  const active: PublicServerInfo | undefined =
    snapshot.servers.find((s) => s.id === (snapshot.activeServerId ?? snapshot.selectedServerId)) ??
    snapshot.servers[0];

  return (
    <div
      className="h-screen w-screen flex flex-col items-center justify-center gap-6 p-6 sponge-texture"
      style={{ background: 'var(--glow-hero), var(--bg-app)' }}
    >
      <div className="text-center">
        <div className="text-5xl mb-3">🧽</div>
        <h1 className="font-extrabold text-xl" style={{ color: 'var(--text-primary)' }}>
          {t.simple.title}
        </h1>
        <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
          {t.simple.subtitle}
        </p>
      </div>

      <motion.button
        type="button"
        whileHover={{ scale: 1.04 }}
        whileTap={{ scale: 0.97 }}
        onClick={() => (connected ? onDisconnect() : onConnect())}
        disabled={busy}
        className="w-44 h-44 rounded-full flex flex-col items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
        style={{
          background: connected
            ? 'linear-gradient(135deg, #34d399, #10b981)'
            : 'linear-gradient(135deg, var(--accent-yellow), var(--accent-purple))',
          color: '#0b0b12',
          boxShadow: '0 22px 60px rgba(0,0,0,0.4)',
        }}
      >
        <Power className="w-12 h-12" />
        <span className="font-extrabold text-sm">
          {busy ? t.simple.connecting : connected ? t.simple.disconnect : t.simple.connect}
        </span>
      </motion.button>

      <div className="w-full max-w-xs">
        <div className="flex items-center gap-1.5 mb-2">
          <Wifi className="w-3.5 h-3.5" style={{ color: 'var(--accent-cyan)' }} />
          <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
            {t.simple.chooseServer}
          </div>
        </div>
        <select
          value={active?.id ?? ''}
          onChange={(e) => onSelectServer(e.target.value)}
          className="w-full rounded-xl border px-3 py-2.5 text-xs"
          style={{
            backgroundColor: 'var(--bg-input)',
            borderColor: 'var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          {snapshot.servers.map((s) => (
            <option key={s.id} value={s.id}>
              {s.remark}
              {typeof s.latencyMs === 'number' ? ` — ${s.latencyMs}ms` : ''}
            </option>
          ))}
        </select>
      </div>

      {snapshot.errorMessage && (
        <div className="text-xs font-semibold text-center max-w-xs" style={{ color: '#fca5a5' }}>
          {snapshot.errorMessage}
        </div>
      )}

      <button
        type="button"
        onClick={onExitSimple}
        className="px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer flex items-center gap-1.5"
        style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
      >
        <LayoutDashboard className="w-3.5 h-3.5" />
        {t.simple.exit}
      </button>
    </div>
  );
};

