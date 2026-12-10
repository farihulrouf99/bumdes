import { useEffect, useState } from 'react';
import { Check, Eye, EyeOff, KeyRound, Lock, Save, ShieldCheck, UserCog } from 'lucide-react';
import { FIELD_LIMITS } from '../lib/validation';
import { formatAuthErrorMessage } from '../firebase';

interface ProfileSectionProps {
  displayName: string;
  username?: string;
  email: string;
  roleLabel: string;
  isSuperAdmin: boolean;
  hasPasswordLogin: boolean;
  onUpdateDisplayName: (newName: string) => Promise<void>;
  onUpdatePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

export function ProfileSection({
  displayName,
  username,
  email,
  roleLabel,
  isSuperAdmin,
  hasPasswordLogin,
  onUpdateDisplayName,
  onUpdatePassword,
}: ProfileSectionProps) {
  const [nameInput, setNameInput] = useState(displayName);
  const [savingName, setSavingName] = useState(false);
  const [nameFeedback, setNameFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    setNameInput(displayName);
  }, [displayName]);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    setNameFeedback(null);
    const trimmed = nameInput.trim();
    if (trimmed.length < 2) {
      setNameFeedback({
        type: 'error',
        text: 'Nama lengkap minimal 2 karakter.',
      });
      return;
    }

    setSavingName(true);
    try {
      await onUpdateDisplayName(trimmed);
      setNameFeedback({
        type: 'success',
        text: 'Nama profil berhasil diperbarui dan akan otomatis dipakai saat mencatat meteran.',
      });
    } catch (err) {
      setNameFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal memperbarui nama profil.',
      });
    } finally {
      setSavingName(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    if (!currentPassword) {
      setPasswordFeedback({
        type: 'error',
        text: 'Masukkan password lama terlebih dahulu.',
      });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordFeedback({
        type: 'error',
        text: 'Password baru minimal 6 karakter.',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordFeedback({
        type: 'error',
        text: 'Konfirmasi password baru tidak sama.',
      });
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordFeedback({
        type: 'error',
        text: 'Password baru harus berbeda dari password lama.',
      });
      return;
    }

    setSavingPassword(true);
    try {
      await onUpdatePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordFeedback({
        type: 'success',
        text: 'Password baru berhasil disimpan. Gunakan password baru tersebut saat login berikutnya.',
      });
    } catch (err) {
      const formatted = formatAuthErrorMessage(err);
      setPasswordFeedback({
        type: 'error',
        text:
          formatted.message === 'Username atau password tidak cocok.'
            ? 'Password lama tidak sesuai.'
            : formatted.message,
      });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-lg sm:text-xl font-bold text-slate-900">Profil &amp; Password Saya</h1>
        <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
          Perbarui nama pencatat dan password akun Anda sendiri secara mandiri.
        </p>
      </div>

      {/* Account Info + Self DisplayName Update */}
      <form
        onSubmit={handleSaveName}
        className="bg-white border border-slate-200 rounded-2xl lg:rounded-xl p-4 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <UserCog className="w-5 h-5 text-sky-700 shrink-0" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">Identitas Akun</h2>
            <p className="text-xs text-slate-500">
              Nama ini otomatis tercatat sebagai nama pencatat pada tagihan &amp; struk thermal.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs">
          <div>
            <div className="text-slate-500">Peran Akun</div>
            <div className="font-semibold text-slate-900 mt-0.5">{roleLabel}</div>
          </div>
          <div>
            <div className="text-slate-500">{username ? 'Username Login' : 'Email Akun'}</div>
            <div className="font-mono font-semibold text-sky-700 mt-0.5 truncate">
              {username ? `@${username}` : email}
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="profile-display-name" className="block text-xs font-medium text-slate-700 mb-1.5">
            Nama Lengkap Anda
          </label>
          <input
            id="profile-display-name"
            type="text"
            required
            minLength={2}
            maxLength={FIELD_LIMITS.fullNameMax}
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Masukkan nama lengkap"
            className="w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
          />
        </div>

        {nameFeedback && (
          <div
            className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 ${
              nameFeedback.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-red-50 border border-red-200 text-red-700'
            }`}
          >
            {nameFeedback.type === 'success' && <Check className="w-4 h-4 shrink-0" />}
            <span>{nameFeedback.text}</span>
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            disabled={savingName}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-xl lg:rounded-lg transition-colors cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{savingName ? 'Menyimpan...' : 'Simpan Nama'}</span>
          </button>
        </div>
      </form>

      {/* Self Password Change */}
      <div className="bg-white border border-slate-200 rounded-2xl lg:rounded-xl p-4 sm:p-6 space-y-4">
        <div className="flex items-center gap-2.5">
          <KeyRound className="w-5 h-5 text-sky-700 shrink-0" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">Ubah Password Login</h2>
            <p className="text-xs text-slate-500">
              Ganti password login Anda kapan saja demi keamanan akun.
            </p>
          </div>
        </div>

        {hasPasswordLogin ? (
          <form onSubmit={handleSavePassword} className="space-y-4">
            <div>
              <label htmlFor="profile-curr-pass" className="block text-xs font-medium text-slate-700 mb-1.5">
                Password Saat Ini
              </label>
              <div className="relative">
                <input
                  id="profile-curr-pass"
                  type={showCurrentPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Masukkan password saat ini"
                  className="w-full min-h-[44px] pl-3.5 pr-11 py-2 text-base sm:text-sm border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPass((prev) => !prev)}
                  aria-label="Lihat atau sembunyikan password saat ini"
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="profile-new-pass" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Password Baru (min. 6 karakter)
                </label>
                <div className="relative">
                  <input
                    id="profile-new-pass"
                    type={showNewPass ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Password baru"
                    className="w-full min-h-[44px] pl-3.5 pr-11 py-2 text-base sm:text-sm border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass((prev) => !prev)}
                    aria-label="Lihat atau sembunyikan password baru"
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="profile-confirm-pass" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Ulangi Password Baru
                </label>
                <input
                  id="profile-confirm-pass"
                  type={showNewPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Ketik ulang password baru"
                  className="w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
            </div>

            {passwordFeedback && (
              <div
                className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 ${
                  passwordFeedback.type === 'success'
                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                    : 'bg-red-50 border border-red-200 text-red-700'
                }`}
              >
                {passwordFeedback.type === 'success' && <Check className="w-4 h-4 shrink-0" />}
                <span>{passwordFeedback.text}</span>
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={savingPassword}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 rounded-xl lg:rounded-lg transition-colors cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>{savingPassword ? 'Memperbarui...' : 'Simpan Password Baru'}</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600">
            Akun ini masuk menggunakan <span className="font-semibold text-slate-800">Google</span>,
            sehingga pengaturan password dikelola langsung melalui akun Google Anda.
          </div>
        )}
      </div>

      {!isSuperAdmin && (
        <div className="bg-slate-50 border border-slate-200 rounded-2xl lg:rounded-xl p-4 sm:p-5 flex items-start gap-3 text-xs text-slate-600">
          <ShieldCheck className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold text-slate-800">Batas Hak Akses Petugas</div>
            <p className="mt-0.5">
              Sebagai petugas pencatat, Anda hanya dapat mengubah nama dan password akun Anda
              sendiri. Pengaturan tarif/harga air serta pengelolaan akun pengguna lain hanya dapat
              dilakukan oleh Admin.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
