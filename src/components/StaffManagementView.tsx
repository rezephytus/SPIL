import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  IoAddOutline,
  IoCheckmarkOutline,
  IoCloseOutline,
  IoCreateOutline,
  IoEyeOffOutline,
  IoEyeOutline,
  IoKeyOutline,
  IoLockClosedOutline,
  IoMailOutline,
  IoPeopleOutline,
  IoPowerOutline,
  IoRefreshOutline,
  IoSearchOutline,
  IoShieldCheckmarkOutline,
  IoTrashOutline,
} from 'react-icons/io5';
import {
  ALL_ROLE_PERMISSION_KEYS,
  DEFAULT_ROLE_PERMISSIONS,
  getEffectiveRolePermissions,
  ROLE_PERMISSION_DEFINITIONS,
  RolePermissionKey,
  RolePermissionsMap,
  SpilEntry,
  STAFF_ROLES,
  STAFF_SHIFTS,
  StaffMember,
  StaffRole,
  StaffShift,
  StaffStatus,
} from '../types/spil';
import { getLocalIsoDate, normalizePhoneNumber } from '../utils/format';
import { GlassDropdown } from './GlassDropdown';

type StaffSectionTab = 'staff' | 'access';

const NON_INPUT_ROLES = new Set<StaffRole>([
  'Parkir',
  'Maintenance',
  'Kebersihan',
]);

interface StaffManagementViewProps {
  staffMembers: StaffMember[];
  entries: SpilEntry[];
  rolePermissions: RolePermissionsMap;
  currentOperatorRole: StaffRole;
  ownerEmail?: string;
  ownerPhone?: string;
  onChange: (next: StaffMember[]) => void;
  onChangeRolePermissions: (next: RolePermissionsMap) => void;
}

export const StaffManagementView: React.FC<StaffManagementViewProps> = ({
  staffMembers,
  entries,
  rolePermissions,
  currentOperatorRole,
  ownerEmail = '',
  ownerPhone = '',
  onChange,
  onChangeRolePermissions,
}) => {
  const [sectionTab, setSectionTab] = useState<StaffSectionTab>('staff');
  const [selectedAccessRole, setSelectedAccessRole] =
    useState<StaffRole>('Manager');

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
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [statusInput, setStatusInput] = useState<StaffStatus>('active');
  const [formError, setFormError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const isOwnerSession = currentOperatorRole === 'Owner';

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
        member.phone.toLowerCase().includes(q) ||
        (member.email ?? '').toLowerCase().includes(q)
      );
    });
  }, [staffMembers, roleFilter, searchQuery]);

  const openAddForm = () => {
    setSectionTab('staff');
    setEditingId(null);
    setNameInput('');
    setRoleInput('Staff');
    setShiftInput('Pagi (08:00 - 15:00)');
    setPhoneInput('');
    setEmailInput('');
    setPasswordInput('');
    setShowPassword(false);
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
    setEmailInput(member.email ?? '');
    setPasswordInput(member.password ?? '');
    setShowPassword(false);
    setStatusInput(member.status);
    setFormError('');
    setShowForm(true);
  };

  const handleSaveStaff = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = nameInput.trim();
    const trimmedPhone = phoneInput.trim();
    const normalizedPhone = normalizePhoneNumber(trimmedPhone);
    const trimmedEmail = emailInput.trim().toLowerCase();
    const rawPassword = passwordInput;

    if (!trimmedName) {
      setFormError('Nama staf wajib diisi.');
      return;
    }

    const isAddingNew = !editingId;
    const hasEmailOrPassword =
      trimmedEmail.length > 0 || rawPassword.length > 0;

    if (isAddingNew && !normalizedPhone) {
      setFormError('No. HP / WhatsApp wajib diisi untuk login akun staf.');
      return;
    }

    if (normalizedPhone) {
      if (normalizedPhone.length < 8) {
        setFormError('Nomor HP minimal 8 digit angka.');
        return;
      }
      const normalizedOwnerPhone = normalizePhoneNumber(ownerPhone);
      const duplicatePhone =
        (normalizedOwnerPhone && normalizedPhone === normalizedOwnerPhone) ||
        staffMembers.some(
          (m) =>
            m.id !== editingId &&
            normalizePhoneNumber(m.phone) === normalizedPhone
        );
      if (duplicatePhone) {
        setFormError('Nomor HP ini sudah terdaftar pada akun lain.');
        return;
      }
    }

    if (isAddingNew || hasEmailOrPassword) {
      if (!trimmedEmail) {
        setFormError('Email akun login staf wajib diisi.');
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
        setFormError('Format email tidak valid.');
        return;
      }
      const normalizedOwnerEmail = ownerEmail.trim().toLowerCase();
      const duplicateEmail =
        (normalizedOwnerEmail && trimmedEmail === normalizedOwnerEmail) ||
        staffMembers.some(
          (m) =>
            m.id !== editingId &&
            (m.email ?? '').trim().toLowerCase() === trimmedEmail
        );
      if (duplicateEmail) {
        setFormError('Email ini sudah digunakan oleh akun lain.');
        return;
      }
      if (rawPassword.length < 4) {
        setFormError('Password akun login minimal 4 karakter.');
        return;
      }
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
                email: trimmedEmail,
                password: rawPassword,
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
        email: trimmedEmail,
        password: rawPassword,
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

  const handleToggleRolePermission = (
    role: StaffRole,
    key: RolePermissionKey
  ) => {
    if (!isOwnerSession || role === 'Owner') return;
    const current = getEffectiveRolePermissions(rolePermissions, role);
    const nextValue = !current[key];
    const updatedRolePerms = {
      ...current,
      [key]: nextValue,
    };
    // Ensure manage_schedule also enables view_schedule
    if (key === 'manage_schedule' && nextValue) {
      updatedRolePerms.view_schedule = true;
    }
    if (key === 'view_schedule' && !nextValue) {
      updatedRolePerms.manage_schedule = false;
    }
    onChangeRolePermissions({
      ...rolePermissions,
      [role]: updatedRolePerms,
    });
  };

  const handleResetRolePermissionsToDefault = (role: StaffRole) => {
    if (!isOwnerSession || role === 'Owner') return;
    onChangeRolePermissions({
      ...rolePermissions,
      [role]: { ...DEFAULT_ROLE_PERMISSIONS[role] },
    });
  };

  const handleEnableAllForRole = (role: StaffRole) => {
    if (!isOwnerSession || role === 'Owner') return;
    const allEnabled = { ...DEFAULT_ROLE_PERMISSIONS.Owner };
    onChangeRolePermissions({
      ...rolePermissions,
      [role]: allEnabled,
    });
  };

  const countEnabledPermissions = (role: StaffRole): number => {
    const perms = getEffectiveRolePermissions(rolePermissions, role);
    return ALL_ROLE_PERMISSION_KEYS.filter((k) => perms[k]).length;
  };

  const selectedPerms = getEffectiveRolePermissions(
    rolePermissions,
    selectedAccessRole
  );
  const canEditSelectedRole =
    isOwnerSession && selectedAccessRole !== 'Owner';

  const inputClass =
    'w-full px-3.5 py-2.5 rounded-xl text-sm bg-white/90 dark:bg-slate-950/60 backdrop-blur-[var(--spil-blur,8px)] border border-slate-900/12 dark:border-white/14 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[var(--spil-accent)] transition-colors';

  return (
    <div className="space-y-5">
      {/* Header & Metrics */}
      <section className="glass-surface rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Staff Management
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              Kelola daftar staf, jabatan, shift kerja, dan pengaturan hak akses per jabatan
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

      {/* Sub-Navigation Tabs: Daftar Staf | Akses Jabatan */}
      <div className="glass-surface rounded-2xl p-1.5 inline-flex w-full sm:w-auto gap-1">
        <button
          type="button"
          onClick={() => setSectionTab('staff')}
          className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            sectionTab === 'staff'
              ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] shadow-sm'
              : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/10'
          }`}
        >
          <IoPeopleOutline className="w-4 h-4 shrink-0" />
          <span>Daftar Staf</span>
          <span
            className={`font-mono-tabular text-[11px] px-1.5 py-0.5 rounded-md ${
              sectionTab === 'staff'
                ? 'bg-black/15 dark:bg-black/20'
                : 'bg-slate-900/8 dark:bg-white/10 text-slate-600 dark:text-slate-300'
            }`}
          >
            {staffMembers.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setSectionTab('access')}
          className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            sectionTab === 'access'
              ? 'bg-[var(--spil-accent)] text-[var(--spil-accent-fg)] shadow-sm'
              : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-white/10'
          }`}
        >
          <IoShieldCheckmarkOutline className="w-4 h-4 shrink-0" />
          <span>Akses Jabatan</span>
          <span
            className={`font-mono-tabular text-[11px] px-1.5 py-0.5 rounded-md ${
              sectionTab === 'access'
                ? 'bg-black/15 dark:bg-black/20'
                : 'bg-slate-900/8 dark:bg-white/10 text-slate-600 dark:text-slate-300'
            }`}
          >
            {STAFF_ROLES.length}
          </span>
        </button>
      </div>

      {sectionTab === 'staff' ? (
        <>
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
                        Jabatan
                      </label>
                      <GlassDropdown
                        value={roleInput}
                        options={STAFF_ROLES.map((r) => ({
                          value: r,
                          label: r,
                        }))}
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
                        options={STAFF_SHIFTS.map((s) => ({
                          value: s,
                          label: s,
                        }))}
                        onChange={(val) => setShiftInput(val as StaffShift)}
                        ariaLabel="Pilih shift kerja staf"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                        No. HP / WhatsApp {!editingId && <span className="text-rose-500">*</span>}
                      </label>
                      <input
                        type="tel"
                        value={phoneInput}
                        onChange={(e) => {
                          setPhoneInput(e.target.value);
                          if (formError) setFormError('');
                        }}
                        placeholder="0812-xxxx-xxxx"
                        className={`${inputClass} font-mono-tabular`}
                      />
                    </div>
                  </div>

                  {/* Akun Login Staf: Email & Password */}
                  <div className="pt-3 border-t border-slate-900/10 dark:border-white/10 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        <IoKeyOutline className="w-3.5 h-3.5 text-[var(--spil-accent-text)]" />
                        <span>Akun Login Aplikasi</span>
                      </div>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Masuk menggunakan No. HP terdaftar atau Email &amp; Password
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Email Login {!editingId && <span className="text-rose-500">*</span>}
                        </label>
                        <div className="relative">
                          <IoMailOutline className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                          <input
                            type="email"
                            value={emailInput}
                            onChange={(e) => {
                              setEmailInput(e.target.value);
                              if (formError) setFormError('');
                            }}
                            placeholder="staf@venue.id"
                            autoComplete="off"
                            className={`${inputClass} pl-10`}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                          Password Login {!editingId && <span className="text-rose-500">*</span>}
                        </label>
                        <div className="relative">
                          <IoLockClosedOutline className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                          <input
                            type={showPassword ? 'text' : 'password'}
                            value={passwordInput}
                            onChange={(e) => {
                              setPasswordInput(e.target.value);
                              if (formError) setFormError('');
                            }}
                            placeholder="Minimal 4 karakter"
                            autoComplete="new-password"
                            className={`${inputClass} pl-10 pr-10`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={
                              showPassword
                                ? 'Sembunyikan password'
                                : 'Lihat password'
                            }
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
                          >
                            {showPassword ? (
                              <IoEyeOffOutline className="w-4 h-4" />
                            ) : (
                              <IoEyeOutline className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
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

          {/* Filter & Staff List */}
          <section className="glass-surface rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <IoSearchOutline className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 dark:text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama staf, jabatan, email, atau nomor HP..."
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
                {/* Mobile List Cards */}
                <div className="md:hidden divide-y divide-slate-900/10 dark:divide-white/10 -mx-2">
                  {filteredStaff.map((member) => {
                    const canInputData = !NON_INPUT_ROLES.has(member.role);
                    const handledCount =
                      entryCountByStaff.get(member.name.toLowerCase()) ?? 0;
                    const isActive = member.status === 'active';
                    const accessCount = countEnabledPermissions(member.role);
                    return (
                      <div key={member.id} className="px-2 py-3.5 space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {member.name}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedAccessRole(member.role);
                                  setSectionTab('access');
                                }}
                                title="Atur akses jabatan ini"
                                className="text-xs font-medium text-[var(--spil-accent-text)] hover:underline cursor-pointer"
                              >
                                · {member.role} ({accessCount} akses)
                              </button>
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
                              {member.phone || 'Belum ada no. HP'}
                              {canInputData ? ` · ${handledCount} transaksi` : ''}
                            </div>
                            {member.email && (
                              <div className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300 truncate flex items-center gap-1">
                                <IoMailOutline className="w-3 h-3 text-[var(--spil-accent-text)] shrink-0" />
                                <span className="truncate">{member.email}</span>
                              </div>
                            )}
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
                                <span>
                                  {isActive ? 'Nonaktifkan' : 'Aktifkan'}
                                </span>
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

                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-900/10 dark:border-white/10 text-slate-600 dark:text-slate-400">
                        <th className="py-2.5 pr-3 whitespace-nowrap">
                          Nama Staf
                        </th>
                        <th className="py-2.5 px-3 whitespace-nowrap">
                          Jabatan
                        </th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Shift</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Kontak</th>
                        <th className="py-2.5 px-3 whitespace-nowrap text-right">
                          Transaksi
                        </th>
                        <th className="py-2.5 px-3 whitespace-nowrap">
                          Status
                        </th>
                        <th className="py-2.5 pl-3 whitespace-nowrap text-right">
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900/5 dark:divide-white/5">
                      {filteredStaff.map((member) => {
                        const canInputData = !NON_INPUT_ROLES.has(member.role);
                        const handledCount =
                          entryCountByStaff.get(member.name.toLowerCase()) ?? 0;
                        const isActive = member.status === 'active';
                        const accessCount = countEnabledPermissions(
                          member.role
                        );
                        return (
                          <tr key={member.id}>
                            <td className="py-3 pr-3 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                              {member.name}
                            </td>
                            <td className="py-3 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedAccessRole(member.role);
                                  setSectionTab('access');
                                }}
                                title="Atur hak akses jabatan ini"
                                className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200 hover:text-[var(--spil-accent-text)] transition-colors cursor-pointer"
                              >
                                <span>{member.role}</span>
                                <span className="text-[10px] font-mono-tabular text-slate-500 dark:text-slate-400">
                                  ({accessCount}/{ALL_ROLE_PERMISSION_KEYS.length})
                                </span>
                              </button>
                            </td>
                            <td className="py-3 px-3 font-mono-tabular text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {member.shift}
                            </td>
                            <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              <div className="font-mono-tabular">
                                {member.phone || '-'}
                              </div>
                              {member.email && (
                                <div className="text-[10.5px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                                  <IoMailOutline className="w-3 h-3 text-[var(--spil-accent-text)] shrink-0" />
                                  <span>{member.email}</span>
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right font-mono-tabular text-slate-800 dark:text-slate-200 whitespace-nowrap">
                              {canInputData ? handledCount : ''}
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
                                    onClick={() =>
                                      handleToggleStatus(member.id)
                                    }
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
        </>
      ) : (
        /* Role Access Management Tab */
        <section className="glass-surface rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Pengaturan Hak Akses per Jabatan
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
                Tentukan menu dan fitur yang dapat diakses oleh setiap jabatan saat masuk ke aplikasi.
              </p>
            </div>

            {!isOwnerSession && (
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                <IoLockClosedOutline className="w-3.5 h-3.5 shrink-0" />
                <span>Hanya Owner yang dapat mengubah hak akses</span>
              </div>
            )}
          </div>

          {/* Role Selector Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {STAFF_ROLES.map((role) => {
              const active = selectedAccessRole === role;
              const enabledCount = countEnabledPermissions(role);
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => setSelectedAccessRole(role)}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-[var(--spil-accent)] border-[var(--spil-accent)] text-[var(--spil-accent-fg)] shadow-sm'
                      : 'bg-white/85 dark:bg-slate-950/55 border-slate-900/12 dark:border-white/12 text-slate-800 dark:text-slate-200 hover:border-[var(--spil-accent)]'
                  }`}
                >
                  <span className="text-xs font-semibold truncate">{role}</span>
                  <span
                    className={`font-mono-tabular text-[11px] font-semibold px-1.5 py-0.5 rounded-md shrink-0 ${
                      active
                        ? 'bg-black/15 dark:bg-black/20'
                        : 'bg-slate-900/8 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {enabledCount}/{ALL_ROLE_PERMISSION_KEYS.length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Selected Role Header & Quick Actions */}
          <div className="pt-4 border-t border-slate-900/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <span>Akses Jabatan: {selectedAccessRole}</span>
                {selectedAccessRole === 'Owner' && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                    <IoLockClosedOutline className="w-3 h-3" />
                    Akses Penuh
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {selectedAccessRole === 'Owner'
                  ? 'Jabatan Owner selalu memiliki seluruh akses sistem termasuk mengelola staf dan hak akses jabatan.'
                  : `${countEnabledPermissions(selectedAccessRole)} dari ${ALL_ROLE_PERMISSION_KEYS.length} fitur diaktifkan untuk jabatan ${selectedAccessRole}.`}
              </p>
            </div>

            {canEditSelectedRole && (
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleEnableAllForRole(selectedAccessRole)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <IoCheckmarkOutline className="w-3.5 h-3.5 text-[var(--spil-accent-text)]" />
                  <span>Aktifkan Semua</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleResetRolePermissionsToDefault(selectedAccessRole)
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/90 dark:bg-slate-950/60 border border-slate-900/12 dark:border-white/14 text-slate-700 dark:text-slate-200 hover:border-[var(--spil-accent)] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <IoRefreshOutline className="w-3.5 h-3.5" />
                  <span>Standar Jabatan</span>
                </button>
              </div>
            )}
          </div>

          {/* Permissions Matrix List */}
          <div className="divide-y divide-slate-900/10 dark:divide-white/10 rounded-xl border border-slate-900/10 dark:border-white/10 overflow-hidden bg-white/60 dark:bg-slate-950/40">
            {ROLE_PERMISSION_DEFINITIONS.map((perm) => {
              const enabled = selectedPerms[perm.key];
              const locked = !canEditSelectedRole;
              return (
                <div
                  key={perm.key}
                  className="px-4 py-3 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {perm.label}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {perm.description}
                    </div>
                  </div>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    aria-label={`Akses ${perm.label} untuk ${selectedAccessRole}`}
                    disabled={locked}
                    onClick={() =>
                      handleToggleRolePermission(selectedAccessRole, perm.key)
                    }
                    className={`relative inline-flex w-11 h-6 items-center rounded-full p-0.5 transition-colors shrink-0 ${
                      locked
                        ? 'opacity-65 cursor-not-allowed'
                        : 'cursor-pointer'
                    } ${
                      enabled
                        ? 'bg-[var(--spil-accent)] justify-end'
                        : 'bg-slate-900/15 dark:bg-white/15 justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-sm" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
