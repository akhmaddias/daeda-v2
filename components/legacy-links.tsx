'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { getLegacyDestination } from '@/lib/legacy-routes';

export function LegacyLinks() {
  const pathname = usePathname();
  useEffect(() => {
    function followLegacyLink() {
      const destination = getLegacyDestination(window.location);
      if (destination) window.location.replace(destination);
      else if (window.location.pathname === '/') {
        window.location.replace('/menu' + window.location.search + window.location.hash);
      }
    }

    if (document.readyState === 'complete') followLegacyLink();
    else window.addEventListener('load', followLegacyLink, { once: true });
    window.addEventListener('hashchange', followLegacyLink);
    return () => {
      window.removeEventListener('load', followLegacyLink);
      window.removeEventListener('hashchange', followLegacyLink);
    };
  }, [pathname]);
  return null;
}
