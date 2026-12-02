import { useEffect, type RefObject } from 'react';
import { useOS } from '../os/context';

/**
 * On mount, focus the account tile we are returning to (after a passkey
 * cancel), or else the first button in the fallback element (or the element).
 */
export function useInitialFocus(fallback: RefObject<HTMLElement>, deps: unknown[] = []) {
  const [state, os] = useOS();
  useEffect(() => {
    const id = state.focusReturn;
    const tile = id ? document.querySelector<HTMLElement>(`[data-account-control="${CSS.escape(id)}"]:is(button, [role=menuitem])`) : null;
    const container = fallback.current;
    const firstButton = container && !container.matches('button') ? container.querySelector<HTMLElement>('button') : null;
    (tile ?? firstButton ?? container)?.focus();
    if (id) os.clearFocusReturn();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
