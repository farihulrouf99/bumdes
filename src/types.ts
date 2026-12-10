import type { Timestamp } from 'firebase/firestore';

export type CustomerStatus = 'active' | 'inactive';
export type ReadingStatus = 'unpaid' | 'pending_verification' | 'paid';
export type PaymentMethod = '' | 'cash' | 'transfer' | 'qris';

export interface BumdesSettings {
  id?: string;
  bumdesName: string;
  villageName: string;
  ratePerM3: number;
  tieredPricing?: boolean;
  tier1MaxM3?: number;
  tier2MaxM3?: number;
  ratePerM3Tier2?: number;
  ratePerM3Tier3?: number;
  abonemenFee: number;
  dueDayOfMonth: number;
  paymentBankInfo: string;
  treasurerName: string;
  contactPhone: string;
  createdByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Customer {
  id: string;
  customerCode: string;
  fullName: string;
  dusun: string;
  rtRw: string;
  phone: string;
  meterNumber: string;
  initialMeter: number;
  lastMeterReading: number;
  lastPeriod: string;
  status: CustomerStatus;
  linkedEmail: string;
  linkedUid: string;
  createdByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface WaterReading {
  id: string;
  customerId: string;
  customerCode: string;
  customerName: string;
  dusun: string;
  rtRw: string;
  linkedEmail: string;
  linkedUid: string;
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
  status: ReadingStatus;
  paymentMethod: PaymentMethod;
  paymentNote: string;
  receiptNumber: string;
  paidAtLabel: string;
  recordedByUid: string;
  recordedByName?: string;
  createdByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AdminUser {
  id: string;
  email: string;
  displayName: string;
  username?: string;
  role: 'admin' | 'operator';
  createdByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type AdminTab =
  | 'overview'
  | 'readings'
  | 'customers'
  | 'resident_preview'
  | 'settings'
  | 'profile';
