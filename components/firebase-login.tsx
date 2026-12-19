'use client';

import { useState, type FormEvent } from 'react';
import { signInWithEmailAndPassword, signOut } from 'firebase/auth';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { BrowserFirebaseConfig } from '@/lib/firebase-config';
import { browserFirebase, useFirebaseSession } from '@/lib/firebase-client';
import { Button } from './ui/button';

export const fieldClass = 'min-h-11 w-full rounded-lg border bg-card px-3 py-2 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring';

export function FirebaseLogin({ config, destination }: { config: BrowserFirebaseConfig; destination: '/admin' | '/cart' }) {
  const session = useFirebaseSession(config);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canEnter = destination === '/cart' ? session?.tester : Boolean(session?.role);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const session = await signInWithEmailAndPassword(
        browserFirebase(config).auth, String(fields.get('email')).trim(), String(fields.get('password')),
      );
      const { claims } = await session.user.getIdTokenResult();
      if (destination === '/cart' ? claims.checkoutTester === true : claims.role === 'staff' || claims.role === 'admin') {
        router.replace(destination);
      }
    } catch {
      setError('Не удалось войти. Проверьте почту и пароль.');
    } finally {
      setBusy(false);
    }
  }

  if (!session) return <p role="status">Проверяем вход…</p>;

  if (session.user) return (
    <div className="space-y-4">
      <p>{canEnter ? session.user.email : 'У этой учётной записи нет доступа к разделу.'}</p>
      <div className="flex flex-wrap gap-3">
        {canEnter && <Link href={destination} className="inline-flex min-h-11 items-center rounded-lg bg-primary px-4 font-medium text-primary-foreground">Продолжить</Link>}
        <Button variant="outline" className="min-h-11" onClick={() => void signOut(browserFirebase(config).auth)}>Выйти</Button>
      </div>
    </div>
  );

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className="block space-y-1 text-sm font-medium">Электронная почта<input name="email" required type="email" autoComplete="username" className={fieldClass} /></label>
      <label className="block space-y-1 text-sm font-medium">Пароль<input name="password" required type="password" autoComplete="current-password" className={fieldClass} /></label>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button className="min-h-11 px-4" disabled={busy} type="submit">{busy ? 'Входим…' : 'Войти'}</Button>
    </form>
  );
}
