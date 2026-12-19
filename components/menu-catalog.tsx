'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, CalendarDays, ShoppingBag, Soup } from 'lucide-react';
import { categoryOrder, dayNames, formatPrice, type MenuItem, type Weekday } from '@/lib/catalog';
import { adjustAddon, adjustLine, cartTotal, clearCart, useCart, type CartLine, type Portion } from '@/lib/cart';
import { weekdays } from '@/lib/menu-schedule.mjs';
import { Button } from './ui/button';
import { QuantityControl } from './quantity-control';

export interface MenuDay {
  date: string;
  weekday: Weekday;
  offset: 0 | 1;
}

const portionNames = { full: 'Полная порция', half: 'Половина порции' };
const week = [...weekdays.slice(1), weekdays[0]];

function DishPhoto({ source }: { source: string | null }) {
  const [failedImage, setFailedImage] = useState<string | null>(null);
  return (
    <div className="relative flex aspect-[16/9] items-center justify-center overflow-hidden bg-secondary text-primary/45">
      {source && failedImage !== source ? (
        <Image src={source} alt="" fill unoptimized className="object-cover" sizes="(min-width: 1024px) 350px, (min-width: 640px) 48vw, 100vw" onError={() => setFailedImage(source)} />
      ) : <Soup size={46} strokeWidth={1.25} aria-hidden />}
    </div>
  );
}

function DishCard({ item, addons, date, lines }: {
  item: MenuItem;
  addons: MenuItem[];
  date: string;
  lines: CartLine[];
}) {
  const [portion, setPortion] = useState<Portion>('full');
  const price = portion === 'half' ? item.priceHalf ?? item.priceFull : item.priceFull;
  const line = lines.find((line) => line.dishId === item.id && line.portion === portion);
  const quantity = line?.quantity ?? 0;
  const adjustDish = (change: number) => adjustLine(date, {
    dishId: item.id, name: item.name, portion, price, quantity, addons: [],
  }, change);

  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card">
      <DishPhoto source={item.image} />
      <div className="flex flex-1 flex-col gap-4 p-4 lg:p-5">
        <div>
          <p className="mb-1.5 text-xs font-medium text-muted-foreground">{item.category}</p>
          <h3 className="text-lg font-semibold leading-snug tracking-tight">{item.name}</h3>
        </div>
        <div className="mt-auto space-y-3">
          {item.priceHalf != null && (
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1" role="group" aria-label={`Порция · ${item.name}`}>
              {(['full', 'half'] as const).map((option) => (
                <Button key={option} variant="ghost" aria-pressed={portion === option} className="min-h-10 min-w-0 px-1 aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm" onClick={() => setPortion(option)}>
                  {option === 'full' ? 'Полная' : 'Половина'}
                </Button>
              ))}
            </div>
          )}
          <div className="flex min-h-12 items-center justify-between gap-2">
            <p className="text-xl font-bold tracking-tight text-primary">{formatPrice(price)}</p>
            {quantity ? (
              <QuantityControl label={`${item.name} · ${portionNames[portion]}`} quantity={quantity} onChange={adjustDish} />
            ) : (
              <Button className="min-h-11 rounded-full px-4" aria-label={`В корзину · ${item.name} · ${portionNames[portion]}`} onClick={() => adjustDish(1)}>В корзину</Button>
            )}
          </div>
          {line && addons.length > 0 && (
            <div className="space-y-2 border-t pt-3">
              <p className="text-sm font-semibold">Гарниры</p>
              {addons.map((addon) => (
                <div key={addon.id} className="flex items-center justify-between gap-2">
                  <div className="min-w-0 text-sm">
                    <p>{addon.name}</p>
                    <p className="text-muted-foreground">{formatPrice(addon.priceFull)}</p>
                  </div>
                  <QuantityControl
                    label={`${addon.name} к блюду «${item.name}» · ${portionNames[portion]}`}
                    quantity={line.addons.find((side) => side.id === addon.id)?.quantity ?? 0}
                    onChange={(change) => adjustAddon(line, addon, change)}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

const filterButton = 'min-h-11 rounded-full border border-border bg-card px-4 font-medium aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground';

export function MenuCatalog({ items, days, weekly }: { items: MenuItem[]; days: MenuDay[]; weekly: boolean }) {
  const [weeklyDay, setWeeklyDay] = useState<Weekday>('monday');
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [category, setCategory] = useState<string | null>(null);
  const cart = useCart();
  const day = days.find((day) => day.date === (selectedDate ?? cart.date)) ?? days[0];
  const matchingLines = cart.date === day.date ? cart.lines : [];
  const weekday = weekly ? weeklyDay : day.weekday;
  const dailyItems = items.filter((item) => item.availability?.[weekday]);
  const dailyCategories = new Set(dailyItems.map((item) => item.category));
  const categories = [...new Set([...categoryOrder, ...dailyCategories])].filter((category) => dailyCategories.has(category));
  const selectedCategory = category && dailyCategories.has(category) ? category : null;
  const visible = (selectedCategory ? [selectedCategory] : categories).flatMap(
    (category) => dailyItems.filter((item) => item.category === category),
  );
  const byId = new Map(items.map((item) => [item.id, item]));

  function changeDate(date: string) {
    if (date === day.date) return;
    clearCart();
    setSelectedDate(date);
    setCategory(null);
  }

  return (
    <section aria-label={weekly ? 'Расписание меню' : 'Выбор блюд'} className="space-y-5">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label={weekly ? 'День недели' : 'День доставки'}>
        {weekly ? week.map((value) => (
          <Button key={value} variant="ghost" aria-pressed={weeklyDay === value} className={filterButton} onClick={() => { setWeeklyDay(value); setCategory(null); }}>
            {dayNames[value]}
          </Button>
        )) : days.map(({ date, offset }) => (
          <Button key={date} variant="ghost" aria-pressed={day.date === date} className={filterButton} onClick={() => changeDate(date)}>
            <CalendarDays aria-hidden /> {offset === 0 ? 'На сегодня' : 'На завтра'}
          </Button>
        ))}
      </div>
      {categories.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t pt-4" role="group" aria-label="Категории блюд">
          {[null, ...categories].map((value) => (
            <Button key={value ?? 'all'} variant="ghost" aria-pressed={selectedCategory === value} className="min-h-10 rounded-full px-3 aria-pressed:bg-secondary aria-pressed:font-semibold aria-pressed:text-primary" onClick={() => setCategory(value)}>
              {value ?? 'Все блюда'}
            </Button>
          ))}
        </div>
      )}
      <div>
        <h2 className={selectedCategory ? 'mb-4 text-2xl font-bold tracking-tight text-primary' : 'sr-only'}>{selectedCategory ?? 'Все блюда'}</h2>
        {visible.length === 0 ? (
          <div className="rounded-2xl border bg-card px-5 py-8 text-muted-foreground">На этот день блюда не запланированы.</div>
        ) : weekly ? (
          <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
            {visible.map((item) => (
              <li key={item.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 px-4 py-3.5 sm:px-5">
                <div>
                  <h3 className="font-semibold">{item.name}</h3>
                  <p className="text-sm text-muted-foreground">{item.category}</p>
                </div>
                <div className="text-right text-sm">
                  <p className="font-semibold text-primary">{formatPrice(item.priceFull)}</p>
                  {item.priceHalf != null && <p className="text-muted-foreground">Половина · {formatPrice(item.priceHalf)}</p>}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((item) => (
              <DishCard key={item.id} item={item} date={day.date} lines={matchingLines} addons={(item.addonIds ?? []).flatMap((id) => {
                const addon = byId.get(id);
                return addon ? [addon] : [];
              })} />
            ))}
          </div>
        )}
      </div>
      {!weekly && matchingLines.length > 0 && (
        <div className="pointer-events-none sticky bottom-4 z-10 flex justify-end">
          <Link href="/cart" className="pointer-events-auto flex min-h-12 w-full items-center justify-between gap-3 rounded-full bg-primary px-5 font-semibold text-primary-foreground shadow-lg sm:w-auto">
            <ShoppingBag size={18} aria-hidden /> <span className="mr-auto">В корзину</span> {formatPrice(cartTotal(cart))} <ArrowUpRight size={16} aria-hidden />
          </Link>
        </div>
      )}
    </section>
  );
}
