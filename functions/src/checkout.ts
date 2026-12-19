import { createHash } from 'node:crypto';
import { FieldValue, type Firestore } from 'firebase-admin/firestore';
import { HttpsError } from 'firebase-functions/v2/https';
import { z } from 'zod';
import { dishId, tenge, validateInput, type CatalogDish } from './catalog.js';
import { getMenuDate, getMenuDayOptions } from './menu-schedule.mjs';

const quantity = z.number().int().min(1).max(100);
const addon = z.strictObject({ id: dishId, quantity });
const line = z.strictObject({
  dishId,
  portion: z.enum(['full', 'half']),
  quantity,
  addons: z.array(addon).max(30).refine((items) => new Set(items.map(({ id }) => id)).size === items.length),
});
const phone = z.string().trim().max(35).regex(/^\+?[\d\s().-]+$/)
  .transform((value) => value.replace(/[\s().-]/g, ''))
  .pipe(z.string().regex(/^\+?\d{10,15}$/));

const checkoutSchema = z.strictObject({
  requestId: z.uuidv4(),
  deliveryDate: z.iso.date(),
  expectedTotal: z.number().int().nonnegative(),
  contact: z.strictObject({
    name: z.string().trim().min(1).max(100),
    phone,
    address: z.string().trim().min(1).max(300),
    note: z.string().trim().max(500),
  }),
  lines: z.array(line).min(1).max(100).refine((items) =>
    new Set(items.map(({ dishId, portion }) => dishId + ':' + portion)).size === items.length
    && items.reduce((count, item) => count + 1 + item.addons.length, 0) <= 500),
});

export interface OrderReceipt {
  orderId: string;
  total: number;
  deliveryDate: string;
  currency: 'KZT';
}

function hash(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

function menuConflict() {
  return new HttpsError('failed-precondition', 'Состав меню изменился. Проверьте блюда в корзине.', { reason: 'menu-changed' });
}

function catalogPrice(price: unknown) {
  const parsed = tenge.safeParse(price);
  if (!parsed.success) throw menuConflict();
  return parsed.data;
}

export async function storeCheckout(db: Firestore, uid: string, data: unknown, now = new Date()): Promise<OrderReceipt> {
  const request = validateInput(checkoutSchema, data);
  const orderId = hash(JSON.stringify([uid, request.requestId]));
  const requestHash = hash(JSON.stringify(request));
  const order = db.collection('orders').doc(orderId);

  return db.runTransaction(async (transaction) => {
    const existing = await transaction.get(order);
    if (existing.exists) {
      if (existing.get('requestHash') !== requestHash) {
        throw new HttpsError('already-exists', 'Этот номер попытки уже использован для другого заказа.');
      }
      return existing.get('receipt') as OrderReceipt;
    }

    // The staging storefront runs on hosts that offer tomorrow's menu.
    const [day] = getMenuDayOptions('', now);
    if (request.deliveryDate !== getMenuDate(now, day.offset)) {
      throw new HttpsError('failed-precondition', 'Выберите актуальную дату в меню.', { reason: 'date-changed' });
    }

    const menu = db.collection('menuItems');
    const ids = new Set(request.lines.flatMap(({ dishId, addons }) => [dishId, ...addons.map(({ id }) => id)]));
    const documents = await transaction.getAll(...Array.from(ids, (id) => menu.doc(id)));
    const dishes = new Map(documents.map((doc) => [doc.id, doc.data() as CatalogDish | undefined]));

    const lines = request.lines.map((item) => {
      const dish = dishes.get(item.dishId);
      if (!dish?.active || dish.archived || !dish.availability?.[day.weekday]) throw menuConflict();
      const unitPrice = catalogPrice(item.portion === 'half' ? dish.priceHalf : dish.priceFull);
      const addons = item.addons.map(({ id, quantity }) => {
        const side = dishes.get(id);
        if (!dish.addonIds?.includes(id) || !side?.active || side.archived || side.category !== 'Гарниры') {
          throw menuConflict();
        }
        return { dishId: id, name: side.name, quantity, unitPrice: catalogPrice(side.priceFull) };
      });
      const kitchens = [
        ...(dish.kitchen1 ? ['kitchen1'] : []),
        ...(dish.kitchen2 ? ['kitchen2'] : []),
      ];
      const total = unitPrice * item.quantity + addons.reduce((sum, side) => sum + side.quantity * side.unitPrice, 0);
      return { dishId: item.dishId, name: dish.name, portion: item.portion, quantity: item.quantity, unitPrice, addons, kitchens, total };
    });

    const total = lines.reduce((sum, item) => sum + item.total, 0);
    if (total !== request.expectedTotal) {
      throw new HttpsError('failed-precondition', 'Цены изменились. Подтвердите новую сумму.', { reason: 'price-changed', total });
    }

    const receipt: OrderReceipt = { orderId, total, deliveryDate: request.deliveryDate, currency: 'KZT' };
    transaction.create(order, {
      receipt, requestHash, createdBy: uid, contact: request.contact, lines,
      deliveryDate: request.deliveryDate, total, currency: receipt.currency,
      environment: 'staging', status: 'received', createdAt: FieldValue.serverTimestamp(),
    });
    return receipt;
  });
}
