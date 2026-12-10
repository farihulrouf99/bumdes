import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  createStaffAuthUser,
  db,
  handleFirestoreError,
  OperationType,
  recoverOrCreateStaffAuthUser,
  updateCurrentUserDisplayName,
} from '../firebase';
import type {
  AdminUser,
  BumdesSettings,
  Customer,
  PaymentMethod,
  ReadingStatus,
  WaterReading,
} from '../types';
import {
  buildReadingId,
  computeBillingAmounts,
  DEFAULT_BUMDES_SETTINGS,
  DEFAULT_STAFF_ACCOUNTS,
  FIELD_LIMITS,
  generateReceiptNumber,
  getCurrentPeriod,
  getPreviousPeriod,
  normalizeStaffUsername,
  resolveStaffLoginEmail,
  sanitizeIdSegment,
  SEED_RECORDER_NAME,
} from './validation';

export async function fetchBumdesSettings(): Promise<BumdesSettings | null> {
  const path = 'settings/bumdes';
  try {
    const snap = await getDoc(doc(db, 'settings', 'bumdes'));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as BumdesSettings) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAdminRecord(uid: string): Promise<AdminUser | null> {
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<AdminUser, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function checkIsAdminRecord(uid: string): Promise<boolean> {
  const record = await fetchAdminRecord(uid);
  return record !== null;
}

export async function saveBumdesSettings(
  uid: string,
  payload: Omit<BumdesSettings, 'id' | 'createdByUid' | 'createdAt' | 'updatedAt'>,
  isExisting: boolean,
): Promise<void> {
  const path = 'settings/bumdes';
  const ref = doc(db, 'settings', 'bumdes');

  const cleanTier1Max = Math.max(
    1,
    Math.min(FIELD_LIMITS.maxMeter, Math.round(payload.tier1MaxM3 ?? 100)),
  );
  const cleanTier2Max = Math.max(
    cleanTier1Max,
    Math.min(FIELD_LIMITS.maxMeter, Math.round(payload.tier2MaxM3 ?? Math.max(cleanTier1Max, 300))),
  );
  const cleanRate1 = Math.max(0, Math.min(FIELD_LIMITS.maxFee, Math.round(payload.ratePerM3)));

  const sanitized = {
    bumdesName: payload.bumdesName.trim().slice(0, FIELD_LIMITS.bumdesNameMax),
    villageName: payload.villageName.trim().slice(0, FIELD_LIMITS.villageNameMax),
    ratePerM3: cleanRate1,
    tieredPricing: true,
    tier1MaxM3: cleanTier1Max,
    tier2MaxM3: cleanTier2Max,
    ratePerM3Tier2: Math.max(
      0,
      Math.min(FIELD_LIMITS.maxFee, Math.round(payload.ratePerM3Tier2 ?? cleanRate1)),
    ),
    ratePerM3Tier3: Math.max(
      0,
      Math.min(FIELD_LIMITS.maxFee, Math.round(payload.ratePerM3Tier3 ?? cleanRate1)),
    ),
    abonemenFee: Math.max(0, Math.min(FIELD_LIMITS.maxFee, Math.round(payload.abonemenFee))),
    dueDayOfMonth: Math.max(1, Math.min(28, Math.round(payload.dueDayOfMonth))),
    paymentBankInfo: payload.paymentBankInfo.trim().slice(0, FIELD_LIMITS.paymentBankInfoMax),
    treasurerName: payload.treasurerName.trim().slice(0, FIELD_LIMITS.treasurerNameMax),
    contactPhone: payload.contactPhone.trim().slice(0, FIELD_LIMITS.contactPhoneMax),
  };

  try {
    if (!isExisting) {
      await setDoc(ref, {
        ...sanitized,
        createdByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...sanitized,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveCustomer(
  uid: string,
  input: {
    id?: string;
    customerCode: string;
    fullName: string;
    dusun: string;
    rtRw: string;
    phone: string;
    meterNumber: string;
    initialMeter: number;
    lastMeterReading: number;
    lastPeriod: string;
    status: 'active' | 'inactive';
    linkedEmail: string;
    linkedUid: string;
  },
): Promise<string> {
  const normalizedCode = input.customerCode
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '-')
    .slice(0, FIELD_LIMITS.customerCodeMax);

  const customerId = input.id
    ? sanitizeIdSegment(input.id)
    : sanitizeIdSegment(`cust_${normalizedCode}_${Date.now().toString(36)}`);

  const path = `customers/${customerId}`;
  const cleanInitial = Math.max(0, Math.min(FIELD_LIMITS.maxMeter, Math.round(input.initialMeter)));
  const cleanLast = Math.max(
    cleanInitial,
    Math.min(FIELD_LIMITS.maxMeter, Math.round(input.lastMeterReading)),
  );

  const commonFields = {
    customerCode: normalizedCode,
    fullName: input.fullName.trim().slice(0, FIELD_LIMITS.fullNameMax),
    dusun: input.dusun.trim().slice(0, FIELD_LIMITS.dusunMax),
    rtRw: input.rtRw.trim().slice(0, FIELD_LIMITS.rtRwMax),
    phone: input.phone.trim().slice(0, FIELD_LIMITS.phoneMax),
    meterNumber: input.meterNumber.trim().slice(0, FIELD_LIMITS.meterNumberMax),
    initialMeter: cleanInitial,
    lastMeterReading: cleanLast,
    lastPeriod: input.lastPeriod.trim().slice(0, 7),
    status: input.status,
    linkedEmail: input.linkedEmail.trim().toLowerCase().slice(0, FIELD_LIMITS.emailMax),
    linkedUid: input.linkedUid.trim().slice(0, FIELD_LIMITS.idMaxLength),
    updatedAt: serverTimestamp(),
  };

  try {
    if (!input.id) {
      await setDoc(doc(db, 'customers', customerId), {
        ...commonFields,
        createdByUid: uid,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'customers', customerId), commonFields);
    }
    return customerId;
  } catch (error) {
    handleFirestoreError(error, input.id ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function removeCustomer(customerId: string): Promise<void> {
  const path = `customers/${customerId}`;
  try {
    await deleteDoc(doc(db, 'customers', customerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveWaterReading(
  uid: string,
  recorderName: string,
  input: {
    existingReadingId?: string;
    customer: Customer;
    period: string;
    meterStart: number;
    meterEnd: number;
    ratePerM3: number;
    tieredPricing?: boolean;
    tier1MaxM3?: number;
    tier2MaxM3?: number;
    ratePerM3Tier2?: number;
    ratePerM3Tier3?: number;
    abonemenFee: number;
    status: ReadingStatus;
    paymentMethod: PaymentMethod;
    paymentNote: string;
    receiptNumber?: string;
    paidAtLabel?: string;
  },
): Promise<void> {
  const readingId = input.existingReadingId || buildReadingId(input.customer.id, input.period);
  const path = `readings/${readingId}`;
  const billing = computeBillingAmounts(
    input.meterStart,
    input.meterEnd,
    input.ratePerM3,
    input.abonemenFee,
    {
      tieredPricing: input.tieredPricing,
      tier1MaxM3: input.tier1MaxM3,
      tier2MaxM3: input.tier2MaxM3,
      ratePerM3Tier2: input.ratePerM3Tier2,
      ratePerM3Tier3: input.ratePerM3Tier3,
    },
  );

  const isPaid = input.status === 'paid';
  const receiptNumber = isPaid
    ? (input.receiptNumber || generateReceiptNumber(input.customer.customerCode, input.period)).slice(
        0,
        FIELD_LIMITS.receiptNumberMax,
      )
    : '';
  const paidAtLabel = isPaid
    ? (
        input.paidAtLabel ||
        new Date().toLocaleDateString('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
        })
      ).slice(0, FIELD_LIMITS.paidAtLabelMax)
    : '';

  const cleanRecorderName = (recorderName.trim() || 'Petugas BUMDes').slice(
    0,
    FIELD_LIMITS.fullNameMax,
  );

  const basePayload = {
    customerId: input.customer.id,
    customerCode: input.customer.customerCode,
    customerName: input.customer.fullName,
    dusun: input.customer.dusun,
    rtRw: input.customer.rtRw,
    linkedEmail: input.customer.linkedEmail,
    linkedUid: input.customer.linkedUid,
    period: input.period,
    ...billing,
    status: input.status,
    paymentMethod: input.status === 'unpaid' ? '' : input.paymentMethod || 'cash',
    paymentNote: input.paymentNote.trim().slice(0, FIELD_LIMITS.paymentNoteMax),
    receiptNumber,
    paidAtLabel,
    recordedByUid: uid,
    recordedByName: cleanRecorderName,
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    const readingRef = doc(db, 'readings', readingId);

    if (!input.existingReadingId) {
      batch.set(readingRef, {
        ...basePayload,
        createdByUid: uid,
        createdAt: serverTimestamp(),
      });
    } else {
      batch.update(readingRef, basePayload);
    }

    // Update customer's latest meter reading if this period is >= customer's lastPeriod
    if (!input.customer.lastPeriod || input.period >= input.customer.lastPeriod) {
      batch.update(doc(db, 'customers', input.customer.id), {
        lastMeterReading: billing.meterEnd,
        lastPeriod: input.period,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      input.existingReadingId ? OperationType.UPDATE : OperationType.CREATE,
      path,
    );
  }
}

export async function adminConfirmPayment(
  uid: string,
  recorderName: string,
  reading: WaterReading,
  paymentMethod: 'cash' | 'transfer' | 'qris',
  paymentNote: string,
): Promise<void> {
  const path = `readings/${reading.id}`;
  const receiptNumber =
    reading.receiptNumber || generateReceiptNumber(reading.customerCode, reading.period);
  const paidAtLabel = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const cleanRecorderName = (recorderName.trim() || 'Petugas BUMDes').slice(
    0,
    FIELD_LIMITS.fullNameMax,
  );

  try {
    await updateDoc(doc(db, 'readings', reading.id), {
      status: 'paid',
      paymentMethod,
      paymentNote: paymentNote.trim().slice(0, FIELD_LIMITS.paymentNoteMax),
      receiptNumber: receiptNumber.slice(0, FIELD_LIMITS.receiptNumberMax),
      paidAtLabel: paidAtLabel.slice(0, FIELD_LIMITS.paidAtLabelMax),
      recordedByUid: uid,
      recordedByName: cleanRecorderName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function residentSubmitPaymentConfirmation(
  reading: WaterReading,
  paymentMethod: 'transfer' | 'qris' | 'cash',
  paymentNote: string,
): Promise<void> {
  const path = `readings/${reading.id}`;
  try {
    await updateDoc(doc(db, 'readings', reading.id), {
      status: 'pending_verification',
      paymentMethod,
      paymentNote: paymentNote.trim().slice(0, FIELD_LIMITS.paymentNoteMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteWaterReading(readingId: string): Promise<void> {
  const path = `readings/${readingId}`;
  try {
    await deleteDoc(doc(db, 'readings', readingId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function addOperatorAdmin(
  creatorUid: string,
  targetUid: string,
  email: string,
  displayName: string,
  role: 'admin' | 'operator',
  username = '',
): Promise<void> {
  const cleanTargetUid = sanitizeIdSegment(targetUid);
  const path = `admins/${cleanTargetUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanTargetUid), {
      email: email.trim().toLowerCase().slice(0, FIELD_LIMITS.emailMax),
      displayName: displayName.trim().slice(0, FIELD_LIMITS.fullNameMax),
      username: normalizeStaffUsername(username),
      role,
      createdByUid: creatorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createStaffOperatorUser(
  creatorUid: string,
  payload: {
    username: string;
    password: string;
    displayName: string;
    role: 'admin' | 'operator';
  },
): Promise<void> {
  const cleanUsername = normalizeStaffUsername(payload.username);
  if (cleanUsername.length < 3) {
    throw new Error('Username minimal 3 karakter (huruf kecil, angka, titik, atau garis bawah).');
  }
  if (payload.password.length < 6) {
    throw new Error('Password minimal 6 karakter.');
  }
  const cleanName = payload.displayName.trim().slice(0, FIELD_LIMITS.fullNameMax);
  if (cleanName.length < 2) {
    throw new Error('Nama lengkap petugas minimal 2 karakter.');
  }

  const staffEmail = resolveStaffLoginEmail(cleanUsername);
  const newUid = await createStaffAuthUser(staffEmail, payload.password, cleanName);

  await addOperatorAdmin(creatorUid, newUid, staffEmail, cleanName, payload.role, cleanUsername);
}

export async function removeOperatorAdmin(targetUid: string): Promise<void> {
  const path = `admins/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'admins', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAdminsList(): Promise<AdminUser[]> {
  const path = 'admins';
  try {
    const snap = await getDocs(collection(db, 'admins'));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminUser, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function ensureDefaultStaffAccounts(
  creatorUid: string,
  existingAdmins: AdminUser[],
): Promise<{ createdOrUpdated: boolean; admins: AdminUser[] }> {
  let changed = false;

  for (const account of DEFAULT_STAFF_ACCOUNTS) {
    const staffEmail = resolveStaffLoginEmail(account.username);
    const matched = existingAdmins.find(
      (a) =>
        a.username?.toLowerCase() === account.username ||
        a.email.toLowerCase() === staffEmail,
    );

    if (matched) {
      if (
        matched.role !== account.role ||
        matched.username !== account.username
      ) {
        await updateDoc(doc(db, 'admins', matched.id), {
          email: staffEmail,
          displayName: matched.displayName || account.displayName,
          username: account.username,
          role: account.role,
          updatedAt: serverTimestamp(),
        });
        changed = true;
      }
      continue;
    }

    const uid = await recoverOrCreateStaffAuthUser(
      staffEmail,
      account.password,
      account.displayName,
    );
    const existingByUid = existingAdmins.find((a) => a.id === uid);
    if (existingByUid) {
      await updateDoc(doc(db, 'admins', uid), {
        email: staffEmail,
        displayName: existingByUid.displayName || account.displayName,
        username: account.username,
        role: account.role,
        updatedAt: serverTimestamp(),
      });
    } else {
      await addOperatorAdmin(
        creatorUid,
        uid,
        staffEmail,
        account.displayName,
        account.role,
        account.username,
      );
    }
    changed = true;
  }

  for (const legacy of existingAdmins) {
    if (legacy.username?.toLowerCase() === 'ululfahmu') {
      await deleteDoc(doc(db, 'admins', legacy.id)).catch(() => {});
      changed = true;
    }
  }

  const latestAdmins = changed ? await fetchAdminsList() : existingAdmins;
  return { createdOrUpdated: changed, admins: latestAdmins };
}

export async function updateOwnStaffProfile(
  uid: string,
  displayName: string,
  hasAdminDoc: boolean,
): Promise<AdminUser | null> {
  const cleanName = displayName.trim().slice(0, FIELD_LIMITS.fullNameMax);
  if (cleanName.length < 2) {
    throw new Error('Nama lengkap minimal 2 karakter.');
  }

  await updateCurrentUserDisplayName(cleanName);

  if (hasAdminDoc) {
    const path = `admins/${uid}`;
    try {
      await updateDoc(doc(db, 'admins', uid), {
        displayName: cleanName,
        updatedAt: serverTimestamp(),
      });
      return await fetchAdminRecord(uid);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }
  return null;
}

export async function clearAllCustomersAndReadings(): Promise<{
  deletedCustomers: number;
  deletedReadings: number;
}> {
  try {
    const [readingSnap, customerSnap] = await Promise.all([
      getDocs(collection(db, 'readings')),
      getDocs(collection(db, 'customers')),
    ]);

    const refsToDelete = [...readingSnap.docs.map((d) => d.ref), ...customerSnap.docs.map((d) => d.ref)];
    const chunkSize = 400;
    for (let i = 0; i < refsToDelete.length; i += chunkSize) {
      const batch = writeBatch(db);
      for (const ref of refsToDelete.slice(i, i + chunkSize)) {
        batch.delete(ref);
      }
      await batch.commit();
    }

    return {
      deletedCustomers: customerSnap.size,
      deletedReadings: readingSnap.size,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'clear_customers_readings');
  }
}

/**
 * Explicit user-triggered demo seeding: 10 customers + 30 readings
 * spanning 2 months ago, 1 month ago, and current month.
 */
export async function seedSampleVillageData(
  uid: string,
  userEmail: string,
  recorderName = SEED_RECORDER_NAME,
  activeSettings?: BumdesSettings,
  preserveExistingSettings = false,
): Promise<void> {
  const currentPeriod = getCurrentPeriod();
  const prevPeriod = getPreviousPeriod(currentPeriod);
  const twoMonthsAgoPeriod = getPreviousPeriod(prevPeriod);
  const cleanEmail = userEmail.trim().toLowerCase().slice(0, FIELD_LIMITS.emailMax);
  const cleanRecorderName = (recorderName.trim() || SEED_RECORDER_NAME).slice(
    0,
    FIELD_LIMITS.fullNameMax,
  );

  const rawSettings = activeSettings || {
    ...DEFAULT_BUMDES_SETTINGS,
    createdByUid: uid,
  };
  const rate1 = rawSettings.ratePerM3;
  const abonemen = rawSettings.abonemenFee;
  const tier1Max = Math.max(1, rawSettings.tier1MaxM3 || DEFAULT_BUMDES_SETTINGS.tier1MaxM3 || 100);
  const tier2Max = Math.max(
    tier1Max,
    rawSettings.tier2MaxM3 || DEFAULT_BUMDES_SETTINGS.tier2MaxM3 || 300,
  );
  const effectiveSettings = {
    ...rawSettings,
    tieredPricing: true,
    tier1MaxM3: tier1Max,
    tier2MaxM3: tier2Max,
    ratePerM3Tier2: rawSettings.tieredPricing
      ? (rawSettings.ratePerM3Tier2 ?? rate1)
      : rate1 + 1000,
    ratePerM3Tier3: rawSettings.tieredPricing
      ? (rawSettings.ratePerM3Tier3 ?? rate1)
      : rate1 + 2500,
  };

  const baseCustomers = [
    {
      id: 'cust_TIRTA_001',
      customerCode: 'TIRTA-001',
      fullName: 'Bapak Budi Santoso',
      dusun: 'Dusun Krajan',
      rtRw: 'RT 01 / RW 01',
      phone: '0813-2201-1101',
      meterNumber: 'MTR-2024-001',
      initialMeter: 100,
      usages: [18, 22, 20],
      linkedEmail: cleanEmail,
      linkedUid: uid,
      currStatus: 'unpaid' as const,
      currMethod: '' as const,
      currNote: '',
    },
    {
      id: 'cust_TIRTA_002',
      customerCode: 'TIRTA-002',
      fullName: 'Ibu Sri Wahyuni',
      dusun: 'Dusun Krajan',
      rtRw: 'RT 02 / RW 01',
      phone: '0852-9104-4412',
      meterNumber: 'MTR-2024-002',
      initialMeter: 75,
      usages: [14, 16, 17],
      linkedEmail: '',
      linkedUid: '',
      currStatus: 'paid' as const,
      currMethod: 'cash' as const,
      currNote: 'Dibayar tunai di Loket BUMDes',
    },
    {
      id: 'cust_TIRTA_003',
      customerCode: 'TIRTA-003',
      fullName: 'Bapak Ahmad Fauzi',
      dusun: 'Dusun Sumber',
      rtRw: 'RT 01 / RW 02',
      phone: '0812-8871-3092',
      meterNumber: 'MTR-2024-003',
      initialMeter: 200,
      usages: [88, 95, 120],
      linkedEmail: '',
      linkedUid: '',
      currStatus: 'pending_verification' as const,
      currMethod: 'qris' as const,
      currNote: 'Sudah scan QRIS BUMDes atas nama Ahmad Fauzi',
    },
    {
      id: 'cust_TIRTA_004',
      customerCode: 'TIRTA-004',
      fullName: 'Ibu Dewi Lestari',
      dusun: 'Dusun Melati',
      rtRw: 'RT 03 / RW 02',
      phone: '0857-4431-7820',
      meterNumber: 'MTR-2024-004',
      initialMeter: 45,
      usages: [16, 19, 18],
      linkedEmail: '',
      linkedUid: '',
      currStatus: 'paid' as const,
      currMethod: 'transfer' as const,
      currNote: 'Transfer BRI Mobile',
    },
    {
      id: 'cust_TIRTA_005',
      customerCode: 'TIRTA-005',
      fullName: 'Bapak Hendra Wijaya',
      dusun: 'Dusun Sumber',
      rtRw: 'RT 02 / RW 02',
      phone: '0812-3390-5514',
      meterNumber: 'MTR-2024-005',
      initialMeter: 140,
      usages: [25, 28, 31],
      linkedEmail: '',
      linkedUid: '',
      currStatus: 'paid' as const,
      currMethod: 'cash' as const,
      currNote: 'Lunas lewat petugas lapangan',
    },
    {
      id: 'cust_TIRTA_006',
      customerCode: 'TIRTA-006',
      fullName: 'Warung Makan Mbak Yuni',
      dusun: 'Dusun Krajan',
      rtRw: 'RT 03 / RW 01',
      phone: '0821-7765-2219',
      meterNumber: 'MTR-2024-006',
      initialMeter: 410,
      usages: [280, 310, 340],
      linkedEmail: '',
      linkedUid: '',
      currStatus: 'unpaid' as const,
      currMethod: '' as const,
      currNote: '',
    },
    {
      id: 'cust_TIRTA_007',
      customerCode: 'TIRTA-007',
      fullName: 'Ibu Siti Aminah',
      dusun: 'Dusun Melati',
      rtRw: 'RT 01 / RW 03',
      phone: '0856-9821-4033',
      meterNumber: 'MTR-2024-007',
      initialMeter: 60,
      usages: [12, 15, 14],
      linkedEmail: '',
      linkedUid: '',
      currStatus: 'paid' as const,
      currMethod: 'qris' as const,
      currNote: 'Lunas QRIS',
    },
    {
      id: 'cust_TIRTA_008',
      customerCode: 'TIRTA-008',
      fullName: 'Bapak Joko Susilo',
      dusun: 'Dusun Ngemplak',
      rtRw: 'RT 02 / RW 03',
      phone: '0813-4510-9921',
      meterNumber: 'MTR-2024-008',
      initialMeter: 90,
      usages: [21, 24, 22],
      linkedEmail: '',
      linkedUid: '',
      currStatus: 'unpaid' as const,
      currMethod: '' as const,
      currNote: '',
    },
    {
      id: 'cust_TIRTA_009',
      customerCode: 'TIRTA-009',
      fullName: 'Ibu Ratna Puspita',
      dusun: 'Dusun Cempaka',
      rtRw: 'RT 01 / RW 04',
      phone: '0878-2214-6088',
      meterNumber: 'MTR-2024-009',
      initialMeter: 30,
      usages: [19, 21, 26],
      linkedEmail: '',
      linkedUid: '',
      currStatus: 'pending_verification' as const,
      currMethod: 'transfer' as const,
      currNote: 'Transfer Bank Desa ref 7721',
    },
    {
      id: 'cust_TIRTA_010',
      customerCode: 'TIRTA-010',
      fullName: 'Bapak Darmawan Putra',
      dusun: 'Dusun Ngemplak',
      rtRw: 'RT 03 / RW 03',
      phone: '0819-6620-3145',
      meterNumber: 'MTR-2024-010',
      initialMeter: 185,
      usages: [42, 48, 55],
      linkedEmail: '',
      linkedUid: '',
      currStatus: 'paid' as const,
      currMethod: 'cash' as const,
      currNote: 'Tunai di Balai Desa',
    },
  ];

  const todayLabel = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  try {
    const batch = writeBatch(db);

    if (!preserveExistingSettings) {
      batch.set(doc(db, 'settings', 'bumdes'), {
        ...DEFAULT_BUMDES_SETTINGS,
        createdByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (let idx = 0; idx < baseCustomers.length; idx++) {
      const c = baseCustomers[idx];
      const [u2, u1, u0] = c.usages;
      const m2Start = c.initialMeter;
      const m2End = m2Start + u2;
      const m1Start = m2End;
      const m1End = m1Start + u1;
      const m0Start = m1End;
      const m0End = m0Start + u0;

      batch.set(doc(db, 'customers', c.id), {
        customerCode: c.customerCode,
        fullName: c.fullName,
        dusun: c.dusun,
        rtRw: c.rtRw,
        phone: c.phone,
        meterNumber: c.meterNumber,
        initialMeter: c.initialMeter,
        lastMeterReading: m0End,
        lastPeriod: currentPeriod,
        status: 'active',
        linkedEmail: c.linkedEmail,
        linkedUid: c.linkedUid,
        createdByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const periods = [
        {
          period: twoMonthsAgoPeriod,
          start: m2Start,
          end: m2End,
          status: 'paid' as const,
          method: (idx % 2 === 0 ? 'cash' : 'transfer') as 'cash' | 'transfer',
          note: idx % 2 === 0 ? 'Lunas tunai loket desa' : 'Transfer Bank Desa',
          receipt: `KW-${twoMonthsAgoPeriod.replace('-', '')}-${c.customerCode}-1${idx}`,
          paidAtLabel: '12 Dua Bulan Lalu',
        },
        {
          period: prevPeriod,
          start: m1Start,
          end: m1End,
          status: idx === 7 ? ('unpaid' as const) : ('paid' as const),
          method: idx === 7 ? ('' as const) : (idx % 3 === 0 ? ('qris' as const) : ('cash' as const)),
          note: idx === 7 ? '' : 'Pembayaran bulan lalu terverifikasi',
          receipt: idx === 7 ? '' : `KW-${prevPeriod.replace('-', '')}-${c.customerCode}-2${idx}`,
          paidAtLabel: idx === 7 ? '' : '15 Bulan Lalu',
        },
        {
          period: currentPeriod,
          start: m0Start,
          end: m0End,
          status: c.currStatus,
          method: c.currMethod,
          note: c.currNote,
          receipt:
            c.currStatus === 'paid'
              ? `KW-${currentPeriod.replace('-', '')}-${c.customerCode}-3${idx}`
              : '',
          paidAtLabel: c.currStatus === 'paid' ? todayLabel : '',
        },
      ];

      for (const p of periods) {
        const billing = computeBillingAmounts(
          p.start,
          p.end,
          rate1,
          abonemen,
          effectiveSettings,
        );
        const readingId = buildReadingId(c.id, p.period);
        batch.set(doc(db, 'readings', readingId), {
          customerId: c.id,
          customerCode: c.customerCode,
          customerName: c.fullName,
          dusun: c.dusun,
          rtRw: c.rtRw,
          linkedEmail: c.linkedEmail,
          linkedUid: c.linkedUid,
          period: p.period,
          ...billing,
          status: p.status,
          paymentMethod: p.method,
          paymentNote: p.note,
          receiptNumber: p.receipt,
          paidAtLabel: p.paidAtLabel,
          recordedByUid: uid,
          recordedByName: cleanRecorderName,
          createdByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch_seed_sample');
  }
}

export async function resetAndSeedSampleVillageData(
  uid: string,
  userEmail: string,
  recorderName = SEED_RECORDER_NAME,
  activeSettings?: BumdesSettings,
  preserveExistingSettings = false,
): Promise<void> {
  await clearAllCustomersAndReadings();
  await seedSampleVillageData(
    uid,
    userEmail,
    recorderName,
    activeSettings,
    preserveExistingSettings,
  );
}
