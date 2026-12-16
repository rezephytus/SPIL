import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  IoArrowForwardOutline,
  IoKeyOutline,
  IoWalletOutline,
} from 'react-icons/io5';
import { StaffMember, UserProfile, VenueSettings } from '../types/spil';

interface LoginViewProps {
  profile: UserProfile;
  staffMembers: StaffMember[];
  venueSettings: VenueSettings;
  onLogin: (selectedName: string, roleTitle: string) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({
  profile,
  staffMembers,
  venueSettings,
  onLogin,
}) => {
  const operatorChoices = useMemo(() => {
    const activeStaff = staffMembers.filter((s) => s.status === 'active');
    return [
      {
        id: 'owner-profile',
        name: profile.fullName || 'Pengelola Venue',
        role: 'Owner',
        requiresPin: Boolean(profile.pinCode),
      },
      ...activeStaff.map((s) => ({
        id: s.id,
        name: s.name,
        role: s.role,
        requiresPin: false,
      })),
    ];
  }, [profile, staffMembers]);

  const [selectedId, setSelectedId] = useState<string>(
    operatorChoices[0]?.id ?? 'owner-profile'
  );
  const [pinInput, setPinInput] = useState('');
  const [error, setError] = useState('');

  const selectedOperator =
    operatorChoices.find((c) => c.id === selectedId) ?? operatorChoices[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOperator) return;

    if (selectedOperator.requiresPin && profile.pinCode) {
      if (pinInput.trim() !== profile.pinCode) {
        setError('PIN keamanan tidak sesuai.');
        return;
      }
    }

    setError('');
    setPinInput('');
    onLogin(selectedOperator.name, selectedOperator.role);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-white dark:bg-[#0d182e] text-slate-900 dark:text-slate-100 transition-colors">
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="glass-surface w-full max-w-md rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] flex items-center justify-center shrink-0">
            <IoWalletOutline className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white leading-tight">
              SPIL
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {venueSettings.venueName} · Masuk ke Sesi Operasional
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Pilih Profil / Staf Bertugas
            </label>
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
              {operatorChoices.map((op) => {
                const active = op.id === selectedOperator?.id;
                return (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(op.id);
                      setError('');
                      setPinInput('');
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)]'
                        : 'bg-white/85 dark:bg-slate-950/55 border-slate-900/12 dark:border-white/12 text-slate-800 dark:text-slate-200 hover:border-[var(--spil-accent)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">
                        {op.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {op.role}
                      </div>
                    </div>
                    {op.requiresPin && (
                      <IoKeyOutline className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {selectedOperator?.requiresPin && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Masukkan PIN Pengelola
              </label>
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value.replace(/[^\d]/g, '').slice(0, 6));
                  setError('');
                }}
                placeholder="••••"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm font-mono-tabular tracking-widest bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--spil-accent)] transition-colors"
              />
            </div>
          )}

          {error && (
            <div className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-semibold bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
          >
            <span>Masuk ke SPIL</span>
            <IoArrowForwardOutline className="w-4 h-4" />
          </button>
        </form>
      </motion.div>
    </div>
  );
};
