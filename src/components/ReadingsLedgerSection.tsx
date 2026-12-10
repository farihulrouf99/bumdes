import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Gauge,
  Pencil,
  QrCode,
  Search,
  Trash2,
} from 'lucide-react';
import type { Customer, ReadingStatus, WaterReading } from '../types';
import {
  formatNumberId,
  formatPeriodLabel,
  formatRupiah,
} from '../lib/validation';
import { PaginationBar } from './PaginationBar';

interface ReadingsLedgerSectionProps {
  selectedPeriod: string;
  onPeriodChange: (period: string) => void;
  customers: Customer[];
  readings: WaterReading[];
  onOpenNewReading: (customerId?: string) => void;
  onOpenScanner: () => void;
  onEditReading: (reading: WaterReading) => void;
  onConfirmPayment: (reading: WaterReading) => void;
  onOpenReceipt: (reading: WaterReading) => void;
  onDeleteReading: (readingId: string) => Promise<void>;
  canDelete?: boolean;
}

export function ReadingsLedgerSection({
  selectedPeriod,
  onPeriodChange,
  customers,
  readings,
  onOpenNewReading,
  onOpenScanner,
  onEditReading,
  onConfirmPayment,
  onOpenReceipt,
  onDeleteReading,
  canDelete = true,
}: ReadingsLedgerSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ReadingStatus>('all');
  const [dusunFilter, setDusunFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [showAllUnrecorded, setShowAllUnrecorded] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const periodReadings = readings.filter((r) => r.period === selectedPeriod);
  const recordedCustomerIds = new Set(periodReadings.map((r) => r.customerId));
  const unrecordedCustomers = customers.filter(
    (c) => c.status === 'active' && !recordedCustomerIds.has(c.id),
  );

  const dusunOptions = Array.from(
    new Set(customers.map((c) => c.dusun).concat(periodReadings.map((r) => r.dusun))),
  ).sort((a, b) => a.localeCompare(b, 'id'));

  const filteredReadings = periodReadings
    .filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (dusunFilter !== 'all' && r.dusun !== dusunFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          r.customerName.toLowerCase().includes(q) ||
          r.customerCode.toLowerCase().includes(q) ||
          r.dusun.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => a.customerCode.localeCompare(b.customerCode));

  const totalPages = Math.max(1, Math.ceil(filteredReadings.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedReadings = filteredReadings.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize,
  );

  const handleExportCsv = () => {
    const headers = [
      'Periode',
      'No Sambungan',
      'Nama Warga',
      'Dusun',
      'RT/RW',
      'Meter Awal (m3)',
      'Meter Akhir (m3)',
      'Pemakaian (m3)',
      'Tarif/m3 (Rp)',
      'Abonemen (Rp)',
      'Total Tagihan (Rp)',
      'Status',
      'Metode Bayar',
      'No Kwitansi',
      'Tanggal Bayar',
      'Petugas Pencatat',
    ];
    const rows = filteredReadings.map((r) => [
      r.period,
      r.customerCode,
      `"${r.customerName.replace(/"/g, '""')}"`,
      `"${r.dusun.replace(/"/g, '""')}"`,
      `"${r.rtRw.replace(/"/g, '""')}"`,
      r.meterStart,
      r.meterEnd,
      r.usageM3,
      r.ratePerM3,
      r.abonemenFee,
      r.totalAmount,
      r.status === 'paid' ? 'Lunas' : r.status === 'pending_verification' ? 'Menunggu Verifikasi' : 'Belum Bayar',
      r.paymentMethod || '-',
      r.receiptNumber || '-',
      r.paidAtLabel || '-',
      `"${(r.recordedByName || 'Petugas BUMDes').replace(/"/g, '""')}"`,
    ]);
    const csv = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `rekap-air-bumdes-${selectedPeriod}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">
            Buku Tagihan · {formatPeriodLabel(selectedPeriod)}
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Catat angka meteran bulanan dan verifikasi pembayaran warga per periode.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <input
            type="month"
            value={selectedPeriod}
            onChange={(e) => {
              onPeriodChange(e.target.value);
              setCurrentPage(1);
            }}
            aria-label="Pilih periode bulan"
            className="min-h-[44px] px-3 py-2 text-base sm:text-sm font-mono bg-white border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
          />
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredReadings.length === 0}
            className="min-h-[44px] inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl lg:rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={onOpenScanner}
            className="hidden sm:inline-flex min-h-[44px] items-center gap-2 px-4 py-2 text-sm font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            <span>Scan QR / Barcode</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenNewReading()}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-xl lg:rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Gauge className="w-4 h-4" />
            <span>Catat Meter</span>
          </button>
        </div>
      </div>

      {/* Unrecorded active customers prompt */}
      {unrecordedCustomers.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl lg:rounded-xl p-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
            <div className="text-sm font-semibold text-slate-900">
              Belum Dicatat Bulan {formatPeriodLabel(selectedPeriod)} ({unrecordedCustomers.length}{' '}
              pelanggan)
            </div>
            <span className="text-xs text-slate-500">
              Klik nama warga untuk langsung mengisi meter akhir bulan ini
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {(showAllUnrecorded ? unrecordedCustomers : unrecordedCustomers.slice(0, 8)).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => onOpenNewReading(c.id)}
                className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium bg-slate-50 hover:bg-sky-50 text-slate-800 hover:text-sky-800 border border-slate-200 hover:border-sky-300 rounded-lg transition-colors cursor-pointer"
              >
                <span className="font-mono text-slate-500">{c.customerCode}</span>
                <span>{c.fullName}</span>
                <span className="text-sky-700 font-semibold">+ Catat</span>
              </button>
            ))}
            {unrecordedCustomers.length > 8 && (
              <button
                type="button"
                onClick={() => setShowAllUnrecorded((prev) => !prev)}
                className="inline-flex items-center px-3 py-1.5 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg cursor-pointer"
              >
                {showAllUnrecorded
                  ? 'Tampilkan Lebih Sedikit'
                  : `Lihat Semua (${unrecordedCustomers.length})`}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Filter Toolbar + Table */}
      <div className="bg-white border border-slate-200 rounded-2xl lg:rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl lg:rounded-lg overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', label: 'Semua' },
                { id: 'unpaid', label: 'Belum Bayar' },
                { id: 'pending_verification', label: 'Menunggu' },
                { id: 'paid', label: 'Lunas' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setStatusFilter(tab.id);
                  setCurrentPage(1);
                }}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-lg lg:rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <select
              value={dusunFilter}
              onChange={(e) => {
                setDusunFilter(e.target.value);
                setCurrentPage(1);
              }}
              aria-label="Filter Dusun"
              className="min-h-[44px] px-3 py-2 text-base sm:text-xs font-medium bg-white border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              <option value="all">Semua Dusun</option>
              {dusunOptions.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
                placeholder="Cari nama atau nomor..."
                className="w-full sm:w-64 min-h-[44px] pl-9 pr-3 py-2 text-base sm:text-xs border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
          </div>
        </div>

        {filteredReadings.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">
              Tidak ada data tagihan pada filter atau periode ini
            </p>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Pilih bulan lain atau catat angka meteran warga untuk periode{' '}
              {formatPeriodLabel(selectedPeriod)}.
            </p>
            {customers.length > 0 && (
              <button
                type="button"
                onClick={() => onOpenNewReading()}
                className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg transition-colors cursor-pointer"
              >
                Catat Meteran Sekarang
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-slate-200">
              {paginatedReadings.map((r) => (
                <div key={r.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-mono text-slate-500">
                        {r.customerCode} · {r.dusun}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                        {r.customerName}
                      </div>
                      {r.recordedByName && (
                        <div className="text-[11px] text-slate-500 truncate mt-0.5">
                          Pencatat: <span className="font-medium text-slate-700">{r.recordedByName}</span>
                        </div>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-base font-bold font-mono tabular-nums text-slate-900">
                        {formatRupiah(r.totalAmount)}
                      </div>
                      <div className="text-xs font-mono tabular-nums text-sky-700 font-semibold">
                        {formatNumberId(r.usageM3)} m³ ({r.meterStart}→{r.meterEnd})
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <div>
                      {r.status === 'paid' ? (
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>Lunas</span>
                        </div>
                      ) : r.status === 'pending_verification' ? (
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                          <Clock className="w-4 h-4 shrink-0" />
                          <span>Menunggu Verifikasi</span>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>Belum Bayar</span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {r.status !== 'paid' && (
                        <button
                          type="button"
                          onClick={() => onConfirmPayment(r)}
                          className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {r.status === 'pending_verification' ? 'Verifikasi' : 'Bayar'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenReceipt(r)}
                        className="min-h-[44px] px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                      >
                        Struk
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditReading(r)}
                        aria-label="Ubah catatan meter"
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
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
                    <th className="text-left px-5 py-3">Pelanggan</th>
                    <th className="text-left px-4 py-3">Wilayah</th>
                    <th className="text-right px-4 py-3">Meter Awal</th>
                    <th className="text-right px-4 py-3">Meter Akhir</th>
                    <th className="text-right px-4 py-3">Pemakaian</th>
                    <th className="text-right px-4 py-3">Total Tagihan</th>
                    <th className="text-left px-4 py-3">Status</th>
                    <th className="text-right px-5 py-3">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {paginatedReadings.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <div className="font-semibold text-slate-900">{r.customerName}</div>
                        <div className="text-xs font-mono text-slate-500">{r.customerCode}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        <div>{r.dusun}</div>
                        <div className="text-slate-500">{r.rtRw}</div>
                        {r.recordedByName && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            Catat: <span className="font-medium text-slate-700">{r.recordedByName}</span>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {formatNumberId(r.meterStart)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-900 font-medium">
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
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Lunas</span>
                          </div>
                        ) : r.status === 'pending_verification' ? (
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 whitespace-nowrap">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>Verifikasi</span>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>Belum Bayar</span>
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          {r.status !== 'paid' && (
                            <button
                              type="button"
                              onClick={() => onConfirmPayment(r)}
                              className="px-2.5 py-1 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                            >
                              {r.status === 'pending_verification' ? 'Verifikasi' : 'Bayar'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(r)}
                            title="Lihat & Cetak Kwitansi"
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditReading(r)}
                            title="Ubah Catatan Meter"
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {canDelete && (
                            confirmDeleteId === r.id ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteReading(r.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer whitespace-nowrap"
                              >
                                Ya, Hapus
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(r.id)}
                                title="Hapus Tagihan"
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <PaginationBar
              currentPage={safePage}
              totalItems={filteredReadings.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setCurrentPage(1);
              }}
              itemLabel="tagihan"
            />
          </>
        )}
      </div>
    </div>
  );
}
