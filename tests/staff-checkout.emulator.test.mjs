import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import test from 'node:test';
import { deleteApp, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { connectFirestoreEmulator, doc, getDoc, getFirestore, setDoc, terminate } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';
import { connectStorageEmulator, getStorage, ref, uploadBytes } from 'firebase/storage';
import { getMenuDate, getMenuDayOptions, weekdays } from '../lib/menu-schedule.mjs';
import { isStagingCheckout } from '../functions/src/checkout-gate.mjs';

const require = createRequire(new URL('../functions/package.json', import.meta.url));
const { initializeApp: adminApp, deleteApp: deleteAdmin } = require('firebase-admin/app');
const { getAuth: adminAuth } = require('firebase-admin/auth');
const { getFirestore: adminFirestore } = require('firebase-admin/firestore');
const projectId = 'demo-daeda-v2';
const storageBucket = projectId + '.appspot.com';

function emulatorAddress(variable, fallback) {
  const endpoint = process.env[variable] ?? fallback;
  const [, host, port] = /^(127\.0\.0\.1|localhost):(\d+)$/.exec(endpoint ?? '') ?? [];
  if (!host) throw new Error('A loopback ' + variable + ' is required.');
  return [host, Number(port)];
}

test('checkout gate requires the matching staging project or the demo emulator', () => {
  assert.equal(isStagingCheckout('daeda-v2-staging', undefined), false);
  assert.equal(isStagingCheckout('canteen-581c0', 'canteen-581c0'), false);
  assert.equal(isStagingCheckout('daeda-production', 'daeda-v2-staging'), false);
  assert.equal(isStagingCheckout('daeda-production', 'daeda-production'), false);
  assert.equal(isStagingCheckout('daeda-v2-staging', 'daeda-v2-staging'), true);
  assert.equal(isStagingCheckout('demo-daeda-v2', undefined, true), true);
});

test('staff editing and test checkout are authorized, validated and persisted', async (t) => {
  assert.equal(process.env.GCLOUD_PROJECT, projectId);
  const [authHost, authPort] = emulatorAddress('FIREBASE_AUTH_EMULATOR_HOST');
  const firestoreEndpoint = emulatorAddress('FIRESTORE_EMULATOR_HOST');
  const functionsEndpoint = emulatorAddress('DAEDA_FUNCTIONS_EMULATOR_HOST', '127.0.0.1:5001');
  const storageEndpoint = emulatorAddress('FIREBASE_STORAGE_EMULATOR_HOST');
  const app = adminApp({ projectId, storageBucket }, 'step4-integration');
  const auth = adminAuth(app);
  const db = adminFirestore(app);
  const password = randomUUID();
  const cleanup = [];
  const clients = [];
  t.after(async () => {
    await Promise.all(clients.map(async (client) => { await terminate(client.db); await deleteApp(client.app); }));
    await Promise.all(cleanup.map((action) => action()));
    await deleteAdmin(app);
  });

  async function client(claims, id) {
    const app = initializeApp({ projectId, storageBucket, apiKey: 'demo-daeda-v2' }, id);
    const userAuth = getAuth(app);
    const userDb = getFirestore(app);
    const functions = getFunctions(app);
    const storage = getStorage(app);
    connectAuthEmulator(userAuth, 'http://' + authHost + ':' + authPort, { disableWarnings: true });
    connectFirestoreEmulator(userDb, ...firestoreEndpoint);
    connectFunctionsEmulator(functions, ...functionsEndpoint);
    connectStorageEmulator(storage, ...storageEndpoint);
    clients.push({ app, db: userDb });
    if (claims) {
      const email = id + '-' + randomUUID() + '@daeda.test';
      const user = await auth.createUser({ email, password });
      cleanup.push(() => auth.deleteUser(user.uid));
      await auth.setCustomUserClaims(user.uid, claims);
      await signInWithEmailAndPassword(userAuth, email, password);
    }
    return { db: userDb, storage, save: httpsCallable(functions, 'saveMenuItem'), checkout: httpsCallable(functions, 'checkout') };
  }

  const [guest, employee, manager, tester] = await Promise.all([
    client(null, 'guest'), client({ role: 'staff' }, 'employee'),
    client({ role: 'admin' }, 'manager'), client({ checkoutTester: true }, 'tester'),
  ]);
  const main = 'step4-' + randomUUID();
  const side = 'step4-' + randomUUID();
  const dish = db.collection('menuItems').doc(main);
  const garnish = db.collection('menuItems').doc(side);
  cleanup.push(() => dish.delete(), () => garnish.delete());

  const now = new Date();
  const deliveryDate = getMenuDate(now, 1);
  const tomorrow = getMenuDayOptions('', now)[0].weekday;
  const availability = Object.fromEntries(weekdays.map((day) => [day, day === tomorrow]));

  await garnish.create({
    name: 'Тестовый гарнир', category: 'Гарниры', priceFull: 200, priceHalf: null,
    availability: Object.fromEntries(weekdays.map((day) => [day, false])),
    kitchen1: false, kitchen2: false, active: true, sortOrder: 1, addonIds: [], image: null,
  });

  const imagePath = 'menu-images/' + main + '/' + randomUUID();
  const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jW4sAAAAASUVORK5CYII=', 'base64');
  await assert.rejects(uploadBytes(ref(employee.storage, imagePath), image, { contentType: 'image/png' }), { code: 'storage/unauthorized' });
  await assert.rejects(uploadBytes(ref(manager.storage, imagePath), image, { contentType: 'image/svg+xml' }), { code: 'storage/unauthorized' });
  await uploadBytes(ref(manager.storage, imagePath), image, { contentType: 'image/png' });

  const schedule = { id: main, revision: null, availability, addonIds: [side], kitchen1: true, kitchen2: false };
  const details = {
    ...schedule, action: 'details', name: 'Тестовое блюдо', category: 'Вторые блюда',
    priceFull: 1000, priceHalf: 600, archived: false, imagePath,
  };
  await assert.rejects(employee.save(details), { code: 'functions/permission-denied' });
  await assert.rejects(tester.save({ ...schedule, action: 'schedule' }), { code: 'functions/permission-denied' });
  assert.equal((await manager.save(details)).data.revision, 1);
  const saved = (await dish.get()).data();
  assert.equal(saved.imagePath, imagePath);
  assert.equal((await fetch(saved.image)).status, 200);
  await assert.rejects(setDoc(doc(employee.db, 'menuItems', main), { priceFull: 1 }, { merge: true }), { code: 'permission-denied' });

  const edit = { ...schedule, revision: 1, action: 'schedule', kitchen2: true };
  assert.equal((await employee.save(edit)).data.revision, 2);
  await assert.rejects(employee.save(edit), { code: 'functions/aborted' });
  assert.equal((await dish.get()).get('priceFull'), 1000);

  const request = {
    requestId: randomUUID(), deliveryDate, expectedTotal: 2200,
    contact: { name: 'Тест', phone: '+7 (700) 000-00-00', address: 'Тестовый адрес', note: '' },
    lines: [
      { dishId: main, portion: 'full', quantity: 1, addons: [{ id: side, quantity: 3 }] },
      { dishId: main, portion: 'half', quantity: 1, addons: [] },
    ],
  };

  await assert.rejects(guest.checkout(request), { code: 'functions/unauthenticated' });
  await assert.rejects(employee.checkout(request), { code: 'functions/permission-denied' });
  await assert.rejects(tester.checkout({ ...request, deliveryDate: getMenuDate(now, 0) }), { code: 'functions/failed-precondition' });
  await assert.rejects(tester.checkout({ ...request, contact: { ...request.contact, phone: 'x' } }), { code: 'functions/invalid-argument' });
  await assert.rejects(tester.checkout({ ...request, lines: [{ ...request.lines[0], quantity: 0 }] }), { code: 'functions/invalid-argument' });
  await assert.rejects(tester.checkout({ ...request, lines: [{ ...request.lines[0], addons: [{ id: main, quantity: 3 }] }] }), { code: 'functions/failed-precondition' });
  await assert.rejects(tester.checkout({ ...request, expectedTotal: 1 }), (error) =>
    error.code === 'functions/failed-precondition' && error.details?.reason === 'price-changed' && error.details?.total === 2200);
  assert.equal((await db.collection('orders').count().get()).data().count, 0);

  const [first, repeat] = await Promise.all([tester.checkout(request), tester.checkout(request)]);
  assert.deepEqual(first.data, repeat.data);
  const order = db.collection('orders').doc(first.data.orderId);
  cleanup.push(() => order.delete());
  assert.equal((await db.collection('orders').count().get()).data().count, 1);
  const record = (await order.get()).data();
  assert.equal(record.environment, 'staging');
  assert.equal(record.total, 2200);
  assert.equal(record.lines[0].addons[0].quantity, 3);
  assert.deepEqual(record.lines[0].kitchens, ['kitchen1', 'kitchen2']);
  assert.equal(record.lines[1].unitPrice, 600);
  assert.equal(record.contact.phone, '+77000000000');
  await assert.rejects(tester.checkout({ ...request, contact: { ...request.contact, note: 'Изменено' } }), { code: 'functions/already-exists' });
  await assert.rejects(getDoc(doc(tester.db, 'orders', order.id)), { code: 'permission-denied' });
  await assert.rejects(setDoc(doc(manager.db, 'orders', order.id), { total: 1 }), { code: 'permission-denied' });
});
