import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Gift, MousePointerClick, Rocket } from 'lucide-react';
import type { TranslationKeys } from '../i18n/fa';

interface OnboardingTourProps {
  t: TranslationKeys;
  onDone: () => void;
}

export const OnboardingTour: React.FC<OnboardingTourProps> = ({ t, onDone }) => {
  const [step, setStep] = useState(0);
  const steps = [
    { Icon: Gift, key: 'welcome' },
    { Icon: MousePointerClick, key: 'import' },
    { Icon: Rocket, key: 'connect' },
  ] as const;
  const current = steps[step];
  const tour = t.tour as unknown as Record<string, { title: string; body: string }>;
  const content = tour[current.key];

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" style={{ background: 'rgba(3, 8, 20, 0.72)' }}>
      <motion.div
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="rounded-2xl border p-6 max-w-md w-full text-center"
        style={{ backgroundColor: 'var(--bg-surface-strong)', borderColor: 'var(--border-strong)', boxShadow: 'var(--card-shadow)' }}
      >
        <div
          className="w-14 h-14 rounded-2xl mx-auto mb-4 flex items-center justify-center"
          style={{ background: 'linear-gradient(135deg, var(--accent-yellow), var(--accent-purple))' }}
        >
          <current.Icon className="w-7 h-7 text-slate-900" />
        </div>
        <h2 className="font-extrabold text-lg mb-2" style={{ color: 'var(--text-primary)' }}>
          {content.title}
        </h2>
        <p className="text-xs leading-6 mb-5" style={{ color: 'var(--text-secondary)' }}>
          {content.body}
        </p>
        <div className="flex items-center justify-center gap-1.5 mb-5">
          {steps.map((s, i) => (
            <div
              key={s.key}
              className="h-1.5 rounded-full transition-all"
              style={{
                width: i === step ? 24 : 8,
                backgroundColor: i === step ? 'var(--accent-yellow)' : 'var(--border-subtle)',
              }}
            />
          ))}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onDone}
            className="flex-1 py-2.5 rounded-xl text-xs font-bold border cursor-pointer"
            style={{ backgroundColor: 'var(--bg-input)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
          >
            {t.tour.skip}
          </button>
          <button
            type="button"
            onClick={() => (step < steps.length - 1 ? setStep(step + 1) : onDone())}
            className="flex-1 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer"
            style={{ background: 'linear-gradient(135deg, var(--accent-yellow), var(--accent-purple))', color: '#0b0b12' }}
          >
            {step < steps.length - 1 ? t.tour.next : t.tour.done}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
