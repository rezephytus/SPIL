import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  IoAddOutline,
  IoBusinessOutline,
  IoCalendarOutline,
  IoCardOutline,
  IoCloseOutline,
  IoPricetagOutline,
  IoRefreshOutline,
  IoRemoveOutline,
  IoTimeOutline,
  IoTrashOutline,
} from 'react-icons/io5';
import {
  DEFAULT_VENUE_PAYMENT_OPTIONS,
  DEFAULT_VENUE_SETTINGS,
  DiscountType,
  MEMBERSHIP_DAYS,
  PriceRuleDayScope,
  VenueDiscountPreset,
  VenuePriceRule,
  VenueSettings,
} from '../types/spil';
import {
  buildVenueCourtNames,
  computeNetHourlyRate,
  formatRupiah,
  formatTanggalPendek,
  generateOperationalTimeSlots,
} from '../utils/format';
import { GlassMultiDatePicker } from './GlassDatePicker';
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

  // Dynamic pricing rule builder state
  const [ruleLabel, setRuleLabel] = useState('');
  const [ruleAllCourts, setRuleAllCourts] = useState(true);
  const [ruleCourts, setRuleCourts] = useState<string[]>([]);
  const [ruleDayScope, setRuleDayScope] = useState<PriceRuleDayScope>('holiday');
  const [ruleDaysOfWeek, setRuleDaysOfWeek] = useState<string[]>([
    'Sabtu',
    'Minggu',
  ]);
  const [ruleUseTimeRange, setRuleUseTimeRange] = useState(false);
  const [ruleStartHour, setRuleStartHour] = useState<number>(17);
  const [ruleEndHour, setRuleEndHour] = useState<number>(22);
  const [ruleHourlyRate, setRuleHourlyRate] = useState('');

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

  const ruleStartHourOptions = useMemo(
    () =>
      Array.from({ length: 24 }, (_, h) => ({
        value: String(h),
        label: formatHourLabel(h),
      })),
    []
  );

  const ruleEndHourOptions = useMemo(
    () =>
      Array.from({ length: Math.max(1, 24 - ruleStartHour) }, (_, idx) => {
        const h = ruleStartHour + 1 + idx;
        return {
          value: String(h),
          label: formatHourLabel(h),
        };
      }),
    [ruleStartHour]
  );

  const toggleRuleCourt = (court: string) => {
    setRuleCourts((prev) =>
      prev.includes(court) ? prev.filter((c) => c !== court) : [...prev, court]
    );
  };

  const toggleRuleDay = (day: string) => {
    setRuleDaysOfWeek((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  };

  const handleAddPriceRule = () => {
    const rateNum = Number(ruleHourlyRate.replace(/[^\d]/g, ''));
    if (!rateNum || rateNum <= 0) return;
    if (!ruleAllCourts && ruleCourts.length === 0) return;
    if (ruleDayScope === 'specific_days' && ruleDaysOfWeek.length === 0) return;

    const autoLabel =
      ruleLabel.trim() ||
      (ruleDayScope === 'holiday'
        ? 'Tarif Hari Libur'
        : ruleDayScope === 'specific_days'
          ? `Tarif ${ruleDaysOfWeek.join(', ')}`
          : ruleUseTimeRange
            ? `Tarif ${formatHourLabel(ruleStartHour)}–${formatHourLabel(ruleEndHour)}`
            : 'Tarif Khusus');

    const newRule: VenuePriceRule = {
      id: `prule-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: autoLabel,
      enabled: true,
      courtTarget: ruleAllCourts
        ? 'all'
        : courtNames.filter((c) => ruleCourts.includes(c)),
      dayScope: ruleDayScope,
      daysOfWeek: ruleDayScope === 'specific_days' ? [...ruleDaysOfWeek] : [],
      useTimeRange: ruleUseTimeRange,
      startHour: ruleUseTimeRange ? ruleStartHour : 0,
      endHour: ruleUseTimeRange
        ? Math.max(ruleStartHour + 1, ruleEndHour)
        : 24,
      hourlyRate: rateNum,
    };

    onChange({
      ...settings,
      priceRules: [...settings.priceRules, newRule],
    });
    setRuleLabel('');
    setRuleHourlyRate('');
  };

  const handleTogglePriceRule = (id: string) => {
    onChange({
      ...settings,
      priceRules: settings.priceRules.map((r) =>
        r.id === id ? { ...r, enabled: !r.enabled } : r
      ),
    });
  };

  const handleRemovePriceRule = (id: string) => {
    onChange({
      ...settings,
      priceRules: settings.priceRules.filter((r) => r.id !== id),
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

        {/* Hari Libur & Aturan Tarif Khusus (Lapangan / Hari / Jam) */}
        <div className="pt-5 border-t border-slate-900/10 dark:border-white/10 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <IoCalendarOutline className="w-4 h-4 text-[var(--spil-accent-text)] shrink-0" />
                <span>Harga Hari Libur, Per Lapangan &amp; Range Jam</span>
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Atur daftar tanggal merah dan tarif khusus per lapangan, per hari, atau rentang jam tertentu. Aturan paling spesifik diprioritaskan otomatis di Tambah Jadwal.
              </p>
            </div>
          </div>

          {/* Kalender Hari Libur / Tanggal Merah */}
          <div className="rounded-xl p-4 bg-white/65 dark:bg-slate-950/40 border border-slate-900/10 dark:border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Daftar Tanggal Merah / Hari Libur ({settings.holidayDates.length})
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Pilih tanggal libur nasional atau cuti bersama agar tarif Hari Libur berlaku otomatis
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={settings.sundayAsHoliday}
                onClick={() =>
                  onChange({
                    ...settings,
                    sundayAsHoliday: !settings.sundayAsHoliday,
                  })
                }
                className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  settings.sundayAsHoliday
                    ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)]'
                    : 'bg-white/85 dark:bg-slate-950/60 border-slate-900/12 dark:border-white/14 text-slate-600 dark:text-slate-300'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`w-6 h-3.5 rounded-full p-0.5 flex items-center transition-colors ${
                    settings.sundayAsHoliday
                      ? 'bg-[var(--spil-accent)] justify-end'
                      : 'bg-slate-400/50 dark:bg-slate-600 justify-start'
                  }`}
                >
                  <span className="w-2.5 h-2.5 rounded-full bg-white shadow-sm" />
                </span>
                <span>Hari Minggu = Hari Libur</span>
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 items-start">
              <GlassMultiDatePicker
                values={settings.holidayDates}
                onChange={(nextDates) =>
                  onChange({ ...settings, holidayDates: nextDates })
                }
                placeholder="Pilih tanggal hari libur..."
                ariaLabel="Pilih tanggal hari libur"
              />

              <div className="flex flex-wrap items-center gap-1.5 min-h-[42px]">
                {settings.holidayDates.length === 0 ? (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {settings.sundayAsHoliday
                      ? 'Setiap hari Minggu otomatis dihitung Hari Libur.'
                      : 'Belum ada tanggal merah tambahan.'}
                  </span>
                ) : (
                  settings.holidayDates.map((iso) => (
                    <span
                      key={iso}
                      className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-lg text-[11px] font-mono-tabular font-semibold bg-amber-500/15 border border-amber-500/35 text-amber-800 dark:text-amber-300"
                    >
                      <span>{formatTanggalPendek(iso)}</span>
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            ...settings,
                            holidayDates: settings.holidayDates.filter(
                              (d) => d !== iso
                            ),
                          })
                        }
                        aria-label={`Hapus hari libur ${iso}`}
                        className="p-0.5 rounded hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <IoCloseOutline className="w-3 h-3" />
                      </button>
                    </span>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Builder & Daftar Aturan Tarif Khusus */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Form Tambah Aturan Tarif */}
            <div className="lg:col-span-6 rounded-xl p-4 bg-white/65 dark:bg-slate-950/40 border border-slate-900/10 dark:border-white/10 space-y-3.5">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Tambah Aturan Tarif Khusus
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Nama Aturan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={ruleLabel}
                    onChange={(e) => setRuleLabel(e.target.value)}
                    placeholder="Mis. Prime Time Malam / Libur"
                    className="w-full px-3 py-2 rounded-xl text-xs bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Tarif per Jam (Rp)
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-500">
                      Rp
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={ruleHourlyRate}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/[^\d]/g, '');
                        setRuleHourlyRate(
                          digits
                            ? new Intl.NumberFormat('id-ID').format(
                                Number(digits)
                              )
                            : ''
                        );
                      }}
                      placeholder="90.000"
                      className="w-full pl-8 pr-12 py-2 rounded-xl text-xs font-mono-tabular bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)]"
                    />
                    <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-500">
                      /jam
                    </span>
                  </div>
                </div>
              </div>

              {/* Target Lapangan */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Target Lapangan
                  </span>
                  <div className="inline-flex p-0.5 rounded-lg bg-white/90 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/10">
                    {[
                      { id: true, label: 'Semua Lapangan' },
                      { id: false, label: 'Pilih Lapangan' },
                    ].map((opt) => (
                      <button
                        key={String(opt.id)}
                        type="button"
                        onClick={() => setRuleAllCourts(opt.id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          ruleAllCourts === opt.id
                            ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] font-semibold'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {!ruleAllCourts && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {courtNames.map((court) => {
                      const active = ruleCourts.includes(court);
                      return (
                        <button
                          key={court}
                          type="button"
                          onClick={() => toggleRuleCourt(court)}
                          className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer truncate ${
                            active
                              ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)] font-semibold'
                              : 'bg-white/85 dark:bg-slate-950/55 border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {court}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Target Hari */}
              <div className="space-y-2">
                <span className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Berlaku Pada Hari
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'Semua Hari' },
                      { id: 'holiday', label: 'Hari Libur' },
                      { id: 'specific_days', label: 'Hari Tertentu' },
                    ] as const
                  ).map((scope) => {
                    const active = ruleDayScope === scope.id;
                    return (
                      <button
                        key={scope.id}
                        type="button"
                        onClick={() => setRuleDayScope(scope.id)}
                        className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[var(--spil-accent-soft)] border-[var(--spil-accent)] text-[var(--spil-accent-text)] font-semibold'
                            : 'bg-white/85 dark:bg-slate-950/55 border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {scope.label}
                      </button>
                    );
                  })}
                </div>

                {ruleDayScope === 'specific_days' && (
                  <div className="flex flex-wrap gap-1.5">
                    {MEMBERSHIP_DAYS.map((day) => {
                      const active = ruleDaysOfWeek.includes(day);
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => toggleRuleDay(day)}
                          className={`px-2.5 py-1 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--spil-accent)] border-[var(--spil-accent)] text-[var(--spil-accent-fg)] font-semibold'
                              : 'bg-white/85 dark:bg-slate-950/55 border-slate-900/10 dark:border-white/12 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {day}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Rentang Jam */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Rentang Jam Berlaku
                  </span>
                  <div className="inline-flex p-0.5 rounded-lg bg-white/90 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/10">
                    {[
                      { id: false, label: 'Sepanjang Hari' },
                      { id: true, label: 'Range Jam Tertentu' },
                    ].map((opt) => (
                      <button
                        key={String(opt.id)}
                        type="button"
                        onClick={() => setRuleUseTimeRange(opt.id)}
                        className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          ruleUseTimeRange === opt.id
                            ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] font-semibold'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {ruleUseTimeRange && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                        Mulai Jam
                      </span>
                      <GlassDropdown
                        value={String(ruleStartHour)}
                        options={ruleStartHourOptions}
                        onChange={(val) => {
                          const s = Number(val);
                          setRuleStartHour(s);
                          if (ruleEndHour <= s) {
                            setRuleEndHour(Math.min(24, s + 1));
                          }
                        }}
                        ariaLabel="Jam mulai tarif khusus"
                        buttonClassName="py-1.5 text-xs font-mono-tabular"
                      />
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500 dark:text-slate-400 mb-1">
                        Sampai Jam
                      </span>
                      <GlassDropdown
                        value={String(ruleEndHour)}
                        options={ruleEndHourOptions}
                        onChange={(val) => setRuleEndHour(Number(val))}
                        ariaLabel="Jam selesai tarif khusus"
                        buttonClassName="py-1.5 text-xs font-mono-tabular"
                      />
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleAddPriceRule}
                disabled={
                  !Number(ruleHourlyRate.replace(/[^\d]/g, '')) ||
                  (!ruleAllCourts && ruleCourts.length === 0) ||
                  (ruleDayScope === 'specific_days' &&
                    ruleDaysOfWeek.length === 0)
                }
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] hover:opacity-90 disabled:opacity-40 transition-opacity cursor-pointer"
              >
                <IoAddOutline className="w-4 h-4" />
                <span>Simpan Aturan Tarif</span>
              </button>
            </div>

            {/* Daftar Aturan Tarif Aktif */}
            <div className="lg:col-span-6 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Daftar Aturan Tarif ({settings.priceRules.length})
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tarif normal: {formatRupiah(settings.hourlyRate)}/jam
                </span>
              </div>

              {settings.priceRules.length === 0 ? (
                <div className="rounded-xl p-5 bg-white/50 dark:bg-slate-950/30 border border-dashed border-slate-900/15 dark:border-white/15 text-xs text-slate-500 dark:text-slate-400 text-center">
                  Belum ada aturan tarif khusus. Semua lapangan, hari, dan jam menggunakan tarif normal.
                </div>
              ) : (
                <div className="space-y-2 max-h-[340px] overflow-y-auto pr-0.5">
                  {settings.priceRules.map((rule) => {
                    const courtDesc =
                      rule.courtTarget === 'all'
                        ? 'Semua Lapangan'
                        : rule.courtTarget.join(', ');
                    const dayDesc =
                      rule.dayScope === 'holiday'
                        ? 'Hari Libur / Tgl Merah'
                        : rule.dayScope === 'specific_days'
                          ? (rule.daysOfWeek ?? []).join(', ') || 'Hari Khusus'
                          : 'Semua Hari';
                    const timeDesc = rule.useTimeRange
                      ? `${formatHourLabel(rule.startHour ?? settings.openHour)}–${formatHourLabel(rule.endHour ?? settings.closeHour)}`
                      : 'Sepanjang Jam Operasional';
                    return (
                      <div
                        key={rule.id}
                        className={`rounded-xl p-3 border transition-colors ${
                          rule.enabled
                            ? 'bg-white/85 dark:bg-slate-950/55 border-slate-900/12 dark:border-white/14'
                            : 'bg-white/45 dark:bg-slate-950/25 border-slate-900/8 dark:border-white/8 opacity-65'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {rule.label}
                              </span>
                              <span className="text-xs font-mono-tabular font-bold text-[var(--spil-accent-text)]">
                                {formatRupiah(rule.hourlyRate)}/jam
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-1">
                              {courtDesc} · {dayDesc} · {timeDesc}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={rule.enabled}
                              aria-label={`Aktifkan ${rule.label}`}
                              onClick={() => handleTogglePriceRule(rule.id)}
                              className={`inline-flex w-9 h-5 rounded-full p-0.5 items-center transition-colors cursor-pointer ${
                                rule.enabled
                                  ? 'bg-[var(--spil-accent)] justify-end'
                                  : 'bg-slate-400/50 dark:bg-slate-600 justify-start'
                              }`}
                            >
                              <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemovePriceRule(rule.id)}
                              aria-label={`Hapus aturan ${rule.label}`}
                              className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                            >
                              <IoTrashOutline className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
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
