import { useId } from 'react';
import { LoaderCircle, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useCommercialProfile } from '@/hooks/use-commercial-profile';
import { getProblemMessage } from '@/lib/api-errors';
import { useAgentTemplates, useStartAgentTemplate } from '@/queries/agents.queries';
import type { AgentTemplate } from '@/types/agents.types';
import { conversationKey, openRequest } from '../builder/builder-store';
import { templateLook } from './agent-looks';
import { KindChip } from './agent-parts';
import { PanelAlert } from './agent-panel';

interface ReadyFlowsProps {
  /** The request that starts from the flow is there with its steps: it is tried and turned on like any other. */
  onReady: () => void;
  onWrite: () => void;
  /** Whether the models of the routines are in the same window. */
  aboveRoutines: boolean;
}

export function ReadyFlows({ onReady, onWrite, aboveRoutines }: ReadyFlowsProps) {
  const { t, i18n } = useTranslation();
  const titleId = useId();
  const profile = useCommercialProfile();
  const templates = useAgentTemplates(i18n.language);
  const start = useStartAgentTemplate();
  const preparing = start.isPending ? start.variables.key : null;

  const use = (key: string) => {
    // A callback of `mutate` runs only while the window is there: closed in the meantime, nothing opens by itself.
    start.mutate({ key, language: i18n.language }, {
      onSuccess: (state) => {
        openRequest(conversationKey(profile?.org?.id, profile?.id, undefined), state);
        onReady();
      },
    });
  };

  return (
    <section aria-labelledby={titleId} className="grid gap-3.5" data-testid="agent-templates">
      <div>
        <h3 id={titleId} className="font-sans text-[17px] font-semibold tracking-normal">{t('agents.templates.title')}</h3>
        <p className="mt-0.5 text-sm text-(--stone-700)">{t('agents.templates.text')}</p>
      </div>
      {start.isError ? <PanelAlert tone="danger" title={getProblemMessage(start.error, t) ?? t('agents.templates.startError')} /> : null}
      {templates.isPending ? (
        <p role="status" className="flex items-center gap-2.5 text-sm text-(--stone-700)">
          <LoaderCircle aria-hidden="true" className="size-4 shrink-0 animate-spin motion-reduce:animate-none" />{t('agents.templates.loading')}
        </p>
      ) : !templates.data ? (
        <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-danger-border bg-danger-soft px-3.5 py-3 text-sm text-danger-foreground" data-testid="agent-templates-error">
          <div className="min-w-0 flex-[1_1_14rem]">
            <p className="font-semibold">{t('agents.templates.loadError')}</p>
            {aboveRoutines ? <p className="mt-0.5">{t('agents.templates.routinesWork')}</p> : null}
          </div>
          <Button type="button" variant="outline" className="min-h-11" loading={templates.isFetching} onClick={() => void templates.refetch()}>{t('agents.builder.retry')}</Button>
        </div>
      ) : templates.data.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border bg-card px-4 py-7 text-center" data-testid="agent-templates-empty">
          <span aria-hidden="true" className="grid size-11 place-items-center rounded-md bg-(--ametista-100) text-(--ametista-700)"><Sparkles className="size-5" /></span>
          <p className="text-base font-semibold">{t('agents.templates.empty.title')}</p>
          <p className="max-w-prose text-sm text-(--stone-700)">{t('agents.templates.empty.text')}</p>
          <Button type="button" className="mt-1 min-h-11" onClick={onWrite}>{t('agents.handOver')}</Button>
        </div>
      ) : (
        <ul role="list" className="grid gap-4 md:grid-cols-2">
          {templates.data.map((template) => (
            <TemplateCard key={template.key} template={template} busy={start.isPending} preparing={preparing === template.key} onUse={() => use(template.key)} />
          ))}
        </ul>
      )}
    </section>
  );
}

function TemplateCard({ template: { key, name, description, kinds, usesAi }, busy, preparing, onUse }: { template: AgentTemplate; busy: boolean; preparing: boolean; onUse: () => void }) {
  const { t } = useTranslation();
  const nameId = useId();
  const buttonId = useId();
  const { icon: Icon, tone } = templateLook(key);
  return (
    <li className="flex min-w-0 flex-col gap-3.5 rounded-lg border border-(--ametista-200) bg-card p-5 max-md:p-4" data-testid={`agent-template-${key}`}>
      <div className="flex gap-3">
        <span aria-hidden="true" className={`grid size-8 shrink-0 place-items-center rounded-md ${tone}`}><Icon className="size-4" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-(--stone-700)">{t(usesAi ? 'agents.panel.withAi' : 'agents.panel.withoutAi')}</p>
          <h4 id={nameId} className="mt-0.5 font-sans text-base font-semibold tracking-normal wrap-anywhere">{name}</h4>
          <p className="mt-1 text-sm text-(--stone-700) wrap-anywhere">{description}</p>
        </div>
      </div>
      <p className="mt-auto flex flex-wrap gap-1.5">{kinds.map((kind) => <KindChip key={kind} kind={kind} />)}</p>
      <Button id={buttonId} type="button" variant="outline" className="min-h-11 w-full" aria-labelledby={`${buttonId} ${nameId}`} loading={preparing} disabled={busy} onClick={onUse} data-testid={`agent-template-use-${key}`}>
        {t(preparing ? 'agents.templates.preparing' : 'agents.templates.use')}
      </Button>
    </li>
  );
}
