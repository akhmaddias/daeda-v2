import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';

const demoProject = 'demo-daeda-v2';
const menu = JSON.parse(readFileSync(new URL('./fixtures/menu.json', import.meta.url), 'utf8'));

test('public menu exposes active fixtures and rejects client writes', async (t) => {
  if (!process.env.FIRESTORE_EMULATOR_HOST || process.env.GCLOUD_PROJECT !== demoProject) {
    throw new Error('Run this test through npm run test:emulators.');
  }

  const env = await initializeTestEnvironment({ projectId: demoProject });
  t.after(() => env.cleanup());

  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    for (const { id, ...item } of menu) {
      await setDoc(doc(db, 'menuItems', id), item);
    }
  });

  const db = env.unauthenticatedContext().firestore();
  const active = doc(db, 'menuItems', 'sample-soup');
  assert.equal((await getDoc(active)).data()?.priceFull, 1200);
  await assertFails(getDoc(doc(db, 'menuItems', 'sample-hidden')));
  await assertFails(setDoc(active, { priceFull: 1 }));
});
