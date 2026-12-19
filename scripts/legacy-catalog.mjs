import { createHash } from 'node:crypto';
import { weekdays } from '../lib/menu-schedule.mjs';

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function entries(value, path) {
  if (!Array.isArray(value) && !isRecord(value)) {
    throw new Error(`${path} must be an array or a keyed Realtime Database object`);
  }
  return Object.entries(value).filter(([, entry]) => entry != null);
}

function requiredText(value, path) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error(`${path} must be nonempty text`);
  }
  return value;
}

function price(value, path) {
  const amount = typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value) : value;
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new Error(`${path} must be a nonnegative whole-tenge price`);
  }
  return amount;
}

function flag(value, path) {
  if (value == null) return false;
  if (typeof value === 'boolean') return value;
  throw new Error(`${path} must be boolean`);
}

function image(value, path) {
  if (value == null || value === '') return null;
  const url = URL.parse(requiredText(value, path));
  if (url?.protocol !== 'https:' || url.username || url.password) {
    throw new Error(`${path} must be an HTTPS image URL`);
  }
  return value;
}

export function normalizeCatalog(snapshot) {
  const source = entries(snapshot?.menu, 'menu');
  if (!source.length) throw new Error('menu contains no dishes');

  if (snapshot.deliveryTime !== null && !isRecord(snapshot.deliveryTime)) {
    throw new Error('deliveryTime must be a record or null');
  }
  const setTime = snapshot.deliveryTime?.setTime ?? null;
  if (setTime !== null && typeof setTime !== 'string') {
    throw new Error('deliveryTime/setTime must be text');
  }

  const ids = new Set();
  const dishesByName = new Map();
  const dishes = source.map(([key, dish], sortOrder) => {
    const path = `menu/${key}`;
    if (!isRecord(dish)) throw new Error(`${path} must be a dish`);

    const name = requiredText(dish.name, `${path}/name`);
    const category = requiredText(dish.category, `${path}/category`);
    // The legacy array moves items on edits and deletes. Its indices are not IDs.
    const id = `legacy-${createHash('sha256').update(JSON.stringify([category, name])).digest('hex')}`;
    if (ids.has(id)) throw new Error(`${path} duplicates a dish name in the same category`);
    ids.add(id);
    const matchingNames = dishesByName.get(name) ?? [];
    matchingNames.push({ id, category });
    dishesByName.set(name, matchingNames);

    const availability = Object.fromEntries(weekdays.map((day) => [day, flag(dish[day], `${path}/${day}`)]));
    const addonNames = entries(dish.addons ?? [], `${path}/addons`);
    const priceHalf = dish.priceHalf == null || dish.priceHalf === '' ? null : price(dish.priceHalf, `${path}/priceHalf`);
    return {
      id,
      path,
      addonNames,
      data: {
        name,
        category,
        sortOrder,
        priceFull: price(dish.priceFull, `${path}/priceFull`),
        priceHalf: priceHalf || null,
        image: image(dish.image, `${path}/image`),
        availability,
        kitchen1: flag(dish.kitchen1, `${path}/kitchen1`),
        kitchen2: flag(dish.kitchen2, `${path}/kitchen2`),
      },
    };
  });

  const referencedAddons = new Set();
  const items = dishes.map(({ id, path, addonNames, data }) => {
    const addonIds = addonNames.map(([key, name]) => {
      const matches = dishesByName.get(requiredText(name, `${path}/addons/${key}`));
      if (matches?.length !== 1 || matches[0].category !== 'Гарниры' || matches[0].id === id) {
        throw new Error(`${path}/addons/${key} must resolve to one distinct side dish`);
      }
      referencedAddons.add(matches[0].id);
      return matches[0].id;
    });
    return { id, data: { ...data, addonIds: [...new Set(addonIds)] } };
  });

  for (const item of items) {
    item.data.active = Object.values(item.data.availability).some(Boolean) || referencedAddons.has(item.id);
  }

  return { items, delivery: { setTime } };
}

export async function checkLegacyImages(items, request = fetch) {
  const usesByUrl = new Map();
  for (const { id, data } of items) {
    if (!data.image) continue;
    const uses = usesByUrl.get(data.image) ?? [];
    uses.push(id);
    usesByUrl.set(data.image, uses);
  }

  const failures = [];
  const pending = usesByUrl.entries();
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (const [url, dishIds] of pending) {
      const { origin, pathname } = new URL(url);
      if (origin !== 'https://firebasestorage.googleapis.com' || !pathname.startsWith('/v0/b/canteen-581c0.appspot.com/o/')) {
        failures.push({ dishIds, reason: 'Outside the legacy image bucket' });
        continue;
      }

      try {
        const response = await request(url, {
          headers: { Range: 'bytes=0-0' },
          redirect: 'error',
          signal: AbortSignal.timeout(10_000),
        });
        const isImage = response.headers.get('content-type')?.startsWith('image/');
        await response.body?.cancel();
        if (!response.ok || !isImage) {
          failures.push({ dishIds, reason: response.ok ? 'Response is not an image' : `HTTP ${response.status}` });
        }
      } catch {
        failures.push({ dishIds, reason: 'Image request failed' });
      }
    }
  }));

  return { checked: usesByUrl.size, accessible: usesByUrl.size - failures.length, failures };
}
