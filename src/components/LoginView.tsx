import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  IoArrowForwardOutline,
  IoCallOutline,
  IoEyeOffOutline,
  IoEyeOutline,
  IoKeyOutline,
  IoLockClosedOutline,
  IoMailOutline,
  IoPersonOutline,
  IoWalletOutline,
} from 'react-icons/io5';
import { StaffMember, UserProfile, VenueSettings } from '../types/spil';
import { normalizePhoneNumber } from '../utils/format';

interface LoginViewProps {
  profile: UserProfile;
  staffMembers: StaffMember[];
  venueSettings: VenueSettings;
  onLogin: (selectedName: string, roleTitle: string) => void;
}

type LoginModeTab = 'phone' | 'email' | 'profile';

export const LoginView: React.FC<LoginViewProps> = ({
  profile,
  staffMembers,
  venueSettings,
  onLogin,
}) => {
  const [loginMode, setLoginMode] = useState<LoginModeTab>('phone');

  const operatorChoices = useMemo(() => {
    const activeStaff = staffMembers.filter((s) => s.status === 'active');
    return [
      {
        id: 'owner-profile',
        name: profile.fullName || 'Pengelola Venue',
        role: 'Owner',
        phone: profile.phone || '',
        email: profile.email || '',
        requiresPin: Boolean(profile.pinCode),
        requiresPassword: Boolean(profile.password),
        expectedPassword: profile.password ?? '',
      },
      ...activeStaff.map((s) => ({
        id: s.id,
        name: s.name,
        role: s.role,
        phone: s.phone || '',
        email: s.email ?? '',
        requiresPin: false,
        requiresPassword: Boolean(s.password),
        expectedPassword: s.password ?? '',
      })),
    ];
  }, [profile, staffMembers]);

  const [selectedId, setSelectedId] = useState<string>(
    operatorChoices[0]?.id ?? 'owner-profile'
  );
  const [pinInput, setPinInput] = useState('');
  const [profilePasswordInput, setProfilePasswordInput] = useState('');
  const [showProfilePassword, setShowProfilePassword] = useState(false);

  const [phoneInput, setPhoneInput] = useState('');
  const [phonePasswordInput, setPhonePasswordInput] = useState('');
  const [showPhonePassword, setShowPhonePassword] = useState(false);

  const [emailInput, setEmailInput] = useState('');
  const [emailPasswordInput, setEmailPasswordInput] = useState('');
  const [showEmailPassword, setShowEmailPassword] = useState(false);

  const [error, setError] = useState('');

  const selectedOperator =
    operatorChoices.find((c) => c.id === selectedId) ?? operatorChoices[0];

  const verifyOwnerSecret = (secret: string): boolean => {
    if (profile.password) {
      return secret === profile.password;
    }
    if (profile.pinCode) {
      return secret === profile.pinCode;
    }
    return true;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (loginMode === 'phone') {
      const normalizedPhone = normalizePhoneNumber(phoneInput);
      if (!normalizedPhone) {
        setError('Masukkan nomor HP terdaftar terlebih dahulu.');
        return;
      }
      if (!phonePasswordInput) {
        setError('Masukkan password akun terlebih dahulu.');
        return;
      }

      const ownerPhone = normalizePhoneNumber(profile.phone || '');
      if (ownerPhone && normalizedPhone === ownerPhone) {
        if (!verifyOwnerSecret(phonePasswordInput)) {
          setError('Nomor HP atau password tidak sesuai.');
          return;
        }
        setError('');
        setPhonePasswordInput('');
        onLogin(profile.fullName || 'Pengelola Venue', 'Owner');
        return;
      }

      const matchedStaff = staffMembers.find(
        (s) => normalizePhoneNumber(s.phone) === normalizedPhone
      );
      if (!matchedStaff) {
        setError('Nomor HP atau password tidak sesuai.');
        return;
      }
      if (matchedStaff.status !== 'active') {
        setError('Akun staf ini sedang dinonaktifkan oleh pengelola.');
        return;
      }
      if (!matchedStaff.password) {
        setError(
          'Akun staf ini belum memiliki password. Atur password di Staff Management atau masuk via Pilih Profil.'
        );
        return;
      }
      if (matchedStaff.password !== phonePasswordInput) {
        setError('Nomor HP atau password tidak sesuai.');
        return;
      }

      setError('');
      setPhonePasswordInput('');
      onLogin(matchedStaff.name, matchedStaff.role);
      return;
    }

    if (loginMode === 'email') {
      const normalizedEmail = emailInput.trim().toLowerCase();
      if (!normalizedEmail) {
        setError('Masukkan email akun terlebih dahulu.');
        return;
      }
      if (!emailPasswordInput) {
        setError('Masukkan password akun terlebih dahulu.');
        return;
      }

      const ownerEmail = (profile.email || '').trim().toLowerCase();
      if (ownerEmail && normalizedEmail === ownerEmail) {
        if (!verifyOwnerSecret(emailPasswordInput)) {
          setError('Email atau password tidak sesuai.');
          return;
        }
        setError('');
        setEmailPasswordInput('');
        onLogin(profile.fullName || 'Pengelola Venue', 'Owner');
        return;
      }

      const matchedStaff = staffMembers.find(
        (s) => (s.email ?? '').trim().toLowerCase() === normalizedEmail
      );
      if (!matchedStaff) {
        setError('Email atau password tidak sesuai.');
        return;
      }
      if (matchedStaff.status !== 'active') {
        setError('Akun staf ini sedang dinonaktifkan oleh pengelola.');
        return;
      }
      if (!matchedStaff.password || matchedStaff.password !== emailPasswordInput) {
        setError('Email atau password tidak sesuai.');
        return;
      }

      setError('');
      setEmailPasswordInput('');
      onLogin(matchedStaff.name, matchedStaff.role);
      return;
    }

    // Profile selection mode
    if (!selectedOperator) return;

    if (selectedOperator.requiresPin && profile.pinCode) {
      if (pinInput.trim() !== profile.pinCode) {
        setError('PIN keamanan tidak sesuai.');
        return;
      }
    }

    if (selectedOperator.requiresPassword) {
      if (profilePasswordInput !== selectedOperator.expectedPassword) {
        setError('Password akun tidak sesuai.');
        return;
      }
    }

    setError('');
    setPinInput('');
    setProfilePasswordInput('');
    onLogin(selectedOperator.name, selectedOperator.role);
  };

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl text-sm bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors';

  return (
    <div className="min-h-dvh flex items-center justify-center p-4 bg-white dark:bg-[#0d182e] text-slate-900 dark:text-slate-100 transition-colors">
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
        className="glass-surface w-full max-w-md rounded-2xl p-6 sm:p-8 space-y-5 shadow-2xl"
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

        {/* Mode Switcher: Nomor HP (Default) | Email | Pilih Profil */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-white/80 dark:bg-slate-950/55 border border-slate-900/10 dark:border-white/12">
          <button
            type="button"
            onClick={() => {
              setLoginMode('phone');
              setError('');
            }}
            className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              loginMode === 'phone'
                ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <IoCallOutline className="w-3.5 h-3.5 shrink-0" />
            <span>Nomor HP</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginMode('email');
              setError('');
            }}
            className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              loginMode === 'email'
                ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <IoMailOutline className="w-3.5 h-3.5 shrink-0" />
            <span>Email</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setLoginMode('profile');
              setError('');
            }}
            className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              loginMode === 'profile'
                ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <IoPersonOutline className="w-3.5 h-3.5 shrink-0" />
            <span>Pilih Profil</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {loginMode === 'phone' ? (
            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Nomor HP Terdaftar
                </label>
                <div className="relative">
                  <IoCallOutline className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="tel"
                    inputMode="tel"
                    value={phoneInput}
                    onChange={(e) => {
                      setPhoneInput(e.target.value);
                      setError('');
                    }}
                    placeholder="08xxxxxxxxxx"
                    autoComplete="tel"
                    className={`${inputClass} pl-10 font-mono-tabular`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <IoLockClosedOutline className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type={showPhonePassword ? 'text' : 'password'}
                    value={phonePasswordInput}
                    onChange={(e) => {
                      setPhonePasswordInput(e.target.value);
                      setError('');
                    }}
                    placeholder="Masukkan password akun"
                    autoComplete="current-password"
                    className={`${inputClass} pl-10 pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPhonePassword((prev) => !prev)}
                    aria-label={
                      showPhonePassword
                        ? 'Sembunyikan password'
                        : 'Lihat password'
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPhonePassword ? (
                      <IoEyeOffOutline className="w-4 h-4" />
                    ) : (
                      <IoEyeOutline className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          ) : loginMode === 'email' ? (
            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Email Akun
                </label>
                <div className="relative">
                  <IoMailOutline className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => {
                      setEmailInput(e.target.value);
                      setError('');
                    }}
                    placeholder="nama@venue.id"
                    autoComplete="username"
                    className={`${inputClass} pl-10`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <IoLockClosedOutline className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    type={showEmailPassword ? 'text' : 'password'}
                    value={emailPasswordInput}
                    onChange={(e) => {
                      setEmailPasswordInput(e.target.value);
                      setError('');
                    }}
                    placeholder="Masukkan password akun"
                    autoComplete="current-password"
                    className={`${inputClass} pl-10 pr-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowEmailPassword((prev) => !prev)}
                    aria-label={
                      showEmailPassword
                        ? 'Sembunyikan password'
                        : 'Lihat password'
                    }
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showEmailPassword ? (
                      <IoEyeOffOutline className="w-4 h-4" />
                    ) : (
                      <IoEyeOutline className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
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
                          setProfilePasswordInput('');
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
                            {op.phone ? ` · ${op.phone}` : ''}
                            {op.email ? ` · ${op.email}` : ''}
                          </div>
                        </div>
                        {(op.requiresPin || op.requiresPassword) && (
                          <IoKeyOutline className="w-3.5 h-3.5 shrink-0 opacity-75" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedOperator?.requiresPassword && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Password Akun ({selectedOperator.name})
                  </label>
                  <div className="relative">
                    <IoLockClosedOutline className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type={showProfilePassword ? 'text' : 'password'}
                      value={profilePasswordInput}
                      onChange={(e) => {
                        setProfilePasswordInput(e.target.value);
                        setError('');
                      }}
                      placeholder="Masukkan password akun"
                      className={`${inputClass} pl-10 pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowProfilePassword((prev) => !prev)}
                      aria-label={
                        showProfilePassword
                          ? 'Sembunyikan password'
                          : 'Lihat password'
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                    >
                      {showProfilePassword ? (
                        <IoEyeOffOutline className="w-4 h-4" />
                      ) : (
                        <IoEyeOutline className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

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
                      setPinInput(
                        e.target.value.replace(/[^\d]/g, '').slice(0, 6)
                      );
                      setError('');
                    }}
                    placeholder="••••"
                    className={`${inputClass} font-mono-tabular tracking-widest`}
                  />
                </div>
              )}
            </>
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
