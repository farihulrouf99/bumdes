import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer, X } from 'lucide-react';
import type { BumdesSettings, Customer } from '../types';

interface MeterQrLabelModalProps {
  open: boolean;
  customers: Customer[];
  settings: BumdesSettings;
  onClose: () => void;
}

interface QrItem {
  customer: Customer;
  dataUrl: string;
}

export function MeterQrLabelModal({
  open,
  customers,
  settings,
  onClose,
}: MeterQrLabelModalProps) {
  const [qrItems, setQrItems] = useState<QrItem[]>([]);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!open || customers.length === 0) {
      setQrItems([]);
      return;
    }

    let cancelled = false;
    setGenerating(true);

    void (async () => {
      try {
        const results = await Promise.all(
          customers.map(async (customer) => {
            const dataUrl = await QRCode.toDataURL(customer.customerCode, {
              width: 220,
              margin: 1,
              color: {
                dark: '#0f172a',
                light: '#ffffff',
              },
            });
            return { customer, dataUrl };
          }),
        );
        if (!cancelled) {
          setQrItems(results);
        }
      } finally {
        if (!cancelled) setGenerating(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [open, customers]);

  if (!open) return null;

  const handleDownloadSingle = (item: QrItem) => {
    const link = document.createElement('a');
    link.href = item.dataUrl;
    link.download = `QR-${item.customer.customerCode}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4 print-modal-backdrop">
      <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full max-h-[90vh] flex flex-col print-only-sheet">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 no-print">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Stiker QR Meteran Air ({customers.length} Pelanggan)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tempelkan stiker QR pada meteran rumah warga agar petugas dapat memindai langsung saat
              pencatatan bulanan.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              disabled={generating || qrItems.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Stiker</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup modal stiker QR"
              className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto">
          {generating ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Menyiapkan kode QR meteran...
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {qrItems.map((item) => (
                <div
                  key={item.customer.id}
                  className="border border-slate-300 rounded-lg p-4 flex items-center gap-4 bg-white break-inside-avoid"
                >
                  <img
                    src={item.dataUrl}
                    alt={`QR ${item.customer.customerCode}`}
                    className="w-24 h-24 shrink-0 border border-slate-200 rounded"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="text-[11px] font-medium text-sky-700 truncate">
                      {settings.bumdesName} · {settings.villageName}
                    </div>
                    <div className="text-sm font-bold text-slate-900 truncate">
                      {item.customer.fullName}
                    </div>
                    <div className="text-xs font-mono font-semibold text-slate-800">
                      {item.customer.customerCode}
                    </div>
                    <div className="text-xs text-slate-500 font-mono">
                      Meter: {item.customer.meterNumber}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {item.customer.dusun} · {item.customer.rtRw}
                    </div>
                    <div className="pt-1 no-print">
                      <button
                        type="button"
                        onClick={() => handleDownloadSingle(item)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 hover:text-sky-800 cursor-pointer"
                      >
                        <Download className="w-3 h-3" />
                        <span>Unduh PNG</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
