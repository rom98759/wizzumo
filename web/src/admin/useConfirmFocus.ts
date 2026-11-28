import { useEffect, useRef } from 'react';

/**
 * An inline "are you sure?" replaces the button that opened it: focus goes to its safe choice
 * (cancel) when it opens and back to the opening button when it closes, never to the page body.
 */
export function useConfirmFocus(open: boolean) {
  const ask = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  useEffect(() => {
    if (open) cancel.current?.focus();
    else if (wasOpen.current) ask.current?.focus();
    wasOpen.current = open;
  }, [open]);
  return { ask, cancel };
}
