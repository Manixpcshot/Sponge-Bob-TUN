import React from 'react';
import { ArrowDown, ArrowUp, Circle, Command, Download } from 'lucide-react';
import type { AppSnapshot } from '../../electron/types';
import type { TranslationKeys } from '../i18n/fa';

interface StatusBarProps {
  t: TranslationKeys;
  snapshot: AppSnapshot;
  onOpenPalette: () => void;
  onOpenUpdate: () => void;
}

function formatRate(bytesPerSec: number): string {
  if (bytesPerSec >= 1_000_000) return `${(bytesPerSec / 1_000_000).toFixed(1)} MB/s`;
  if (bytesPerSec >= 1_000) return `${(bytesPerSec / 1_000).toFixed(0)} KB/s`;
  return `${bytesPerSec} B/s`;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  t,
  snapshot,
  onOpenPalette,
  onOpenUpdate,
}) => {
  const connected = snapshot.connectionState === 'connected';
  const statusColor = connected
    ? '#22c55E'
    : snapshot.connectionState === 'disconnected'
      ? 'var(--text-muted)'
      : '#facc15';
  const active = snapshot.servers.find((s) => s.id === snapshot.activeServerId);
  const updateReady =
    snapshot.updateStatus.stage === 'downloaded' || snapshot.updateStatus.stage === 'available';

  return (
    <div
      className="h-7 shrink-0 flex items-center gap-3 px-3 text-[10px] border-t select-none"
      style={{
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-subtle)',
        color: 'var(--text-muted)',
      }}
    >
      {/* connection dot */}
      <span className="flex items-center gap-1.5">
        <Circle
          className={`w-2 h-2 fill-current ${connected ? 'animate-pulse' : ''}`}
          style={{ color: statusColor }}
        />
        <span className="font-bold" style={{ color: statusColor }}>
          {connected
            ? t.statusBar.connected
            : snapshot.connectionState === 'disconnected'
              ? t.statusBar.disconnected
              : t.statusBar.connecting}
        </span>
      </span>

      {active && (
        <>
          <span className="opacity-40">|</span>
          <span className="truncate max-w-[160px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
            {active.remark}
          </span>
          {active.latencyMs != null && (
            <span className="font-mono">{active.latencyMs} ms</span>
          )}
        </>
      )}

      <span className="opacity-40">|</span>
      <span className="flex items-center gap-1 font-mono">
        <ArrowUp className="w-2.5 h-2.5 text-emerald-400" />
        {formatRate(snapshot.traffic.uploadBps ?? 0)}
        <ArrowDown className="w-2.5 h-2.5 text-sky-400" />
        {formatRate(snapshot.traffic.downloadBps ?? 0)}
      </span>

      <span className="ms-auto flex items-center gap-3">
        {updateReady && (
          <button
            type="button"
            onClick={onOpenUpdate}
            className="flex items-center gap-1 px-2 py-0.5 rounded-full font-bold cursor-pointer transition hover:scale-105"
            style={{ backgroundColor: 'rgba(250,204,21,0.18)', color: 'var(--accent-yellow)' }}
          >
            <Download className="w-2.5 h-2.5" />
            v{snapshot.updateStatus.latestVersion}
          </button>
        )}
        <button
          type="button"
          onClick={onOpenPalette}
          className="flex items-center gap-1 px-2 py-0.5 rounded-full cursor-pointer transition hover:scale-105"
          style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-secondary)' }}
          title={t.palette.title}
        >
          <Command className="w-2.5 h-2.5" />
          Ctrl+K
        </button>
        <span className="font-mono opacity-70">v{snapshot.updateStatus.currentVersion}</span>
      </span>
    </div>
  );
};
