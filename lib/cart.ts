'use client';

import { useSyncExternalStore } from 'react';
import type { MenuItem } from './catalog';

export type Portion = 'full' | 'half';

interface CartAddon {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

export interface CartLine {
  dishId: string;
  name: string;
  portion: Portion;
  price: number;
  quantity: number;
  addons: CartAddon[];
}

export interface Cart {
  date: string | null;
  lines: CartLine[];
}

const key = 'daeda-cart-v1';
const changeEvent = 'daeda:cart-change';
const empty: Cart = { date: null, lines: [] };

let rawSnapshot: string | null | undefined;
let snapshot = empty;

function isCartLine(line: CartLine) {
  return line && typeof line.dishId === 'string' && typeof line.name === 'string'
    && (line.portion === 'full' || line.portion === 'half')
    && Number.isFinite(line.price) && Number.isSafeInteger(line.quantity) && line.quantity > 0
    && Array.isArray(line.addons) && line.addons.every((addon) => addon && typeof addon.id === 'string'
      && typeof addon.name === 'string' && Number.isFinite(addon.price)
      && Number.isSafeInteger(addon.quantity) && addon.quantity > 0);
}

function getSnapshot() {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw !== rawSnapshot) {
      rawSnapshot = raw;
      snapshot = empty;
      const saved: Cart | null = raw ? JSON.parse(raw) : null;
      if (typeof saved?.date === 'string' && Array.isArray(saved.lines) && saved.lines.every(isCartLine)) {
        snapshot = saved;
      }
    }
  } catch {
    // The in-memory basket remains usable if storage is unavailable.
  }
  return snapshot;
}

function subscribe(callback: () => void) {
  window.addEventListener(changeEvent, callback);
  window.addEventListener('storage', callback);
  return () => {
    window.removeEventListener(changeEvent, callback);
    window.removeEventListener('storage', callback);
  };
}

export function useCart() {
  return useSyncExternalStore(subscribe, getSnapshot, () => empty);
}

function saveCart(cart: Cart) {
  snapshot = cart;
  try {
    const raw = JSON.stringify(cart);
    window.localStorage.setItem(key, raw);
    rawSnapshot = raw;
  } catch {
    // Keep updates in memory when the browser disallows writes.
  }
  window.dispatchEvent(new Event(changeEvent));
}

export function clearCart() {
  saveCart(empty);
}

export function clearSavedCart(sentCart: Cart) {
  if (getSnapshot() === sentCart) clearCart();
}

export function adjustLine(date: string, item: CartLine, change: number) {
  const cart = getSnapshot();
  const lines = cart.date === date ? [...cart.lines] : [];
  const index = lines.findIndex((line) => line.dishId === item.dishId && line.portion === item.portion);
  const existing = lines[index];
  const quantity = (existing?.quantity ?? 0) + change;

  if (quantity > 0) {
    const updated = { ...item, quantity, addons: existing?.addons ?? [] };
    if (existing) lines[index] = updated;
    else lines.push(updated);
  } else if (existing) {
    lines.splice(index, 1);
  }

  saveCart(lines.length ? { date, lines } : empty);
}

export function adjustAddon(line: CartLine, addon: Pick<MenuItem, 'id' | 'name' | 'priceFull'>, change: number) {
  const cart = getSnapshot();
  const lines = cart.lines.map((entry) => {
    if (entry.dishId !== line.dishId || entry.portion !== line.portion) return entry;

    const selected = entry.addons.find((side) => side.id === addon.id);
    const quantity = (selected?.quantity ?? 0) + change;
    const addons = entry.addons.filter((side) => side.id !== addon.id);
    if (quantity > 0) addons.push({ id: addon.id, name: addon.name, price: addon.priceFull, quantity });
    return { ...entry, addons };
  });
  saveCart({ ...cart, lines });
}

export function lineTotal(line: CartLine) {
  return line.price * line.quantity + line.addons.reduce((sum, addon) => sum + addon.price * addon.quantity, 0);
}

export function cartTotal(cart: Cart) {
  return cart.lines.reduce((sum, line) => sum + lineTotal(line), 0);
}
