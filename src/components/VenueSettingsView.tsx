import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  IoAddOutline,
  IoBusinessOutline,
  IoCardOutline,
  IoCloseOutline,
  IoRefreshOutline,
  IoRemoveOutline,
  IoTimeOutline,
} from 'react-icons/io5';
import {
  DEFAULT_VENUE_PAYMENT_OPTIONS,
  DEFAULT_VENUE_SETTINGS,
  VenueSettings,
} from '../types/spil';
import {
  buildVenueCourtNames,
  generateOperationalTimeSlots,
} from '../utils/format';
import { GlassDropdown } from './GlassDropdown';

interface VenueSettingsViewProps {
  settings: VenueSettings;
  onChange: (next: VenueSettings) => void;
}

const DURATION_OPTIONS: { value: number; label: string }[] = [
  { value: 30, label: '30 Menit' },
  { value: 60, label: '1 Jam (Default)' },
  { value: 90, label: '1,5 Jam' },
  { value: 120, label: '2 Jam' },
];

const PRESET_PAYMENT_METHODS = [
  'QRIS',
  'Via AYO Indonesia',
  'Transfer',
  'Tunai',
  'EDC / Kartu',
  'Virtual Account',
];

function formatHourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

export const VenueSettingsView: React.FC<VenueSettingsViewProps> = ({
  settings,
  onChange,
}) => {
  const openHourOptions = useMemo(
    () =>
      Array.from({ length: 23 }, (_, h) => ({
        value: String(h),
        label: formatHourLabel(h),
      })),
    []
  );

  const closeHourOptions = useMemo(
    () =>
      Array.from({ length: 24 - settings.openHour }, (_, idx) => {
        const h = settings.openHour + 1 + idx;
        return {
          value: String(h),
          label: formatHourLabel(h),
        };
      }),
    [settings.openHour]
  );

  const courtNames = useMemo(
    () => buildVenueCourtNames(settings.courtCount),
    [settings.courtCount]
  );

  const timeSlots = useMemo(
    () => generateOperationalTimeSlots(settings),
    [settings]
  );

  const handleOpenHourChange = (val: string) => {
    const nextOpen = Number(val);
    const nextClose = Math.max(nextOpen + 1, settings.closeHour);
    onChange({
      ...settings,
      openHour: nextOpen,
      closeHour: Math.min(24, nextClose),
    });
  };

  const handleCloseHourChange = (val: string) => {
    const nextClose = Number(val);
    onChange({
      ...settings,
      closeHour: Math.max(settings.openHour + 1, Math.min(24, nextClose)),
    });
  };

  const [customPaymentInput, setCustomPaymentInput] = useState('');

  const handleCourtCountDelta = (delta: number) => {
    const next = Math.max(1, Math.min(24, settings.courtCount + delta));
    onChange({ ...settings, courtCount: next });
  };

  const activePaymentOptions =
    settings.paymentOptions.length > 0
      ? settings.paymentOptions
      : DEFAULT_VENUE_PAYMENT_OPTIONS;

  const togglePaymentOption = (method: string) => {
    const exists = activePaymentOptions.includes(method);
    if (exists) {
      if (activePaymentOptions.length <= 1) return; // Minimal 1 opsi pembayaran aktif
      onChange({
        ...settings,
        paymentOptions: activePaymentOptions.filter((m) => m !== method),
      });
    } else {
      onChange({
        ...settings,
        paymentOptions: [...activePaymentOptions, method],
      });
    }
  };

  const handleAddCustomPayment = () => {
    const trimmed = customPaymentInput.trim();
    if (!trimmed) return;
    if (
      !activePaymentOptions.some(
        (m) => m.toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      onChange({
        ...settings,
        paymentOptions: [...activePaymentOptions, trimmed],
      });
    }
    setCustomPaymentInput('');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Identitas Venue & Jumlah Lapangan */}
        <section className="glass-surface rounded-2xl p-6 space-y-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Profil &amp; Jumlah Lapangan Venue
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Jumlah lapangan otomatis menyesuaikan pilihan checkbox pada form Tambah Jadwal
              </p>
            </div>
            <IoBusinessOutline className="w-5 h-5 text-[var(--spil-accent-text)] shrink-0" />
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Nama Venue
              </label>
              <input
                type="text"
                value={settings.venueName}
                onChange={(e) =>
                  onChange({ ...settings, venueName: e.target.value })
                }
                placeholder="Contoh: SPIL Arena"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Jumlah Lapangan Dimiliki
                </label>
                <span className="text-xs font-mono-tabular font-semibold text-[var(--spil-accent-text)]">
                  {settings.courtCount} Lapangan
                </span>
              </div>

              <div className="flex items-center gap-3">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => handleCourtCountDelta(-1)}
                  disabled={settings.courtCount <= 1}
                  aria-label="Kurangi jumlah lapangan"
                  className="w-10 h-10 rounded-xl flex items-center justify-center bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-800 dark:text-slate-200 hover:border-[var(--spil-accent)] disabled:opacity-35 cursor-pointer transition-colors"
                >
                  <IoRemoveOutline className="w-4 h-4" />
                </motion.button>

                <input
                  type="range"
                  min={1}
                  max={24}
                  step={1}
                  value={settings.courtCount}
                  onChange={(e) =>
                    onChange({
                      ...settings,
                      courtCount: Number(e.target.value),
                    })
                  }
                  aria-label="Atur jumlah lapangan venue"
                  className="flex-1 accent-[var(--spil-accent)] cursor-pointer"
                />

                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => handleCourtCountDelta(1)}
                  disabled={settings.courtCount >= 24}
                  aria-label="Tambah jumlah lapangan"
                  className="w-10 h-10 rounded-xl flex items-center justify-center bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-800 dark:text-slate-200 hover:border-[var(--spil-accent)] disabled:opacity-35 cursor-pointer transition-colors"
                >
                  <IoAddOutline className="w-4 h-4" />
                </motion.button>
              </div>
            </div>

            <div className="pt-1">
              <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
                Pratinjau Daftar Lapangan ({courtNames.length})
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {courtNames.map((court) => (
                  <div
                    key={court}
                    className="px-3 py-2 rounded-xl text-xs font-medium bg-slate-900/[0.10] dark:bg-slate-950/50 border border-slate-900/10 dark:border-white/10 text-slate-800 dark:text-slate-200 text-center"
                  >
                    {court}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Pengaturan Jam Operasional */}
        <section className="glass-surface rounded-2xl p-6 space-y-5 flex flex-col justify-between">
          <div className="space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Pengaturan Jam Operasional
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                  Menentukan slot jam main dua kolom pada form Tambah Jadwal (default 1 jam)
                </p>
              </div>
              <IoTimeOutline className="w-5 h-5 text-[var(--spil-accent-text)] shrink-0" />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Jam Buka
                </label>
                <GlassDropdown
                  value={String(settings.openHour)}
                  options={openHourOptions}
                  onChange={handleOpenHourChange}
                  ariaLabel="Pilih jam buka venue"
                  buttonClassName="py-2.5 text-sm font-mono-tabular"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                  Jam Tutup
                </label>
                <GlassDropdown
                  value={String(settings.closeHour)}
                  options={closeHourOptions}
                  onChange={handleCloseHourChange}
                  ariaLabel="Pilih jam tutup venue"
                  buttonClassName="py-2.5 text-sm font-mono-tabular"
                />
              </div>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
                Format Durasi Per Sesi Jam Main
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {DURATION_OPTIONS.map((opt) => {
                  const active = settings.slotDurationMinutes === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...settings,
                          slotDurationMinutes: opt.value,
                        })
                      }
                      className={`py-2.5 px-2.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[var(--spil-accent)] border-[var(--spil-accent)] text-[var(--spil-accent-fg)] font-semibold'
                          : 'bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-300 hover:border-[var(--spil-accent)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Pratinjau Jam Main (2 Kolom · {timeSlots.length} Slot)
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-0.5">
                {timeSlots.map((slot) => (
                  <div
                    key={slot}
                    className="px-3 py-2 rounded-xl text-xs font-mono-tabular bg-slate-900/[0.10] dark:bg-slate-950/50 border border-slate-900/10 dark:border-white/10 text-slate-800 dark:text-slate-200 text-center"
                  >
                    {slot}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Pengaturan venue tersimpan otomatis.
            </p>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              onClick={() => onChange(DEFAULT_VENUE_SETTINGS)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-800 dark:text-slate-200 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap"
            >
              <IoRefreshOutline className="w-4 h-4" />
              Reset Default (08:00–22:00 · 1 Jam)
            </motion.button>
          </div>
        </section>
      </div>

      {/* Pengaturan Opsi Pembayaran */}
      <section className="glass-surface rounded-2xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Pengaturan Opsi Pembayaran
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Pilih atau tambahkan metode pembayaran yang tampil pada formulir Tambah Jadwal (minimal 1 opsi aktif)
            </p>
          </div>
          <IoCardOutline className="w-5 h-5 text-[var(--spil-accent-text)] shrink-0" />
        </div>

        {/* Preset Quick Toggles */}
        <div>
          <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
            Pilihan Cepat
          </span>
          <div className="flex flex-wrap gap-2">
            {PRESET_PAYMENT_METHODS.map((method) => {
              const active = activePaymentOptions.includes(method);
              const isOnlyOne = active && activePaymentOptions.length <= 1;
              return (
                <button
                  key={method}
                  type="button"
                  disabled={isOnlyOne}
                  onClick={() => togglePaymentOption(method)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap disabled:cursor-not-allowed ${
                    active
                      ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)] font-semibold'
                      : 'bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-300 hover:border-[var(--spil-accent)]'
                  }`}
                >
                  {method}
                </button>
              );
            })}
          </div>
        </div>

        {/* Add Custom Payment Option */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Tambah Opsi Pembayaran Kustom
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={customPaymentInput}
                onChange={(e) => setCustomPaymentInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomPayment();
                  }
                }}
                placeholder="Contoh: BCA, Mandiri, GoPay, OVO"
                className="flex-1 px-3.5 py-2.5 rounded-xl text-sm bg-slate-900/[0.14] dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors"
              />
              <button
                type="button"
                onClick={handleAddCustomPayment}
                disabled={!customPaymentInput.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer whitespace-nowrap"
              >
                <IoAddOutline className="w-4 h-4" />
                Tambah
              </button>
            </div>
          </div>

          {/* Active Payment Options List */}
          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Opsi Aktif di Tambah Jadwal ({activePaymentOptions.length})
            </span>
            <div className="flex flex-wrap gap-2">
              {activePaymentOptions.map((method) => {
                const canRemove = activePaymentOptions.length > 1;
                return (
                  <span
                    key={method}
                    className="inline-flex items-center gap-1.5 pl-3 pr-2 py-2 rounded-xl text-xs font-semibold bg-[var(--spil-accent-soft)] border border-[var(--spil-accent)] text-[var(--spil-accent-text)]"
                  >
                    <span>{method}</span>
                    {canRemove && (
                      <button
                        type="button"
                        onClick={() => togglePaymentOption(method)}
                        aria-label={`Hapus opsi ${method}`}
                        className="p-0.5 rounded-md hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <IoCloseOutline className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
