import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  IoAddOutline,
  IoBusinessOutline,
  IoCardOutline,
  IoCloseOutline,
  IoPricetagOutline,
  IoRefreshOutline,
  IoRemoveOutline,
  IoTimeOutline,
} from 'react-icons/io5';
import {
  DEFAULT_VENUE_PAYMENT_OPTIONS,
  DEFAULT_VENUE_SETTINGS,
  DiscountType,
  VenueDiscountPreset,
  VenueSettings,
} from '../types/spil';
import {
  buildVenueCourtNames,
  computeNetHourlyRate,
  formatRupiah,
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
  const [presetLabel, setPresetLabel] = useState('');
  const [presetType, setPresetType] = useState<DiscountType>('nominal');
  const [presetValue, setPresetValue] = useState('');
  const [presetNote, setPresetNote] = useState('');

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

  const handleHourlyRateChange = (raw: string) => {
    const digits = raw.replace(/[^\d]/g, '');
    onChange({
      ...settings,
      hourlyRate: digits ? Number(digits) : 0,
    });
  };

  const handleMembershipDiscountValueChange = (raw: string) => {
    const digits = raw.replace(/[^\d]/g, '');
    const num = digits ? Number(digits) : 0;
    onChange({
      ...settings,
      membershipDiscountValue:
        settings.membershipDiscountType === 'percent'
          ? Math.min(100, num)
          : num,
    });
  };

  const handleAddDiscountPreset = () => {
    const label = presetLabel.trim();
    const numericVal = Number(presetValue.replace(/[^\d]/g, ''));
    if (!label || !numericVal || numericVal <= 0) return;

    const newPreset: VenueDiscountPreset = {
      id: `preset-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label,
      type: presetType,
      value: presetType === 'percent' ? Math.min(100, numericVal) : numericVal,
      note: presetNote.trim() || undefined,
    };

    onChange({
      ...settings,
      discountPresets: [...settings.discountPresets, newPreset],
    });
    setPresetLabel('');
    setPresetValue('');
    setPresetNote('');
  };

  const handleRemoveDiscountPreset = (id: string) => {
    onChange({
      ...settings,
      discountPresets: settings.discountPresets.filter((p) => p.id !== id),
    });
  };

  const netMembershipRate = computeNetHourlyRate(
    settings.hourlyRate,
    settings.membershipDiscountType,
    settings.membershipDiscountValue
  );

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
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors"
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
                  className="w-10 h-10 rounded-xl flex items-center justify-center bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-800 dark:text-slate-200 hover:border-[var(--spil-accent)] disabled:opacity-35 cursor-pointer transition-colors"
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
                  className="w-10 h-10 rounded-xl flex items-center justify-center bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-800 dark:text-slate-200 hover:border-[var(--spil-accent)] disabled:opacity-35 cursor-pointer transition-colors"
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
                    className="px-3 py-2 rounded-xl text-xs font-medium bg-white/80 dark:bg-slate-950/50 border border-slate-900/10 dark:border-white/10 text-slate-800 dark:text-slate-200 text-center"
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
                          : 'bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-300 hover:border-[var(--spil-accent)]'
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
                    className="px-3 py-2 rounded-xl text-xs font-mono-tabular bg-white/80 dark:bg-slate-950/50 border border-slate-900/10 dark:border-white/10 text-slate-800 dark:text-slate-200 text-center"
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-800 dark:text-slate-200 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap"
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
                      : 'bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-300 hover:border-[var(--spil-accent)]'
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
                className="flex-1 px-3.5 py-2.5 rounded-xl text-sm bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors"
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

      {/* Pengaturan Harga & Diskon */}
      <section className="glass-surface rounded-2xl p-6 space-y-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Pengaturan Harga &amp; Diskon
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Atur tarif normal per jam, potongan harga per jam khusus Membership, dan preset diskon siap pakai
            </p>
          </div>
          <IoPricetagOutline className="w-5 h-5 text-[var(--spil-accent-text)] shrink-0" />
        </div>

        {/* Harga per Jam & Diskon Membership */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          {/* Harga Sewa per Jam */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Harga Normal Sewa per Jam
            </label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                Rp
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={
                  settings.hourlyRate > 0
                    ? new Intl.NumberFormat('id-ID').format(settings.hourlyRate)
                    : ''
                }
                onChange={(e) => handleHourlyRateChange(e.target.value)}
                placeholder="Contoh: 75.000"
                className="w-full pl-9 pr-14 py-2.5 rounded-xl text-sm font-mono-tabular bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors"
              />
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                / jam
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Digunakan untuk menghitung tarif otomatis di formulir Tambah Jadwal.
            </p>
          </div>

          {/* Diskon Membership (Memangkas Harga per Jam) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Diskon Membership (Potongan per Jam)
              </label>
              {settings.hourlyRate > 0 && (
                <span className="text-[11px] font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-300">
                  Tarif Member: {formatRupiah(netMembershipRate)}/jam
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex p-1 rounded-xl bg-white/90 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/10 shrink-0">
                {(['nominal', 'percent'] as const).map((kind) => {
                  const active = settings.membershipDiscountType === kind;
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={() =>
                        onChange({
                          ...settings,
                          membershipDiscountType: kind,
                          membershipDiscountValue: 0,
                        })
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)]'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {kind === 'nominal' ? 'Rp' : '%'}
                    </button>
                  );
                })}
              </div>

              <div className="relative flex-1 min-w-0">
                {settings.membershipDiscountType === 'nominal' && (
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                    Rp
                  </span>
                )}
                <input
                  type="text"
                  inputMode="numeric"
                  value={
                    settings.membershipDiscountValue > 0
                      ? settings.membershipDiscountType === 'nominal'
                        ? new Intl.NumberFormat('id-ID').format(
                            settings.membershipDiscountValue
                          )
                        : String(settings.membershipDiscountValue)
                      : ''
                  }
                  onChange={(e) =>
                    handleMembershipDiscountValueChange(e.target.value)
                  }
                  placeholder={
                    settings.membershipDiscountType === 'percent'
                      ? 'Contoh: 15'
                      : 'Contoh: 10.000'
                  }
                  className={`w-full py-2.5 rounded-xl text-sm font-mono-tabular bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors ${
                    settings.membershipDiscountType === 'nominal'
                      ? 'pl-9 pr-14'
                      : 'pl-3.5 pr-14'
                  }`}
                />
                <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {settings.membershipDiscountType === 'percent'
                    ? '% / jam'
                    : '/ jam'}
                </span>
              </div>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Otomatis memangkas harga per jam saat membuat jadwal Membership baru.
            </p>
          </div>
        </div>

        {/* Preset Diskon Cepat */}
        <div className="pt-5 border-t border-slate-900/10 dark:border-white/10 grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
          <div className="space-y-3">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Tambah Preset Diskon Cepat
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={presetLabel}
                onChange={(e) => setPresetLabel(e.target.value)}
                placeholder="Nama preset (mis. Promo Pagi)"
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors"
              />

              <div className="flex items-center gap-2">
                <div className="inline-flex p-1 rounded-xl bg-white/90 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/10 shrink-0">
                  {(['nominal', 'percent'] as const).map((kind) => {
                    const active = presetType === kind;
                    return (
                      <button
                        key={kind}
                        type="button"
                        onClick={() => {
                          setPresetType(kind);
                          setPresetValue('');
                        }}
                        className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)]'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {kind === 'nominal' ? 'Rp' : '%'}
                      </button>
                    );
                  })}
                </div>

                <div className="relative flex-1 min-w-0">
                  {presetType === 'nominal' && (
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Rp
                    </span>
                  )}
                  <input
                    type="text"
                    inputMode="numeric"
                    value={presetValue}
                    onChange={(e) => {
                      const digits = e.target.value.replace(/[^\d]/g, '');
                      if (!digits) {
                        setPresetValue('');
                        return;
                      }
                      const num = Number(digits);
                      setPresetValue(
                        presetType === 'percent'
                          ? String(Math.min(100, num))
                          : new Intl.NumberFormat('id-ID').format(num)
                      );
                    }}
                    placeholder={presetType === 'percent' ? '15' : '15.000'}
                    className={`w-full py-2.5 rounded-xl text-sm font-mono-tabular bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors ${
                      presetType === 'nominal' ? 'pl-8 pr-3' : 'pl-3 pr-8'
                    }`}
                  />
                  {presetType === 'percent' && (
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                      %
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={presetNote}
                onChange={(e) => setPresetNote(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddDiscountPreset();
                  }
                }}
                placeholder="Keterangan default (kosongkan jika umum)"
                className="flex-1 px-3.5 py-2.5 rounded-xl text-sm bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors"
              />
              <button
                type="button"
                onClick={handleAddDiscountPreset}
                disabled={
                  !presetLabel.trim() ||
                  !Number(presetValue.replace(/[^\d]/g, ''))
                }
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer whitespace-nowrap"
              >
                <IoAddOutline className="w-4 h-4" />
                Tambah
              </button>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Preset Diskon Tersedia ({settings.discountPresets.length})
            </span>
            {settings.discountPresets.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                Belum ada preset diskon. Tambahkan preset di sebelah kiri untuk memilih diskon 1-klik di Tambah Jadwal.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {settings.discountPresets.map((preset) => {
                  const valText =
                    preset.type === 'percent'
                      ? `${preset.value}%`
                      : formatRupiah(preset.value);
                  return (
                    <span
                      key={preset.id}
                      className="inline-flex items-center gap-1.5 pl-3 pr-2 py-2 rounded-xl text-xs font-semibold bg-[var(--spil-accent-soft)] border border-[var(--spil-accent)] text-[var(--spil-accent-text)]"
                    >
                      <span>
                        {preset.label} · {valText}
                        {preset.note ? ` (${preset.note})` : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveDiscountPreset(preset.id)}
                        aria-label={`Hapus preset ${preset.label}`}
                        className="p-0.5 rounded-md hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <IoCloseOutline className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
