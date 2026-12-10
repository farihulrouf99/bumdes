import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Droplets,
  Plus,
  QrCode,
  Sparkles,
} from 'lucide-react';
import type { BumdesSettings, Customer, WaterReading } from '../types';
import {
  formatNumberId,
  formatPeriodLabel,
  formatRupiah,
} from '../lib/validation';

interface OverviewSectionProps {
  selectedPeriod: string;
  onPeriodChange: (period: string) => void;
  customers: Customer[];
  readings: WaterReading[];
  settings: BumdesSettings;
  seeding: boolean;
  onSeedDemo?: () => Promise<void>;
  onOpenAddCustomer: () => void;
  onOpenNewReading: (customerId?: string) => void;
  onOpenScanner: () => void;
  onOpenConfirmPayment: (reading: WaterReading) => void;
  onOpenReceipt: (reading: WaterReading) => void;
  onNavigateTab: (tab: 'readings' | 'customers') => void;
}

export function OverviewSection({
  selectedPeriod,
  onPeriodChange,
  customers,
  readings,
  settings,
  seeding,
  onSeedDemo,
  onOpenAddCustomer,
  onOpenNewReading,
  onOpenScanner,
  onOpenConfirmPayment,
  onOpenReceipt,
  onNavigateTab,
}: OverviewSectionProps) {
  const [dusunPage, setDusunPage] = useState(1);
  const [queuePage, setQueuePage] = useState(1);
  const dusunPageSize = 8;
  const queuePageSize = 6;

  const periodReadings = readings.filter((r) => r.period === selectedPeriod);
  const activeCustomers = customers.filter((c) => c.status === 'active');

  const totalBilled = periodReadings.reduce((sum, r) => sum + r.totalAmount, 0);
  const totalCollected = periodReadings
    .filter((r) => r.status === 'paid')
    .reduce((sum, r) => sum + r.totalAmount, 0);
  const totalUnpaid = periodReadings
    .filter((r) => r.status !== 'paid')
    .reduce((sum, r) => sum + r.totalAmount, 0);
  const totalUsageM3 = periodReadings.reduce((sum, r) => sum + r.usageM3, 0);

  const paidCount = periodReadings.filter((r) => r.status === 'paid').length;
  const pendingCount = periodReadings.filter(
    (r) => r.status === 'pending_verification',
  ).length;
  const unpaidCount = periodReadings.filter((r) => r.status === 'unpaid').length;
  const collectionPercent =
    totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0;

  // Group by Dusun
  const dusunMap = new Map<
    string,
    {
      dusun: string;
      customersCount: number;
      recordedCount: number;
      usageM3: number;
      collectedRp: number;
      outstandingRp: number;
    }
  >();

  for (const c of activeCustomers) {
    const existing = dusunMap.get(c.dusun) || {
      dusun: c.dusun,
      customersCount: 0,
      recordedCount: 0,
      usageM3: 0,
      collectedRp: 0,
      outstandingRp: 0,
    };
    existing.customersCount += 1;
    dusunMap.set(c.dusun, existing);
  }

  for (const r of periodReadings) {
    const existing = dusunMap.get(r.dusun) || {
      dusun: r.dusun,
      customersCount: 0,
      recordedCount: 0,
      usageM3: 0,
      collectedRp: 0,
      outstandingRp: 0,
    };
    existing.recordedCount += 1;
    existing.usageM3 += r.usageM3;
    if (r.status === 'paid') {
      existing.collectedRp += r.totalAmount;
    } else {
      existing.outstandingRp += r.totalAmount;
    }
    dusunMap.set(r.dusun, existing);
  }

  const dusunRows = Array.from(dusunMap.values()).sort((a, b) =>
    a.dusun.localeCompare(b.dusun, 'id'),
  );
  const totalDusunPages = Math.max(1, Math.ceil(dusunRows.length / dusunPageSize));
  const safeDusunPage = Math.min(dusunPage, totalDusunPages);
  const paginatedDusunRows = dusunRows.slice(
    (safeDusunPage - 1) * dusunPageSize,
    safeDusunPage * dusunPageSize,
  );

  const actionQueue = periodReadings
    .filter((r) => r.status !== 'paid')
    .sort((a, b) => {
      if (a.status === 'pending_verification' && b.status !== 'pending_verification') return -1;
      if (b.status === 'pending_verification' && a.status !== 'pending_verification') return 1;
      return a.customerCode.localeCompare(b.customerCode);
    });
  const totalQueuePages = Math.max(1, Math.ceil(actionQueue.length / queuePageSize));
  const safeQueuePage = Math.min(queuePage, totalQueuePages);
  const paginatedQueue = actionQueue.slice(
    (safeQueuePage - 1) * queuePageSize,
    safeQueuePage * queuePageSize,
  );

  if (customers.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl lg:rounded-xl p-6 sm:p-10 text-center max-w-2xl mx-auto mt-4 sm:mt-6">
        <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center mx-auto mb-4">
          <Droplets className="w-6 h-6 text-sky-700" />
        </div>
        <h2 className="text-lg sm:text-xl font-semibold text-slate-900 mb-2">
          Mulai Pencatatan Air {settings.bumdesName}
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed mb-6 max-w-md mx-auto">
          Belum ada data sambungan air warga yang tersimpan. Anda dapat menambahkan pelanggan
          pertama secara manual atau memuat contoh data 10 warga desa beserta riwayat transaksi
          2 bulan terakhir untuk langsung mencoba alur pencatatan meteran dan pembayaran.
        </p>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
          <button
            type="button"
            onClick={onOpenAddCustomer}
            className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-sky-700 hover:bg-sky-800 text-white text-sm font-semibold rounded-xl lg:rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Pelanggan Pertama</span>
          </button>
          {onSeedDemo && (
            <button
              type="button"
              disabled={seeding}
              onClick={onSeedDemo}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 text-sm font-medium rounded-xl lg:rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4 text-sky-700" />
              <span>{seeding ? 'Memuat Data Contoh...' : 'Muat Data Contoh Desa'}</span>
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">
            Ringkasan Rekap {formatPeriodLabel(selectedPeriod)}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {settings.tieredPricing
              ? `Tarif bertingkat mulai ${formatRupiah(settings.ratePerM3)}/m³ (1–${settings.tier1MaxM3 || 100} m³)`
              : `Tarif aktif ${formatRupiah(settings.ratePerM3)}/m³`}{' '}
            · Abonemen {formatRupiah(settings.abonemenFee)} · Jatuh tempo tgl {settings.dueDayOfMonth}
          </p>
        </div>
        <div className="flex items-center justify-between sm:justify-start gap-3">
          <label htmlFor="overview-period" className="text-xs font-medium text-slate-600 whitespace-nowrap">
            Periode Bulan
          </label>
          <input
            id="overview-period"
            type="month"
            value={selectedPeriod}
            onChange={(e) => onPeriodChange(e.target.value)}
            className="min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono bg-white border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
          />
        </div>
      </div>

      {/* Mobile Quick Actions for Field Officers */}
      <div className="lg:hidden grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={onOpenScanner}
          className="min-h-[52px] px-3.5 py-2.5 bg-sky-700 active:bg-sky-800 text-white rounded-2xl shadow-sm flex items-center justify-center gap-2 text-sm font-semibold cursor-pointer"
        >
          <QrCode className="w-4 h-4 shrink-0" />
          <span>Scan Meteran</span>
        </button>
        <button
          type="button"
          onClick={() => onOpenNewReading()}
          className="min-h-[52px] px-3.5 py-2.5 bg-white active:bg-slate-50 text-slate-800 border border-slate-200 rounded-2xl flex items-center justify-center gap-2 text-sm font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4 text-sky-700 shrink-0" />
          <span>Catat Manual</span>
        </button>
      </div>

      {/* 4-column KPI strip (2-col on mobile) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl lg:rounded-xl p-3.5 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Tagihan Terbit</div>
          <div className="mt-1 sm:mt-2 text-base sm:text-xl lg:text-2xl font-bold font-mono tabular-nums text-slate-900 truncate">
            {formatRupiah(totalBilled)}
          </div>
          <div className="mt-1 text-[11px] sm:text-xs text-slate-600 tabular-nums">
            {periodReadings.length}/{activeCustomers.length} warga dicatat
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl lg:rounded-xl p-3.5 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Sudah Lunas</div>
          <div className="mt-1 sm:mt-2 text-base sm:text-xl lg:text-2xl font-bold font-mono tabular-nums text-emerald-700 truncate">
            {formatRupiah(totalCollected)}
          </div>
          <div className="mt-1 text-[11px] sm:text-xs text-slate-600 tabular-nums">
            {paidCount} lunas · {collectionPercent}%
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl lg:rounded-xl p-3.5 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Belum Lunas</div>
          <div className="mt-1 sm:mt-2 text-base sm:text-xl lg:text-2xl font-bold font-mono tabular-nums text-amber-700 truncate">
            {formatRupiah(totalUnpaid)}
          </div>
          <div className="mt-1 text-[11px] sm:text-xs text-slate-600 tabular-nums">
            {pendingCount} verifikasi · {unpaidCount} belum
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl lg:rounded-xl p-3.5 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Pemakaian Air</div>
          <div className="mt-1 sm:mt-2 text-base sm:text-xl lg:text-2xl font-bold font-mono tabular-nums text-sky-700 truncate">
            {formatNumberId(totalUsageM3)} m³
          </div>
          <div className="mt-1 text-[11px] sm:text-xs text-slate-600 tabular-nums">
            Rata{' '}
            {periodReadings.length > 0
              ? (totalUsageM3 / periodReadings.length).toFixed(1)
              : '0'}{' '}
            m³/warga
          </div>
        </div>
      </div>

      {/* Collection progress & Dusun table + Pending action queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl lg:rounded-xl overflow-hidden">
          <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Rekap Per Dusun</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Sebaran pemakaian dan realisasi setoran bulan {formatPeriodLabel(selectedPeriod)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('readings')}
              className="text-xs font-semibold text-sky-700 hover:text-sky-800 whitespace-nowrap shrink-0 min-h-[36px] flex items-center cursor-pointer"
            >
              Buku Tagihan →
            </button>
          </div>

          <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50/70">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-medium text-slate-700">Progres Pelunasan Bulan Ini</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {collectionPercent}%
              </span>
            </div>
            <div className="w-full h-2.5 bg-slate-200 rounded-md overflow-hidden">
              <div
                className="h-full bg-sky-700 transition-all duration-300"
                style={{ width: `${collectionPercent}%` }}
              />
            </div>
          </div>

          {/* Mobile Dusun list */}
          <div className="md:hidden divide-y divide-slate-200">
            {paginatedDusunRows.map((row) => (
              <div key={row.dusun} className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">{row.dusun}</span>
                  <span className="text-xs font-mono tabular-nums text-slate-600">
                    {row.recordedCount}/{row.customersCount} warga · {formatNumberId(row.usageM3)} m³
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    Masuk:{' '}
                    <span className="font-mono tabular-nums font-semibold text-emerald-700">
                      {formatRupiah(row.collectedRp)}
                    </span>
                  </span>
                  <span className="text-slate-500">
                    Tunggakan:{' '}
                    <span className="font-mono tabular-nums font-medium text-slate-800">
                      {formatRupiah(row.outstandingRp)}
                    </span>
                  </span>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                  <th className="text-left px-6 py-3">Dusun</th>
                  <th className="text-right px-4 py-3">Tercatat</th>
                  <th className="text-right px-4 py-3">Pemakaian</th>
                  <th className="text-right px-4 py-3">Terkumpul</th>
                  <th className="text-right px-6 py-3">Tunggakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {paginatedDusunRows.map((row) => (
                  <tr key={row.dusun} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3 font-medium text-slate-900">{row.dusun}</td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {row.recordedCount}/{row.customersCount}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatNumberId(row.usageM3)} m³
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-700 font-medium">
                      {formatRupiah(row.collectedRp)}
                    </td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums text-slate-700">
                      {formatRupiah(row.outstandingRp)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalDusunPages > 1 && (
            <div className="px-4 sm:px-6 py-3 border-t border-slate-200 bg-slate-50/60 flex items-center justify-between text-xs text-slate-600">
              <span className="tabular-nums">
                Dusun hal. <span className="font-semibold text-slate-900">{safeDusunPage}</span>/{totalDusunPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeDusunPage <= 1}
                  onClick={() => setDusunPage((p) => Math.max(1, p - 1))}
                  aria-label="Halaman dusun sebelumnya"
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={safeDusunPage >= totalDusunPages}
                  onClick={() => setDusunPage((p) => Math.min(totalDusunPages, p + 1))}
                  aria-label="Halaman dusun berikutnya"
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl lg:rounded-xl flex flex-col">
          <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Perlu Tindak Lanjut</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Menunggu verifikasi & tagihan belum dibayar
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenNewReading()}
              className="min-h-[36px] text-xs font-semibold text-sky-700 hover:text-sky-800 whitespace-nowrap shrink-0 cursor-pointer flex items-center"
            >
              + Catat Meter
            </button>
          </div>

          <div className="divide-y divide-slate-200 flex-1">
            {actionQueue.length === 0 ? (
              <div className="p-8 text-center">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto mb-2" />
                <p className="text-sm font-medium text-slate-900">
                  Semua tagihan tercatat sudah lunas
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {periodReadings.length < activeCustomers.length
                    ? `Masih ada ${activeCustomers.length - periodReadings.length} pelanggan yang belum dicatat meterannya.`
                    : 'Seluruh pelanggan aktif bulan ini telah melunasi tagihan air.'}
                </p>
              </div>
            ) : (
              paginatedQueue.map((item) => (
                <div
                  key={item.id}
                  className="px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/60"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono font-medium text-slate-700">
                        {item.customerCode}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.dusun}</span>
                    </div>
                    <div className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                      {item.customerName}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs mt-1">
                      {item.status === 'pending_verification' ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span className="text-amber-700 font-medium">
                            Menunggu Verifikasi ({item.paymentMethod.toUpperCase()})
                          </span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5">
                          <AlertCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                          <span className="text-red-700 font-medium">Belum Bayar</span>
                        </span>
                      )}
                      {item.recordedByName && (
                        <span className="text-[11px] text-slate-500">
                          · Pencatat: {item.recordedByName}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0 space-y-1.5">
                    <div className="text-sm font-bold font-mono tabular-nums text-slate-900">
                      {formatRupiah(item.totalAmount)}
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(item)}
                        className="min-h-[40px] sm:min-h-0 px-2.5 py-1.5 sm:py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-100 sm:bg-transparent rounded-lg sm:rounded-none cursor-pointer"
                      >
                        Rincian
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenConfirmPayment(item)}
                        className="min-h-[40px] sm:min-h-0 px-3 py-1.5 sm:px-2.5 sm:py-1 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg sm:rounded-md transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {item.status === 'pending_verification' ? 'Verifikasi' : 'Bayar'}
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {totalQueuePages > 1 && (
            <div className="px-4 sm:px-6 py-3 border-t border-slate-200 bg-slate-50/60 flex items-center justify-between text-xs text-slate-600">
              <span className="tabular-nums">
                Antrean hal. <span className="font-semibold text-slate-900">{safeQueuePage}</span>/{totalQueuePages} ({actionQueue.length} warga)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={safeQueuePage <= 1}
                  onClick={() => setQueuePage((p) => Math.max(1, p - 1))}
                  aria-label="Antrean sebelumnya"
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={safeQueuePage >= totalQueuePages}
                  onClick={() => setQueuePage((p) => Math.min(totalQueuePages, p + 1))}
                  aria-label="Antrean berikutnya"
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
