import { lazy, Suspense } from 'react';
import { useAutomationStore } from './automation-store';

const AutomationPanel = lazy(() => import('./automation-panel'));

/** One panel for every place that hands work over: the cards of the Cruscotto, «Automatizza» and «Chiedi a CasaZen». */
export function AutomationHost() {
  const request = useAutomationStore((state) => state.request);
  const close = useAutomationStore((state) => state.close);
  if (!request) return null;
  return <Suspense fallback={null}><AutomationPanel request={request} onClose={close} /></Suspense>;
}
