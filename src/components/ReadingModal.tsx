import { useEffect, useState } from 'react';
import { QrCode, X } from 'lucide-react';
import type {
  BumdesSettings,
  Customer,
  PaymentMethod,
  ReadingStatus,
  WaterReading,
} from '../types';
import {
  computeBillingAmounts,
  FIELD_LIMITS,
  formatPeriodLabel,
  formatRupiah,
  getReadingTierLines,
} from '../lib/validation';

interface ReadingModalProps {
  open: boolean;
  customers: Customer[];
  existingReading: WaterReading | null;
  preselectedCustomerId?: string;
  defaultPeriod: string;
  settings: BumdesSettings;
  recorderName?: string;
  onClose: () => void;
  onOpenScanner?: () => void;
  onSave: (payload: {
    existingReadingId?: string;
    customer: Customer;
    period: string;
    meterStart: number;
    meterEnd: number;
    ratePerM3: number;
    tieredPricing?: boolean;
    tier1MaxM3?: number;
    tier2MaxM3?: number;
    ratePerM3Tier2?: number;
    ratePerM3Tier3?: number;
    abonemenFee: number;
    status: ReadingStatus;
    paymentMethod: PaymentMethod;
    paymentNote: string;
    receiptNumber?: string;
    paidAtLabel?: string;
  }) => Promise<void>;
}

export function ReadingModal({
  open,
  customers,
  existingReading,
  preselectedCustomerId,
  defaultPeriod,
  settings,
  recorderName,
  onClose,
  onOpenScanner,
  onSave,
}: ReadingModalProps) {
  const [customerId, setCustomerId] = useState('');
  const [period, setPeriod] = useState(defaultPeriod);
  const [meterStart, setMeterStart] = useState('0');
  const [usageInput, setUsageInput] = useState('');
  const [meterEnd, setMeterEnd] = useState('0');
  const [markPaidNow, setMarkPaidNow] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'transfer' | 'qris'>('cash');
  const [paymentNote, setPaymentNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (existingReading) {
      setCustomerId(existingReading.customerId);
      setPeriod(existingReading.period);
      setMeterStart(String(existingReading.meterStart));
      setMeterEnd(String(existingReading.meterEnd));
      setUsageInput(String(Math.max(0, existingReading.meterEnd - existingReading.meterStart)));
      setMarkPaidNow(existingReading.status === 'paid');
      setPaymentMethod(
        existingReading.paymentMethod === 'transfer' || existingReading.paymentMethod === 'qris'
          ? existingReading.paymentMethod
          : 'cash',
      );
      setPaymentNote(existingReading.paymentNote);
    } else {
      const targetId =
        preselectedCustomerId || customers.find((c) => c.status === 'active')?.id || '';
      const targetCust = customers.find((c) => c.id === targetId);
      setCustomerId(targetId);
      setPeriod(defaultPeriod);
      const startVal = targetCust ? targetCust.lastMeterReading : 0;
      setMeterStart(String(startVal));
      setMeterEnd(String(startVal));
      setUsageInput('');
      setMarkPaidNow(false);
      setPaymentMethod('cash');
      setPaymentNote('');
    }
  }, [open, existingReading, preselectedCustomerId, customers, defaultPeriod]);

  if (!open) return null;

  const selectedCustomer = customers.find((c) => c.id === customerId);
  const numericStart = Math.max(0, Math.round(Number(meterStart) || 0));
  const numericEnd = Math.max(0, Math.round(Number(meterEnd) || 0));

  const useExistingTiers = Boolean(existingReading?.tieredPricing);
  const numericRate1 = Math.max(
    0,
    Math.round(useExistingTiers ? (existingReading?.ratePerM3 ?? settings.ratePerM3) : settings.ratePerM3),
  );
  const numericTier1Max = Math.max(
    1,
    Math.round(
      (useExistingTiers ? existingReading?.tier1MaxM3 : settings.tier1MaxM3) || 100,
    ),
  );
  const numericTier2Max = Math.max(
    numericTier1Max,
    Math.round(
      (useExistingTiers ? existingReading?.tier2MaxM3 : settings.tier2MaxM3) ||
        Math.max(numericTier1Max, 300),
    ),
  );
  const numericRate2 = Math.max(
    0,
    Math.round(
      useExistingTiers
        ? (existingReading?.ratePerM3Tier2 ?? numericRate1)
        : (settings.tieredPricing ? (settings.ratePerM3Tier2 ?? numericRate1) : numericRate1 + 1000),
    ),
  );
  const numericRate3 = Math.max(
    0,
    Math.round(
      useExistingTiers
        ? (existingReading?.ratePerM3Tier3 ?? numericRate2)
        : (settings.tieredPricing ? (settings.ratePerM3Tier3 ?? numericRate2) : numericRate1 + 2500),
    ),
  );
  const numericAbonemen = Math.max(
    0,
    Math.round(existingReading ? existingReading.abonemenFee : settings.abonemenFee),
  );
  const invalidMeter = numericEnd < numericStart;

  const preview = computeBillingAmounts(
    numericStart,
    invalidMeter ? numericStart : numericEnd,
    numericRate1,
    numericAbonemen,
    {
      tieredPricing: true,
      tier1MaxM3: numericTier1Max,
      tier2MaxM3: numericTier2Max,
      ratePerM3Tier2: numericRate2,
      ratePerM3Tier3: numericRate3,
    },
  );
  const previewTierLines = getReadingTierLines(preview);

  const handleCustomerChange = (newId: string) => {
    setCustomerId(newId);
    if (!existingReading) {
      const found = customers.find((c) => c.id === newId);
      if (found) {
        setMeterStart(String(found.lastMeterReading));
        const currentUsage = Math.max(0, Math.round(Number(usageInput) || 0));
        setMeterEnd(String(found.lastMeterReading + currentUsage));
      }
    }
  };

  const handleUsageChange = (raw: string) => {
    setUsageInput(raw);
    const parsed = Math.max(0, Math.min(FIELD_LIMITS.maxMeter, Math.round(Number(raw) || 0)));
    setMeterEnd(String(Math.min(FIELD_LIMITS.maxMeter, numericStart + parsed)));
  };

  const handleMeterEndChange = (raw: string) => {
    setMeterEnd(raw);
    if (raw === '') {
      setUsageInput('');
      return;
    }
    const endVal = Math.max(0, Math.round(Number(raw) || 0));
    setUsageInput(endVal >= numericStart ? String(endVal - numericStart) : '0');
  };

  const handleMeterStartChange = (raw: string) => {
    setMeterStart(raw);
    const startVal = Math.max(0, Math.round(Number(raw) || 0));
    if (usageInput !== '') {
      const u = Math.max(0, Math.round(Number(usageInput) || 0));
      setMeterEnd(String(Math.min(FIELD_LIMITS.maxMeter, startVal + u)));
    } else {
      setMeterEnd(String(startVal));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!selectedCustomer) {
      setError('Pilih pelanggan warga terlebih dahulu.');
      return;
    }
    if (!FIELD_LIMITS.periodPattern.test(period)) {
      setError('Format periode bulan tidak valid (YYYY-MM).');
      return;
    }
    if (numericEnd < numericStart) {
      setError('Angka meter akhir tidak boleh lebih kecil dari meter awal.');
      return;
    }

    setSaving(true);
    try {
      const status: ReadingStatus = markPaidNow
        ? 'paid'
        : existingReading?.status === 'pending_verification'
          ? 'pending_verification'
          : 'unpaid';

      await onSave({
        existingReadingId: existingReading?.id,
        customer: selectedCustomer,
        period,
        meterStart: numericStart,
        meterEnd: numericEnd,
        ratePerM3: numericRate1,
        tieredPricing: true,
        tier1MaxM3: numericTier1Max,
        tier2MaxM3: numericTier2Max,
        ratePerM3Tier2: numericRate2,
        ratePerM3Tier3: numericRate3,
        abonemenFee: numericAbonemen,
        status,
        paymentMethod: markPaidNow
          ? paymentMethod
          : existingReading?.paymentMethod || '',
        paymentNote: paymentNote.trim(),
        receiptNumber: existingReading?.receiptNumber,
        paidAtLabel: existingReading?.paidAtLabel,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pencatatan meteran.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-xl max-w-xl w-full max-h-[92vh] overflow-y-auto">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 bg-white z-10">
          <h2 className="text-base sm:text-lg font-semibold text-slate-900">
            {existingReading ? 'Ubah Catatan Meteran Air' : 'Catat Meteran & Tagihan Bulanan'}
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

          {recorderName && (
            <div className="px-3.5 py-2.5 bg-sky-50 border border-sky-200 rounded-xl text-xs text-sky-900 flex items-center justify-between gap-2">
              <span className="text-sky-700">Petugas pencatat aktif:</span>
              <span className="font-semibold text-slate-900 truncate">{recorderName}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-medium text-slate-700">
                  Pelanggan Warga
                </label>
                {!existingReading && onOpenScanner && (
                  <button
                    type="button"
                    onClick={onOpenScanner}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:text-sky-800 cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Scan QR / Barcode</span>
                  </button>
                )}
              </div>
              <select
                value={customerId}
                disabled={Boolean(existingReading)}
                onChange={(e) => handleCustomerChange(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl sm:rounded-lg bg-white disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              >
                <option value="">-- Pilih Warga --</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.customerCode} · {c.fullName} ({c.dusun})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Periode Tagihan
              </label>
              <input
                type="month"
                required
                disabled={Boolean(existingReading)}
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono border border-slate-300 rounded-xl sm:rounded-lg disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
              />
            </div>
          </div>

          {/* Fast Usage Input + Meter Start / End */}
          <div className="bg-sky-50/70 border border-sky-200 rounded-2xl sm:rounded-xl p-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-sky-900 mb-1.5">
                Habis Berapa Bulan Ini? (Pemakaian m³)
              </label>
              <div className="flex items-center gap-2.5">
                <input
                  type="number"
                  min={0}
                  max={FIELD_LIMITS.maxMeter}
                  step={1}
                  placeholder="Mis. 120"
                  value={usageInput}
                  onChange={(e) => handleUsageChange(e.target.value)}
                  className="flex-1 min-h-[48px] px-3.5 py-2 text-lg font-bold font-mono tabular-nums bg-white border border-sky-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
                <span className="text-sm font-mono font-semibold text-sky-800 shrink-0">m³</span>
              </div>
              <p className="text-[11px] text-sky-800/80 mt-1">
                Isi jumlah kubik terpakai langsung, atau isi angka Meter Akhir di bawah — harga
                otomatis terhitung.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Meter Awal (m³)
                </label>
                <input
                  type="number"
                  min={0}
                  max={FIELD_LIMITS.maxMeter}
                  step={1}
                  required
                  value={meterStart}
                  onChange={(e) => handleMeterStartChange(e.target.value)}
                  className="w-full min-h-[42px] px-3 py-1.5 text-base sm:text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Meter Akhir (m³)
                </label>
                <input
                  type="number"
                  min={0}
                  max={FIELD_LIMITS.maxMeter}
                  step={1}
                  required
                  value={meterEnd}
                  onChange={(e) => handleMeterEndChange(e.target.value)}
                  className={`w-full min-h-[42px] px-3 py-1.5 text-base sm:text-sm font-mono tabular-nums bg-white border rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 ${
                    invalidMeter
                      ? 'border-red-400 focus:ring-red-500'
                      : 'border-slate-300 focus:ring-sky-600'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Automatic Tier Breakdown & Total */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>Periode · Total Pemakaian</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {formatPeriodLabel(period)} ·{' '}
                {invalidMeter ? 'Meter akhir < awal' : `${preview.usageM3} m³`}
              </span>
            </div>

            {previewTierLines
              .filter((line) => line.usageM3 > 0 || line.tier === 1)
              .map((line) => (
                <div key={line.tier} className="flex items-center justify-between text-xs text-slate-600">
                  <span>
                    {line.label}: {line.usageM3} m³ × {formatRupiah(line.ratePerM3)}
                  </span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatRupiah(line.amount)}
                  </span>
                </div>
              ))}

            <div className="flex items-center justify-between text-xs text-slate-600">
              <span>Biaya Abonemen Bulanan</span>
              <span className="font-mono tabular-nums text-slate-900">
                {formatRupiah(preview.abonemenFee)}
              </span>
            </div>

            <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">Total Tagihan Otomatis</span>
              <span className="text-lg font-bold font-mono tabular-nums text-sky-700">
                {formatRupiah(preview.totalAmount)}
              </span>
            </div>

            <div className="text-[11px] text-slate-500 pt-0.5">
              Tarif 3 tingkat &amp; abonemen otomatis mengikuti menu Pengaturan.
            </div>
          </div>

          <div className="pt-1">
            <label className="inline-flex items-center gap-2.5 text-sm text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={markPaidNow}
                onChange={(e) => setMarkPaidNow(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
              />
              <span>Tandai sudah dibayar lunas sekarang</span>
            </label>
          </div>

          {markPaidNow && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Metode Pembayaran
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as 'cash' | 'transfer' | 'qris')
                  }
                  className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl sm:rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
                >
                  <option value="cash">Tunai di Loket BUMDes</option>
                  <option value="transfer">Transfer Bank Desa</option>
                  <option value="qris">QRIS BUMDes</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Catatan Pembayaran
                </label>
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.paymentNoteMax}
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="Mis. Diterima petugas"
                  className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
            </div>
          )}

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
              disabled={saving || invalidMeter}
              className="min-h-[44px] flex-1 sm:flex-none px-5 py-2 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 disabled:opacity-60 rounded-xl sm:rounded-lg transition-colors cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Tagihan'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
