import React, { useRef, useState } from 'react';
import {
  IoCameraOutline,
  IoEyeOffOutline,
  IoEyeOutline,
  IoKeyOutline,
  IoLockClosedOutline,
  IoPersonOutline,
  IoShieldCheckmarkOutline,
  IoTrashOutline,
} from 'react-icons/io5';
import {
  ScheduleBooking,
  SpilEntry,
  StaffMember,
  UserProfile,
  VenueSettings,
} from '../types/spil';

interface ProfileViewProps {
  profile: UserProfile;
  venueSettings: VenueSettings;
  entries: SpilEntry[];
  bookings: ScheduleBooking[];
  staffMembers: StaffMember[];
  onChange: (next: UserProfile) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  venueSettings,
  entries,
  bookings,
  staffMembers,
  onChange,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const activeStaffCount = staffMembers.filter((s) => s.status === 'active').length;

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        onChange({ ...profile, avatarDataUrl: dataUrl });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl text-sm bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors';

  return (
    <div className="space-y-6">
      {/* Header Identity & Profile Photo */}
      <section className="glass-surface rounded-2xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Ubah foto profil"
              className="relative group w-16 h-16 rounded-2xl overflow-hidden bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] flex items-center justify-center font-display text-lg font-bold shrink-0 cursor-pointer"
            >
              {profile.avatarDataUrl ? (
                <img
                  src={profile.avatarDataUrl}
                  alt={profile.fullName || 'Foto Profil'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span>{getInitials(profile.fullName)}</span>
              )}
              <span className="absolute inset-0 bg-slate-950/45 text-white opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <IoCameraOutline className="w-5 h-5" />
              </span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleAvatarUpload}
              className="hidden"
            />

            <div className="min-w-0 space-y-0.5">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
                {profile.fullName || 'Pengelola Venue'}
              </h2>
              <p className="text-xs font-mono-tabular text-slate-700 dark:text-slate-300 truncate">
                {profile.phone || 'Belum ada nomor telepon'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {profile.email || 'Belum ada email'} · Owner ({venueSettings.venueName})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/85 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-800 dark:text-slate-200 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <IoCameraOutline className="w-4 h-4" />
              <span>{profile.avatarDataUrl ? 'Ganti Foto' : 'Upload Foto'}</span>
            </button>

            {profile.avatarDataUrl && (
              <button
                type="button"
                onClick={() => onChange({ ...profile, avatarDataUrl: '' })}
                aria-label="Hapus foto profil"
                className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-medium text-rose-700 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer whitespace-nowrap"
              >
                <IoTrashOutline className="w-4 h-4" />
                <span>Hapus Foto</span>
              </button>
            )}
          </div>
        </div>

        {/* Clean Summary Metrics separated by hairline border */}
        <div className="pt-5 border-t border-slate-900/10 dark:border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Venue Aktif
            </div>
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
              {venueSettings.venueName}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Staf Aktif
            </div>
            <div className="text-sm font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {activeStaffCount} / {staffMembers.length} orang
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Total Jadwal
            </div>
            <div className="text-sm font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {bookings.length} jadwal
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Catatan Keuangan
            </div>
            <div className="text-sm font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
              {entries.length} transaksi
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Informasi Akun */}
        <section className="glass-surface rounded-2xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Profile Settings
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Atur foto profil, username, nomor telepon, dan email pengelola
              </p>
            </div>
            <IoPersonOutline className="w-5 h-5 text-[var(--spil-accent-text)] shrink-0" />
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Nama / Username
              </label>
              <input
                type="text"
                value={profile.fullName}
                onChange={(e) =>
                  onChange({ ...profile, fullName: e.target.value })
                }
                placeholder="Contoh: Reza Pratama"
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Jabatan / Peran
              </label>
              <div className="relative">
                <input
                  type="text"
                  value="Owner"
                  readOnly
                  disabled
                  aria-label="Jabatan Owner tetap"
                  className={`${inputClass} pr-10 opacity-80 cursor-not-allowed select-none`}
                />
                <IoLockClosedOutline
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 dark:text-slate-400"
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                Jabatan Owner bersifat tetap dan tidak dapat diubah.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Email Pengelola
                </label>
                <input
                  type="email"
                  value={profile.email}
                  onChange={(e) =>
                    onChange({ ...profile, email: e.target.value })
                  }
                  placeholder="admin@venue.id"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Nomor Telepon / WhatsApp
                </label>
                <input
                  type="tel"
                  value={profile.phone}
                  onChange={(e) =>
                    onChange({ ...profile, phone: e.target.value })
                  }
                  placeholder="0812-xxxx-xxxx"
                  className={`${inputClass} font-mono-tabular`}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Keamanan Akun, Password & PIN */}
        <section className="glass-surface rounded-2xl p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Keamanan Akun, Password &amp; PIN
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Atur password login (Nomor HP / Email) dan PIN opsional saat keluar
                </p>
              </div>
              <IoShieldCheckmarkOutline className="w-5 h-5 text-[var(--spil-accent-text)] shrink-0" />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Password Akun Login
              </label>
              <div className="relative">
                <IoLockClosedOutline className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 dark:text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={profile.password ?? ''}
                  onChange={(e) =>
                    onChange({
                      ...profile,
                      password: e.target.value,
                    })
                  }
                  placeholder="Minimal 4 karakter"
                  autoComplete="new-password"
                  className={`${inputClass} pl-10 pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? 'Sembunyikan password' : 'Lihat password'
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                >
                  {showPassword ? (
                    <IoEyeOffOutline className="w-4 h-4" />
                  ) : (
                    <IoEyeOutline className="w-4 h-4" />
                  )}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                Dipakai saat login menggunakan Nomor HP atau Email pengelola.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                PIN Keamanan (4–6 Digit Angka, Opsional)
              </label>
              <div className="relative">
                <IoKeyOutline className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 dark:text-slate-400" />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={profile.pinCode}
                  onChange={(e) =>
                    onChange({
                      ...profile,
                      pinCode: e.target.value.replace(/[^\d]/g, '').slice(0, 6),
                    })
                  }
                  placeholder="Kosongkan jika masuk tanpa PIN"
                  className={`${inputClass} pl-10 font-mono-tabular tracking-widest`}
                />
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
                {profile.pinCode
                  ? `PIN aktif (${profile.pinCode.length} digit) · Akan diminta saat memilih profil setelah Logout.`
                  : 'Saat ini tidak menggunakan PIN tambahan · Tetap terlindungi oleh Password Akun.'}
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-900/10 dark:border-white/10">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Perubahan profil tersimpan otomatis di perangkat ini.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
