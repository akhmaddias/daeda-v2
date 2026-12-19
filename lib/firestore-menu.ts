import { getApps, initializeApp } from 'firebase/app';
import { collection, connectFirestoreEmulator, getDocs, getFirestore, query, where } from 'firebase/firestore/lite';
import type { MenuItem } from './catalog';

export async function readMenu(): Promise<MenuItem[]> {
  const emulator = process.env.FIRESTORE_EMULATOR_HOST;
  const projectId = process.env.DAEDA_FIREBASE_PROJECT_ID || (emulator ? 'demo-daeda-v2' : undefined);
  if (!projectId || (projectId.startsWith('demo-') && !emulator)) {
    throw new Error('Configure the storefront Firestore project or emulator');
  }

  const endpoint = emulator ? /^(127\.0\.0\.1|localhost):(\d+)$/.exec(emulator) : null;
  if (emulator && !endpoint) throw new Error('Use a loopback Firestore emulator address');

  const appName = `daeda-catalog:${projectId}:${emulator ?? 'cloud'}`;
  const initialized = getApps().find((app) => app.name === appName);
  const db = getFirestore(initialized ?? initializeApp({ projectId }, appName));
  if (endpoint && !initialized) connectFirestoreEmulator(db, endpoint[1], Number(endpoint[2]));

  const activeMenu = query(collection(db, 'menuItems'), where('active', '==', true));
  const snapshot = await getDocs(activeMenu);
  return snapshot.docs
    .map((dish) => ({ ...dish.data(), id: dish.id }) as MenuItem)
    .sort((first, second) => first.sortOrder - second.sortOrder);
}
