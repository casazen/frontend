import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BrainCircuit } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { FilterPill, FilterRow, FilterSearchInput, FiltersFields, FiltersMenu } from '@/components/shared/filter-row';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useAgentMemory, useAgentSettings, useConfirmAgentMemory, useRejectAgentMemory, useRemoveAgentMemory } from '@/queries/agents.queries';
import type { AgentMemoryItem } from '@/types/agents.types';
import { agentTabPath } from '../agents-paths';
import type { AgentMemoryProps } from '../agents-screens';
import { useAgentsStore } from '../agents-store';
import { appPath } from '../builder/builder-model';
import { LINK_BUTTON } from '../components/agent-looks';
import { ActionRow, ActionRows } from '../components/action-rows';
import { ListLoading, NothingFound } from '../components/list-states';
import { useAgentAccess, useAgentsBase } from '../use-agents-base';
import { useAgentsOn } from '../use-agents-on';
import { MemoryForm } from './memory-form';
import { filterMemory, isEditable, MEMORY_TOPICS, NO_MEMORY_FILTERS, originOf, subjectsOf, topicOf, type MemoryFilter, type MemoryOrigin } from './memory-model';

const ALWAYS_THERE: ReadonlySet<MemoryFilter> = new Set(['all', 'property', 'supplier', 'guestRequests', 'solutions']);
const ORIGINS: readonly MemoryOrigin[] = ['operator', 'observed', 'system'];

export default function MemoryTab({ adding, onAddingChange }: AgentMemoryProps) {
  const { t } = useTranslation();
  const base = useAgentsBase();
  const { canWrite } = useAgentAccess();
  const { builder } = useAgentsOn();
  const openPanel = useAgentsStore((store) => store.open);
  const memory = useAgentMemory();
  const settings = useAgentSettings();
  const confirm = useConfirmAgentMemory();
  const reject = useRejectAgentMemory();
  const remove = useRemoveAgentMemory();
  const describe = useMemoryDetail();
  const [filters, setFilters] = useState(NO_MEMORY_FILTERS);
  const [editing, setEditing] = useState<AgentMemoryItem | null>(null);
  const [removing, setRemoving] = useState<AgentMemoryItem | null>(null);
  const change = (part: Partial<typeof filters>) => setFilters((current) => ({ ...current, ...part }));

  if (memory.isError && !memory.data) return <ErrorState title={t('agents.memory.loadError')} error={memory.error} onRetry={() => void memory.refetch()} testId="agent-memory-error" />;
  if (!memory.data) return <ListLoading testId="agent-memory-loading" />;

  const items = memory.data;
  const proposed = items.filter((item) => item.status === 'proposed');
  const active = items.filter((item) => item.status === 'active');
  const inEveryTopic = filterMemory(active, { ...filters, topic: 'all' });
  const count = (topic: MemoryFilter) => (topic === 'all' ? inEveryTopic.length : inEveryTopic.filter((item) => topicOf(item) === topic).length);
  const shown = filterMemory(active, filters);
  const subjects = subjectsOf(active);
  const origins = ORIGINS.filter((origin) => active.some((item) => originOf(item) === origin));
  const chosen = Number(filters.subject !== null) + Number(filters.origin !== null);
  const deciding = confirm.isPending || reject.isPending;

  return (
    <div className="space-y-5" data-testid="agent-memory">
      {settings.data?.memoryEnabled === false ? (
        <p role="status" className="flex flex-wrap items-center gap-x-3 rounded-lg bg-warning-soft px-4 py-2 text-sm text-warning-foreground">
          {t('agents.memory.off')} <Link className={LINK_BUTTON} to={agentTabPath(base, 'rules')}>{t('agents.memory.toRules')}</Link>
        </p>
      ) : null}

      {proposed.length > 0 ? (
        <section aria-labelledby="agent-memory-proposed" className="space-y-3">
          <h2 id="agent-memory-proposed" className="font-sans text-lg font-semibold tracking-normal">{t('agents.memory.toConfirm')}</h2>
          <ActionRows>
            {proposed.map((item) => {
              const against = items.filter((other) => item.conflictsWith.includes(other.id));
              const place = appPath(item.setting?.url);
              return (
                <ActionRow key={item.id} testId={`agent-memory-${item.id}`} title={item.text} detail={against.length > 0 ? t('agents.memory.against', { text: against.map(({ text }) => text).join('», «') }) : describe(item, true)}>
                  {canWrite ? (
                    <>
                      <Button type="button" variant="outline" disabled={deciding} onClick={() => reject.mutate(item.id)}>{t(against.length > 0 ? 'agents.memory.keepBefore' : 'agents.memory.no')}</Button>
                      {place
                        ? <Button asChild><Link to={place}>{t('agents.memory.changeInSettings')}</Link></Button>
                        : <Button type="button" disabled={deciding} onClick={() => confirm.mutate(item.id)}>{t(against.length > 0 ? 'agents.memory.thisOne' : 'agents.memory.remember')}</Button>}
                    </>
                  ) : null}
                </ActionRow>
              );
            })}
          </ActionRows>
        </section>
      ) : null}

      {active.length === 0 ? (
        <EmptyState icon={BrainCircuit} title={t('agents.memory.empty.title')} description={t('agents.memory.empty.text')} action={canWrite ? { label: t('agents.memory.add'), onClick: () => onAddingChange(true) } : undefined} />
      ) : (
        <section aria-label={t('agents.memory.list')} className="space-y-3">
          <FilterRow
            label={t('listView.filters.title')}
            search={<FilterSearchInput label={t('agents.memory.search')} placeholder={t('agents.memory.search')} value={filters.text} onChange={(event) => change({ text: event.target.value })} />}
            searchClassName="md:w-56"
            pillsLabel={t('agents.memory.byTopic')}
            pills={(['all', ...MEMORY_TOPICS] as const).filter((topic) => ALWAYS_THERE.has(topic) || filters.topic === topic || count(topic) > 0).map((topic) => (
              <FilterPill key={topic} aria-pressed={filters.topic === topic} count={count(topic)} onClick={() => change({ topic })} data-testid={`agent-memory-filter-${topic}`}>
                {t(`agents.memory.topic.${topic}`)}
              </FilterPill>
            ))}
            end={(
              <FiltersMenu count={chosen} onClear={chosen > 0 ? () => change({ subject: null, origin: null }) : undefined}>
                <FiltersFields>
                  <label className="block text-sm font-semibold">
                    {t('agents.memory.about')}
                    <Select className="h-11 font-normal" wrapperClassName="mt-1.5" value={filters.subject ?? ''} onChange={(event) => change({ subject: event.target.value || null })}>
                      <option value="">{t('agents.list.everything')}</option>
                      {subjects.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                    </Select>
                  </label>
                  {origins.length > 1 ? (
                    <label className="block text-sm font-semibold">
                      {t('agents.memory.origin')}
                      <Select className="h-11 font-normal" wrapperClassName="mt-1.5" value={filters.origin ?? ''} onChange={(event) => change({ origin: ORIGINS.find((origin) => origin === event.target.value) ?? null })}>
                        <option value="">{t('agents.list.everything')}</option>
                        {origins.map((origin) => <option key={origin} value={origin}>{t(`agents.memory.originName.${origin}`)}</option>)}
                      </Select>
                    </label>
                  ) : null}
                </FiltersFields>
              </FiltersMenu>
            )}
          />
          {shown.length === 0 ? <NothingFound onClear={() => setFilters(NO_MEMORY_FILTERS)}>{t('agents.memory.nothing')}</NothingFound> : (
            <ActionRows>
              {shown.map((item) => (
                <ActionRow key={item.id} testId={`agent-memory-${item.id}`} title={item.text} detail={describe(item)}>
                  {canWrite ? (
                    <>
                      {builder && topicOf(item) === 'guestRequests' ? <Button type="button" variant="outline" onClick={() => openPanel({ kind: 'build', request: { intent: 'new', text: item.text } })}>{t('agents.memory.useInFlow')}</Button> : null}
                      {isEditable(item) ? <Button type="button" variant="outline" aria-label={t('agents.memory.editOne', { text: item.text })} onClick={() => setEditing(item)}>{t('agents.edit')}</Button> : null}
                      <Button type="button" variant="outline" aria-label={t('agents.memory.removeOne', { text: item.text })} onClick={() => setRemoving(item)}>{t('agents.memory.remove')}</Button>
                    </>
                  ) : null}
                </ActionRow>
              ))}
            </ActionRows>
          )}
        </section>
      )}

      {adding || editing ? (
        <MemoryForm key={editing?.id ?? 'new'} item={editing} onClose={() => { setEditing(null); onAddingChange(false); }} />
      ) : null}
      <ConfirmationDialog
        open={removing !== null}
        onOpenChange={(open) => { if (!open) setRemoving(null); }}
        title={t('agents.memory.removeTitle')}
        description={removing ? t('agents.memory.removeText', { text: removing.text }) : ''}
        confirmLabel={t('agents.memory.remove')}
        variant="destructive"
        isLoading={remove.isPending}
        onConfirm={async () => { if (removing) await remove.mutateAsync(removing.id); }}
      />
    </div>
  );
}

/** What the information is about, and where it comes from: a memory without its origin cannot be judged. */
function useMemoryDetail() {
  const { t, i18n } = useTranslation();
  const day = (instant: string) => formatRomeDateTime(instant, i18n.language, { day: 'numeric', month: 'long' });
  return (item: AgentMemoryItem, waiting = false): string => {
    const origin = originOf(item);
    const date = day(item.createdAt);
    const source = origin === null ? item.source
      : origin === 'operator' ? (item.byReader ? t('agents.memory.from.you', { date }) : item.authorName ? t('agents.memory.from.person', { name: item.authorName, date }) : t('agents.memory.from.operator', { date }))
        : t(origin === 'system' ? 'agents.memory.from.system' : waiting ? 'agents.memory.from.noticed' : 'agents.memory.from.confirmed', { date });
    if (waiting) return [item.subject?.label, item.setting?.current ? t('agents.memory.inSettings', { value: item.setting.current }) : null, source].filter(Boolean).join(' · ');
    return [item.subject?.label ?? t(`agents.memory.topic.${topicOf(item)}`), source, item.expiresAt ? t('agents.memory.until', { date: day(item.expiresAt) }) : null].filter(Boolean).join(' · ');
  };
}
