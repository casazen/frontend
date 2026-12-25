import { useState } from 'react';
import { useCurrentUser } from '@/queries/use-users';

const PREFIX = 'casazen:agents:welcome';

function read(key: string): boolean {
  try {
    return window.localStorage.getItem(key) !== null;
  } catch {
    return true;
  }
}

/** The first time a person finds their routines here CasaZen says that nothing changed. Once for each person and organization, on this browser. */
export function useWelcome(): { pending: boolean; seen: () => void } {
  const { user, org } = useCurrentUser();
  const key = user?.id && org?.id ? `${PREFIX}:${org.id}:${user.id}` : null;
  const [closed, setClosed] = useState<string | null>(null);
  return {
    pending: key !== null && closed !== key && !read(key),
    seen: () => {
      if (!key) return;
      setClosed(key);
      try {
        window.localStorage.setItem(key, '1');
      } catch {
        // Without storage the panel is only closed until the next visit.
      }
    },
  };
}
