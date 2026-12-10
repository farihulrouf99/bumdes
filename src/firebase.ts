import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  EmailAuthProvider,
  getAuth,
  GoogleAuthProvider,
  reauthenticateWithCredential,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { resolveStaffLoginEmail } from './lib/validation';

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

function getSecondaryStaffAuth() {
  const existing = getApps().find((a) => a.name === 'staffCreator');
  const secondaryApp = existing || initializeApp(firebaseConfig, 'staffCreator');
  return getAuth(secondaryApp);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function formatAuthErrorMessage(err: unknown): {
  message: string;
  needsProviderSetup: boolean;
} {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('auth/operation-not-allowed')) {
    return {
      message:
        'Metode login Email/Password belum diaktifkan di Firebase Console. Aktifkan sekali di Firebase Console -> Authentication -> Sign-in method -> Email/Password.',
      needsProviderSetup: true,
    };
  }
  if (
    raw.includes('auth/invalid-credential') ||
    raw.includes('auth/wrong-password') ||
    raw.includes('auth/user-not-found')
  ) {
    return {
      message: 'Username atau password tidak cocok.',
      needsProviderSetup: false,
    };
  }
  if (raw.includes('auth/requires-recent-login')) {
    return {
      message: 'Demi keamanan, masukkan password lama Anda dengan benar lalu coba lagi.',
      needsProviderSetup: false,
    };
  }
  if (raw.includes('auth/email-already-in-use')) {
    return {
      message: 'Username tersebut sudah terdaftar. Gunakan username lain.',
      needsProviderSetup: false,
    };
  }
  if (raw.includes('auth/weak-password')) {
    return {
      message: 'Password minimal harus 6 karakter.',
      needsProviderSetup: false,
    };
  }
  if (raw.includes('auth/too-many-requests')) {
    return {
      message: 'Terlalu banyak percobaan masuk. Tunggu beberapa saat lalu coba lagi.',
      needsProviderSetup: false,
    };
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return {
      message: 'Jendela masuk Google ditutup sebelum selesai.',
      needsProviderSetup: false,
    };
  }
  return {
    message: raw || 'Terjadi kendala saat proses masuk.',
    needsProviderSetup: false,
  };
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signInWithUsernamePassword(usernameOrEmail: string, password: string) {
  const loginEmail = resolveStaffLoginEmail(usernameOrEmail);
  return signInWithEmailAndPassword(auth, loginEmail, password);
}

export async function createStaffAuthUser(
  email: string,
  password: string,
  displayName: string,
): Promise<string> {
  const secondaryAuth = getSecondaryStaffAuth();
  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
    await updateProfile(cred.user, { displayName });
    return cred.user.uid;
  } finally {
    await signOut(secondaryAuth).catch(() => {});
  }
}

export async function recoverOrCreateStaffAuthUser(
  email: string,
  password: string,
  displayName: string,
): Promise<string> {
  const secondaryAuth = getSecondaryStaffAuth();
  try {
    try {
      const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
      await updateProfile(cred.user, { displayName });
      return cred.user.uid;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('auth/email-already-in-use')) {
        const existingCred = await signInWithEmailAndPassword(secondaryAuth, email, password);
        return existingCred.user.uid;
      }
      throw err;
    }
  } finally {
    await signOut(secondaryAuth).catch(() => {});
  }
}

export async function updateCurrentUserDisplayName(displayName: string): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Sesi pengguna tidak ditemukan. Silakan masuk kembali.');
  }
  await updateProfile(auth.currentUser, { displayName });
}

export async function updateCurrentUserPassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error('Sesi pengguna tidak ditemukan. Silakan masuk kembali.');
  }
  const cred = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, cred);
  await updatePassword(user, newPassword);
}

export async function signOutUser() {
  return signOut(auth);
}
