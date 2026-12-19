'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowLeft, ShoppingBag } from 'lucide-react';
import { adjustAddon, adjustLine, cartTotal, clearSavedCart, lineTotal, useCart } from '@/lib/cart';
import { formatPrice } from '@/lib/catalog';
import type { BrowserFirebaseConfig } from '@/lib/firebase-config';
import { QuantityControl } from '@/components/quantity-control';
import { StagingCheckout, type CheckoutReceipt } from '@/components/staging-checkout';

const dateFormatter = new Intl.DateTimeFormat('ru-KZ', {
  day: 'numeric', month: 'long', weekday: 'long', timeZone: 'UTC',
});

export function CartView({ checkoutConfig }: { checkoutConfig: BrowserFirebaseConfig | null }) {
  const cart = useCart();
  const [receipt, setReceipt] = useState<CheckoutReceipt | null>(null);
  const date = cart.date;
  const menuLink = (
    <Link href="/menu" className="inline-flex min-h-11 items-center gap-2 font-semibold text-primary hover:underline">
      <ArrowLeft size={16} aria-hidden /> К меню
    </Link>
  );

  return (
    <main className="page-width py-6 sm:py-10">
      {menuLink}
      <h1 className="my-4 text-4xl font-bold tracking-tight text-primary">Корзина</h1>
      {receipt && (
        <section role="status" className="mb-5 space-y-1 rounded-2xl border bg-secondary p-5">
          <h2 className="font-semibold text-primary">Тестовый заказ сохранён</h2>
          <p className="break-all text-sm text-muted-foreground">Номер заказа · {receipt.orderId}</p>
          <p className="font-semibold">{formatPrice(receipt.total)}</p>
        </section>
      )}
      {date && cart.lines.length ? (
        <div className="grid gap-5 lg:grid-cols-[1fr_19rem]">
          <section aria-label="Блюда в корзине" className="divide-y overflow-hidden rounded-2xl border bg-card">
            {cart.lines.map((line) => {
              const portion = line.portion === 'half' ? 'Половина порции' : 'Полная порция';
              return (
                <article key={`${line.dishId}-${line.portion}`} className="space-y-3 px-4 py-4 sm:px-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-semibold">{line.name}</h2>
                      <p className="text-sm text-muted-foreground">{portion} · {formatPrice(line.price)}</p>
                    </div>
                    <QuantityControl label={`${line.name} · ${portion}`} quantity={line.quantity} onChange={(change) => adjustLine(date, line, change)} />
                  </div>
                  {line.addons.map((addon) => (
                    <div key={addon.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted p-2.5 sm:pl-4">
                      <div>
                        <p className="text-sm font-medium">{addon.name}</p>
                        <p className="text-sm text-muted-foreground">{formatPrice(addon.price)}</p>
                      </div>
                      <QuantityControl label={`${addon.name} к блюду «${line.name}» · ${portion}`} quantity={addon.quantity} onChange={(change) => adjustAddon(line, { ...addon, priceFull: addon.price }, change)} />
                    </div>
                  ))}
                  <p className="text-right font-semibold text-primary">{formatPrice(lineTotal(line))}</p>
                </article>
              );
            })}
          </section>
          <section aria-label="Итог корзины" className="h-fit space-y-3 rounded-2xl border bg-secondary px-5 py-5">
            <p className="text-sm text-muted-foreground">День доставки · {dateFormatter.format(new Date(`${date}T00:00:00Z`))}</p>
            <div className="flex items-baseline justify-between gap-3 text-xl font-bold text-primary"><span>Итого</span><span>{formatPrice(cartTotal(cart))}</span></div>
            {checkoutConfig ? (
              <StagingCheckout config={checkoutConfig} cart={cart} onSaved={(saved, sentCart) => {
                setReceipt(saved);
                clearSavedCart(sentCart);
              }} />
            ) : <p className="border-t pt-3 text-sm text-muted-foreground">Онлайн-оформление пока недоступно.</p>}
          </section>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl border bg-card px-5 py-8 text-muted-foreground">
          <ShoppingBag size={22} aria-hidden />
          <p>Корзина пуста. Добавьте блюда из меню.</p>
        </div>
      )}
    </main>
  );
}
