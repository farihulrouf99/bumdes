import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  Droplets,
  Eye,
  FileSpreadsheet,
  Gauge,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  Settings,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import {
  auth,
  db,
  formatAuthErrorMessage,
  handleFirestoreError,
  OperationType,
  signOutUser,
  updateCurrentUserPassword,
} from './firebase';
import type {
  AdminTab,
  AdminUser,
  BumdesSettings,
  Customer,
  WaterReading,
} from './types';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  DEFAULT_BUMDES_SETTINGS,
  getCurrentPeriod,
  isStaffSyntheticEmail,
  SEED_RECORDER_NAME,
} from './lib/validation';
import {
  addOperatorAdmin,
  adminConfirmPayment,
  clearAllCustomersAndReadings,
  createStaffOperatorUser,
  deleteWaterReading,
  ensureDefaultStaffAccounts,
  fetchAdminRecord,
  fetchAdminsList,
  fetchBumdesSettings,
  removeCustomer,
  removeOperatorAdmin,
  resetAndSeedSampleVillageData,
  residentSubmitPaymentConfirmation,
  saveBumdesSettings,
  saveCustomer,
  saveWaterReading,
  seedSampleVillageData,
  updateOwnStaffProfile,
} from './lib/waterService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { OverviewSection } from './components/OverviewSection';
import { ReadingsLedgerSection } from './components/ReadingsLedgerSection';
import { CustomersSection } from './components/CustomersSection';
import { ResidentPortalSection } from './components/ResidentPortalSection';
import { SettingsSection } from './components/SettingsSection';
import { ProfileSection } from './components/ProfileSection';
import { CustomerModal } from './components/CustomerModal';
import { ReadingModal } from './components/ReadingModal';
import { PaymentModal } from './components/PaymentModal';
import { ReceiptModal } from './components/ReceiptModal';
import { MeterScannerModal } from './components/MeterScannerModal';
import { MeterQrLabelModal } from './components/MeterQrLabelModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

function WaterAppShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [isBootstrappedAdmin, setIsBootstrappedAdmin] = useState(false);
  const [staffRecord, setStaffRecord] = useState<AdminUser | null>(null);
  const [displayNameOverride, setDisplayNameOverride] = useState<string | null>(null);
  const [roleLoading, setRoleLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState<string>(getCurrentPeriod());

  const [settings, setSettings] = useState<BumdesSettings>({
    ...DEFAULT_BUMDES_SETTINGS,
    createdByUid: '',
  });
  const [hasSettingsDoc, setHasSettingsDoc] = useState(false);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [readings, setReadings] = useState<WaterReading[]>([]);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [staffBootstrapWarning, setStaffBootstrapWarning] = useState<{
    message: string;
    needsProviderSetup: boolean;
  } | null>(null);
  const defaultStaffProvisionedRef = useRef<string | null>(null);

  // Modals state
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);

  const [readingModalOpen, setReadingModalOpen] = useState(false);
  const [editingReading, setEditingReading] = useState<WaterReading | null>(null);
  const [preselectedCustomerId, setPreselectedCustomerId] = useState<string | undefined>(
    undefined,
  );

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentModalMode, setPaymentModalMode] = useState<'admin_confirm' | 'resident_submit'>(
    'admin_confirm',
  );
  const [paymentTargetReading, setPaymentTargetReading] = useState<WaterReading | null>(null);

  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [receiptTargetReading, setReceiptTargetReading] = useState<WaterReading | null>(null);

  const [scannerModalOpen, setScannerModalOpen] = useState(false);
  const [prefilledScannedCode, setPrefilledScannedCode] = useState('');
  const [qrLabelModalOpen, setQrLabelModalOpen] = useState(false);
  const [qrLabelTargets, setQrLabelTargets] = useState<Customer[]>([]);

  // 1. Auth readiness gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setDisplayNameOverride(null);
      if (!firebaseUser) {
        setIsBootstrappedAdmin(false);
        setStaffRecord(null);
        setRoleLoading(false);
        setAuthReady(true);
        return;
      }

      setRoleLoading(true);
      try {
        const bootstrapped =
          firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL &&
          firebaseUser.emailVerified;
        setIsBootstrappedAdmin(Boolean(bootstrapped));
        const record = await fetchAdminRecord(firebaseUser.uid).catch(() => null);
        setStaffRecord(record);
      } catch {
        setIsBootstrappedAdmin(false);
        setStaffRecord(null);
      } finally {
        setRoleLoading(false);
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const isStaff = Boolean(isBootstrappedAdmin || staffRecord);
  const isSuperAdmin = Boolean(isBootstrappedAdmin || staffRecord?.role === 'admin');
  const canResetData = Boolean(isBootstrappedAdmin);
  const isRevokedStaffAccount = Boolean(user && !isStaff && isStaffSyntheticEmail(user.email));

  // 2. Load BUMDes settings + attach bounded listeners once auth is ready
  const uid = user?.uid ?? '';
  const userEmail = user?.email ?? '';

  useEffect(() => {
    if (!authReady || !uid || roleLoading || isRevokedStaffAccount) {
      if (isRevokedStaffAccount) setDataLoading(false);
      return;
    }

    let active = true;
    setDataLoading(true);

    void (async () => {
      try {
        const loadedSettings = await fetchBumdesSettings();
        if (active && loadedSettings) {
          setSettings(loadedSettings);
          setHasSettingsDoc(true);
        }
        if (isSuperAdmin) {
          const loadedAdmins = await fetchAdminsList();
          if (active) setAdmins(loadedAdmins);

          if (isBootstrappedAdmin && defaultStaffProvisionedRef.current !== uid) {
            defaultStaffProvisionedRef.current = uid;
            try {
              const ensured = await ensureDefaultStaffAccounts(uid, loadedAdmins);
              if (active) {
                setAdmins(ensured.admins);
                setStaffBootstrapWarning(null);
              }
            } catch (err) {
              const formatted = formatAuthErrorMessage(err);
              if (active) {
                setStaffBootstrapWarning({
                  message: formatted.message,
                  needsProviderSetup: formatted.needsProviderSetup,
                });
              }
            }
          }
        } else if (active) {
          setAdmins([]);
        }
      } catch {
        // Error handler already logs/throws or falls back gracefully on missing doc
      }
    })();

    const customersQuery = isStaff
      ? query(collection(db, 'customers'), orderBy('customerCode', 'asc'), limit(500))
      : query(
          collection(db, 'customers'),
          where('linkedEmail', '==', userEmail.toLowerCase()),
          limit(50),
        );

    const readingsQuery = isStaff
      ? query(collection(db, 'readings'), orderBy('period', 'desc'), limit(1000))
      : query(
          collection(db, 'readings'),
          where('linkedEmail', '==', userEmail.toLowerCase()),
          limit(200),
        );

    const unsubCustomers = onSnapshot(
      customersQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Customer, 'id'>),
        }));
        setCustomers(list);
        setDataLoading(false);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'customers');
      },
    );

    const unsubReadings = onSnapshot(
      readingsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<WaterReading, 'id'>),
        }));
        setReadings(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'readings');
      },
    );

    return () => {
      active = false;
      unsubCustomers();
      unsubReadings();
    };
  }, [authReady, uid, userEmail, isStaff, isSuperAdmin, isRevokedStaffAccount, roleLoading]);

  if (!authReady || roleLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-600 font-medium">Memuat sistem TirtaDesa BUMDes...</div>
      </div>
    );
  }

  if (!user) {
    return <LoginView />;
  }

  if (isRevokedStaffAccount) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-200 text-red-700 flex items-center justify-center mx-auto">
            <LogOut className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-900">Akses Petugas Dinonaktifkan</h1>
            <p className="text-sm text-slate-600 mt-1">
              Akun petugas ini sudah dicabut aksesnya oleh Admin BUMDes. Silakan hubungi Admin
              jika membutuhkan akses kembali.
            </p>
          </div>
          <button
            type="button"
            onClick={() => signOutUser()}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar</span>
          </button>
        </div>
      </div>
    );
  }

  const currentRecorderName =
    displayNameOverride ||
    staffRecord?.displayName ||
    user.displayName ||
    (staffRecord?.username
      ? `@${staffRecord.username}`
      : user.email?.split('@')[0] || 'Petugas BUMDes');

  const hasPasswordLogin = Boolean(
    user.providerData?.some((provider) => provider.providerId === 'password'),
  );
  const roleLabel = isBootstrappedAdmin
    ? 'Pemilik Utama (Google)'
    : isSuperAdmin
      ? 'Admin BUMDes'
      : 'Petugas Pencatat';

  const nextSuggestedCode = `TIRTA-${String(customers.length + 1).padStart(3, '0')}`;

  const handleOpenAddCustomer = () => {
    setEditingCustomer(null);
    setPrefilledScannedCode('');
    setCustomerModalOpen(true);
  };

  const handleOpenNewReading = (customerId?: string) => {
    if (customerId) {
      const existingForPeriod = readings.find(
        (r) => r.customerId === customerId && r.period === selectedPeriod,
      );
      if (existingForPeriod) {
        setEditingReading(existingForPeriod);
        setPreselectedCustomerId(undefined);
        setReadingModalOpen(true);
        return;
      }
    }
    setEditingReading(null);
    setPreselectedCustomerId(customerId);
    setReadingModalOpen(true);
  };

  const handleMatchedScannedCustomer = (matched: Customer) => {
    setScannerModalOpen(false);
    handleOpenNewReading(matched.id);
  };

  const handleCreateCustomerFromScan = (scannedCode: string) => {
    setScannerModalOpen(false);
    setEditingCustomer(null);
    setPrefilledScannedCode(scannedCode);
    setCustomerModalOpen(true);
  };

  const handleEnsureDefaultAccounts = async () => {
    if (!user?.uid || !isBootstrappedAdmin) return;
    const currentList = await fetchAdminsList();
    const ensured = await ensureDefaultStaffAccounts(user.uid, currentList);
    setAdmins(ensured.admins);
    setStaffBootstrapWarning(null);
  };

  const handleSeedDemo = async () => {
    if (!user?.email || !canResetData) return;
    setSeeding(true);
    try {
      await handleEnsureDefaultAccounts().catch(() => {});
      await seedSampleVillageData(
        user.uid,
        user.email,
        SEED_RECORDER_NAME,
        hasSettingsDoc ? settings : undefined,
        hasSettingsDoc,
      );
      if (!hasSettingsDoc) {
        const updatedSettings = await fetchBumdesSettings();
        if (updatedSettings) {
          setSettings(updatedSettings);
          setHasSettingsDoc(true);
        }
      }
    } finally {
      setSeeding(false);
    }
  };

  const handleClearAllCustomerData = async () => {
    if (!canResetData) return;
    await clearAllCustomersAndReadings();
    setSelectedPeriod(getCurrentPeriod());
  };

  const handleResetAndSeedTenData = async () => {
    if (!user?.email || !canResetData) return;
    setSeeding(true);
    try {
      await handleEnsureDefaultAccounts().catch(() => {});
      await resetAndSeedSampleVillageData(
        user.uid,
        user.email,
        SEED_RECORDER_NAME,
        hasSettingsDoc ? settings : undefined,
        hasSettingsDoc,
      );
      setSelectedPeriod(getCurrentPeriod());
      if (!hasSettingsDoc) {
        const updatedSettings = await fetchBumdesSettings();
        if (updatedSettings) {
          setSettings(updatedSettings);
          setHasSettingsDoc(true);
        }
      }
    } finally {
      setSeeding(false);
    }
  };

  const allNavItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
    { id: 'readings', label: 'Catat Meter & Tagihan', icon: FileSpreadsheet },
    { id: 'customers', label: 'Data Pelanggan', icon: Users },
    { id: 'resident_preview', label: 'Tampilan Warga', icon: Eye },
    { id: 'profile', label: 'Profil & Password', icon: UserCog },
    { id: 'settings', label: 'Pengaturan & User', icon: Settings },
  ];

  const navItems = isSuperAdmin
    ? allNavItems
    : allNavItems.filter((item) => item.id !== 'settings');

  const effectiveTab: AdminTab =
    !isSuperAdmin && activeTab === 'settings' ? 'overview' : activeTab;

  const activeTabTitle = isStaff
    ? navItems.find((item) => item.id === effectiveTab)?.label || 'Ringkasan'
    : 'Portal Tagihan Air Warga';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Mobile Nav Drawer Overlay */}
      {isStaff && mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden no-print"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Sidebar (Admin & Petugas) */}
      {isStaff && (
        <aside
          className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-64 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 no-print ${
            mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
        >
          <div>
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Droplets className="w-5 h-5 text-sky-700 shrink-0" />
                <span className="text-base font-bold text-slate-900 truncate">
                  {settings.bumdesName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md cursor-pointer"
                aria-label="Tutup menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = effectiveTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-sky-50 text-sky-800'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-sky-700' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="p-4 border-t border-slate-200 space-y-2.5">
            <PWAInstallButton />
            <div className="min-w-0 pt-1">
              <div className="text-xs font-semibold text-slate-900 truncate">
                {currentRecorderName}
              </div>
              <div className="text-[11px] font-medium text-sky-700 truncate">
                {isSuperAdmin ? 'Admin BUMDes' : 'Petugas Pencatat'}
                {staffRecord?.username ? ` · @${staffRecord.username}` : ''}
              </div>
              {!staffRecord?.username && (
                <div className="text-xs text-slate-500 truncate">{user.email}</div>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveTab('profile');
                setMobileNavOpen(false);
              }}
              className={`w-full min-h-[40px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                effectiveTab === 'profile'
                  ? 'bg-sky-50 text-sky-800 border-sky-200'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <UserCog className="w-3.5 h-3.5" />
              <span>Ubah Nama &amp; Password</span>
            </button>
            <button
              type="button"
              onClick={() => signOutUser()}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </aside>
      )}

      {/* Main Content Area */}
      <div
        className={`flex-1 min-w-0 flex flex-col ${
          receiptModalOpen || qrLabelModalOpen ? 'no-print' : ''
        }`}
      >
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-4 lg:px-6 h-14 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            {isStaff ? (
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center text-slate-700 hover:text-slate-900 rounded-xl active:bg-slate-100 cursor-pointer"
                aria-label="Buka menu navigasi"
              >
                <Menu className="w-5 h-5" />
              </button>
            ) : (
              <div className="w-8 h-8 rounded-lg bg-sky-700 text-white flex items-center justify-center shrink-0 lg:hidden">
                <Droplets className="w-4 h-4" />
              </div>
            )}

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 truncate hidden lg:inline">
                {settings.bumdesName}
              </span>
              <span className="text-slate-300 hidden lg:inline" aria-hidden="true">
                /
              </span>
              <span className="text-base lg:text-sm font-bold lg:font-semibold text-slate-900 truncate">
                {activeTabTitle}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isStaff ? (
              <>
                <button
                  type="button"
                  onClick={() => setScannerModalOpen(true)}
                  className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Scan Meteran</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenNewReading()}
                  className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 min-h-[40px] text-xs sm:text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 active:scale-[0.98] rounded-xl lg:rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Gauge className="w-4 h-4" />
                  <span>Catat Meter</span>
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <PWAInstallButton compact />
                <button
                  type="button"
                  onClick={() => signOutUser()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-xl lg:rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Keluar</span>
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Viewport Container */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-4 pb-24 lg:py-6">
          {dataLoading ? (
            <div className="space-y-4">
              <div className="h-8 w-56 bg-slate-200 rounded-lg animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                {[1, 2, 3, 4].map((idx) => (
                  <div
                    key={idx}
                    className="h-24 sm:h-28 bg-white border border-slate-200 rounded-2xl lg:rounded-xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-72 bg-white border border-slate-200 rounded-2xl lg:rounded-xl animate-pulse" />
            </div>
          ) : !isStaff ? (
            <ResidentPortalSection
              userEmail={userEmail}
              isAdminPreview={false}
              customers={customers}
              readings={readings}
              settings={settings}
              onResidentSubmitPayment={(reading) => {
                setPaymentTargetReading(reading);
                setPaymentModalMode('resident_submit');
                setPaymentModalOpen(true);
              }}
              onOpenReceipt={(reading) => {
                setReceiptTargetReading(reading);
                setReceiptModalOpen(true);
              }}
            />
          ) : (
            <>
              {effectiveTab === 'overview' && (
                <OverviewSection
                  selectedPeriod={selectedPeriod}
                  onPeriodChange={setSelectedPeriod}
                  customers={customers}
                  readings={readings}
                  settings={settings}
                  seeding={seeding}
                  onSeedDemo={canResetData ? handleSeedDemo : undefined}
                  onOpenAddCustomer={handleOpenAddCustomer}
                  onOpenNewReading={handleOpenNewReading}
                  onOpenScanner={() => setScannerModalOpen(true)}
                  onOpenConfirmPayment={(reading) => {
                    setPaymentTargetReading(reading);
                    setPaymentModalMode('admin_confirm');
                    setPaymentModalOpen(true);
                  }}
                  onOpenReceipt={(reading) => {
                    setReceiptTargetReading(reading);
                    setReceiptModalOpen(true);
                  }}
                  onNavigateTab={(tab) => setActiveTab(tab)}
                />
              )}

              {effectiveTab === 'readings' && (
                <ReadingsLedgerSection
                  selectedPeriod={selectedPeriod}
                  onPeriodChange={setSelectedPeriod}
                  customers={customers}
                  readings={readings}
                  canDelete={isSuperAdmin}
                  onOpenNewReading={handleOpenNewReading}
                  onOpenScanner={() => setScannerModalOpen(true)}
                  onEditReading={(reading) => {
                    setEditingReading(reading);
                    setReadingModalOpen(true);
                  }}
                  onConfirmPayment={(reading) => {
                    setPaymentTargetReading(reading);
                    setPaymentModalMode('admin_confirm');
                    setPaymentModalOpen(true);
                  }}
                  onOpenReceipt={(reading) => {
                    setReceiptTargetReading(reading);
                    setReceiptModalOpen(true);
                  }}
                  onDeleteReading={deleteWaterReading}
                />
              )}

              {effectiveTab === 'customers' && (
                <CustomersSection
                  customers={customers}
                  canDelete={isSuperAdmin}
                  canResetData={canResetData}
                  onOpenAddCustomer={handleOpenAddCustomer}
                  onEditCustomer={(cust) => {
                    setEditingCustomer(cust);
                    setPrefilledScannedCode('');
                    setCustomerModalOpen(true);
                  }}
                  onDeleteCustomer={removeCustomer}
                  onRecordMeterForCustomer={(customerId) => handleOpenNewReading(customerId)}
                  onOpenQrLabels={(targetCustomers) => {
                    setQrLabelTargets(targetCustomers);
                    setQrLabelModalOpen(true);
                  }}
                  onResetAndSeedTenData={canResetData ? handleResetAndSeedTenData : undefined}
                />
              )}

              {effectiveTab === 'resident_preview' && (
                <ResidentPortalSection
                  userEmail={userEmail}
                  isAdminPreview={true}
                  customers={customers}
                  readings={readings}
                  settings={settings}
                  onResidentSubmitPayment={(reading) => {
                    setPaymentTargetReading(reading);
                    setPaymentModalMode('admin_confirm');
                    setPaymentModalOpen(true);
                  }}
                  onOpenReceipt={(reading) => {
                    setReceiptTargetReading(reading);
                    setReceiptModalOpen(true);
                  }}
                />
              )}

              {effectiveTab === 'profile' && (
                <ProfileSection
                  displayName={currentRecorderName}
                  username={staffRecord?.username}
                  email={userEmail}
                  roleLabel={roleLabel}
                  isSuperAdmin={isSuperAdmin}
                  hasPasswordLogin={hasPasswordLogin}
                  onUpdateDisplayName={async (newName) => {
                    const updatedRecord = await updateOwnStaffProfile(
                      user.uid,
                      newName,
                      Boolean(staffRecord),
                    );
                    if (updatedRecord) {
                      setStaffRecord(updatedRecord);
                    }
                    setDisplayNameOverride(newName);
                    if (isSuperAdmin) {
                      const updatedAdmins = await fetchAdminsList();
                      setAdmins(updatedAdmins);
                    }
                  }}
                  onUpdatePassword={async (currPass, newPass) => {
                    await updateCurrentUserPassword(currPass, newPass);
                  }}
                />
              )}

              {effectiveTab === 'settings' && isSuperAdmin && (
                <SettingsSection
                  settings={settings}
                  admins={admins}
                  currentUid={user.uid}
                  isBootstrappedAdmin={isBootstrappedAdmin}
                  canResetData={canResetData}
                  staffBootstrapWarning={staffBootstrapWarning}
                  onEnsureDefaultAccounts={isBootstrappedAdmin ? handleEnsureDefaultAccounts : undefined}
                  onSaveSettings={async (payload) => {
                    await saveBumdesSettings(user.uid, payload, hasSettingsDoc);
                    setSettings({ ...payload, createdByUid: user.uid });
                    setHasSettingsDoc(true);
                  }}
                  onCreateStaffUser={async (payload) => {
                    await createStaffOperatorUser(user.uid, payload);
                    const updated = await fetchAdminsList();
                    setAdmins(updated);
                  }}
                  onAddOperator={async (targetUid, email, displayName, role) => {
                    await addOperatorAdmin(user.uid, targetUid, email, displayName, role);
                    const updated = await fetchAdminsList();
                    setAdmins(updated);
                  }}
                  onRemoveOperator={async (targetUid) => {
                    await removeOperatorAdmin(targetUid);
                    const updated = await fetchAdminsList();
                    setAdmins(updated);
                  }}
                  customerCount={customers.length}
                  onClearAllCustomerData={canResetData ? handleClearAllCustomerData : undefined}
                  onResetAndSeedTenData={canResetData ? handleResetAndSeedTenData : undefined}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Modals */}
      <CustomerModal
        open={customerModalOpen}
        customer={editingCustomer}
        nextSuggestedCode={nextSuggestedCode}
        prefilledCode={prefilledScannedCode}
        onClose={() => setCustomerModalOpen(false)}
        onSave={async (payload) => {
          await saveCustomer(user.uid, payload);
        }}
      />

      <ReadingModal
        open={readingModalOpen}
        customers={customers}
        existingReading={editingReading}
        preselectedCustomerId={preselectedCustomerId}
        defaultPeriod={selectedPeriod}
        settings={settings}
        recorderName={currentRecorderName}
        onClose={() => setReadingModalOpen(false)}
        onOpenScanner={() => {
          setReadingModalOpen(false);
          setScannerModalOpen(true);
        }}
        onSave={async (payload) => {
          await saveWaterReading(user.uid, currentRecorderName, payload);
        }}
      />

      <MeterScannerModal
        open={scannerModalOpen}
        customers={customers}
        onClose={() => setScannerModalOpen(false)}
        onMatchedCustomer={handleMatchedScannedCustomer}
        onCreateCustomerWithCode={handleCreateCustomerFromScan}
      />

      <MeterQrLabelModal
        open={qrLabelModalOpen}
        customers={qrLabelTargets}
        settings={settings}
        onClose={() => setQrLabelModalOpen(false)}
      />

      <PaymentModal
        open={paymentModalOpen}
        mode={paymentModalMode}
        reading={paymentTargetReading}
        settings={settings}
        onClose={() => setPaymentModalOpen(false)}
        onConfirm={async (reading, method, note) => {
          if (paymentModalMode === 'admin_confirm') {
            await adminConfirmPayment(user.uid, currentRecorderName, reading, method, note);
          } else {
            await residentSubmitPaymentConfirmation(reading, method, note);
          }
        }}
      />

      <ReceiptModal
        open={receiptModalOpen}
        reading={receiptTargetReading}
        settings={settings}
        onClose={() => setReceiptModalOpen(false)}
      />

      {/* Mobile Bottom Thumb Navigation Bar (Admin & Petugas) */}
      {isStaff && (
        <nav
          aria-label="Navigasi bawah mobile"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 grid grid-cols-5 items-center h-16 pb-[env(safe-area-inset-bottom)] no-print"
        >
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className={`flex flex-col items-center justify-center h-full text-[11px] font-medium active:bg-slate-100 cursor-pointer ${
              activeTab === 'overview' ? 'text-sky-700 font-semibold' : 'text-slate-500'
            }`}
          >
            <LayoutDashboard className="w-5 h-5 mb-0.5" />
            <span>Ringkasan</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('readings')}
            className={`flex flex-col items-center justify-center h-full text-[11px] font-medium active:bg-slate-100 cursor-pointer ${
              activeTab === 'readings' ? 'text-sky-700 font-semibold' : 'text-slate-500'
            }`}
          >
            <FileSpreadsheet className="w-5 h-5 mb-0.5" />
            <span>Tagihan</span>
          </button>

          <div className="flex items-center justify-center h-full">
            <button
              type="button"
              onClick={() => setScannerModalOpen(true)}
              aria-label="Scan QR Meteran"
              className="w-12 h-12 -mt-4 rounded-2xl bg-sky-700 hover:bg-sky-800 active:scale-95 text-white shadow-md shadow-sky-900/20 flex flex-col items-center justify-center transition-transform cursor-pointer"
            >
              <QrCode className="w-5 h-5" />
              <span className="text-[9px] font-semibold mt-0.5 leading-none">Scan</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('customers')}
            className={`flex flex-col items-center justify-center h-full text-[11px] font-medium active:bg-slate-100 cursor-pointer ${
              activeTab === 'customers' ? 'text-sky-700 font-semibold' : 'text-slate-500'
            }`}
          >
            <Users className="w-5 h-5 mb-0.5" />
            <span>Warga</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            className={`flex flex-col items-center justify-center h-full text-[11px] font-medium active:bg-slate-100 cursor-pointer ${
              effectiveTab === 'resident_preview' ||
              effectiveTab === 'settings' ||
              effectiveTab === 'profile'
                ? 'text-sky-700 font-semibold'
                : 'text-slate-500'
            }`}
          >
            <Settings className="w-5 h-5 mb-0.5" />
            <span>Menu</span>
          </button>
        </nav>
      )}

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WaterAppShell />
    </ErrorBoundary>
  );
}
