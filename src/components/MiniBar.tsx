import React from 'react';
import { motion } from 'framer-motion';
import { ChevronUp, Power } from 'lucide-react';
import type { AppSnapshot } from '../../electron/types';
import type { TranslationKeys } from '../i18n/fa';

interface MiniBarProps {
  t: TranslationKeys;
  snapshot: AppSnapshot;
  onToggleConnect: () => void;
  onExpand: () => void;
}

export const MiniBar: React.FC<MiniBarProps> = ({ t, snapshot, onToggleConnect, onExpand }) => {
  const connected = snapshot.connectionState === 'connected';
  const busy =
    snapshot.connectionState === 'connecting' || snapshot.connectionState === 'reconnecting';

  return (
    <motion.div
      initial={{ y: 60, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      className="fixed bottom-4 right-4 z-40 rounded-2xl border flex items-center gap-2.5 px-3 py-2"
      style={{
        backgroundColor: 'var(--bg-surface-strong)',
        borderColor: 'var(--border-strong)',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      <button
        type="button"
        onClick={onToggleConnect}
        disabled={busy}
        className="w-9 h-9 rounded-full flex items-center justify-center cursor-pointer disabled:opacity-60"
        style={{
          background: connected
            ? 'linear-gradient(135deg, #34d399, #10b981)'
            : 'linear-gradient(135deg, var(--accent-yellow), var(--accent-purple))',
          color: '#0b0b12',
        }}
        title={connected ? t.mini.disconnect : t.mini.connect}
      >
        <Power className="w-4 h-4" />
      </button>
      <div className="text-[11px] font-mono" style={{ color: 'var(--accent-cyan)', direction: 'ltr' }}>
        ↓{snapshot.traffic.downloadBps > 1024 * 1024
          ? `${(snapshot.traffic.downloadBps / (1024 * 1024)).toFixed(1)} MB/s`
          : `${Math.round(snapshot.traffic.downloadBps / 1024)} KB/s`}
        {'  '}
        ↑{snapshot.traffic.uploadBps > 1024 * 1024
          ? `${(snapshot.traffic.uploadBps / (1024 * 1024)).toFixed(1)} MB/s`
          : `${Math.round(snapshot.traffic.uploadBps / 1024)} KB/s`}
      </div>
      <button
        type="button"
        onClick={onExpand}
        className="p-1.5 rounded-lg border cursor-pointer"
        style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
        title={t.mini.expand}
      >
        <ChevronUp className="w-3.5 h-3.5" />
      </button>
    </motion.div>
  );
};
