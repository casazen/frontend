import { AutomationOffer } from '@/features/automation/automation-offer';
import { usePanel } from './panel-context';

const ABOUT_A_BOOKING = new Set(['requests', 'balances', 'guestDocuments']);

/** The offer of the panel, in its body and after the work is done. The registry says which panels have one: never where a person must decide. */
export function PanelAutomation() {
  const { automation, item, stepAside } = usePanel();
  if (!automation) return null;
  return (
    <AutomationOffer kind={automation} propertyId={item.propertyId ?? undefined} onOpen={stepAside}
      subjectId={ABOUT_A_BOOKING.has(automation) ? item.bookingId ?? undefined : undefined} subject={item.stay?.guestName ?? item.row.subject} />
  );
}
