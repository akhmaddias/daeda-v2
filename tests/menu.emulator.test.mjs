import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore';
import { getMenuDayOptions } from '../lib/menu-schedule.mjs';
import { verifyOrInitializeCatalog } from '../functions/scripts/staging-catalog.mjs';
import { demoProject, importCatalog } from '../scripts/import-catalog.mjs';
import { checkLegacyImages, normalizeCatalog } from '../scripts/legacy-catalog.mjs';

const snapshot = JSON.parse(readFileSync(new URL('./fixtures/menu.json', import.meta.url), 'utf8'));
const catalog = normalizeCatalog(snapshot);
const [main, garnish, hidden] = catalog.items;
const require = createRequire(new URL('../functions/package.json', import.meta.url));
const { initializeApp: initializeAdmin, deleteApp: deleteAdmin } = require('firebase-admin/app');
const { getFirestore: adminFirestore } = require('firebase-admin/firestore');

test('legacy dish IDs survive reorder, sparse keys, and price edits', () => {
  const [dish, , side, inactive] = snapshot.menu;
  const reordered = normalizeCatalog({ ...snapshot, menu: { 0: side, 3: inactive, 8: { ...dish, priceFull: 1300 } } });
  assert.deepEqual(reordered.items.map(({ id }) => id), [garnish.id, hidden.id, main.id]);
  assert.equal(reordered.items[2].data.priceFull, 1300);
  assert.deepEqual(reordered.items[2].data.addonIds, [garnish.id]);
  assert.throws(() => normalizeCatalog({ ...snapshot, menu: [dish] }), /must resolve/);
  assert.throws(() => normalizeCatalog({ ...snapshot, menu: [dish, dish] }), /duplicates a dish/);
});

test('menu host keeps today and tomorrow across midnight in Almaty', () => {
  const saturday = new Date('2026-12-19T18:59:59Z');
  const sunday = new Date('2026-12-19T19:00:00Z');
  assert.deepEqual(getMenuDayOptions('menu.daeda.kz', saturday), [
    { offset: 0, weekday: 'saturday' }, { offset: 1, weekday: 'sunday' },
  ]);
  assert.deepEqual(getMenuDayOptions('menu.daeda.kz', sunday), [
    { offset: 0, weekday: 'sunday' }, { offset: 1, weekday: 'monday' },
  ]);
  assert.deepEqual(getMenuDayOptions('daeda.kz', saturday), [{ offset: 1, weekday: 'sunday' }]);
});

test('image checks deduplicate links and require an image response', async () => {
  let requests = 0;
  const request = async (url, options) => {
    requests++;
    assert.equal(url, main.data.image);
    assert.equal(options.headers.Range, 'bytes=0-0');
    return new Response(null, { status: 206, headers: { 'Content-Type': 'image/png' } });
  };
  assert.deepEqual(await checkLegacyImages([main, main, garnish], request), {
    checked: 1, accessible: 1, failures: [],
  });
  assert.equal(requests, 1);
  const unavailable = await checkLegacyImages([main], async () => new Response(null, { status: 403 }));
  assert.deepEqual(unavailable.failures, [{ dishIds: [main.id], reason: 'HTTP 403' }]);
});

test('imports twice and verifies public, staff, and admin access', async (t) => {
  if (!process.env.FIRESTORE_EMULATOR_HOST || process.env.GCLOUD_PROJECT !== demoProject) {
    throw new Error('Run this test through npm run test:emulators.');
  }

  const admin = initializeAdmin({ projectId: demoProject }, 'staging-catalog-test');
  t.after(() => deleteAdmin(admin));
  const stagingDb = adminFirestore(admin);
  await assert.rejects(verifyOrInitializeCatalog(stagingDb, catalog), /differs/);
  assert.equal((await verifyOrInitializeCatalog(stagingDb, catalog, true)).imported, true);
  assert.equal((await verifyOrInitializeCatalog(stagingDb, catalog, true)).imported, false);
  const changed = { ...catalog, delivery: { setTime: '15:00' } };
  await assert.rejects(verifyOrInitializeCatalog(stagingDb, changed, true), /delivery setting differs/);
  assert.equal((await verifyOrInitializeCatalog(stagingDb, catalog)).deliverySettingMatched, true);

  assert.equal(await importCatalog(catalog), 3);
  assert.equal(await importCatalog(catalog), 3);

  const env = await initializeTestEnvironment({ projectId: demoProject });
  t.after(() => env.cleanup());
  const publicDb = env.unauthenticatedContext().firestore();
  const customerDb = env.authenticatedContext('customer').firestore();
  const staffDb = env.authenticatedContext('employee', { role: 'staff' }).firestore();
  const adminDb = env.authenticatedContext('manager', { role: 'admin' }).firestore();

  const menu = collection(publicDb, 'menuItems');
  const active = await getDocs(query(menu, where('active', '==', true)));
  assert.deepEqual(new Set(active.docs.map((item) => item.id)), new Set([main.id, garnish.id]));
  const data = (await getDoc(doc(menu, main.id))).data();
  assert.equal(data.priceFull, 1200);
  assert.equal(data.priceHalf, 700);
  assert.equal(data.availability.saturday, true);
  assert.equal(data.availability.sunday, false);
  assert.equal(data.kitchen1, true);
  assert.equal(data.kitchen2, true);
  assert.deepEqual(data.addonIds, [garnish.id]);
  await assertFails(getDoc(doc(menu, hidden.id)));
  await assertFails(getDoc(doc(customerDb, 'menuItems', hidden.id)));
  await assertFails(setDoc(doc(menu, main.id), { priceFull: 1 }));
  await assertFails(updateDoc(doc(staffDb, 'menuItems', main.id), { priceFull: 1 }));
  assert.equal((await getDocs(collection(staffDb, 'menuItems'))).size, 3);
  assert.equal((await getDocs(collection(adminDb, 'menuItems'))).size, 3);

  const publicDelivery = doc(publicDb, 'settings', 'delivery');
  const adminDelivery = doc(adminDb, 'settings', 'delivery');
  assert.deepEqual((await getDoc(publicDelivery)).data(), snapshot.deliveryTime);
  await assertFails(updateDoc(publicDelivery, { setTime: '14:00' }));
  await assertFails(updateDoc(doc(customerDb, 'settings', 'delivery'), { setTime: '14:00' }));
  await assertFails(updateDoc(doc(staffDb, 'settings', 'delivery'), { setTime: '14:00' }));
  await assertFails(updateDoc(adminDelivery, { setTime: 1400 }));
  await assertFails(updateDoc(adminDelivery, { minimumOrder: 1000 }));
  await assertSucceeds(updateDoc(adminDelivery, { setTime: '14:00' }));
  assert.equal((await getDoc(publicDelivery)).data().setTime, '14:00');
});
