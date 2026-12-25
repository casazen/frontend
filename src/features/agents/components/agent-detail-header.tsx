import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { PageCrumbs } from '@/components/layout/page-crumbs';
import { PhoneTitleBar } from '@/components/layout/phone-title-bar';
import { usePhoneTitleBar } from '@/components/layout/use-phone-title-bar';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { usePageTitle } from '@/hooks/use-page-title';
import { cn } from '@/lib/utils';
import { AGENTS_SETTINGS_PATH } from '../agents-paths';
import { useAgentsBase } from '../use-agents-base';

interface AgentDetailHeaderProps {
  title: string;
  /** The short name for the trail and for the bar of a phone, when the title says more. */
  shortTitle?: string;
  parent?: { label: string; to: string };
  status?: ReactNode;
  actions?: ReactNode;
}

/** The head of a flow and of a job. On a phone the name goes in the top bar and the buttons go under the page. */
export function AgentDetailHeader({ title, shortTitle = title, parent, status, actions }: AgentDetailHeaderProps) {
  const { t } = useTranslation();
  const base = useAgentsBase();
  const bar = usePhoneTitleBar();
  usePageTitle(`${title} · ${t('nav.agents')}`);
  const list = { label: t('nav.agents'), to: base };
  const above = parent ?? list;
  const trail = [
    ...(base === AGENTS_SETTINGS_PATH
      ? [{ label: t('settingsCenter.title'), to: SETTINGS_ROOT }, { label: t('settingsCenter.sections.operations.title'), to: `${SETTINGS_ROOT}/operations` }]
      : []),
    list,
    ...(parent ? [parent] : []),
    { label: shortTitle },
  ];

  return (
    <header className={cn(bar && !status && 'contents')} data-testid="agent-detail-header">
      {bar ? <PhoneTitleBar bar={bar} title={shortTitle} back={{ to: above.to, label: t('pageHeader.backTo', { name: above.label }) }} /> : null}
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-[1_1_16.25rem]">
          <PageCrumbs items={trail} underlined />
          {bar ? null : <h1 className="workspace-title mt-1 wrap-anywhere">{title}</h1>}
          {status ? <div className="mt-2.5 flex flex-wrap items-center gap-3 max-md:mt-0">{status}</div> : null}
        </div>
        {actions && !bar ? <div className="flex max-w-full flex-wrap gap-4 *:min-h-11 max-xl:gap-2">{actions}</div> : null}
      </div>
    </header>
  );
}

/** The buttons of the page, at its end on a phone: as wide as the screen, one beside the other. */
export function PhoneActions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap gap-2 *:min-h-11 *:flex-1 md:hidden" data-testid="agent-phone-actions">{children}</div>;
}
