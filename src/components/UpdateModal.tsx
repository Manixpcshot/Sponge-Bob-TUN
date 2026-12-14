import React from 'react';
import { motion } from 'framer-motion';
import { Download, ExternalLink, Rocket, Sparkles, X } from 'lucide-react';
import type { UpdateStatus } from '../../electron/types';
import type { TranslationKeys } from '../i18n/fa';

interface UpdateModalProps {
  t: TranslationKeys;
  status: UpdateStatus;
  onInstall: () => Promise<void>;
  onSkipVersion: () => void;
  onLater: () => void;
  onOpenReleases: () => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  t,
  status,
  onInstall,
  onSkipVersion,
  onLater,
  onOpenReleases,
}) => {
  const show =
    status.stage === 'available' ||
    status.stage === 'downloading' ||
    status.stage === 'downloaded';
  if (!show || !status.latestVersion) return null;

  const downloading = status.stage === 'downloading';
  const ready = status.stage === 'downloaded';

  return (
    <div
      className="fixed inset-0 z-[85] flex items-center justify-center px-4"
      style={{ background: 'rgba(5, 8, 18, 0.62)', backdropFilter: 'blur(6px)' }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !downloading) onLater();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
        className="w-full max-w-md rounded-2xl border overflow-hidden"
        style={{
          background: 'linear-gradient(160deg, var(--bg-surface) 0%, var(--bg-elevated) 100%)',
          borderColor: 'var(--accent-purple)',
          boxShadow: '0 28px 80px rgba(0,0,0,0.55)',
        }}
      >
        {/* Header */}
        <div
          className="px-5 py-4 flex items-center gap-3"
          style={{
            background:
              'linear-gradient(135deg, rgba(250,204,21,0.16), rgba(168,85,247,0.2))',
          }}
        >
          <div
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
            style={{ background: 'linear-gradient(135deg, var(--accent-yellow), var(--accent-purple))' }}
          >
            <Rocket className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-extrabold" style={{ color: 'var(--text-primary)' }}>
              {t.updateModal.title}
            </div>
            <div className="text-[11px] font-mono" style={{ color: 'var(--accent-yellow)' }}>
              v{status.currentVersion} → v{status.latestVersion}
            </div>
          </div>
          {!downloading && (
            <button
              type="button"
              onClick={onLater}
              className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-3">
          <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
            <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent-cyan)' }} />
            {t.updateModal.desc}
          </div>

          {downloading && (
            <div>
              <div className="flex items-center justify-between text-[11px] mb-1" style={{ color: 'var(--text-muted)' }}>
                <span>{t.updateModal.downloading}</span>
                <span className="font-mono">{status.percent ?? 0}%</span>
              </div>
              <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-input)' }}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${status.percent ?? 0}%`,
                    background: 'linear-gradient(90deg, var(--accent-yellow), var(--accent-purple))',
                  }}
                />
              </div>
            </div>
          )}

          {ready && (
            <div
              className="rounded-xl px-3 py-2 text-xs font-bold"
              style={{ backgroundColor: 'rgba(34,197,94,0.14)', color: '#22c55e' }}
            >
              {t.updateModal.ready}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="px-5 pb-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={downloading}
            onClick={() => void onInstall()}
            className="flex-1 min-w-[140px] h-10 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition hover:scale-[1.02]"
            style={{
              background: 'linear-gradient(135deg, var(--accent-yellow), var(--accent-purple))',
              color: '#0b0b12',
            }}
          >
            {ready ? <Rocket className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
            {ready ? t.updateModal.installNow : t.updateModal.downloadInstall}
          </button>

          <button
            type="button"
            disabled={downloading}
            onClick={onLater}
            className="h-10 px-4 rounded-xl text-xs font-bold border cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: 'var(--bg-input)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          >
            {t.updateModal.later}
          </button>

          <button
            type="button"
            disabled={downloading}
            onClick={onSkipVersion}
            className="h-10 px-3 rounded-xl text-[11px] cursor-pointer disabled:opacity-50"
            style={{ color: 'var(--text-muted)' }}
          >
            {t.updateModal.skip}
          </button>

          <button
            type="button"
            onClick={onOpenReleases}
            className="h-10 px-3 rounded-xl text-[11px] flex items-center gap-1 cursor-pointer"
            style={{ color: 'var(--accent-cyan)' }}
          >
            <ExternalLink className="w-3 h-3" />
            {t.updateModal.releaseNotes}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
