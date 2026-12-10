import type { BumdesSettings, WaterReading } from '../types';
import { formatPeriodLabel, formatRupiah, getReadingTierLines } from './validation';

const METHOD_SHORT: Record<string, string> = {
  cash: 'Tunai',
  transfer: 'Transfer',
  qris: 'QRIS',
  '': '-',
};

function asciiSafe(input: string): string {
  return input
    .replace(/m³/g, 'm3')
    .replace(/[–—]/g, '-')
    .replace(/→/g, '->')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function padRow(left: string, right: string, cols: number): string {
  const cleanLeft = asciiSafe(left);
  const cleanRight = asciiSafe(right);
  const gap = cols - cleanLeft.length - cleanRight.length;
  if (gap >= 1) {
    return `${cleanLeft}${' '.repeat(gap)}${cleanRight}`;
  }
  const maxLeft = Math.max(4, cols - cleanRight.length - 1);
  return `${cleanLeft.slice(0, maxLeft)} ${cleanRight}`;
}

export function buildThermalLines(
  reading: WaterReading,
  settings: BumdesSettings,
  cols = 32,
): { header: string[]; body: string[]; totalLine: string; footer: string[] } {
  const divider = '-'.repeat(cols);
  const receiptNo =
    reading.receiptNumber || `TAG-${reading.period.replace('-', '')}-${reading.customerCode}`;
  const statusText =
    reading.status === 'paid'
      ? 'LUNAS'
      : reading.status === 'pending_verification'
        ? 'MENUNGGU VERIFIKASI'
        : 'BELUM BAYAR';

  const header = [
    asciiSafe(settings.bumdesName.toUpperCase()).slice(0, cols),
    asciiSafe(settings.villageName).slice(0, cols),
    divider,
  ];

  const tierLines = getReadingTierLines(reading).filter(
    (line) => line.usageM3 > 0 || !reading.tieredPricing,
  );

  const usageCostRows = reading.tieredPricing
    ? tierLines.map((line) =>
        padRow(
          `T${line.tier} ${line.usageM3}m3x${formatRupiah(line.ratePerM3).replace('Rp', '').trim()}`,
          formatRupiah(line.amount),
          cols,
        ),
      )
    : [
        padRow(
          `Pakai x${formatRupiah(reading.ratePerM3).replace('Rp', '').trim()}`,
          formatRupiah(reading.usageAmount),
          cols,
        ),
      ];

  const body = [
    padRow('No. Struk', receiptNo.slice(-16), cols),
    padRow('Periode', formatPeriodLabel(reading.period), cols),
    padRow('Kode', reading.customerCode, cols),
    `Nama : ${asciiSafe(reading.customerName)}`.slice(0, cols),
    `Almt : ${asciiSafe(`${reading.dusun} ${reading.rtRw}`)}`.slice(0, cols),
    divider,
    padRow('Meter Awal', `${reading.meterStart} m3`, cols),
    padRow('Meter Akhir', `${reading.meterEnd} m3`, cols),
    padRow('Pemakaian', `${reading.usageM3} m3`, cols),
    ...usageCostRows,
    padRow('Abonemen', formatRupiah(reading.abonemenFee), cols),
    divider,
  ];

  const totalLine = padRow('TOTAL', formatRupiah(reading.totalAmount), cols);

  const footer = [
    divider,
    padRow('Status', statusText, cols),
    padRow('Bayar', METHOD_SHORT[reading.paymentMethod] || '-', cols),
    ...(reading.paidAtLabel ? [padRow('Tanggal', reading.paidAtLabel, cols)] : []),
    padRow('Pencatat', (reading.recordedByName || 'Petugas').slice(0, 18), cols),
    ...(reading.paymentNote
      ? [`Ket: ${asciiSafe(reading.paymentNote)}`.slice(0, cols)]
      : []),
    divider,
    'Terima kasih atas pembayarannya',
    settings.contactPhone ? `Info WA: ${asciiSafe(settings.contactPhone)}` : '',
  ].filter(Boolean);

  return { header, body, totalLine, footer };
}

export function buildThermalPlainText(
  reading: WaterReading,
  settings: BumdesSettings,
  cols = 32,
): string {
  const { header, body, totalLine, footer } = buildThermalLines(reading, settings, cols);
  return [...header, ...body, totalLine, ...footer].join('\n');
}

export function buildEscPosBytes(
  reading: WaterReading,
  settings: BumdesSettings,
  cols = 32,
): Uint8Array {
  const { header, body, totalLine, footer } = buildThermalLines(reading, settings, cols);
  const chunks: number[] = [];

  const pushText = (line: string) => {
    for (let i = 0; i < line.length; i++) {
      chunks.push(line.charCodeAt(i) & 0x7f);
    }
    chunks.push(0x0a);
  };

  // ESC @ (initialize)
  chunks.push(0x1b, 0x40);
  // Center + Bold for header
  chunks.push(0x1b, 0x61, 0x01);
  chunks.push(0x1b, 0x45, 0x01);
  pushText(header[0]);
  chunks.push(0x1b, 0x45, 0x00);
  pushText(header[1]);
  chunks.push(0x1b, 0x61, 0x00);
  pushText(header[2]);

  for (const line of body) {
    pushText(line);
  }

  // Bold + double-height for Total
  chunks.push(0x1b, 0x45, 0x01);
  chunks.push(0x1d, 0x21, 0x01);
  pushText(totalLine);
  chunks.push(0x1d, 0x21, 0x00);
  chunks.push(0x1b, 0x45, 0x00);

  for (const line of footer) {
    if (line.startsWith('Terima kasih') || line.startsWith('Info WA')) {
      chunks.push(0x1b, 0x61, 0x01);
      pushText(line);
      chunks.push(0x1b, 0x61, 0x00);
    } else {
      pushText(line);
    }
  }

  // Feed 3 lines + partial cut
  chunks.push(0x0a, 0x0a, 0x0a);
  chunks.push(0x1d, 0x56, 0x42, 0x00);

  return new Uint8Array(chunks);
}

interface BleCharacteristicLike {
  properties: {
    write: boolean;
    writeWithoutResponse: boolean;
  };
  writeValue(value: BufferSource): Promise<void>;
  writeValueWithoutResponse?(value: BufferSource): Promise<void>;
}

interface BleServiceLike {
  getCharacteristics(): Promise<BleCharacteristicLike[]>;
}

interface BleServerLike {
  connect(): Promise<{ getPrimaryServices(): Promise<BleServiceLike[]> }>;
}

interface BleDeviceLike {
  gatt?: BleServerLike;
}

interface NavigatorWithBluetooth {
  bluetooth?: {
    requestDevice(options: {
      acceptAllDevices?: boolean;
      optionalServices?: string[];
    }): Promise<BleDeviceLike>;
  };
}

const PRINTER_OPTIONAL_SERVICES = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
];

export function isWebBluetoothSupported(): boolean {
  const nav = navigator as unknown as NavigatorWithBluetooth;
  return Boolean(nav.bluetooth && typeof nav.bluetooth.requestDevice === 'function');
}

export async function printViaBluetoothThermal(
  reading: WaterReading,
  settings: BumdesSettings,
  paperWidth: '58mm' | '80mm',
): Promise<void> {
  const nav = navigator as unknown as NavigatorWithBluetooth;
  if (!nav.bluetooth) {
    throw new Error(
      'Browser perangkat ini belum mendukung Web Bluetooth. Gunakan tombol "Cetak Thermal" atau "Salin Struk Thermal" untuk mencetak via aplikasi print Bluetooth (mis. RawBT).',
    );
  }

  const device = await nav.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: PRINTER_OPTIONAL_SERVICES,
  });

  if (!device.gatt) {
    throw new Error('Perangkat Bluetooth yang dipilih tidak mendukung koneksi GATT.');
  }

  const server = await device.gatt.connect();
  const services = await server.getPrimaryServices();

  let targetChar: BleCharacteristicLike | null = null;
  for (const service of services) {
    const chars = await service.getCharacteristics();
    for (const ch of chars) {
      if (ch.properties.write || ch.properties.writeWithoutResponse) {
        targetChar = ch;
        break;
      }
    }
    if (targetChar) break;
  }

  if (!targetChar) {
    throw new Error(
      'Karakteristik cetak tidak ditemukan. Printer Bluetooth tipe Classic SPP membutuhkan tombol "Cetak Thermal" atau aplikasi RawBT.',
    );
  }

  const cols = paperWidth === '80mm' ? 42 : 32;
  const payload = buildEscPosBytes(reading, settings, cols);

  const chunkSize = 20;
  for (let offset = 0; offset < payload.length; offset += chunkSize) {
    const slice = payload.slice(offset, offset + chunkSize);
    if (targetChar.properties.writeWithoutResponse && targetChar.writeValueWithoutResponse) {
      await targetChar.writeValueWithoutResponse(slice);
    } else {
      await targetChar.writeValue(slice);
    }
  }
}
