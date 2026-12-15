import {
  DEFAULT_THEME_SETTINGS,
  DEFAULT_VENUE_SETTINGS,
  ScheduleBooking,
  SpilEntry,
  ThemeMode,
  ThemeSettings,
  VenueSettings,
} from '../types/spil';
import { getLocalIsoDate } from './format';

const ENTRIES_KEY = 'spil_entries_v1';
const INITIALIZED_KEY = 'spil_initialized_v1';
const THEME_KEY = 'spil_theme_mode';
const THEME_SETTINGS_KEY = 'spil_theme_settings_v4';
const LEGACY_THEME_SETTINGS_KEY = 'spil_theme_settings_v3';
const VENUE_SETTINGS_KEY = 'spil_venue_settings_v1';
const BOOKINGS_KEY = 'spil_bookings_v1';

export function buildSampleEntries(): SpilEntry[] {
  const now = Date.now();
  return [
    {
      id: 'spil-sample-1',
      type: 'income',
      date: getLocalIsoDate(0),
      title: 'Setoran Shift Pagi Pos Utara',
      category: 'Setoran Lapangan',
      location: 'Pos Utara',
      amount: 1450000,
      method: 'Tunai',
      pic: 'Raka Pratama',
      notes: 'Rekap karcis shift 06.00 - 14.00 WIB',
      createdAt: now - 1000 * 60 * 60 * 2,
    },
    {
      id: 'spil-sample-2',
      type: 'expense',
      date: getLocalIsoDate(0),
      title: 'BBM Motor Patroli & Genset',
      category: 'BBM & Transportasi',
      location: 'Pos Utara',
      amount: 185000,
      method: 'Tunai',
      pic: 'Raka Pratama',
      notes: 'Pertamax 10 liter + oli samping cadangan',
      createdAt: now - 1000 * 60 * 60 * 4,
    },
    {
      id: 'spil-sample-3',
      type: 'income',
      date: getLocalIsoDate(-1),
      title: 'Pembayaran Jasa Bongkar Muat',
      category: 'Jasa & Layanan',
      location: 'Area Pasar Induk',
      amount: 2150000,
      method: 'QRIS',
      pic: 'Dimas Saputra',
      notes: '3 armada pengiriman sayur pagi',
      createdAt: now - 1000 * 60 * 60 * 24,
    },
    {
      id: 'spil-sample-4',
      type: 'expense',
      date: getLocalIsoDate(-1),
      title: 'Konsumsi Tim Lapangan (6 Orang)',
      category: 'Konsumsi Tim',
      location: 'Area Pasar Induk',
      amount: 210000,
      method: 'Tunai',
      pic: 'Dimas Saputra',
      notes: 'Makan siang dan air mineral galon',
      createdAt: now - 1000 * 60 * 60 * 26,
    },
    {
      id: 'spil-sample-5',
      type: 'income',
      date: getLocalIsoDate(-2),
      title: 'Penjualan Paket Lapangan Harian',
      category: 'Penjualan Langsung',
      location: 'Sektor Timur',
      amount: 1780000,
      method: 'Transfer',
      pic: 'Bagus Wijaya',
      notes: 'Pelunasan invoice harian mitra kios',
      createdAt: now - 1000 * 60 * 60 * 48,
    },
    {
      id: 'spil-sample-6',
      type: 'expense',
      date: getLocalIsoDate(-2),
      title: 'Pembelian Rompi & Kertas Thermal',
      category: 'Perlengkapan Lapangan',
      location: 'Gerbang Utama',
      amount: 340000,
      method: 'QRIS',
      pic: 'Andi Kurniawan',
      notes: '10 roll kertas struk 58mm + 2 rompi safety',
      createdAt: now - 1000 * 60 * 60 * 50,
    },
    {
      id: 'spil-sample-7',
      type: 'income',
      date: getLocalIsoDate(-4),
      title: 'Setoran Mingguan Gerbang Utama',
      category: 'Setoran Lapangan',
      location: 'Gerbang Utama',
      amount: 2640000,
      method: 'Transfer',
      pic: 'Andi Kurniawan',
      notes: 'Total transaksi non-tunai dan setoran kas',
      createdAt: now - 1000 * 60 * 60 * 96,
    },
    {
      id: 'spil-sample-8',
      type: 'expense',
      date: getLocalIsoDate(-5),
      title: 'Servis Rutin Unit Operasional',
      category: 'Perawatan & Servis',
      location: 'Gudang Distribusi',
      amount: 475000,
      method: 'Transfer',
      pic: 'Bagus Wijaya',
      notes: 'Ganti oli dan kampas rem kendaraan inventaris',
      createdAt: now - 1000 * 60 * 60 * 120,
    },
  ];
}

export function loadEntries(): SpilEntry[] {
  try {
    const initialized = localStorage.getItem(INITIALIZED_KEY);
    const raw = localStorage.getItem(ENTRIES_KEY);

    if (!initialized && !raw) {
      const sample = buildSampleEntries();
      localStorage.setItem(INITIALIZED_KEY, '1');
      localStorage.setItem(ENTRIES_KEY, JSON.stringify(sample));
      return sample;
    }

    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveEntries(entries: SpilEntry[]): void {
  try {
    localStorage.setItem(INITIALIZED_KEY, '1');
    localStorage.setItem(ENTRIES_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadThemeMode(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'system' || saved === 'light' || saved === 'dark') {
      return saved;
    }
    return 'system';
  } catch {
    return 'system';
  }
}

export function saveThemeMode(mode: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, mode);
  } catch {
    // Ignore storage errors
  }
}

export function loadThemeSettings(): ThemeSettings {
  try {
    const raw = localStorage.getItem(THEME_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ThemeSettings>;
      return {
        mode:
          parsed.mode === 'system' ||
          parsed.mode === 'light' ||
          parsed.mode === 'dark'
            ? parsed.mode
            : loadThemeMode(),
        accentColor:
          typeof parsed.accentColor === 'string' &&
          /^#[0-9A-Fa-f]{6}$/.test(parsed.accentColor)
            ? parsed.accentColor
            : DEFAULT_THEME_SETTINGS.accentColor,
        glassBlur:
          typeof parsed.glassBlur === 'number' &&
          parsed.glassBlur >= 0 &&
          parsed.glassBlur <= 20
            ? parsed.glassBlur
            : DEFAULT_THEME_SETTINGS.glassBlur,
        glassOpacity:
          parsed.glassOpacity === 'transparent' ||
          parsed.glassOpacity === 'balanced' ||
          parsed.glassOpacity === 'frosted'
            ? parsed.glassOpacity
            : DEFAULT_THEME_SETTINGS.glassOpacity,
      };
    }

    const legacyRaw = localStorage.getItem(LEGACY_THEME_SETTINGS_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as Partial<ThemeSettings>;
      return {
        ...DEFAULT_THEME_SETTINGS,
        mode:
          legacy.mode === 'system' ||
          legacy.mode === 'light' ||
          legacy.mode === 'dark'
            ? legacy.mode
            : loadThemeMode(),
        accentColor:
          typeof legacy.accentColor === 'string' &&
          /^#[0-9A-Fa-f]{6}$/.test(legacy.accentColor)
            ? legacy.accentColor
            : DEFAULT_THEME_SETTINGS.accentColor,
      };
    }

    return {
      ...DEFAULT_THEME_SETTINGS,
      mode: loadThemeMode(),
    };
  } catch {
    return DEFAULT_THEME_SETTINGS;
  }
}

export function saveThemeSettings(settings: ThemeSettings): void {
  try {
    saveThemeMode(settings.mode);
    localStorage.setItem(THEME_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function loadVenueSettings(): VenueSettings {
  try {
    const raw = localStorage.getItem(VENUE_SETTINGS_KEY);
    if (!raw) return DEFAULT_VENUE_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<VenueSettings>;
    const openHour =
      typeof parsed.openHour === 'number' &&
      parsed.openHour >= 0 &&
      parsed.openHour <= 22
        ? parsed.openHour
        : DEFAULT_VENUE_SETTINGS.openHour;
    const closeHour =
      typeof parsed.closeHour === 'number' &&
      parsed.closeHour > openHour &&
      parsed.closeHour <= 24
        ? parsed.closeHour
        : Math.max(openHour + 1, DEFAULT_VENUE_SETTINGS.closeHour);
    const parsedPaymentOptions = Array.isArray(parsed.paymentOptions)
      ? Array.from(
          new Set(
            parsed.paymentOptions
              .filter((item): item is string => typeof item === 'string')
              .map((item) => item.trim())
              .filter(Boolean)
          )
        )
      : [];

    return {
      venueName:
        typeof parsed.venueName === 'string' && parsed.venueName.trim()
          ? parsed.venueName.trim()
          : DEFAULT_VENUE_SETTINGS.venueName,
      courtCount:
        typeof parsed.courtCount === 'number' &&
        parsed.courtCount >= 1 &&
        parsed.courtCount <= 24
          ? Math.round(parsed.courtCount)
          : DEFAULT_VENUE_SETTINGS.courtCount,
      openHour,
      closeHour,
      slotDurationMinutes:
        typeof parsed.slotDurationMinutes === 'number' &&
        [30, 60, 90, 120].includes(parsed.slotDurationMinutes)
          ? parsed.slotDurationMinutes
          : DEFAULT_VENUE_SETTINGS.slotDurationMinutes,
      paymentOptions:
        parsedPaymentOptions.length > 0
          ? parsedPaymentOptions
          : DEFAULT_VENUE_SETTINGS.paymentOptions,
    };
  } catch {
    return DEFAULT_VENUE_SETTINGS;
  }
}

export function saveVenueSettings(settings: VenueSettings): void {
  try {
    localStorage.setItem(VENUE_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function loadBookings(): ScheduleBooking[] {
  try {
    const raw = localStorage.getItem(BOOKINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveBookings(bookings: ScheduleBooking[]): void {
  try {
    localStorage.setItem(BOOKINGS_KEY, JSON.stringify(bookings));
  } catch {
    // Ignore storage errors
  }
}
