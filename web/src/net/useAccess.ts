import { useCallback, useEffect, useState } from 'react';
import { api } from './api.ts';

export type Access = 'checking' | 'login' | 'ok' | 'offline';

/** Whether this browser may use the protected pages (TV, admin), and a way to ask again after login. */
export function useAccess(): [Access, () => void] {
  const [access, setAccess] = useState<Access>('checking');
  const check = useCallback(() => {
    setAccess('checking');
    void api.session().then((r) => setAccess(!r.ok ? 'offline' : r.data.authRequired && !r.data.authenticated ? 'login' : 'ok'));
  }, []);
  useEffect(check, [check]);
  return [access, check];
}
