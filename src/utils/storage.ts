import {
  ALL_ROLE_PERMISSION_KEYS,
  CustomerContact,
  DEFAULT_REPORT_TEMPLATE,
  DEFAULT_ROLE_PERMISSIONS,
  DEFAULT_THEME_SETTINGS,
  DEFAULT_USER_PROFILE,
  DEFAULT_VENUE_DISCOUNT_PRESETS,
  DEFAULT_VENUE_SETTINGS,
  MEMBERSHIP_DAYS,
  ReportTemplateSettings,
  RolePermissions,
  RolePermissionsMap,
  ScheduleBooking,
  SpilEntry,
  StaffMember,
  StaffRole,
  STAFF_ROLES,
  STAFF_SHIFTS,
  ThemeMode,
  ThemeSettings,
  UploadedReportTemplate,
  UserProfile,
  VenueDiscountPreset,
  VenuePriceRule,
  VenueSettings,
} from '../types/spil';
import { getIndonesianWeekday, getLocalIsoDate } from './format';

const ENTRIES_KEY = 'spil_entries_v1';
const INITIALIZED_KEY = 'spil_initialized_v3';
const THEME_KEY = 'spil_theme_mode';
const THEME_SETTINGS_KEY = 'spil_theme_settings_v4';
const LEGACY_THEME_SETTINGS_KEY = 'spil_theme_settings_v3';
const VENUE_SETTINGS_KEY = 'spil_venue_settings_v1';
const BOOKINGS_KEY = 'spil_bookings_v1';
const BOOKINGS_INITIALIZED_KEY = 'spil_bookings_initialized_v3';
const USER_PROFILE_KEY = 'spil_user_profile_v1';
const STAFF_KEY = 'spil_staff_v1';
const STAFF_INITIALIZED_KEY = 'spil_staff_initialized_v1';
const REPORT_TEMPLATE_KEY = 'spil_report_template_v1';
const SESSION_LOGGED_OUT_KEY = 'spil_session_logged_out_v1';
const CUSTOMER_CONTACTS_KEY = 'spil_customer_contacts_v1';
const ROLE_PERMISSIONS_KEY = 'spil_role_permissions_v1';
const ACTIVE_OPERATOR_KEY = 'spil_active_operator_v1';

export function buildSampleEntries(): SpilEntry[] {
  const now = Date.now();
  const seeds: {
    id: string;
    dayOffset: number;
    type: 'income' | 'expense';
    title: string;
    category: string;
    location: string;
    amount: number;
    method: 'Tunai' | 'QRIS' | 'Transfer';
    pic: string;
    notes: string;
  }[] = [
    {
      id: 'spil-sample-1',
      dayOffset: 0,
      type: 'income',
      title: 'Sewa Lapangan Shift Pagi – Bagas & Rizky',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01, Lapangan 04',
      amount: 1650000,
      method: 'QRIS',
      pic: 'Bagas Pratama',
      notes: 'Pelunasan booking pagi dan membership',
    },
    {
      id: 'spil-sample-2',
      dayOffset: 0,
      type: 'expense',
      title: 'Pembelian Shuttlecock & Grip Raket',
      category: 'Perlengkapan Lapangan',
      location: 'SPIL Arena',
      amount: 240000,
      method: 'Tunai',
      pic: 'Raka Pratama',
      notes: 'Stok kebutuhan operasional harian',
    },
    {
      id: 'spil-sample-3',
      dayOffset: -1,
      type: 'income',
      title: 'Pendapatan Booking Online AYO Indonesia',
      category: 'Setoran Lapangan',
      location: 'Lapangan 02, Lapangan 04',
      amount: 2150000,
      method: 'Transfer',
      pic: 'Santi Dewi',
      notes: 'Settlement otomatis AYO Indonesia',
    },
    {
      id: 'spil-sample-4',
      dayOffset: -1,
      type: 'expense',
      title: 'Konsumsi Tim Jaga Lapangan',
      category: 'Konsumsi Tim',
      location: 'SPIL Arena',
      amount: 195000,
      method: 'Tunai',
      pic: 'Dimas Saputra',
      notes: 'Makan malam 5 petugas shift sore-malam',
    },
    {
      id: 'spil-sample-5',
      dayOffset: -2,
      type: 'income',
      title: 'Setoran Sewa Lapangan & Turnamen Mini',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01, Lapangan 03, Lapangan 05',
      amount: 2480000,
      method: 'QRIS',
      pic: 'Yuda Saputra',
      notes: 'Rekap booking reguler dan paket komunitas',
    },
    {
      id: 'spil-sample-6',
      dayOffset: -2,
      type: 'expense',
      title: 'Servis Lampu & Kabel Lapangan 06',
      category: 'Perawatan & Servis',
      location: 'Lapangan 06',
      amount: 340000,
      method: 'QRIS',
      pic: 'Andi Kurniawan',
      notes: 'Penggantian 2 buah lampu LED sorot',
    },
    {
      id: 'spil-sample-7',
      dayOffset: -3,
      type: 'income',
      title: 'Iuran Membership Bulanan PB Garuda',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01, Lapangan 02',
      amount: 3100000,
      method: 'Transfer',
      pic: 'Hendra Kusuma',
      notes: 'Perpanjangan jadwal membership rutin',
    },
    {
      id: 'spil-sample-8',
      dayOffset: -4,
      type: 'income',
      title: 'Sewa Lapangan Malam – Komunitas Senja',
      category: 'Setoran Lapangan',
      location: 'Lapangan 03, Lapangan 04',
      amount: 1890000,
      method: 'QRIS',
      pic: 'Nanda Pratama',
      notes: 'Booking jam prime time 18.00 - 22.00',
    },
    {
      id: 'spil-sample-9',
      dayOffset: -5,
      type: 'income',
      title: 'Rekap Sewa Akhir Pekan Sesi Siang–Malam',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01 - 06',
      amount: 3450000,
      method: 'Transfer',
      pic: 'Andi Kurniawan',
      notes: 'Okupansi penuh akhir pekan',
    },
    {
      id: 'spil-sample-10',
      dayOffset: -5,
      type: 'expense',
      title: 'Pembersihan & Pemolesan Lantai Karpet',
      category: 'Perawatan & Servis',
      location: 'SPIL Arena',
      amount: 475000,
      method: 'Transfer',
      pic: 'Dimas Saputra',
      notes: 'Perawatan berkala mingguan',
    },
    {
      id: 'spil-sample-11',
      dayOffset: -6,
      type: 'income',
      title: 'Sewa Lapangan Minggu Pagi & Sore',
      category: 'Setoran Lapangan',
      location: 'Lapangan 02, Lapangan 05',
      amount: 2720000,
      method: 'QRIS',
      pic: 'Andi Kurniawan',
      notes: 'Gabungan transaksi QRIS dan online',
    },
    {
      id: 'spil-sample-12',
      dayOffset: -7,
      type: 'income',
      title: 'Setoran Harian Lapangan (Senin Lalu)',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01 - 04',
      amount: 1580000,
      method: 'QRIS',
      pic: 'Raka Pratama',
      notes: 'Transaksi regular Senin minggu lalu',
    },
    {
      id: 'spil-sample-13',
      dayOffset: -8,
      type: 'income',
      title: 'Booking Online AYO & Sewa Regular',
      category: 'Setoran Lapangan',
      location: 'Lapangan 02, Lapangan 06',
      amount: 1940000,
      method: 'Transfer',
      pic: 'Dimas Saputra',
      notes: 'Pencairan AYO Indonesia mingguan',
    },
    {
      id: 'spil-sample-14',
      dayOffset: -9,
      type: 'income',
      title: 'Sewa Lapangan & Penjualan Minuman',
      category: 'Penjualan Langsung',
      location: 'SPIL Arena',
      amount: 1730000,
      method: 'QRIS',
      pic: 'Raka Pratama',
      notes: 'Tambahan penjualan isotonik & air mineral',
    },
    {
      id: 'spil-sample-15',
      dayOffset: -10,
      type: 'income',
      title: 'Membership Klub Elang & Regular Sore',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01, Lapangan 03',
      amount: 2290000,
      method: 'Transfer',
      pic: 'Dika Maulana',
      notes: 'Pembayaran membership mingguan',
    },
    {
      id: 'spil-sample-16',
      dayOffset: -11,
      type: 'income',
      title: 'Sewa Lapangan Malam Jumat',
      category: 'Setoran Lapangan',
      location: 'Lapangan 04, Lapangan 05',
      amount: 2110000,
      method: 'QRIS',
      pic: 'Santi Dewi',
      notes: 'Slot penuh pukul 18.00 - 22.00',
    },
    {
      id: 'spil-sample-17',
      dayOffset: -12,
      type: 'income',
      title: 'Turnamen Internal & Sewa Umum',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01 - 06',
      amount: 3180000,
      method: 'Transfer',
      pic: 'Andi Kurniawan',
      notes: 'Event komunitas Sabtu minggu lalu',
    },
    {
      id: 'spil-sample-18',
      dayOffset: -13,
      type: 'income',
      title: 'Sewa Lapangan Minggu Malam',
      category: 'Setoran Lapangan',
      location: 'Lapangan 02, Lapangan 03',
      amount: 2360000,
      method: 'QRIS',
      pic: 'Dimas Saputra',
      notes: 'Rekap penutupan akhir pekan',
    },
    {
      id: 'spil-sample-19',
      dayOffset: -18,
      type: 'income',
      title: 'Setoran Sewa Lapangan Awal Bulan',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01 - 05',
      amount: 2850000,
      method: 'Transfer',
      pic: 'Raka Pratama',
      notes: 'Rekap minggu pertama bulan ini',
    },
    {
      id: 'spil-sample-20',
      dayOffset: -24,
      type: 'income',
      title: 'Rekap Pendapatan Akhir Bulan Lalu',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01 - 06',
      amount: 4250000,
      method: 'Transfer',
      pic: 'Raka Pratama',
      notes: 'Pelunasan membership & online booking',
    },
    {
      id: 'spil-sample-21',
      dayOffset: -30,
      type: 'income',
      title: 'Setoran Sewa Lapangan Bulan Lalu',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01 - 04',
      amount: 3820000,
      method: 'QRIS',
      pic: 'Andi Kurniawan',
      notes: 'Rekap bulanan bulan sebelumnya',
    },
    {
      id: 'spil-sample-22',
      dayOffset: -35,
      type: 'income',
      title: 'Iuran Membership Bulan Lalu',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01, Lapangan 02',
      amount: 3490000,
      method: 'Transfer',
      pic: 'Hendra Kusuma',
      notes: 'Pembayaran paket klub bulan lalu',
    },
    {
      id: 'spil-sample-23',
      dayOffset: -3,
      type: 'expense',
      title: 'Pembelian Air Mineral Galon & Es Batu',
      category: 'Konsumsi Tim',
      location: 'SPIL Arena',
      amount: 145000,
      method: 'Tunai',
      pic: 'Dika Maulana',
      notes: 'Kebutuhan kantin & petugas jaga',
    },
    {
      id: 'spil-sample-24',
      dayOffset: -4,
      type: 'expense',
      title: 'Pembayaran Tagihan Listrik Mingguan',
      category: 'Listrik & Utilitas',
      location: 'SPIL Arena',
      amount: 680000,
      method: 'Transfer',
      pic: 'Andi Kurniawan',
      notes: 'Token listrik prabayar panel utama',
    },
    {
      id: 'spil-sample-25',
      dayOffset: -6,
      type: 'expense',
      title: 'Sabun Pel, Disinfektan & Alat Kebersihan',
      category: 'Kebersihan Arena',
      location: 'SPIL Arena',
      amount: 210000,
      method: 'QRIS',
      pic: 'Santi Dewi',
      notes: 'Stok kebersihan toilet & ruang ganti',
    },
    {
      id: 'spil-sample-26',
      dayOffset: -7,
      type: 'expense',
      title: 'Penggantian Net Lapangan 03',
      category: 'Perlengkapan Lapangan',
      location: 'Lapangan 03',
      amount: 325000,
      method: 'QRIS',
      pic: 'Raka Pratama',
      notes: 'Net baru standar turnamen',
    },
    {
      id: 'spil-sample-27',
      dayOffset: -8,
      type: 'expense',
      title: 'Honor Pelatih Sparring Internal',
      category: 'Konsumsi Tim',
      location: 'Lapangan 02',
      amount: 275000,
      method: 'Transfer',
      pic: 'Andi Kurniawan',
      notes: 'Sesi latihan internal tim arena',
    },
    {
      id: 'spil-sample-28',
      dayOffset: -14,
      type: 'income',
      title: 'Pendapatan Booking Reguler Senin Pagi',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01, Lapangan 03',
      amount: 1420000,
      method: 'QRIS',
      pic: 'Dimas Saputra',
      notes: 'Sesi pagi hingga siang hari',
    },
    {
      id: 'spil-sample-29',
      dayOffset: -15,
      type: 'income',
      title: 'Pencairan Settlement AYO Indonesia',
      category: 'Setoran Lapangan',
      location: 'Lapangan 02, Lapangan 05',
      amount: 2180000,
      method: 'Transfer',
      pic: 'Santi Dewi',
      notes: 'Pembayaran booking online mingguan',
    },
    {
      id: 'spil-sample-30',
      dayOffset: -15,
      type: 'expense',
      title: 'Servis Kipas Blower & Ventilasi',
      category: 'Perawatan & Servis',
      location: 'Lapangan 04, Lapangan 05',
      amount: 410000,
      method: 'Transfer',
      pic: 'Dimas Saputra',
      notes: 'Pembersihan motor blower arena',
    },
    {
      id: 'spil-sample-31',
      dayOffset: -16,
      type: 'income',
      title: 'Penjualan Shuttlecock & Sewa Raket',
      category: 'Penjualan Langsung',
      location: 'SPIL Arena',
      amount: 890000,
      method: 'Tunai',
      pic: 'Raka Pratama',
      notes: 'Penjualan di meja kasir harian',
    },
    {
      id: 'spil-sample-32',
      dayOffset: -17,
      type: 'income',
      title: 'Iuran Membership Klub Bintang',
      category: 'Membership',
      location: 'Lapangan 06',
      amount: 1950000,
      method: 'Transfer',
      pic: 'Damar Wijaya',
      notes: 'Paket bulanan 4x pertemuan malam',
    },
    {
      id: 'spil-sample-33',
      dayOffset: -19,
      type: 'income',
      title: 'Sewa Lapangan Akhir Pekan Sesi Pagi',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01 - 04',
      amount: 2640000,
      method: 'QRIS',
      pic: 'Yuda Saputra',
      notes: 'Okupansi tinggi sesi 08.00 - 14.00',
    },
    {
      id: 'spil-sample-34',
      dayOffset: -20,
      type: 'income',
      title: 'Sewa Lapangan Minggu Sore & Malam',
      category: 'Setoran Lapangan',
      location: 'Lapangan 02, Lapangan 04, Lapangan 06',
      amount: 2490000,
      method: 'Transfer',
      pic: 'Andi Kurniawan',
      notes: 'Gabungan booking online dan QRIS',
    },
    {
      id: 'spil-sample-35',
      dayOffset: -20,
      type: 'expense',
      title: 'Pembelian Minuman Isotonik Stok Kantin',
      category: 'Konsumsi Tim',
      location: 'SPIL Arena',
      amount: 360000,
      method: 'QRIS',
      pic: 'Santi Dewi',
      notes: 'Restock kulkas minuman arena',
    },
    {
      id: 'spil-sample-36',
      dayOffset: -21,
      type: 'income',
      title: 'Setoran Harian Senin Minggu Ke-2',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01, Lapangan 02',
      amount: 1380000,
      method: 'QRIS',
      pic: 'Raka Pratama',
      notes: 'Booking reguler sore & malam',
    },
    {
      id: 'spil-sample-37',
      dayOffset: -22,
      type: 'income',
      title: 'Booking Online AYO & Komunitas Malam',
      category: 'Setoran Lapangan',
      location: 'Lapangan 03, Lapangan 05',
      amount: 1840000,
      method: 'Transfer',
      pic: 'Dimas Saputra',
      notes: 'Settlement otomatis AYO Indonesia',
    },
    {
      id: 'spil-sample-38',
      dayOffset: -23,
      type: 'income',
      title: 'Sewa Lapangan & Penjualan Grip',
      category: 'Penjualan Langsung',
      location: 'SPIL Arena',
      amount: 1520000,
      method: 'QRIS',
      pic: 'Dika Maulana',
      notes: 'Tambahan penjualan aksesoris raket',
    },
    {
      id: 'spil-sample-39',
      dayOffset: -25,
      type: 'income',
      title: 'Membership PB Nusantara & Reguler',
      category: 'Membership',
      location: 'Lapangan 02, Lapangan 04',
      amount: 2240000,
      method: 'Transfer',
      pic: 'Rama Putra',
      notes: 'Perpanjangan membership rutin',
    },
    {
      id: 'spil-sample-40',
      dayOffset: -26,
      type: 'income',
      title: 'Sewa Lapangan Akhir Pekan Sabtu',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01 - 06',
      amount: 3320000,
      method: 'QRIS',
      pic: 'Raka Pratama',
      notes: 'Turnamen persahabatan antarklub',
    },
    {
      id: 'spil-sample-41',
      dayOffset: -27,
      type: 'income',
      title: 'Setoran Sewa Lapangan Hari Minggu',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01 - 05',
      amount: 2910000,
      method: 'Transfer',
      pic: 'Andi Kurniawan',
      notes: 'Slot penuh pagi hingga malam',
    },
    {
      id: 'spil-sample-42',
      dayOffset: -27,
      type: 'expense',
      title: 'Tagihan Air PDAM & Kebersihan Mingguan',
      category: 'Listrik & Utilitas',
      location: 'SPIL Arena',
      amount: 495000,
      method: 'Transfer',
      pic: 'Santi Dewi',
      notes: 'Pembayaran rutin utilitas arena',
    },
    {
      id: 'spil-sample-43',
      dayOffset: -28,
      type: 'income',
      title: 'Booking Reguler Senin Bulan Lalu',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01, Lapangan 04',
      amount: 1470000,
      method: 'QRIS',
      pic: 'Raka Pratama',
      notes: 'Transaksi QRIS kasir utama',
    },
    {
      id: 'spil-sample-44',
      dayOffset: -29,
      type: 'income',
      title: 'Settlement AYO Indonesia Akhir Bulan',
      category: 'Setoran Lapangan',
      location: 'Lapangan 02, Lapangan 03',
      amount: 2050000,
      method: 'Transfer',
      pic: 'Santi Dewi',
      notes: 'Rekap booking online mingguan',
    },
    {
      id: 'spil-sample-45',
      dayOffset: -31,
      type: 'expense',
      title: 'Perbaikan Engsel Pintu Ruang Ganti',
      category: 'Perawatan & Servis',
      location: 'SPIL Arena',
      amount: 285000,
      method: 'Tunai',
      pic: 'Dimas Saputra',
      notes: 'Penggantian engsel dan kunci loker',
    },
    {
      id: 'spil-sample-46',
      dayOffset: -32,
      type: 'income',
      title: 'Sewa Lapangan & Turnamen Kantor',
      category: 'Setoran Lapangan',
      location: 'Lapangan 03, Lapangan 04, Lapangan 05',
      amount: 2680000,
      method: 'Transfer',
      pic: 'Yuda Saputra',
      notes: 'Booking korporat 4 jam berturut-turut',
    },
    {
      id: 'spil-sample-47',
      dayOffset: -33,
      type: 'income',
      title: 'Sewa Lapangan Jumat Malam Bulan Lalu',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01 - 06',
      amount: 2890000,
      method: 'QRIS',
      pic: 'Andi Kurniawan',
      notes: 'Jam prime time penuh',
    },
    {
      id: 'spil-sample-48',
      dayOffset: -34,
      type: 'income',
      title: 'Pendapatan Akhir Pekan Sabtu Bulan Lalu',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01 - 06',
      amount: 3560000,
      method: 'Transfer',
      pic: 'Andi Kurniawan',
      notes: 'Okupansi 95% sepanjang hari',
    },
    {
      id: 'spil-sample-49',
      dayOffset: -36,
      type: 'income',
      title: 'Setoran Reguler & Penjualan Shuttlecock',
      category: 'Penjualan Langsung',
      location: 'SPIL Arena',
      amount: 1620000,
      method: 'Tunai',
      pic: 'Raka Pratama',
      notes: 'Penjualan langsung 12 slop shuttlecock',
    },
    {
      id: 'spil-sample-50',
      dayOffset: -37,
      type: 'expense',
      title: 'Pembelian Lampu Cadangan & Kabel Roll',
      category: 'Perlengkapan Lapangan',
      location: 'SPIL Arena',
      amount: 430000,
      method: 'QRIS',
      pic: 'Dimas Saputra',
      notes: 'Persiapan stok maintenance',
    },
    {
      id: 'spil-sample-51',
      dayOffset: -38,
      type: 'income',
      title: 'Iuran Membership Klub Elang Bulan Lalu',
      category: 'Membership',
      location: 'Lapangan 02',
      amount: 1750000,
      method: 'Transfer',
      pic: 'Dika Maulana',
      notes: 'Paket rutin pagi hari',
    },
    {
      id: 'spil-sample-52',
      dayOffset: -39,
      type: 'income',
      title: 'Booking Online AYO Tengah Bulan Lalu',
      category: 'Setoran Lapangan',
      location: 'Lapangan 04, Lapangan 05',
      amount: 1980000,
      method: 'Transfer',
      pic: 'Santi Dewi',
      notes: 'Pencairan mingguan AYO Indonesia',
    },
    {
      id: 'spil-sample-53',
      dayOffset: -40,
      type: 'income',
      title: 'Sewa Lapangan Malam Komunitas Senja',
      category: 'Setoran Lapangan',
      location: 'Lapangan 03, Lapangan 04',
      amount: 1840000,
      method: 'QRIS',
      pic: 'Nanda Pratama',
      notes: 'Booking rutin malam minggu lalu',
    },
    {
      id: 'spil-sample-54',
      dayOffset: -41,
      type: 'income',
      title: 'Setoran Akhir Pekan Minggu Bulan Lalu',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01 - 05',
      amount: 3120000,
      method: 'QRIS',
      pic: 'Santi Dewi',
      notes: 'Rekap sesi pagi hingga malam',
    },
    {
      id: 'spil-sample-55',
      dayOffset: -42,
      type: 'expense',
      title: 'Servis Pompa Air & Bersih Tandon',
      category: 'Perawatan & Servis',
      location: 'SPIL Arena',
      amount: 310000,
      method: 'Tunai',
      pic: 'Andi Kurniawan',
      notes: 'Perawatan rutin kamar mandi',
    },
    {
      id: 'spil-sample-56',
      dayOffset: -43,
      type: 'income',
      title: 'Pendapatan Sewa Lapangan Awal Bulan Lalu',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01, Lapangan 03',
      amount: 1590000,
      method: 'QRIS',
      pic: 'Raka Pratama',
      notes: 'Transaksi reguler hari kerja',
    },
    {
      id: 'spil-sample-57',
      dayOffset: -44,
      type: 'income',
      title: 'Booking Online AYO & Sewa Raket',
      category: 'Setoran Lapangan',
      location: 'Lapangan 02, Lapangan 06',
      amount: 2140000,
      method: 'Transfer',
      pic: 'Santi Dewi',
      notes: 'Pencairan otomatis AYO Indonesia',
    },
    {
      id: 'spil-sample-58',
      dayOffset: -45,
      type: 'income',
      title: 'Membership PB Melati & PB Cendrawasih',
      category: 'Membership',
      location: 'Lapangan 01, Lapangan 05',
      amount: 2860000,
      method: 'Transfer',
      pic: 'Nadia Putri',
      notes: 'Pembayaran paket bulanan klub',
    },
    {
      id: 'spil-sample-59',
      dayOffset: -46,
      type: 'expense',
      title: 'Pembelian Pita Garis Lapangan & Lakban',
      category: 'Perlengkapan Lapangan',
      location: 'Lapangan 01 - 06',
      amount: 265000,
      method: 'QRIS',
      pic: 'Dimas Saputra',
      notes: 'Perbaikan garis batas karpet',
    },
    {
      id: 'spil-sample-60',
      dayOffset: -47,
      type: 'income',
      title: 'Sewa Lapangan Sore & Penjualan Minuman',
      category: 'Penjualan Langsung',
      location: 'SPIL Arena',
      amount: 1710000,
      method: 'Tunai',
      pic: 'Dika Maulana',
      notes: 'Rekap kasir shift sore',
    },
    {
      id: 'spil-sample-61',
      dayOffset: -48,
      type: 'income',
      title: 'Setoran Turnamen Komunitas Bulan Lalu',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01 - 06',
      amount: 3680000,
      method: 'Transfer',
      pic: 'Yuda Saputra',
      notes: 'Event internal komunitas akhir pekan',
    },
    {
      id: 'spil-sample-62',
      dayOffset: -49,
      type: 'income',
      title: 'Sewa Lapangan Minggu Bulan Lalu',
      category: 'Setoran Lapangan',
      location: 'Lapangan 02, Lapangan 04, Lapangan 05',
      amount: 2540000,
      method: 'QRIS',
      pic: 'Raka Pratama',
      notes: 'Transaksi QRIS & tunai harian',
    },
    {
      id: 'spil-sample-63',
      dayOffset: -50,
      type: 'expense',
      title: 'Token Listrik & Internet Wi-Fi Arena',
      category: 'Listrik & Utilitas',
      location: 'SPIL Arena',
      amount: 790000,
      method: 'Transfer',
      pic: 'Andi Kurniawan',
      notes: 'Pembayaran utilitas bulanan',
    },
    {
      id: 'spil-sample-64',
      dayOffset: -51,
      type: 'income',
      title: 'Setoran Harian Senin Awal Bulan Lalu',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01, Lapangan 02',
      amount: 1490000,
      method: 'QRIS',
      pic: 'Raka Pratama',
      notes: 'Booking malam hari penuh',
    },
    {
      id: 'spil-sample-65',
      dayOffset: -52,
      type: 'income',
      title: 'Booking Online AYO Awal Bulan Lalu',
      category: 'Setoran Lapangan',
      location: 'Lapangan 03, Lapangan 06',
      amount: 1920000,
      method: 'Transfer',
      pic: 'Santi Dewi',
      notes: 'Settlement mingguan AYO Indonesia',
    },
    {
      id: 'spil-sample-66',
      dayOffset: -53,
      type: 'income',
      title: 'Penjualan Grip Handuk & Kok Latihan',
      category: 'Penjualan Langsung',
      location: 'SPIL Arena',
      amount: 940000,
      method: 'Tunai',
      pic: 'Dika Maulana',
      notes: 'Pembelian peserta latihan rutin',
    },
    {
      id: 'spil-sample-67',
      dayOffset: -54,
      type: 'income',
      title: 'Iuran Membership PB Rajawali Bulan Lalu',
      category: 'Membership',
      location: 'Lapangan 05',
      amount: 1850000,
      method: 'Transfer',
      pic: 'Rendra Wijaya',
      notes: 'Paket malam Jumat bulan lalu',
    },
    {
      id: 'spil-sample-68',
      dayOffset: -55,
      type: 'expense',
      title: 'Kebersihan Karpet & Cuci Tirai Arena',
      category: 'Kebersihan Arena',
      location: 'SPIL Arena',
      amount: 380000,
      method: 'QRIS',
      pic: 'Dimas Saputra',
      notes: 'Pembersihan menyeluruh awal bulan lalu',
    },
    {
      id: 'spil-sample-69',
      dayOffset: -56,
      type: 'income',
      title: 'Sewa Lapangan Akhir Pekan Bulan Lalu',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01 - 06',
      amount: 3390000,
      method: 'Transfer',
      pic: 'Andi Kurniawan',
      notes: 'Okupansi tinggi sesi siang-malam',
    },
    {
      id: 'spil-sample-70',
      dayOffset: -57,
      type: 'income',
      title: 'Sewa Lapangan Minggu Sore Bulan Lalu',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01, Lapangan 03, Lapangan 04',
      amount: 2420000,
      method: 'QRIS',
      pic: 'Andi Kurniawan',
      notes: 'Gabungan transaksi regular & membership',
    },
    {
      id: 'spil-sample-71',
      dayOffset: -58,
      type: 'expense',
      title: 'Konsumsi Lembur Karyawan Turnamen',
      category: 'Konsumsi Tim',
      location: 'SPIL Arena',
      amount: 225000,
      method: 'Tunai',
      pic: 'Raka Pratama',
      notes: 'Makan malam panitia & petugas lapangan',
    },
    {
      id: 'spil-sample-72',
      dayOffset: -59,
      type: 'income',
      title: 'Rekap Pembuka Sewa Lapangan Bulan Lalu',
      category: 'Setoran Lapangan',
      location: 'Lapangan 01 - 05',
      amount: 2610000,
      method: 'Transfer',
      pic: 'Yuda Saputra',
      notes: 'Setoran awal periode bulan lalu',
    },
  ];

  return seeds.map((item, idx) => ({
    id: item.id,
    type: item.type,
    date: getLocalIsoDate(item.dayOffset),
    title: item.title,
    category: item.category,
    location: item.location,
    amount: item.amount,
    method: item.method,
    pic: item.pic,
    notes: item.notes,
    createdAt: now - idx * 1000 * 60 * 60,
  }));
}

export function buildSampleBookings(): ScheduleBooking[] {
  const now = Date.now();
  const seeds: {
    id: string;
    dayOffset: number;
    timeSlots: string[];
    courts: string[];
    bookerName: string;
    clubName?: string;
    scheduleType: 'regular' | 'membership' | 'internal';
    paymentMethod: string;
  }[] = [
    // Hari Ini (dayOffset: 0)
    {
      id: 'res-01',
      dayOffset: 0,
      timeSlots: ['08:00 - 09:00', '09:00 - 10:00'],
      courts: ['Lapangan 04'],
      bookerName: 'Bagas Pratama',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-02',
      dayOffset: 0,
      timeSlots: ['08:00 - 09:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Rizky Ramadhan',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-03',
      dayOffset: 0,
      timeSlots: ['08:00 - 09:00', '09:00 - 10:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Dika Maulana',
      clubName: 'Klub Elang',
      scheduleType: 'membership',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-04',
      dayOffset: 0,
      timeSlots: ['09:00 - 10:00', '10:00 - 11:00'],
      courts: ['Lapangan 03'],
      bookerName: 'Fajar Nugroho',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-05',
      dayOffset: 0,
      timeSlots: ['10:00 - 11:00', '11:00 - 12:00'],
      courts: ['Lapangan 05'],
      bookerName: 'Siti Rahma',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-06',
      dayOffset: 0,
      timeSlots: ['10:00 - 11:00', '11:00 - 12:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Hendra Kusuma',
      clubName: 'PB Garuda',
      scheduleType: 'membership',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-06b',
      dayOffset: 0,
      timeSlots: ['12:00 - 13:00', '13:00 - 14:00'],
      courts: ['Lapangan 05', 'Lapangan 06'],
      bookerName: 'Turnamen Mini Komunitas',
      clubName: 'Komunitas Shuttle',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-06c',
      dayOffset: 0,
      timeSlots: ['14:00 - 15:00', '15:00 - 16:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Maintenance Lampu',
      scheduleType: 'internal',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-07',
      dayOffset: 0,
      timeSlots: ['13:00 - 14:00', '14:00 - 15:00'],
      courts: ['Lapangan 04'],
      bookerName: 'Kevin Santoso',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-08',
      dayOffset: 0,
      timeSlots: ['13:00 - 14:00', '14:00 - 15:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Aldi Firmansyah',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-09',
      dayOffset: 0,
      timeSlots: ['15:00 - 16:00', '16:00 - 17:00'],
      courts: ['Lapangan 06'],
      bookerName: 'Bima Sakti',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-09b',
      dayOffset: 0,
      timeSlots: ['15:00 - 16:00', '16:00 - 17:00'],
      courts: ['Lapangan 03'],
      bookerName: 'Latihan Tim SPIL',
      scheduleType: 'internal',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-10',
      dayOffset: 0,
      timeSlots: ['17:00 - 18:00', '18:00 - 19:00'],
      courts: ['Lapangan 03'],
      bookerName: 'Ilham Saputra',
      scheduleType: 'membership',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-10b',
      dayOffset: 0,
      timeSlots: ['18:00 - 19:00', '19:00 - 20:00'],
      courts: ['Lapangan 04'],
      bookerName: 'Nanda Pratama',
      clubName: 'Komunitas Senja',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-11',
      dayOffset: 0,
      timeSlots: ['19:00 - 20:00', '20:00 - 21:00'],
      courts: ['Lapangan 05'],
      bookerName: 'Farhan Azhari',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-12',
      dayOffset: 0,
      timeSlots: ['19:00 - 20:00', '20:00 - 21:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Arif Budiman',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-12b',
      dayOffset: 0,
      timeSlots: ['19:00 - 20:00', '20:00 - 21:00'],
      courts: ['Lapangan 06'],
      bookerName: 'Damar Wijaya',
      clubName: 'PB Bintang',
      scheduleType: 'membership',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-12c',
      dayOffset: 0,
      timeSlots: ['20:00 - 21:00', '21:00 - 22:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Bagus Setiawan',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },

    // Besok (dayOffset: 1)
    {
      id: 'res-13',
      dayOffset: 1,
      timeSlots: ['08:00 - 09:00', '09:00 - 10:00'],
      courts: ['Lapangan 03'],
      bookerName: 'Naufal Hakim',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-14',
      dayOffset: 1,
      timeSlots: ['08:00 - 09:00', '09:00 - 10:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Yoga Permana',
      scheduleType: 'membership',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-14b',
      dayOffset: 1,
      timeSlots: ['09:00 - 10:00', '10:00 - 11:00'],
      courts: ['Lapangan 05'],
      bookerName: 'Citra Lestari',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-15',
      dayOffset: 1,
      timeSlots: ['10:00 - 11:00', '11:00 - 12:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Taufik Hidayat',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-15b',
      dayOffset: 1,
      timeSlots: ['13:00 - 14:00', '14:00 - 15:00'],
      courts: ['Lapangan 03'],
      bookerName: 'Larasati Dewi',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-16',
      dayOffset: 1,
      timeSlots: ['14:00 - 15:00', '15:00 - 16:00'],
      courts: ['Lapangan 06'],
      bookerName: 'Andra Wijaya',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-16b',
      dayOffset: 1,
      timeSlots: ['15:00 - 16:00', '16:00 - 17:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Sparring Pelatih',
      scheduleType: 'internal',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-17',
      dayOffset: 1,
      timeSlots: ['16:00 - 17:00', '17:00 - 18:00'],
      courts: ['Lapangan 04'],
      bookerName: 'Reza Pahlevi',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-18',
      dayOffset: 1,
      timeSlots: ['18:00 - 19:00', '19:00 - 20:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Rama Putra',
      clubName: 'PB Nusantara',
      scheduleType: 'membership',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-18b',
      dayOffset: 1,
      timeSlots: ['18:00 - 19:00', '19:00 - 20:00'],
      courts: ['Lapangan 06'],
      bookerName: 'Bintang Timur',
      clubName: 'Bintang Club',
      scheduleType: 'membership',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-18c',
      dayOffset: 1,
      timeSlots: ['19:00 - 20:00', '20:00 - 21:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Gading Pratama',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-19',
      dayOffset: 1,
      timeSlots: ['20:00 - 21:00', '21:00 - 22:00'],
      courts: ['Lapangan 05'],
      bookerName: 'Dimas Prayoga',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },

    // 2 Hari Lagi (dayOffset: 2)
    {
      id: 'res-20',
      dayOffset: 2,
      timeSlots: ['09:00 - 10:00', '10:00 - 11:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Gilang Mahendra',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-21',
      dayOffset: 2,
      timeSlots: ['09:00 - 10:00', '10:00 - 11:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Bayu Setiawan',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-22',
      dayOffset: 2,
      timeSlots: ['13:00 - 14:00', '14:00 - 15:00'],
      courts: ['Lapangan 05'],
      bookerName: 'Nadia Putri',
      clubName: 'PB Melati',
      scheduleType: 'membership',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-22b',
      dayOffset: 2,
      timeSlots: ['14:00 - 15:00', '15:00 - 16:00'],
      courts: ['Lapangan 04'],
      bookerName: 'Arman Maulana',
      scheduleType: 'membership',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-23',
      dayOffset: 2,
      timeSlots: ['17:00 - 18:00', '18:00 - 19:00'],
      courts: ['Lapangan 03'],
      bookerName: 'Wahyu Hidayat',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-23b',
      dayOffset: 2,
      timeSlots: ['18:00 - 19:00', '19:00 - 20:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Cek Net & Garis',
      scheduleType: 'internal',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-24',
      dayOffset: 2,
      timeSlots: ['19:00 - 20:00', '20:00 - 21:00'],
      courts: ['Lapangan 04'],
      bookerName: 'Zaki Mubarak',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },

    // 3 Hari Lagi (dayOffset: 3)
    {
      id: 'res-25',
      dayOffset: 3,
      timeSlots: ['08:00 - 09:00', '09:00 - 10:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Rian Kurniawan',
      clubName: 'PB Cendrawasih',
      scheduleType: 'membership',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-25b',
      dayOffset: 3,
      timeSlots: ['10:00 - 11:00', '11:00 - 12:00'],
      courts: ['Lapangan 03'],
      bookerName: 'Briefing Karyawan',
      scheduleType: 'internal',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-26',
      dayOffset: 3,
      timeSlots: ['11:00 - 12:00', '12:00 - 13:00'],
      courts: ['Lapangan 06'],
      bookerName: 'Teguh Santoso',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-27',
      dayOffset: 3,
      timeSlots: ['16:00 - 17:00', '17:00 - 18:00'],
      courts: ['Lapangan 03'],
      bookerName: 'Fikri Alamsyah',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-28',
      dayOffset: 3,
      timeSlots: ['16:00 - 17:00', '17:00 - 18:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Dewi Lestari',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-28b',
      dayOffset: 3,
      timeSlots: ['19:00 - 20:00', '20:00 - 21:00'],
      courts: ['Lapangan 04'],
      bookerName: 'Dani Ramadhan',
      scheduleType: 'membership',
      paymentMethod: 'Via AYO Indonesia',
    },

    // 4 Hari Lagi (dayOffset: 4)
    {
      id: 'res-29',
      dayOffset: 4,
      timeSlots: ['09:00 - 10:00', '10:00 - 11:00'],
      courts: ['Lapangan 04'],
      bookerName: 'Hafiz Maulana',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-29b',
      dayOffset: 4,
      timeSlots: ['13:00 - 14:00', '14:00 - 15:00'],
      courts: ['Lapangan 03'],
      bookerName: 'Perawatan Lantai',
      scheduleType: 'internal',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-30',
      dayOffset: 4,
      timeSlots: ['15:00 - 16:00', '16:00 - 17:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Prasetyo Adi',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-31',
      dayOffset: 4,
      timeSlots: ['18:00 - 19:00', '19:00 - 20:00'],
      courts: ['Lapangan 05'],
      bookerName: 'Rendra Wijaya',
      clubName: 'PB Rajawali',
      scheduleType: 'membership',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-32',
      dayOffset: 4,
      timeSlots: ['18:00 - 19:00', '19:00 - 20:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Surya Darma',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-32b',
      dayOffset: 4,
      timeSlots: ['19:00 - 20:00', '20:00 - 21:00'],
      courts: ['Lapangan 03'],
      bookerName: 'Fajar Pratama',
      scheduleType: 'membership',
      paymentMethod: 'QRIS',
    },

    // 5 Hari Lagi (dayOffset: 5)
    {
      id: 'res-33',
      dayOffset: 5,
      timeSlots: ['08:00 - 09:00', '09:00 - 10:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Adi Nugroho',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-34',
      dayOffset: 5,
      timeSlots: ['10:00 - 11:00', '11:00 - 12:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Rina Kartika',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-35',
      dayOffset: 5,
      timeSlots: ['13:00 - 14:00', '14:00 - 15:00'],
      courts: ['Lapangan 04'],
      bookerName: 'Latihan Rutin Staf',
      scheduleType: 'internal',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-36',
      dayOffset: 5,
      timeSlots: ['18:00 - 19:00', '19:00 - 20:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Andre Susanto',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },

    // 6 Hari Lagi (dayOffset: 6)
    {
      id: 'res-37',
      dayOffset: 6,
      timeSlots: ['09:00 - 10:00', '10:00 - 11:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Yudi Hartono',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-38',
      dayOffset: 6,
      timeSlots: ['13:00 - 14:00', '14:00 - 15:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Siska Wulandari',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-39',
      dayOffset: 6,
      timeSlots: ['16:00 - 17:00', '17:00 - 18:00'],
      courts: ['Lapangan 06'],
      bookerName: 'Evaluasi Mingguan',
      scheduleType: 'internal',
      paymentMethod: 'QRIS',
    },

    // 1 - 2 Hari Sebelumnya (dayOffset: -1, -2)
    {
      id: 'res-p1',
      dayOffset: -1,
      timeSlots: ['09:00 - 10:00', '10:00 - 11:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Raka Pratama',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-p2',
      dayOffset: -1,
      timeSlots: ['14:00 - 15:00', '15:00 - 16:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Santi Dewi',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-p3',
      dayOffset: -2,
      timeSlots: ['10:00 - 11:00', '11:00 - 12:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Yuda Saputra',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-p4',
      dayOffset: -2,
      timeSlots: ['09:00 - 10:00', '10:00 - 11:00'],
      courts: ['Lapangan 06'],
      bookerName: 'Pengecekan Lapangan',
      scheduleType: 'internal',
      paymentMethod: 'QRIS',
    },

    // Tambahan 50 Data Dummy Jadwal & Reservasi (res-40 s.d. res-89)
    // Tambahan Hari Ini (dayOffset: 0)
    {
      id: 'res-40',
      dayOffset: 0,
      timeSlots: ['16:00 - 17:00', '17:00 - 18:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Rizky Maulana',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-41',
      dayOffset: 0,
      timeSlots: ['10:00 - 11:00', '11:00 - 12:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Hendra Gunawan',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-42',
      dayOffset: 0,
      timeSlots: ['19:00 - 20:00', '20:00 - 21:00'],
      courts: ['Lapangan 03'],
      bookerName: 'Putri Ayuningtyas',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-43',
      dayOffset: 0,
      timeSlots: ['20:00 - 21:00', '21:00 - 22:00'],
      courts: ['Lapangan 04'],
      bookerName: 'Galih Pratama',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-44',
      dayOffset: 0,
      timeSlots: ['21:00 - 22:00'],
      courts: ['Lapangan 05'],
      bookerName: 'Fikri Ramadhan',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },

    // Tambahan Besok (dayOffset: 1)
    {
      id: 'res-45',
      dayOffset: 1,
      timeSlots: ['11:00 - 12:00', '12:00 - 13:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Bagas Kurniawan',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-46',
      dayOffset: 1,
      timeSlots: ['17:00 - 18:00', '18:00 - 19:00'],
      courts: ['Lapangan 03'],
      bookerName: 'Maya Kartika',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-47',
      dayOffset: 1,
      timeSlots: ['09:00 - 10:00', '10:00 - 11:00'],
      courts: ['Lapangan 04'],
      bookerName: 'Agus Salim',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-48',
      dayOffset: 1,
      timeSlots: ['19:00 - 20:00', '20:00 - 21:00'],
      courts: ['Lapangan 04'],
      bookerName: 'Nadia Safitri',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-49',
      dayOffset: 1,
      timeSlots: ['14:00 - 15:00', '15:00 - 16:00'],
      courts: ['Lapangan 05'],
      bookerName: 'Rino Prakoso',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },

    // Tambahan 2 Hari Lagi (dayOffset: 2)
    {
      id: 'res-50',
      dayOffset: 2,
      timeSlots: ['15:00 - 16:00', '16:00 - 17:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Kevin Hartono',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-51',
      dayOffset: 2,
      timeSlots: ['13:00 - 14:00', '14:00 - 15:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Deni Irawan',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-52',
      dayOffset: 2,
      timeSlots: ['10:00 - 11:00', '11:00 - 12:00'],
      courts: ['Lapangan 03'],
      bookerName: 'Wulan Dari',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-53',
      dayOffset: 2,
      timeSlots: ['18:00 - 19:00', '19:00 - 20:00'],
      courts: ['Lapangan 05'],
      bookerName: 'Tama Wijaya',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-54',
      dayOffset: 2,
      timeSlots: ['19:00 - 20:00', '20:00 - 21:00'],
      courts: ['Lapangan 06'],
      bookerName: 'Sari Melati',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },

    // Tambahan 3 Hari Lagi (dayOffset: 3)
    {
      id: 'res-55',
      dayOffset: 3,
      timeSlots: ['14:00 - 15:00', '15:00 - 16:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Rizal Fahmi',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-56',
      dayOffset: 3,
      timeSlots: ['19:00 - 20:00', '20:00 - 21:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Bella Permata',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-57',
      dayOffset: 3,
      timeSlots: ['19:00 - 20:00', '20:00 - 21:00'],
      courts: ['Lapangan 03'],
      bookerName: 'Fauzan Akbar',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-58',
      dayOffset: 3,
      timeSlots: ['09:00 - 10:00', '10:00 - 11:00'],
      courts: ['Lapangan 05'],
      bookerName: 'Dian Pertiwi',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-59',
      dayOffset: 3,
      timeSlots: ['18:00 - 19:00', '19:00 - 20:00'],
      courts: ['Lapangan 06'],
      bookerName: 'Lukman Hakim',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },

    // Tambahan 4 Hari Lagi (dayOffset: 4)
    {
      id: 'res-60',
      dayOffset: 4,
      timeSlots: ['19:00 - 20:00', '20:00 - 21:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Raka Mahesa',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-61',
      dayOffset: 4,
      timeSlots: ['10:00 - 11:00', '11:00 - 12:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Indra Lesmana',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-62',
      dayOffset: 4,
      timeSlots: ['16:00 - 17:00', '17:00 - 18:00'],
      courts: ['Lapangan 04'],
      bookerName: 'Tara Kusuma',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-63',
      dayOffset: 4,
      timeSlots: ['13:00 - 14:00', '14:00 - 15:00'],
      courts: ['Lapangan 05'],
      bookerName: 'Bayu Anggara',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-64',
      dayOffset: 4,
      timeSlots: ['20:00 - 21:00', '21:00 - 22:00'],
      courts: ['Lapangan 06'],
      bookerName: 'Novianti Putri',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },

    // Tambahan 5 Hari Lagi (dayOffset: 5)
    {
      id: 'res-65',
      dayOffset: 5,
      timeSlots: ['09:00 - 10:00', '10:00 - 11:00'],
      courts: ['Lapangan 03'],
      bookerName: 'Ahmad Fauzi',
      clubName: 'PB Kencana',
      scheduleType: 'membership',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-66',
      dayOffset: 5,
      timeSlots: ['19:00 - 20:00', '20:00 - 21:00'],
      courts: ['Lapangan 04'],
      bookerName: 'Chandra Putra',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-67',
      dayOffset: 5,
      timeSlots: ['15:00 - 16:00', '16:00 - 17:00'],
      courts: ['Lapangan 05'],
      bookerName: 'Dewi Anggraini',
      clubName: 'Klub Bintang',
      scheduleType: 'membership',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-68',
      dayOffset: 5,
      timeSlots: ['18:00 - 19:00', '19:00 - 20:00'],
      courts: ['Lapangan 06'],
      bookerName: 'Hadi Susilo',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-69',
      dayOffset: 5,
      timeSlots: ['16:00 - 17:00', '17:00 - 18:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Seno Aji',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },

    // Tambahan 6 Hari Lagi (dayOffset: 6)
    {
      id: 'res-70',
      dayOffset: 6,
      timeSlots: ['10:00 - 11:00', '11:00 - 12:00'],
      courts: ['Lapangan 03'],
      bookerName: 'Raka Permadi',
      clubName: 'PB Angkasa',
      scheduleType: 'membership',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-71',
      dayOffset: 6,
      timeSlots: ['14:00 - 15:00', '15:00 - 16:00'],
      courts: ['Lapangan 04'],
      bookerName: 'Budi Santoso',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-72',
      dayOffset: 6,
      timeSlots: ['18:00 - 19:00', '19:00 - 20:00'],
      courts: ['Lapangan 05'],
      bookerName: 'Vina Maharani',
      clubName: 'Komunitas Pagi',
      scheduleType: 'membership',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-73',
      dayOffset: 6,
      timeSlots: ['19:00 - 20:00', '20:00 - 21:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Eko Prasetyo',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-74',
      dayOffset: 6,
      timeSlots: ['17:00 - 18:00', '18:00 - 19:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Irfan Maulana',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },

    // Minggu Depan (dayOffset: 7 s.d. 11)
    {
      id: 'res-75',
      dayOffset: 7,
      timeSlots: ['18:00 - 19:00', '19:00 - 20:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Yogi Pratama',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-76',
      dayOffset: 7,
      timeSlots: ['15:00 - 16:00', '16:00 - 17:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Rama Hidayat',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-77',
      dayOffset: 7,
      timeSlots: ['09:00 - 10:00', '10:00 - 11:00'],
      courts: ['Lapangan 04'],
      bookerName: 'Intan Permatasari',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-78',
      dayOffset: 7,
      timeSlots: ['19:00 - 20:00', '20:00 - 21:00'],
      courts: ['Lapangan 05'],
      bookerName: 'Gilang Ramadhan',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-79',
      dayOffset: 8,
      timeSlots: ['09:00 - 10:00', '10:00 - 11:00'],
      courts: ['Lapangan 03'],
      bookerName: 'Wahyu Nugraha',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-80',
      dayOffset: 8,
      timeSlots: ['17:00 - 18:00', '18:00 - 19:00'],
      courts: ['Lapangan 04'],
      bookerName: 'Lia Puspita',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-81',
      dayOffset: 8,
      timeSlots: ['19:00 - 20:00', '20:00 - 21:00'],
      courts: ['Lapangan 05'],
      bookerName: 'Andika Pratama',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-82',
      dayOffset: 9,
      timeSlots: ['10:00 - 11:00', '11:00 - 12:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Cahya Ramadhan',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-83',
      dayOffset: 9,
      timeSlots: ['18:00 - 19:00', '19:00 - 20:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Robby Wijaya',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-84',
      dayOffset: 9,
      timeSlots: ['16:00 - 17:00', '17:00 - 18:00'],
      courts: ['Lapangan 06'],
      bookerName: 'Cek Rutin Lapangan',
      scheduleType: 'internal',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-85',
      dayOffset: 10,
      timeSlots: ['11:00 - 12:00', '12:00 - 13:00'],
      courts: ['Lapangan 02'],
      bookerName: 'Farida Hanum',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-86',
      dayOffset: 10,
      timeSlots: ['18:00 - 19:00', '19:00 - 20:00'],
      courts: ['Lapangan 03'],
      bookerName: 'Dimas Setiadi',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-87',
      dayOffset: 10,
      timeSlots: ['15:00 - 16:00', '16:00 - 17:00'],
      courts: ['Lapangan 05'],
      bookerName: 'Naufal Azka',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
    {
      id: 'res-88',
      dayOffset: 11,
      timeSlots: ['19:00 - 20:00', '20:00 - 21:00'],
      courts: ['Lapangan 01'],
      bookerName: 'Teguh Prasetyo',
      scheduleType: 'regular',
      paymentMethod: 'QRIS',
    },
    {
      id: 'res-89',
      dayOffset: 11,
      timeSlots: ['16:00 - 17:00', '17:00 - 18:00'],
      courts: ['Lapangan 04'],
      bookerName: 'Siti Nurhaliza',
      scheduleType: 'regular',
      paymentMethod: 'Via AYO Indonesia',
    },
  ];

  return seeds.map((item, idx) => {
    const playDate = getLocalIsoDate(item.dayOffset);
    const isMembership = item.scheduleType === 'membership';
    const courtTimeSlots: Record<string, string[]> = {};
    for (const c of item.courts) {
      courtTimeSlots[c] = item.timeSlots;
    }

    return {
      id: item.id,
      scheduleType: item.scheduleType,
      playDate: isMembership ? `${playDate.slice(0, 7)}-01` : playDate,
      membershipMonth: isMembership ? playDate.slice(0, 7) : undefined,
      membershipDays: isMembership
        ? [getIndonesianWeekday(playDate)].filter(Boolean)
        : undefined,
      bookerName: item.bookerName,
      clubName: item.clubName ?? '',
      courts: item.courts,
      timeSlots: item.timeSlots,
      courtTimeSlots,
      paymentMethod: item.paymentMethod,
      paymentDate: item.scheduleType === 'internal' ? '' : playDate,
      amount: 0,
      notes: '',
      createdAt: now - idx * 60_000,
    };
  });
}

export function loadEntries(): SpilEntry[] {
  try {
    const initialized = localStorage.getItem(INITIALIZED_KEY);
    const raw = localStorage.getItem(ENTRIES_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    const validParsed: SpilEntry[] = Array.isArray(parsed) ? parsed : [];

    if (!initialized) {
      const onlyLegacySamples =
        validParsed.length === 0 ||
        validParsed.every((item) => item.id?.startsWith('spil-sample-'));
      if (onlyLegacySamples) {
        const sample = buildSampleEntries();
        localStorage.setItem(INITIALIZED_KEY, '1');
        localStorage.setItem(ENTRIES_KEY, JSON.stringify(sample));
        return sample;
      }
      localStorage.setItem(INITIALIZED_KEY, '1');
    }

    return validParsed;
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

    const parsedPresets: VenueDiscountPreset[] = Array.isArray(
      parsed.discountPresets
    )
      ? parsed.discountPresets
          .filter(
            (item): item is VenueDiscountPreset =>
              typeof item === 'object' &&
              item !== null &&
              typeof item.label === 'string' &&
              item.label.trim().length > 0 &&
              (item.type === 'nominal' || item.type === 'percent') &&
              typeof item.value === 'number' &&
              item.value > 0
          )
          .map((item, idx) => ({
            id:
              typeof item.id === 'string' && item.id.trim()
                ? item.id
                : `preset-${idx}`,
            label: item.label.trim(),
            type: item.type,
            value:
              item.type === 'percent'
                ? Math.min(100, Math.round(item.value))
                : Math.round(item.value),
            note:
              typeof item.note === 'string' && item.note.trim()
                ? item.note.trim()
                : undefined,
          }))
      : DEFAULT_VENUE_DISCOUNT_PRESETS;

    const parsedHolidayDates = Array.isArray(parsed.holidayDates)
      ? Array.from(
          new Set(
            parsed.holidayDates.filter(
              (d): d is string =>
                typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
            )
          )
        ).sort((a, b) => a.localeCompare(b))
      : [];

    const validWeekdaySet = new Set<string>(MEMBERSHIP_DAYS);
    const parsedPriceRules: VenuePriceRule[] = Array.isArray(parsed.priceRules)
      ? parsed.priceRules
          .filter(
            (item): item is VenuePriceRule =>
              typeof item === 'object' &&
              item !== null &&
              typeof item.label === 'string' &&
              item.label.trim().length > 0 &&
              typeof item.hourlyRate === 'number' &&
              item.hourlyRate >= 0
          )
          .map((item, idx) => {
            const rawDays = Array.isArray(item.daysOfWeek)
              ? item.daysOfWeek.filter(
                  (d): d is string => typeof d === 'string' && validWeekdaySet.has(d)
                )
              : [];
            const rawCourts = Array.isArray(item.courtTarget)
              ? item.courtTarget.filter(
                  (c): c is string => typeof c === 'string' && c.trim().length > 0
                )
              : [];
            const startH =
              typeof item.startHour === 'number' &&
              item.startHour >= 0 &&
              item.startHour <= 23
                ? Math.round(item.startHour)
                : openHour;
            const endH =
              typeof item.endHour === 'number' &&
              item.endHour > startH &&
              item.endHour <= 24
                ? Math.round(item.endHour)
                : Math.min(24, Math.max(startH + 1, closeHour));

            return {
              id:
                typeof item.id === 'string' && item.id.trim()
                  ? item.id
                  : `price-rule-${idx}`,
              label: item.label.trim(),
              enabled: typeof item.enabled === 'boolean' ? item.enabled : true,
              courtTarget:
                item.courtTarget === 'all' || rawCourts.length === 0
                  ? 'all'
                  : rawCourts,
              dayScope:
                item.dayScope === 'holiday' ||
                item.dayScope === 'specific_days' ||
                item.dayScope === 'all'
                  ? item.dayScope
                  : 'all',
              daysOfWeek:
                item.dayScope === 'specific_days' ? rawDays : undefined,
              useTimeRange: Boolean(item.useTimeRange),
              startHour: item.useTimeRange ? startH : undefined,
              endHour: item.useTimeRange ? endH : undefined,
              hourlyRate: Math.round(item.hourlyRate),
            };
          })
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
      hourlyRate:
        typeof parsed.hourlyRate === 'number' && parsed.hourlyRate >= 0
          ? Math.round(parsed.hourlyRate)
          : DEFAULT_VENUE_SETTINGS.hourlyRate,
      membershipDiscountType:
        parsed.membershipDiscountType === 'percent' ? 'percent' : 'nominal',
      membershipDiscountValue:
        typeof parsed.membershipDiscountValue === 'number' &&
        parsed.membershipDiscountValue >= 0
          ? parsed.membershipDiscountType === 'percent'
            ? Math.min(100, Math.round(parsed.membershipDiscountValue))
            : Math.round(parsed.membershipDiscountValue)
          : DEFAULT_VENUE_SETTINGS.membershipDiscountValue,
      discountPresets: parsedPresets,
      holidayDates: parsedHolidayDates,
      sundayAsHoliday: Boolean(parsed.sundayAsHoliday),
      priceRules: parsedPriceRules,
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
    const initialized = localStorage.getItem(BOOKINGS_INITIALIZED_KEY);
    const raw = localStorage.getItem(BOOKINGS_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    const validParsed: ScheduleBooking[] = Array.isArray(parsed) ? parsed : [];

    if (!initialized) {
      const onlyLegacySamples =
        validParsed.length === 0 ||
        validParsed.every((item) => item.id?.startsWith('res-'));
      if (onlyLegacySamples) {
        const sample = buildSampleBookings();
        localStorage.setItem(BOOKINGS_INITIALIZED_KEY, '1');
        localStorage.setItem(BOOKINGS_KEY, JSON.stringify(sample));
        return sample;
      }
      localStorage.setItem(BOOKINGS_INITIALIZED_KEY, '1');
    }

    return validParsed;
  } catch {
    return [];
  }
}

export function saveBookings(bookings: ScheduleBooking[]): void {
  try {
    localStorage.setItem(BOOKINGS_INITIALIZED_KEY, '1');
    localStorage.setItem(BOOKINGS_KEY, JSON.stringify(bookings));
  } catch {
    // Ignore storage errors
  }
}

export function loadUserProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(USER_PROFILE_KEY);
    if (!raw) return DEFAULT_USER_PROFILE;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;

    const rawEmail =
      typeof parsed.email === 'string' ? parsed.email.trim() : '';
    const rawPhone =
      typeof parsed.phone === 'string' ? parsed.phone.trim() : '';
    const hasLegacyDefaultPlaceholder =
      (!rawEmail || rawEmail === 'admin@spilarena.id') &&
      (!rawPhone || rawPhone === '0812-3456-7890') &&
      typeof parsed.password !== 'string';

    const email = hasLegacyDefaultPlaceholder
      ? DEFAULT_USER_PROFILE.email
      : rawEmail || DEFAULT_USER_PROFILE.email;
    const phone = hasLegacyDefaultPlaceholder
      ? DEFAULT_USER_PROFILE.phone
      : rawPhone || DEFAULT_USER_PROFILE.phone;
    const password = hasLegacyDefaultPlaceholder
      ? DEFAULT_USER_PROFILE.password ?? ''
      : typeof parsed.password === 'string'
        ? parsed.password
        : email.toLowerCase() === DEFAULT_USER_PROFILE.email.toLowerCase()
          ? DEFAULT_USER_PROFILE.password ?? ''
          : '';

    return {
      fullName:
        typeof parsed.fullName === 'string' && parsed.fullName.trim()
          ? parsed.fullName.trim()
          : DEFAULT_USER_PROFILE.fullName,
      email,
      phone,
      roleTitle: 'Owner',
      password,
      pinCode:
        typeof parsed.pinCode === 'string'
          ? parsed.pinCode.replace(/[^\d]/g, '').slice(0, 6)
          : '',
      avatarDataUrl:
        typeof parsed.avatarDataUrl === 'string' &&
        parsed.avatarDataUrl.startsWith('data:image/')
          ? parsed.avatarDataUrl
          : '',
    };
  } catch {
    return DEFAULT_USER_PROFILE;
  }
}

export function saveUserProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(
      USER_PROFILE_KEY,
      JSON.stringify({ ...profile, roleTitle: 'Owner' })
    );
  } catch {
    // Ignore storage errors
  }
}

export function normalizeStaffRole(rawRole: unknown): StaffRole {
  if (typeof rawRole === 'string') {
    if ((STAFF_ROLES as string[]).includes(rawRole)) {
      return rawRole as StaffRole;
    }
    if (rawRole === 'Operator Lapangan') return 'Staff';
    if (rawRole === 'Kebersihan & Maintenance') return 'Maintenance';
  }
  return 'Staff';
}

export function buildSampleStaff(): StaffMember[] {
  return [
    {
      id: 'staff-1',
      name: 'Raka Pratama',
      role: 'Manager',
      shift: 'Full Day',
      phone: '0812-8801-1122',
      status: 'active',
      joinedDate: getLocalIsoDate(-180),
    },
    {
      id: 'staff-2',
      name: 'Santi Dewi',
      role: 'Kasir',
      shift: 'Pagi (08:00 - 15:00)',
      phone: '0813-4421-9088',
      status: 'active',
      joinedDate: getLocalIsoDate(-140),
    },
    {
      id: 'staff-3',
      name: 'Dimas Saputra',
      role: 'Staff',
      shift: 'Sore (15:00 - 22:00)',
      phone: '0857-2233-4411',
      status: 'active',
      joinedDate: getLocalIsoDate(-110),
    },
    {
      id: 'staff-4',
      name: 'Andi Kurniawan',
      role: 'Admin',
      shift: 'Pagi (08:00 - 15:00)',
      phone: '0812-9090-3344',
      status: 'active',
      joinedDate: getLocalIsoDate(-95),
    },
    {
      id: 'staff-5',
      name: 'Bagus Wijaya',
      role: 'Maintenance',
      shift: 'Sore (15:00 - 22:00)',
      phone: '0878-5511-2299',
      status: 'active',
      joinedDate: getLocalIsoDate(-75),
    },
  ];
}

export function loadStaffMembers(): StaffMember[] {
  try {
    const initialized = localStorage.getItem(STAFF_INITIALIZED_KEY);
    const raw = localStorage.getItem(STAFF_KEY);
    const parsed = raw ? JSON.parse(raw) : null;

    if (!initialized) {
      const sample = buildSampleStaff();
      localStorage.setItem(STAFF_INITIALIZED_KEY, '1');
      localStorage.setItem(STAFF_KEY, JSON.stringify(sample));
      return sample;
    }

    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is StaffMember =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.id === 'string' &&
          typeof item.name === 'string' &&
          item.name.trim().length > 0
      )
      .map((item) => ({
        id: item.id,
        name: item.name.trim(),
        role: normalizeStaffRole(item.role),
        shift: STAFF_SHIFTS.includes(item.shift)
          ? item.shift
          : 'Pagi (08:00 - 15:00)',
        phone: typeof item.phone === 'string' ? item.phone.trim() : '',
        email: typeof item.email === 'string' ? item.email.trim() : '',
        password: typeof item.password === 'string' ? item.password : '',
        status: item.status === 'inactive' ? 'inactive' : 'active',
        joinedDate:
          typeof item.joinedDate === 'string' && item.joinedDate
            ? item.joinedDate
            : getLocalIsoDate(0),
      }));
  } catch {
    return [];
  }
}

export function saveStaffMembers(staff: StaffMember[]): void {
  try {
    localStorage.setItem(STAFF_INITIALIZED_KEY, '1');
    localStorage.setItem(STAFF_KEY, JSON.stringify(staff));
  } catch {
    // Ignore storage errors
  }
}

function sanitizeUploadedTemplate(
  raw: unknown
): UploadedReportTemplate | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<UploadedReportTemplate>;
  if (
    typeof candidate.workbookBase64 !== 'string' ||
    candidate.workbookBase64.length === 0 ||
    typeof candidate.fileName !== 'string' ||
    !Array.isArray(candidate.sheetNames) ||
    candidate.sheetNames.length === 0
  ) {
    return null;
  }

  const m = candidate.margins;
  return {
    id:
      typeof candidate.id === 'string' && candidate.id
        ? candidate.id
        : `tpl_${Date.now()}`,
    fileName: candidate.fileName,
    fileSize: typeof candidate.fileSize === 'number' ? candidate.fileSize : 0,
    fileExt: typeof candidate.fileExt === 'string' ? candidate.fileExt : 'xlsx',
    uploadedAt:
      typeof candidate.uploadedAt === 'number'
        ? candidate.uploadedAt
        : Date.now(),
    enabled:
      typeof candidate.enabled === 'boolean' ? candidate.enabled : true,
    source:
      candidate.source === 'booking_upload' ||
      candidate.source === 'template_upload'
        ? candidate.source
        : 'template_upload',
    importedRecordCount:
      typeof candidate.importedRecordCount === 'number'
        ? candidate.importedRecordCount
        : undefined,
    lockOriginalLayout:
      typeof candidate.lockOriginalLayout === 'boolean'
        ? candidate.lockOriginalLayout
        : true,
    workbookBase64: candidate.workbookBase64,
    sheetNames: candidate.sheetNames.filter((s) => typeof s === 'string'),
    targetSheetName:
      typeof candidate.targetSheetName === 'string' &&
      candidate.sheetNames.includes(candidate.targetSheetName)
        ? candidate.targetSheetName
        : candidate.sheetNames[0],
    rowCount: typeof candidate.rowCount === 'number' ? candidate.rowCount : 0,
    colCount: typeof candidate.colCount === 'number' ? candidate.colCount : 0,
    mergeCount:
      typeof candidate.mergeCount === 'number' ? candidate.mergeCount : 0,
    colWidthsCount:
      typeof candidate.colWidthsCount === 'number'
        ? candidate.colWidthsCount
        : 0,
    rowHeightsCount:
      typeof candidate.rowHeightsCount === 'number'
        ? candidate.rowHeightsCount
        : 0,
    margins: {
      left: typeof m?.left === 'number' ? m.left : 0.7,
      right: typeof m?.right === 'number' ? m.right : 0.7,
      top: typeof m?.top === 'number' ? m.top : 0.75,
      bottom: typeof m?.bottom === 'number' ? m.bottom : 0.75,
      header: typeof m?.header === 'number' ? m.header : 0.3,
      footer: typeof m?.footer === 'number' ? m.footer : 0.3,
    },
    detectedPaperSize: candidate.detectedPaperSize,
    detectedOrientation: candidate.detectedOrientation,
    detectedHeaderTitle: candidate.detectedHeaderTitle,
    detectedSubHeader: candidate.detectedSubHeader,
    detectedFooterNote: candidate.detectedFooterNote,
    formulas: Array.isArray(candidate.formulas) ? candidate.formulas : [],
    tableMappings: Array.isArray(candidate.tableMappings)
      ? candidate.tableMappings
      : [],
    summaryBindings: {
      venueNameCell:
        typeof candidate.summaryBindings?.venueNameCell === 'string'
          ? candidate.summaryBindings.venueNameCell
          : '',
      periodRangeCell:
        typeof candidate.summaryBindings?.periodRangeCell === 'string'
          ? candidate.summaryBindings.periodRangeCell
          : '',
      totalIncomeCell:
        typeof candidate.summaryBindings?.totalIncomeCell === 'string'
          ? candidate.summaryBindings.totalIncomeCell
          : '',
      totalExpenseCell:
        typeof candidate.summaryBindings?.totalExpenseCell === 'string'
          ? candidate.summaryBindings.totalExpenseCell
          : '',
      netBalanceCell:
        typeof candidate.summaryBindings?.netBalanceCell === 'string'
          ? candidate.summaryBindings.netBalanceCell
          : '',
    },
    previewRows: Array.isArray(candidate.previewRows)
      ? candidate.previewRows
      : [],
  };
}

function sanitizeTemplateLibrary(raw: unknown): UploadedReportTemplate[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const list: UploadedReportTemplate[] = [];
  for (const item of raw) {
    const clean = sanitizeUploadedTemplate(item);
    if (clean && !seen.has(clean.id)) {
      seen.add(clean.id);
      list.push(clean);
    }
  }
  return list;
}

export function loadReportTemplate(): ReportTemplateSettings {
  try {
    const raw = localStorage.getItem(REPORT_TEMPLATE_KEY);
    if (!raw) return DEFAULT_REPORT_TEMPLATE;
    const parsed = JSON.parse(raw) as Partial<ReportTemplateSettings>;
    const defaultRangeMode =
      parsed.defaultRangeMode === 'weekly' ||
      parsed.defaultRangeMode === 'monthly'
        ? parsed.defaultRangeMode
        : DEFAULT_REPORT_TEMPLATE.defaultRangeMode;

    const legacyUploaded = sanitizeUploadedTemplate(parsed.uploadedTemplate);
    let weeklyUploadedTemplate = sanitizeUploadedTemplate(
      parsed.weeklyUploadedTemplate
    );
    let monthlyUploadedTemplate = sanitizeUploadedTemplate(
      parsed.monthlyUploadedTemplate
    );

    if (legacyUploaded && !weeklyUploadedTemplate && !monthlyUploadedTemplate) {
      if (defaultRangeMode === 'weekly') {
        weeklyUploadedTemplate = legacyUploaded;
      } else {
        monthlyUploadedTemplate = legacyUploaded;
      }
    }

    const weeklyTemplateLibrary = sanitizeTemplateLibrary(
      parsed.weeklyTemplateLibrary
    );
    if (
      weeklyUploadedTemplate &&
      !weeklyTemplateLibrary.some((t) => t.id === weeklyUploadedTemplate!.id)
    ) {
      weeklyTemplateLibrary.unshift(weeklyUploadedTemplate);
    }

    const monthlyTemplateLibrary = sanitizeTemplateLibrary(
      parsed.monthlyTemplateLibrary
    );
    if (
      monthlyUploadedTemplate &&
      !monthlyTemplateLibrary.some((t) => t.id === monthlyUploadedTemplate!.id)
    ) {
      monthlyTemplateLibrary.unshift(monthlyUploadedTemplate);
    }

    let selectedWeeklyTemplateId: string | null =
      typeof parsed.selectedWeeklyTemplateId === 'string' &&
      weeklyTemplateLibrary.some((t) => t.id === parsed.selectedWeeklyTemplateId)
        ? parsed.selectedWeeklyTemplateId
        : parsed.selectedWeeklyTemplateId === null
          ? null
          : weeklyUploadedTemplate?.enabled
            ? weeklyUploadedTemplate.id
            : null;

    let selectedMonthlyTemplateId: string | null =
      typeof parsed.selectedMonthlyTemplateId === 'string' &&
      monthlyTemplateLibrary.some(
        (t) => t.id === parsed.selectedMonthlyTemplateId
      )
        ? parsed.selectedMonthlyTemplateId
        : parsed.selectedMonthlyTemplateId === null
          ? null
          : monthlyUploadedTemplate?.enabled
            ? monthlyUploadedTemplate.id
            : null;

    const resolvedWeeklyActive = selectedWeeklyTemplateId
      ? weeklyTemplateLibrary.find((t) => t.id === selectedWeeklyTemplateId) ??
        null
      : null;
    const resolvedMonthlyActive = selectedMonthlyTemplateId
      ? monthlyTemplateLibrary.find(
          (t) => t.id === selectedMonthlyTemplateId
        ) ?? null
      : null;

    if (!resolvedWeeklyActive) selectedWeeklyTemplateId = null;
    if (!resolvedMonthlyActive) selectedMonthlyTemplateId = null;

    return {
      headerTitle:
        typeof parsed.headerTitle === 'string' && parsed.headerTitle.trim()
          ? parsed.headerTitle.trim()
          : DEFAULT_REPORT_TEMPLATE.headerTitle,
      subHeaderText:
        typeof parsed.subHeaderText === 'string'
          ? parsed.subHeaderText.trim()
          : DEFAULT_REPORT_TEMPLATE.subHeaderText,
      venueAddress:
        typeof parsed.venueAddress === 'string'
          ? parsed.venueAddress.trim()
          : DEFAULT_REPORT_TEMPLATE.venueAddress,
      footerNote:
        typeof parsed.footerNote === 'string'
          ? parsed.footerNote.trim()
          : DEFAULT_REPORT_TEMPLATE.footerNote,
      defaultRangeMode,
      defaultFormat:
        parsed.defaultFormat === 'pdf' ||
        parsed.defaultFormat === 'csv' ||
        parsed.defaultFormat === 'excel' ||
        parsed.defaultFormat === 'png'
          ? parsed.defaultFormat
          : DEFAULT_REPORT_TEMPLATE.defaultFormat,
      defaultPaperSize:
        parsed.defaultPaperSize === 'a4' ||
        parsed.defaultPaperSize === 'a5' ||
        parsed.defaultPaperSize === 'letter' ||
        parsed.defaultPaperSize === 'f4'
          ? parsed.defaultPaperSize
          : DEFAULT_REPORT_TEMPLATE.defaultPaperSize,
      defaultOrientation:
        parsed.defaultOrientation === 'portrait' ||
        parsed.defaultOrientation === 'landscape'
          ? parsed.defaultOrientation
          : DEFAULT_REPORT_TEMPLATE.defaultOrientation,
      includeSummaryCards:
        typeof parsed.includeSummaryCards === 'boolean'
          ? parsed.includeSummaryCards
          : DEFAULT_REPORT_TEMPLATE.includeSummaryCards,
      includeTransactions:
        typeof parsed.includeTransactions === 'boolean'
          ? parsed.includeTransactions
          : DEFAULT_REPORT_TEMPLATE.includeTransactions,
      includeSchedules:
        typeof parsed.includeSchedules === 'boolean'
          ? parsed.includeSchedules
          : DEFAULT_REPORT_TEMPLATE.includeSchedules,
      includeDiscountDetails:
        typeof parsed.includeDiscountDetails === 'boolean'
          ? parsed.includeDiscountDetails
          : DEFAULT_REPORT_TEMPLATE.includeDiscountDetails,
      showSignatures:
        typeof parsed.showSignatures === 'boolean'
          ? parsed.showSignatures
          : DEFAULT_REPORT_TEMPLATE.showSignatures,
      signatureLeftLabel:
        typeof parsed.signatureLeftLabel === 'string' &&
        parsed.signatureLeftLabel.trim()
          ? parsed.signatureLeftLabel.trim()
          : DEFAULT_REPORT_TEMPLATE.signatureLeftLabel,
      signatureRightLabel:
        typeof parsed.signatureRightLabel === 'string' &&
        parsed.signatureRightLabel.trim()
          ? parsed.signatureRightLabel.trim()
          : DEFAULT_REPORT_TEMPLATE.signatureRightLabel,
      weeklyTemplateLibrary,
      monthlyTemplateLibrary,
      selectedWeeklyTemplateId,
      selectedMonthlyTemplateId,
      weeklyUploadedTemplate: resolvedWeeklyActive,
      monthlyUploadedTemplate: resolvedMonthlyActive,
      uploadedTemplate: null,
      invoiceLogoDataUrl:
        typeof parsed.invoiceLogoDataUrl === 'string' &&
        parsed.invoiceLogoDataUrl.startsWith('data:image/')
          ? parsed.invoiceLogoDataUrl
          : '',
      invoiceHallName:
        typeof parsed.invoiceHallName === 'string'
          ? parsed.invoiceHallName.trim()
          : '',
      invoiceFooterText:
        typeof parsed.invoiceFooterText === 'string'
          ? parsed.invoiceFooterText.trim()
          : '',
      freeBookHighlightColor:
        typeof parsed.freeBookHighlightColor === 'string' &&
        /^#[0-9A-Fa-f]{6}$/.test(parsed.freeBookHighlightColor)
          ? parsed.freeBookHighlightColor
          : DEFAULT_REPORT_TEMPLATE.freeBookHighlightColor,
    };
  } catch {
    return DEFAULT_REPORT_TEMPLATE;
  }
}

export function saveReportTemplate(template: ReportTemplateSettings): boolean {
  try {
    localStorage.setItem(REPORT_TEMPLATE_KEY, JSON.stringify(template));
    return true;
  } catch {
    return false;
  }
}

export function loadSessionLoggedOut(): boolean {
  try {
    return localStorage.getItem(SESSION_LOGGED_OUT_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveSessionLoggedOut(loggedOut: boolean): void {
  try {
    localStorage.setItem(SESSION_LOGGED_OUT_KEY, loggedOut ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export function loadCustomerContacts(): Record<string, CustomerContact> {
  try {
    const raw = localStorage.getItem(CUSTOMER_CONTACTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<CustomerContact>>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const result: Record<string, CustomerContact> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (!value || typeof value !== 'object') continue;
      result[key] = {
        key,
        bookerName:
          typeof value.bookerName === 'string' ? value.bookerName : '',
        clubName: typeof value.clubName === 'string' ? value.clubName : '',
        phone: typeof value.phone === 'string' ? value.phone : '',
        email: typeof value.email === 'string' ? value.email : '',
        notes: typeof value.notes === 'string' ? value.notes : '',
        updatedAt:
          typeof value.updatedAt === 'number' ? value.updatedAt : Date.now(),
      };
    }
    return result;
  } catch {
    return {};
  }
}

export function saveCustomerContacts(
  contacts: Record<string, CustomerContact>
): void {
  try {
    localStorage.setItem(CUSTOMER_CONTACTS_KEY, JSON.stringify(contacts));
  } catch {
    // Ignore storage errors
  }
}

export function sanitizeRolePermissions(raw: unknown): RolePermissionsMap {
  const result: RolePermissionsMap = {
    Owner: { ...DEFAULT_ROLE_PERMISSIONS.Owner },
    Manager: { ...DEFAULT_ROLE_PERMISSIONS.Manager },
    Staff: { ...DEFAULT_ROLE_PERMISSIONS.Staff },
    Admin: { ...DEFAULT_ROLE_PERMISSIONS.Admin },
    Kasir: { ...DEFAULT_ROLE_PERMISSIONS.Kasir },
    Parkir: { ...DEFAULT_ROLE_PERMISSIONS.Parkir },
    Maintenance: { ...DEFAULT_ROLE_PERMISSIONS.Maintenance },
    Kebersihan: { ...DEFAULT_ROLE_PERMISSIONS.Kebersihan },
  };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return result;
  }
  const source = raw as Record<string, unknown>;
  for (const role of STAFF_ROLES) {
    if (role === 'Owner') continue; // Owner always retains full access
    const candidate = source[role];
    if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
      continue;
    }
    const permObj = candidate as Record<string, unknown>;
    const updated: RolePermissions = { ...DEFAULT_ROLE_PERMISSIONS[role] };
    for (const key of ALL_ROLE_PERMISSION_KEYS) {
      if (typeof permObj[key] === 'boolean') {
        updated[key] = permObj[key];
      }
    }
    result[role] = updated;
  }
  return result;
}

export function loadRolePermissions(): RolePermissionsMap {
  try {
    const raw = localStorage.getItem(ROLE_PERMISSIONS_KEY);
    if (!raw) return DEFAULT_ROLE_PERMISSIONS;
    return sanitizeRolePermissions(JSON.parse(raw));
  } catch {
    return DEFAULT_ROLE_PERMISSIONS;
  }
}

export function saveRolePermissions(map: RolePermissionsMap): void {
  try {
    localStorage.setItem(ROLE_PERMISSIONS_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage errors
  }
}

export interface ActiveOperatorSession {
  name: string;
  role: StaffRole;
}

export function loadActiveOperator(): ActiveOperatorSession | null {
  try {
    const raw = localStorage.getItem(ACTIVE_OPERATOR_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveOperatorSession>;
    if (
      parsed &&
      typeof parsed.name === 'string' &&
      parsed.name.trim().length > 0
    ) {
      return {
        name: parsed.name.trim(),
        role: normalizeStaffRole(parsed.role),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveActiveOperator(
  session: ActiveOperatorSession | null
): void {
  try {
    if (!session) {
      localStorage.removeItem(ACTIVE_OPERATOR_KEY);
    } else {
      localStorage.setItem(ACTIVE_OPERATOR_KEY, JSON.stringify(session));
    }
  } catch {
    // Ignore storage errors
  }
}



