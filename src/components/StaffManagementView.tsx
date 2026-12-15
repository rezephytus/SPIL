import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  IoAddOutline,
  IoCheckmarkOutline,
  IoCloseOutline,
  IoCreateOutline,
  IoPeopleOutline,
  IoPowerOutline,
  IoSearchOutline,
  IoTrashOutline,
} from 'react-icons/io5';
import {
  SpilEntry,
  STAFF_ROLES,
  STAFF_SHIFTS,
  StaffMember,
  StaffRole,
  StaffShift,
  StaffStatus,
} from '../types/spil';
import { getLocalIsoDate } from '../utils/format';
import { GlassDropdown } from './GlassDropdown';

interface StaffManagementViewProps {
  staffMembers: StaffMember[];
  entries: SpilEntry[];
  onChange: (next: StaffMember[]) => void;
}

export const StaffManagementView: React.FC<StaffManagementViewProps> = ({
  staffMembers,
  entries,
  onChange,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | StaffRole>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [nameInput, setNameInput] = useState('');
  const [roleInput, setRoleInput] = useState<StaffRole>('Kasir');
  const [shiftInput, setShiftInput] = useState<StaffShift>(
    'Pagi (08:00 - 15:00)'
  );
  const [phoneInput, setPhoneInput] = useState('');
  const [statusInput, setStatusInput] = useState<StaffStatus>('active');
  const [formError, setFormError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const entryCountByStaff = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of entries) {
      const key = e.pic.trim().toLowerCase();
      if (!key) continue;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return map;
  }, [entries]);

  const stats = useMemo(() => {
    const total = staffMembers.length;
    const active = staffMembers.filter((s) => s.status === 'active').length;
    const morning = staffMembers.filter((s) =>
      s.shift.startsWith('Pagi')
    ).length;
    const afternoon = staffMembers.filter((s) =>
      s.shift.startsWith('Sore')
    ).length;
    return { total, active, morning, afternoon };
  }, [staffMembers]);

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staffMembers.filter((member) => {
      if (roleFilter !== 'all' && member.role !== roleFilter) return false;
      if (!q) return true;
      return (
        member.name.toLowerCase().includes(q) ||
        member.role.toLowerCase().includes(q) ||
        member.phone.toLowerCase().includes(q)
      );
    });
  }, [staffMembers, roleFilter, searchQuery]);

  const openAddForm = () => {
    setEditingId(null);
    setNameInput('');
    setRoleInput('Kasir');
    setShiftInput('Pagi (08:00 - 15:00)');
    setPhoneInput('');
    setStatusInput('active');
    setFormError('');
    setShowForm(true);
  };

  const openEditForm = (member: StaffMember) => {
    setEditingId(member.id);
    setNameInput(member.name);
    setRoleInput(member.role);
    setShiftInput(member.shift);
    setPhoneInput(member.phone);
    setStatusInput(member.status);
    setFormError('');
    setShowForm(true);
  };

  const handleSaveStaff = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = nameInput.trim();
    if (!trimmedName) {
      setFormError('Nama staf wajib diisi.');
      return;
    }

    if (editingId) {
      onChange(
        staffMembers.map((m) =>
          m.id === editingId
            ? {
                ...m,
                name: trimmedName,
                role: roleInput,
                shift: shiftInput,
                phone: phoneInput.trim(),
                status: statusInput,
              }
            : m
        )
      );
    } else {
      const nextMember: StaffMember = {
        id: `staff-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: trimmedName,
        role: roleInput,
        shift: shiftInput,
        phone: phoneInput.trim(),
        status: statusInput,
        joinedDate: getLocalIsoDate(0),
      };
      onChange([nextMember, ...staffMembers]);
    }

    setShowForm(false);
    setEditingId(null);
    setFormError('');
  };

  const handleToggleStatus = (id: string) => {
    onChange(
      staffMembers.map((m) =>
        m.id === id
          ? { ...m, status: m.status === 'active' ? 'inactive' : 'active' }
          : m
      )
    );
  };

  const handleDeleteStaff = (id: string) => {
    onChange(staffMembers.filter((m) => m.id !== id));
    setConfirmDeleteId(null);
  };

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl text-sm bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors';

  return (
    <div className="space-y-6">
      {/* Header & Metrics */}
      <section className="glass-surface rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Staff Management
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Kelola daftar staf, peran tugas, shift kerja, dan status aktif operator lapangan
            </p>
          </div>

          <button
            type="button"
            onClick={openAddForm}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap shrink-0"
          >
            <IoAddOutline className="w-4 h-4" />
            Tambah Staf
          </button>
        </div>

        <div className="pt-4 border-t border-slate-900/10 dark:border-white/10 grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Total Staf
            </div>
            <div className="text-base font-mono-tabular font-bold text-slate-900 dark:text-white mt-0.5">
              {stats.total} orang
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Staf Aktif
            </div>
            <div className="text-base font-mono-tabular font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
              {stats.active} orang
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Shift Pagi
            </div>
            <div className="text-base font-mono-tabular font-bold text-slate-900 dark:text-white mt-0.5">
              {stats.morning} orang
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              Shift Sore
            </div>
            <div className="text-base font-mono-tabular font-bold text-slate-900 dark:text-white mt-0.5">
              {stats.afternoon} orang
            </div>
          </div>
        </div>
      </section>

      {/* Add / Edit Staff Form */}
      <AnimatePresence initial={false}>
        {showForm && (
          <motion.section
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="glass-surface rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {editingId ? 'Ubah Data Staf' : 'Tambah Staf Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                aria-label="Tutup form staf"
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-900/10 dark:hover:bg-white/10 transition-colors cursor-pointer"
              >
                <IoCloseOutline className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs font-medium text-rose-700 dark:text-rose-300">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveStaff} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Nama Staf
                  </label>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(e) => setNameInput(e.target.value)}
                    placeholder="Contoh: Fajar Nugroho"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Jabatan / Peran
                  </label>
                  <GlassDropdown
                    value={roleInput}
                    options={STAFF_ROLES.map((r) => ({ value: r, label: r }))}
                    onChange={(val) => setRoleInput(val as StaffRole)}
                    ariaLabel="Pilih jabatan staf"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Shift Kerja
                  </label>
                  <GlassDropdown
                    value={shiftInput}
                    options={STAFF_SHIFTS.map((s) => ({ value: s, label: s }))}
                    onChange={(val) => setShiftInput(val as StaffShift)}
                    ariaLabel="Pilih shift kerja staf"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    No. HP / WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="0812-xxxx-xxxx"
                    className={`${inputClass} font-mono-tabular`}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-900/10 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Status:
                  </span>
                  <div className="inline-flex p-1 rounded-xl bg-white/85 dark:bg-slate-950/60 border border-slate-900/10 dark:border-white/10">
                    {(
                      [
                        { id: 'active', label: 'Aktif' },
                        { id: 'inactive', label: 'Nonaktif' },
                      ] as const
                    ).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setStatusInput(st.id)}
                        className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                          statusInput === st.id
                            ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] font-semibold'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="px-4 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-900/10 dark:hover:bg-white/10 cursor-pointer whitespace-nowrap"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] hover:opacity-90 cursor-pointer whitespace-nowrap"
                  >
                    <IoCheckmarkOutline className="w-4 h-4" />
                    {editingId ? 'Simpan Perubahan' : 'Simpan Staf'}
                  </button>
                </div>
              </div>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Filter & Staff Table */}
      <section className="glass-surface rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <IoSearchOutline className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 dark:text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama staf, peran, atau nomor HP..."
              className={`${inputClass} pl-10`}
            />
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/85 dark:bg-slate-950/50 border border-slate-900/10 dark:border-white/10 overflow-x-auto max-w-full">
            {(['all', ...STAFF_ROLES] as const).map((role) => {
              const active = roleFilter === role;
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => setRoleFilter(role)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {role === 'all' ? 'Semua' : role}
                </button>
              );
            })}
          </div>
        </div>

        {filteredStaff.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <IoPeopleOutline className="w-8 h-8 mx-auto text-slate-400 dark:text-slate-500" />
            <p className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {staffMembers.length === 0
                ? 'Belum ada data staf terdaftar.'
                : 'Tidak ada staf yang cocok dengan pencarian.'}
            </p>
          </div>
        ) : (
          <>
            {/* Mobile List Cards with visible Action buttons */}
            <div className="md:hidden divide-y divide-slate-900/10 dark:divide-white/10 -mx-2">
              {filteredStaff.map((member) => {
                const handledCount =
                  entryCountByStaff.get(member.name.toLowerCase()) ?? 0;
                const isActive = member.status === 'active';
                return (
                  <div key={member.id} className="px-2 py-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {member.name}
                          </span>
                          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                            · {member.role}
                          </span>
                          <span
                            className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                              isActive
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-500/15 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {isActive ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs font-mono-tabular text-slate-600 dark:text-slate-300">
                          Shift: {member.shift}
                        </div>
                        <div className="mt-0.5 text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400">
                          {member.phone || 'Belum ada no. HP'} · {handledCount}{' '}
                          transaksi
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 flex-wrap">
                      {confirmDeleteId === member.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleDeleteStaff(member.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-rose-500 text-white hover:bg-rose-600 cursor-pointer whitespace-nowrap"
                          >
                            <IoTrashOutline className="w-3.5 h-3.5" />
                            <span>Konfirmasi Hapus</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1.5 rounded-xl text-[11px] font-medium bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap"
                          >
                            Batal
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(member.id)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                              isActive
                                ? 'bg-white/90 dark:bg-slate-950/60 border-slate-900/12 dark:border-white/14 text-amber-700 dark:text-amber-300 hover:border-amber-500'
                                : 'bg-white/90 dark:bg-slate-950/60 border-slate-900/12 dark:border-white/14 text-emerald-700 dark:text-emerald-300 hover:border-emerald-500'
                            }`}
                          >
                            <IoPowerOutline className="w-3.5 h-3.5" />
                            <span>{isActive ? 'Nonaktifkan' : 'Aktifkan'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditForm(member)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <IoCreateOutline className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(member.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold bg-white/90 dark:bg-slate-950/60 border border-rose-500/25 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <IoTrashOutline className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table with labeled Action buttons on every row */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-900/10 dark:border-white/10 text-slate-600 dark:text-slate-400">
                    <th className="py-2.5 pr-3 whitespace-nowrap">Nama Staf</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Jabatan</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Shift</th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Kontak</th>
                    <th className="py-2.5 px-3 whitespace-nowrap text-right">
                      Transaksi
                    </th>
                    <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                    <th className="py-2.5 pl-3 whitespace-nowrap text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900/5 dark:divide-white/5">
                  {filteredStaff.map((member) => {
                    const handledCount =
                      entryCountByStaff.get(member.name.toLowerCase()) ?? 0;
                    const isActive = member.status === 'active';
                    return (
                      <tr key={member.id}>
                        <td className="py-3 pr-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {member.name}
                        </td>
                        <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {member.role}
                        </td>
                        <td className="py-3 px-3 font-mono-tabular text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {member.shift}
                        </td>
                        <td className="py-3 px-3 font-mono-tabular text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {member.phone || '-'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-tabular text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {handledCount}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                              isActive
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : 'bg-slate-500/15 text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {isActive ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          {confirmDeleteId === member.id ? (
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleDeleteStaff(member.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-500 text-white hover:bg-rose-600 cursor-pointer whitespace-nowrap"
                              >
                                <IoTrashOutline className="w-3.5 h-3.5" />
                                <span>Hapus</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleToggleStatus(member.id)}
                                title={
                                  isActive
                                    ? `Nonaktifkan ${member.name}`
                                    : `Aktifkan ${member.name}`
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 transition-colors cursor-pointer whitespace-nowrap ${
                                  isActive
                                    ? 'text-amber-700 dark:text-amber-300 hover:border-amber-500'
                                    : 'text-emerald-700 dark:text-emerald-300 hover:border-emerald-500'
                                }`}
                              >
                                <IoPowerOutline className="w-3.5 h-3.5" />
                                <span>
                                  {isActive ? 'Nonaktifkan' : 'Aktifkan'}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditForm(member)}
                                aria-label={`Ubah ${member.name}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <IoCreateOutline className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(member.id)}
                                aria-label={`Hapus ${member.name}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white/90 dark:bg-slate-950/60 border border-rose-500/25 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer whitespace-nowrap"
                              >
                                <IoTrashOutline className="w-3.5 h-3.5" />
                                <span>Hapus</span>
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
};
