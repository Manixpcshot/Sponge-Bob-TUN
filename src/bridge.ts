import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import type { SpongeTunBridge } from '../electron/preload';
import type {
  AppSettings,
  AppSnapshot,
  AppToast,
  ConnectionMode,
  DiagnosticsReport,
  ProgressData,
  SafeLogEntry,
  ShareLinkResult,
  SpeedTestResult,
  SubscriptionImportResult,
  UpdateStatus,
  WindowControlsState,
} from '../electron/types';

declare global {
  interface Window {
    spongeTun?: SpongeTunBridge;
    __TAURI_INTERNALS__?: unknown;
  }
}

function createTauriBridge(): SpongeTunBridge {
  return {
    getSnapshot: () => invoke<AppSnapshot>('get_snapshot'),
    getSubscriptionUrl: () => invoke<string>('get_subscription_url'),
    updateSubscription: (url?: string, password?: string) =>
      invoke<SubscriptionImportResult>('update_subscription', {
        url: url ?? null,
        password: password ?? null,
      }),
    importFileDialog: (password?: string) =>
      invoke<SubscriptionImportResult & { canceled?: boolean }>('import_file_dialog', {
        password: password ?? null,
      }),
    importRawPayload: (base64OrText: string, isBase64Bytes: boolean, password?: string) =>
      invoke<SubscriptionImportResult>('import_raw_payload', {
        base64OrText,
        isBase64Bytes,
        password: password ?? null,
      }),
    exportNpvsDialog: (password?: string) =>
      invoke<{ ok: boolean; canceled?: boolean }>('export_npvs_dialog', {
        password: password ?? null,
      }),
    clearSubscription: () => invoke<AppSnapshot>('clear_subscription'),

    selectServer: (serverId: string | null, mode?: ConnectionMode) =>
      invoke<AppSnapshot>('select_server', { serverId, mode: mode ?? null }),
    togglePinServer: (serverId: string) =>
      invoke<AppSnapshot>('toggle_pin_server', { serverId }),
    probeLatencies: () => invoke<void>('probe_latencies'),

    connect: (mode?: ConnectionMode, serverId?: string) =>
      invoke<{ ok: boolean; error?: string }>('connect', {
        mode: mode ?? null,
        serverId: serverId ?? null,
      }),
    disconnect: () => invoke<void>('disconnect'),

    updateSettings: (patch: Partial<AppSettings>) =>
      invoke<AppSnapshot>('update_settings', { patch }),
    pickMascotImage: (target: 'sponge' | 'crab') =>
      invoke<{ ok: boolean; dataUrl?: string }>('pick_mascot_image', { target }),

    getLogs: () => invoke<SafeLogEntry[]>('get_logs'),
    clearLogs: () => invoke<void>('clear_logs'),

    getProgress: () => invoke<ProgressData>('get_progress'),
    saveProgress: (progress: ProgressData) => invoke<void>('save_progress', { progress }),
    speedTest: () => invoke<SpeedTestResult>('speed_test'),
    getShareLink: (serverId: string) => invoke<ShareLinkResult>('get_share_link', { serverId }),
    runDiagnostics: () => invoke<DiagnosticsReport>('run_diagnostics'),
    addSubscriptionProfile: (name: string, url: string, password?: string) =>
      invoke<SubscriptionImportResult>('add_subscription_profile', {
        name,
        url,
        password: password ?? null,
      }),
    activateSubscriptionProfile: (profileId: string, password?: string) =>
      invoke<SubscriptionImportResult>('activate_subscription_profile', {
        profileId,
        password: password ?? null,
      }),
    removeSubscriptionProfile: (profileId: string) =>
      invoke<AppSnapshot>('remove_subscription_profile', { profileId }),

    checkUpdates: () => invoke<UpdateStatus>('check_updates'),
    installUpdate: () => invoke<void>('install_update'),
    openGithubRepo: (subpath?: string) =>
      invoke<void>('open_github_repo', { subpath: subpath ?? null }),

    windowMinimize: () => invoke<void>('window_minimize'),
    windowToggleMaximize: () => invoke<WindowControlsState>('window_toggle_maximize'),
    windowToggleFullscreen: () => invoke<WindowControlsState>('window_toggle_fullscreen'),
    windowClose: () => invoke<void>('window_close'),
    windowGetState: () => invoke<WindowControlsState>('window_get_state'),

    onSnapshot: (listener: (snapshot: AppSnapshot) => void) => {
      let unlisten: (() => void) | null = null;
      let disposed = false;
      void listen<AppSnapshot>('app:snapshot', (event) => {
        listener(event.payload);
      }).then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      });
      return () => {
        disposed = true;
        unlisten?.();
      };
    },
    onToast: (listener: (toast: AppToast) => void) => {
      let unlisten: (() => void) | null = null;
      let disposed = false;
      void listen<AppToast>('app:toast', (event) => {
        listener(event.payload);
      }).then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      });
      return () => {
        disposed = true;
        unlisten?.();
      };
    },
    onWindowState: (listener: (state: WindowControlsState) => void) => {
      let unlisten: (() => void) | null = null;
      let disposed = false;
      void listen<WindowControlsState>('window:state-changed', (event) => {
        listener(event.payload);
      }).then((fn) => {
        if (disposed) fn();
        else unlisten = fn;
      });
      return () => {
        disposed = true;
        unlisten?.();
      };
    },
  };
}

const DEFAULT_PREVIEW_SETTINGS: AppSettings = {
  language: 'fa',
  theme: 'obsidian',
  socksPort: 10808,
  httpPort: 10809,
  enableSystemProxy: true,
  bypassLan: true,
  autoBestServer: true,
  latencyCheckIntervalSec: 45,
  healthCheckIntervalSec: 15,
  fallbackFailureThreshold: 3,
  autoUpdateOnLaunch: true,
  autoInstallUpdateOnLaunch: true,
  autoDownloadUpdates: true,
  skipUpdateVersion: null,
  minimizeToTrayOnClose: true,
  customSpongeMascotDataUrl: null,
  customCrabMascotDataUrl: null,
  soundEffects: false,
  uiMode: 'full',
  autoRefreshSubscriptionHours: 0,
  autoBackupEnabled: false,
  customTheme: null,
};

function createPreviewBridge(): SpongeTunBridge {
  let state: AppSnapshot = {
    connectionState: 'disconnected',
    connectionMode: 'auto',
    activeServerId: null,
    selectedServerId: 'srv-de-1',
    hasSubscriptionUrl: false,
    maskedSubscriptionUrl: '',
    subscriptionProfiles: [],
    servers: [
      {
        id: 'srv-de-1',
        remark: '🇩🇪 Frankfurt Reality VIP',
        protocol: 'vless',
        countryCode: 'DE',
        countryNameFa: 'آلمان',
        countryNameEn: 'Germany',
        network: 'tcp',
        security: 'reality',
        isPinned: true,
        latencyMs: 68,
        healthy: true,
        lastCheckedAt: Date.now(),
        consecutiveFailures: 0,
      },
      {
        id: 'srv-tr-1',
        remark: '🇹🇷 Istanbul WS Fast',
        protocol: 'vless',
        countryCode: 'TR',
        countryNameFa: 'ترکیه',
        countryNameEn: 'Turkey',
        network: 'ws',
        security: 'tls',
        isPinned: false,
        latencyMs: 54,
        healthy: true,
        lastCheckedAt: Date.now(),
        consecutiveFailures: 0,
      },
      {
        id: 'srv-nl-1',
        remark: '🇳🇱 Amsterdam gRPC',
        protocol: 'vless',
        countryCode: 'NL',
        countryNameFa: 'هلند',
        countryNameEn: 'Netherlands',
        network: 'grpc',
        security: 'reality',
        isPinned: false,
        latencyMs: 92,
        healthy: true,
        lastCheckedAt: Date.now(),
        consecutiveFailures: 0,
      },
      {
        id: 'srv-fi-1',
        remark: '🇫🇮 Helsinki Node 01',
        protocol: 'vless',
        countryCode: 'FI',
        countryNameFa: 'فنلاند',
        countryNameEn: 'Finland',
        network: 'tcp',
        security: 'reality',
        isPinned: false,
        latencyMs: 112,
        healthy: true,
        lastCheckedAt: Date.now(),
        consecutiveFailures: 0,
      },
    ],
    userInfo: {
      uploadBytes: 12 * 1024 ** 3,
      downloadBytes: 72 * 1024 ** 3,
      totalBytes: 100 * 1024 ** 3,
      expireTimestampSec: Math.floor(Date.now() / 1000) + 2 * 86400,
      profileTitle: 'Bikini Bottom VIP',
      updatedAt: Date.now(),
    },
    quotaAlert: {
      shouldAlert: true,
      percentUsed: 84,
      daysRemaining: 2,
      isExpired: false,
      isOver80Percent: true,
      isExpiringSoon: true,
      usedBytes: 84 * 1024 ** 3,
      totalBytes: 100 * 1024 ** 3,
    },
    traffic: {
      uploadBps: 0,
      downloadBps: 0,
      peakUploadBps: 0,
      peakDownloadBps: 0,
      sessionUploadBytes: 0,
      sessionDownloadBytes: 0,
      history: [],
    },
    settings: { ...DEFAULT_PREVIEW_SETTINGS },
    updateStatus: {
      stage: 'up-to-date',
      currentVersion: '1.4.0',
      releaseUrl: 'https://github.com/Manixpcshot/Sponge-Bob-TUN/releases',
    },
    errorMessage: null,
    xrayAvailable: true,
    xrayVersion: 'v26.11.9',
    connectedSince: null,
  };

  const listeners = new Set<(s: AppSnapshot) => void>();
  const toastListeners = new Set<(t: AppToast) => void>();
  let simTimer: number | null = null;
  let previewLogs: SafeLogEntry[] = [
    { ts: Date.now() - 3000, level: 'info', message: 'Sponge bob tun initialized securely (preview mode)' },
    { ts: Date.now() - 1500, level: 'info', message: 'Encrypted vault ready; 4 VLESS servers preloaded' },
  ];
  let previewProgress: ProgressData = {
    bestJellyScore: 260,
    totalJellyCatches: 47,
    achievements: ['first-connect', 'jelly-10'],
    missionsDate: new Date().toISOString().slice(0, 10),
    missionsDone: ['visit-world'],
    trafficHistory: [],
    speedHistory: [
      { at: Date.now() - 3600_000, mbps: 84.6 },
      { at: Date.now() - 7200_000, mbps: 71.2 },
    ],
    lastBackupAt: 0,
  };

  const appendLog = (level: SafeLogEntry['level'], message: string) => {
    previewLogs = [...previewLogs.slice(-199), { ts: Date.now(), level, message }];
  };

  const emit = () => listeners.forEach((cb) => cb({ ...state }));

  return {
    getSnapshot: async () => state,
    getSubscriptionUrl: async () => '',
    updateSubscription: async (url): Promise<SubscriptionImportResult> => {
      if (!url) return { ok: true, serverCount: state.servers.length };
      state = { ...state, hasSubscriptionUrl: true, maskedSubscriptionUrl: 'https://••••••••••/••••' };
      appendLog('info', `Subscription updated (${state.servers.length} VLESS node(s))`);
      emit();
      return { ok: true, serverCount: state.servers.length };
    },
    importFileDialog: async () => ({ ok: false, canceled: true }),
    importRawPayload: async (base64OrText, isBase64Bytes) => {
      let raw = base64OrText.trim();
      if (isBase64Bytes) {
        try {
          const bin = atob(raw);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          raw = new TextDecoder().decode(bytes);
        } catch {
          raw = '';
        }
      }
      if (!/vless:\/\//i.test(raw)) {
        try {
          const decoded = atob(raw.replace(/\s+/g, ''));
          if (/vless:\/\//i.test(decoded)) raw = decoded;
        } catch {
          // ignore
        }
      }
      const lines = raw
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => /^vless:\/\//i.test(l));
      if (lines.length === 0) {
        return { ok: false, error: 'No valid VLESS configurations were found.' };
      }
      const parsed = lines.map((line, idx) => {
        const hashIdx = line.indexOf('#');
        let remark = `Imported Node ${idx + 1}`;
        if (hashIdx >= 0) {
          try {
            remark = decodeURIComponent(line.slice(hashIdx + 1)).trim() || remark;
          } catch {
            remark = line.slice(hashIdx + 1).trim() || remark;
          }
        }
        return {
          id: `srv-pasted-${Date.now()}-${idx}`,
          remark,
          protocol: 'vless' as const,
          countryCode: 'UN',
          countryNameFa: 'سفارشی',
          countryNameEn: 'Custom',
          network: 'ws' as const,
          security: 'tls' as const,
          isPinned: false,
          latencyMs: 55 + idx * 14,
          healthy: true,
          lastCheckedAt: Date.now(),
          consecutiveFailures: 0,
        };
      });
      state = {
        ...state,
        servers: parsed,
        selectedServerId: parsed[0]?.id ?? null,
      };
      appendLog('info', `Imported ${parsed.length} VLESS node(s)`);
      emit();
      return { ok: true, serverCount: parsed.length };
    },
    exportNpvsDialog: async () => ({ ok: false, canceled: true }),
    clearSubscription: async () => {
      state = { ...state, hasSubscriptionUrl: false, maskedSubscriptionUrl: '', servers: [] };
      appendLog('warn', 'Subscription data cleared from encrypted vault');
      emit();
      return state;
    },
    selectServer: async (serverId, mode) => {
      state = {
        ...state,
        selectedServerId: serverId ?? state.selectedServerId,
        connectionMode: mode ?? state.connectionMode,
      };
      emit();
      return state;
    },
    togglePinServer: async (serverId) => {
      state = {
        ...state,
        servers: state.servers.map((s) => (s.id === serverId ? { ...s, isPinned: !s.isPinned } : s)),
      };
      emit();
      return state;
    },
    probeLatencies: async () => {
      state = {
        ...state,
        servers: state.servers.map((s, idx) => ({
          ...s,
          latencyMs: Math.max(28, Math.round(42 + idx * 17 + (Math.random() * 24 - 12))),
          healthy: true,
          lastCheckedAt: Date.now(),
        })),
      };
      appendLog('info', `Probed latency for ${state.servers.length} server(s)`);
      emit();
    },
    connect: async (mode?: ConnectionMode, serverId?: string) => {
      if (simTimer) window.clearInterval(simTimer);
      const targetId = serverId || state.selectedServerId || state.servers[0]?.id || null;
      const targetName = state.servers.find((s) => s.id === targetId)?.remark ?? 'Auto';
      state = {
        ...state,
        connectionMode: mode ?? state.connectionMode,
        connectionState: 'connected',
        activeServerId: targetId,
        connectedSince: Date.now(),
      };
      appendLog('info', `Xray tunnel connected (${targetName}) on SOCKS5 :${state.settings.socksPort} / HTTP :${state.settings.httpPort}`);
      simTimer = window.setInterval(() => {
        const down = Math.round(350_000 + Math.random() * 1_600_000);
        const up = Math.round(70_000 + Math.random() * 320_000);
        state = {
          ...state,
          traffic: {
            uploadBps: up,
            downloadBps: down,
            peakUploadBps: Math.max(state.traffic.peakUploadBps, up),
            peakDownloadBps: Math.max(state.traffic.peakDownloadBps, down),
            sessionUploadBytes: state.traffic.sessionUploadBytes + up,
            sessionDownloadBytes: state.traffic.sessionDownloadBytes + down,
            history: [...state.traffic.history, { ts: Date.now(), uploadBps: up, downloadBps: down }].slice(-60),
          },
        };
        emit();
      }, 1000);
      emit();
      return { ok: true };
    },
    disconnect: async () => {
      if (simTimer) window.clearInterval(simTimer);
      state = {
        ...state,
        connectionState: 'disconnected',
        activeServerId: null,
        connectedSince: null,
        traffic: { ...state.traffic, uploadBps: 0, downloadBps: 0 },
      };
      appendLog('info', 'Tunnel disconnected cleanly; system proxy restored');
      emit();
    },
    updateSettings: async (patch) => {
      state = {
        ...state,
        settings: { ...state.settings, ...patch },
        connectionMode:
          patch.autoBestServer !== undefined ? (patch.autoBestServer ? 'auto' : 'manual') : state.connectionMode,
      };
      emit();
      return state;
    },
    pickMascotImage: async () => ({ ok: false }),
    getLogs: async (): Promise<SafeLogEntry[]> => [...previewLogs],
    clearLogs: async () => {
      previewLogs = [];
    },

    getProgress: async () => ({ ...previewProgress }),
    saveProgress: async (progress) => {
      previewProgress = {
        ...progress,
        trafficHistory: previewProgress.trafficHistory,
        lastBackupAt: previewProgress.lastBackupAt,
      };
    },
    speedTest: async () => {
      if (state.connectionState !== 'connected') {
        return { ok: false, error: 'برای تست سرعت، ابتدا اتصال را برقرار کنید.' };
      }
      await new Promise((r) => setTimeout(r, 1200));
      return { ok: true, mbps: 84.6 };
    },
    getShareLink: async (serverId) => {
      const srv = state.servers.find((s) => s.id === serverId);
      if (!srv) return { ok: false, error: 'No servers available.' };
      return {
        ok: true,
        uri: `vless://00000000-0000-0000-0000-000000000000@${srv.countryCode.toLowerCase()}.preview.local:443?security=reality&type=tcp#${encodeURIComponent(srv.remark)}`,
      };
    },
    runDiagnostics: async (): Promise<DiagnosticsReport> => ({
      generatedAt: Date.now(),
      appVersion: 'preview',
      xrayAvailable: state.xrayAvailable,
      xrayVersion: state.xrayVersion,
      connectionState: state.connectionState,
      connectionMode: state.connectionMode,
      activeServerRemark:
        state.servers.find((s) => s.id === state.activeServerId)?.remark ?? null,
      socksPort: state.settings.socksPort,
      httpPort: state.settings.httpPort,
      systemProxyEnabled: state.settings.enableSystemProxy,
      serverCount: state.servers.length,
      healthyCount: state.servers.filter((s) => s.healthy).length,
      bestLatencyMs: 54,
      recentErrors: [],
    }),
    addSubscriptionProfile: async (name, url) => {
      state = {
        ...state,
        subscriptionProfiles: [
          ...state.subscriptionProfiles,
          {
            id: `prof-${Date.now()}`,
            name: name.trim() || 'Profile',
            maskedUrl: url.slice(0, 12) + '…',
            updatedAt: Date.now(),
            active: true,
          },
        ],
      };
      emit();
      return { ok: true, serverCount: 3 };
    },
    activateSubscriptionProfile: async (profileId) => {
      state = {
        ...state,
        subscriptionProfiles: state.subscriptionProfiles.map((p) => ({
          ...p,
          active: p.id === profileId,
        })),
      };
      emit();
      return { ok: true, serverCount: state.servers.length };
    },
    removeSubscriptionProfile: async (profileId) => {
      state = {
        ...state,
        subscriptionProfiles: state.subscriptionProfiles.filter((p) => p.id !== profileId),
      };
      emit();
      return state;
    },
    checkUpdates: async (): Promise<UpdateStatus> => state.updateStatus,
    installUpdate: async () => {},
    openGithubRepo: async () => {
      window.open('https://github.com/Manixpcshot/Sponge-Bob-TUN', '_blank');
    },
    windowMinimize: async () => {},
    windowToggleMaximize: async (): Promise<WindowControlsState> => ({ isMaximized: false, isFullScreen: false }),
    windowToggleFullscreen: async (): Promise<WindowControlsState> => ({ isMaximized: false, isFullScreen: false }),
    windowClose: async () => {},
    windowGetState: async (): Promise<WindowControlsState> => ({ isMaximized: false, isFullScreen: false }),
    onSnapshot: (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    onToast: (cb) => {
      toastListeners.add(cb);
      return () => toastListeners.delete(cb);
    },
    onWindowState: () => () => {},
  };
}

let cachedBridge: SpongeTunBridge | null = null;

export function getSpongeBridge(): SpongeTunBridge {
  if (typeof window !== 'undefined') {
    if (window.spongeTun) return window.spongeTun;
    if ('__TAURI_INTERNALS__' in window) {
      if (!cachedBridge) cachedBridge = createTauriBridge();
      return cachedBridge;
    }
  }
  if (!cachedBridge) cachedBridge = createPreviewBridge();
  return cachedBridge;
}
