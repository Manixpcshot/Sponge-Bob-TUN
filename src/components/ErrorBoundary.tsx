import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Top-level crash shield: instead of a white screen, shows a friendly
 * bilingual fallback with a reload action. Intentionally self-contained
 * (no i18n dependency) so it works even if translation setup crashes.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    // Best-effort console trace for debugging.
    console.error('Sponge bob tun crashed:', error, info.componentStack);
  }

  render(): React.ReactNode {
    if (!this.state.error) return this.props.children;
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-4 p-8 text-center"
        style={{ background: '#0b0b12', color: '#f5e9ff' }}
      >
        <div className="text-5xl">🧽💔</div>
        <div className="text-lg font-extrabold">خطای غیرمنتظره رخ داد — Unexpected Error</div>
        <div className="text-xs opacity-70 max-w-md" dir="ltr">
          {this.state.error.message}
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-5 py-2.5 rounded-xl text-sm font-bold cursor-pointer"
          style={{ background: '#f9c74f', color: '#0b0b12' }}
        >
          بارگذاری مجدد / Reload
        </button>
      </div>
    );
  }
}
