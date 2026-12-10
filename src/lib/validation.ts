import type { BumdesSettings } from '../types';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'farihulrouf99@gmail.com';
export const STAFF_EMAIL_DOMAIN = 'staff.tirtadesa.app';
export const FIREBASE_AUTH_PROVIDERS_URL =
  'https://console.firebase.google.com/project/voltaic-nomad-vc43l/authentication/providers';
export const SEED_RECORDER_NAME = 'Ulul Fahmi';
export const DEFAULT_STAFF_ACCOUNTS = [
  {
    username: 'ululfahmi',
    displayName: 'Ulul Fahmi',
    password: String('1234567890'),
    role: 'admin' as const,
  },
  {
    username: 'reni',
    displayName: 'Reni',
    password: String('1234567890'),
    role: 'operator' as const,
  },
] as const;

export function normalizeStaffUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 32);
}

export function resolveStaffLoginEmail(usernameOrEmail: string): string {
  const trimmed = usernameOrEmail.trim().toLowerCase();
  if (trimmed.includes('@')) return trimmed;
  const cleanUser = normalizeStaffUsername(trimmed);
  return `${cleanUser}@${STAFF_EMAIL_DOMAIN}`;
}

export function isStaffSyntheticEmail(email: string | null | undefined): boolean {
  return Boolean(email && email.toLowerCase().endsWith(`@${STAFF_EMAIL_DOMAIN}`));
}

// Verbatim bounds synced with firebase-blueprint.json & firestore.rules
export const FIELD_LIMITS = {
  idMaxLength: 128,
  idPattern: /^[a-zA-Z0-9_-]+$/,
  customerCodeMin: 2,
  customerCodeMax: 24,
  customerCodePattern: /^[A-Z0-9-]+$/,
  fullNameMin: 2,
  fullNameMax: 80,
  dusunMin: 1,
  dusunMax: 60,
  rtRwMin: 1,
  rtRwMax: 20,
  phoneMax: 24,
  meterNumberMin: 1,
  meterNumberMax: 32,
  emailMax: 120,
  periodPattern: /^[0-9]{4}-[0-9]{2}$/,
  paymentNoteMax: 200,
  receiptNumberMax: 40,
  paidAtLabelMax: 40,
  bumdesNameMin: 2,
  bumdesNameMax: 100,
  villageNameMin: 2,
  villageNameMax: 100,
  paymentBankInfoMax: 200,
  treasurerNameMax: 80,
  contactPhoneMax: 30,
  maxMeter: 9999999,
  maxFee: 1000000,
};

export const DEFAULT_BUMDES_SETTINGS: Omit<BumdesSettings, 'createdByUid' | 'createdAt' | 'updatedAt'> = {
  bumdesName: 'BUMDes Tirta Karya',
  villageName: 'Desa Sukamaju',
  ratePerM3: 2500,
  tieredPricing: true,
  tier1MaxM3: 100,
  tier2MaxM3: 300,
  ratePerM3Tier2: 3500,
  ratePerM3Tier3: 5000,
  abonemenFee: 10000,
  dueDayOfMonth: 20,
  paymentBankInfo: 'BRI Unit Desa 3042-01-009821-53-4 a.n. BUMDes Tirta Karya / Loket Balai Desa',
  treasurerName: 'Siti Aminah',
  contactPhone: '0812-3456-7890',
};

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatNumberId(value: number): string {
  return new Intl.NumberFormat('id-ID').format(Math.round(value));
}

export function getCurrentPeriod(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function getPreviousPeriod(period: string): string {
  if (!FIELD_LIMITS.periodPattern.test(period)) {
    return getCurrentPeriod();
  }
  const [yStr, mStr] = period.split('-');
  let year = Number(yStr);
  let month = Number(mStr) - 1;
  if (month === 0) {
    month = 12;
    year -= 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

const BULAN_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatPeriodLabel(period: string): string {
  if (!FIELD_LIMITS.periodPattern.test(period)) return period;
  const [yStr, mStr] = period.split('-');
  const mIndex = Number(mStr) - 1;
  return `${BULAN_ID[mIndex] ?? mStr} ${yStr}`;
}

export function formatPeriodShort(period: string): string {
  if (!FIELD_LIMITS.periodPattern.test(period)) return period;
  const [yStr, mStr] = period.split('-');
  const mIndex = Number(mStr) - 1;
  const nama = BULAN_ID[mIndex] ?? mStr;
  return `${nama.slice(0, 3)} ${yStr.slice(2)}`;
}

export function sanitizeIdSegment(raw: string): string {
  return raw
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 60);
}

export function buildReadingId(customerId: string, period: string): string {
  return `${sanitizeIdSegment(customerId)}_${sanitizeIdSegment(period)}`.slice(0, FIELD_LIMITS.idMaxLength);
}

export function generateReceiptNumber(customerCode: string, period: string): string {
  const compactPeriod = period.replace('-', '');
  const rand = String(Math.floor(100 + Math.random() * 900));
  return `KW-${compactPeriod}-${customerCode}-${rand}`.slice(0, FIELD_LIMITS.receiptNumberMax);
}

export interface TariffTierConfig {
  tieredPricing?: boolean;
  tier1MaxM3?: number;
  tier2MaxM3?: number;
  ratePerM3Tier2?: number;
  ratePerM3Tier3?: number;
}

export interface TierBreakdownLine {
  tier: 1 | 2 | 3;
  label: string;
  rangeLabel: string;
  usageM3: number;
  ratePerM3: number;
  amount: number;
}

export function computeBillingAmounts(
  meterStart: number,
  meterEnd: number,
  ratePerM3: number,
  abonemenFee: number,
  tierConfig?: TariffTierConfig,
) {
  const cleanStart = Math.max(0, Math.min(FIELD_LIMITS.maxMeter, Math.round(meterStart)));
  const cleanEnd = Math.max(cleanStart, Math.min(FIELD_LIMITS.maxMeter, Math.round(meterEnd)));
  const cleanRate1 = Math.max(0, Math.min(FIELD_LIMITS.maxFee, Math.round(ratePerM3)));
  const cleanAbonemen = Math.max(0, Math.min(FIELD_LIMITS.maxFee, Math.round(abonemenFee)));
  const usageM3 = cleanEnd - cleanStart;

  if (tierConfig?.tieredPricing) {
    const cleanTier1Max = Math.max(
      1,
      Math.min(FIELD_LIMITS.maxMeter, Math.round(tierConfig.tier1MaxM3 ?? 100)),
    );
    const cleanTier2Max = Math.max(
      cleanTier1Max,
      Math.min(FIELD_LIMITS.maxMeter, Math.round(tierConfig.tier2MaxM3 ?? Math.max(cleanTier1Max, 300))),
    );
    const cleanRate2 = Math.max(
      0,
      Math.min(FIELD_LIMITS.maxFee, Math.round(tierConfig.ratePerM3Tier2 ?? cleanRate1)),
    );
    const cleanRate3 = Math.max(
      0,
      Math.min(FIELD_LIMITS.maxFee, Math.round(tierConfig.ratePerM3Tier3 ?? cleanRate2)),
    );

    const tier1UsageM3 = Math.min(usageM3, cleanTier1Max);
    const tier2Capacity = Math.max(0, cleanTier2Max - cleanTier1Max);
    const tier2UsageM3 = Math.min(Math.max(0, usageM3 - cleanTier1Max), tier2Capacity);
    const tier3UsageM3 = Math.max(0, usageM3 - cleanTier2Max);

    const usageAmount =
      tier1UsageM3 * cleanRate1 +
      tier2UsageM3 * cleanRate2 +
      tier3UsageM3 * cleanRate3;
    const totalAmount = usageAmount + cleanAbonemen;

    return {
      meterStart: cleanStart,
      meterEnd: cleanEnd,
      usageM3,
      ratePerM3: cleanRate1,
      tieredPricing: true,
      tier1MaxM3: cleanTier1Max,
      tier2MaxM3: cleanTier2Max,
      ratePerM3Tier2: cleanRate2,
      ratePerM3Tier3: cleanRate3,
      tier1UsageM3,
      tier2UsageM3,
      tier3UsageM3,
      abonemenFee: cleanAbonemen,
      usageAmount,
      totalAmount,
    };
  }

  const usageAmount = usageM3 * cleanRate1;
  const totalAmount = usageAmount + cleanAbonemen;
  return {
    meterStart: cleanStart,
    meterEnd: cleanEnd,
    usageM3,
    ratePerM3: cleanRate1,
    tieredPricing: false,
    tier1MaxM3: 0,
    tier2MaxM3: 0,
    ratePerM3Tier2: 0,
    ratePerM3Tier3: 0,
    tier1UsageM3: usageM3,
    tier2UsageM3: 0,
    tier3UsageM3: 0,
    abonemenFee: cleanAbonemen,
    usageAmount,
    totalAmount,
  };
}

export function getReadingTierLines(reading: {
  usageM3: number;
  ratePerM3: number;
  usageAmount: number;
  tieredPricing?: boolean;
  tier1MaxM3?: number;
  tier2MaxM3?: number;
  ratePerM3Tier2?: number;
  ratePerM3Tier3?: number;
  tier1UsageM3?: number;
  tier2UsageM3?: number;
  tier3UsageM3?: number;
}): TierBreakdownLine[] {
  if (!reading.tieredPricing) {
    return [
      {
        tier: 1,
        label: 'Pemakaian',
        rangeLabel: `${reading.usageM3} m³`,
        usageM3: reading.usageM3,
        ratePerM3: reading.ratePerM3,
        amount: reading.usageAmount,
      },
    ];
  }

  const t1Max = reading.tier1MaxM3 ?? 100;
  const t2Max = reading.tier2MaxM3 ?? t1Max;
  const t1 = reading.tier1UsageM3 ?? Math.min(reading.usageM3, t1Max);
  const t2 = reading.tier2UsageM3 ?? Math.min(Math.max(0, reading.usageM3 - t1Max), Math.max(0, t2Max - t1Max));
  const t3 = reading.tier3UsageM3 ?? Math.max(0, reading.usageM3 - t2Max);
  const r1 = reading.ratePerM3;
  const r2 = reading.ratePerM3Tier2 ?? r1;
  const r3 = reading.ratePerM3Tier3 ?? r2;

  const lines: TierBreakdownLine[] = [
    {
      tier: 1,
      label: `Blok 1 (1–${t1Max} m³)`,
      rangeLabel: `1–${t1Max} m³`,
      usageM3: t1,
      ratePerM3: r1,
      amount: t1 * r1,
    },
  ];
  if (t2 > 0 || t2Max > t1Max) {
    lines.push({
      tier: 2,
      label: `Blok 2 (${t1Max + 1}–${t2Max} m³)`,
      rangeLabel: `${t1Max + 1}–${t2Max} m³`,
      usageM3: t2,
      ratePerM3: r2,
      amount: t2 * r2,
    });
  }
  if (t3 > 0) {
    lines.push({
      tier: 3,
      label: `Blok 3 (> ${t2Max} m³)`,
      rangeLabel: `> ${t2Max} m³`,
      usageM3: t3,
      ratePerM3: r3,
      amount: t3 * r3,
    });
  }
  return lines;
}

export function buildWhatsAppSummaryText(
  reading: {
    customerCode: string;
    customerName: string;
    dusun: string;
    rtRw: string;
    period: string;
    meterStart: number;
    meterEnd: number;
    usageM3: number;
    ratePerM3: number;
    tieredPricing?: boolean;
    tier1MaxM3?: number;
    tier2MaxM3?: number;
    ratePerM3Tier2?: number;
    ratePerM3Tier3?: number;
    tier1UsageM3?: number;
    tier2UsageM3?: number;
    tier3UsageM3?: number;
    abonemenFee: number;
    usageAmount: number;
    totalAmount: number;
    status: string;
    receiptNumber: string;
    paidAtLabel: string;
    recordedByName?: string;
  },
  settings: Pick<BumdesSettings, 'bumdesName' | 'villageName' | 'dueDayOfMonth' | 'paymentBankInfo'>,
): string {
  const statusText =
    reading.status === 'paid'
      ? `LUNAS (${reading.receiptNumber || '-'} · ${reading.paidAtLabel || '-'})`
      : reading.status === 'pending_verification'
        ? 'MENUNGGU VERIFIKASI'
        : `BELUM BAYAR (Jatuh tempo tgl ${settings.dueDayOfMonth})`;

  const tierLines = getReadingTierLines(reading)
    .filter((line) => line.usageM3 > 0 || !reading.tieredPricing)
    .map((line) =>
      reading.tieredPricing
        ? `  • ${line.label}: ${line.usageM3} m³ × ${formatRupiah(line.ratePerM3)} = ${formatRupiah(line.amount)}`
        : `Biaya Pakai   : ${formatRupiah(line.amount)} (${formatRupiah(line.ratePerM3)}/m³)`,
    );

  return [
    `*${settings.bumdesName} — ${settings.villageName}*`,
    `Tagihan Air Bersih Periode ${formatPeriodLabel(reading.period)}`,
    `--------------------------------`,
    `No. Sambungan : ${reading.customerCode}`,
    `Nama Warga    : ${reading.customerName}`,
    `Alamat        : ${reading.dusun}, ${reading.rtRw}`,
    `Meter Awal    : ${reading.meterStart} m³`,
    `Meter Akhir   : ${reading.meterEnd} m³`,
    `Pemakaian     : ${reading.usageM3} m³`,
    ...(reading.tieredPricing
      ? [`Rincian Tarif : ${formatRupiah(reading.usageAmount)}`, ...tierLines]
      : tierLines),
    `Abonemen      : ${formatRupiah(reading.abonemenFee)}`,
    `*Total Tagihan: ${formatRupiah(reading.totalAmount)}*`,
    `Status        : ${statusText}`,
    reading.recordedByName ? `Petugas Catat : ${reading.recordedByName}` : '',
    reading.status !== 'paid' ? `Pembayaran    : ${settings.paymentBankInfo}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
