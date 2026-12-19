'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { signOut } from 'firebase/auth';
import { collection, doc, onSnapshot, setDoc } from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { ref, uploadBytes } from 'firebase/storage';
import type { BrowserFirebaseConfig } from '@/lib/firebase-config';
import { browserFirebase, firebaseMessage, useFirebaseSession } from '@/lib/firebase-client';
import { categoryOrder, dayNames, formatPrice, type MenuItem } from '@/lib/catalog';
import { weekdays } from '@/lib/menu-schedule.mjs';
import { fieldClass } from './firebase-login';
import { Button } from './ui/button';

type StaffDish = MenuItem & {
  active: boolean;
  archived?: boolean;
  kitchen1?: boolean;
  kitchen2?: boolean;
  revision?: number;
};

const week = [...weekdays.slice(1), weekdays[0]];
const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];

function DishEditor({ config, dish, items, admin, onSaved, onClose }: {
  config: BrowserFirebaseConfig;
  dish: StaffDish | null;
  items: StaffDish[];
  admin: boolean;
  onSaved: () => void;
  onClose: () => void;
}) {
  const [availability, setAvailability] = useState(() => Object.fromEntries(week.map((day) => [day, Boolean(dish?.availability?.[day])])));
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const newId = useRef<string | null>(null);
  const uploaded = useRef<{ file: File; path: string } | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const sides = items.filter((item) => item.id !== dish?.id && item.category === 'Гарниры' && (item.active || dish?.addonIds?.includes(item.id)));

  useEffect(() => { title.current?.focus(); }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const id = dish?.id ?? (newId.current ??= crypto.randomUUID());
    const client = browserFirebase(config);
    setStatus('');
    setBusy(true);

    try {
      const input = {
        id,
        revision: dish ? (dish.revision ?? 0) : null,
        availability,
        kitchen1: form.has('kitchen1'),
        kitchen2: form.has('kitchen2'),
        addonIds: form.getAll('addons').map(String),
      };

      const saveItem = httpsCallable(client.functions, 'saveMenuItem');
      if (admin) {
        let imagePath: string | null | undefined;
        const file = form.get('image');
        if (file instanceof File && file.size) {
          if (!imageTypes.includes(file.type) || file.size > 8 * 1024 * 1024) {
            setStatus('Выберите изображение JPEG, PNG или WebP размером до 8 МБ.');
            return;
          }
          if (uploaded.current?.file !== file) {
            const path = 'menu-images/' + id + '/' + crypto.randomUUID();
            await uploadBytes(ref(client.storage, path), file, { contentType: file.type });
            uploaded.current = { file, path };
          }
          imagePath = uploaded.current.path;
        } else if (form.has('removeImage')) {
          imagePath = null;
        }

        const half = String(form.get('priceHalf') ?? '');
        await saveItem({
          ...input, action: 'details', name: form.get('name'), category: form.get('category'),
          priceFull: Number(form.get('priceFull')), priceHalf: half === '' ? null : Number(half),
          archived: form.has('archived'), ...(imagePath !== undefined && { imagePath }),
        });
      } else {
        await saveItem({ ...input, action: 'schedule' });
      }
      onSaved();
    } catch (error) {
      setStatus(firebaseMessage(error, 'Не удалось сохранить блюдо. Повторите попытку.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-5 rounded-2xl border bg-card p-4 sm:p-6">
      <h2 ref={title} tabIndex={-1} className="text-xl font-semibold text-primary">{dish?.name ?? 'Новое блюдо'}</h2>
      <fieldset disabled={busy} className="min-w-0 space-y-5">
        {admin && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-sm font-medium">Название<input name="name" required maxLength={160} defaultValue={dish?.name} className={fieldClass} /></label>
              <label className="space-y-1 text-sm font-medium">Категория<input name="category" required maxLength={80} list="dish-categories" defaultValue={dish?.category} className={fieldClass} /></label>
              <datalist id="dish-categories">{categoryOrder.map((category) => <option key={category} value={category} />)}</datalist>
              <label className="space-y-1 text-sm font-medium">Полная порция, ₸<input type="number" name="priceFull" required min={0} max={10000000} step={1} defaultValue={dish?.priceFull} className={fieldClass} /></label>
              <label className="space-y-1 text-sm font-medium">Половина порции, ₸<input type="number" name="priceHalf" min={1} max={10000000} step={1} defaultValue={dish?.priceHalf ?? ''} className={fieldClass} /></label>
            </div>
            <div className="space-y-2">
              <label className="block space-y-1 text-sm font-medium">Фотография<input name="image" type="file" accept={imageTypes.join(',')} className={fieldClass} /></label>
              {dish?.image && (
                <div className="flex flex-wrap items-center gap-4 text-sm">
                  <a href={dish.image} target="_blank" rel="noreferrer" className="text-primary underline">Текущая фотография</a>
                  <label className="inline-flex min-h-10 items-center gap-2"><input type="checkbox" name="removeImage" /> Убрать фотографию</label>
                </div>
              )}
              {dish && <label className="inline-flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" name="archived" defaultChecked={dish.archived} /> В архиве</label>}
            </div>
          </>
        )}
        <fieldset className="space-y-2">
          <legend className="font-medium">Расписание на неделю</legend>
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {week.map((day) => (
              <label key={day} className="inline-flex min-h-10 items-center gap-2 text-sm">
                <input type="checkbox" checked={availability[day]} onChange={(event) => setAvailability({ ...availability, [day]: event.target.checked })} /> {dayNames[day]}
              </label>
            ))}
          </div>
          <Button variant="outline" type="button" onClick={() => setAvailability(Object.fromEntries(week.map((day) => [day, false])))}>Снять все дни</Button>
        </fieldset>
        <fieldset>
          <legend className="font-medium">Кухни</legend>
          <div className="flex flex-wrap gap-x-5">
            <label className="inline-flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" name="kitchen1" defaultChecked={dish?.kitchen1} /> Кухня 1</label>
            <label className="inline-flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" name="kitchen2" defaultChecked={dish?.kitchen2} /> Кухня 2</label>
          </div>
        </fieldset>
        {sides.length > 0 && (
          <fieldset>
            <legend className="font-medium">Гарниры</legend>
            <div className="max-h-48 overflow-auto">
              {sides.map((side) => (
                <label key={side.id} className="flex min-h-10 items-center gap-2 text-sm">
                  <input type="checkbox" name="addons" value={side.id} defaultChecked={dish?.addonIds?.includes(side.id)} /> {side.name}
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </fieldset>
      {status && <p role="alert" className="text-sm text-destructive">{status}</p>}
      <div className="flex flex-wrap gap-3">
        <Button disabled={busy} type="submit" className="min-h-11 px-4">{busy ? 'Сохраняем…' : 'Сохранить блюдо'}</Button>
        <Button disabled={busy} type="button" variant="outline" className="min-h-11 px-4" onClick={onClose}>Закрыть</Button>
      </div>
    </form>
  );
}

function DeliverySetting({ config }: { config: BrowserFirebaseConfig }) {
  const [record, setRecord] = useState<{ setTime: string; error?: true } | null>(null);
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => onSnapshot(doc(browserFirebase(config).db, 'settings', 'delivery'), (snapshot) => {
    setRecord({ setTime: snapshot.get('setTime') ?? '' });
  }, () => setRecord({ setTime: '', error: true })), [config]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const setTime = String(new FormData(event.currentTarget).get('setTime') ?? '');
    setBusy(true);
    setStatus('');
    try {
      await setDoc(doc(browserFirebase(config).db, 'settings', 'delivery'), { setTime }, { merge: true });
      setStatus('Время доставки сохранено.');
    } catch {
      setStatus('Не удалось сохранить время доставки.');
    } finally {
      setBusy(false);
    }
  }

  if (!record) return <p role="status">Загружаем время доставки…</p>;
  if (record.error) return <p role="alert">Не удалось загрузить время доставки.</p>;
  return (
    <form onSubmit={save} className="space-y-2 rounded-2xl border bg-card p-4">
      <label className="block text-sm font-medium" htmlFor="delivery-time">Время доставки</label>
      <div className="flex flex-wrap gap-2 sm:flex-nowrap">
        <input id="delivery-time" key={record.setTime} name="setTime" defaultValue={record.setTime} maxLength={200} className={fieldClass} />
        <Button disabled={busy} className="min-h-11" type="submit">Сохранить время</Button>
      </div>
      {status && <p role="status" className="text-sm">{status}</p>}
    </form>
  );
}

function CatalogEditor({ config, admin }: { config: BrowserFirebaseConfig; admin: boolean }) {
  const [items, setItems] = useState<StaffDish[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [editor, setEditor] = useState<StaffDish | 'new' | null>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [saveNotice, setSaveNotice] = useState('');

  useEffect(() => onSnapshot(collection(browserFirebase(config).db, 'menuItems'), (snapshot) => {
    setItems(snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }) as StaffDish)
      .sort((first, second) => first.sortOrder - second.sortOrder));
    setLoadError(false);
  }, () => setLoadError(true)), [config]);

  if (loadError) return <p role="alert">Не удалось загрузить каталог.</p>;
  if (!items) return <p role="status">Загружаем каталог…</p>;

  const categories = [...new Set([...categoryOrder, ...items.map(({ category }) => category)])];
  const visible = items.filter((item) => (!category || item.category === category)
    && item.name.toLocaleLowerCase('ru').includes(search.trim().toLocaleLowerCase('ru')));
  return (
    <div className="space-y-5">
      {admin && <DeliverySetting config={config} />}
      {saveNotice && <p role="status" className="text-sm font-medium text-primary">{saveNotice}</p>}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section aria-label="Каталог сотрудников" className="space-y-3 rounded-2xl border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-semibold text-primary">Каталог</h2>
            {admin && <Button className="min-h-11" onClick={() => { setSaveNotice(''); setEditor('new'); }}>Новое блюдо</Button>}
          </div>
          <label className="block text-sm">Поиск по названию<input value={search} onChange={(event) => setSearch(event.target.value)} className={fieldClass} /></label>
          <label className="block text-sm">Категория<select value={category} onChange={(event) => setCategory(event.target.value)} className={fieldClass}>
            <option value="">Все категории</option>
            {categories.map((value) => <option key={value}>{value}</option>)}
          </select></label>
          {visible.length ? (
            <ul className="max-h-[34rem] divide-y overflow-auto">
              {visible.map((item) => (
                <li key={item.id}>
                  <button type="button" disabled={!admin && item.archived} onClick={() => { setSaveNotice(''); setEditor(item); }} className="w-full rounded-lg px-2 py-2 text-left hover:bg-secondary disabled:opacity-60" aria-pressed={typeof editor === 'object' && editor?.id === item.id}>
                    <span className="block break-words text-sm font-medium">{item.name}</span>
                    <span className="text-xs text-muted-foreground">{item.category} · {formatPrice(item.priceFull)}{item.archived ? ' · Архив' : ''}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="py-3 text-sm text-muted-foreground">Блюда не найдены.</p>}
        </section>
        {editor ? (
          <DishEditor config={config} dish={editor === 'new' ? null : editor} items={items} admin={admin}
            key={editor === 'new' ? 'new' : editor.id + ':' + (editor.revision ?? 0)}
            onClose={() => setEditor(null)}
            onSaved={() => { setEditor(null); setSaveNotice('Блюдо сохранено.'); }} />
        ) : <p className="rounded-2xl border bg-card p-4 text-muted-foreground">Выберите блюдо, чтобы изменить его расписание.</p>}
      </div>
    </div>
  );
}

export function StaffMenu({ config }: { config: BrowserFirebaseConfig }) {
  const session = useFirebaseSession(config);
  if (!session) return <p role="status">Проверяем вход…</p>;
  if (!session.role || !session.user) return (
    <div className="space-y-3 rounded-2xl border bg-card p-5">
      <p>{session.user ? 'У этой учётной записи нет доступа к каталогу сотрудников.' : 'Войдите как сотрудник, чтобы управлять меню.'}</p>
      <Link href="/login" className="font-semibold text-primary underline">Перейти ко входу</Link>
    </div>
  );
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span>{session.user.email} · {session.role === 'admin' ? 'Администратор' : 'Сотрудник'}</span>
        <Button variant="outline" className="min-h-11" onClick={() => void signOut(browserFirebase(config).auth)}>Выйти</Button>
      </div>
      <CatalogEditor config={config} admin={session.role === 'admin'} />
    </div>
  );
}
