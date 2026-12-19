import type { FirebaseOptions } from 'firebase/app';
import { isStagingCheckout } from '../functions/src/checkout-gate.mjs';
import firebaseConfig from '../firebase.json';

const { emulators } = firebaseConfig;

export interface BrowserFirebaseConfig {
  options: FirebaseOptions & { projectId: string };
  emulators?: { auth: number; firestore: number; functions: number; storage: number };
  stagingCheckout: boolean;
}

function loopbackPort(value: string | undefined, fallback: number) {
  if (!value) return fallback;
  const match = /^(?:127\.0\.0\.1|localhost):(\d+)$/.exec(value);
  const port = Number(match?.[1]);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Expected a loopback emulator port');
  return port;
}

export function getBrowserFirebaseConfig(): BrowserFirebaseConfig | null {
  const useEmulators = process.env.DAEDA_USE_EMULATORS === '1'
    || Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST && process.env.FIRESTORE_EMULATOR_HOST);
  if (useEmulators) {
    const projectId = process.env.DAEDA_FIREBASE_PROJECT_ID || 'demo-daeda-v2';
    if (projectId !== 'demo-daeda-v2') throw new Error('Use demo-daeda-v2 for the local client emulators');
    return {
      options: { projectId, apiKey: 'demo-daeda-v2', storageBucket: projectId + '.appspot.com' },
      emulators: {
        auth: loopbackPort(process.env.FIREBASE_AUTH_EMULATOR_HOST, emulators.auth.port),
        firestore: loopbackPort(process.env.FIRESTORE_EMULATOR_HOST, emulators.firestore.port),
        functions: loopbackPort(process.env.DAEDA_FUNCTIONS_EMULATOR_HOST, emulators.functions.port),
        storage: loopbackPort(process.env.FIREBASE_STORAGE_EMULATOR_HOST, emulators.storage.port),
      },
      stagingCheckout: isStagingCheckout(projectId, undefined, true),
    };
  }

  const projectId = process.env.DAEDA_FIREBASE_PROJECT_ID;
  const apiKey = process.env.DAEDA_FIREBASE_API_KEY;
  if (!projectId || !apiKey || projectId === 'canteen-581c0' || projectId.startsWith('demo-')) return null;
  return {
    options: {
      projectId,
      apiKey,
      authDomain: process.env.DAEDA_FIREBASE_AUTH_DOMAIN || projectId + '.firebaseapp.com',
      storageBucket: process.env.DAEDA_FIREBASE_STORAGE_BUCKET || projectId + '.firebasestorage.app',
    },
    stagingCheckout: isStagingCheckout(projectId, process.env.DAEDA_CHECKOUT_STAGING_PROJECT_ID),
  };
}
