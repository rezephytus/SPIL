import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ScheduleBooking,
  SpilEntry,
  ThemeSettings,
  VenueSettings,
} from '../types/spil';
import { LocationsView } from './LocationsView';
import { ReportsView } from './ReportsView';
import { ThemesView } from './ThemesView';
import { VenueSettingsView } from './VenueSettingsView';

export type MoreSubTab = 'locations' | 'venue' | 'reports' | 'themes';

interface MoreViewProps {
  entries: SpilEntry[];
  bookings: ScheduleBooking[];
  subTab: MoreSubTab;
  themeSettings: ThemeSettings;
  venueSettings: VenueSettings;
  onChangeThemeSettings: (next: ThemeSettings) => void;
  onChangeVenueSettings: (next: VenueSettings) => void;
  onDeleteBooking: (id: string) => void;
  onChangeSubTab: (tab: MoreSubTab) => void;
  onAddNew: () => void;
  onImportEntries: (imported: SpilEntry[]) => void;
  onResetSample: () => void;
  onClearAll: () => void;
}

const SUB_TABS: { id: MoreSubTab; label: string }[] = [
  { id: 'locations', label: 'Lokasi & Area' },
  { id: 'venue', label: 'Pengaturan Venue' },
  { id: 'reports', label: 'Laporan & Backup' },
  { id: 'themes', label: 'Themes' },
];

export const MoreView: React.FC<MoreViewProps> = ({
  entries,
  bookings,
  subTab,
  themeSettings,
  venueSettings,
  onChangeThemeSettings,
  onChangeVenueSettings,
  onDeleteBooking,
  onChangeSubTab,
  onAddNew,
  onImportEntries,
  onResetSample,
  onClearAll,
}) => {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 overflow-x-auto">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl glass-surface">
          {SUB_TABS.map((tab) => {
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeSubTab(tab.id)}
                className={`relative px-4 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-[var(--spil-accent-fg)] font-semibold'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="more-subtab-pill"
                    transition={{
                      type: 'spring',
                      stiffness: 420,
                      damping: 32,
                    }}
                    className="absolute inset-0 rounded-lg bg-[var(--spil-accent)]"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={subTab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.17, ease: [0.16, 1, 0.3, 1] }}
        >
          {subTab === 'locations' && (
            <LocationsView entries={entries} onAddNew={onAddNew} />
          )}

          {subTab === 'venue' && (
            <VenueSettingsView
              settings={venueSettings}
              onChange={onChangeVenueSettings}
            />
          )}

          {subTab === 'reports' && (
            <ReportsView
              entries={entries}
              bookings={bookings}
              onDeleteBooking={onDeleteBooking}
              onImportEntries={onImportEntries}
              onResetSample={onResetSample}
              onClearAll={onClearAll}
            />
          )}

          {subTab === 'themes' && (
            <ThemesView
              settings={themeSettings}
              onChange={onChangeThemeSettings}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
