import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const emulator = process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '';
const password = process.env.DAEDA_LOCAL_TEST_PASSWORD;
if (!/^(127\.0\.0\.1|localhost):\d+$/.test(emulator) || !password || password.length < 8) {
  throw new Error('Set FIREBASE_AUTH_EMULATOR_HOST to the loopback Auth emulator and DAEDA_LOCAL_TEST_PASSWORD to at least eight characters.');
}

const auth = getAuth(initializeApp({ projectId: 'demo-daeda-v2' }));
for (const [email, claims] of [
  ['admin@daeda.test', { role: 'admin' }],
  ['staff@daeda.test', { role: 'staff' }],
  ['tester@daeda.test', { checkoutTester: true }],
]) {
  let user;
  try {
    user = await auth.getUserByEmail(email);
    await auth.updateUser(user.uid, { password });
  } catch (error) {
    if (error.code !== 'auth/user-not-found') throw error;
    user = await auth.createUser({ email, password });
  }
  await auth.setCustomUserClaims(user.uid, claims);
  console.log(email);
}
