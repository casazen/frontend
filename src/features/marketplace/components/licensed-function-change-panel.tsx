import { useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useRequestFunctionChange } from '@/queries/use-marketplace';
import type { MarketplaceIntegrationProperty } from '@/types';
import { changeErrorText, leftUnchanged } from '../lib/change-errors';
import { CopyText } from './copy-text';
import { MarketplaceDialog } from './marketplace-dialog';

export interface ChangeTarget {
  activationId: string;
  name: string;
  property: MarketplaceIntegrationProperty | null;
}

interface LicensedFunctionChangePanelProps {
  target: ChangeTarget;
  /** The request of the card: it is the card's, so that every button of the card is shut while it is on its way. */
  request: ReturnType<typeof useRequestFunctionChange>;
  onClose: () => void;
}

export function LicensedFunctionChangePanel({ target, request, onClose }: LicensedFunctionChangePanelProps) {
  const { t } = useTranslation();
  const inFlight = useRef(false);
  const busy = request.isPending;
  const text = target.property
    ? t('marketplace.change.function.template', { name: target.name, property: target.property.name })
    : t('marketplace.change.function.templateOrganization', { name: target.name });

  const failure = request.isError ? changeErrorText(request.error, t, 'marketplace.change.function.failed') : null;

  const close = () => {
    if (inFlight.current) return;
    request.reset();
    onClose();
  };

  const asked = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await request.mutateAsync(target.activationId);
      toast.success(t('marketplace.change.function.requested'));
      request.reset();
      onClose();
    } catch {
      // The refusal is on the screen (`request.error`).
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <MarketplaceDialog
      title={t('marketplace.change.function.title', { name: target.name })}
      description={t('marketplace.change.function.explain')}
      onClose={close}
      onSubmit={() => void asked()}
      testId="change-panel"
      footer={
        <>
          <Button type="button" variant="outline" onClick={close} disabled={busy}>
            {t('shared.cancel')}
          </Button>
          <Button type="submit" disabled={busy} data-testid="change-asked">
            {t('marketplace.change.function.ask')}
          </Button>
        </>
      }
    >
          <CopyText text={text} label={t('marketplace.change.function.textLabel')} disabled={busy} testId="change" />
          <p className="text-xs text-muted-foreground">{t('marketplace.change.function.after')}</p>

          {busy ? (
            <p className="flex items-center gap-2 text-sm font-medium" role="status" data-testid="change-working">
              <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
              {t('marketplace.change.function.working')}
            </p>
          ) : null}
          {request.isError ? (
            <Alert variant="danger" data-testid="change-error">
              <p>{failure}</p>
              <p>{leftUnchanged(request.error) ? t('marketplace.change.outcome.unchanged') : t('marketplace.change.outcome.unknown')}</p>
            </Alert>
          ) : null}
    </MarketplaceDialog>
  );
}
