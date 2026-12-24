import { useId, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { SkeletonLine } from '@/components/ui/skeleton';
import { getHttpStatus } from '@/lib/api-errors';
import { useDeactivateActivation, useDeactivationPreview } from '@/queries/use-marketplace';
import type { MarketplaceActivationStatus, MarketplaceEntryKind, MarketplaceIntegrationProperty } from '@/types';
import { changeErrorText, leftUnchanged } from '../lib/change-errors';
import { MarketplaceDialog } from './marketplace-dialog';
import { PartnerDeactivationGuide } from './partner-deactivation-guide';

export interface DeactivateTarget {
  activationId: string;
  kind: MarketplaceEntryKind;
  code: string;
  name: string;
  property: MarketplaceIntegrationProperty | null;
}

interface DeactivateIntegrationDialogProps {
  target: DeactivateTarget;
  /** The deactivation of the card: it is the card's, so that every button of the card is shut while it is on its way. */
  deactivate: ReturnType<typeof useDeactivateActivation>;
  onClose: () => void;
}

/**
 * Turns an integration off, after saying what that does (E09/F03/US02/T02, MKT-05, NF-58, AC-NF58-2). The dialog opens by reading `GET …/deactivation-preview` and shows the effect in
 * the server's own sentences, with the name of the integration and the property: without them the button that deactivates stays off, and so it does until the person ticks that they read
 * them. «Disattiva» is the quiet, red button, and nothing is the default action (the focus starts on the tick). The call carries `confirmed: true` and is
 * made once: the buttons are shut and the dialog stays while the answer is on its way, a refusal or an answer that never came is said (and whether the activation was left as it was),
 * and an answer that is not `Deactivated` is said as what it is and is never a success. A partner is turned off on its own site: its guide goes first, and the tick says that it was already done there.
 * It is mounted by the row only while it is open.
 */
export function DeactivateIntegrationDialog({ target, deactivate, onClose }: DeactivateIntegrationDialogProps) {
  const { t } = useTranslation();
  const tickId = useId();
  const preview = useDeactivationPreview(target.activationId);
  const [confirmed, setConfirmed] = useState(false);
  const [notDone, setNotDone] = useState<MarketplaceActivationStatus | null>(null);
  const inFlight = useRef(false);
  const partner = target.kind === 'Partner';
  const busy = deactivate.isPending;
  const ready = !!preview.data && !preview.isError && confirmed;

  const close = () => {
    if (inFlight.current) return;
    deactivate.reset();
    onClose();
  };

  const confirm = async () => {
    if (inFlight.current || !ready) return;
    inFlight.current = true;
    setNotDone(null);
    try {
      const change = await deactivate.mutateAsync(target.activationId);
      if (change.status !== 'Deactivated') {
        setNotDone(change.status);
        return;
      }
      toast.success(t('marketplace.deactivate.done', { name: target.name }));
      deactivate.reset();
      onClose();
    } catch {
      // The refusal is on the screen (`deactivate.error`).
    } finally {
      inFlight.current = false;
    }
  };

  const failure = deactivate.isError ? changeErrorText(deactivate.error, t, 'marketplace.deactivate.failed') : null;

  const description = target.property
    ? t('marketplace.deactivate.descriptionProperty', { name: target.name, property: target.property.name })
    : t('marketplace.deactivate.descriptionOrganization', { name: target.name });

  return (
    <MarketplaceDialog
      title={t('marketplace.deactivate.title', { name: target.name })}
      description={description}
      onClose={close}
      onSubmit={() => void confirm()}
      footer={
        <>
          <Button type="button" variant="outline" onClick={close} disabled={busy}>
            {t('marketplace.deactivate.keep')}
          </Button>
          <Button type="submit" variant="danger-outline" disabled={busy || !ready}>
            {t('marketplace.deactivate.confirm')}
          </Button>
        </>
      }
    >
      <div className="space-y-3" data-testid="deactivate-dialog-body">
        {partner ? <PartnerDeactivationGuide code={target.code} name={target.name} propertyId={target.property?.id} /> : null}

        <section className="space-y-1.5" aria-label={t('marketplace.deactivate.effectsTitle')} data-testid="deactivate-effects">
          <h3 className="text-[13px] font-semibold">{t('marketplace.deactivate.effectsTitle')}</h3>
          {preview.isError ? (
            getHttpStatus(preview.error) === 404 ? (
              <Alert variant="warning" data-testid="deactivate-preview-not-found">
                {t('marketplace.deactivate.previewNotFound')}
              </Alert>
            ) : (
              <Alert
                variant="danger"
                data-testid="deactivate-preview-error"
                action={
                  <Button type="button" variant="outline" size="sm" onClick={() => void preview.refetch()}>
                    {t('marketplace.deactivate.retry')}
                  </Button>
                }
              >
                {t('marketplace.deactivate.previewError')}
              </Alert>
            )
          ) : preview.data ? (
            <ul role="list" className="list-disc space-y-1 pl-4.5 text-[13px]" data-testid="deactivate-effects-list">
              {preview.data.effects.map((effect, index) => (
                <li key={`${index}-${effect}`} className="wrap-break-word">{effect}</li>
              ))}
              {target.kind === 'Channel' ? <li>{t('marketplace.deactivate.channelNote')}</li> : null}
              <li>{t('marketplace.deactivate.reactivate')}</li>
            </ul>
          ) : (
            <SkeletonLine lines={3} label={t('marketplace.deactivate.previewLoading')} />
          )}
        </section>

        <div className="flex min-h-11 items-start gap-3 rounded-lg border border-border-strong bg-card px-3.5 py-3">
          <Checkbox id={tickId} checked={confirmed} onCheckedChange={(value) => setConfirmed(value === true)} disabled={busy || !preview.data} className="mt-0.5" data-testid="deactivate-confirm-check" />
          <Label htmlFor={tickId} className="min-w-0 flex-1 cursor-pointer break-words text-sm font-semibold leading-snug">
            {partner ? t('marketplace.deactivate.partner.confirmCheck', { name: target.name }) : t('marketplace.deactivate.confirmCheck', { name: target.name })}
          </Label>
        </div>

        {busy ? (
          <p className="flex items-center gap-2 text-sm font-medium" role="status" data-testid="deactivate-working">
            <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
            {t('marketplace.deactivate.working')}
          </p>
        ) : null}
        {deactivate.isError ? (
          <Alert variant="danger" data-testid="deactivate-error">
            <p>{failure}</p>
            <p>{leftUnchanged(deactivate.error) ? t('marketplace.change.outcome.unchanged') : t('marketplace.change.outcome.unknown')}</p>
          </Alert>
        ) : null}
        {notDone ? (
          <Alert variant="warning" data-testid="deactivate-not-done">
            {t('marketplace.deactivate.notDone', { status: t(`marketplace.status.${notDone}`) })}
          </Alert>
        ) : null}
      </div>
    </MarketplaceDialog>
  );
}
