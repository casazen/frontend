import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { SkeletonCard } from '@/components/ui/skeleton';
import { getProblemMessage } from '@/lib/api-errors';
import { formatStayDate } from '@/lib/stay-dates';
import { useAgencyOwnerStays, useDecideOwnerStay } from '@/queries/use-owner-stays';
import type { OwnerStayDecisionKind } from '@/api/owner-stays.api';
import { OWNER_STAY_PARAM } from './owner-stay-address';

const DAY: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' };

/** The stay an owner asked for in their own property (`?stay=<id>`): the agency approves or refuses it, or sends again the block of the dates the channel manager refused. */
export function OwnerStayDecision() {
  const [params, setParams] = useSearchParams();
  const stayId = params.get(OWNER_STAY_PARAM);
  if (!stayId) return null;
  const close = () => setParams((current) => {
    const next = new URLSearchParams(current);
    next.delete(OWNER_STAY_PARAM);
    return next;
  }, { replace: true });
  return <OwnerStayDialog key={stayId} stayId={stayId} onClose={close} />;
}

function OwnerStayDialog({ stayId, onClose }: { stayId: string; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const stays = useAgencyOwnerStays(true);
  const decide = useDecideOwnerStay();
  const found = Array.isArray(stays.data) ? stays.data.find(({ stay }) => stay.id === stayId) : undefined;
  const day = (value: string) => formatStayDate(value, i18n.language, DAY);
  const run = (decision: OwnerStayDecisionKind) => decide.mutate({ stayId, decision }, {
    onSuccess: () => { toast.success(t(`owners.stayDecision.done.${decision}`)); onClose(); },
  });
  const button = (decision: OwnerStayDecisionKind, variant: 'default' | 'outline') => (
    <Button type="button" variant={variant} disabled={decide.isPending} loading={decide.isPending && decide.variables?.decision === decision}
      onClick={() => run(decision)} data-testid={`owner-stay-${decision}`}>
      {t(`owners.stayDecision.${decision}`)}
    </Button>
  );

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent data-testid="owner-stay-decision" data-guide="owner-stay">
        <DialogHeader>
          <DialogTitle>{t('owners.stayDecision.title')}</DialogTitle>
          <DialogDescription>{t('owners.stayDecision.description')}</DialogDescription>
        </DialogHeader>
        {stays.isPending ? <SkeletonCard lines={3} label={t('owners.stayDecision.loading')} /> : null}
        {stays.isError ? (
          <Alert variant="danger" title={t('owners.stayDecision.loadError')}
            action={<Button type="button" size="sm" variant="outline" onClick={() => void stays.refetch()}>{t('owners.stayDecision.retry')}</Button>} />
        ) : null}
        {stays.isSuccess && !found ? <Alert variant="info" title={t('owners.stayDecision.notFound')} /> : null}
        {found ? (
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">{t('owners.stayDecision.owner')}</dt>
            <dd className="font-medium wrap-anywhere">{found.ownerName}</dd>
            <dt className="text-muted-foreground">{t('owners.stayDecision.property')}</dt>
            <dd className="font-medium wrap-anywhere">{found.stay.propertyName}</dd>
            <dt className="text-muted-foreground">{t('owners.stayDecision.dates')}</dt>
            <dd className="font-medium">
              {day(found.stay.startDate)} → {day(found.stay.endDate)} · {t('owners.stayDecision.nights', { count: found.stay.nights })}
            </dd>
            <dt className="text-muted-foreground">{t('owners.stayDecision.state')}</dt>
            <dd className="font-medium">{t(`ownerPortal.stays.state.${found.stay.state}.title`)}</dd>
          </dl>
        ) : null}
        {decide.isError ? <Alert variant="danger" title={getProblemMessage(decide.error, t) ?? t('owners.stayDecision.failed')} /> : null}
        <DialogFooter>
          {found?.stay.state === 'requested' ? <>{button('reject', 'outline')}{button('approve', 'default')}</> : null}
          {found?.stay.state === 'sync_failed' ? button('retry-sync', 'default') : null}
          {found?.stay.state === 'requested' || found?.stay.state === 'sync_failed' ? null : (
            <Button type="button" variant="outline" onClick={onClose}>{t('shared.close')}</Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
