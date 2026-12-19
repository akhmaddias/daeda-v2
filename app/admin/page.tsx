import type { Metadata } from 'next';
import { io } from 'next/cache';
import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { StaffMenu } from '@/components/staff-menu';
import { getBrowserFirebaseConfig } from '@/lib/firebase-config';

export const metadata: Metadata = { title: 'Управление меню' };

async function AdminContent() {
  await io();
  const config = getBrowserFirebaseConfig();
  if (!config) redirect('/login');
  return <StaffMenu config={config} />;
}

export default function AdminPage() {
  return (
    <main className="page-width space-y-5 py-6 sm:py-10">
      <h1 className="text-4xl font-bold tracking-tight text-primary">Управление меню</h1>
      <Suspense fallback={<p role="status">Загружаем каталог…</p>}><AdminContent /></Suspense>
    </main>
  );
}
