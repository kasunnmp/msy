import { useEffect } from 'react';
import { useOS } from '../os/context';

const TOAST_MS = 6000;

/** Sign-in confirmation. role="status" so it is announced politely. */
export function ToastView() {
  const [state, os] = useOS();
  const toast = state.toast;
  const visible = toast && state.view.kind === 'desktop';

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => os.dismissToast(toast.id), TOAST_MS);
    return () => clearTimeout(id);
  }, [toast, os]);

  return (
    <div className="toast-region" role="status" aria-live="polite">
      {visible && (
        <div key={toast.id} className="toast">
          {toast.message}
        </div>
      )}
    </div>
  );
}
