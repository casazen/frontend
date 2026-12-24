import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, House } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { getProblemMessage } from '@/lib/api-errors';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useConfirmPropertyReady } from '@/features/compliance/use-compliance';
import type { CheckoutWizardState } from '@/types/compliance.types';
import { PROPERTY_NOTES_MAX } from './checkout-wizard-steps';

/** After the stay is closed: when the property was declared ready, or the way to declare it now. */
export function PropertyReadyDeclaration({ bookingId, propertyReady }: { bookingId: string; propertyReady: CheckoutWizardState['propertyReady'] }) {
  const { t, i18n } = useTranslation();
  const notesId = useId();
  const confirmReady = useConfirmPropertyReady(bookingId);
  const [notes, setNotes] = useState(propertyReady.notes ?? '');

  if (propertyReady.readyAt) {
    return (
      <p className="flex items-center gap-2 text-sm text-success-foreground" data-testid="checkout-closed-property-ready">
        <CheckCircle2 className="size-4 shrink-0" aria-hidden />
        {t('compliance.checkout.closed.propertyReady', { date: formatRomeDateTime(propertyReady.readyAt, i18n.language) })}
      </p>
    );
  }

  return (
    <div className="space-y-3.5" data-testid="checkout-closed-property-not-ready">
      <Alert variant="warning" icon={House} className="p-3">{t('compliance.checkout.closed.propertyNotReady')}</Alert>
      <div className="space-y-1.5">
        <Label htmlFor={notesId}>{t('compliance.checkout.closed.notes')}</Label>
        <Textarea id={notesId} value={notes} maxLength={PROPERTY_NOTES_MAX} onChange={(event) => setNotes(event.target.value)} rows={3} />
      </div>
      <Button
        type="button"
        variant="ink"
        className="max-md:min-h-12 max-md:w-full"
        data-testid="checkout-confirm-property-ready"
        loading={confirmReady.isPending}
        onClick={() => confirmReady.mutate(notes.trim() || null)}
      >
        {t('compliance.checkout.closed.confirmReady')}
      </Button>
      {confirmReady.isError && (
        <p role="alert" className="text-sm text-destructive">
          {getProblemMessage(confirmReady.error, t) ?? t('compliance.checkout.propertyReadyFailed')}
        </p>
      )}
    </div>
  );
}
