import { readFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { initializeApp, deleteApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { normalizeCatalog } from '../../scripts/legacy-catalog.mjs';
import { cloudStagingProject } from '../src/checkout-gate.mjs';

export async function verifyOrInitializeCatalog(db, catalog, importIfEmpty = false) {
  const expected = new Map(catalog.items.map(({ id, data }) => [id, data]));
  if (catalog.items.length > 499) throw new Error('The catalog exceeds one Firestore write batch');
  const menu = db.collection('menuItems');
  const settings = db.doc('settings/delivery');

  const read = () => Promise.all([menu.get(), settings.get()]);
  let [savedMenu, savedSettings] = await read();
  let imported = false;

  if (savedMenu.empty && !savedSettings.exists && importIfEmpty) {
    const batch = db.batch();
    for (const [id, data] of expected) batch.create(menu.doc(id), data);
    batch.create(settings, catalog.delivery);
    await batch.commit();
    imported = true;
    [savedMenu, savedSettings] = await read();
  }

  if (savedMenu.size !== expected.size
    || savedMenu.docs.some((doc) => !isDeepStrictEqual(doc.data(), expected.get(doc.id)))) {
    throw new Error('The staging catalog differs from the snapshot. Existing records were preserved.');
  }
  if (!isDeepStrictEqual(savedSettings.data(), catalog.delivery)) {
    throw new Error('The staging delivery setting differs from the snapshot.');
  }

  return {
    imported,
    dishes: savedMenu.size,
    active: catalog.items.filter(({ data }) => data.active).length,
    addonLinks: catalog.items.reduce((count, { data }) => count + data.addonIds.length, 0),
    imageUrls: new Set(catalog.items.map(({ data }) => data.image).filter(Boolean)).size,
    deliverySettingMatched: true,
  };
}

async function runStagingCatalog(command, filename) {
  if (!['import', 'verify'].includes(command) || !filename) {
    throw new Error('Usage: npm run migrate:staging -- <import|verify> <snapshot.json>');
  }
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    throw new Error('Use npm run migrate:legacy -- import with the local emulator.');
  }
  const catalog = normalizeCatalog(JSON.parse(await readFile(filename, 'utf8')));
  const app = initializeApp({ projectId: cloudStagingProject }, 'staging-catalog');
  try {
    return await verifyOrInitializeCatalog(getFirestore(app), catalog, command === 'import');
  } finally {
    await deleteApp(app);
  }
}

if (import.meta.main) {
  const [, , command, filename, ...extra] = process.argv;
  try {
    if (extra.length) throw new Error('Provide only a command and a snapshot path.');
    console.log(JSON.stringify(await runStagingCatalog(command, filename), null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
