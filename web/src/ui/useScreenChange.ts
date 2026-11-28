import { useEffect, useRef, useState } from 'react';

/**
 * When the screen changes, a screen reader user must learn about it. If the focus was lost (the
 * button they pressed is gone), it moves to the new screen's title, which gets read; if it stayed
 * on a control that is still there, the change is announced in a live region instead.
 * Returns the text for that live region.
 */
export function useScreenChange(key: string, announcement: string): string {
  const [live, setLive] = useState('');
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const active = document.activeElement;
    const lost = !active || active === document.body || !active.isConnected;
    const title = document.querySelector<HTMLElement>('main h1');
    if (lost && title) {
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
      setLive('');
    } else {
      setLive(announcement);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the screen itself changes
  }, [key]);
  return live;
}
