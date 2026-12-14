import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type {
  AppSettings,
  AppSnapshot,
  AppToast,
  SafeLogEntry,
  WindowControlsState,
} from '../electron/types';
import { getSpongeBridge } from './bridge';
import { isDayTheme } from './theme';
import { BandwidthChart } from './components/BandwidthChart';
import { BikiniBottomWorld } from './components/BikiniBottomWorld';
import { BubbleBackground } from './components/BubbleBackground';
import { ConnectionHero } from './components/ConnectionHero';
import { ConsolePanel } from './components/ConsolePanel';
import { PasswordModal } from './components/PasswordModal';
import { QuotaCard } from './components/QuotaCard';
import { ServerList } from './components/ServerList';
import { SettingsPanel } from './components/SettingsPanel';
import { ProgressPanel } from './components/ProgressPanel';
const QrModal = React.lazy(() => import('./components/QrModal'));
import { SpeedTestCard } from './components/SpeedTestCard';
import { DiagnosticsPanel } from './components/DiagnosticsPanel';
import { OnboardingTour } from './components/OnboardingTour';
import { SimpleMode } from './components/SimpleMode';
import { MiniBar } from './components/MiniBar';
import { FriendMascots } from './components/Mascots';
import { CommandPalette, type PaletteGroup } from './components/CommandPalette';
import { UpdateModal } from './components/UpdateModal';
import { StatusBar } from './components/StatusBar';
import { fireConfetti } from './confetti';
import {
  Gauge,
  Globe,
  LayoutGrid,
  Languages,
  Map,
  Minimize2,
  Moon,
  Power,
  Server,
  Settings,
  Stethoscope,
  Sun,
  Terminal,
  Volume2,
} from 'lucide-react';
import {
  defaultProgress,
  completeMission,
  earnAchievements,
  achievementForSignal,
  recordSpeedTest,
} from './progress';
import { setSoundEnabled, playBubble, playChime, playWhoosh } from './sounds';
import type { CustomThemeColors, ProgressData } from '../electron/types';
import { type AppSection, SideNav } from './components/SideNav';
import { SubscriptionBar } from './components/SubscriptionBar';
import { TitleBar } from './components/TitleBar';
import { ToastStack } from './components/ToastStack';
import { getTranslations } from './i18n';

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

const bridge = getSpongeBridge();

export function App() {
  const [snapshot, setSnapshot] = useState<AppSnapshot | null>(null);
  const [windowState, setWindowState] = useState<WindowControlsState>({
    isMaximized: false,
    isFullScreen: false,
  });
  const [toasts, setToasts] = useState<AppToast[]>([]);
  const [isUpdatingSub, setIsUpdatingSub] = useState(false);
  const [activeSection, setActiveSection] = useState<AppSection>('connection');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [logs, setLogs] = useState<SafeLogEntry[]>([]);
  const [dragActive, setDragActive] = useState(false);
  const [progress, setProgress] = useState<ProgressData | null>(null);
  const [showTour, setShowTour] = useState(false);
  const [miniBarActive, setMiniBarActive] = useState(
    () => window.localStorage.getItem('sbt_mini_bar') === '1',
  );
  const [qrShare, setQrShare] = useState<{ uri: string; serverName: string } | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [updateDismissedFor, setUpdateDismissedFor] = useState<string | null>(null);
  const prevConnectedRef = useRef(false);
  const tourCheckedRef = useRef(false);

  // Password modal state for encrypted .npvs / subscriptions / exports
  const [passwordModal, setPasswordModal] = useState<{
    open: boolean;
    mode: 'unlock' | 'export';
    wrongPassword: boolean;
    pendingAction:
      | { type: 'url'; url?: string }
      | { type: 'file-dialog' }
      | { type: 'drop'; base64Bytes: string }
      | { type: 'export' }
      | null;
  }>({
    open: false,
    mode: 'unlock',
    wrongPassword: false,
    pendingAction: null,
  });

  const pushToast = useCallback((toast: AppToast) => {
    setToasts((prev) => [...prev.slice(-3), toast]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== toast.id));
    }, 6000);
  }, []);

  const refreshLogs = useCallback(async () => {
    const entries = await bridge.getLogs();
    setLogs(entries);
  }, []);

  useEffect(() => {
    void bridge.getSnapshot().then(setSnapshot);
    void bridge.windowGetState().then(setWindowState);
    void refreshLogs();

    const unsubSnap = bridge.onSnapshot(setSnapshot);
    const unsubToast = bridge.onToast(pushToast);
    const unsubWin = bridge.onWindowState(setWindowState);

    return () => {
      unsubSnap();
      unsubToast();
      unsubWin();
    };
  }, [pushToast, refreshLogs]);

  // Live poll console logs while Console section is active (and refresh on state changes)
  useEffect(() => {
    void refreshLogs();
    if (activeSection !== 'console') return;
    const timer = setInterval(() => {
      void refreshLogs();
    }, 1500);
    return () => clearInterval(timer);
  }, [activeSection, snapshot?.connectionState, snapshot?.activeServerId, refreshLogs]);

  // Sync HTML dir/lang & CSS data-theme attribute whenever settings change
  useEffect(() => {
    if (!snapshot) return;
    const lang = snapshot.settings.language;
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
    document.documentElement.setAttribute('data-theme', snapshot.settings.theme);
  }, [snapshot?.settings.language, snapshot?.settings.theme]);

  if (!snapshot) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-[#07070d] text-yellow-400 font-bold">
        Sponge bob tun...
      </div>
    );
  }

  const { settings } = snapshot;
  const isFa = settings.language === 'fa';
  const t = getTranslations(settings.language);

  const activeServer =
    snapshot.servers.find((s) => s.id === snapshot.activeServerId) ?? null;
  const selectedServer =
    snapshot.servers.find((s) => s.id === snapshot.selectedServerId) ?? null;

  const logErrorCount = logs.filter((entry) => entry.level === 'error').length;

  const handleUpdateSubscription = async (url?: string, password?: string) => {
    setIsUpdatingSub(true);
    try {
      const res = await bridge.updateSubscription(url, password);
      if (res.needsPassword || res.invalidPassword) {
        setPasswordModal({
          open: true,
          mode: 'unlock',
          wrongPassword: Boolean(res.invalidPassword),
          pendingAction: { type: 'url', url },
        });
        return;
      }
      if (res.ok) {
        setPasswordModal((p) => ({ ...p, open: false, pendingAction: null }));
        pushToast({
          id: `${Date.now()}-sub`,
          level: 'success',
          title: isFa ? 'اشتراک به‌روز شد' : 'Subscription Updated',
          message: isFa
            ? `${res.serverCount ?? 0} سرور VLESS با موفقیت بارگذاری شد.`
            : `Loaded ${res.serverCount ?? 0} VLESS server(s).`,
        });
      } else if (res.error) {
        pushToast({
          id: `${Date.now()}-suberr`,
          level: 'error',
          title: t.connection.error,
          message: res.error,
        });
      }
    } finally {
      setIsUpdatingSub(false);
    }
  };

  const handleImportFile = async (password?: string) => {
    const res = await bridge.importFileDialog(password);
    if (res.canceled) return;
    if (res.needsPassword || res.invalidPassword) {
      setPasswordModal({
        open: true,
        mode: 'unlock',
        wrongPassword: Boolean(res.invalidPassword),
        pendingAction: { type: 'file-dialog' },
      });
      return;
    }
    if (res.ok) {
      setPasswordModal((p) => ({ ...p, open: false, pendingAction: null }));
      pushToast({
        id: `${Date.now()}-imp`,
        level: 'success',
        title: isFa ? 'فایل با موفقیت وارد شد' : 'File Imported',
        message: isFa
          ? `${res.serverCount ?? 0} سرور VLESS اضافه شد.`
          : `Imported ${res.serverCount ?? 0} VLESS server(s).`,
      });
    } else if (res.error) {
      pushToast({
        id: `${Date.now()}-imperr`,
        level: 'error',
        title: t.connection.error,
        message: res.error,
      });
    }
  };

  const handlePasteRawText = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    if (/^https?:\/\//i.test(trimmed)) {
      await handleUpdateSubscription(trimmed);
      return;
    }
    const res = await bridge.importRawPayload(trimmed, false);
    if (res.needsPassword || res.invalidPassword) {
      setPasswordModal({
        open: true,
        mode: 'unlock',
        wrongPassword: Boolean(res.invalidPassword),
        pendingAction: { type: 'drop', base64Bytes: utf8ToBase64(trimmed) },
      });
      return;
    }
    if (res.ok) {
      pushToast({
        id: `${Date.now()}-paste`,
        level: 'success',
        title: isFa ? 'کانفیگ اضافه شد' : 'Config Imported',
        message: isFa
          ? `${res.serverCount ?? 0} سرور VLESS بارگذاری شد.`
          : `Loaded ${res.serverCount ?? 0} VLESS server(s).`,
      });
    } else if (res.error) {
      pushToast({
        id: `${Date.now()}-pasteerr`,
        level: 'error',
        title: t.connection.error,
        message: res.error,
      });
    }
  };

  const handleDropFile = async (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;

    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const base64Bytes = btoa(binary);

    const res = await bridge.importRawPayload(base64Bytes, true);
    if (res.needsPassword || res.invalidPassword) {
      setPasswordModal({
        open: true,
        mode: 'unlock',
        wrongPassword: Boolean(res.invalidPassword),
        pendingAction: { type: 'drop', base64Bytes },
      });
      return;
    }
    if (res.ok) {
      setActiveSection('configs');
      pushToast({
        id: `${Date.now()}-drop`,
        level: 'success',
        title: isFa ? 'فایل دریافت شد' : 'Config Imported',
        message: isFa
          ? `${res.serverCount ?? 0} سرور VLESS بارگذاری شد.`
          : `Loaded ${res.serverCount ?? 0} VLESS server(s).`,
      });
    } else if (res.error) {
      pushToast({
        id: `${Date.now()}-droperr`,
        level: 'error',
        title: t.connection.error,
        message: res.error,
      });
    }
  };

  const handlePasswordConfirm = async (password: string) => {
    const action = passwordModal.pendingAction;
    if (!action) return;

    if (action.type === 'url') {
      await handleUpdateSubscription(action.url, password);
    } else if (action.type === 'file-dialog') {
      await handleImportFile(password);
    } else if (action.type === 'drop') {
      const res = await bridge.importRawPayload(action.base64Bytes, true, password);
      if (res.needsPassword || res.invalidPassword) {
        setPasswordModal((p) => ({ ...p, wrongPassword: Boolean(res.invalidPassword) }));
        return;
      }
      if (res.ok) {
        setPasswordModal((p) => ({ ...p, open: false, pendingAction: null }));
        setActiveSection('configs');
        pushToast({
          id: `${Date.now()}-dropok`,
          level: 'success',
          title: isFa ? 'رمزگشایی موفق' : 'Decrypted Successfully',
          message: isFa
            ? `${res.serverCount ?? 0} سرور اضافه شد.`
            : `Imported ${res.serverCount ?? 0} server(s).`,
        });
      } else if (res.error) {
        setPasswordModal((p) => ({ ...p, open: false, pendingAction: null }));
        pushToast({
          id: `${Date.now()}-dropfail`,
          level: 'error',
          title: t.connection.error,
          message: res.error,
        });
      }
    } else if (action.type === 'export') {
      setPasswordModal((p) => ({ ...p, open: false, pendingAction: null }));
      const out = await bridge.exportNpvsDialog(password || undefined);
      if (out.ok) {
        pushToast({
          id: `${Date.now()}-exp`,
          level: 'success',
          title: isFa ? 'فایل .npvs ذخیره شد' : '.npvs Saved',
          message: isFa
            ? 'کانفیگ‌ها با موفقیت ذخیره شدند.'
            : 'Servers exported cleanly.',
        });
      } else if (!out.canceled) {
        pushToast({
          id: `${Date.now()}-expfail`,
          level: 'error',
          title: t.connection.error,
          message: isFa
            ? 'ذخیره فایل .npvs ناموفق بود.'
            : 'Could not save the .npvs file.',
        });
      }
    }
  };

  // ---- Progress: load, persist, awards ----
  useEffect(() => {
    let mounted = true;
    void bridge.getProgress().then((p) => {
      if (mounted) {
        setProgress(p);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!progress) return;
    void bridge.saveProgress(progress);
  }, [progress]);

  const recordEvent = (
    type:
      | 'connect'
      | 'jelly'
      | 'theme'
      | 'world'
      | 'ping'
      | 'speed'
      | 'diagnostics'
      | 'serverCount'
      | 'history',
    extra?: number,
  ) => {
    setProgress((prev) => {
      const base = prev ?? defaultProgress();
      const missionMap: Record<string, string | null> = {
        connect: 'connect-today',
        ping: 'ping-servers',
        jelly: 'catch-5-jelly',
        world: 'visit-world',
        theme: 'try-theme',
        speed: null,
        diagnostics: null,
        serverCount: null,
        history: null,
      };
      const missionId = missionMap[type];
      let next = missionId ? completeMission(base, missionId) : base;
      if (type === 'speed' && (extra ?? 0) > 0) {
        next = recordSpeedTest(next, extra ?? 0, Date.now());
      }

      // build achievement signals
      const ids: string[] = [];
      if (type === 'connect') ids.push(...achievementForSignal({ type: 'connect' }));
      if (type === 'jelly') {
        const total = (next.totalJellyCatches ?? 0) + 1;
        next = {
          ...next,
          totalJellyCatches: total,
          bestJellyScore: Math.max(next.bestJellyScore ?? 0, extra ?? 0),
        };
        ids.push(...achievementForSignal({ type: 'jelly', total }));
      }
      if (type === 'speed') ids.push(...achievementForSignal({ type: 'speed', mbps: extra ?? 0 }));
      if (type === 'diagnostics') ids.push(...achievementForSignal({ type: 'diagnostics' }));
      if (type === 'serverCount') ids.push(...achievementForSignal({ type: 'servers', count: extra ?? 0 }));
      if (type === 'history') ids.push(...achievementForSignal({ type: 'traffic-days', days: extra ?? 0 }));
      if (type === 'ping' && snapshot) {
        const under100 = snapshot.servers.filter((s) => s.latencyMs !== null && s.latencyMs < 100).length;
        ids.push(...achievementForSignal({ type: 'ping', under100 }));
      }
      if (type === 'theme') {
        const count = Number(window.localStorage.getItem('sbt_theme_count') ?? '0') + 1;
        window.localStorage.setItem('sbt_theme_count', String(count));
        ids.push(...achievementForSignal({ type: 'themes-tried', count }));
      }

      const newIds = Array.from(new Set(ids)).filter((id) => !next.achievements.includes(id));
      if (newIds.length > 0) {
        const medals = t.progress.medals as Record<string, string>;
        fireConfetti();
        for (const id of newIds) {
          playChime();
          pushToast({
            id: `${Date.now()}-ach-${id}`,
            level: 'success',
            title: t.progress.medalsTitle,
            message: medals[id] ?? id,
          });
        }
        return earnAchievements(next, newIds);
      }
      return next;
    });
  };

  // sounds toggle
  useEffect(() => {
    if (snapshot) {
      setSoundEnabled(Boolean(settings.soundEffects));
    }
  }, [snapshot, settings.soundEffects]);

  // custom theme CSS variables
  useEffect(() => {
    const root = document.documentElement;
    const entries: Array<[string, keyof CustomThemeColors]> = [
      ['--bg-app', 'bgApp'],
      ['--bg-surface', 'bgSurface'],
      ['--bg-elevated', 'bgElevated'],
      ['--text-primary', 'textPrimary'],
      ['--accent-yellow', 'accentYellow'],
      ['--accent-purple', 'accentPurple'],
      ['--accent-cyan', 'accentCyan'],
    ];
    if (settings.theme === 'custom' && settings.customTheme) {
      for (const [cssVar, key] of entries) {
        root.style.setProperty(cssVar, settings.customTheme[key]);
      }
    } else {
      for (const [cssVar] of entries) {
        root.style.removeProperty(cssVar);
      }
    }
  }, [settings.theme, settings.customTheme]);

  // connection state: sounds + progress
  useEffect(() => {
    const connected = snapshot?.connectionState === 'connected';
    if (connected && !prevConnectedRef.current) {
      recordEvent('connect');
      if (settings.soundEffects) playChime();
    }
    if (!connected && prevConnectedRef.current && settings.soundEffects) {
      playWhoosh();
    }
    prevConnectedRef.current = connected;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [snapshot?.connectionState]);

  // first-run tour
  useEffect(() => {
    if (snapshot && !tourCheckedRef.current) {
      tourCheckedRef.current = true;
      if (window.localStorage.getItem('sbt_tour_done') !== '1') {
        setShowTour(true);
      }
    }
  }, [snapshot]);

  // ---- Update prompt: surface the modal when an update is ready to install ----
  useEffect(() => {
    const st = snapshot?.updateStatus;
    if (!st) return;
    if (st.stage === 'downloaded' && st.latestVersion) {
      if (
        st.latestVersion !== updateDismissedFor &&
        st.latestVersion !== (settings.skipUpdateVersion ?? '')
      ) {
        setUpdateModalOpen(true);
      }
    }
  }, [snapshot?.updateStatus, updateDismissedFor, settings.skipUpdateVersion]);

  // ---- Global keyboard shortcuts ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && snapshot) {
        e.preventDefault();
        void (snapshot.connectionState === 'connected'
          ? bridge.disconnect()
          : bridge.connect());
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [snapshot]);

  const handleUpdateSettings = async (patch: Partial<AppSettings>) => {
    if (patch.theme && patch.theme !== settings.theme) {
      recordEvent('theme');
    }
    const next = await bridge.updateSettings(patch);
    setSnapshot(next);
  };

  // ---- Command palette actions (Ctrl+K) ----
  const paletteGroups: PaletteGroup[] = [
    {
      label: t.palette.actions,
      commands: [
        {
          id: 'toggle-connection',
          label: snapshot.connectionState === 'connected' ? t.palette.disconnect : t.palette.connect,
          section: 'actions',
          icon: Power,
          onRun: () => {
            void (snapshot.connectionState === 'connected'
              ? bridge.disconnect()
              : bridge.connect());
          },
        },
        {
          id: 'goto-connection',
          label: t.palette.gotoConnection,
          section: 'actions',
          icon: Globe,
          onRun: () => setActiveSection('connection'),
        },
        {
          id: 'goto-configs',
          label: t.palette.gotoConfigs,
          section: 'actions',
          icon: Server,
          onRun: () => setActiveSection('configs'),
        },
        {
          id: 'goto-console',
          label: t.palette.gotoConsole,
          section: 'actions',
          icon: Terminal,
          onRun: () => setActiveSection('console'),
        },
        {
          id: 'goto-world',
          label: t.palette.gotoWorld,
          section: 'actions',
          icon: Map,
          onRun: () => setActiveSection('bikinibottom'),
        },
        {
          id: 'goto-settings',
          label: t.palette.gotoSettings,
          section: 'actions',
          icon: Settings,
          onRun: () => setActiveSection('settings'),
        },
        {
          id: 'toggle-theme',
          label: t.palette.toggleTheme,
          section: 'actions',
          icon: isDayTheme(settings.theme) ? Moon : Sun,
          onRun: () =>
            void handleUpdateSettings({
              theme: isDayTheme(settings.theme) ? 'obsidian' : 'bikinibottom',
            }),
        },
        {
          id: 'toggle-language',
          label: t.palette.toggleLanguage,
          section: 'actions',
          icon: Languages,
          onRun: () =>
            void handleUpdateSettings({
              language: settings.language === 'fa' ? 'en' : 'fa',
            }),
        },
        {
          id: 'toggle-sound',
          label: t.palette.toggleSound,
          section: 'actions',
          icon: Volume2,
          onRun: () => void handleUpdateSettings({ soundEffects: !settings.soundEffects }),
        },
        {
          id: 'toggle-simple',
          label: t.palette.toggleSimple,
          section: 'actions',
          icon: LayoutGrid,
          onRun: () =>
            void handleUpdateSettings({
              uiMode: settings.uiMode === 'simple' ? 'full' : 'simple',
            }),
        },
        {
          id: 'toggle-mini',
          label: t.palette.toggleMini,
          section: 'actions',
          icon: Minimize2,
          onRun: () =>
            setMiniBarActive((v) => {
              window.localStorage.setItem('sbt_mini_bar', v ? '0' : '1');
              return !v;
            }),
        },
        {
          id: 'run-speed',
          label: t.palette.speedTest,
          section: 'actions',
          icon: Gauge,
          onRun: () => {
            setActiveSection('connection');
            void bridge.speedTest().then((r) => {
              if (r.ok && (r.mbps ?? 0) > 0) {
                recordEvent('speed', r.mbps);
                pushToast({
                  id: `${Date.now()}-palspeed`,
                  level: 'success',
                  title: t.speed.title,
                  message: `${r.mbps?.toFixed(1)} Mbps`,
                });
              } else {
                pushToast({
                  id: `${Date.now()}-palspeedfail`,
                  level: 'error',
                  title: t.speed.title,
                  message: r.error ?? t.connection.error,
                });
              }
            });
          },
        },
        {
          id: 'run-diagnostics',
          label: t.palette.diagnostics,
          section: 'actions',
          icon: Stethoscope,
          onRun: () => setActiveSection('console'),
        },
        {
          id: 'test-ping',
          label: t.palette.testPing,
          section: 'actions',
          icon: Gauge,
          onRun: () => {
            setActiveSection('configs');
            void bridge.probeLatencies().then(async () => {
              setSnapshot(await bridge.getSnapshot());
            });
          },
        },
      ],
    },
    {
      label: t.palette.servers,
      commands: snapshot.servers.map((s) => ({
        id: `srv-${s.id}`,
        label: s.remark,
        hint: `${isFa ? s.countryNameFa : s.countryNameEn}${s.latencyMs != null ? ` · ${s.latencyMs}ms` : ''}`,
        section: 'servers',
        icon: Server,
        onRun: () => {
          setActiveSection('connection');
          void bridge.connect('manual', s.id);
        },
      })),
    },
  ];

  return (
    <div
      className="h-screen w-screen flex flex-col overflow-hidden relative"
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          setDragActive(false);
        }
      }}
      onDrop={(e) => void handleDropFile(e)}
    >
      <BubbleBackground theme={settings.theme} connectionState={snapshot.connectionState} />

      <TitleBar
        t={t}
        language={settings.language}
        theme={settings.theme}
        windowState={windowState}
        updateStatus={snapshot.updateStatus}
        onToggleTheme={() =>
          void handleUpdateSettings({
            theme: isDayTheme(settings.theme) ? 'obsidian' : 'bikinibottom',
          })
        }
        onToggleLanguage={() =>
          void handleUpdateSettings({
            language: settings.language === 'fa' ? 'en' : 'fa',
          })
        }
        onOpenSettings={() => setActiveSection('settings')}
        onOpenGithub={() => void bridge.openGithubRepo()}
        onInstallUpdate={() => void bridge.installUpdate()}
        onMinimize={() => void bridge.windowMinimize()}
        onToggleMaximize={() => void bridge.windowToggleMaximize().then(setWindowState)}
        onClose={() => void bridge.windowClose()}
      />

      {/* Drag & drop overlay */}
      {dragActive && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md border-4 border-dashed border-yellow-400 pointer-events-none">
          <div className="text-center space-y-2">
            <div className="text-2xl font-extrabold text-yellow-300">
              {t.subscription.importFileBtn}
            </div>
            <div className="text-sm text-purple-200">{t.subscription.dropHint}</div>
          </div>
        </div>
      )}

      {/* Workspace Body: Edge Sidebar + Active Section View */}
      <div className="relative z-10 flex-1 min-h-0 flex overflow-hidden">
        <SideNav
          t={t}
          isFa={isFa}
          activeSection={activeSection}
          collapsed={sidebarCollapsed}
          connectionState={snapshot.connectionState}
          serverCount={snapshot.servers.length}
          quotaAlert={snapshot.quotaAlert}
          traffic={snapshot.traffic}
          settings={settings}
          updateStatus={snapshot.updateStatus}
          xrayAvailable={snapshot.xrayAvailable}
          xrayVersion={snapshot.xrayVersion}
          logErrorCount={logErrorCount}
          onSelectSection={setActiveSection}
          onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        />

        <main className="flex-1 min-w-0 min-h-0 flex flex-col gap-3 p-4 overflow-hidden">
          {settings.uiMode === 'simple' ? (
            <SimpleMode
              t={t}
              snapshot={snapshot}
              onConnect={() => bridge.connect()}
              onDisconnect={() => bridge.disconnect()}
              onSelectServer={(id) => {
                void bridge.connect('manual', id);
              }}
              onExitSimple={() => {
                void handleUpdateSettings({ uiMode: 'full' });
              }}
            />
          ) : (
          <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={activeSection}
            className="flex-1 min-h-0 flex flex-col gap-3"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
          >
          {activeSection === 'connection' && (
            <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto">
              <ConnectionHero
                t={t}
                isFa={isFa}
                connectionState={snapshot.connectionState}
                connectionMode={snapshot.connectionMode}
                activeServer={activeServer}
                selectedServer={selectedServer}
                hasServers={snapshot.servers.length > 0}
                settings={settings}
                connectedSince={snapshot.connectedSince}
                traffic={snapshot.traffic}
                errorMessage={snapshot.errorMessage}
                xrayAvailable={snapshot.xrayAvailable}
                onConnect={async () => {
                  await bridge.connect();
                }}
                onDisconnect={async () => {
                  await bridge.disconnect();
                }}
                onGoToConfigs={() => setActiveSection('configs')}
                onOpenWorld={() => setActiveSection('bikinibottom')}
              />

              <BandwidthChart
                t={t}
                isFa={isFa}
                traffic={snapshot.traffic}
                connectionState={snapshot.connectionState}
              />

              <FriendMascots connectionState={snapshot.connectionState} />

              <SpeedTestCard
                t={t}
                connected={snapshot.connectionState === 'connected'}
                history={progress?.speedHistory ?? []}
                onRun={async () => {
                  const result = await bridge.speedTest();
                  if (result.ok && (result.mbps ?? 0) > 0) {
                    recordEvent('speed', result.mbps);
                  }
                  return result;
                }}
              />
            </div>
          )}

          {activeSection === 'configs' && (
            <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-hidden">
              <SubscriptionBar
                t={t}
                hasSubscriptionUrl={snapshot.hasSubscriptionUrl}
                maskedSubscriptionUrl={snapshot.maskedSubscriptionUrl}
                serverCount={snapshot.servers.length}
                isUpdating={isUpdatingSub}
                profiles={snapshot.subscriptionProfiles ?? []}
                onUpdateSubscription={(url) => handleUpdateSubscription(url)}
                onRevealUrl={() => bridge.getSubscriptionUrl()}
                onImportFile={() => handleImportFile()}
                onPasteRawText={handlePasteRawText}
                onExportNpvs={() =>
                  setPasswordModal({
                    open: true,
                    mode: 'export',
                    wrongPassword: false,
                    pendingAction: { type: 'export' },
                  })
                }
                onClear={async () => {
                  await bridge.disconnect();
                  const next = await bridge.clearSubscription();
                  setSnapshot(next);
                }}
                onAddProfile={async (name, url) => {
                  await bridge.addSubscriptionProfile(name, url);
                  setSnapshot(await bridge.getSnapshot());
                }}
                onActivateProfile={async (id) => {
                  await bridge.activateSubscriptionProfile(id);
                  setSnapshot(await bridge.getSnapshot());
                  pushToast({
                    id: `${Date.now()}-prof`,
                    level: 'success',
                    title: isFa ? 'پروفایل فعال شد' : 'Profile Activated',
                    message: isFa ? 'اشتراک پروفایل جایگزین شد.' : 'Subscription profile switched.',
                  });
                }}
                onRemoveProfile={async (id) => {
                  const next = await bridge.removeSubscriptionProfile(id);
                  setSnapshot(next);
                }}
              />

              <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12 gap-3 overflow-y-auto md:overflow-hidden">
                <div className="md:col-span-5 lg:col-span-4 flex flex-col gap-3 min-h-0 md:overflow-y-auto">
                  <QuotaCard
                    t={t}
                    isFa={isFa}
                    userInfo={snapshot.userInfo}
                    quotaAlert={snapshot.quotaAlert}
                    settings={settings}
                  />

                  <div
                    className="rounded-2xl p-4 border backdrop-blur-xl space-y-2.5"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      boxShadow: 'var(--card-shadow)',
                    }}
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <div
                        className="rounded-xl px-3 py-2 border"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          {t.servers.healthyCountLabel}
                        </div>
                        <div className="text-base font-mono font-extrabold text-emerald-400">
                          {snapshot.servers.filter((s) => s.healthy).length} / {snapshot.servers.length}
                        </div>
                      </div>

                      <div
                        className="rounded-xl px-3 py-2 border"
                        style={{
                          backgroundColor: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                          {t.servers.pinnedCountLabel}
                        </div>
                        <div
                          className="text-base font-mono font-extrabold"
                          style={{ color: 'var(--accent-yellow)' }}
                        >
                          {snapshot.servers.filter((s) => s.isPinned).length}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-7 lg:col-span-8 flex flex-col min-h-[280px] md:min-h-0">
                  <ServerList
                    t={t}
                    isFa={isFa}
                    servers={snapshot.servers}
                    connectionMode={snapshot.connectionMode}
                    connectionState={snapshot.connectionState}
                    activeServerId={snapshot.activeServerId}
                    selectedServerId={snapshot.selectedServerId}
                    onSelectAutoMode={async () => {
                      const next = await bridge.selectServer(null, 'auto');
                      setSnapshot(next);
                      if (snapshot.connectionState === 'connected') {
                        await bridge.connect('auto');
                      }
                    }}
                    onSelectServer={async (id) => {
                      const next = await bridge.selectServer(id, 'manual');
                      setSnapshot(next);
                    }}
                    onConnectServer={async (id) => {
                      await bridge.connect('manual', id);
                    }}
                    onTogglePin={async (id) => {
                      const next = await bridge.togglePinServer(id);
                      setSnapshot(next);
                    }}
                    onProbeLatencies={() => bridge.probeLatencies()}
                    onShareServer={async (id) => {
                      const server = snapshot.servers.find((s) => s.id === id);
                      const res = await bridge.getShareLink(id);
                      if (res.ok && res.uri) {
                        setQrShare({ uri: res.uri, serverName: server?.remark ?? 'Server' });
                      }
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          {activeSection === 'console' && (
            <ConsolePanel
              t={t}
              logs={logs}
              connectionState={snapshot.connectionState}
              xrayAvailable={snapshot.xrayAvailable}
              xrayVersion={snapshot.xrayVersion}
              settings={settings}
              onRefreshLogs={refreshLogs}
              onClearLogs={async () => {
                await bridge.clearLogs();
                setLogs([]);
              }}
            />
          )}

          {activeSection === 'console' && (
            <DiagnosticsPanel
              t={t}
              onRun={async () => {
                const report = await bridge.runDiagnostics();
                recordEvent('diagnostics');
                return report;
              }}
            />
          )}

          {activeSection === 'bikinibottom' && (
            <div className="flex-1 min-h-0 flex flex-col gap-3 overflow-y-auto">
              <ProgressPanel t={t} progress={progress ?? defaultProgress()} />
              <BikiniBottomWorld
                t={t}
              connectionState={snapshot.connectionState}
              servers={snapshot.servers}
              settings={settings}
              onUpdateSettings={handleUpdateSettings}
              onProbeLatencies={() => bridge.probeLatencies()}
              onNavigateSection={setActiveSection}
                onNotifyPreset={(msg) =>
                  pushToast({
                    id: `${Date.now()}-preset`,
                    level: 'success',
                    title: t.appName,
                    message: msg,
                  })
                }
                onJellyCaught={(score: number) => {
                  recordEvent('jelly', score);
                  if (settings.soundEffects) playBubble();
                }}
              />
            </div>
          )}

          {activeSection === 'settings' && (
            <SettingsPanel
              t={t}
              settings={settings}
              updateStatus={snapshot.updateStatus}
              onUpdateSettings={handleUpdateSettings}
              onPickMascot={async (target) => {
                const res = await bridge.pickMascotImage(target);
                if (res.ok) {
                  const next = await bridge.getSnapshot();
                  setSnapshot(next);
                }
              }}
              onCheckUpdates={async () => {
                await bridge.checkUpdates();
              }}
              onInstallUpdate={async () => {
                await bridge.installUpdate();
              }}
              onOpenGithubReleases={() => void bridge.openGithubRepo('releases')}
              miniBarActive={miniBarActive}
              onToggleMiniBar={() => {
                setMiniBarActive((v) => {
                  window.localStorage.setItem('sbt_mini_bar', v ? '0' : '1');
                  return !v;
                });
              }}
            />
          )}
          </motion.div>
          </AnimatePresence>
          )}
        </main>
      </div>

      <Suspense fallback={null}>
        {qrShare && (
          <QrModal
            t={t}
            uri={qrShare.uri}
            serverRemark={qrShare.serverName}
            onClose={() => setQrShare(null)}
          />
        )}
      </Suspense>

      <CommandPalette
        t={t}
        open={paletteOpen}
        groups={paletteGroups}
        onClose={() => setPaletteOpen(false)}
      />

      {showTour && (
        <OnboardingTour
          t={t}
          onDone={() => {
            window.localStorage.setItem('sbt_tour_done', '1');
            setShowTour(false);
          }}
        />
      )}

      {miniBarActive && snapshot && (
        <MiniBar
          t={t}
          snapshot={snapshot}
          onToggleConnect={() => {
            void (snapshot.connectionState === 'connected'
              ? bridge.disconnect()
              : bridge.connect());
          }}
          onExpand={() => setMiniBarActive(false)}
        />
      )}

      {settings.uiMode === 'full' && (
        <StatusBar
          t={t}
          snapshot={snapshot}
          onOpenPalette={() => setPaletteOpen(true)}
          onOpenUpdate={() => setUpdateModalOpen(true)}
        />
      )}

      {updateModalOpen && (
      <UpdateModal
        t={t}
        status={snapshot.updateStatus}
        onInstall={async () => {
          setUpdateModalOpen(false);
          await bridge.installUpdate();
        }}
        onSkipVersion={() => {
          const v = snapshot.updateStatus.latestVersion ?? null;
          setUpdateModalOpen(false);
          setUpdateDismissedFor(v);
          if (v) {
            void handleUpdateSettings({ skipUpdateVersion: v });
          }
        }}
        onLater={() => {
          setUpdateModalOpen(false);
          setUpdateDismissedFor(snapshot.updateStatus.latestVersion ?? null);
        }}
        onOpenReleases={() => void bridge.openGithubRepo('releases')}
      />
      )}

      <PasswordModal
        t={t}
        isOpen={passwordModal.open}
        mode={passwordModal.mode}
        wrongPassword={passwordModal.wrongPassword}
        onConfirm={handlePasswordConfirm}
        onCancel={() =>
          setPasswordModal((p) => ({ ...p, open: false, wrongPassword: false, pendingAction: null }))
        }
      />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((item) => item.id !== id))}
      />
    </div>
  );
}

export default App;
