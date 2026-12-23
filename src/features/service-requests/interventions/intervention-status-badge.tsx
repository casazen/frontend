import { useTranslation } from 'react-i18next';
import { DeskPill } from '@/components/shared/desk/desk';
import type { ServiceRequest } from '@/types/service-request';
import { INTERVENTION_STATES, interventionStateOf } from './intervention-state';

export function InterventionStatusBadge({ request, ...props }: { request: ServiceRequest; 'data-testid'?: string }) {
  const { t } = useTranslation();
  const state = interventionStateOf(request);
  return (
    <DeskPill tone={INTERVENTION_STATES[state]} data-state={state} data-status={request.status} {...props}>
      {t(`interventions.state.${state}`)}
    </DeskPill>
  );
}
