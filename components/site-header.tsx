'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '@/lib/cart';

const navigation = [
  { href: '/menu', label: 'Меню' },
  { href: '/delivery', label: 'Доставка и контакты' },
  { href: '/korp-eda', label: 'Компаниям' },
  { href: '/snacks', label: 'Снеки' },
];

export function SiteHeader() {
  const pathname = usePathname();
  const cart = useCart();
  const count = cart.lines.reduce((sum, line) => sum + line.quantity, 0);

  return (
    <header className="border-b bg-card">
      <div className="page-width grid grid-cols-[1fr_auto] items-center gap-x-5 md:flex md:min-h-20 md:justify-between">
        <Link href="/menu" className="flex w-fit items-center gap-2.5 py-2.5 font-bold text-primary" aria-label="Да! Еда — меню">
          <Image src="/daeda-logo.png" alt="" width={48} height={48} className="size-11 object-contain md:size-12" loading="eager" />
          <span className="text-lg tracking-tight">Да! Еда</span>
        </Link>
        <nav aria-label="Основная навигация" className="order-last col-span-2 flex max-w-full items-center gap-x-4 overflow-x-auto text-sm font-medium md:order-0 md:gap-x-7">
          {navigation.map(({ href, label }) => {
            const current = pathname === href || (pathname === '/' && href === '/menu');
            return (
              <Link key={href} href={href} aria-current={current ? 'page' : undefined} className="shrink-0 border-b-2 border-transparent py-2.5 text-muted-foreground hover:text-primary aria-[current=page]:border-primary aria-[current=page]:text-primary md:py-4">
                {label}
              </Link>
            );
          })}
        </nav>
        <Link href="/cart" aria-current={pathname === '/cart' ? 'page' : undefined} className="flex min-h-11 items-center gap-2 rounded-full bg-secondary px-4 text-sm font-semibold text-primary hover:bg-accent">
          <ShoppingBag size={17} aria-hidden />
          <span>Корзина</span>
          {count > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-primary px-1 text-xs leading-5 text-primary-foreground">{count}</span>}
        </Link>
      </div>
    </header>
  );
}
