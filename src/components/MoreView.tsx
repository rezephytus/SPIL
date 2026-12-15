import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  IoArchiveOutline,
  IoBusinessOutline,
  IoChevronBackOutline,
  IoChevronForwardOutline,
  IoColorPaletteOutline,
  IoDocumentTextOutline,
  IoLogOutOutline,
  IoPeopleOutline,
  IoPersonOutline,
  IoReceiptOutline,
} from 'react-icons/io5';
import {
  CustomerContact,
  MoreSubTab,
  ReportTemplateSettings,
  ScheduleBooking,
  SpilEntry,
  StaffMember,
  ThemeSettings,
  UserProfile,
  VenueSettings,
} from '../types/spil';
import { buildCustomerKey } from '../utils/invoicePdf';
import {
  BackupRestoreView,
  FullSpilBackupPayload,
} from './BackupRestoreView';
import { CustomersView } from './CustomersView';
import { InvoiceCategoryTab, InvoiceView } from './InvoiceView';
import { ProfileView } from './ProfileView';
import { StaffManagementView } from './StaffManagementView';
import { TemplateReportView } from './TemplateReportView';
import { ThemesView } from './ThemesView';
import { VenueSettingsView } from './VenueSettingsView';

export type { MoreSubTab };

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

interface MoreViewProps {
  entries: SpilEntry[];
  bookings: ScheduleBooking[];
  subTab: MoreSubTab | null;
  themeSettings: ThemeSettings;
  venueSettings: VenueSettings;
  userProfile: UserProfile;
  staffMembers: StaffMember[];
  reportTemplate: ReportTemplateSettings;
  customerContacts: Record<string, CustomerContact>;
  onChangeThemeSettings: (next: ThemeSettings) => void;
  onChangeVenueSettings: (next: VenueSettings) => void;
  onChangeUserProfile: (next: UserProfile) => void;
  onChangeStaffMembers: (next: StaffMember[]) => void;
  onChangeReportTemplate: (next: ReportTemplateSettings) => void;
  onSaveCustomerContact: (contact: CustomerContact) => void;
  onUpdateBookingPaymentDate: (bookingId: string, paymentDate: string) => void;
  onEditBooking: (booking: ScheduleBooking) => void;
  onChangeSubTab: (tab: MoreSubTab | null) => void;
  onRestoreBackup: (payload: Partial<FullSpilBackupPayload>) => void;
  onResetSample: () => void;
  onClearAll: () => void;
  onOpenExport: () => void;
  onRequestLogout: () => void;
}

export const MoreView: React.FC<MoreViewProps> = ({
  entries,
  bookings,
  subTab,
  themeSettings,
  venueSettings,
  userProfile,
  staffMembers,
  reportTemplate,
  customerContacts,
  onChangeThemeSettings,
  onChangeVenueSettings,
  onChangeUserProfile,
  onChangeStaffMembers,
  onChangeReportTemplate,
  onSaveCustomerContact,
  onUpdateBookingPaymentDate,
  onEditBooking,
  onChangeSubTab,
  onRestoreBackup,
  onResetSample,
  onClearAll,
  onOpenExport,
  onRequestLogout,
}) => {
  const [invoiceTarget, setInvoiceTarget] = useState<{
    category: InvoiceCategoryTab;
    bookingId: string | null;
  } | null>(null);

  const activeStaffCount = staffMembers.filter((s) => s.status === 'active').length;

  const { membershipInvoiceCount, regularInvoiceCount, uniqueCustomerCount } =
    useMemo(() => {
      let membershipCount = 0;
      let regularCount = 0;
      const customerSet = new Set<string>();
      for (const b of bookings) {
        if (b.scheduleType === 'internal') continue;
        if (b.scheduleType === 'membership') membershipCount += 1;
        else regularCount += 1;
        customerSet.add(buildCustomerKey(b.bookerName, b.clubName));
      }
      return {
        membershipInvoiceCount: membershipCount,
        regularInvoiceCount: regularCount,
        uniqueCustomerCount: customerSet.size,
      };
    }, [bookings]);

  const menuItems: {
    id: MoreSubTab;
    label: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'invoice',
      label: 'Invoice',
      subtitle: `${membershipInvoiceCount} membership · ${regularInvoiceCount} regular book`,
      icon: IoReceiptOutline,
    },
    {
      id: 'customers',
      label: 'Pelanggan',
      subtitle: `${uniqueCustomerCount} pelanggan & klub terdaftar`,
      icon: IoPersonOutline,
    },
    {
      id: 'template',
      label: 'Template Report',
      subtitle: `${reportTemplate.defaultFormat.toUpperCase()} · ${reportTemplate.defaultPaperSize.toUpperCase()} · Kop & tanda tangan`,
      icon: IoDocumentTextOutline,
    },
    {
      id: 'staff',
      label: 'Staff Management',
      subtitle: `${activeStaffCount} staf aktif dari ${staffMembers.length} terdaftar`,
      icon: IoPeopleOutline,
    },
    {
      id: 'venue',
      label: 'Venue Management',
      subtitle: `${venueSettings.venueName} · ${venueSettings.courtCount} lapangan`,
      icon: IoBusinessOutline,
    },
    {
      id: 'themes',
      label: 'Themes',
      subtitle:
        themeSettings.mode === 'dark'
          ? 'Mode Gelap'
          : themeSettings.mode === 'light'
            ? 'Mode Terang'
            : 'Ikuti Sistem',
      icon: IoColorPaletteOutline,
    },
    {
      id: 'backup',
      label: 'Backup and Restore',
      subtitle: `${entries.length} transaksi · ${bookings.length} jadwal tersimpan`,
      icon: IoArchiveOutline,
    },
  ];

  const activeLabel =
    subTab === 'profile'
      ? 'Profile Settings'
      : menuItems.find((item) => item.id === subTab)?.label ?? null;

  return (
    <>
      {/* Fixed Sub-Header Bar: Menu Lainnya & < Menu Lainnya / <Submenu> */}
      <div className="fixed top-14 inset-x-0 h-12 z-20 px-4 sm:px-8 flex items-center glass-header">
        <div className="max-w-[1320px] w-full mx-auto flex items-center justify-between gap-3">
          {subTab === null ? (
            <span className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Menu Lainnya
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onChangeSubTab(null)}
              className="inline-flex items-center gap-2 px-3 py-1.5 -ml-1 rounded-xl text-xs font-semibold bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-800 dark:text-slate-100 hover:border-[var(--spil-accent)] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
            >
              <IoChevronBackOutline className="w-4 h-4 text-[var(--spil-accent-text)] shrink-0" />
              <span>Menu Lainnya</span>
              {activeLabel && (
                <>
                  <span className="text-slate-400 dark:text-slate-500">/</span>
                  <span className="text-[var(--spil-accent-text)]">
                    {activeLabel}
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {subTab === null ? (
          <motion.div
            key="more-menu-list"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.17, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-2xl mx-auto flex-1 min-h-0 overflow-y-auto space-y-4 pr-0.5"
          >
            {/* Clickable Profile Card: Foto Profil + Username, No Telp, Email */}
            <div className="w-full glass-surface rounded-2xl overflow-hidden">
              <button
                type="button"
                onClick={() => onChangeSubTab('profile')}
                className="w-full flex items-center justify-between gap-4 px-4 sm:px-5 py-4 text-left hover:bg-white/70 dark:hover:bg-white/[0.06] active:scale-[0.995] transition-all cursor-pointer"
              >
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  <div className="w-14 h-14 rounded-2xl overflow-hidden bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] flex items-center justify-center font-display text-lg font-bold shrink-0">
                    {userProfile.avatarDataUrl ? (
                      <img
                        src={userProfile.avatarDataUrl}
                        alt={userProfile.fullName || 'Foto Profil'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{getInitials(userProfile.fullName)}</span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {userProfile.fullName || 'Pengelola Venue'}
                    </div>
                    <div className="text-xs font-mono-tabular text-slate-600 dark:text-slate-300 truncate">
                      {userProfile.phone || 'Belum ada nomor telepon'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {userProfile.email || 'Belum ada email'}
                    </div>
                  </div>
                </div>

                <IoChevronForwardOutline className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
              </button>
            </div>

            {/* Vertical Menu List */}
            <div className="w-full glass-surface rounded-2xl overflow-hidden divide-y divide-slate-900/10 dark:divide-white/10">
              {menuItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeSubTab(item.id)}
                    className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 text-left hover:bg-white/70 dark:hover:bg-white/[0.06] active:scale-[0.995] transition-all cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[var(--spil-accent-soft)] text-[var(--spil-accent-text)] flex items-center justify-center shrink-0">
                        <Icon className="w-[18px] h-[18px]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {item.label}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {item.subtitle}
                        </div>
                      </div>
                    </div>
                    <IoChevronForwardOutline className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
                  </button>
                );
              })}
            </div>

            {/* Standalone Logout Button outside and at the very bottom, matching Menu width */}
            <div className="w-full glass-surface rounded-2xl overflow-hidden">
              <button
                type="button"
                onClick={onRequestLogout}
                className="w-full flex items-center justify-center gap-2 px-4 sm:px-5 py-3.5 text-sm font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-500/12 active:scale-[0.995] transition-all cursor-pointer"
              >
                <IoLogOutOutline className="w-[18px] h-[18px] shrink-0" />
                <span>Logout</span>
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key={`more-detail-${subTab}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.17, ease: [0.16, 1, 0.3, 1] }}
            className="space-y-5"
          >

          {subTab === 'invoice' && (
            <InvoiceView
              bookings={bookings}
              venueSettings={venueSettings}
              reportTemplate={reportTemplate}
              userProfile={userProfile}
              initialCategoryTab={invoiceTarget?.category}
              initialSelectedBookingId={invoiceTarget?.bookingId}
              onUpdateBookingPaymentDate={onUpdateBookingPaymentDate}
              onEditBooking={onEditBooking}
            />
          )}

          {subTab === 'customers' && (
            <CustomersView
              bookings={bookings}
              venueSettings={venueSettings}
              customerContacts={customerContacts}
              onSaveCustomerContact={onSaveCustomerContact}
              onEditBooking={onEditBooking}
              onOpenInvoiceForBooking={(category, bookingId) => {
                setInvoiceTarget({ category, bookingId });
                onChangeSubTab('invoice');
              }}
            />
          )}

          {subTab === 'profile' && (
            <ProfileView
              profile={userProfile}
              venueSettings={venueSettings}
              entries={entries}
              bookings={bookings}
              staffMembers={staffMembers}
              onChange={onChangeUserProfile}
            />
          )}

          {subTab === 'backup' && (
            <BackupRestoreView
              entries={entries}
              bookings={bookings}
              venueSettings={venueSettings}
              themeSettings={themeSettings}
              staffMembers={staffMembers}
              reportTemplate={reportTemplate}
              userProfile={userProfile}
              onRestoreBackup={onRestoreBackup}
              onResetSample={onResetSample}
              onClearAll={onClearAll}
            />
          )}

          {subTab === 'template' && (
            <TemplateReportView
              template={reportTemplate}
              venueSettings={venueSettings}
              onChange={onChangeReportTemplate}
              onOpenExport={onOpenExport}
            />
          )}

          {subTab === 'staff' && (
            <StaffManagementView
              staffMembers={staffMembers}
              entries={entries}
              onChange={onChangeStaffMembers}
            />
          )}

          {subTab === 'venue' && (
            <VenueSettingsView
              settings={venueSettings}
              onChange={onChangeVenueSettings}
            />
          )}

          {subTab === 'themes' && (
            <ThemesView
              settings={themeSettings}
              onChange={onChangeThemeSettings}
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
};
