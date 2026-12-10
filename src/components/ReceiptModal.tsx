import { useState } from 'react';
import { Bluetooth, Check, Copy, FileText, Printer, Receipt, X } from 'lucide-react';
import type { BumdesSettings, WaterReading } from '../types';
import {
  buildWhatsAppSummaryText,
  formatPeriodLabel,
  formatRupiah,
  getReadingTierLines,
} from '../lib/validation';
import {
  buildThermalPlainText,
  isWebBluetoothSupported,
  printViaBluetoothThermal,
} from '../lib/thermalPrinter';

interface ReceiptModalProps {
  open: boolean;
  reading: WaterReading | null;
  settings: BumdesSettings;
  onClose: () => void;
}

const METHOD_LABEL: Record<string, string> = {
  cash: 'Tunai di Loket BUMDes',
  transfer: 'Transfer Bank Desa',
  qris: 'QRIS BUMDes',
  '': '-',
};

export function ReceiptModal({ open, reading, settings, onClose }: ReceiptModalProps) {
  const [printFormat, setPrintFormat] = useState<'thermal' | 'standard'>('thermal');
  const [paperWidth, setPaperWidth] = useState<'58mm' | '80mm'>('58mm');
  const [copiedMode, setCopiedMode] = useState<'none' | 'wa' | 'thermal'>('none');
  const [btPrinting, setBtPrinting] = useState(false);
  const [btMessage, setBtMessage] = useState('');

  if (!open || !reading) return null;

  const receiptNo =
    reading.receiptNumber || `TAG-${reading.period.replace('-', '')}-${reading.customerCode}`;

  const handleCopyWhatsApp = async () => {
    const text = buildWhatsAppSummaryText(reading, settings);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode('wa');
      setTimeout(() => setCopiedMode('none'), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleCopyThermalText = async () => {
    const cols = paperWidth === '80mm' ? 42 : 32;
    const text = buildThermalPlainText(reading, settings, cols);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMode('thermal');
      setTimeout(() => setCopiedMode('none'), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleBrowserPrint = () => {
    // Inject temporary @page size rule so thermal printers receive exact 58mm/80mm paper dimensions
    const existing = document.getElementById('dynamic-thermal-page-style');
    if (existing) existing.remove();

    if (printFormat === 'thermal') {
      const style = document.createElement('style');
      style.id = 'dynamic-thermal-page-style';
      style.textContent = `@media print { @page { size: ${paperWidth} auto; margin: 1.5mm; } }`;
      document.head.appendChild(style);
    }

    window.print();
  };

  const handleBluetoothPrint = async () => {
    setBtMessage('');
    setBtPrinting(true);
    try {
      await printViaBluetoothThermal(reading, settings, paperWidth);
      setBtMessage('Struk berhasil dikirim ke printer thermal Bluetooth.');
    } catch (err) {
      setBtMessage(
        err instanceof Error ? err.message : 'Gagal mencetak lewat printer Bluetooth.',
      );
    } finally {
      setBtPrinting(false);
    }
  };

  const statusLabel =
    reading.status === 'paid'
      ? 'LUNAS'
      : reading.status === 'pending_verification'
        ? 'MENUNGGU VERIFIKASI'
        : 'BELUM BAYAR';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/45 flex items-end sm:items-center justify-center p-0 sm:p-4 print-modal-backdrop">
      <div
        className={`bg-white border border-slate-200 rounded-t-3xl sm:rounded-xl max-w-lg w-full max-h-[92vh] overflow-y-auto print-only-sheet ${
          printFormat === 'thermal'
            ? paperWidth === '80mm'
              ? 'print-thermal-80'
              : 'print-thermal-58'
            : ''
        }`}
      >
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 bg-white z-10 no-print">
          <h2 className="text-base font-semibold text-slate-900">
            Cetak Struk &amp; Kwitansi Air
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kwitansi"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode switcher: Thermal 58/80mm vs Standard A4 */}
        <div className="px-5 sm:px-6 pt-4 pb-2 space-y-2.5 no-print">
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setPrintFormat('thermal')}
              className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer ${
                printFormat === 'thermal'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Receipt className="w-3.5 h-3.5" />
              <span>Struk Thermal</span>
            </button>
            <button
              type="button"
              onClick={() => setPrintFormat('standard')}
              className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer ${
                printFormat === 'standard'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Kwitansi A4</span>
            </button>
          </div>

          {printFormat === 'thermal' && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 font-medium">Ukuran Kertas Thermal:</span>
              <div className="flex items-center gap-1.5">
                {(['58mm', '80mm'] as const).map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setPaperWidth(w)}
                    className={`min-h-[34px] px-3 py-1 font-mono font-semibold rounded-lg border cursor-pointer ${
                      paperWidth === w
                        ? 'bg-sky-50 border-sky-600 text-sky-800'
                        : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Receipt body */}
        <div className="px-5 sm:px-6 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4">
          {printFormat === 'thermal' ? (
            <div
              className={`mx-auto bg-white border border-dashed border-slate-300 rounded-xl p-4 print:border-0 print:p-0 print:max-w-full print:rounded-none font-mono text-slate-900 ${
                paperWidth === '80mm' ? 'max-w-[320px] text-xs' : 'max-w-[260px] text-[11px]'
              }`}
            >
              <div className="text-center border-b border-dashed border-slate-400 pb-2.5 mb-2.5">
                <div className="font-bold text-sm uppercase tracking-tight">
                  {settings.bumdesName}
                </div>
                <div>{settings.villageName}</div>
              </div>

              <div className="space-y-1 border-b border-dashed border-slate-400 pb-2.5 mb-2.5">
                <div className="flex justify-between gap-2">
                  <span>No. Struk</span>
                  <span className="font-semibold text-right">{receiptNo}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Periode</span>
                  <span>{formatPeriodLabel(reading.period)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Kode</span>
                  <span>{reading.customerCode}</span>
                </div>
                <div>Nama : {reading.customerName}</div>
                <div>
                  Almt : {reading.dusun}, {reading.rtRw}
                </div>
              </div>

              <div className="space-y-1 border-b border-dashed border-slate-400 pb-2.5 mb-2.5 tabular-nums">
                <div className="flex justify-between gap-2">
                  <span>Meter Awal</span>
                  <span>{reading.meterStart} m3</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Meter Akhir</span>
                  <span>{reading.meterEnd} m3</span>
                </div>
                <div className="flex justify-between gap-2 font-semibold">
                  <span>Pemakaian</span>
                  <span>{reading.usageM3} m3</span>
                </div>
                {getReadingTierLines(reading)
                  .filter((line) => line.usageM3 > 0 || !reading.tieredPricing)
                  .map((line) => (
                    <div key={line.tier} className="flex justify-between gap-2">
                      <span>
                        {reading.tieredPricing
                          ? `T${line.tier} ${line.usageM3}m3 x${formatRupiah(line.ratePerM3).replace('Rp', '').trim()}`
                          : `Pakai x${formatRupiah(line.ratePerM3).replace('Rp', '').trim()}`}
                      </span>
                      <span>{formatRupiah(line.amount)}</span>
                    </div>
                  ))}
                <div className="flex justify-between gap-2">
                  <span>Abonemen</span>
                  <span>{formatRupiah(reading.abonemenFee)}</span>
                </div>
              </div>

              <div className="flex justify-between items-center text-sm font-bold border-b border-dashed border-slate-400 pb-2.5 mb-2.5 tabular-nums">
                <span>TOTAL</span>
                <span>{formatRupiah(reading.totalAmount)}</span>
              </div>

              <div className="space-y-1 border-b border-dashed border-slate-400 pb-2.5 mb-2.5">
                <div className="flex justify-between gap-2">
                  <span>Status</span>
                  <span className="font-bold">{statusLabel}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Metode</span>
                  <span>{METHOD_LABEL[reading.paymentMethod] || '-'}</span>
                </div>
                {reading.paidAtLabel && (
                  <div className="flex justify-between gap-2">
                    <span>Tanggal</span>
                    <span>{reading.paidAtLabel}</span>
                  </div>
                )}
                <div className="flex justify-between gap-2">
                  <span>Pencatat</span>
                  <span className="font-semibold text-right">
                    {reading.recordedByName || 'Petugas BUMDes'}
                  </span>
                </div>
                {reading.paymentNote && <div>Ket: {reading.paymentNote}</div>}
              </div>

              <div className="text-center text-[10px] space-y-0.5 pt-0.5">
                <div>Terima kasih atas pembayarannya</div>
                {settings.contactPhone && <div>Info WA: {settings.contactPhone}</div>}
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900">{settings.bumdesName}</h3>
                  <p className="text-xs text-slate-600">{settings.villageName}</p>
                </div>
                <div className="text-right">
                  <div className="text-xs text-slate-500">No. Kwitansi</div>
                  <div className="text-xs font-mono tabular-nums font-semibold text-slate-900">
                    {receiptNo}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-y-2.5 gap-x-4 text-sm">
                <div>
                  <div className="text-xs text-slate-500">Pelanggan</div>
                  <div className="font-semibold text-slate-900">{reading.customerName}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">No. Sambungan</div>
                  <div className="font-mono tabular-nums font-medium text-slate-900">
                    {reading.customerCode}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Wilayah</div>
                  <div className="text-slate-800">
                    {reading.dusun} · {reading.rtRw}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Periode Pemakaian</div>
                  <div className="font-medium text-slate-900">
                    {formatPeriodLabel(reading.period)}
                  </div>
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg divide-y divide-slate-200 text-sm">
                <div className="px-4 py-2.5 flex items-center justify-between bg-slate-50">
                  <span className="text-xs font-medium text-slate-600">
                    Stand Meter ({reading.meterStart} → {reading.meterEnd} m³)
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {reading.usageM3} m³
                  </span>
                </div>
                {getReadingTierLines(reading)
                  .filter((line) => line.usageM3 > 0 || !reading.tieredPricing)
                  .map((line) => (
                    <div key={line.tier} className="px-4 py-2.5 flex items-center justify-between">
                      <span className="text-slate-600">
                        {reading.tieredPricing
                          ? `${line.label} (${line.usageM3} m³ × ${formatRupiah(line.ratePerM3)})`
                          : `Biaya Pemakaian (${line.usageM3} m³ × ${formatRupiah(line.ratePerM3)})`}
                      </span>
                      <span className="font-mono tabular-nums text-slate-900">
                        {formatRupiah(line.amount)}
                      </span>
                    </div>
                  ))}
                <div className="px-4 py-2.5 flex items-center justify-between">
                  <span className="text-slate-600">Biaya Abonemen Tetap</span>
                  <span className="font-mono tabular-nums text-slate-900">
                    {formatRupiah(reading.abonemenFee)}
                  </span>
                </div>
                <div className="px-4 py-3 flex items-center justify-between bg-slate-50">
                  <span className="font-semibold text-slate-900">Total Tagihan</span>
                  <span className="text-base font-bold font-mono tabular-nums text-sky-700">
                    {formatRupiah(reading.totalAmount)}
                  </span>
                </div>
              </div>

              <div className="flex items-start justify-between text-xs text-slate-600 border-t border-slate-200 pt-4 gap-4">
                <div>
                  <div>
                    Status:{' '}
                    <span
                      className={`font-semibold ${
                        reading.status === 'paid'
                          ? 'text-emerald-700'
                          : reading.status === 'pending_verification'
                            ? 'text-amber-700'
                            : 'text-red-700'
                      }`}
                    >
                      {statusLabel}
                    </span>
                  </div>
                  <div className="mt-0.5">
                    Metode: {METHOD_LABEL[reading.paymentMethod] || '-'}
                    {reading.paidAtLabel ? ` · ${reading.paidAtLabel}` : ''}
                  </div>
                  <div className="mt-0.5">
                    Petugas Pencatat:{' '}
                    <span className="font-semibold text-slate-900">
                      {reading.recordedByName || 'Petugas BUMDes'}
                    </span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div>Bendahara / Pengelola</div>
                  <div className="font-semibold text-slate-900 mt-1">
                    {settings.treasurerName || '-'}
                  </div>
                </div>
              </div>

              {reading.paymentNote && (
                <div className="text-xs text-slate-500">Catatan: {reading.paymentNote}</div>
              )}
            </>
          )}

          {btMessage && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 no-print">
              {btMessage}
            </div>
          )}

          {/* Action Buttons */}
          <div className="pt-2 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-end gap-2.5 no-print">
            <button
              type="button"
              onClick={handleCopyWhatsApp}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-xl sm:rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
            >
              {copiedMode === 'wa' ? (
                <Check className="w-4 h-4 text-emerald-700" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
              <span>{copiedMode === 'wa' ? 'Teks WA Tersalin' : 'Salin WhatsApp'}</span>
            </button>

            {printFormat === 'thermal' && (
              <button
                type="button"
                onClick={handleCopyThermalText}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-xl sm:rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
              >
                {copiedMode === 'thermal' ? (
                  <Check className="w-4 h-4 text-emerald-700" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
                <span>{copiedMode === 'thermal' ? 'Teks Struk Tersalin' : 'Salin Teks Struk'}</span>
              </button>
            )}

            {printFormat === 'thermal' && isWebBluetoothSupported() && (
              <button
                type="button"
                disabled={btPrinting}
                onClick={handleBluetoothPrint}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-sky-800 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-xl sm:rounded-lg transition-colors cursor-pointer disabled:opacity-60"
              >
                <Bluetooth className="w-4 h-4" />
                <span>{btPrinting ? 'Menghubungkan...' : 'Print Bluetooth'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleBrowserPrint}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-xl sm:rounded-lg transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>
                {printFormat === 'thermal' ? `Cetak Thermal ${paperWidth}` : 'Cetak Kwitansi'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
