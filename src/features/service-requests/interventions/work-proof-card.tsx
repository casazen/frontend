import { useTranslation } from 'react-i18next';
import { CircleCheck, Circle, ClipboardCheck, Info } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { Progress } from '@/components/ui/progress';
import { formatRomeDateTime } from '@/lib/stay-dates';
import type { ServiceRequest } from '@/types/service-request';
import { checklistItemKey, workProofPercent, workProofProgress, type WorkProofStatus } from '../lib/work-proof';
import { InterventionPhotos } from './intervention-parts';

const CLOSED = new Set(['Completato', 'Pagato']);

/**
 * What the supplier left as proof of the job: the to-do list with the time each item was ticked and the photos before and after. For a supplier
 * whose work is not covered by CasaZen's guarantee it says that complaints and refunds are agreed with the supplier.
 */
export function WorkProofCard({ request, status }: { request: ServiceRequest; status: WorkProofStatus }) {
  const { t, i18n } = useTranslation();
  const progress = workProofProgress(status, t);
  const value = workProofPercent(status);
  const closed = CLOSED.has(request.status);
  const showBefore = status.requiredBefore > 0 || status.before.length > 0;
  const showAfter = status.requiredPhotos > 0 || status.after.length > 0;
  const openLabels = status.openItems.map((item) => t(checklistItemKey(item.id)));

  return (
    <InfoCard icon={ClipboardCheck} title={t('workProof.title')} className="@2xl:col-span-2" data-testid="intervention-proof-section">
      <div className="space-y-2">
        <p className="text-sm font-medium" data-testid="intervention-proof-progress">{progress}</p>
        <Progress value={value} aria-label={progress} />
        {closed ? (
          <p className="text-sm text-muted-foreground" data-testid="intervention-proof-summary">
            {openLabels.length > 0 ? t('workProof.openItems', { items: openLabels.join(', ') }) : t('workProof.complete')}
          </p>
        ) : null}
      </div>

      <ul role="list" className="grid gap-1.5 border-t border-border pt-3 sm:grid-cols-2" data-testid="intervention-proof-list">
        {status.items.map((item) => (
          <li key={item.id} className="flex min-w-0 items-start gap-2 text-sm" data-done={item.done}>
            {item.done ? (
              <CircleCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-success-foreground" />
            ) : (
              <Circle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-foreground/50" />
            )}
            <span className="min-w-0 break-words">
              {t(checklistItemKey(item.id))}
              <span className="block text-xs text-muted-foreground">
                {item.done && item.doneAt ? t('workProof.itemDone', { time: formatRomeDateTime(item.doneAt, i18n.language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) }) : item.done ? null : t('workProof.itemOpen')}
              </span>
            </span>
          </li>
        ))}
      </ul>

      {showBefore || showAfter ? (
        <div className="grid gap-3 border-t border-border pt-3 sm:grid-cols-2">
          {showBefore ? <PhotoGroup title={t('workProof.before')} request={request} photos={status.before} testId="intervention-proof-before" /> : null}
          {showAfter ? (
            <PhotoGroup title={t(`workProof.afterTitle.${status.kind}`)} request={request} photos={status.after} testId="intervention-proof-after" />
          ) : null}
        </div>
      ) : null}

      {status.kind === 'GuestService' ? (
        <p className="border-t border-border pt-3 text-sm text-muted-foreground" data-testid="intervention-proof-guest-note">{t('workProof.guestNote')}</p>
      ) : null}

      {closed && !request.requiresPrepayment ? (
        <p className="flex items-start gap-2 border-t border-border pt-3 text-sm text-muted-foreground" data-testid="intervention-proof-own-supplier">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {t('workProof.guaranteeOwn')}
        </p>
      ) : null}
    </InfoCard>
  );
}

function PhotoGroup({ title, request, photos, testId }: { title: string; request: ServiceRequest; photos: WorkProofStatus['after']; testId: string }) {
  const { t } = useTranslation();
  return (
    <div className="min-w-0 space-y-2">
      <h3 className="text-sm font-medium">{title}</h3>
      {photos.length > 0 ? (
        <InterventionPhotos request={{ ...request, workPhotos: photos }} label={title} testId={testId} />
      ) : (
        <p className="text-sm text-muted-foreground">{t('workProof.noPhotos')}</p>
      )}
    </div>
  );
}
