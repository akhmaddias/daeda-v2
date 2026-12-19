import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Корпоративным клиентам' };

export default function CorporatePage() {
  return (
    <main className="page-width py-6 sm:py-10">
      <section className="max-w-3xl space-y-5 rounded-3xl border bg-card p-6 sm:p-8">
        <h1 className="text-3xl font-bold tracking-tight text-primary sm:text-4xl">Корпоративным клиентам</h1>
        <p>Доставляем обеды в офисы в Алматы. В меню есть салаты, супы, горячие блюда и выпечка. Принимаем заказы на обеды для команд, офисных встреч и мероприятий.</p>
        <p>Обсудите количество порций и время доставки по телефону <a className="font-semibold text-primary underline" href="tel:+77085293662">+7 708 529 36 62</a> или в <a className="font-semibold text-primary underline" href="https://wa.me/77085293662">WhatsApp</a>.</p>
        <div className="flex flex-wrap gap-3">
          <Link className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 font-semibold text-primary-foreground" href="/menu">Посмотреть меню</Link>
          <Link className="inline-flex min-h-11 items-center rounded-full bg-secondary px-4 font-semibold text-primary" href="/delivery#contacts">Связаться с нами</Link>
        </div>
      </section>
    </main>
  );
}
