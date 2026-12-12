import { useEffect, useRef } from 'react';

/** Öffnet bzw. schließt ein <dialog> passend zum Zustand (showModal: Fokusfalle, Esc, Hintergrund). */
export function useModal(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return ref;
}
