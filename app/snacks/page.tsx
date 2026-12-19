import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Снеки' };

export default function SnacksPage() {
  return (
    <main className="page-width py-6 sm:py-10">
      <section className="max-w-3xl space-y-5 rounded-3xl border bg-card p-6 sm:p-8">
        <h1 className="text-3xl font-bold tracking-tight text-primary sm:text-4xl">Снеки</h1>
        <p>Сэндвичи, хот-доги, мини-пицца и свежая выпечка для быстрого перекуса. Работаем с магазинами, кофейнями и супермаркетами.</p>
        <p>Уточните ассортимент, цены, условия доставки и самовывоза по телефону <a className="font-semibold text-primary underline" href="tel:+77085293662">+7 708 529 36 62</a> или в <a className="font-semibold text-primary underline" href="https://wa.me/77085293662">WhatsApp</a>.</p>
        <Link className="inline-flex min-h-11 items-center rounded-full bg-primary px-4 font-semibold text-primary-foreground" href="/delivery#contacts">Контакты</Link>
      </section>
    </main>
  );
}
