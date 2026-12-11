import React, { useState } from 'react';
import { ClipboardCopy, Stethoscope } from 'lucide-react';
import type { DiagnosticsReport } from '../../electron/types';
import type { TranslationKeys } from '../i18n/fa';

interface DiagnosticsPanelProps {
  t: TranslationKeys;
  onRun: () => Promise<DiagnosticsReport>;
}

function reportToText(r: DiagnosticsReport): string {
  const lines = [
    `Sponge bob tun diagnostics @ ${new Date(r.generatedAt).toISOString()}`,
    `appVersion: ${r.appVersion}`,
    `xray: ${r.xrayAvailable ? 'ok' : 'missing'} ${r.xrayVersion ?? ''}`.trim(),
    `connection: ${r.connectionState} (${r.connectionMode})`,
    `activeServer: ${r.activeServerRemark ?? '-'}`,
    `socksPort: ${r.socksPort}  httpPort: ${r.httpPort}  systemProxy: ${r.systemProxyEnabled}`,
    `servers: ${r.serverCount} (healthy ${r.healthyCount})  bestLatency: ${r.bestLatencyMs ?? '-'}ms`,
    'recentErrors:',
    ...(r.recentErrors.length > 0 ? r.recentErrors.map((e) => `  - ${e}`) : ['  (none)']),
  ];
  return lines.join('\n');
}

export const DiagnosticsPanel: React.FC<DiagnosticsPanelProps> = ({ t, onRun }) => {
  const [report, setReport] = useState<DiagnosticsReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  return (
    <div
      className="rounded-2xl border p-4"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', boxShadow: 'var(--card-shadow)' }}
    >
      <div className="flex items-center gap-2 mb-1">
        <Stethoscope className="w-4 h-4" style={{ color: 'var(--accent-purple)' }} />
        <div className="font-extrabold text-sm" style={{ color: 'var(--text-primary)' }}>
          {t.diagnostics.title}
        </div>
      </div>
      <p className="text-[11px] mb-3" style={{ color: 'var(--text-muted)' }}>
        {t.diagnostics.desc}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setBusy(true);
            void onRun()
              .then(setReport)
              .finally(() => setBusy(false));
          }}
          className="px-4 py-2 rounded-xl text-xs font-extrabold cursor-pointer disabled:opacity-50"
          style={{ background: 'linear-gradient(135deg, var(--accent-purple), var(--accent-cyan))', color: '#0b0b12' }}
        >
          {busy ? t.diagnostics.running : t.diagnostics.run}
        </button>
        {report && (
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(reportToText(report)).then(() => {
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              });
            }}
            className="px-4 py-2 rounded-xl text-xs font-bold border cursor-pointer flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            <ClipboardCopy className="w-3.5 h-3.5" />
            {copied ? t.diagnostics.copied : t.diagnostics.copy}
          </button>
        )}
      </div>
      {report && (
        <pre
          className="mt-3 rounded-xl p-3 text-[10px] leading-5 overflow-x-auto"
          style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-secondary)', direction: 'ltr' }}
        >
          {reportToText(report)}
        </pre>
      )}
    </div>
  );
};
