import { useState } from 'react';
import { AlertTriangle, Gauge, Pencil, Plus, QrCode, RotateCcw, Search, Trash2 } from 'lucide-react';
import type { Customer } from '../types';
import { formatNumberId, formatPeriodLabel } from '../lib/validation';
import { PaginationBar } from './PaginationBar';

interface CustomersSectionProps {
  customers: Customer[];
  onOpenAddCustomer: () => void;
  onEditCustomer: (customer: Customer) => void;
  onDeleteCustomer: (customerId: string) => Promise<void>;
  onRecordMeterForCustomer: (customerId: string) => void;
  onOpenQrLabels: (targetCustomers: Customer[]) => void;
  onResetAndSeedTenData?: () => Promise<void>;
  canDelete?: boolean;
  canResetData?: boolean;
}

export function CustomersSection({
  customers,
  onOpenAddCustomer,
  onEditCustomer,
  onDeleteCustomer,
  onRecordMeterForCustomer,
  onOpenQrLabels,
  onResetAndSeedTenData,
  canDelete = true,
  canResetData = false,
}: CustomersSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [dusunFilter, setDusunFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmResetSeed, setConfirmResetSeed] = useState(false);
  const [resettingSeed, setResettingSeed] = useState(false);
  const [resetFeedback, setResetFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const dusunOptions = Array.from(new Set(customers.map((c) => c.dusun))).sort((a, b) =>
    a.localeCompare(b, 'id'),
  );

  const filtered = customers
    .filter((c) => {
      if (dusunFilter !== 'all' && c.dusun !== dusunFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          c.fullName.toLowerCase().includes(q) ||
          c.customerCode.toLowerCase().includes(q) ||
          c.meterNumber.toLowerCase().includes(q) ||
          c.dusun.toLowerCase().includes(q)
        );
      }
      return true;
    })
    .sort((a, b) => a.customerCode.localeCompare(b.customerCode));

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedCustomers = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900">Data Pelanggan Air Warga</h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Daftar sambungan meteran warga desa dan tautan email untuk cek tagihan mandiri.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {canResetData && onResetAndSeedTenData && (
            <button
              type="button"
              onClick={() => {
                setResetFeedback(null);
                setConfirmResetSeed((prev) => !prev);
              }}
              className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-xl lg:rounded-lg hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reset &amp; Seed 10 Data</span>
            </button>
          )}
          {customers.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenQrLabels(filtered)}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-xl lg:rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <QrCode className="w-4 h-4 text-sky-700" />
              <span>Cetak Stiker QR</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenAddCustomer}
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-xl lg:rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Pelanggan</span>
          </button>
        </div>
      </div>

      {confirmResetSeed && canResetData && onResetAndSeedTenData && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl lg:rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">
                Hapus seluruh data pelanggan lama &amp; isi 10 data contoh baru?
              </div>
              <p className="text-amber-800 mt-0.5">
                Semua pelanggan dan tagihan saat ini akan dihapus lalu diganti dengan 10 pelanggan
                (TIRTA-001 s/d TIRTA-010) beserta transaksi 2 bulan lalu, bulan lalu, dan bulan ini.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={resettingSeed}
              onClick={() => setConfirmResetSeed(false)}
              className="min-h-[40px] px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-xl lg:rounded-lg hover:bg-slate-50 cursor-pointer disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={resettingSeed}
              onClick={async () => {
                setResettingSeed(true);
                setResetFeedback(null);
                try {
                  await onResetAndSeedTenData();
                  setConfirmResetSeed(false);
                  setResetFeedback({
                    type: 'success',
                    text: 'Data lama berhasil dihapus dan 10 pelanggan baru (beserta transaksi 2 bulan lalu) sudah dimuat.',
                  });
                } catch (err) {
                  setResetFeedback({
                    type: 'error',
                    text:
                      err instanceof Error
                        ? err.message
                        : 'Gagal menghapus dan mengisi data pelanggan.',
                  });
                } finally {
                  setResettingSeed(false);
                }
              }}
              className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded-xl lg:rounded-lg cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {resettingSeed ? 'Memproses...' : 'Ya, Hapus & Seed 10 Data'}
            </button>
          </div>
        </div>
      )}

      {resetFeedback && (
        <div
          className={`p-3.5 rounded-xl text-xs font-medium ${
            resetFeedback.type === 'success'
              ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
              : 'bg-red-50 border border-red-200 text-red-700'
          }`}
        >
          {resetFeedback.text}
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl lg:rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-600 tabular-nums">
            Menampilkan <span className="font-semibold text-slate-900">{filtered.length}</span>{' '}
            dari {customers.length} sambungan air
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
                placeholder="Cari warga, kode, no meter..."
                className="w-full sm:w-64 min-h-[44px] pl-9 pr-3 py-2 text-base sm:text-xs border border-slate-300 rounded-xl lg:rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
              />
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-900">Belum ada pelanggan yang cocok</p>
            <p className="text-xs text-slate-500 mt-1 mb-4">
              Tambahkan pelanggan warga desa untuk mulai mencatat meteran air bulanan.
            </p>
            <button
              type="button"
              onClick={onOpenAddCustomer}
              className="px-4 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-lg cursor-pointer"
            >
              Tambah Pelanggan
            </button>
          </div>
        ) : (
          <>
            {/* Mobile Customer Card List */}
            <div className="md:hidden divide-y divide-slate-200">
              {paginatedCustomers.map((c) => (
                <div key={c.id} className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-mono text-slate-500">
                        {c.customerCode} · {c.meterNumber}
                      </div>
                      <div className="text-sm font-semibold text-slate-900 truncate mt-0.5">
                        {c.fullName}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        {c.dusun}, {c.rtRw}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-sm font-mono tabular-nums font-bold text-slate-900">
                        {formatNumberId(c.lastMeterReading)} m³
                      </div>
                      <div
                        className={`text-xs font-semibold mt-0.5 ${
                          c.status === 'active' ? 'text-emerald-700' : 'text-slate-500'
                        }`}
                      >
                        {c.status === 'active' ? 'Aktif' : 'Nonaktif'}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onRecordMeterForCustomer(c.id)}
                      className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-sky-700 hover:bg-sky-800 rounded-xl transition-colors cursor-pointer"
                    >
                      <Gauge className="w-4 h-4" />
                      <span>Catat Meter</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenQrLabels([c])}
                      aria-label="Stiker QR Meteran"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-xl transition-colors cursor-pointer"
                    >
                      <QrCode className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onEditCustomer(c)}
                      aria-label="Ubah Pelanggan"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-600">
                    <th className="text-left px-5 py-3">Kode & Warga</th>
                    <th className="text-left px-4 py-3">Alamat Dusun</th>
                    <th className="text-left px-4 py-3">No. Meteran</th>
                    <th className="text-right px-4 py-3">Meter Terakhir</th>
                    <th className="text-left px-4 py-3">Akun Warga / Status</th>
                    <th className="text-right px-5 py-3">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {paginatedCustomers.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <div className="font-semibold text-slate-900">{c.fullName}</div>
                        <div className="text-xs font-mono text-slate-500">
                          {c.customerCode}
                          {c.phone ? ` · ${c.phone}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        <div>{c.dusun}</div>
                        <div className="text-slate-500">{c.rtRw}</div>
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-slate-700">{c.meterNumber}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="font-mono tabular-nums font-semibold text-slate-900">
                          {formatNumberId(c.lastMeterReading)} m³
                        </div>
                        <div className="text-xs text-slate-500">
                          {c.lastPeriod ? formatPeriodLabel(c.lastPeriod) : 'Meter Awal'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div
                          className={`font-semibold ${
                            c.status === 'active' ? 'text-emerald-700' : 'text-slate-500'
                          }`}
                        >
                          {c.status === 'active' ? 'Aktif' : 'Nonaktif'}
                        </div>
                        <div className="text-slate-500 truncate max-w-[180px]">
                          {c.linkedEmail || 'Belum ditautkan email'}
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => onRecordMeterForCustomer(c.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-sky-700 bg-sky-50 hover:bg-sky-100 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Gauge className="w-3.5 h-3.5" />
                            <span>Catat Meter</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenQrLabels([c])}
                            title="Stiker QR Meteran"
                            className="p-1.5 text-slate-600 hover:text-sky-700 hover:bg-sky-50 rounded-md transition-colors cursor-pointer"
                          >
                            <QrCode className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditCustomer(c)}
                            title="Ubah Pelanggan"
                            className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          {canDelete && (
                            confirmDeleteId === c.id ? (
                              <button
                                type="button"
                                onClick={async () => {
                                  await onDeleteCustomer(c.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="px-2 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer whitespace-nowrap"
                              >
                                Ya, Hapus
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(c.id)}
                                title="Hapus Pelanggan"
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
              totalItems={filtered.length}
              pageSize={pageSize}
              onPageChange={setCurrentPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setCurrentPage(1);
              }}
              itemLabel="pelanggan"
            />
          </>
        )}
      </div>
    </div>
  );
}
