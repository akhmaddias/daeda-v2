import type { Metadata } from 'next';
import { io } from 'next/cache';
import { Suspense } from 'react';
import { CartView } from '@/components/cart-view';
import { getBrowserFirebaseConfig } from '@/lib/firebase-config';

export const metadata: Metadata = { title: 'Корзина' };

async function CartContent() {
  await io();
  const config = getBrowserFirebaseConfig();
  return <CartView checkoutConfig={config?.stagingCheckout ? config : null} />;
}

export default function CartPage() {
  return (
    <Suspense fallback={<main className="page-width py-6 sm:py-10"><h1 className="text-4xl font-bold text-primary">Корзина</h1></main>}>
      <CartContent />
    </Suspense>
  );
}
