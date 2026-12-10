import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Droplets,
  FileText,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import type { BumdesSettings, Customer, WaterReading } from '../types';
import {
  formatNumberId,
  formatPeriodLabel,
  formatPeriodShort,
  formatRupiah,
  getReadingTierLines,
} from '../lib/validation';
import { PaginationBar } from './PaginationBar';

interface ResidentPortalSectionProps {
  userEmail: string;
  isAdminPreview: boolean;
  customers: Customer[];
  readings: WaterReading[];
  settings: BumdesSettings;
  onResidentSubmitPayment: (reading: WaterReading) => void;
  onOpenReceipt: (reading: WaterReading) => void;
}

export function ResidentPortalSection({
  userEmail,
  isAdminPreview,
  customers,
  readings,
  settings,
  onResidentSubmitPayment,
  onOpenReceipt,
}: ResidentPortalSectionProps) {
  // In admin preview mode, allow switching between any customer to inspect resident portal
  const [previewCustomerId, setPreviewCustomerId] = useState<string>('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPageSize, setHistoryPageSize] = useState(10);

  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!dropdownOpen) return;
    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [dropdownOpen]);

  useEffect(() => {
    if (dropdownOpen) {
      const timer = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 20);
      return () => window.clearTimeout(timer);
    }
  }, [dropdownOpen]);

  const filteredPreviewCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.fullName.toLowerCase().includes(q) ||
        c.customerCode.toLowerCase().includes(q) ||
        c.dusun.toLowerCase().includes(q) ||
        c.rtRw.toLowerCase().includes(q) ||
        c.meterNumber.toLowerCase().includes(q),
    );
  }, [customers, customerSearch]);

  const matchedCustomers = isAdminPreview
    ? customers
    : customers.filter(
        (c) => c.linkedEmail.toLowerCase() === userEmail.toLowerCase(),
      );

  const activeCustomer =
    matchedCustomers.find((c) => c.id === previewCustomerId) ||
    matchedCustomers.find((c) => c.linkedEmail.toLowerCase() === userEmail.toLowerCase()) ||
    matchedCustomers[0] ||
    null;

  if (!activeCustomer) {
    return (
      <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-xl p-8 mt-6">
        <div className="flex items-center gap-3 mb-3">
          <Droplets className="w-6 h-6 text-sky-700" />
          <h1 className="text-lg font-bold text-slate-900">Portal Cek Tagihan Air Warga</h1>
        </div>
        <p className="text-sm text-slate-600 leading-relaxed mb-5">
          Akun Google Anda (<span className="font-mono text-slate-900">{userEmail}</span>) belum
          terhubung dengan nomor sambungan meteran air di {settings.bumdesName}. Silakan hubungi
          pengurus atau bendahara BUMDes desa agar email Anda ditautkan pada data pelanggan.
        </p>

        <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2 text-xs text-slate-700">
          <div className="font-semibold text-slate-900">
            Informasi Tarif & Layanan {settings.bumdesName} ({settings.villageName})
          </div>
          <div>
            Tarif Air: <span className="font-mono font-semibold">{formatRupiah(settings.ratePerM3)}/m³</span> ·
            Abonemen: <span className="font-mono font-semibold">{formatRupiah(settings.abonemenFee)}/bulan</span>
          </div>
          <div>Rekening / Loket Pembayaran: {settings.paymentBankInfo}</div>
          <div>Kontak Pengurus: {settings.treasurerName} ({settings.contactPhone})</div>
        </div>
      </div>
    );
  }

  const customerReadings = readings
    .filter((r) => r.customerId === activeCustomer.id)
    .sort((a, b) => b.period.localeCompare(a.period));

  const totalHistoryPages = Math.max(1, Math.ceil(customerReadings.length / historyPageSize));
  const safeHistoryPage = Math.min(historyPage, totalHistoryPages);
  const paginatedHistory = customerReadings.slice(
    (safeHistoryPage - 1) * historyPageSize,
    safeHistoryPage * historyPageSize,
  );

  const latestUnpaid = customerReadings.find((r) => r.status !== 'paid');
  const chartReadings = [...customerReadings].slice(0, 6).reverse();
  const maxUsage = Math.max(10, ...chartReadings.map((r) => r.usageM3));

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 break-words">
            Tagihan Air Saya · {activeCustomer.fullName}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5 break-words">
            No. Sambungan <span className="font-mono font-semibold">{activeCustomer.customerCode}</span>{' '}
            · Meter {activeCustomer.meterNumber} · {activeCustomer.dusun}, {activeCustomer.rtRw}
          </p>
        </div>

        {isAdminPreview && customers.length > 0 && (
          <div ref={dropdownRef} className="relative w-full sm:w-80 shrink-0">
            <button
              type="button"
              onClick={() => setDropdownOpen((prev) => !prev)}
              aria-expanded={dropdownOpen}
              aria-haspopup="listbox"
              aria-label="Pilih warga untuk pratinjau"
              className="w-full min-h-[44px] flex items-center justify-between gap-2 px-3.5 py-2 text-sm font-medium text-slate-900 bg-white border border-slate-300 rounded-xl lg:rounded-lg hover:border-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-600 cursor-pointer"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Search className="w-4 h-4 text-slate-400 shrink-0" />
                <span className="truncate text-left">
                  <span className="font-mono text-xs font-semibold text-sky-700 mr-1.5">
                    {activeCustomer.customerCode}
                  </span>
                  <span>{activeCustomer.fullName}</span>
                </span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${
                  dropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            {dropdownOpen && (
              <div className="absolute left-0 right-0 mt-1.5 z-30 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
                <div className="p-2 border-b border-slate-100 bg-slate-50">
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      placeholder="Cari nama, kode, dusun, meter..."
                      className="w-full min-h-[40px] pl-9 pr-8 py-1.5 text-base sm:text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                    {customerSearch && (
                      <button
                        type="button"
                        onClick={() => setCustomerSearch('')}
                        aria-label="Bersihkan pencarian warga"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <ul role="listbox" className="max-h-64 overflow-y-auto divide-y divide-slate-100">
                  {filteredPreviewCustomers.length === 0 ? (
                    <li className="px-3.5 py-4 text-center text-xs text-slate-500">
                      Tidak ada warga yang cocok dengan "{customerSearch}".
                    </li>
                  ) : (
                    filteredPreviewCustomers.map((c) => {
                      const isSelected = c.id === activeCustomer.id;
                      return (
                        <li key={c.id}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={isSelected}
                            onClick={() => {
                              setPreviewCustomerId(c.id);
                              setHistoryPage(1);
                              setCustomerSearch('');
                              setDropdownOpen(false);
                            }}
                            className={`w-full px-3.5 py-2.5 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-sky-50 text-sky-900'
                                : 'hover:bg-slate-50 text-slate-800'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold truncate">
                                <span className="font-mono text-sky-700 mr-1.5">
                                  {c.customerCode}
                                </span>
                                {c.fullName}
                              </div>
                              <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                {c.dusun}, {c.rtRw} · Meter {c.meterNumber}
                              </div>
                            </div>
                            {isSelected && <Check className="w-4 h-4 text-sky-700 shrink-0" />}
                          </button>
                        </li>
                      );
                    })
                  )}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Top Grid: Active Bill + Usage History Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl lg:rounded-xl p-5 sm:p-6 flex flex-col justify-between">
          {latestUnpaid ? (
            <>
              <div>
                <div className="flex items-center justify-between gap-3 mb-2">
                  <span className="text-xs font-medium text-slate-500">
                    Tagihan Aktif · {formatPeriodLabel(latestUnpaid.period)}
                  </span>
                  {latestUnpaid.status === 'pending_verification' ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                      <Clock className="w-3.5 h-3.5" />
                      Menunggu Verifikasi
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Belum Dibayar
                    </span>
                  )}
                </div>

                <div className="text-3xl font-bold font-mono tabular-nums text-slate-900 mt-1">
                  {formatRupiah(latestUnpaid.totalAmount)}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Jatuh tempo setiap tanggal {settings.dueDayOfMonth} · Pemakaian{' '}
                  <span className="font-mono font-semibold text-slate-700">
                    {latestUnpaid.usageM3} m³
                  </span>{' '}
                  ({latestUnpaid.meterStart} → {latestUnpaid.meterEnd})
                </p>

                <div className="mt-5 pt-4 border-t border-slate-200 space-y-2 text-xs">
                  {getReadingTierLines(latestUnpaid)
                    .filter((line) => line.usageM3 > 0 || !latestUnpaid.tieredPricing)
                    .map((line) => (
                      <div key={line.tier} className="flex justify-between text-slate-600">
                        <span>
                          {latestUnpaid.tieredPricing
                            ? `${line.label} (${line.usageM3} m³ × ${formatRupiah(line.ratePerM3)})`
                            : `Biaya Pemakaian (${line.usageM3} m³ × ${formatRupiah(line.ratePerM3)})`}
                        </span>
                        <span className="font-mono tabular-nums text-slate-900">
                          {formatRupiah(line.amount)}
                        </span>
                      </div>
                    ))}
                  <div className="flex justify-between text-slate-600">
                    <span>Biaya Abonemen Bulanan</span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatRupiah(latestUnpaid.abonemenFee)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
                  <div className="font-semibold text-slate-800 mb-0.5">
                    Cara Pembayaran ke {settings.bumdesName}
                  </div>
                  <div>{settings.paymentBankInfo}</div>
                </div>
              </div>

              <div className="mt-5 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
                {latestUnpaid.status === 'unpaid' && (
                  <button
                    type="button"
                    onClick={() => onResidentSubmitPayment(latestUnpaid)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold rounded-xl lg:rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Wallet className="w-4 h-4" />
                    <span>Konfirmasi Pembayaran</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenReceipt(latestUnpaid)}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-sm font-medium rounded-xl lg:rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  <span>Lihat Rincian</span>
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center text-center py-6">
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mb-3" />
              <h2 className="text-base font-semibold text-slate-900">
                Tidak Ada Tagihan Menunggak
              </h2>
              <p className="text-xs text-slate-600 mt-1 max-w-xs">
                Semua catatan pemakaian air Anda yang telah terbit sudah berstatus lunas.
              </p>
            </div>
          )}
        </div>

        {/* Monthly usage bar chart */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl lg:rounded-xl p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Grafik Pemakaian Air Bulanan (m³)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Perbandingan volume air yang Anda gunakan setiap bulan
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-500">Meter Terakhir</div>
              <div className="text-sm font-mono tabular-nums font-bold text-slate-900">
                {formatNumberId(activeCustomer.lastMeterReading)} m³
              </div>
            </div>
          </div>

          {chartReadings.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-10 text-xs text-slate-500">
              Belum ada riwayat pencatatan meteran air.
            </div>
          ) : (
            <div className="grid grid-cols-6 gap-1.5 sm:gap-3 items-end h-48 pt-6 border-b border-slate-200 pb-2">
              {chartReadings.map((r) => {
                const heightPct = Math.max(12, Math.round((r.usageM3 / maxUsage) * 100));
                return (
                  <div key={r.id} className="flex flex-col items-center justify-end h-full min-w-0">
                    <span className="text-xs font-mono tabular-nums font-semibold text-slate-800 mb-1.5">
                      {r.usageM3}
                    </span>
                    <div className="w-full max-w-[44px] flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t-md transition-all ${
                          r.status === 'paid' ? 'bg-sky-700' : 'bg-amber-500'
                        }`}
                        style={{ height: `${heightPct}%` }}
                        title={`${formatPeriodLabel(r.period)}: ${r.usageM3} m³ (${formatRupiah(r.totalAmount)})`}
                      />
                    </div>
                    <span className="text-[11px] font-mono text-slate-600 mt-2 truncate max-w-full">
                      {formatPeriodShort(r.period)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>Biru: Sudah Lunas · Kuning: Belum Lunas / Menunggu Verifikasi</span>
            <span>Tarif: {formatRupiah(settings.ratePerM3)}/m³</span>
          </div>
        </div>
      </div>

      {/* Resident History Table */}
      <div className="bg-white border border-slate-200 rounded-2xl lg:rounded-xl overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Riwayat Pemakaian & Pembayaran Air
          </h2>
        </div>

        {customerReadings.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Belum ada catatan tagihan bulanan untuk sambungan ini.
          </div>
        ) : (
          <>
            {/* Mobile Resident History Cards */}
            <div className="md:hidden divide-y divide-slate-200">
              {paginatedHistory.map((r) => (
                <div key={r.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900">
                        {formatPeriodLabel(r.period)}
                      </div>
                      <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                        Meter {r.meterStart} → {r.meterEnd} ({formatNumberId(r.usageM3)} m³)
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold font-mono tabular-nums text-slate-900">
                        {formatRupiah(r.totalAmount)}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    {r.status === 'paid' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Lunas
                      </span>
                    ) : r.status === 'pending_verification' ? (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                        <Clock className="w-3.5 h-3.5" />
                        Menunggu Verifikasi
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
                        <AlertCircle className="w-3.5 h-3.5" />
                        Belum Bayar
                      </span>
                    )}
                    <div className="flex items-center gap-2">
                      {r.status === 'unpaid' && (
                        <button
                          type="button"
                          onClick={() => onResidentSubmitPayment(r)}
                          className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg cursor-pointer"
                        >
                          Bayar
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(r)}
                        className="min-h-[40px] px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                      >
                        Struk
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                    <th className="text-left px-6 py-3">Periode</th>
                    <th className="text-right px-4 py-3">Meter Awal</th>
                    <th className="text-right px-4 py-3">Meter Akhir</th>
                    <th className="text-right px-4 py-3">Pemakaian</th>
                    <th className="text-right px-4 py-3">Total Tagihan</th>
                    <th className="text-left px-4 py-3">Status</th>
                    <th className="text-right px-6 py-3">Kwitansi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {paginatedHistory.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3 font-medium text-slate-900">
                        {formatPeriodLabel(r.period)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {formatNumberId(r.meterStart)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {formatNumberId(r.meterEnd)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-sky-700">
                        {formatNumberId(r.usageM3)} m³
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatRupiah(r.totalAmount)}
                      </td>
                      <td className="px-4 py-3">
                        {r.status === 'paid' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Lunas
                          </span>
                        ) : r.status === 'pending_verification' ? (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                            <Clock className="w-3.5 h-3.5" />
                            Verifikasi
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
                            <AlertCircle className="w-3.5 h-3.5" />
                            Belum Bayar
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          {r.status === 'unpaid' && (
                            <button
                              type="button"
                              onClick={() => onResidentSubmitPayment(r)}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-md cursor-pointer"
                            >
                              Bayar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(r)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-sky-700 cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Struk</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <PaginationBar
              currentPage={safeHistoryPage}
              totalItems={customerReadings.length}
              pageSize={historyPageSize}
              pageSizeOptions={[6, 10, 25, 50]}
              onPageChange={setHistoryPage}
              onPageSizeChange={(size) => {
                setHistoryPageSize(size);
                setHistoryPage(1);
              }}
              itemLabel="riwayat tagihan"
            />
          </>
        )}
      </div>
    </div>
  );
}
