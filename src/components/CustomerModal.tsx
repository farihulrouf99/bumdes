import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Customer, CustomerStatus } from '../types';
import { FIELD_LIMITS } from '../lib/validation';

interface CustomerModalProps {
  open: boolean;
  customer: Customer | null;
  nextSuggestedCode: string;
  prefilledCode?: string;
  onClose: () => void;
  onSave: (payload: {
    id?: string;
    customerCode: string;
    fullName: string;
    dusun: string;
    rtRw: string;
    phone: string;
    meterNumber: string;
    initialMeter: number;
    lastMeterReading: number;
    lastPeriod: string;
    status: CustomerStatus;
    linkedEmail: string;
    linkedUid: string;
  }) => Promise<void>;
}

export function CustomerModal({
  open,
  customer,
  nextSuggestedCode,
  prefilledCode,
  onClose,
  onSave,
}: CustomerModalProps) {
  const [customerCode, setCustomerCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [dusun, setDusun] = useState('');
  const [rtRw, setRtRw] = useState('');
  const [phone, setPhone] = useState('');
  const [meterNumber, setMeterNumber] = useState('');
  const [initialMeter, setInitialMeter] = useState('0');
  const [lastMeterReading, setLastMeterReading] = useState('0');
  const [status, setStatus] = useState<CustomerStatus>('active');
  const [linkedEmail, setLinkedEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    if (customer) {
      setCustomerCode(customer.customerCode);
      setFullName(customer.fullName);
      setDusun(customer.dusun);
      setRtRw(customer.rtRw);
      setPhone(customer.phone);
      setMeterNumber(customer.meterNumber);
      setInitialMeter(String(customer.initialMeter));
      setLastMeterReading(String(customer.lastMeterReading));
      setStatus(customer.status);
      setLinkedEmail(customer.linkedEmail);
    } else {
      setCustomerCode(nextSuggestedCode);
      setFullName('');
      setDusun('Dusun Krajan');
      setRtRw('RT 01 / RW 01');
      setPhone('');
      setMeterNumber(
        prefilledCode?.trim() || `MTR-${nextSuggestedCode.replace('TIRTA-', '')}`,
      );
      setInitialMeter('0');
      setLastMeterReading('0');
      setStatus('active');
      setLinkedEmail('');
    }
    setError('');
  }, [open, customer, nextSuggestedCode, prefilledCode]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanCode = customerCode.trim().toUpperCase();
    if (!FIELD_LIMITS.customerCodePattern.test(cleanCode) || cleanCode.length < 2) {
      setError('Kode pelanggan hanya boleh huruf kapital, angka, dan tanda hubung (mis. TIRTA-005).');
      return;
    }
    if (fullName.trim().length < 2) {
      setError('Nama warga minimal 2 karakter.');
      return;
    }
    if (!dusun.trim() || !rtRw.trim() || !meterNumber.trim()) {
      setError('Dusun, RT/RW, dan Nomor Meteran wajib diisi.');
      return;
    }

    const initVal = Math.max(0, Math.round(Number(initialMeter) || 0));
    const lastVal = customer
      ? Math.max(initVal, Math.round(Number(lastMeterReading) || initVal))
      : initVal;

    setSaving(true);
    try {
      await onSave({
        id: customer?.id,
        customerCode: cleanCode,
        fullName: fullName.trim(),
        dusun: dusun.trim(),
        rtRw: rtRw.trim(),
        phone: phone.trim(),
        meterNumber: meterNumber.trim(),
        initialMeter: initVal,
        lastMeterReading: lastVal,
        lastPeriod: customer?.lastPeriod || '',
        status,
        linkedEmail: linkedEmail.trim().toLowerCase(),
        linkedUid:
          customer && linkedEmail.trim().toLowerCase() === customer.linkedEmail
            ? customer.linkedUid
            : '',
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data pelanggan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-xl max-w-xl w-full max-h-[92vh] overflow-y-auto">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 bg-white z-10">
          <h2 className="text-base sm:text-lg font-semibold text-slate-900">
            {customer ? 'Ubah Data Pelanggan Air' : 'Tambah Pelanggan Air Baru'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                No. Sambungan / Kode
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.customerCodeMax}
                value={customerCode}
                onChange={(e) => setCustomerCode(e.target.value.toUpperCase())}
                placeholder="TIRTA-005"
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Nomor Seri Meteran
              </label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.meterNumberMax}
                value={meterNumber}
                onChange={(e) => setMeterNumber(e.target.value)}
                placeholder="MTR-2026-005"
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Nama Kepala Keluarga / Pelanggan
            </label>
            <input
              type="text"
              required
              maxLength={FIELD_LIMITS.fullNameMax}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Contoh: Bapak Hendra Wijaya"
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">Dusun / Blok</label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.dusunMax}
                value={dusun}
                onChange={(e) => setDusun(e.target.value)}
                placeholder="Dusun Krajan"
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">RT / RW</label>
              <input
                type="text"
                required
                maxLength={FIELD_LIMITS.rtRwMax}
                value={rtRw}
                onChange={(e) => setRtRw(e.target.value)}
                placeholder="RT 02 / RW 01"
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                No. WhatsApp / HP
              </label>
              <input
                type="text"
                maxLength={FIELD_LIMITS.phoneMax}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812-xxxx-xxxx"
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Status Sambungan
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as CustomerStatus)}
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl sm:rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              >
                <option value="active">Aktif</option>
                <option value="inactive">Nonaktif / Tutup Sementara</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Angka Meter Awal (m³)
              </label>
              <input
                type="number"
                min={0}
                max={FIELD_LIMITS.maxMeter}
                step={1}
                required
                value={initialMeter}
                onChange={(e) => setInitialMeter(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono tabular-nums border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>

            {customer && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Meter Terakhir Tercatat (m³)
                </label>
                <input
                  type="number"
                  min={0}
                  max={FIELD_LIMITS.maxMeter}
                  step={1}
                  required
                  value={lastMeterReading}
                  onChange={(e) => setLastMeterReading(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono tabular-nums border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Email Akun Google Warga (Opsional)
            </label>
            <input
              type="email"
              maxLength={FIELD_LIMITS.emailMax}
              value={linkedEmail}
              onChange={(e) => setLinkedEmail(e.target.value)}
              placeholder="warga@gmail.com — agar warga bisa cek tagihan sendiri"
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl sm:rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] flex-1 sm:flex-none px-5 py-2 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-xl sm:rounded-lg transition-colors cursor-pointer"
            >
              {saving ? 'Menyimpan...' : customer ? 'Simpan Perubahan' : 'Simpan Pelanggan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
