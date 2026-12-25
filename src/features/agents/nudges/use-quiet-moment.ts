import { useEffect, useState } from 'react';
import { useUiStore } from '@/store/ui-store';

const LOOK_AGAIN = 1_000;
const WRITING = 'input, textarea, select, [contenteditable="true"]';
const TALKING = '[role="dialog"], [role="alertdialog"], [data-sonner-toast]';

function isQuiet(): boolean {
  const { openWizards, alertOpen } = useUiStore.getState();
  if (openWizards > 0 || alertOpen) return false;
  return !document.activeElement?.matches(WRITING) && document.querySelector(TALKING) === null;
}

/** Waits until nobody is writing, paying or answering something else. Shown once, it only steps aside for a procedure. */
export function useQuietMoment(key: string | null): boolean {
  const wizard = useUiStore((state) => state.openWizards > 0);
  const alert = useUiStore((state) => state.alertOpen);
  const [shown, setShown] = useState<string | null>(null);

  useEffect(() => {
    if (key === null || shown === key) return;
    const look = () => { if (isQuiet()) setShown(key); };
    const first = window.setTimeout(look, 0);
    const timer = window.setInterval(look, LOOK_AGAIN);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
    };
  }, [key, shown]);

  return key !== null && shown === key && !wizard && !alert;
}
