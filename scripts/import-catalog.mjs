import { isDeepStrictEqual } from 'node:util';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, writeBatch } from 'firebase/firestore';

export const demoProject = 'demo-daeda-v2';

export async function importCatalog({ items, delivery }) {
  const endpoint = /^127\.0\.0\.1:(\d+)$/.exec(process.env.FIRESTORE_EMULATOR_HOST ?? '');
  const port = Number(endpoint?.[1]);
  if (!Number.isInteger(port) || port < 1 || port > 65535 ||
      (process.env.GCLOUD_PROJECT && process.env.GCLOUD_PROJECT !== demoProject)) {
    throw new Error(`Connect to the loopback Firestore emulator for ${demoProject}`);
  }

  // Keep the menu and delivery setting in one atomic Firestore commit.
  if (items.length > 499) throw new Error('The catalog exceeds one Firestore write batch');

  const env = await initializeTestEnvironment({ projectId: demoProject, firestore: { host: '127.0.0.1', port } });
  try {
    await env.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore();
      const menu = collection(db, 'menuItems');
      const settings = doc(db, 'settings', 'delivery');
      const expected = new Map(items.map(({ id, data }) => [id, data]));
      const existing = await getDocs(menu);
      if (existing.docs.some((item) => !expected.has(item.id))) {
        throw new Error('The emulator contains a different catalog. Use a fresh emulator for this snapshot.');
      }

      const batch = writeBatch(db);
      for (const [id, data] of expected) batch.set(doc(menu, id), data);
      batch.set(settings, delivery);
      await batch.commit();

      const [savedMenu, savedSettings] = await Promise.all([getDocs(menu), getDoc(settings)]);
      if (savedMenu.size !== expected.size || savedMenu.docs.some((item) => !isDeepStrictEqual(item.data(), expected.get(item.id)))) {
        throw new Error('The Firestore catalog differs from the normalized export');
      }
      if (!isDeepStrictEqual(savedSettings.data(), delivery)) {
        throw new Error('The Firestore delivery setting differs from the export');
      }
    });
    return items.length;
  } finally {
    await env.cleanup();
  }
}
