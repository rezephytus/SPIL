export type EntryType = 'income' | 'expense';

export type PaymentMethod = 'Tunai' | 'QRIS' | 'Transfer';

export type ThemeMode = 'system' | 'light' | 'dark';

export type GlassOpacity = 'transparent' | 'balanced' | 'frosted';

export interface ThemeSettings {
  mode: ThemeMode;
  accentColor: string;
  glassBlur: number;
  glassOpacity: GlassOpacity;
}

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  mode: 'system',
  accentColor: '#35B2EF',
  glassBlur: 8,
  glassOpacity: 'transparent',
};

export const ACCENT_PRESETS: { name: string; hex: string }[] = [
  { name: 'Biru SPIL (Default)', hex: '#35B2EF' },
  { name: 'Zamrud', hex: '#10B981' },
  { name: 'Indigo', hex: '#6366F1' },
  { name: 'Amber', hex: '#F59E0B' },
  { name: 'Rose', hex: '#F43F5E' },
  { name: 'Teal', hex: '#14B8A6' },
];

export type NavTab = 'home' | 'schedule' | 'more';

export interface SpilEntry {
  id: string;
  type: EntryType;
  date: string; // YYYY-MM-DD
  title: string;
  category: string;
  location: string;
  amount: number;
  method: PaymentMethod;
  pic: string; // Petugas / Penanggung jawab lapangan
  notes: string;
  createdAt: number;
}

export const INCOME_CATEGORIES = [
  'Setoran Lapangan',
  'Jasa & Layanan',
  'Penjualan Langsung',
  'Komisi & Insentif',
  'Pendapatan Lainnya',
] as const;

export const EXPENSE_CATEGORIES = [
  'BBM & Transportasi',
  'Konsumsi Tim',
  'Perlengkapan Lapangan',
  'Perawatan & Servis',
  'Retribusi & Parkir',
  'Pemakaian Lainnya',
] as const;

export const PAYMENT_METHODS: PaymentMethod[] = ['Tunai', 'QRIS', 'Transfer'];

export const BOOKING_PAYMENT_METHODS: PaymentMethod[] = ['QRIS', 'Transfer'];

export const MEMBERSHIP_DAYS = [
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
  'Minggu',
] as const;

export const DEFAULT_VENUE_PAYMENT_OPTIONS: string[] = [
  'QRIS',
  'Via AYO Indonesia',
];

export type ScheduleType = 'regular' | 'membership' | 'internal';

export interface VenueSettings {
  venueName: string;
  courtCount: number;
  openHour: number; // 0..23
  closeHour: number; // 1..24
  slotDurationMinutes: number; // 60 default (1 hour)
  paymentOptions: string[];
}

export const DEFAULT_VENUE_SETTINGS: VenueSettings = {
  venueName: 'SPIL Arena',
  courtCount: 6,
  openHour: 8,
  closeHour: 22,
  slotDurationMinutes: 60,
  paymentOptions: DEFAULT_VENUE_PAYMENT_OPTIONS,
};

export interface ScheduleBooking {
  id: string;
  scheduleType: ScheduleType;
  playDate: string; // YYYY-MM-DD (or YYYY-MM-01 for membership)
  membershipMonth?: string; // YYYY-MM
  membershipDays?: string[]; // e.g. ['Senin', 'Rabu']
  bookerName: string;
  clubName: string; // '' when empty, rendered as '-' in reports
  courts: string[];
  timeSlots: string[];
  courtTimeSlots?: Record<string, string[]>;
  paymentMethod: string;
  paymentDate: string; // YYYY-MM-DD (defaults empty in form, auto-filled with input date on save)
  amount: number;
  notes: string;
  createdAt: number;
}

export const DEFAULT_LOCATIONS = [
  'Pos Utara',
  'Area Pasar Induk',
  'Sektor Timur',
  'Gerbang Utama',
  'Gudang Distribusi',
] as const;
