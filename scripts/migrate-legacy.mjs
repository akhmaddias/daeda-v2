import { readFile, writeFile } from 'node:fs/promises';
import { checkLegacyImages, normalizeCatalog } from './legacy-catalog.mjs';

const legacyDatabase = 'https://canteen-581c0.firebaseio.com';

async function readLegacyPath(path) {
  const response = await fetch(`${legacyDatabase}/${path}.json`, {
    redirect: 'error',
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) throw new Error(`Legacy ${path} export returned HTTP ${response.status}`);
  return response.json();
}

async function run(command, file) {
  if (command === 'export') {
    const [menu, deliveryTime] = await Promise.all([readLegacyPath('menu'), readLegacyPath('deliveryTime')]);
    const snapshot = { exportedAt: new Date().toISOString(), menu, deliveryTime };
    await writeFile(file, JSON.stringify(snapshot, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
    console.log('Saved the legacy menu and delivery setting.');
    return;
  }

  const snapshot = JSON.parse(await readFile(file, 'utf8'));
  const catalog = normalizeCatalog(snapshot);
  if (command === 'import') {
    const { importCatalog } = await import('./import-catalog.mjs');
    const count = await importCatalog(catalog);
    console.log(`Imported and verified ${count} dishes and the delivery setting in Firestore.`);
  } else if (command === 'check-images') {
    const { failures, ...summary } = await checkLegacyImages(catalog.items);
    console.log(JSON.stringify({ ...summary, failures }, null, 2));
    if (failures.length) process.exitCode = 1;
  } else {
    console.log(JSON.stringify({
      dishes: catalog.items.length,
      active: catalog.items.filter(({ data }) => data.active).length,
      addonLinks: catalog.items.reduce((count, { data }) => count + data.addonIds.length, 0),
      dishesWithImages: catalog.items.filter(({ data }) => data.image).length,
      hasDeliverySetting: catalog.delivery.setTime !== null,
    }, null, 2));
  }
}

const [, , command, file, ...extra] = process.argv;
if (!['export', 'inspect', 'check-images', 'import'].includes(command) || !file || extra.length) {
  console.error('Usage: npm run migrate:legacy -- <export|inspect|check-images|import> <snapshot.json>');
  process.exitCode = 1;
} else {
  try {
    await run(command, file);
  } catch (error) {
    const cause = error.cause?.code ? ` (${error.cause.code})` : '';
    console.error(`${command} failed: ${error.message}${cause}`);
    process.exitCode = 1;
  }
}
