import React, { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Activity, ArrowDown, ArrowUp, TrendingUp } from 'lucide-react';
import type { BandwidthPoint, ConnectionState, TrafficStatsSnapshot } from '../../electron/types';
import { formatBytes, formatSpeed } from '../i18n';
import type { TranslationKeys } from '../i18n/fa';
import { jellyfishStreamImg } from './Mascots';

interface BandwidthChartProps {
  t: TranslationKeys;
  isFa: boolean;
  traffic: TrafficStatsSnapshot;
  connectionState: ConnectionState;
}

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x},${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const midX = (prev.x + curr.x) / 2;
    d += ` C ${midX.toFixed(1)},${prev.y.toFixed(1)} ${midX.toFixed(1)},${curr.y.toFixed(1)} ${curr.x.toFixed(1)},${curr.y.toFixed(1)}`;
  }
  return d;
}

export const BandwidthChart: React.FC<BandwidthChartProps> = ({
  t,
  isFa,
  traffic,
  connectionState,
}) => {
  const width = 680;
  const height = 210;
  const padY = 14;

  const { downLine, downArea, upLine, upArea, lastDownPt, lastUpPt } = useMemo(() => {
    const raw: BandwidthPoint[] =
      traffic.history.length >= 2
        ? traffic.history
        : [
            { ts: 0, uploadBps: 0, downloadBps: 0 },
            { ts: 1, uploadBps: 0, downloadBps: 0 },
          ];

    const maxVal = Math.max(
      1024,
      ...raw.map((p) => Math.max(p.downloadBps, p.uploadBps)),
    );

    const mapPoints = (pick: (p: BandwidthPoint) => number) =>
      raw.map((p, idx) => {
        const x = (idx / (raw.length - 1)) * width;
        const norm = Math.min(1, pick(p) / maxVal);
        const y = height - padY - norm * (height - padY * 2);
        return { x, y };
      });

    const dPts = mapPoints((p) => p.downloadBps);
    const uPts = mapPoints((p) => p.uploadBps);

    const dPath = buildSmoothPath(dPts);
    const uPath = buildSmoothPath(uPts);

    return {
      downLine: dPath,
      downArea: dPath ? `${dPath} L ${width},${height} L 0,${height} Z` : '',
      upLine: uPath,
      upArea: uPath ? `${uPath} L ${width},${height} L 0,${height} Z` : '',
      lastDownPt: dPts[dPts.length - 1] ?? null,
      lastUpPt: uPts[uPts.length - 1] ?? null,
    };
  }, [traffic.history]);

  const sessionTotal = traffic.sessionDownloadBytes + traffic.sessionUploadBytes;

  return (
    <section
      className="flex-1 min-h-[250px] rounded-2xl p-5 border backdrop-blur-xl flex flex-col justify-between gap-4 overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      {/* Header with Live Speed Readouts */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center"
            style={{
              backgroundColor: 'var(--accent-purple-soft)',
              color: 'var(--accent-purple)',
            }}
          >
            <Activity className="w-4.5 h-4.5" />
          </div>
          <h3 className="text-sm sm:text-base font-extrabold" style={{ color: 'var(--text-primary)' }}>
            {t.bandwidth.title}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm font-mono" dir="ltr">
          <div
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border"
            style={{
              backgroundColor: 'rgba(168, 85, 247, 0.12)',
              borderColor: 'rgba(168, 85, 247, 0.35)',
            }}
          >
            <ArrowDown className="w-4 h-4 text-purple-400" />
            <span className="font-extrabold text-purple-200">
              {formatSpeed(traffic.downloadBps, isFa)}
            </span>
          </div>

          <div
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border"
            style={{
              backgroundColor: 'var(--accent-yellow-soft)',
              borderColor: 'rgba(250, 204, 21, 0.35)',
            }}
          >
            <ArrowUp className="w-4 h-4" style={{ color: 'var(--accent-yellow)' }} />
            <span className="font-extrabold" style={{ color: 'var(--accent-yellow)' }}>
              {formatSpeed(traffic.uploadBps, isFa)}
            </span>
          </div>
        </div>
      </div>

      {/* Live SVG Area Chart with subtle Bikini Bottom jellyfish stream backdrop */}
      <div
        className="relative flex-1 min-h-[140px] rounded-2xl overflow-hidden border px-1 pt-2 flex items-end"
        style={{
          backgroundColor: 'var(--bg-input)',
          borderColor: 'var(--border-subtle)',
        }}
      >
        <img
          src={jellyfishStreamImg}
          alt=""
          aria-hidden="true"
          draggable={false}
          className="pointer-events-none absolute inset-0 w-full h-full object-cover transition-opacity duration-700"
          style={{
            opacity: connectionState === 'connected' ? 0.22 : 0.11,
          }}
        />
        <svg viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" className="relative z-10 w-full h-full block">
          <defs>
            <linearGradient id="downFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#A855F7" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#A855F7" stopOpacity="0.03" />
            </linearGradient>
            <linearGradient id="upFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FACC15" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#FACC15" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {[0.25, 0.5, 0.75].map((ratio) => (
            <line
              key={ratio}
              x1={0}
              x2={width}
              y1={height * ratio}
              y2={height * ratio}
              stroke="rgba(255,255,255,0.08)"
              strokeDasharray="4 4"
            />
          ))}

          {downArea && <path d={downArea} fill="url(#downFill)" />}
          {upArea && <path d={upArea} fill="url(#upFill)" />}
          {downLine && (
            <path d={downLine} fill="none" stroke="#C084FC" strokeWidth="2.8" strokeLinecap="round" />
          )}
          {upLine && (
            <path d={upLine} fill="none" stroke="#FACC15" strokeWidth="2.4" strokeLinecap="round" />
          )}
        </svg>

        {connectionState === 'connected' && lastDownPt && (
          <motion.div
            className="pointer-events-none absolute z-10 w-3 h-3 rounded-full -translate-x-1/2 -translate-y-1/2 shadow-[0_0_12px_#C084FC]"
            style={{
              left: `calc(${((lastDownPt.x / width) * 100).toFixed(2)}% - 4px)`,
              top: `${((lastDownPt.y / height) * 100).toFixed(2)}%`,
              backgroundColor: '#C084FC',
            }}
            animate={{ scale: [0.85, 1.4, 0.85], opacity: [1, 0.55, 1] }}
            transition={{ duration: 1.4, repeat: Infinity }}
          />
        )}
        {connectionState === 'connected' && lastUpPt && (
          <motion.div
            className="pointer-events-none absolute z-10 w-2.5 h-2.5 rounded-full -translate-x-1/2 -translate-y-1/2 shadow-[0_0_10px_#FACC15]"
            style={{
              left: `calc(${((lastUpPt.x / width) * 100).toFixed(2)}% - 4px)`,
              top: `${((lastUpPt.y / height) * 100).toFixed(2)}%`,
              backgroundColor: '#FACC15',
            }}
            animate={{ scale: [0.85, 1.4, 0.85], opacity: [1, 0.55, 1] }}
            transition={{ duration: 1.4, repeat: Infinity, delay: 0.4 }}
          />
        )}

        {connectionState !== 'connected' && traffic.history.length === 0 && (
          <div
            className="absolute inset-0 z-20 flex items-center justify-center text-xs sm:text-sm font-semibold pointer-events-none px-4 text-center drop-shadow"
            style={{ color: 'var(--text-secondary)' }}
          >
            {t.bandwidth.waiting}
          </div>
        )}
      </div>

      {/* Session & Peak Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 shrink-0">
        <div
          className="rounded-xl px-3 py-2.5 border"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {t.bandwidth.sessionDown}
          </div>
          <div className="text-sm font-mono font-extrabold text-purple-300 mt-0.5" dir="ltr">
            {formatBytes(traffic.sessionDownloadBytes, isFa)}
          </div>
        </div>

        <div
          className="rounded-xl px-3 py-2.5 border"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {t.bandwidth.sessionUp}
          </div>
          <div className="text-sm font-mono font-extrabold mt-0.5" style={{ color: 'var(--accent-yellow)' }} dir="ltr">
            {formatBytes(traffic.sessionUploadBytes, isFa)}
          </div>
        </div>

        <div
          className="rounded-xl px-3 py-2.5 border"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            {t.bandwidth.sessionTotal}
          </div>
          <div className="text-sm font-mono font-extrabold mt-0.5" style={{ color: 'var(--text-primary)' }} dir="ltr">
            {formatBytes(sessionTotal, isFa)}
          </div>
        </div>

        <div
          className="rounded-xl px-3 py-2.5 border"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="text-[11px] flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
            <TrendingUp className="w-3 h-3 text-purple-400" />
            <span>{t.bandwidth.peakDown}</span>
          </div>
          <div className="text-sm font-mono font-extrabold text-purple-200 mt-0.5" dir="ltr">
            {formatSpeed(traffic.peakDownloadBps, isFa)}
          </div>
        </div>

        <div
          className="col-span-2 sm:col-span-1 rounded-xl px-3 py-2.5 border"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="text-[11px] flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
            <TrendingUp className="w-3 h-3" style={{ color: 'var(--accent-yellow)' }} />
            <span>{t.bandwidth.peakUp}</span>
          </div>
          <div className="text-sm font-mono font-extrabold mt-0.5" style={{ color: 'var(--accent-yellow)' }} dir="ltr">
            {formatSpeed(traffic.peakUploadBps, isFa)}
          </div>
        </div>
      </div>
    </section>
  );
};
