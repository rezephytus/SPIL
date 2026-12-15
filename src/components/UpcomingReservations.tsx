import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { getLocalIsoDate } from '../utils/format';

export interface DummyReservation {
  id: string;
  dayOffset: number;
  playTime: string;
  fieldName: string;
  bookerName: string;
}

const RAW_DUMMY_RESERVATIONS: DummyReservation[] = [
  // Hari Ini (dayOffset: 0)
  {
    id: 'res-01',
    dayOffset: 0,
    playTime: '08:00 - 10:00',
    fieldName: 'Lapangan 04',
    bookerName: 'Bagas Pratama',
  },
  {
    id: 'res-02',
    dayOffset: 0,
    playTime: '08:00 - 09:00',
    fieldName: 'Lapangan 01',
    bookerName: 'Rizky Ramadhan',
  },
  {
    id: 'res-03',
    dayOffset: 0,
    playTime: '08:00 - 09:30',
    fieldName: 'Lapangan 02',
    bookerName: 'Dika Maulana',
  },
  {
    id: 'res-04',
    dayOffset: 0,
    playTime: '09:00 - 11:00',
    fieldName: 'Lapangan 03',
    bookerName: 'Fajar Nugroho',
  },
  {
    id: 'res-05',
    dayOffset: 0,
    playTime: '10:00 - 11:30',
    fieldName: 'Lapangan 05',
    bookerName: 'Siti Rahma',
  },
  {
    id: 'res-06',
    dayOffset: 0,
    playTime: '10:00 - 12:00',
    fieldName: 'Lapangan 01',
    bookerName: 'Hendra Kusuma',
  },
  {
    id: 'res-07',
    dayOffset: 0,
    playTime: '13:00 - 15:00',
    fieldName: 'Lapangan 04',
    bookerName: 'Kevin Santoso',
  },
  {
    id: 'res-08',
    dayOffset: 0,
    playTime: '13:00 - 14:30',
    fieldName: 'Lapangan 02',
    bookerName: 'Aldi Firmansyah',
  },
  {
    id: 'res-09',
    dayOffset: 0,
    playTime: '15:30 - 17:00',
    fieldName: 'Lapangan 06',
    bookerName: 'Bima Sakti',
  },
  {
    id: 'res-10',
    dayOffset: 0,
    playTime: '17:00 - 19:00',
    fieldName: 'Lapangan 03',
    bookerName: 'Ilham Saputra',
  },
  {
    id: 'res-11',
    dayOffset: 0,
    playTime: '19:00 - 20:30',
    fieldName: 'Lapangan 05',
    bookerName: 'Farhan Azhari',
  },
  {
    id: 'res-12',
    dayOffset: 0,
    playTime: '19:00 - 21:00',
    fieldName: 'Lapangan 01',
    bookerName: 'Arif Budiman',
  },

  // Besok (dayOffset: 1)
  {
    id: 'res-13',
    dayOffset: 1,
    playTime: '08:00 - 09:30',
    fieldName: 'Lapangan 03',
    bookerName: 'Naufal Hakim',
  },
  {
    id: 'res-14',
    dayOffset: 1,
    playTime: '08:00 - 10:00',
    fieldName: 'Lapangan 01',
    bookerName: 'Yoga Permana',
  },
  {
    id: 'res-15',
    dayOffset: 1,
    playTime: '10:30 - 12:00',
    fieldName: 'Lapangan 02',
    bookerName: 'Taufik Hidayat',
  },
  {
    id: 'res-16',
    dayOffset: 1,
    playTime: '14:00 - 16:00',
    fieldName: 'Lapangan 06',
    bookerName: 'Andra Wijaya',
  },
  {
    id: 'res-17',
    dayOffset: 1,
    playTime: '16:00 - 17:30',
    fieldName: 'Lapangan 04',
    bookerName: 'Reza Pahlevi',
  },
  {
    id: 'res-18',
    dayOffset: 1,
    playTime: '18:30 - 20:00',
    fieldName: 'Lapangan 02',
    bookerName: 'Rama Putra',
  },
  {
    id: 'res-19',
    dayOffset: 1,
    playTime: '20:00 - 22:00',
    fieldName: 'Lapangan 05',
    bookerName: 'Dimas Prayoga',
  },

  // 2 Hari Lagi (dayOffset: 2)
  {
    id: 'res-20',
    dayOffset: 2,
    playTime: '09:00 - 10:30',
    fieldName: 'Lapangan 02',
    bookerName: 'Gilang Mahendra',
  },
  {
    id: 'res-21',
    dayOffset: 2,
    playTime: '09:00 - 11:00',
    fieldName: 'Lapangan 01',
    bookerName: 'Bayu Setiawan',
  },
  {
    id: 'res-22',
    dayOffset: 2,
    playTime: '13:30 - 15:00',
    fieldName: 'Lapangan 05',
    bookerName: 'Nadia Putri',
  },
  {
    id: 'res-23',
    dayOffset: 2,
    playTime: '17:00 - 19:00',
    fieldName: 'Lapangan 03',
    bookerName: 'Wahyu Hidayat',
  },
  {
    id: 'res-24',
    dayOffset: 2,
    playTime: '19:30 - 21:00',
    fieldName: 'Lapangan 04',
    bookerName: 'Zaki Mubarak',
  },

  // 3 Hari Lagi (dayOffset: 3)
  {
    id: 'res-25',
    dayOffset: 3,
    playTime: '08:30 - 10:00',
    fieldName: 'Lapangan 01',
    bookerName: 'Rian Kurniawan',
  },
  {
    id: 'res-26',
    dayOffset: 3,
    playTime: '11:00 - 13:00',
    fieldName: 'Lapangan 06',
    bookerName: 'Teguh Santoso',
  },
  {
    id: 'res-27',
    dayOffset: 3,
    playTime: '16:00 - 18:00',
    fieldName: 'Lapangan 03',
    bookerName: 'Fikri Alamsyah',
  },
  {
    id: 'res-28',
    dayOffset: 3,
    playTime: '16:00 - 17:30',
    fieldName: 'Lapangan 02',
    bookerName: 'Dewi Lestari',
  },

  // 4 Hari Lagi (dayOffset: 4)
  {
    id: 'res-29',
    dayOffset: 4,
    playTime: '09:30 - 11:00',
    fieldName: 'Lapangan 04',
    bookerName: 'Hafiz Maulana',
  },
  {
    id: 'res-30',
    dayOffset: 4,
    playTime: '15:00 - 17:00',
    fieldName: 'Lapangan 01',
    bookerName: 'Prasetyo Adi',
  },
  {
    id: 'res-31',
    dayOffset: 4,
    playTime: '18:00 - 20:00',
    fieldName: 'Lapangan 05',
    bookerName: 'Rendra Wijaya',
  },
  {
    id: 'res-32',
    dayOffset: 4,
    playTime: '18:00 - 19:30',
    fieldName: 'Lapangan 02',
    bookerName: 'Surya Darma',
  },
];

function parseStartMinutes(playTime: string): number {
  const startPart = playTime.split('-')[0]?.trim() ?? '';
  const [hh, mm] = startPart.split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) {
    return Number.MAX_SAFE_INTEGER;
  }
  return hh * 60 + mm;
}

function parseFieldNumber(fieldName: string): number {
  const match = fieldName.match(/\d+/);
  return match ? Number(match[0]) : Number.MAX_SAFE_INTEGER;
}

function formatReservationDate(isoDate: string): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  const date = new Date(parts[0], parts[1] - 1, parts[2]);
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export const UpcomingReservations: React.FC = () => {
  const sortedReservations = useMemo(() => {
    return RAW_DUMMY_RESERVATIONS.map((item) => {
      const isoDate = getLocalIsoDate(item.dayOffset);
      return {
        ...item,
        isoDate,
        formattedDate: formatReservationDate(isoDate),
      };
    }).sort((a, b) => {
      const dateDiff = a.isoDate.localeCompare(b.isoDate);
      if (dateDiff !== 0) return dateDiff;

      const startDiff =
        parseStartMinutes(a.playTime) - parseStartMinutes(b.playTime);
      if (startDiff !== 0) return startDiff;

      return parseFieldNumber(a.fieldName) - parseFieldNumber(b.fieldName);
    });
  }, []);

  return (
    <section
      aria-label="Daftar Reservasi Terdekat"
      className="relative z-10 pt-0 space-y-2.5"
    >
      {sortedReservations.map((item, idx) => (
        <motion.div
          key={item.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.18,
            delay: Math.min(idx * 0.012, 0.25),
            ease: [0.16, 1, 0.3, 1],
          }}
          className="glass-tile flex items-center gap-3.5 px-4 py-[18px] rounded-xl transition-colors"
        >
          <span className="text-xs font-mono-tabular font-bold text-slate-900 dark:text-white whitespace-nowrap shrink-0">
            {item.playTime}
          </span>

          <span
            aria-hidden="true"
            className="h-9 w-px bg-slate-900/15 dark:bg-white/15 shrink-0"
          />

          <div className="min-w-0 flex-1 flex flex-col gap-1">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
              <span className="text-xs font-mono-tabular font-medium text-[var(--spil-accent-text)] whitespace-nowrap shrink-0">
                {item.fieldName}
              </span>
              <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {item.bookerName}
              </span>
            </div>

            <span className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
              {item.formattedDate}
            </span>
          </div>
        </motion.div>
      ))}
    </section>
  );
};
