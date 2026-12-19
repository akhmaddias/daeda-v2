export const legacyRedirects = {
  '/menu-week': '/menu?view=week',
  '/contacts': '/delivery#contacts',
  '/about': '/menu',
} as const;

const legacyPaths = new Map([
  ...Object.entries(legacyRedirects),
  ...['/menu', '/delivery', '/cart', '/korp-eda', '/snacks', '/login', '/admin'].map(
    (path): [string, string] => [path, path],
  ),
  ['/', '/menu'],
]);

export function getLegacyDestination(location: Pick<Location, 'hash' | 'origin' | 'search'>) {
  const fragment = location.hash.replace(/^#!?/, '');
  if (!fragment.startsWith('/') || fragment.startsWith('//') || fragment.includes('\\')) return null;

  const route = new URL(fragment, location.origin);
  if (route.origin !== location.origin) return null;
  const target = legacyPaths.get(route.pathname.toLowerCase().replace(/\/+$/, '') || '/');
  if (!target) return null;

  const destination = new URL(target, location.origin);
  const query = new URLSearchParams(location.search);
  for (const key of new Set(route.searchParams.keys())) {
    query.delete(key);
    for (const value of route.searchParams.getAll(key)) query.append(key, value);
  }
  for (const [key, value] of destination.searchParams) query.set(key, value);
  destination.search = query.toString();
  if (!destination.hash) destination.hash = route.hash;
  return destination.pathname + destination.search + destination.hash;
}
