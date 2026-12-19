import type { Metadata } from 'next';
import { io } from 'next/cache';
import { headers } from 'next/headers';
import Link from 'next/link';
import { Suspense } from 'react';
import { CalendarDays, Utensils } from 'lucide-react';
import { MenuCatalog } from '@/components/menu-catalog';
import { readMenu } from '@/lib/firestore-menu';
import { getMenuDate, getMenuDayOptions } from '@/lib/menu-schedule.mjs';

export const metadata: Metadata = { title: 'Меню' };

async function MenuContent({ searchParams }: Pick<PageProps<'/menu'>, 'searchParams'>) {
  await io();
  const [params, requestHeaders] = await Promise.all([searchParams, headers()]);
  const weekly = params.view === 'week' || (Array.isArray(params.view) && params.view[0] === 'week');
  const now = new Date();
  const days = getMenuDayOptions(requestHeaders.get('host') ?? '', now).map((day) => ({
    ...day, date: getMenuDate(now, day.offset),
  }));

  const items = await readMenu().catch((error: unknown) => {
    console.error('Could not read the storefront catalog', error);
    return null;
  });

  const views = [
    { href: '/menu', icon: Utensils, text: 'Заказать обед', active: !weekly },
    { href: '/menu?view=week', icon: CalendarDays, text: 'Меню на неделю', active: weekly },
  ];

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-3xl border bg-secondary px-5 py-6 sm:px-8 sm:py-8">
        <div>
          <p className="mb-2 text-sm font-medium text-muted-foreground">Доставка обедов в Алматы</p>
          <h1 className="text-4xl font-bold tracking-tight text-primary sm:text-5xl">{weekly ? 'Меню на неделю' : 'Меню'}</h1>
        </div>
        <nav aria-label="Вид меню" className="grid w-full max-w-sm grid-cols-2 gap-1 rounded-2xl border bg-card p-1 sm:w-auto">
          {views.map(({ href, icon: Icon, text, active }) => (
            <Link key={href} href={href} aria-current={active ? 'page' : undefined} className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-center text-xs font-semibold text-primary hover:bg-secondary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground sm:gap-2 sm:px-3 sm:text-sm">
              <Icon size={16} className="shrink-0" aria-hidden /> {text}
            </Link>
          ))}
        </nav>
      </div>
      {items ? <MenuCatalog key={weekly ? 'week' : 'order'} items={items} days={days} weekly={weekly} /> : (
        <p role="status" className="rounded-2xl border bg-card px-5 py-6 text-muted-foreground">
          Меню временно недоступно. По вопросам обращайтесь по телефону{' '}
          <a href="tel:+77085293662" className="font-semibold text-primary underline">+7 708 529 36 62</a>.
        </p>
      )}
    </>
  );
}

export default function MenuPage({ searchParams }: PageProps<'/menu'>) {
  return (
    <main className="page-width py-6 sm:py-10">
      <Suspense fallback={<p role="status" className="rounded-3xl border bg-secondary px-5 py-10 text-primary">Загружаем меню…</p>}>
        <MenuContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
