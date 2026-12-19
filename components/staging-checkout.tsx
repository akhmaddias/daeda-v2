'use client';

import { useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { httpsCallable } from 'firebase/functions';
import type { BrowserFirebaseConfig } from '@/lib/firebase-config';
import { browserFirebase, firebaseMessage, useFirebaseSession } from '@/lib/firebase-client';
import { cartTotal, type Cart } from '@/lib/cart';
import { formatPrice } from '@/lib/catalog';
import { fieldClass } from './firebase-login';
import { Button } from './ui/button';

export interface CheckoutReceipt {
  orderId: string;
  total: number;
  deliveryDate: string;
  currency: 'KZT';
}

const attemptKey = 'daeda-staging-checkout-attempt';
type Attempt = { fingerprint: string; id: string };

async function attemptFor(payload: object, previous: Attempt | null): Promise<Attempt> {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const fingerprint = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)))
    .map((byte) => byte.toString(16).padStart(2, '0')).join('');
  if (previous?.fingerprint === fingerprint) return previous;

  try {
    const raw = window.sessionStorage.getItem(attemptKey);
    const stored: Attempt | null = raw ? JSON.parse(raw) : null;
    if (stored?.fingerprint === fingerprint && typeof stored.id === 'string') return stored;
  } catch {
    // The in-memory attempt also supports retry when storage is unavailable.
  }

  const attempt = { fingerprint, id: crypto.randomUUID() };
  try {
    window.sessionStorage.setItem(attemptKey, JSON.stringify(attempt));
  } catch {
    // Reuse this attempt for retries while the form remains open.
  }
  return attempt;
}

export function StagingCheckout({ config, cart, onSaved }: {
  config: BrowserFirebaseConfig;
  cart: Cart;
  onSaved: (receipt: CheckoutReceipt, sentCart: Cart) => void;
}) {
  const session = useFirebaseSession(config);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [adjusted, setAdjusted] = useState<{ cart: Cart; total: number } | null>(null);
  const pending = useRef(false);
  const attempt = useRef<Attempt | null>(null);
  const quote = adjusted?.cart === cart ? adjusted.total : undefined;

  if (!session) return <p role="status" className="text-sm">Проверяем доступ к оформлению…</p>;
  if (!session.tester) return (
    <Link className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline" href="/login?next=cart">
      {session.user ? 'Сменить учётную запись для теста' : 'Войти для тестового заказа'}
    </Link>
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending.current || !cart.date || !session?.user) return;
    const fields = new FormData(event.currentTarget);
    setError('');
    pending.current = true;
    setBusy(true);

    try {
      const payload = {
        deliveryDate: cart.date,
        expectedTotal: quote ?? cartTotal(cart),
        contact: {
          name: String(fields.get('name') ?? ''),
          phone: String(fields.get('phone') ?? ''),
          address: String(fields.get('address') ?? ''),
          note: String(fields.get('note') ?? ''),
        },
        lines: cart.lines.map(({ dishId, portion, quantity, addons }) => ({
          dishId, portion, quantity, addons: addons.map(({ id, quantity }) => ({ id, quantity })),
        })),
      };

      attempt.current = await attemptFor({ tester: session.user.uid, ...payload }, attempt.current);
      const place = httpsCallable<typeof payload & { requestId: string }, CheckoutReceipt>(browserFirebase(config).functions, 'checkout');
      const { data } = await place({ ...payload, requestId: attempt.current.id });
      attempt.current = null;
      try {
        window.sessionStorage.removeItem(attemptKey);
      } catch {
        // The server has already stored the order and returned its receipt.
      }
      onSaved(data, cart);
    } catch (error) {
      if (error instanceof Error && 'details' in error && typeof error.details === 'object' && error.details
        && 'reason' in error.details && error.details.reason === 'price-changed'
        && 'total' in error.details && typeof error.details.total === 'number') {
        setAdjusted({ cart, total: error.details.total });
      }
      setError(firebaseMessage(error, 'Подтверждение не получено. Повторите отправку с теми же данными.'));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} onChange={() => setAdjusted(null)} className="space-y-3 border-t pt-3">
      <p className="font-semibold text-primary">Тестовый заказ</p>
      <p className="text-sm text-muted-foreground">Введите тестовые данные. Заказ не передаётся на кухню.</p>
      <fieldset disabled={busy} className="space-y-3 text-sm">
        <label className="block">Имя<input name="name" required maxLength={100} className={fieldClass} /></label>
        <label className="block">Телефон<input name="phone" type="tel" required maxLength={35} className={fieldClass} /></label>
        <label className="block">Адрес доставки<input name="address" required maxLength={300} className={fieldClass} /></label>
        <label className="block">Комментарий <span className="text-muted-foreground">(необязательно)</span><textarea name="note" rows={2} maxLength={500} className={fieldClass} /></label>
        {quote !== undefined && <p className="font-semibold">Новая сумма · {formatPrice(quote)}</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" className="min-h-11 w-full whitespace-normal" disabled={busy}>
          {busy ? 'Сохраняем заказ…' : quote !== undefined ? 'Подтвердить новую сумму' : 'Сохранить тестовый заказ'}
        </Button>
      </fieldset>
    </form>
  );
}
