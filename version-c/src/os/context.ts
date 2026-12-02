import { createContext, useContext, useSyncExternalStore } from 'react';
import type { OSController, OSState } from './controller';

export const OSContext = createContext<OSController | null>(null);

export function useOS(): [OSState, OSController] {
  const os = useContext(OSContext);
  if (!os) throw new Error('useOS must be used inside <OSContext.Provider>');
  const state = useSyncExternalStore(os.subscribe, os.getState);
  return [state, os];
}
