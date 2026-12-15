import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  IoCheckmarkOutline,
  IoColorPaletteOutline,
  IoLaptopOutline,
  IoLayersOutline,
  IoMoonOutline,
  IoRefreshOutline,
  IoSunnyOutline,
} from 'react-icons/io5';
import {
  ACCENT_PRESETS,
  DEFAULT_THEME_SETTINGS,
  GlassOpacity,
  ThemeMode,
  ThemeSettings,
} from '../types/spil';
import { getReadableForeground } from '../utils/theme';

interface ThemesViewProps {
  settings: ThemeSettings;
  onChange: (next: ThemeSettings) => void;
}

export const ThemesView: React.FC<ThemesViewProps> = ({
  settings,
  onChange,
}) => {
  const [hexDraft, setHexDraft] = useState(settings.accentColor);

  const handleModeChange = (mode: ThemeMode) => {
    onChange({ ...settings, mode });
  };

  const handleAccentChange = (hex: string) => {
    const normalized = hex.startsWith('#')
      ? hex.toUpperCase()
      : `#${hex.toUpperCase()}`;
    setHexDraft(normalized);
    if (/^#[0-9A-F]{6}$/.test(normalized)) {
      onChange({ ...settings, accentColor: normalized });
    }
  };

  const handleBlurChange = (blur: number) => {
    onChange({ ...settings, glassBlur: blur });
  };

  const handleOpacityChange = (glassOpacity: GlassOpacity) => {
    onChange({ ...settings, glassOpacity });
  };

  const handleReset = () => {
    setHexDraft(DEFAULT_THEME_SETTINGS.accentColor);
    onChange(DEFAULT_THEME_SETTINGS);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Mode Tema */}
        <section className="glass-surface rounded-2xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Mode Tampilan
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Pilih tema mengikuti sistem perangkat atau atur secara manual
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 pt-2">
            {(
              [
                {
                  id: 'system',
                  label: 'Sistem',
                  desc: 'Otomatis ikut OS',
                  icon: IoLaptopOutline,
                },
                {
                  id: 'light',
                  label: 'Terang',
                  desc: 'Latar cerah',
                  icon: IoSunnyOutline,
                },
                {
                  id: 'dark',
                  label: 'Gelap',
                  desc: 'Latar malam',
                  icon: IoMoonOutline,
                },
              ] as const
            ).map((opt) => {
              const Icon = opt.icon;
              const active = settings.mode === opt.id;
              return (
                <motion.button
                  key={opt.id}
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={() => handleModeChange(opt.id)}
                  className={`relative flex flex-col items-start gap-2 p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--spil-accent)] border-[var(--spil-accent)] text-[var(--spil-accent-fg)]'
                      : 'bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border-slate-900/10 dark:border-white/10 text-slate-800 dark:text-slate-200 hover:border-[var(--spil-accent)]'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <div>
                    <div className="text-xs font-semibold">{opt.label}</div>
                    <div
                      className={`text-[11px] mt-0.5 ${
                        active
                          ? 'opacity-80'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {opt.desc}
                    </div>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </section>

        {/* Warna Aksen */}
        <section className="glass-surface rounded-2xl p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Warna Aksen
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Default #35B2EF atau pilih warna kustom sesuai selera
              </p>
            </div>
            <IoColorPaletteOutline className="w-5 h-5 text-[var(--spil-accent-text)] shrink-0" />
          </div>

          {/* Preset Swatches */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {ACCENT_PRESETS.map((preset) => {
              const isSelected =
                settings.accentColor.toUpperCase() === preset.hex.toUpperCase();
              return (
                <motion.button
                  key={preset.hex}
                  type="button"
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => handleAccentChange(preset.hex)}
                  title={preset.name}
                  aria-label={preset.name}
                  className={`w-9 h-9 rounded-xl flex items-center justify-center transition-shadow cursor-pointer border-2 ${
                    isSelected
                      ? 'border-slate-900 dark:border-white shadow-sm'
                      : 'border-transparent'
                  }`}
                  style={{ backgroundColor: preset.hex }}
                >
                  {isSelected && (
                    <IoCheckmarkOutline
                      className="w-4 h-4"
                      style={{ color: getReadableForeground(preset.hex) }}
                    />
                  )}
                </motion.button>
              );
            })}
          </div>

          {/* Custom Color Picker + Hex Input */}
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 cursor-pointer text-xs font-medium text-slate-800 dark:text-slate-200 hover:border-[var(--spil-accent)] transition-colors">
              <input
                type="color"
                value={settings.accentColor}
                onChange={(e) => handleAccentChange(e.target.value)}
                aria-label="Pilih warna aksen kustom"
                className="w-6 h-6 rounded-md border-0 bg-transparent p-0 cursor-pointer"
              />
              <span>Pilih Warna Kustom</span>
            </label>

            <input
              type="text"
              value={hexDraft}
              maxLength={7}
              onChange={(e) => handleAccentChange(e.target.value)}
              aria-label="Kode hex warna aksen"
              className="w-28 px-3 py-2 rounded-xl text-xs font-mono-tabular uppercase bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[var(--spil-accent)] transition-colors"
            />
          </div>
        </section>
      </div>

      {/* Efek Glass & Blur */}
      <section className="glass-surface rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Efek Glass &amp; Transparansi
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Atur intensitas blur latar belakang (default 8px) dan tingkat transparansi kartu
            </p>
          </div>
          <IoLayersOutline className="w-5 h-5 text-[var(--spil-accent-text)] shrink-0" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          {/* Blur Slider */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Backdrop Blur
              </span>
              <span className="font-mono-tabular font-semibold text-[var(--spil-accent-text)]">
                {settings.glassBlur}px
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={16}
              step={1}
              value={settings.glassBlur}
              onChange={(e) => handleBlurChange(Number(e.target.value))}
              aria-label="Atur nilai backdrop blur"
              className="w-full accent-[var(--spil-accent)] cursor-pointer"
            />
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
              <span>0px</span>
              <span>8px (Default)</span>
              <span>16px</span>
            </div>
          </div>

          {/* Opacity Level with sliding pill */}
          <div className="space-y-2">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Tingkat Transparansi Glass
            </span>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/10 dark:border-white/10">
              {(
                [
                  { id: 'transparent', label: 'Bening' },
                  { id: 'balanced', label: 'Standar' },
                  { id: 'frosted', label: 'Pekat' },
                ] as const
              ).map((op) => {
                const active = settings.glassOpacity === op.id;
                return (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => handleOpacityChange(op.id)}
                    className={`relative py-2 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'text-[var(--spil-accent-fg)] font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="theme-opacity-pill"
                        transition={{
                          type: 'spring',
                          stiffness: 420,
                          damping: 32,
                        }}
                        className="absolute inset-0 rounded-lg bg-[var(--spil-accent)]"
                      />
                    )}
                    <span className="relative z-10">{op.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Reset Default Action */}
        <div className="pt-4 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-slate-600 dark:text-slate-400">
            Pengaturan tema otomatis tersimpan di perangkat ini.
          </p>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-800 dark:text-slate-200 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <IoRefreshOutline className="w-4 h-4" />
            Reset ke Default (#35B2EF · 8px)
          </motion.button>
        </div>
      </section>
    </div>
  );
};
