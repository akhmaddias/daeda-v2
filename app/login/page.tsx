import type { Metadata } from 'next';
import { io } from 'next/cache';
import { Suspense } from 'react';
import { FirebaseLogin } from '@/components/firebase-login';
import { getBrowserFirebaseConfig } from '@/lib/firebase-config';

export const metadata: Metadata = { title: 'Вход' };

async function LoginContent({ searchParams }: Pick<PageProps<'/login'>, 'searchParams'>) {
  await io();
  const config = getBrowserFirebaseConfig();
  const checkout = (await searchParams).next === 'cart' && config?.stagingCheckout;
  return (
    <section className="max-w-xl space-y-4 rounded-3xl border bg-card p-6 sm:p-8">
      <h1 className="text-3xl font-bold tracking-tight text-primary">{checkout ? 'Вход для тестового заказа' : 'Вход для сотрудников'}</h1>
      {config ? <FirebaseLogin config={config} destination={checkout ? '/cart' : '/admin'} /> : (
        <>
          <p>Вход и управление меню доступны на действующем сайте.</p>
          <a className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 font-semibold text-primary-foreground" href="https://menu.daeda.kz/#/login">Открыть действующий сайт</a>
        </>
      )}
    </section>
  );
}

export default function LoginPage({ searchParams }: PageProps<'/login'>) {
  return (
    <main className="page-width py-6 sm:py-10">
      <Suspense fallback={<p role="status">Загружаем вход…</p>}>
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
