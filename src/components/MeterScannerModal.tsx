import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import {
  AlertCircle,
  Camera,
  CameraOff,
  ImagePlus,
  QrCode,
  RotateCcw,
  Search,
  UserPlus,
  X,
} from 'lucide-react';
import type { Customer } from '../types';

interface MeterScannerModalProps {
  open: boolean;
  customers: Customer[];
  onClose: () => void;
  onMatchedCustomer: (customer: Customer) => void;
  onCreateCustomerWithCode: (scannedCode: string) => void;
}

const SUPPORTED_FORMATS = [
  Html5QrcodeSupportedFormats.QR_CODE,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.CODE_93,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.ITF,
  Html5QrcodeSupportedFormats.CODABAR,
  Html5QrcodeSupportedFormats.DATA_MATRIX,
];

function extractCandidateTokens(rawText: string): string[] {
  const trimmed = rawText.trim();
  const tokens = new Set<string>([trimmed.toUpperCase()]);

  // Handle JSON QR payloads e.g. {"customerCode":"TIRTA-001","meterNumber":"MTR-001"}
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      for (const key of ['customerCode', 'code', 'meterNumber', 'meter', 'id']) {
        const val = parsed[key];
        if (typeof val === 'string' && val.trim()) {
          tokens.add(val.trim().toUpperCase());
        }
      }
    } catch {
      // Ignore invalid JSON
    }
  }

  // Handle URL query params or pipe/colon delimited strings (e.g. "TIRTA-001|MTR-001")
  if (trimmed.includes('=') || trimmed.includes('?') || trimmed.includes('/')) {
    try {
      const url = new URL(trimmed.startsWith('http') ? trimmed : `https://local.invalid/${trimmed}`);
      for (const key of ['code', 'customerCode', 'meter', 'meterNumber', 'id']) {
        const val = url.searchParams.get(key);
        if (val?.trim()) tokens.add(val.trim().toUpperCase());
      }
    } catch {
      // Ignore URL parse error
    }
  }

  for (const part of trimmed.split(/[|;,\s]+/)) {
    if (part.trim().length >= 2) {
      tokens.add(part.trim().toUpperCase());
    }
  }

  return Array.from(tokens);
}

function findMatchingCustomer(rawText: string, customers: Customer[]): Customer | null {
  const candidates = extractCandidateTokens(rawText);
  for (const token of candidates) {
    const exactCode = customers.find((c) => c.customerCode.toUpperCase() === token);
    if (exactCode) return exactCode;

    const exactMeter = customers.find((c) => c.meterNumber.toUpperCase() === token);
    if (exactMeter) return exactMeter;
  }
  return null;
}

export function MeterScannerModal({
  open,
  customers,
  onClose,
  onMatchedCustomer,
  onCreateCustomerWithCode,
}: MeterScannerModalProps) {
  const rawId = useId();
  const readerElementId = `meter-qr-reader-${rawId.replace(/:/g, '')}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [cameraState, setCameraState] = useState<'starting' | 'active' | 'error' | 'stopped'>(
    'stopped',
  );
  const [cameraError, setCameraError] = useState('');
  const [unmatchedCode, setUnmatchedCode] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [fileScanning, setFileScanning] = useState(false);

  const stopCamera = useCallback(async () => {
    const instance = scannerRef.current;
    if (!instance) return;
    try {
      if (instance.isScanning) {
        await instance.stop();
      }
      instance.clear();
    } catch {
      // Ignore stop errors during unmount/close
    } finally {
      scannerRef.current = null;
    }
  }, []);

  const handleDecodedText = useCallback(
    async (decodedText: string) => {
      const matched = findMatchingCustomer(decodedText, customers);
      if (matched) {
        await stopCamera();
        onMatchedCustomer(matched);
      } else {
        await stopCamera();
        setCameraState('stopped');
        setUnmatchedCode(decodedText.trim());
      }
    },
    [customers, onMatchedCustomer, stopCamera],
  );

  const startCamera = useCallback(async () => {
    setUnmatchedCode('');
    setCameraError('');
    setCameraState('starting');

    await stopCamera();

    try {
      const html5QrCode = new Html5Qrcode(readerElementId, {
        formatsToSupport: SUPPORTED_FORMATS,
        verbose: false,
      });
      scannerRef.current = html5QrCode;

      const cameras = await Html5Qrcode.getCameras().catch(() => []);
      const rearCamera = cameras.find((cam) =>
        /back|rear|environment|belakang/i.test(cam.label),
      );
      const cameraConfig: string | MediaTrackConstraints = rearCamera
        ? rearCamera.id
        : { facingMode: 'environment' };

      await html5QrCode.start(
        cameraConfig,
        {
          fps: 10,
          qrbox: { width: 240, height: 180 },
          aspectRatio: 4 / 3,
        },
        (decodedText) => {
          void handleDecodedText(decodedText);
        },
        () => {
          // Per-frame decode miss is expected while aiming
        },
      );
      setCameraState('active');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setCameraState('error');
      if (/permission|notallowed|denied/i.test(msg)) {
        setCameraError(
          'Izin kamera belum diberikan. Aktifkan izin kamera pada browser atau unggah foto stiker meteran.',
        );
      } else if (/notfound|no camera|requested device not found/i.test(msg)) {
        setCameraError(
          'Kamera tidak ditemukan pada perangkat ini. Anda dapat mengunggah foto stiker atau mengetik kode meteran.',
        );
      } else {
        setCameraError(
          'Kamera tidak dapat diakses dari jendela ini. Gunakan unggah foto stiker atau ketik/scan USB kode meteran.',
        );
      }
    }
  }, [handleDecodedText, readerElementId, stopCamera]);

  useEffect(() => {
    if (!open) {
      void stopCamera();
      return;
    }
    setManualInput('');
    setUnmatchedCode('');
    const timer = setTimeout(() => {
      void startCamera();
    }, 120);

    return () => {
      clearTimeout(timer);
      void stopCamera();
    };
  }, [open, startCamera, stopCamera]);

  if (!open) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFileScanning(true);
    setCameraError('');
    setUnmatchedCode('');
    await stopCamera();
    setCameraState('stopped');

    try {
      const fileScanner = new Html5Qrcode(readerElementId, {
        formatsToSupport: SUPPORTED_FORMATS,
        verbose: false,
      });
      const decodedText = await fileScanner.scanFile(file, false);
      fileScanner.clear();
      await handleDecodedText(decodedText);
    } catch {
      setCameraError(
        'QR atau barcode tidak terbaca dari gambar tersebut. Pastikan foto fokus dan cukup cahaya.',
      );
      setCameraState('error');
    } finally {
      setFileScanning(false);
    }
  };

  const handleManualLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    await handleDecodedText(manualInput.trim());
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-white border border-slate-200 rounded-t-3xl sm:rounded-xl max-w-lg w-full max-h-[92vh] overflow-y-auto">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-5 h-5 text-sky-700" />
            <h2 className="text-base sm:text-lg font-semibold text-slate-900">
              Pindai QR / Barcode Meteran
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              void stopCamera();
              onClose();
            }}
            aria-label="Tutup pemindai"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:text-slate-900 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-5">
          {/* Camera viewport */}
          <div className="rounded-xl border border-slate-200 bg-slate-950 overflow-hidden relative min-h-[240px] flex flex-col items-center justify-center">
            <div id={readerElementId} className="w-full" />

            {cameraState === 'starting' && (
              <div className="absolute inset-0 bg-slate-900/90 flex flex-col items-center justify-center text-white p-6 text-center">
                <Camera className="w-8 h-8 text-sky-400 mb-2 animate-pulse" />
                <p className="text-sm font-medium">Membuka kamera pemindai...</p>
                <p className="text-xs text-slate-300 mt-1">
                  Arahkan kamera ke stiker QR atau barcode pada meteran air
                </p>
              </div>
            )}

            {cameraState === 'error' && (
              <div className="p-6 text-center text-white flex flex-col items-center justify-center">
                <CameraOff className="w-8 h-8 text-slate-400 mb-2.5" />
                <p className="text-sm font-medium text-slate-100 max-w-sm leading-relaxed">
                  {cameraError}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void startCamera()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-sky-600 hover:bg-sky-700 text-white rounded-lg cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Coba Kamera Lagi</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 rounded-lg cursor-pointer"
                  >
                    <ImagePlus className="w-3.5 h-3.5" />
                    <span>Pilih Foto Meteran</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Unmatched code alert */}
          {unmatchedCode && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900">
                  <div className="font-semibold text-sm">Kode Terbaca Belum Terdaftar</div>
                  <div className="mt-1">
                    Hasil pindai{' '}
                    <span className="font-mono font-bold bg-white px-1.5 py-0.5 rounded border border-amber-200">
                      {unmatchedCode}
                    </span>{' '}
                    tidak cocok dengan No. Sambungan maupun No. Meteran pelanggan yang ada.
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void startCamera()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 rounded-lg cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Pindai Ulang</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void stopCamera();
                    onCreateCustomerWithCode(unmatchedCode);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-sky-700 hover:bg-sky-800 text-white rounded-lg cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Daftarkan Pelanggan Baru</span>
                </button>
              </div>
            </div>
          )}

          {/* Alternative 1: Upload / capture photo */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={fileScanning}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-300 rounded-xl sm:rounded-lg transition-colors cursor-pointer"
            >
              <ImagePlus className="w-4 h-4 text-sky-700" />
              <span>{fileScanning ? 'Membaca gambar...' : 'Unggah / Foto Stiker QR'}</span>
            </button>

            {cameraState === 'active' && (
              <span className="text-xs text-emerald-700 font-medium">
                Kamera aktif · QR & Barcode 1D siap dibaca
              </span>
            )}
          </div>

          {/* Alternative 2: USB Barcode Scanner / Manual input */}
          <form onSubmit={handleManualLookup} className="pt-3 border-t border-slate-200 space-y-2">
            <label
              htmlFor="manual-meter-scan"
              className="block text-xs font-medium text-slate-700"
            >
              Atau ketik / gunakan scanner barcode USB (No. Sambungan / No. Meter)
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="manual-meter-scan"
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Contoh: TIRTA-001 atau MTR-2024-001"
                  className="w-full min-h-[44px] pl-9 pr-3 py-2 text-base sm:text-sm font-mono border border-slate-300 rounded-xl sm:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
              <button
                type="submit"
                className="min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-xl sm:rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Cari
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
