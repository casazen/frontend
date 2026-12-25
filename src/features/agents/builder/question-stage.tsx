import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dropzone } from '@/components/ui/dropzone';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useProperties } from '@/queries/use-properties';
import type { AgentRequestState } from '@/types/agents.types';
import { parseAmount } from '../agents-model';
import { CasaZenSays } from '../components/agent-panel';
import { RadioCards } from '../components/radio-cards';
import { isDecision, lastExchange } from './builder-model';
import { StageFooter, YouSaid } from './builder-parts';
import type { Builder } from './use-builder';

const FILES = ['application/pdf', 'image/jpeg', 'image/png', 'text/csv', '.xlsx', '.docx'];

export function QuestionStage({ builder, state, onCancel }: { builder: Builder; state: AgentRequestState; onCancel: () => void }) {
  const { t } = useTranslation();
  const { question } = state;
  const { busy } = builder;
  const [chosen, setChosen] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [value, setValue] = useState('');
  const decision = isDecision(state);
  const options = question?.options ?? [];
  const kind = question?.kind ?? 'text';
  const writes = kind === 'text' || (kind === 'person' && options.length === 0);
  const amount = kind === 'amount' ? parseAmount(value) : null;
  const ready = options.length > 0 && chosen !== null ? chosen
    : writes ? text.trim()
      : kind === 'amount' ? (amount === null ? '' : String(amount))
        : kind === 'date' || kind === 'property' ? value : '';
  const thread = state.messages.filter((message) => message.from === 'you' || message.text !== question?.text);

  return (
    <>
      {decision ? <DecisionWords state={state} /> : (
        <>
          {thread.map((message, index) => (message.from === 'you' ? <YouSaid key={index}>{message.text}</YouSaid> : <CasaZenSays key={index}>{message.text}</CasaZenSays>))}
          {question ? <CasaZenSays>{question.text}</CasaZenSays> : null}
        </>
      )}
      {options.length > 0 ? (
        <RadioCards
          legend={question?.text ?? ''}
          plain={!decision}
          value={chosen}
          disabled={busy}
          onChange={setChosen}
          options={options.map(({ key, label, detail }) => ({ value: key, title: label, detail }))}
        />
      ) : kind === 'amount' ? <AmountField value={value} onChange={setValue} disabled={busy} />
        : kind === 'date' ? <DateField value={value} onChange={setValue} disabled={busy} />
          : kind === 'property' ? <PropertyField value={value} onChange={setValue} disabled={busy} />
            : kind === 'file' ? (
              <Dropzone accept={FILES} multiple={false} disabled={busy} title={t('agents.builder.file.title')} buttonLabel={t('agents.builder.file.choose')} hint={t('agents.builder.file.hint')} onFiles={([file]) => builder.sendFile(file)} />
            ) : null}
      {writes ? <WrittenAnswer label={t(kind === 'person' ? 'agents.builder.personName' : 'agents.builder.yourAnswer')} value={text} onChange={setText} disabled={busy} />
        : question?.allowText ? (
          <WrittenAnswer label={t('agents.builder.orWrite')} value={text} onChange={setText} disabled={busy} onSend={() => builder.answer(text.trim())} />
        ) : null}
      <StageFooter>
        <Button type="button" variant="outline" onClick={onCancel}>{t('agents.cancel')}</Button>
        {kind === 'file' && options.length === 0 ? null : (
          <Button type="button" disabled={!ready} loading={busy} onClick={() => builder.answer(ready)} data-testid="agent-builder-continue">{t(state.status === 'conflict' ? 'agents.builder.confirm' : 'agents.builder.continue')}</Button>
        )}
      </StageFooter>
    </>
  );
}

function DecisionWords({ state }: { state: AgentRequestState }) {
  const { says } = lastExchange(state);
  return says.map((text) => <CasaZenSays key={text}>{text}</CasaZenSays>);
}

interface FieldProps {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}

export function WrittenAnswer({ label, value, onChange, disabled, onSend }: FieldProps & { label: string; onSend?: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">{label}</label>
      <div className="mt-1.5 flex items-end gap-2">
        <Textarea id={id} rows={onSend ? 1 : 3} className={onSend ? 'min-h-11' : undefined} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
        {onSend ? <Button type="button" variant="outline" className="min-h-11" disabled={disabled || !value.trim()} onClick={onSend}>{t('agents.builder.send')}</Button> : null}
      </div>
    </div>
  );
}

function AmountField({ value, onChange, disabled }: FieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const wrong = value.trim() !== '' && parseAmount(value) === null;
  return (
    <div className="max-w-60">
      <label htmlFor={id} className="text-sm font-semibold">{t('agents.question.amount')}</label>
      <div className="relative mt-1.5">
        <Input id={id} inputMode="decimal" autoComplete="off" className="h-11 pe-9" value={value} disabled={disabled} aria-invalid={wrong || undefined} aria-describedby={wrong ? `${id}-problem` : undefined} onChange={(event) => onChange(event.target.value)} />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 end-3 grid place-items-center text-sm text-(--stone-700)">€</span>
      </div>
      {wrong ? <p id={`${id}-problem`} role="alert" className="mt-1.5 text-sm text-danger-foreground">{t('agents.question.amountProblem')}</p> : null}
    </div>
  );
}

function DateField({ value, onChange, disabled }: FieldProps) {
  const { t } = useTranslation();
  const id = useId();
  return (
    <div className="max-w-60">
      <label htmlFor={id} className="text-sm font-semibold">{t('agents.builder.date')}</label>
      <Input id={id} type="date" className="mt-1.5 h-11" value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

function PropertyField({ value, onChange, disabled }: FieldProps) {
  const { t } = useTranslation();
  const id = useId();
  const properties = useProperties();
  const homes = Array.isArray(properties.data) ? properties.data : [];
  return (
    <div>
      <label htmlFor={id} className="text-sm font-semibold">{t('agents.builder.home')}</label>
      <Select id={id} wrapperClassName="mt-1.5" className="h-11" value={value} disabled={disabled || properties.isPending} onChange={(event) => onChange(event.target.value)}>
        <option value="">{t(properties.isPending ? 'agents.loading' : 'agents.builder.chooseHome')}</option>
        {homes.map((home) => <option key={home.id} value={home.id}>{home.name}</option>)}
      </Select>
      {properties.isError ? (
        <p role="alert" className="mt-1.5 flex flex-wrap items-center gap-2 text-sm text-danger-foreground">
          {t('agents.builder.homesError')}
          <Button type="button" variant="outline" size="sm" onClick={() => void properties.refetch()}>{t('agents.builder.retry')}</Button>
        </p>
      ) : null}
    </div>
  );
}
