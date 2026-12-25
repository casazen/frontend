import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { romeDateOf, romeWallTimeToUtc, todayInRome } from '@/lib/stay-dates';
import { useAddAgentMemory, useUpdateAgentMemory } from '@/queries/agents.queries';
import { useTrustedSuppliers } from '@/queries/trustedSuppliers';
import { useProperties } from '@/queries/use-properties';
import type { AgentMemoryItem } from '@/types/agents.types';
import { AgentPanel } from '../components/agent-panel';
import { topicOf, WRITABLE_TOPICS, type WritableTopic } from './memory-model';

const MAX_LENGTH = 400;

/** The end of the day the person chose, in Italy: the information still holds on that day. */
const endOf = (day: string) => (day ? romeWallTimeToUtc(day, '23:59') : null);

export function MemoryForm({ item, onClose }: { item: AgentMemoryItem | null; onClose: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  const [text, setText] = useState(item?.text ?? '');
  const [topic, setTopic] = useState<WritableTopic>('organization');
  const [subjectId, setSubjectId] = useState('');
  const [until, setUntil] = useState(romeDateOf(item?.expiresAt));
  const properties = useProperties(undefined, { enabled: item === null && topic === 'property' });
  const suppliers = useTrustedSuppliers(item === null && topic === 'supplier');
  const add = useAddAgentMemory();
  const update = useUpdateAgentMemory();
  const busy = add.isPending || update.isPending;
  const subjects = topic === 'property'
    ? (Array.isArray(properties.data) ? properties.data : []).map((home) => ({ id: home.id, label: home.name }))
    : (suppliers.data ?? []).map((supplier) => ({ id: supplier.supplierOrgId, label: supplier.supplierName ?? '' })).filter(({ label }) => label !== '');
  const subjectsState = topic === 'property' ? properties : suppliers;
  const ready = text.trim() !== '' && (item !== null || topic === 'organization' || subjectId !== '');

  function save() {
    const saved = item
      ? update.mutateAsync({ id: item.id, changes: { text: text.trim(), expiresAt: endOf(until) } })
      : add.mutateAsync({ scope: topic, ...(topic === 'organization' ? {} : { subjectType: topic, subjectId }), text: text.trim(), expiresAt: endOf(until) });
    saved.then(onClose, () => undefined);
  }

  return (
    <AgentPanel
      title={t(item ? 'agents.memory.edit' : 'agents.memory.new')}
      withAi={false}
      busy={busy}
      onClose={onClose}
      testId="agent-memory-form"
      footer={(
        <>
          <Button type="button" variant="outline" disabled={busy} onClick={onClose}>{t('agents.cancel')}</Button>
          <Button type="button" disabled={!ready} loading={busy} onClick={save} data-testid="agent-memory-save">{t(item ? 'agents.save' : 'agents.memory.remember')}</Button>
        </>
      )}
    >
      {item ? <p className="text-sm text-(--stone-700)">{item.subject?.label ?? t(`agents.memory.topic.${topicOf(item)}`)}</p> : (
        <div>
          <label htmlFor={`${id}-topic`} className="text-sm font-semibold">{t('agents.memory.about')}</label>
          <Select id={`${id}-topic`} className="h-11" wrapperClassName="mt-1.5" value={topic} disabled={busy} onChange={(event) => { setTopic(WRITABLE_TOPICS.find((value) => value === event.target.value) ?? 'organization'); setSubjectId(''); }}>
            {WRITABLE_TOPICS.map((value) => <option key={value} value={value}>{t(`agents.memory.aboutOption.${value}`)}</option>)}
          </Select>
        </div>
      )}
      {item === null && topic !== 'organization' ? (
        <div>
          <label htmlFor={`${id}-subject`} className="text-sm font-semibold">{t(`agents.memory.which.${topic}`)}</label>
          <Select id={`${id}-subject`} className="h-11" wrapperClassName="mt-1.5" value={subjectId} disabled={busy || subjectsState.isPending} onChange={(event) => setSubjectId(event.target.value)}>
            <option value="">{t(subjectsState.isPending ? 'agents.loading' : 'agents.memory.choose')}</option>
            {subjects.map(({ id: value, label }) => <option key={value} value={value}>{label}</option>)}
          </Select>
          {subjectsState.isError ? <p role="alert" className="mt-1.5 text-sm text-danger-foreground">{t('agents.memory.subjectsError')}</p> : null}
        </div>
      ) : null}
      <div>
        <label htmlFor={`${id}-text`} className="text-sm font-semibold">{t('agents.memory.text')}</label>
        <Textarea id={`${id}-text`} rows={3} maxLength={MAX_LENGTH} className="mt-1.5" value={text} disabled={busy} aria-describedby={`${id}-hint`} onChange={(event) => setText(event.target.value)} />
        <p id={`${id}-hint`} className="mt-1.5 text-[13px] text-(--stone-700)">{t('agents.memory.textHint')}</p>
      </div>
      <div className="max-w-60">
        <label htmlFor={`${id}-until`} className="text-sm font-semibold">{t('agents.memory.untilField')}</label>
        <Input id={`${id}-until`} type="date" className="mt-1.5 h-11" min={todayInRome()} value={until} disabled={busy} onChange={(event) => setUntil(event.target.value)} />
      </div>
    </AgentPanel>
  );
}
