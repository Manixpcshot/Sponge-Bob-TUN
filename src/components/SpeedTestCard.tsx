import React, { useState } from 'react';
import { Gauge, Zap } from 'lucide-react';
import type { SpeedTestResult } from '../../electron/types';
import type { TranslationKeys } from '../i18n/fa';

interface SpeedTestCardProps {
  t: TranslationKeys;
  connected: boolean;
  onRun: () => Promise<SpeedTestResult>;
}

export const SpeedTestCard: React.FC<SpeedTestCardProps> = ({ t, connected, onRun }) => {
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SpeedTestResult | null>(null);

  const run = async () => {
    if (running) return;
    setRunning(true);
    setResult(null);
    try {
      const r = await onRun();
      setResult(r);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div
      className="rounded-2xl border p-4"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', boxShadow: 'var(--card-shadow)' }}
    >
      <div className="flex items-center gap-2 mb-2">
        <Gauge className="w-4 h-4" style={{ color: 'var(--accent-cyan)' }} />
        <div className="font-extrabold text-sm" style={{ color: 'var(--text-primary)' }}>
          {t.speed.title}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => void run()}
          disabled={running || !connected}
          className="px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition hover:scale-[1.02]"
          style={{ background: 'linear-gradient(135deg, var(--accent-cyan), var(--accent-purple))', color: '#0b0b12' }}
        >
          <Zap className={`w-3.5 h-3.5 ${running ? 'animate-pulse' : ''}`} />
          {running ? t.speed.running : t.speed.run}
        </button>
        <div className="flex-1">
          {result?.ok && (
            <div className="text-lg font-extrabold" style={{ color: 'var(--accent-yellow)' }}>
              {result.mbps?.toFixed(1)} <span className="text-xs">Mbps</span>
            </div>
          )}
          {result && !result.ok && (
            <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
              {result.error}
            </div>
          )}
          {!result && (
            <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              {connected ? t.speed.hint : t.speed.needConnection}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
