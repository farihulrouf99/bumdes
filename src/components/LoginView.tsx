import { useState } from 'react';
import {
  ArrowRight,
  Droplets,
  Eye,
  EyeOff,
  FileCheck2,
  Gauge,
  KeyRound,
  UserCheck,
  Wallet,
} from 'lucide-react';
import {
  formatAuthErrorMessage,
  signInWithGoogle,
  signInWithUsernamePassword,
} from '../firebase';
import { FIREBASE_AUTH_PROVIDERS_URL } from '../lib/validation';
import { PWAInstallButton } from './PWAInstallButton';

export function LoginView() {
  const [loginMode, setLoginMode] = useState<'google' | 'staff'>('staff');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [needsProviderSetup, setNeedsProviderSetup] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    setNeedsProviderSetup(false);
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const formatted = formatAuthErrorMessage(err);
      setErrorMsg(formatted.message);
      setNeedsProviderSetup(formatted.needsProviderSetup);
    } finally {
      setLoading(false);
    }
  };

  const handleStaffLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setErrorMsg('Masukkan username dan password petugas.');
      return;
    }
    setErrorMsg('');
    setNeedsProviderSetup(false);
    setLoading(true);
    try {
      await signInWithUsernamePassword(username, password);
    } catch (err) {
      const formatted = formatAuthErrorMessage(err);
      setErrorMsg(formatted.message);
      setNeedsProviderSetup(formatted.needsProviderSetup);
    } finally {
      setLoading(false);
    }
  };

  const renderAuthBox = (compactMobile: boolean) => (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
        <button
          type="button"
          onClick={() => {
            setLoginMode('staff');
            setErrorMsg('');
            setNeedsProviderSetup(false);
          }}
          className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            loginMode === 'staff'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Username &amp; Password</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setLoginMode('google');
            setErrorMsg('');
            setNeedsProviderSetup(false);
          }}
          className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
            loginMode === 'google'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <UserCheck className="w-3.5 h-3.5" />
          <span>Masuk Google</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 space-y-1.5">
          <div>{errorMsg}</div>
          {needsProviderSetup && (
            <div className="pt-1">
              <a
                href={FIREBASE_AUTH_PROVIDERS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline text-red-800"
              >
                Buka Pengaturan Auth Firebase Console →
              </a>
            </div>
          )}
        </div>
      )}

      {loginMode === 'staff' ? (
        <form onSubmit={handleStaffLogin} className="space-y-3">
          <div>
            <label
              htmlFor={compactMobile ? 'staff-user-m' : 'staff-user-d'}
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Username Admin / Petugas
            </label>
            <input
              id={compactMobile ? 'staff-user-m' : 'staff-user-d'}
              type="text"
              autoCapitalize="none"
              autoCorrect="off"
              autoComplete="username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Contoh: ululfahmi atau reni"
              className="w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <div>
            <label
              htmlFor={compactMobile ? 'staff-pass-m' : 'staff-pass-d'}
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              Password
            </label>
            <div className="relative">
              <input
                id={compactMobile ? 'staff-pass-m' : 'staff-pass-d'}
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Masukkan password"
                className="w-full min-h-[44px] pl-3.5 pr-11 py-2 text-base sm:text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full min-h-[48px] px-5 py-3 bg-sky-700 hover:bg-sky-800 active:scale-[0.99] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{loading ? 'Memeriksa Akun...' : 'Masuk dengan Username'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <p className="text-[11px] text-slate-500 text-center">
            Admin (mis. <span className="font-mono font-medium">ululfahmi</span>) dan petugas (mis.{' '}
            <span className="font-mono font-medium">reni</span>) dapat masuk tanpa akun Google.
          </p>
        </form>
      ) : (
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full min-h-[48px] px-5 py-3 bg-sky-700 hover:bg-sky-800 active:scale-[0.99] disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>{loading ? 'Menghubungkan...' : 'Masuk dengan Google'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
          <p className="text-xs text-slate-500 text-center leading-relaxed">
            Gunakan Google untuk masuk sebagai Admin BUMDes atau warga desa yang sudah terdaftar.
          </p>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* ===================================================================== */}
      {/* MOBILE APP-NATIVE ONBOARDING & LOGIN VIEW (< lg)                      */}
      {/* ===================================================================== */}
      <div className="lg:hidden flex-1 flex flex-col bg-white">
        <div className="relative h-44 w-full bg-slate-900 shrink-0 overflow-hidden">
          {!imgFailed ? (
            <img
              src="/src/assets/images/village_water_reservoir_1796917046436.jpg"
              alt="Bak penampungan air bersih BUMDes desa"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-sky-800 via-sky-900 to-slate-900" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/20" />

          <div className="absolute inset-x-0 bottom-7 px-5 text-white">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-sky-600 flex items-center justify-center shadow-sm">
                <Droplets className="w-5 h-5 text-white" />
              </div>
              <div>
                <div className="text-base font-bold leading-tight">TirtaDesa BUMDes</div>
                <div className="text-xs text-sky-200">Pengelolaan Air Bersih Desa</div>
              </div>
            </div>
          </div>
        </div>

        <div className="relative z-10 -mt-5 flex-1 bg-white rounded-t-3xl px-5 pt-6 pb-8 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight leading-snug">
                Catat Meter &amp; Rekap Air Warga
              </h1>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Masuk sebagai petugas pencatat atau admin BUMDes untuk mulai mencatat meteran dan
                mencetak struk thermal.
              </p>
            </div>

            {renderAuthBox(true)}
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-center">
            <PWAInstallButton />
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* DESKTOP EDITORIAL SPLIT LOGIN VIEW (>= lg)                            */}
      {/* ===================================================================== */}
      <div className="hidden lg:flex flex-1 flex-col">
        <header className="w-full border-b border-slate-200 bg-white">
          <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
            <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
              <Droplets className="w-5 h-5 text-sky-700" />
              <span className="text-lg font-bold tracking-tight text-slate-900">
                TirtaDesa BUMDes
              </span>
            </div>
            <div className="text-sm text-slate-600 whitespace-nowrap shrink-0">
              Sistem Rekap Air Bersih Desa
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <PWAInstallButton compact />
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="px-4 py-2 bg-sky-700 hover:bg-sky-800 disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {loading ? 'Memproses...' : 'Admin Masuk Google'}
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 flex items-center">
          <div className="max-w-6xl mx-auto px-6 py-12 w-full grid grid-cols-12 gap-10 items-stretch">
            <div className="col-span-6 flex flex-col justify-center">
              <p className="text-sm font-medium text-sky-700 mb-2">
                Pengelolaan Air Bersih Berbasis Pemakaian
              </p>
              <h1 className="text-3xl xl:text-4xl font-bold text-slate-900 tracking-tight leading-tight text-balance mb-3">
                Rekap tagihan dan pembayaran air warga desa dalam satu catatan rapi.
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed mb-6 max-w-xl">
                Petugas BUMDes mencatat angka meteran bulanan dengan identitas pencatat yang
                terekam otomatis, menghitung pemakaian <span className="font-mono">m³</span>, serta
                mendukung cetak struk thermal dan kwitansi resmi.
              </p>

              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm mb-6">
                {renderAuthBox(false)}
              </div>

              <div className="grid grid-cols-3 gap-4 border-t border-slate-200 pt-5 text-xs text-slate-600">
                <div className="flex items-start gap-2">
                  <Gauge className="w-4 h-4 text-sky-700 mt-0.5 shrink-0" />
                  <span>Nama pencatat tersimpan di tiap tagihan</span>
                </div>
                <div className="flex items-start gap-2">
                  <Wallet className="w-4 h-4 text-sky-700 mt-0.5 shrink-0" />
                  <span>Rekap tunai, transfer, &amp; QRIS per dusun</span>
                </div>
                <div className="flex items-start gap-2">
                  <FileCheck2 className="w-4 h-4 text-sky-700 mt-0.5 shrink-0" />
                  <span>Cetak struk thermal 58mm/80mm &amp; WhatsApp</span>
                </div>
              </div>
            </div>

            <div className="col-span-6 flex">
              <div className="w-full rounded-xl overflow-hidden border border-slate-200 bg-slate-100 flex flex-col">
                {!imgFailed ? (
                  <img
                    src="/src/assets/images/village_water_reservoir_1796917046436.jpg"
                    alt="Bak penampungan air bersih desa BUMDes dengan aliran pipa pegunungan"
                    referrerPolicy="no-referrer"
                    onError={() => setImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-sky-900 via-sky-800 to-slate-900 flex flex-col items-center justify-center p-8 text-white">
                    <Droplets className="w-12 h-12 text-sky-300 mb-3" />
                    <p className="text-base font-semibold">TirtaDesa BUMDes</p>
                    <p className="text-xs text-sky-200 mt-1">Layanan Air Bersih Desa</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
