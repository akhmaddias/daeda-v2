import type { weekdays } from './menu-schedule.mjs';

export type Weekday = (typeof weekdays)[number];

export interface MenuItem {
  id: string;
  name: string;
  category: string;
  sortOrder: number;
  priceFull: number;
  priceHalf: number | null;
  image: string | null;
  availability: Record<Weekday, boolean>;
  addonIds: string[];
}

export const categoryOrder = [
  'Салаты и закуски', 'Первые блюда', 'Вторые блюда', 'Гарниры',
  'Выпечка', 'Напитки', 'Соусы', 'Приборы',
];

export const dayNames: Record<Weekday, string> = {
  monday: 'Понедельник',
  tuesday: 'Вторник',
  wednesday: 'Среда',
  thursday: 'Четверг',
  friday: 'Пятница',
  saturday: 'Суббота',
  sunday: 'Воскресенье',
};

const tenge = new Intl.NumberFormat('ru-KZ');

export function formatPrice(amount: number) {
  return `${tenge.format(amount)} ₸`;
}
