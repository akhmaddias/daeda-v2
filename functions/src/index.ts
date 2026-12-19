import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { storeCheckout } from './checkout.js';
import { isStagingCheckout } from './checkout-gate.mjs';
import { saveDish } from './staff-menu.js';

const app = initializeApp();
const db = getFirestore(app);
const project = app.options.projectId || process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT;

export const saveMenuItem = onCall(async ({ auth, data }) => {
  if (!auth) throw new HttpsError('unauthenticated', 'Войдите как сотрудник.');
  const role = auth.token.role;
  if (role !== 'staff' && role !== 'admin') {
    throw new HttpsError('permission-denied', 'Доступ только для сотрудников.');
  }
  return saveDish(db, getStorage(app), role, data);
});

export const checkout = onCall(async ({ auth, data }) => {
  if (!isStagingCheckout(project, process.env.DAEDA_CHECKOUT_STAGING_PROJECT_ID, process.env.FUNCTIONS_EMULATOR === 'true')) {
    throw new HttpsError('failed-precondition', 'Тестовое оформление заказов отключено.');
  }
  if (!auth) throw new HttpsError('unauthenticated', 'Войдите для тестового заказа.');
  if (auth.token.checkoutTester !== true) {
    throw new HttpsError('permission-denied', 'Тестовое оформление доступно участникам тестирования.');
  }
  return storeCheckout(db, auth.uid, data);
});
