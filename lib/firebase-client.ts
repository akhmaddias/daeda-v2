'use client';

import { getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, onIdTokenChanged, type User } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions } from 'firebase/functions';
import { connectStorageEmulator, getStorage } from 'firebase/storage';
import { useEffect, useState } from 'react';
import type { BrowserFirebaseConfig } from './firebase-config';

export function browserFirebase(config: BrowserFirebaseConfig) {
  const name = 'storefront:' + config.options.projectId + ':' + JSON.stringify(config.emulators ?? null);
  const existing = getApps().find((app) => app.name === name);
  const app = existing ?? initializeApp(config.options, name);
  const auth = getAuth(app);
  const db = getFirestore(app);
  const functions = getFunctions(app, 'us-central1');
  const storage = getStorage(app);

  if (!existing && config.emulators) {
    const { auth: authPort, firestore, functions: functionsPort, storage: storagePort } = config.emulators;
    connectAuthEmulator(auth, 'http://127.0.0.1:' + authPort, { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', firestore);
    connectFunctionsEmulator(functions, '127.0.0.1', functionsPort);
    connectStorageEmulator(storage, '127.0.0.1', storagePort);
  }

  return { auth, db, functions, storage };
}

interface Session {
  user: User | null;
  role: 'staff' | 'admin' | null;
  tester: boolean;
}

const signedOut: Session = { user: null, role: null, tester: false };

export function useFirebaseSession(config: BrowserFirebaseConfig) {
  const [session, setSession] = useState<Session | null>(null);

  useEffect(() => {
    let generation = 0;
    const unsubscribe = onIdTokenChanged(browserFirebase(config).auth, async (user) => {
      const current = ++generation;
      if (!user) {
        setSession(signedOut);
        return;
      }
      try {
        const { claims } = await user.getIdTokenResult();
        if (current !== generation) return;
        const role = claims.role === 'staff' || claims.role === 'admin' ? claims.role : null;
        setSession({ user, role, tester: claims.checkoutTester === true });
      } catch {
        if (current === generation) setSession({ ...signedOut, user });
      }
    });
    return () => {
      generation++;
      unsubscribe();
    };
  }, [config]);

  return session;
}

export function firebaseMessage(error: unknown, fallback: string) {
  if (error instanceof Error && 'code' in error && typeof error.code === 'string' && error.code.startsWith('functions/')) {
    if (/^functions\/(internal|unavailable|deadline-exceeded|unknown)$/.test(error.code)) return fallback;
    return error.message;
  }
  return fallback;
}
