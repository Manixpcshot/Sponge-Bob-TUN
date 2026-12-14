import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Clock,
  Copy,
  Power,
  Shield,
  Sparkles,
  Wifi,
  Zap,
} from 'lucide-react';
import type {
  AppSettings,
  ConnectionMode,
  ConnectionState,
  PublicServerInfo,
  TrafficStatsSnapshot,
} from '../../electron/types';
import type { TranslationKeys } from '../i18n/fa';
import { CountryFlag } from './CountryFlag';
import {
  SpongeMascot,
  bikiniBottomDayImg,
  bikiniBottomSceneImg,
  friendsJellyfishingImg,
  jellyfishStreamImg,
  pineappleDayImg,
  pineappleHouseImg,
} from './Mascots';

interface ConnectionHeroProps {
  t: TranslationKeys;
  isFa: boolean;
  connectionState: ConnectionState;
  connectionMode: ConnectionMode;
  activeServer: PublicServerInfo | null;
  selectedServer: PublicServerInfo | null;
  hasServers: boolean;
  settings: AppSettings;
  connectedSince: number | null;
  traffic?: TrafficStatsSnapshot;
  errorMessage: string | null;
  xrayAvailable: boolean;
  onConnect: () => Promise<void>;
  onDisconnect: () => Promise<void>;
  onGoToConfigs: () => void;
  onOpenWorld?: () => void;
}

function formatDuration(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

function sessionDuration(since: number | null): string {
  if (!since) return '00:00';
  const secs = Math.max(0, Math.floor((Date.now() - since) / 1000));
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function formatSessionBytes(bytes: number): string {
  if (bytes >= 1_073_741_824) return `${(bytes / 1_073_741_824).toFixed(1)} GB`;
  if (bytes >= 1_048_576) return `${(bytes / 1_048_576).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}

export const ConnectionHero: React.FC<ConnectionHeroProps> = ({
  t,
  isFa,
  connectionState,
  connectionMode,
  activeServer,
  selectedServer,
  hasServers,
  settings,
  connectedSince,
  traffic,
  errorMessage,
  xrayAvailable,
  onConnect,
  onDisconnect,
  onGoToConfigs,
  onOpenWorld,
}) => {
  const [elapsed, setElapsed] = useState('00:00:00');
  const [copiedProxy, setCopiedProxy] = useState(false);

  const handleCopyProxy = async () => {
    const text = `127.0.0.1:${settings.socksPort}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedProxy(true);
      setTimeout(() => setCopiedProxy(false), 1600);
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        setCopiedProxy(true);
        setTimeout(() => setCopiedProxy(false), 1600);
      } catch {
        // Clipboard unavailable
      }
    }
  };

  useEffect(() => {
    if (connectionState !== 'connected' || !connectedSince) {
      setElapsed('00:00:00');
      return;
    }
    const tick = () => setElapsed(formatDuration(Date.now() - connectedSince));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [connectionState, connectedSince]);

  const isConnected = connectionState === 'connected';
  const isBusy = connectionState === 'connecting' || connectionState === 'reconnecting';
  const isError = connectionState === 'error';
  const isDay = settings.theme === 'bikinibottom';
  const displayServer = isConnected || isBusy ? activeServer || selectedServer : selectedServer;

  const statusText =
    connectionState === 'connected'
      ? t.connection.connected
      : connectionState === 'connecting'
        ? t.connection.connecting
        : connectionState === 'reconnecting'
          ? t.connection.reconnecting
          : connectionState === 'error'
            ? t.connection.error
            : t.connection.disconnected;

  const statusColor = isConnected
    ? '#22C55E'
    : isBusy
      ? '#FACC15'
      : isError
        ? '#F43F5E'
        : '#94A3B8';

  const heroBackdropImg = isConnected
    ? isDay
      ? friendsJellyfishingImg
      : jellyfishStreamImg
    : isDay
      ? pineappleDayImg
      : pineappleHouseImg;

  const sceneCaption = isConnected
    ? t.connection.sceneConnectedLabel
    : isBusy
      ? t.connection.sceneConnectingLabel
      : t.connection.sceneIdleLabel;

  const ringConic = isConnected
    ? 'conic-gradient(from 0deg, #22C55E, #22D3EE, #FACC15, #A855F7, #22C55E)'
    : isBusy
      ? 'conic-gradient(from 0deg, #FACC15, #22D3EE, transparent 55%, #A855F7, #FACC15)'
      : isError
        ? 'conic-gradient(from 0deg, #F43F5E, #FB923C, #F43F5E)'
        : 'conic-gradient(from 0deg, #FACC15, #A855F7, #22D3EE, #FACC15)';

  const orbCoreGradient = isConnected
    ? 'radial-gradient(circle at 32% 28%, #34D399 0%, #0D9488 46%, #0F172A 100%)'
    : isBusy
      ? 'radial-gradient(circle at 32% 28%, #FEF08A 0%, #F59E0B 48%, #7E22CE 100%)'
      : isError
        ? 'radial-gradient(circle at 32% 28%, #FB7185 0%, #E11D48 52%, #4C0519 100%)'
        : 'radial-gradient(circle at 32% 28%, #FEF08A 0%, #FACC15 38%, #9333EA 100%)';

  const orbGlowShadow = isConnected
    ? '0 0 42px rgba(34, 197, 94, 0.55), 0 0 80px rgba(34, 211, 238, 0.3), inset 0 2px 14px rgba(255,255,255,0.45)'
    : isBusy
      ? '0 0 45px rgba(250, 204, 21, 0.6), 0 0 75px rgba(168, 85, 247, 0.35), inset 0 2px 14px rgba(255,255,255,0.5)'
      : isError
        ? '0 0 38px rgba(244, 63, 94, 0.5), inset 0 2px 10px rgba(255,255,255,0.3)'
        : '0 0 36px rgba(250, 204, 21, 0.38), 0 0 68px rgba(168, 85, 247, 0.34), inset 0 2px 14px rgba(255,255,255,0.55)';

  return (
    <section
      className="relative overflow-hidden rounded-3xl p-4 sm:p-5 border backdrop-blur-xl transition-all shrink-0"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: isConnected ? 'var(--border-strong)' : 'var(--border-subtle)',
        boxShadow: 'var(--card-shadow)',
      }}
    >
      {/* Subtle Full-Width Bikini Bottom Atmospheric Backdrop */}
      <img
        src={isDay ? bikiniBottomDayImg : bikiniBottomSceneImg}
        alt=""
        aria-hidden="true"
        draggable={false}
        className="pointer-events-none absolute inset-0 w-full h-full object-cover transition-all duration-700"
        style={{
          opacity: isDay ? 0.16 : 0.11,
          filter: isConnected ? 'saturate(1.2)' : 'saturate(1)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, transparent 15%, var(--bg-surface) 88%)',
        }}
      />

      {/* 3-Zone Symmetric Layout: Left Identity & Server | CENTER HUGE CONNECT ORB | Right Bikini Bottom Showcase */}
      <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 items-center gap-4">
        {/* START ZONE (4 cols): SpongeBob Mascot + Status + Server + Local Proxy */}
        <div className="md:col-span-4 flex flex-col sm:flex-row md:flex-col xl:flex-row items-center sm:items-start md:items-center xl:items-center gap-3.5 min-w-0">
          <SpongeMascot
            connectionState={connectionState}
            customImageUrl={settings.customSpongeMascotDataUrl}
          />

          <div className="space-y-2 min-w-0 flex-1 text-center sm:text-start">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold"
                style={{
                  backgroundColor: `${statusColor}22`,
                  color: statusColor,
                  border: `1px solid ${statusColor}66`,
                }}
              >
                <span
                  className={`w-2 h-2 rounded-full ${isConnected || isBusy ? 'animate-ping' : ''}`}
                  style={{ backgroundColor: statusColor }}
                />
                {statusText}
              </span>

              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold"
                style={{
                  backgroundColor: 'var(--accent-purple-soft)',
                  color: 'var(--accent-purple)',
                }}
              >
                <Shield className="w-3 h-3" />
                {connectionMode === 'auto' ? t.servers.autoActiveBadge : t.connection.manualMode}
              </span>
            </div>

            {/* Live session stats: duration + session traffic */}
            {isConnected && (
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5">
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold font-mono"
                  style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
                >
                  ⏱ {sessionDuration(connectedSince)}
                </span>
                {traffic && (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold font-mono"
                    style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}
                  >
                    ↑ {formatSessionBytes(traffic.sessionUploadBytes)} · ↓{' '}
                    {formatSessionBytes(traffic.sessionDownloadBytes)}
                  </span>
                )}
              </div>
            )}

            {/* Active / Selected Server summary */}
            <div className="flex items-center justify-center sm:justify-start gap-2 min-w-0">
              {displayServer ? (
                <>
                  <CountryFlag code={displayServer.countryCode} size={24} />
                  <div className="min-w-0 text-start">
                    <div
                      className="font-extrabold text-sm sm:text-base truncate"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {displayServer.remark}
                    </div>
                    <div
                      className="flex flex-wrap items-center gap-1.5 text-[11px]"
                      style={{ color: 'var(--text-secondary)' }}
                    >
                      <span>{isFa ? displayServer.countryNameFa : displayServer.countryNameEn}</span>
                      <span>•</span>
                      <span className="uppercase font-mono text-[10px]">
                        VLESS/{displayServer.network}
                      </span>
                      {displayServer.latencyMs !== null && (
                        <>
                          <span>•</span>
                          <span className="font-mono font-bold text-emerald-400">
                            {displayServer.latencyMs} ms
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
                    {connectionMode === 'auto' && hasServers
                      ? t.connection.autoModeTitle
                      : t.connection.noServerSelected}
                  </span>
                  {!hasServers && (
                    <button
                      type="button"
                      onClick={onGoToConfigs}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer transition hover:scale-105"
                      style={{
                        backgroundColor: 'var(--accent-yellow-soft)',
                        color: 'var(--accent-yellow)',
                        border: '1px solid var(--border-strong)',
                      }}
                    >
                      <span>{t.connection.addFirstConfigBtn}</span>
                      <ArrowRight className={`w-3 h-3 ${isFa ? 'rotate-180' : ''}`} />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Local proxy endpoint copy chip */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 text-[10px]">
              <button
                type="button"
                onClick={() => void handleCopyProxy()}
                title={t.connection.copyProxyTitle}
                className="inline-flex items-center gap-1 font-mono px-2 py-0.5 rounded-lg border hover:bg-white/10 transition cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-elevated)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
                dir="ltr"
              >
                <Wifi className="w-3 h-3" style={{ color: 'var(--accent-yellow)' }} />
                <span>
                  127.0.0.1:{settings.socksPort} / :{settings.httpPort}
                </span>
                {copiedProxy ? (
                  <span className="inline-flex items-center gap-0.5 text-emerald-400 font-sans font-bold">
                    <Check className="w-3 h-3" />
                    {t.connection.proxyCopied}
                  </span>
                ) : (
                  <Copy className="w-3 h-3 opacity-65" />
                )}
              </button>

              <span
                className="px-2 py-0.5 rounded-lg font-semibold"
                style={{
                  backgroundColor: settings.enableSystemProxy
                    ? 'rgba(34, 197, 94, 0.14)'
                    : 'var(--bg-elevated)',
                  color: settings.enableSystemProxy ? '#4ADE80' : 'var(--text-secondary)',
                }}
              >
                {settings.enableSystemProxy
                  ? t.connection.systemProxyOn
                  : t.connection.systemProxyOff}
              </span>
            </div>
          </div>
        </div>

        {/* CENTER HERO ZONE (4 cols): GIANT ANIMATED CIRCULAR POWER ORB BUTTON + BRAND LOCKUP */}
        <div
          data-testid="center-connect-orb"
          className="md:col-span-4 place-self-center flex flex-col items-center justify-center gap-2.5 py-1 text-center w-full"
        >
          {/* ── Orb Stage: every layer animates on transform/opacity only → buttery 60fps ── */}
          <div className="relative flex items-center justify-center w-56 h-56 sm:w-60 sm:h-60 lg:w-64 lg:h-64">
            {/* Layer 1: Aurora breathing glow */}
            <div
              className="orb-breathe pointer-events-none absolute inset-5 rounded-full blur-2xl"
              style={{
                background: isConnected
                  ? 'radial-gradient(circle, rgba(34,197,94,0.5), rgba(34,211,238,0.3), transparent 72%)'
                  : isBusy
                    ? 'radial-gradient(circle, rgba(250,204,21,0.58), rgba(168,85,247,0.36), transparent 72%)'
                    : 'radial-gradient(circle, rgba(250,204,21,0.34), rgba(168,85,247,0.3), transparent 74%)',
              }}
            />

            {/* Layer 2: Triple sonar ripples (staggered, soft easing) */}
            <div
              className="orb-ripple pointer-events-none absolute inset-7 rounded-full border-2"
              style={{
                borderColor: isConnected
                  ? 'rgba(34, 211, 238, 0.55)'
                  : isBusy
                    ? 'rgba(250, 204, 21, 0.6)'
                    : 'rgba(250, 204, 21, 0.3)',
              }}
            />
            <div
              className="orb-ripple pointer-events-none absolute inset-7 rounded-full border"
              style={{
                borderColor: isConnected
                  ? 'rgba(34, 197, 94, 0.5)'
                  : 'rgba(168, 85, 247, 0.42)',
                animationDelay: '0.95s',
              }}
            />
            <div
              className="orb-ripple pointer-events-none absolute inset-7 rounded-full border"
              style={{
                borderColor: isConnected
                  ? 'rgba(52, 211, 153, 0.4)'
                  : 'rgba(250, 204, 21, 0.22)',
                animationDelay: '1.9s',
              }}
            />

            {/* Layer 3: Orbiting glow particles */}
            <div
              className="pointer-events-none absolute inset-1"
              style={{
                animation: `orbSpin ${isBusy ? 7 : isConnected ? 14 : 24}s linear infinite`,
                willChange: 'transform',
                backfaceVisibility: 'hidden',
              }}
            >
              <span
                className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full"
                style={{
                  backgroundColor: isConnected ? '#22D3EE' : '#FACC15',
                  boxShadow: `0 0 12px ${isConnected ? '#22D3EE' : '#FACC15'}`,
                }}
              />
              <span
                className="absolute left-0 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full"
                style={{
                  backgroundColor: isConnected ? '#4ADE80' : '#A855F7',
                  boxShadow: `0 0 10px ${isConnected ? '#4ADE80' : '#A855F7'}`,
                  animation: `orbFloat 3.1s var(--ease-soft) infinite`,
                }}
              />
              <span
                className="absolute left-1/2 bottom-0 -translate-x-1/2 translate-y-1/2 w-1.5 h-1.5 rounded-full"
                style={{
                  backgroundColor: isConnected ? '#A5F3FC' : '#FDE68A',
                  boxShadow: '0 0 8px rgba(255,255,255,0.8)',
                }}
              />
            </div>

            {/* Layer 4: Counter-rotating dashed orbit + trailing comet */}
            <div className="orb-spin-reverse pointer-events-none absolute inset-0.5">
              <svg viewBox="0 0 180 180" className="w-full h-full">
                <circle
                  cx="90"
                  cy="90"
                  r="86"
                  fill="none"
                  stroke={isConnected ? 'rgba(34,211,238,0.42)' : 'rgba(250,204,21,0.32)'}
                  strokeWidth="1.6"
                  strokeDasharray="7 11"
                />
                <circle cx="90" cy="4" r="3.2" fill={isConnected ? '#67E8F9' : '#FDE68A'} />
              </svg>
            </div>

            {/* Layer 5: Conic halo ring (slow spin) */}
            <div
              className="pointer-events-none absolute inset-4 rounded-full p-[2.5px]"
              style={{
                background: ringConic,
                animation: `orbSpin ${isBusy ? 4.5 : isConnected ? 11 : 20}s linear infinite`,
                willChange: 'transform',
                backfaceVisibility: 'hidden',
              }}
            >
              <div
                className="w-full h-full rounded-full"
                style={{ backgroundColor: 'var(--bg-surface-strong)' }}
              />
            </div>

            {/* Layer 6: THE GIANT CENTER CLICKABLE POWER SPHERE */}
            <motion.button
              type="button"
              data-testid="main-connect-btn"
              whileHover={{ scale: 1.045 }}
              whileTap={{ scale: 0.955 }}
              transition={{ type: 'spring', stiffness: 240, damping: 19, mass: 0.9 }}
              disabled={isBusy}
              onClick={() => (isConnected ? void onDisconnect() : void onConnect())}
              className="button-sheen relative overflow-hidden w-40 h-40 sm:w-44 sm:h-44 rounded-full flex flex-col items-center justify-center gap-1.5 cursor-pointer disabled:opacity-80 border-2 border-white/25"
              style={{
                background: orbCoreGradient,
                color: isConnected || isError ? '#ffffff' : '#0b0b12',
                boxShadow: orbGlowShadow,
              }}
            >
              <span
                className="orb-float-soft"
                style={isBusy ? { animation: 'orbSpin 0.9s linear infinite' } : undefined}
              >
                {isBusy ? (
                  <Zap className="w-9 h-9 drop-shadow-md" />
                ) : (
                  <Power className="w-9 h-9 drop-shadow-md" strokeWidth={2.6} />
                )}
              </span>

              <span className="font-extrabold text-sm sm:text-base tracking-tight drop-shadow-sm px-2 leading-tight">
                {isBusy
                  ? t.connection.connectingBtn
                  : isConnected
                    ? t.connection.disconnectBtn
                    : t.connection.connectBtn}
              </span>

              {isConnected ? (
                <span
                  dir="ltr"
                  className="inline-flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-black/30 text-emerald-200 border border-white/15"
                >
                  <Clock className="w-2.5 h-2.5" />
                  {elapsed}
                </span>
              ) : (
                <span className="text-[10px] font-semibold opacity-80 px-3 text-center leading-tight">
                  {t.connection.tapToConnectHint}
                </span>
              )}
            </motion.button>
          </div>

          {/* ── Brand identity lockup (the visual signature of the app) ── */}
          <div className="flex flex-col items-center gap-1">
            <div className="brand-wordmark font-extrabold text-lg sm:text-xl tracking-[0.22em] leading-none select-none">
              SPONGE&nbsp;BOB&nbsp;TUN
            </div>
            <div
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{
                  backgroundColor: statusColor,
                  boxShadow: `0 0 8px ${statusColor}`,
                }}
              />
              {t.appSubtitle}
            </div>
          </div>

          <div
            className="text-[11px] font-semibold text-center"
            style={{ color: isConnected ? '#4ADE80' : 'var(--text-secondary)' }}
          >
            {isConnected ? t.connection.tapToDisconnectHint : t.proxyModeBadge}
          </div>
        </div>

        {/* END ZONE (4 cols): Live Bikini Bottom Visual Card */}
        <div className="md:col-span-4 flex flex-col">
          <button
            type="button"
            onClick={() => onOpenWorld?.()}
            className="group relative w-full h-40 sm:h-44 rounded-2xl overflow-hidden border text-start cursor-pointer transition hover:scale-[1.015]"
            style={{
              borderColor: isConnected ? 'var(--border-strong)' : 'var(--border-subtle)',
              boxShadow: 'var(--card-shadow)',
            }}
          >
            <AnimatePresence mode="wait">
              <motion.img
                key={heroBackdropImg}
                src={heroBackdropImg}
                alt={sceneCaption}
                initial={{ opacity: 0.45, scale: 1.04 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0.45 }}
                transition={{ duration: 0.5 }}
                className="w-full h-full object-cover transition duration-700 group-hover:scale-105"
                draggable={false}
              />
            </AnimatePresence>

            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(6,16,32,0.12) 0%, rgba(6,16,32,0.4) 55%, rgba(4,10,22,0.9) 100%)',
              }}
            />

            {/* Top floating status pill */}
            <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between gap-2">
              <span
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold backdrop-blur-md border"
                style={{
                  backgroundColor: 'rgba(10, 14, 30, 0.65)',
                  borderColor: 'rgba(253, 224, 71, 0.5)',
                  color: '#FDE047',
                }}
              >
                <Sparkles className="w-3 h-3" />
                {t.nav.bikinibottomShort}
              </span>
            </div>

            {/* Bottom scene caption */}
            <div className="absolute bottom-2.5 inset-x-3 flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-white drop-shadow truncate">
                {sceneCaption}
              </span>
              <ArrowRight
                className={`w-4 h-4 text-yellow-300 shrink-0 transition-transform group-hover:translate-x-0.5 ${
                  isFa ? 'rotate-180 group-hover:-translate-x-0.5' : ''
                }`}
              />
            </div>
          </button>
        </div>
      </div>

      {/* Warning if Xray core missing or connection error */}
      {!xrayAvailable && (
        <div className="relative z-10 mt-3 rounded-xl px-3.5 py-2 text-xs flex items-center gap-2 bg-amber-500/15 text-amber-300 border border-amber-500/30">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{t.connection.xrayMissingWarning}</span>
        </div>
      )}

      {errorMessage && (
        <div className="relative z-10 mt-3 rounded-xl px-3.5 py-2 text-xs flex items-center gap-2 bg-rose-500/15 text-rose-300 border border-rose-500/35">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}
    </section>
  );
};
