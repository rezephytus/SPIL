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

export type ScheduleType = 'regular' | 'membership' | 'free' | 'internal';

export type DiscountType = 'nominal' | 'percent';

export type DiscountScope = 'per_hour' | 'total';

export type PriceRuleDayScope = 'all' | 'holiday' | 'specific_days';

export interface VenuePriceRule {
  id: string;
  label: string;
  enabled: boolean;
  courtTarget: 'all' | string[];
  dayScope: PriceRuleDayScope;
  daysOfWeek?: string[];
  useTimeRange: boolean;
  startHour?: number;
  endHour?: number;
  hourlyRate: number;
}

export interface VenueDiscountPreset {
  id: string;
  label: string;
  type: DiscountType;
  value: number;
  note?: string;
}

export interface VenueSettings {
  venueName: string;
  courtCount: number;
  openHour: number; // 0..23
  closeHour: number; // 1..24
  slotDurationMinutes: number; // 60 default (1 hour)
  paymentOptions: string[];
  hourlyRate: number; // Base rate per hour in IDR (0 = unset)
  membershipDiscountType: DiscountType;
  membershipDiscountValue: number; // Per-hour discount for Membership
  discountPresets: VenueDiscountPreset[];
  holidayDates: string[]; // YYYY-MM-DD
  sundayAsHoliday: boolean;
  priceRules: VenuePriceRule[];
}

export const DEFAULT_VENUE_DISCOUNT_PRESETS: VenueDiscountPreset[] = [
  {
    id: 'preset-umum-10k',
    label: 'Promo Umum',
    type: 'nominal',
    value: 10000,
  },
  {
    id: 'preset-khusus-15pct',
    label: 'Khusus Pelanggan',
    type: 'percent',
    value: 15,
    note: 'Khusus pelanggan tetap',
  },
];

export const DEFAULT_VENUE_SETTINGS: VenueSettings = {
  venueName: 'SPIL Arena',
  courtCount: 6,
  openHour: 8,
  closeHour: 22,
  slotDurationMinutes: 60,
  paymentOptions: DEFAULT_VENUE_PAYMENT_OPTIONS,
  hourlyRate: 75000,
  membershipDiscountType: 'nominal',
  membershipDiscountValue: 10000,
  discountPresets: DEFAULT_VENUE_DISCOUNT_PRESETS,
  holidayDates: [],
  sundayAsHoliday: false,
  priceRules: [],
};

export interface ScheduleExcludedSlot {
  date: string; // YYYY-MM-DD
  court: string;
  timeSlot: string;
}

export interface ScheduleSlotContext {
  date: string; // YYYY-MM-DD
  court: string;
  timeSlot: string;
}

export interface InvoiceExtraItem {
  id: string;
  category: string; // e.g., 'Minuman', 'Shuttlecock', 'Perlengkapan'
  name: string; // e.g., 'Teh Pucuk 350ml 1', 'SG Gold @1 Slop'
  amount: number;
}

export interface ScheduleBooking {
  id: string;
  scheduleType: ScheduleType;
  playDate: string; // YYYY-MM-DD (or YYYY-MM-01 for membership)
  membershipMonth?: string; // YYYY-MM
  membershipDays?: string[]; // e.g. ['Senin', 'Rabu']
  bookerName: string;
  clubName: string; // '' when empty, rendered as '-' in reports
  customerPhone?: string;
  courts: string[];
  timeSlots: string[];
  courtTimeSlots?: Record<string, string[]>;
  excludedSlots?: ScheduleExcludedSlot[];
  paymentMethod: string;
  paymentDate: string; // YYYY-MM-DD (defaults empty in form, auto-filled with input date on save)
  discountType?: DiscountType;
  discountValue?: number;
  discountScope?: DiscountScope;
  discountNote?: string;
  amount: number;
  notes: string;
  invoiceItems?: InvoiceExtraItem[];
  invoiceExtraNote?: string;
  createdAt: number;
}

export const DEFAULT_LOCATIONS = [
  'Pos Utara',
  'Area Pasar Induk',
  'Sektor Timur',
  'Gerbang Utama',
  'Gudang Distribusi',
] as const;

export type MoreSubTab =
  | 'invoice'
  | 'customers'
  | 'profile'
  | 'backup'
  | 'template'
  | 'staff'
  | 'venue'
  | 'themes';

export interface CustomerContact {
  key: string;
  bookerName: string;
  clubName: string;
  phone: string;
  email: string;
  notes: string;
  updatedAt: number;
}

export interface UserProfile {
  fullName: string;
  email: string;
  phone: string;
  roleTitle: string;
  password?: string;
  pinCode: string;
  avatarDataUrl?: string;
}

export const DEFAULT_USER_PROFILE: UserProfile = {
  fullName: 'Pengelola Venue',
  email: 'rezafabianov1102@gmail.com',
  phone: '089676110421',
  roleTitle: 'Owner',
  password: 'Anjing11;',
  pinCode: '',
  avatarDataUrl: '',
};

export type StaffRole =
  | 'Owner'
  | 'Manager'
  | 'Staff'
  | 'Admin'
  | 'Kasir'
  | 'Parkir'
  | 'Maintenance'
  | 'Kebersihan';

export type StaffShift =
  | 'Pagi (08:00 - 15:00)'
  | 'Sore (15:00 - 22:00)'
  | 'Full Day';

export type StaffStatus = 'active' | 'inactive';

export interface StaffMember {
  id: string;
  name: string;
  role: StaffRole;
  shift: StaffShift;
  phone: string;
  email?: string;
  password?: string;
  status: StaffStatus;
  joinedDate: string;
}

export const STAFF_ROLES: StaffRole[] = [
  'Owner',
  'Manager',
  'Staff',
  'Admin',
  'Kasir',
  'Parkir',
  'Maintenance',
  'Kebersihan',
];

export const STAFF_SHIFTS: StaffShift[] = [
  'Pagi (08:00 - 15:00)',
  'Sore (15:00 - 22:00)',
  'Full Day',
];

export type RolePermissionKey =
  | 'view_finance'
  | 'export_report'
  | 'view_schedule'
  | 'manage_schedule'
  | 'view_invoice'
  | 'view_customers'
  | 'manage_template'
  | 'manage_staff'
  | 'manage_venue'
  | 'manage_backup';

export type RolePermissions = Record<RolePermissionKey, boolean>;

export type RolePermissionsMap = Record<StaffRole, RolePermissions>;

export interface RolePermissionDefinition {
  key: RolePermissionKey;
  label: string;
  description: string;
}

export const ROLE_PERMISSION_DEFINITIONS: RolePermissionDefinition[] = [
  {
    key: 'view_finance',
    label: 'Ringkasan Keuangan (Home)',
    description: 'Melihat grafik pemasukan, pengeluaran, dan cashflow venue.',
  },
  {
    key: 'export_report',
    label: 'Export & Cetak Laporan',
    description: 'Mengunduh laporan mingguan atau bulanan (PDF, Excel, CSV, PNG).',
  },
  {
    key: 'view_schedule',
    label: 'Lihat Jadwal Lapangan',
    description: 'Membuka kalender dan melihat daftar booking slot lapangan.',
  },
  {
    key: 'manage_schedule',
    label: 'Buat & Ubah Jadwal',
    description: 'Menambah booking baru, edit jadwal, dan reschedule slot.',
  },
  {
    key: 'view_invoice',
    label: 'Menu Invoice',
    description: 'Melihat tagihan Membership & Regular, menandai lunas, dan cetak PDF.',
  },
  {
    key: 'view_customers',
    label: 'Menu Pelanggan',
    description: 'Melihat data pelanggan, kontak, dan riwayat transaksi.',
  },
  {
    key: 'manage_template',
    label: 'Template Report',
    description: 'Mengatur kop laporan, format cetak, dan upload template.',
  },
  {
    key: 'manage_staff',
    label: 'Staff Management',
    description: 'Mengelola daftar staf, jabatan, shift, dan status aktif.',
  },
  {
    key: 'manage_venue',
    label: 'Venue Management',
    description: 'Mengatur jumlah lapangan, jam operasional, tarif, dan diskon.',
  },
  {
    key: 'manage_backup',
    label: 'Backup & Restore',
    description: 'Mencadangkan, memulihkan, atau menghapus data aplikasi.',
  },
];

function createPermissionSet(
  enabled: RolePermissionKey[]
): RolePermissions {
  return {
    view_finance: enabled.includes('view_finance'),
    export_report: enabled.includes('export_report'),
    view_schedule: enabled.includes('view_schedule'),
    manage_schedule: enabled.includes('manage_schedule'),
    view_invoice: enabled.includes('view_invoice'),
    view_customers: enabled.includes('view_customers'),
    manage_template: enabled.includes('manage_template'),
    manage_staff: enabled.includes('manage_staff'),
    manage_venue: enabled.includes('manage_venue'),
    manage_backup: enabled.includes('manage_backup'),
  };
}

export const ALL_ROLE_PERMISSION_KEYS: RolePermissionKey[] =
  ROLE_PERMISSION_DEFINITIONS.map((item) => item.key);

export const DEFAULT_ROLE_PERMISSIONS: RolePermissionsMap = {
  Owner: createPermissionSet(ALL_ROLE_PERMISSION_KEYS),
  Manager: createPermissionSet([
    'view_finance',
    'export_report',
    'view_schedule',
    'manage_schedule',
    'view_invoice',
    'view_customers',
    'manage_template',
    'manage_staff',
    'manage_venue',
  ]),
  Admin: createPermissionSet([
    'view_finance',
    'export_report',
    'view_schedule',
    'manage_schedule',
    'view_invoice',
    'view_customers',
    'manage_template',
  ]),
  Kasir: createPermissionSet([
    'view_finance',
    'view_schedule',
    'manage_schedule',
    'view_invoice',
    'view_customers',
  ]),
  Staff: createPermissionSet([
    'view_schedule',
    'manage_schedule',
    'view_customers',
  ]),
  Parkir: createPermissionSet(['view_schedule']),
  Maintenance: createPermissionSet(['view_schedule']),
  Kebersihan: createPermissionSet(['view_schedule']),
};

export function getEffectiveRolePermissions(
  map: RolePermissionsMap,
  role: StaffRole
): RolePermissions {
  if (role === 'Owner') {
    return DEFAULT_ROLE_PERMISSIONS.Owner;
  }
  return map[role] ?? DEFAULT_ROLE_PERMISSIONS[role];
}

export type UploadedFormulaRole =
  | 'total_income'
  | 'total_expense'
  | 'net_balance'
  | 'tx_count'
  | 'schedule_count'
  | 'formula_only';

export type UploadedTableColumnKey =
  | 'tx_date'
  | 'tx_type'
  | 'tx_title'
  | 'tx_category'
  | 'tx_location'
  | 'tx_pic'
  | 'tx_method'
  | 'tx_amount'
  | 'tx_income'
  | 'tx_expense'
  | 'tx_notes'
  | 'sch_playDate'
  | 'sch_category'
  | 'sch_bookerName'
  | 'sch_clubName'
  | 'sch_courts'
  | 'sch_timeSlots'
  | 'sch_paymentMethod'
  | 'sch_paymentDate'
  | 'sch_discount'
  | 'sch_discountNote';

export interface UploadedTemplateFormulaItem {
  sheetName: string;
  cellRef: string;
  formula: string;
  label: string;
  inferredRole: UploadedFormulaRole;
}

export interface UploadedTemplateTableColumn {
  colIndex: number;
  colLetter: string;
  headerText: string;
  field: UploadedTableColumnKey;
}

export interface UploadedTemplateTableMapping {
  sheetName: string;
  section: 'transactions' | 'schedules';
  headerRow: number; // 1-indexed
  dataStartRow: number; // 1-indexed
  dataEndRow: number | null; // 1-indexed max row before summary formulas, or null if unbounded
  columns: UploadedTemplateTableColumn[];
}

export interface UploadedTemplateMarginInfo {
  left: number; // inches
  right: number;
  top: number;
  bottom: number;
  header: number;
  footer: number;
}

export interface UploadedTemplateSummaryBindings {
  venueNameCell: string;
  periodRangeCell: string;
  totalIncomeCell: string;
  totalExpenseCell: string;
  netBalanceCell: string;
}

export interface UploadedTemplatePreviewCell {
  row: number; // 1-indexed
  col: number; // 1-indexed
  ref: string;
  text: string;
  formula?: string;
}

export type UploadedTemplateSource = 'template_upload' | 'booking_upload';

export interface UploadedReportTemplate {
  id: string;
  fileName: string;
  fileSize: number;
  fileExt: string;
  uploadedAt: number;
  source?: UploadedTemplateSource;
  importedRecordCount?: number;
  enabled: boolean;
  lockOriginalLayout: boolean;
  workbookBase64: string;
  sheetNames: string[];
  targetSheetName: string;
  rowCount: number;
  colCount: number;
  mergeCount: number;
  colWidthsCount: number;
  rowHeightsCount: number;
  margins: UploadedTemplateMarginInfo;
  detectedPaperSize?: 'a4' | 'a5' | 'letter' | 'f4';
  detectedOrientation?: 'portrait' | 'landscape';
  detectedHeaderTitle?: string;
  detectedSubHeader?: string;
  detectedFooterNote?: string;
  formulas: UploadedTemplateFormulaItem[];
  tableMappings: UploadedTemplateTableMapping[];
  summaryBindings: UploadedTemplateSummaryBindings;
  previewRows: UploadedTemplatePreviewCell[][];
}

export interface ReportTemplateSettings {
  headerTitle: string;
  subHeaderText: string;
  venueAddress: string;
  footerNote: string;
  defaultRangeMode: 'weekly' | 'monthly';
  defaultFormat: 'pdf' | 'csv' | 'excel' | 'png';
  defaultPaperSize: 'a4' | 'a5' | 'letter' | 'f4';
  defaultOrientation: 'portrait' | 'landscape';
  includeSummaryCards: boolean;
  includeTransactions: boolean;
  includeSchedules: boolean;
  includeDiscountDetails: boolean;
  showSignatures: boolean;
  signatureLeftLabel: string;
  signatureRightLabel: string;
  weeklyTemplateLibrary?: UploadedReportTemplate[];
  monthlyTemplateLibrary?: UploadedReportTemplate[];
  selectedWeeklyTemplateId?: string | null;
  selectedMonthlyTemplateId?: string | null;
  weeklyUploadedTemplate?: UploadedReportTemplate | null;
  monthlyUploadedTemplate?: UploadedReportTemplate | null;
  uploadedTemplate?: UploadedReportTemplate | null;
  invoiceLogoDataUrl?: string;
  invoiceHallName?: string;
  invoiceFooterText?: string;
  freeBookHighlightColor?: string;
}

export const DEFAULT_REPORT_TEMPLATE: ReportTemplateSettings = {
  headerTitle: 'LAPORAN PEMAKAIAN DAN PENDAPATAN LAPANGAN',
  subHeaderText: 'Rekap Pemakaian Lapangan & Pendapatan Operasional',
  venueAddress: 'Tangerang, Indonesia',
  footerNote: 'Dokumen dicetak resmi melalui sistem pencatatan SPIL.',
  defaultRangeMode: 'monthly',
  defaultFormat: 'pdf',
  defaultPaperSize: 'a4',
  defaultOrientation: 'landscape',
  includeSummaryCards: true,
  includeTransactions: true,
  includeSchedules: true,
  includeDiscountDetails: true,
  showSignatures: true,
  signatureLeftLabel: 'Admin Operasional',
  signatureRightLabel: 'Dibuat Oleh,',
  weeklyTemplateLibrary: [],
  monthlyTemplateLibrary: [],
  selectedWeeklyTemplateId: null,
  selectedMonthlyTemplateId: null,
  weeklyUploadedTemplate: null,
  monthlyUploadedTemplate: null,
  uploadedTemplate: null,
  invoiceLogoDataUrl: '',
  invoiceHallName: '',
  invoiceFooterText: '',
  freeBookHighlightColor: '#FEE2E2',
};

