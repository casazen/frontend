import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { DeskSection } from '@/components/shared/desk/desk';
import { isFeatureEnabled } from '@/config/feature-flags';
import { StarInput } from '@/features/reviews/components/star-input';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getProblemMessage } from '@/lib/api-errors';
import { useRateInterventionSupplier } from '@/queries/use-service-requests';
import type { ServiceRequest } from '@/types/service-request';

export function InterventionRatingSection({ request, canRate }: { request: ServiceRequest; canRate: boolean }) {
  const { flags } = useFeatureFlags();
  const finished = request.status === 'Completato' || request.status === 'Pagato';
  return finished && canRate && isFeatureEnabled(flags, 'supplierRatings') ? <RatingEditor key={request.id} request={request} /> : null;
}

function RatingEditor({ request }: { request: ServiceRequest }) {
  const { t } = useTranslation();
  const rate = useRateInterventionSupplier(request.id);
  const value = rate.isPending ? rate.variables : (request.hostRating ?? 0);

  return (
    <DeskSection title={t('interventions.rating.title')} testId="intervention-rating">
      <StarInput
        value={value}
        onChange={(stars) => rate.mutate(stars)}
        legend={t('interventions.rating.legend', { supplier: request.supplierName?.trim() || t('longRentRequests.detail.supplierFallback') })}
      />
      <p className="text-xs text-muted-foreground">{t('interventions.rating.note')}</p>
      {rate.isError ? <Alert variant="danger">{getProblemMessage(rate.error, t) ?? t('serviceRequest.actionFailed')}</Alert> : null}
    </DeskSection>
  );
}
