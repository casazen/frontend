import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { useCommercialProfile } from '@/hooks/use-commercial-profile';
import { getHttpStatus, getProblemMessage } from '@/lib/api-errors';
import { useAgentRequest } from '@/queries/agents.queries';
import { REQUEST_PARAM } from '../agents-paths';
import { useAgentsStore } from '../agents-store';
import { conversationKey, openRequest } from './builder-store';

/** A colleague asked to change a flow: the notification leads here with the request in the address, and its panel opens once. */
export function useAskedChange(enabled: boolean): void {
  const { t } = useTranslation();
  const profile = useCommercialProfile();
  const open = useAgentsStore((store) => store.open);
  const [params, setParams] = useSearchParams();
  const wanted = enabled ? params.get(REQUEST_PARAM) : null;
  const { data, error } = useAgentRequest(wanted);
  const [orgId, userId] = [profile?.org?.id, profile?.id];

  useEffect(() => {
    if (!wanted || !(data || error)) return;
    if (data) {
      openRequest(conversationKey(orgId, userId, wanted), data, 'modify');
      open({ kind: 'build', request: { intent: 'edit', requestId: wanted } });
    } else {
      toast.error(getHttpStatus(error) === 404 ? t('agents.errors.requestGone') : getProblemMessage(error, t) ?? t('agents.builder.error'));
    }
    setParams((current) => {
      current.delete(REQUEST_PARAM);
      return current;
    }, { replace: true });
  }, [wanted, data, error, orgId, userId, open, setParams, t]);
}
