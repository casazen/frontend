import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import type { StatusTone } from '@/lib/status-dictionary';
import { useAgentPortals, useAgentPortalSites } from '@/queries/agents.queries';
import type { AgentPortal, AgentPortalStatus } from '@/types/agents.types';
import { useAgentsStore } from '../agents-store';
import { SITE_PARAM } from '../agents-paths';
import { AGENT_PILL_CLASS, LINK_BUTTON } from '../components/agent-looks';
import { AgentCard, Row, RowList } from '../components/agent-parts';
import { ListLoading } from '../components/list-states';
import { useAgentAccess } from '../use-agents-base';
import { dueDay, homesCount, waitsForOffice } from './portal-model';
import { usePortalHomes } from './use-portal-words';

const TONE: Record<AgentPortalStatus, StatusTone> = { draft: 'neutral', testing: 'info', connected: 'success', blocked: 'danger', revoked: 'neutral' };

/** «Siti collegati»: where CasaZen can go in for the organization. The one place where a site is connected, seen and stopped. */
export default function SitesCard() {
  const { t, i18n } = useTranslation();
  const { canWrite } = useAgentAccess();
  const open = useAgentsStore((store) => store.open);
  const portals = useAgentPortals();
  const sites = useAgentPortalSites();
  const { homes } = usePortalHomes();
  const [params, setParams] = useSearchParams();
  const wanted = params.get(SITE_PARAM);

  // A notification leads here with the site in the address: the panel opens once, and going back does not open it again.
  useEffect(() => {
    if (!wanted) return;
    open({ kind: 'portal', connectionId: wanted });
    setParams((current) => {
      current.delete(SITE_PARAM);
      return current;
    }, { replace: true });
  }, [wanted, open, setParams]);

  const detailOf = (portal: AgentPortal): string => {
    if (waitsForOffice(portal)) return t('agents.portals.card.waitsOffice');
    if (portal.lastErrorText && portal.status !== 'connected') return portal.lastErrorText;
    const due = portal.status === 'connected' ? dueDay(portal.nextNeededAt, i18n.language) : null;
    const count = homesCount(portal, homes, sites.data?.sites.find(({ key }) => key === portal.portalKey));
    return [t('agents.portals.homes', { count }), due ? t('agents.portals.card.nextDue', { date: due }) : null].filter(Boolean).join(' · ');
  };

  return (
    <AgentCard title={t('agents.portals.card.title')} testId="agent-sites">
      <p className="mb-3 text-sm text-(--stone-700)">{t('agents.portals.card.hint')}</p>
      {portals.isPending ? <ListLoading testId="agent-sites-loading" /> : portals.isError ? (
        <ErrorState title={t('agents.portals.card.loadError')} error={portals.error} onRetry={() => void portals.refetch()} testId="agent-sites-error" />
      ) : portals.data.length === 0 ? <p className="text-sm font-medium">{t('agents.portals.card.none')}</p> : (
        <RowList>
          {portals.data.map((portal) => (
            <Row
              key={portal.id}
              title={portal.label}
              detail={detailOf(portal)}
              end={(
                <span className="flex items-center gap-2.5 max-md:w-full max-md:justify-between">
                  <StatusPill tone={TONE[portal.status]} className={AGENT_PILL_CLASS}>{t(`agents.portals.status.${portal.status}`)}</StatusPill>
                  <Button type="button" variant="outline" className="min-h-11 px-4 text-[13px]" aria-haspopup="dialog" aria-label={t('agents.portals.card.see', { site: portal.label })} onClick={() => open({ kind: 'portal', connectionId: portal.id, details: true })}>
                    {t('agents.question.see')}
                  </Button>
                </span>
              )}
            />
          ))}
        </RowList>
      )}
      {canWrite && !portals.isError ? <button type="button" aria-haspopup="dialog" className={`${LINK_BUTTON} mt-1`} onClick={() => open({ kind: 'portal' })} data-testid="agent-sites-connect">{t('agents.portals.card.connect')}</button> : null}
    </AgentCard>
  );
}
