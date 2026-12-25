import { useTranslation } from 'react-i18next';
import { useProperties } from '@/queries/use-properties';
import type { AgentPortalSite } from '@/types/agents.types';
import { periodName, type PortalHome } from './portal-model';

const NO_HOMES: PortalHome[] = [];

export function usePortalHomes() {
  const query = useProperties({ mode: 'short' });
  return { ...query, homes: Array.isArray(query.data) ? (query.data as PortalHome[]) : NO_HOMES };
}

export function usePortalWords() {
  const { t, i18n } = useTranslation();
  const list = new Intl.ListFormat(i18n.language, { style: 'long', type: 'conjunction' });
  return {
    /** «in Lombardia», «nel Lazio e in Toscana»; `null` for a site of the whole country. */
    where: (site: Pick<AgentPortalSite, 'regions'>): string | null => (site.regions.length > 0 ? list.format(site.regions.map((code) => t(`agents.portals.region.${code}`))) : null),
    /** Who the site belongs to, inside a sentence. */
    owner: (site: Pick<AgentPortalSite, 'regions' | 'name'> | undefined, name: string): string =>
      (site && site.regions.length > 0 ? t('agents.portals.ofRegion') : t('agents.portals.ofSite', { site: site?.name ?? name })),
    period: (period: string): string => {
      const quarter = /^(\d{4})-Q([1-4])$/.exec(period);
      return quarter ? t('agents.portals.quarter', { year: quarter[1], number: quarter[2] }) : periodName(period, i18n.language);
    },
  };
}
