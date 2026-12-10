import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  RotateCcw,
  Save,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type { AdminUser, BumdesSettings } from '../types';
import {
  computeBillingAmounts,
  DEFAULT_STAFF_ACCOUNTS,
  FIELD_LIMITS,
  FIREBASE_AUTH_PROVIDERS_URL,
  formatRupiah,
  getReadingTierLines,
  normalizeStaffUsername,
} from '../lib/validation';
import { formatAuthErrorMessage } from '../firebase';

interface SettingsSectionProps {
  settings: BumdesSettings;
  admins: AdminUser[];
  currentUid: string;
  isBootstrappedAdmin?: boolean;
  canResetData?: boolean;
  staffBootstrapWarning?: {
    message: string;
    needsProviderSetup: boolean;
  } | null;
  onEnsureDefaultAccounts?: () => Promise<void>;
  onSaveSettings: (
    payload: Omit<BumdesSettings, 'id' | 'createdByUid' | 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onCreateStaffUser: (payload: {
    username: string;
    password: string;
    displayName: string;
    role: 'admin' | 'operator';
  }) => Promise<void>;
  onAddOperator: (
    targetUid: string,
    email: string,
    displayName: string,
    role: 'admin' | 'operator',
  ) => Promise<void>;
  onRemoveOperator: (targetUid: string) => Promise<void>;
  customerCount?: number;
  onClearAllCustomerData?: () => Promise<void>;
  onResetAndSeedTenData?: () => Promise<void>;
}

export function SettingsSection({
  settings,
  admins,
  currentUid,
  isBootstrappedAdmin = false,
  canResetData = false,
  staffBootstrapWarning = null,
  onEnsureDefaultAccounts,
  onSaveSettings,
  onCreateStaffUser,
  onAddOperator,
  onRemoveOperator,
  customerCount = 0,
  onClearAllCustomerData,
  onResetAndSeedTenData,
}: SettingsSectionProps) {
  const [bumdesName, setBumdesName] = useState(settings.bumdesName);
  const [villageName, setVillageName] = useState(settings.villageName);
  const [ratePerM3, setRatePerM3] = useState(String(settings.ratePerM3));
  const [tier1MaxM3, setTier1MaxM3] = useState(String(settings.tier1MaxM3 || 100));
  const [tier2MaxM3, setTier2MaxM3] = useState(String(settings.tier2MaxM3 || 300));
  const [ratePerM3Tier2, setRatePerM3Tier2] = useState(
    String(
      settings.tieredPricing && settings.ratePerM3Tier2 !== undefined
        ? settings.ratePerM3Tier2
        : settings.ratePerM3 + 1000,
    ),
  );
  const [ratePerM3Tier3, setRatePerM3Tier3] = useState(
    String(
      settings.tieredPricing && settings.ratePerM3Tier3 !== undefined
        ? settings.ratePerM3Tier3
        : settings.ratePerM3 + 2500,
    ),
  );
  const [simUsageM3, setSimUsageM3] = useState('120');
  const [abonemenFee, setAbonemenFee] = useState(String(settings.abonemenFee));
  const [dueDayOfMonth, setDueDayOfMonth] = useState(String(settings.dueDayOfMonth));
  const [paymentBankInfo, setPaymentBankInfo] = useState(settings.paymentBankInfo);
  const [treasurerName, setTreasurerName] = useState(settings.treasurerName);
  const [contactPhone, setContactPhone] = useState(settings.contactPhone);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Create staff account by Username + Password
  const [staffName, setStaffName] = useState('');
  const [staffUsername, setStaffUsername] = useState('');
  const [staffPassword, setStaffPassword] = useState('');
  const [showStaffPass, setShowStaffPass] = useState(false);
  const [staffRole, setStaffRole] = useState<'admin' | 'operator'>('operator');
  const [creatingStaff, setCreatingStaff] = useState(false);
  const [staffMessage, setStaffMessage] = useState<{
    type: 'success' | 'error';
    text: string;
    needsProviderSetup?: boolean;
  } | null>(null);

  // Optional Google UID link fallback
  const [showUidForm, setShowUidForm] = useState(false);
  const [opUid, setOpUid] = useState('');
  const [opEmail, setOpEmail] = useState('');
  const [opName, setOpName] = useState('');
  const [opRole, setOpRole] = useState<'admin' | 'operator'>('operator');
  const [addingOp, setAddingOp] = useState(false);

  // Customer data reset & seed controls
  const [provisioningDefaults, setProvisioningDefaults] = useState(false);
  const [dataActionConfirm, setDataActionConfirm] = useState<'idle' | 'confirm_clear' | 'confirm_reset'>('idle');
  const [processingDataAction, setProcessingDataAction] = useState(false);
  const [dataActionNotice, setDataActionNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const missingDefaultAccounts = DEFAULT_STAFF_ACCOUNTS.filter(
    (acc) => !admins.some((a) => a.username?.toLowerCase() === acc.username && a.role === acc.role),
  );

  useEffect(() => {
    setBumdesName(settings.bumdesName);
    setVillageName(settings.villageName);
    setRatePerM3(String(settings.ratePerM3));
    setTier1MaxM3(String(settings.tier1MaxM3 && settings.tier1MaxM3 > 0 ? settings.tier1MaxM3 : 100));
    setTier2MaxM3(
      String(
        settings.tier2MaxM3 && settings.tier2MaxM3 >= (settings.tier1MaxM3 || 100)
          ? settings.tier2MaxM3
          : 300,
      ),
    );
    setRatePerM3Tier2(
      String(
        settings.tieredPricing && settings.ratePerM3Tier2 !== undefined
          ? settings.ratePerM3Tier2
          : settings.ratePerM3 + 1000,
      ),
    );
    setRatePerM3Tier3(
      String(
        settings.tieredPricing && settings.ratePerM3Tier3 !== undefined
          ? settings.ratePerM3Tier3
          : settings.ratePerM3 + 2500,
      ),
    );
    setAbonemenFee(String(settings.abonemenFee));
    setDueDayOfMonth(String(settings.dueDayOfMonth));
    setPaymentBankInfo(settings.paymentBankInfo);
    setTreasurerName(settings.treasurerName);
    setContactPhone(settings.contactPhone);
  }, [settings]);

  const numericRate = Math.max(0, Math.round(Number(ratePerM3) || 0));
  const numericTier1Max = Math.max(1, Math.round(Number(tier1MaxM3) || 100));
  const numericTier2Max = Math.max(numericTier1Max, Math.round(Number(tier2MaxM3) || 300));
  const numericRate2 = Math.max(0, Math.round(Number(ratePerM3Tier2) || 0));
  const numericRate3 = Math.max(0, Math.round(Number(ratePerM3Tier3) || 0));
  const numericAbonemen = Math.max(0, Math.round(Number(abonemenFee) || 0));
  const numericSimUsage = Math.max(0, Math.min(FIELD_LIMITS.maxMeter, Math.round(Number(simUsageM3) || 0)));

  const simPreview = computeBillingAmounts(0, numericSimUsage, numericRate, numericAbonemen, {
    tieredPricing: true,
    tier1MaxM3: numericTier1Max,
    tier2MaxM3: numericTier2Max,
    ratePerM3Tier2: numericRate2,
    ratePerM3Tier3: numericRate3,
  });
  const simTierLines = getReadingTierLines(simPreview);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSaveSettings({
        bumdesName: bumdesName.trim(),
        villageName: villageName.trim(),
        ratePerM3: numericRate,
        tieredPricing: true,
        tier1MaxM3: numericTier1Max,
        tier2MaxM3: numericTier2Max,
        ratePerM3Tier2: numericRate2,
        ratePerM3Tier3: numericRate3,
        abonemenFee: numericAbonemen,
        dueDayOfMonth: Math.max(1, Math.min(28, Math.round(Number(dueDayOfMonth) || 20))),
        paymentBankInfo: paymentBankInfo.trim(),
        treasurerName: treasurerName.trim(),
        contactPhone: contactPhone.trim(),
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setStaffMessage(null);
    const cleanUser = normalizeStaffUsername(staffUsername);
    if (cleanUser.length < 3) {
      setStaffMessage({
        type: 'error',
        text: 'Username minimal 3 karakter (huruf kecil, angka, titik, atau garis bawah).',
      });
      return;
    }
    if (staffPassword.length < 6) {
      setStaffMessage({
        type: 'error',
        text: 'Password minimal 6 karakter.',
      });
      return;
    }

    setCreatingStaff(true);
    try {
      await onCreateStaffUser({
        username: cleanUser,
        password: staffPassword,
        displayName: staffName.trim(),
        role: staffRole,
      });
      setStaffMessage({
        type: 'success',
        text: `Akun "${cleanUser}" (${staffName.trim()}) berhasil dibuat dan siap digunakan login.`,
      });
      setStaffName('');
      setStaffUsername('');
      setStaffPassword('');
      setStaffRole('operator');
    } catch (err) {
      const formatted = formatAuthErrorMessage(err);
      setStaffMessage({
        type: 'error',
        text: formatted.message,
        needsProviderSetup: formatted.needsProviderSetup,
      });
    } finally {
      setCreatingStaff(false);
    }
  };

  const handleAddOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opUid.trim() || !opEmail.trim() || !opName.trim()) return;
    setAddingOp(true);
    try {
      await onAddOperator(opUid.trim(), opEmail.trim(), opName.trim(), opRole);
      setOpUid('');
      setOpEmail('');
      setOpName('');
      setShowUidForm(false);
    } finally {
      setAddingOp(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-lg sm:text-xl font-bold text-slate-900">
          Pengaturan Tarif &amp; Kelola User BUMDes
        </h1>
        <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
          Atur tarif per meter kubik air, biaya abonemen, dan buat akun petugas pencatat meteran.
        </p>
      </div>

      {/* Staff & Admin User Management Panel */}
      <div className="bg-white border border-slate-200 rounded-2xl lg:rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-sky-700 shrink-0" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Kelola User &amp; Petugas Pencatat
              </h2>
              <p className="text-xs text-slate-500">
                Petugas login memakai username &amp; password; nama petugas otomatis tercatat pada
                setiap meteran yang diinput.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowUidForm((prev) => !prev)}
            className="text-xs font-medium text-sky-700 hover:text-sky-800 self-start sm:self-center cursor-pointer"
          >
            {showUidForm ? 'Tutup Form UID Google' : '+ Tautkan UID Google'}
          </button>
        </div>

        {(staffBootstrapWarning || (isBootstrappedAdmin && missingDefaultAccounts.length > 0 && onEnsureDefaultAccounts)) && (
          <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50 text-xs text-amber-900 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-semibold">
                  Akun Bawaan: Ulul Fahmi (Admin: <span className="font-mono">ululfahmi</span>) &amp;
                  Reni (Petugas: <span className="font-mono">reni</span>)
                </div>
                {staffBootstrapWarning ? (
                  <p className="mt-0.5 text-red-700">{staffBootstrapWarning.message}</p>
                ) : (
                  <p className="mt-0.5 text-amber-800">
                    Klik tombol di samping untuk membuat/mengaktifkan akun login tanpa Google secara
                    otomatis.
                  </p>
                )}
              </div>
              {onEnsureDefaultAccounts && (
                <button
                  type="button"
                  disabled={provisioningDefaults}
                  onClick={async () => {
                    setProvisioningDefaults(true);
                    setStaffMessage(null);
                    try {
                      await onEnsureDefaultAccounts();
                      setStaffMessage({
                        type: 'success',
                        text: 'Akun Admin Ulul Fahmi (ululfahmi) dan Petugas Reni (reni) sudah aktif dan siap digunakan login.',
                      });
                    } catch (err) {
                      const formatted = formatAuthErrorMessage(err);
                      setStaffMessage({
                        type: 'error',
                        text: formatted.message,
                        needsProviderSetup: formatted.needsProviderSetup,
                      });
                    } finally {
                      setProvisioningDefaults(false);
                    }
                  }}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-lg cursor-pointer disabled:opacity-60 shrink-0 whitespace-nowrap"
                >
                  {provisioningDefaults ? 'Membuat Akun...' : 'Aktifkan Ulul Fahmi & Reni'}
                </button>
              )}
            </div>
            {staffBootstrapWarning?.needsProviderSetup && (
              <div>
                <a
                  href={FIREBASE_AUTH_PROVIDERS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold underline text-red-900"
                >
                  Aktifkan Email/Password di Firebase Console sekarang →
                </a>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleCreateStaff} className="space-y-3 pt-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Lengkap Pencatat
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.fullNameMax}
                placeholder="Mis. Agus Pratama"
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Username Login
              </label>
              <input
                type="text"
                required
                autoCapitalize="none"
                autoCorrect="off"
                maxLength={32}
                placeholder="Mis. agus"
                value={staffUsername}
                onChange={(e) => setStaffUsername(normalizeStaffUsername(e.target.value))}
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-xs font-mono border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Password (min. 6 karakter)
              </label>
              <div className="relative">
                <input
                  type={showStaffPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  placeholder="Password petugas"
                  value={staffPassword}
                  onChange={(e) => setStaffPassword(e.target.value)}
                  className="w-full min-h-[44px] pl-3 pr-10 py-2 text-base sm:text-xs border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
                <button
                  type="button"
                  onClick={() => setShowStaffPass((prev) => !prev)}
                  aria-label="Lihat atau sembunyikan password"
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[38px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  {showStaffPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Peran Akun</label>
              <div className="flex gap-2">
                <select
                  value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value as 'admin' | 'operator')}
                  className="min-h-[44px] px-2.5 py-2 text-base sm:text-xs border border-slate-300 rounded-xl lg:rounded-lg bg-white flex-1"
                >
                  <option value="operator">Petugas</option>
                  <option value="admin">Admin</option>
                </select>
                <button
                  type="submit"
                  disabled={creatingStaff}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-xl lg:rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{creatingStaff ? 'Membuat...' : 'Buat User'}</span>
                </button>
              </div>
            </div>
          </div>

          {staffMessage && (
            <div
              className={`p-3 rounded-xl text-xs space-y-1 ${
                staffMessage.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border border-red-200 text-red-700'
              }`}
            >
              <div>{staffMessage.text}</div>
              {staffMessage.needsProviderSetup && (
                <div>
                  <a
                    href={FIREBASE_AUTH_PROVIDERS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold underline text-red-900"
                  >
                    Aktifkan Email/Password di Firebase Console sekarang →
                  </a>
                </div>
              )}
            </div>
          )}
        </form>

        {showUidForm && (
          <form
            onSubmit={handleAddOperator}
            className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-200"
          >
            <input
              type="text"
              required
              placeholder="UID Firebase Google"
              value={opUid}
              onChange={(e) => setOpUid(e.target.value)}
              className="min-h-[44px] px-3 py-2 text-base sm:text-xs font-mono border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
            <input
              type="email"
              required
              placeholder="Email Google"
              value={opEmail}
              onChange={(e) => setOpEmail(e.target.value)}
              className="min-h-[44px] px-3 py-2 text-base sm:text-xs border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
            <input
              type="text"
              required
              placeholder="Nama Petugas"
              value={opName}
              onChange={(e) => setOpName(e.target.value)}
              className="min-h-[44px] px-3 py-2 text-base sm:text-xs border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
            <div className="flex gap-2">
              <select
                value={opRole}
                onChange={(e) => setOpRole(e.target.value as 'admin' | 'operator')}
                className="min-h-[44px] px-2.5 py-2 text-base sm:text-xs border border-slate-300 rounded-xl lg:rounded-lg bg-white flex-1 sm:flex-none"
              >
                <option value="operator">Petugas</option>
                <option value="admin">Admin</option>
              </select>
              <button
                type="submit"
                disabled={addingOp}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl lg:rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Tautkan</span>
              </button>
            </div>
          </form>
        )}

        {admins.length > 0 && (
          <div className="border border-slate-200 rounded-xl lg:rounded-lg divide-y divide-slate-200 text-xs">
            {admins.map((adm) => (
              <div key={adm.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 truncate">{adm.displayName}</div>
                  <div className="text-slate-600 truncate">
                    {adm.username ? (
                      <span className="font-mono font-medium text-sky-700 mr-2">
                        @{adm.username}
                      </span>
                    ) : null}
                    <span className="text-slate-500">{adm.email}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`font-semibold ${
                      adm.role === 'admin' ? 'text-sky-700' : 'text-slate-700'
                    }`}
                  >
                    {adm.role === 'admin' ? 'Admin' : 'Petugas'}
                  </span>
                  {adm.id !== currentUid && (adm.role !== 'admin' || isBootstrappedAdmin) && (
                    <button
                      type="button"
                      onClick={() => onRemoveOperator(adm.id)}
                      className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-red-600 rounded-lg cursor-pointer"
                      title="Cabut akses petugas"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Tariff & BUMDes Settings Form */}
      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-2xl lg:rounded-xl p-4 sm:p-6 space-y-5"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Nama Unit BUMDes
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.bumdesNameMax}
              value={bumdesName}
              onChange={(e) => setBumdesName(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Nama Desa</label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.villageNameMax}
              value={villageName}
              onChange={(e) => setVillageName(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
        </div>

        {/* Progressive 3-Tier Pricing + Abonemen (Always Active) */}
        <div className="border border-slate-200 rounded-xl p-4 space-y-4 bg-slate-50/60">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Skema Tarif 3 Tingkat &amp; Abonemen Bulanan
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Semua pencatatan meteran otomatis menghitung harga berdasarkan 3 tingkat pemakaian
              dan abonemen di bawah ini.
            </p>
          </div>

          <div className="space-y-3">
              {/* Tier 1 */}
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-5">
                  <div className="text-xs font-semibold text-sky-800">Tingkat 1 (Pemakaian Awal)</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Dari 1 m³ sampai batas kubik Tingkat 1
                  </div>
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Batas s/d (m³)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={FIELD_LIMITS.maxMeter}
                    required
                    value={tier1MaxM3}
                    onChange={(e) => {
                      setTier1MaxM3(e.target.value);
                      const val = Number(e.target.value) || 1;
                      if (Number(tier2MaxM3) < val) {
                        setTier2MaxM3(String(val));
                      }
                    }}
                    className="w-full min-h-[42px] px-3 py-1.5 text-base sm:text-xs font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Harga 1 per m³ (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={FIELD_LIMITS.maxFee}
                    step={100}
                    required
                    value={ratePerM3}
                    onChange={(e) => setRatePerM3(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-1.5 text-base sm:text-xs font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
              </div>

              {/* Tier 2 */}
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-5">
                  <div className="text-xs font-semibold text-amber-800">
                    Tingkat 2 (Melebihi {numericTier1Max} m³)
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Sisa pemakaian di atas {numericTier1Max} m³ s/d batas Tingkat 2
                  </div>
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Batas s/d (m³)
                  </label>
                  <input
                    type="number"
                    min={numericTier1Max}
                    max={FIELD_LIMITS.maxMeter}
                    required
                    value={tier2MaxM3}
                    onChange={(e) => setTier2MaxM3(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-1.5 text-base sm:text-xs font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Harga 2 per m³ (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={FIELD_LIMITS.maxFee}
                    step={100}
                    required
                    value={ratePerM3Tier2}
                    onChange={(e) => setRatePerM3Tier2(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-1.5 text-base sm:text-xs font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
              </div>

              {/* Tier 3 */}
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-5">
                  <div className="text-xs font-semibold text-rose-800">
                    Tingkat 3 (Melebihi {numericTier2Max} m³)
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Sisa pemakaian di atas {numericTier2Max} m³ seterusnya
                  </div>
                </div>
                <div className="sm:col-span-3">
                  <div className="text-xs text-slate-500 font-mono pb-2">
                    &gt; {numericTier2Max} m³
                  </div>
                </div>
                <div className="sm:col-span-4">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Harga 3 per m³ (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={FIELD_LIMITS.maxFee}
                    step={100}
                    required
                    value={ratePerM3Tier3}
                    onChange={(e) => setRatePerM3Tier3(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-1.5 text-base sm:text-xs font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Abonemen Bulanan (Rp)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={FIELD_LIMITS.maxFee}
                    step={500}
                    required
                    value={abonemenFee}
                    onChange={(e) => setAbonemenFee(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Jatuh Tempo (Tgl 1–28)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={28}
                    required
                    value={dueDayOfMonth}
                    onChange={(e) => setDueDayOfMonth(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
              </div>
            </div>

          {/* Live tariff simulation box */}
          <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-800">Simulasi Hitung Otomatis:</span>
                <input
                  type="number"
                  min={0}
                  max={FIELD_LIMITS.maxMeter}
                  value={simUsageM3}
                  onChange={(e) => setSimUsageM3(e.target.value)}
                  aria-label="Simulasi pemakaian kubik"
                  className="w-20 min-h-[34px] px-2 py-1 text-xs font-mono tabular-nums border border-slate-300 rounded-lg"
                />
                <span className="text-slate-600">m³</span>
              </div>
              <div className="flex items-center gap-1.5">
                {['15', '120', '500'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setSimUsageM3(preset)}
                    className={`px-2 py-1 rounded-md font-mono text-[11px] border cursor-pointer ${
                      simUsageM3 === preset
                        ? 'bg-sky-50 border-sky-600 text-sky-800 font-semibold'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {preset} m³
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1 text-slate-600 pt-1 border-t border-slate-100">
              {simTierLines.map((line) => (
                <div key={line.tier} className="flex items-center justify-between gap-2">
                  <span>
                    {line.label}: {line.usageM3} m³ × {formatRupiah(line.ratePerM3)}
                  </span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatRupiah(line.amount)}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between gap-2">
                <span>Abonemen Bulanan</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {formatRupiah(simPreview.abonemenFee)}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200 font-semibold text-slate-900">
                <span>Total Simulasi ({numericSimUsage} m³)</span>
                <span className="font-mono tabular-nums text-sm text-sky-700">
                  {formatRupiah(simPreview.totalAmount)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Nama Bendahara / Penanggung Jawab
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.treasurerNameMax}
              value={treasurerName}
              onChange={(e) => setTreasurerName(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              No. WhatsApp Layanan BUMDes
            </label>
            <input
              type="text"
              maxLength={FIELD_LIMITS.contactPhoneMax}
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            Informasi Rekening Bank / Loket Pembayaran Desa
          </label>
          <textarea
            rows={2}
            maxLength={FIELD_LIMITS.paymentBankInfoMax}
            value={paymentBankInfo}
            onChange={(e) => setPaymentBankInfo(e.target.value)}
            className="w-full px-3 py-2.5 text-base sm:text-sm border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
          />
        </div>

        <div className="pt-3 border-t border-slate-200 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-emerald-700 font-medium text-center sm:text-left">
            {savedNotice && (
              <span className="inline-flex items-center gap-1.5">
                <Check className="w-4 h-4" />
                Pengaturan tarif BUMDes tersimpan.
              </span>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-xl lg:rounded-lg transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
          </button>
        </div>
      </form>

      {/* Customer Data Reset & 10-Customer 2-Month Seed Panel */}
      {canResetData && (onClearAllCustomerData || onResetAndSeedTenData) ? (
        <div className="bg-white border border-slate-200 rounded-2xl lg:rounded-xl p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Data Pelanggan &amp; Data Contoh (10 Warga)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Saat ini tersimpan <span className="font-semibold text-slate-800">{customerCount}</span>{' '}
                pelanggan. Anda dapat menghapus semua data pelanggan atau langsung mengisi ulang 10
                pelanggan contoh beserta transaksi 2 bulan terakhir (2 bulan lalu, bulan lalu, dan
                bulan ini).
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row flex-wrap gap-3">
            {onClearAllCustomerData && (
              <button
                type="button"
                disabled={processingDataAction}
                onClick={() => {
                  setDataActionNotice(null);
                  setDataActionConfirm((prev) =>
                    prev === 'confirm_clear' ? 'idle' : 'confirm_clear',
                  );
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-xl lg:rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" />
                <span>Hapus Semua Data Pelanggan</span>
              </button>
            )}

            {onResetAndSeedTenData && (
              <button
                type="button"
                disabled={processingDataAction}
                onClick={() => {
                  setDataActionNotice(null);
                  setDataActionConfirm((prev) =>
                    prev === 'confirm_reset' ? 'idle' : 'confirm_reset',
                  );
                }}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl lg:rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Hapus Data Lama &amp; Seed 10 Pelanggan (2 Bulan Lalu)</span>
              </button>
            )}
          </div>

          {dataActionConfirm !== 'idle' && (
            <div
              className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                dataActionConfirm === 'confirm_clear'
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div className="flex items-start gap-2.5 text-xs">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">
                    {dataActionConfirm === 'confirm_clear'
                      ? 'Konfirmasi Hapus Semua Data Pelanggan & Tagihan'
                      : 'Konfirmasi Hapus Data Lama & Seed 10 Pelanggan'}
                  </div>
                  <p className="mt-0.5 opacity-90">
                    {dataActionConfirm === 'confirm_clear'
                      ? 'Seluruh data pelanggan dan riwayat catatan meteran akan dihapus permanen. Pengaturan tarif & akun petugas tetap aman.'
                      : 'Seluruh data pelanggan & catatan meteran lama akan dihapus, lalu diisi otomatis 10 pelanggan (TIRTA-001 s/d TIRTA-010) dengan transaksi 2 bulan lalu, bulan lalu, dan bulan ini sesuai tarif aktif (pencatat: Ulul Fahmi).'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={processingDataAction}
                  onClick={() => setDataActionConfirm('idle')}
                  className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-xl lg:rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-60"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={processingDataAction}
                  onClick={async () => {
                    setProcessingDataAction(true);
                    setDataActionNotice(null);
                    try {
                      if (dataActionConfirm === 'confirm_clear' && onClearAllCustomerData) {
                        await onClearAllCustomerData();
                        setDataActionNotice({
                          type: 'success',
                          text: 'Semua data pelanggan dan riwayat tagihan berhasil dihapus.',
                        });
                      } else if (dataActionConfirm === 'confirm_reset' && onResetAndSeedTenData) {
                        await onResetAndSeedTenData();
                        setDataActionNotice({
                          type: 'success',
                          text: 'Berhasil menghapus data lama dan memuat 10 pelanggan (pencatat: Ulul Fahmi) dengan transaksi 2 bulan terakhir.',
                        });
                      }
                      setDataActionConfirm('idle');
                    } catch (err) {
                      setDataActionNotice({
                        type: 'error',
                        text:
                          err instanceof Error
                            ? err.message
                            : 'Terjadi kesalahan saat memproses data pelanggan.',
                      });
                    } finally {
                      setProcessingDataAction(false);
                    }
                  }}
                  className={`min-h-[40px] px-4 py-2 text-xs font-semibold text-white rounded-xl lg:rounded-lg cursor-pointer disabled:opacity-60 whitespace-nowrap ${
                    dataActionConfirm === 'confirm_clear'
                      ? 'bg-red-600 hover:bg-red-700'
                      : 'bg-amber-700 hover:bg-amber-800'
                  }`}
                >
                  {processingDataAction
                    ? 'Memproses...'
                    : dataActionConfirm === 'confirm_clear'
                      ? 'Ya, Hapus Semua'
                      : 'Ya, Hapus & Seed 10 Data'}
                </button>
              </div>
            </div>
          )}

          {dataActionNotice && (
            <div
              className={`p-3 rounded-xl text-xs font-medium ${
                dataActionNotice.type === 'success'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border border-red-200 text-red-700'
              }`}
            >
              {dataActionNotice.text}
            </div>
          )}
        </div>
      ) : (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl lg:rounded-xl p-4 sm:p-5 text-xs text-slate-600">
          <div className="font-semibold text-slate-800">Hak Akses Admin Terkelola</div>
          <p className="mt-1">
            Anda memiliki akses penuh untuk mengatur tarif, data pelanggan, pencatatan meteran,
            pembayaran, serta menambah/menghapus petugas. Fitur reset/hapus massal seluruh data
            dikunci khusus untuk Pemilik Utama (login Google).
          </p>
        </div>
      )}
    </div>
  );
}
