import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { BumdesSettings, WaterReading } from '../types';
import { FIELD_LIMITS, formatPeriodLabel, formatRupiah } from '../lib/validation';

interface PaymentModalProps {
  open: boolean;
  mode: 'admin_confirm' | 'resident_submit';
  reading: WaterReading | null;
  settings: BumdesSettings;
  onClose: () => void;
  onConfirm: (
    reading: WaterReading,
    method: 'cash' | 'transfer' | 'qris',
    note: string,
  ) => Promise<void>;
}

export function PaymentModal({
  open,
  mode,
  reading,
  settings,
  onClose,
  onConfirm,
}: PaymentModalProps) {
  const [method, setMethod] = useState<'cash' | 'transfer' | 'qris'>('cash');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !reading) return;
    setError('');
    if (mode === 'resident_submit') {
      setMethod('transfer');
      setNote('');
    } else {
      setMethod(
        reading.paymentMethod === 'transfer' || reading.paymentMethod === 'qris'
          ? reading.paymentMethod
          : 'cash',
      );
      setNote(reading.paymentNote || '');
    }
  }, [open, reading, mode]);

  if (!open || !reading) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await onConfirm(reading, method, note);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses konfirmasi pembayaran.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-xl max-w-md w-full max-h-[92vh] overflow-y-auto">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 bg-white z-10">
          <h2 className="text-base sm:text-lg font-semibold text-slate-900">
            {mode === 'admin_confirm' ? 'Konfirmasi Pelunasan Tagihan' : 'Kirim Bukti Pembayaran'}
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

          <div className="bg-slate-50 border border-slate-200 rounded-xl sm:rounded-lg p-4 space-y-1.5">
            <div className="text-xs text-slate-500">
              {reading.customerCode} · {formatPeriodLabel(reading.period)}
            </div>
            <div className="text-sm font-semibold text-slate-900">{reading.customerName}</div>
            <div className="text-xs text-slate-600">
              Pemakaian: <span className="font-mono tabular-nums">{reading.usageM3} m³</span> (
              {reading.meterStart} → {reading.meterEnd})
            </div>
            <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700">Total Dibayar</span>
              <span className="text-base font-bold font-mono tabular-nums text-sky-700">
                {formatRupiah(reading.totalAmount)}
              </span>
            </div>
          </div>

          {mode === 'resident_submit' && settings.paymentBankInfo && (
            <div className="p-3.5 bg-sky-50 border border-sky-200 rounded-xl sm:rounded-lg text-xs text-sky-900 leading-relaxed">
              <div className="font-semibold mb-1">Tujuan Pembayaran {settings.bumdesName}</div>
              <div>{settings.paymentBankInfo}</div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Metode Pembayaran
            </label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as 'cash' | 'transfer' | 'qris')}
              className="w-full min-h-[44px] px-3 py-2 text-base sm:text-sm border border-slate-300 rounded-xl sm:rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              <option value="cash">Tunai di Loket / Petugas BUMDes</option>
              <option value="transfer">Transfer Bank Desa</option>
              <option value="qris">QRIS BUMDes</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              Catatan / Referensi Pembayaran
            </label>
            <textarea
              rows={2}
              maxLength={FIELD_LIMITS.paymentNoteMax}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                mode === 'resident_submit'
                  ? 'Mis. Sudah transfer via BRI atas nama Budi tgl 12, ref 8841'
                  : 'Mis. Lunas diterima Bendahara di kantor desa'
              }
              className="w-full px-3 py-2.5 text-base sm:text-sm border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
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
              {saving
                ? 'Memproses...'
                : mode === 'admin_confirm'
                  ? 'Tandai Lunas'
                  : 'Kirim Konfirmasi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
