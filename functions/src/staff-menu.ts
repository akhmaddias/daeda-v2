import type { Firestore } from 'firebase-admin/firestore';
import { getDownloadURL, type Storage } from 'firebase-admin/storage';
import { HttpsError } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { dishId, scheduleFields, tenge, validateInput, type CatalogDish } from './catalog.js';

const fields = {
  id: dishId,
  revision: z.number().int().nonnegative().nullable(),
  ...scheduleFields,
};
const staffEdit = z.strictObject({ action: z.literal('schedule'), ...fields });
const adminEdit = z.strictObject({
  action: z.literal('details'),
  ...fields,
  name: z.string().trim().min(1).max(160),
  category: z.string().trim().min(1).max(80),
  priceFull: tenge,
  priceHalf: tenge.min(1).nullable(),
  archived: z.boolean(),
  imagePath: z.string().max(220).nullable().optional(),
});
const menuEdit = z.discriminatedUnion('action', [staffEdit, adminEdit]);

async function resolveImage(storage: Storage, itemId: string, path: string) {
  const [folder, dish, asset, extra] = path.split('/');
  if (folder !== 'menu-images' || dish !== itemId || !z.uuidv4().safeParse(asset).success || extra !== undefined) {
    throw new HttpsError('invalid-argument', 'Выберите фотографию для этого блюда.');
  }
  const file = storage.bucket(process.env.DAEDA_FIREBASE_STORAGE_BUCKET).file(path);
  try {
    return await getDownloadURL(file);
  } catch (error) {
    if (typeof error === 'object' && error && 'code' in error && (error.code === 404 || error.code === 'storage/object-not-found')) {
      throw new HttpsError('invalid-argument', 'Загрузите фотографию перед сохранением блюда.');
    }
    throw error;
  }
}

export async function saveDish(db: Firestore, storage: Storage, role: 'staff' | 'admin', data: unknown) {
  const { action, id, revision, availability, addonIds, kitchen1, kitchen2, ...details } = validateInput(menuEdit, data);
  if (action === 'details' && role !== 'admin') {
    throw new HttpsError('permission-denied', 'Эти поля может изменить администратор.');
  }
  if (addonIds.includes(id)) throw new HttpsError('invalid-argument', 'Блюдо не может быть своим гарниром.');

  // Resolve the immutable upload before opening the Firestore transaction.
  const catalogDetails = 'name' in details ? details : undefined;
  const imagePath = catalogDetails?.imagePath;
  const image = typeof imagePath === 'string' ? await resolveImage(storage, id, imagePath) : imagePath;

  const menu = db.collection('menuItems');
  const reference = menu.doc(id);
  return db.runTransaction(async (transaction) => {
    const current = await transaction.get(reference);
    const existing = current.data() as CatalogDish | undefined;
    const actualRevision = existing ? (existing.revision ?? 0) : null;
    if (actualRevision !== revision) {
      throw new HttpsError('aborted', 'Блюдо уже изменилось. Откройте его заново и повторите правку.');
    }
    if (!existing && !catalogDetails) {
      throw new HttpsError('not-found', 'Блюдо не найдено.');
    }
    if (action === 'schedule' && existing?.archived) {
      throw new HttpsError('failed-precondition', 'Сначала восстановите блюдо из архива.');
    }

    const previouslyLinked = new Set(existing?.addonIds ?? []);
    const newAddonIds = addonIds.filter((addonId) => !previouslyLinked.has(addonId));
    if (newAddonIds.length) {
      const sides = await transaction.getAll(...newAddonIds.map((addonId) => menu.doc(addonId)));
      if (sides.some((side) => side.get('category') !== 'Гарниры' || side.get('active') !== true || side.get('archived') === true)) {
        throw new HttpsError('invalid-argument', 'Выберите доступные гарниры.');
      }
    }

    const category = catalogDetails?.category ?? existing?.category;
    if (existing?.category === 'Гарниры' && category !== 'Гарниры') {
      const links = await transaction.get(menu.where('addonIds', 'array-contains', id).limit(1));
      if (!links.empty) {
        throw new HttpsError('failed-precondition', 'Снимите этот гарнир с других блюд перед сменой категории.');
      }
    }
    const archived = catalogDetails?.archived ?? existing?.archived ?? false;
    const nextRevision = (actualRevision ?? 0) + 1;
    const updated = {
      availability, addonIds, kitchen1, kitchen2,
      active: !archived && (category === 'Гарниры' || Object.values(availability).some(Boolean)),
      revision: nextRevision,
      ...(catalogDetails && {
        name: catalogDetails.name, category: catalogDetails.category, archived,
        priceFull: catalogDetails.priceFull, priceHalf: catalogDetails.priceHalf,
      }),
      ...(image !== undefined && { image, imagePath }),
    };

    if (existing) transaction.update(reference, updated);
    else transaction.create(reference, { image: null, sortOrder: Date.now(), ...updated });

    return { id, revision: nextRevision };
  });
}
