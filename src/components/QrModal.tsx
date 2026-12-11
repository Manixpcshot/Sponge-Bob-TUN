import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import QRCode from 'qrcode';
import { Copy, X } from 'lucide-react';
import type { TranslationKeys } from '../i18n/fa';

interface QrModalProps {
  t: TranslationKeys;
  uri: string;
  serverRemark: string;
  onClose: () => void;
}

export const QrModal: React.FC<QrModalProps> = ({ t, uri, serverRemark, onClose }) => {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    QRCode.toDataURL(uri, { width: 320, margin: 2, color: { dark: '#0f172a', light: '#ffffff' } })
      .then(setDataUrl)
      .catch(() => setDataUrl(''));
  }, [uri]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.55)' }}>
      <motion.div
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="rounded-2xl border p-5 max-w-sm w-full"
        style={{ backgroundColor: 'var(--bg-surface-strong)', borderColor: 'var(--border-strong)', boxShadow: 'var(--card-shadow)' }}
      >
        <div className="flex items-center justify-between mb-3">
          <div className="font-extrabold text-sm" style={{ color: 'var(--text-primary)' }}>
            {t.qr.title}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg border cursor-pointer"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="text-xs mb-3 truncate" style={{ color: 'var(--text-secondary)' }}>
          {serverRemark}
        </div>
        <div className="rounded-xl bg-white p-3 flex items-center justify-center">
          {dataUrl ? (
            <img src={dataUrl} alt="QR" className="w-56 h-56" draggable={false} />
          ) : (
            <div className="w-56 h-56 flex items-center justify-center text-slate-400 text-xs">
              …
            </div>
          )}
        </div>
        <p className="text-[11px] mt-3 mb-3" style={{ color: 'var(--text-muted)' }}>
          {t.qr.hint}
        </p>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard.writeText(uri).then(() => {
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
            });
          }}
          className="w-full py-2 rounded-xl text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5"
          style={{ background: 'linear-gradient(135deg, var(--accent-yellow), var(--accent-purple))', color: '#0b0b12' }}
        >
          <Copy className="w-3.5 h-3.5" />
          {copied ? t.qr.copied : t.qr.copyLink}
        </button>
      </motion.div>
    </div>
  );
};

export default QrModal;
