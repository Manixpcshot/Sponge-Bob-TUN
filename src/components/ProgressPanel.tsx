import React from 'react';
import { motion } from 'framer-motion';
import { Award, CalendarDays, Gamepad2, TrendingUp } from 'lucide-react';
import type { ProgressData } from '../../electron/types';
import type { TranslationKeys } from '../i18n/fa';
import { ACHIEVEMENTS, missionsForDate, todayString } from '../progress';

interface ProgressPanelProps {
  t: TranslationKeys;
  progress: ProgressData;
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${bytes} B`;
}

export const ProgressPanel: React.FC<ProgressPanelProps> = ({ t, progress }) => {
  const today = todayString();
  const missions = missionsForDate(today);
  const doneToday = progress.missionsDate === today ? progress.missionsDone : [];
  const history = progress.trafficHistory.slice(-14);
  const peak = Math.max(1, ...history.map((h) => h.uploadBytes + h.downloadBytes));

  return (
    <div
      className="rounded-2xl border p-4 sm:p-5"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      <div className="flex items-center gap-2 mb-1">
        <Award className="w-4 h-4" style={{ color: 'var(--accent-yellow)' }} />
        <h3 className="font-extrabold text-sm sm:text-base" style={{ color: 'var(--text-primary)' }}>
          {t.progress.title}
        </h3>
      </div>
      <p className="text-xs mb-4" style={{ color: 'var(--text-secondary)' }}>
        {t.progress.desc}
      </p>

      {/* Jellyfish records */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
        {[
          { icon: '🏆', label: t.progress.bestScore, value: String(progress.bestJellyScore) },
          { icon: '🪼', label: t.progress.totalCatches, value: String(progress.totalJellyCatches) },
          {
            icon: '🎖️',
            label: t.progress.achievements,
            value: `${progress.achievements.length}/${ACHIEVEMENTS.length}`,
          },
          {
            icon: '📅',
            label: t.progress.daysRecorded,
            value: String(progress.trafficHistory.length),
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border p-2.5 text-center"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="text-lg">{card.icon}</div>
            <div className="text-sm font-extrabold" style={{ color: 'var(--accent-yellow)' }}>
              {card.value}
            </div>
            <div className="text-[10px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
              {card.label}
            </div>
          </div>
        ))}
      </div>

      {/* Daily missions */}
      <div className="flex items-center gap-1.5 mb-2">
        <CalendarDays className="w-3.5 h-3.5" style={{ color: 'var(--accent-cyan)' }} />
        <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
          {t.progress.missionsTitle}
        </div>
      </div>
      <div className="space-y-1.5 mb-4">
        {missions.map((m) => {
          const done = doneToday.includes(m.id);
          return (
            <div
              key={m.id}
              className="rounded-xl px-3 py-2 border flex items-center justify-between text-xs font-semibold"
              style={{
                backgroundColor: done ? 'rgba(52, 211, 153, 0.14)' : 'var(--bg-elevated)',
                borderColor: done ? '#22c55e' : 'var(--border-subtle)',
                color: done ? '#4ade80' : 'var(--text-secondary)',
              }}
            >
              <span>
                {m.icon} {(t.progress.missions as Record<string, string>)[m.id]}
              </span>
              <span>{done ? '✅' : '⬜'}</span>
            </div>
          );
        })}
      </div>

      {/* Achievements */}
      <div className="flex items-center gap-1.5 mb-2">
        <Gamepad2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-purple)' }} />
        <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
          {t.progress.medalsTitle}
        </div>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mb-4">
        {ACHIEVEMENTS.map((a) => {
          const earned = progress.achievements.includes(a.id);
          return (
            <motion.div
              key={a.id}
              whileHover={{ scale: 1.03 }}
              className="rounded-xl px-2.5 py-2 border text-[11px] font-semibold flex items-center gap-1.5"
              style={{
                backgroundColor: earned ? 'rgba(250, 204, 21, 0.12)' : 'var(--bg-input)',
                borderColor: earned ? 'var(--accent-yellow)' : 'var(--border-subtle)',
                color: earned ? 'var(--accent-yellow)' : 'var(--text-muted)',
                opacity: earned ? 1 : 0.65,
              }}
            >
              <span className="text-sm">{earned ? a.icon : '🔒'}</span>
              <span className="truncate">
                {(t.progress.medals as Record<string, string>)[a.id]}
              </span>
            </motion.div>
          );
        })}
      </div>

      {/* Traffic history chart */}
      <div className="flex items-center gap-1.5 mb-2">
        <TrendingUp className="w-3.5 h-3.5" style={{ color: 'var(--accent-cyan)' }} />
        <div className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
          {t.progress.trafficTitle}
        </div>
      </div>
      {history.length === 0 ? (
        <div className="text-[11px] py-3 text-center" style={{ color: 'var(--text-muted)' }}>
          {t.progress.trafficEmpty}
        </div>
      ) : (
        <div>
          <div className="flex items-end gap-1 h-24">
            {history.map((h) => {
              const total = h.uploadBytes + h.downloadBytes;
              const pct = Math.max(4, Math.round((total / peak) * 100));
              return (
                <div
                  key={h.date}
                  className="flex-1 rounded-t-md transition-all"
                  title={`${h.date}: ↑${formatBytes(h.uploadBytes)} ↓${formatBytes(h.downloadBytes)}`}
                  style={{
                    height: `${pct}%`,
                    background:
                      'linear-gradient(180deg, var(--accent-cyan), var(--accent-purple))',
                    opacity: 0.85,
                  }}
                />
              );
            })}
          </div>
          <div className="flex justify-between mt-1 text-[9px]" style={{ color: 'var(--text-muted)' }}>
            <span>{history[0]?.date.slice(5)}</span>
            <span>{t.progress.trafficHint}</span>
            <span>{history[history.length - 1]?.date.slice(5)}</span>
          </div>
        </div>
      )}
    </div>
  );
};
