import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, CircleAlert, Minus } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { SkeletonLine } from '@/components/ui/skeleton';
import { getProblemMessage } from '@/lib/api-errors';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useAutomationHistory, useHostAutomations, usePreviewHostAutomation, useRunHostAutomation, useSaveHostAutomation } from '@/queries/use-host-automations';
import { useOwnerNames } from '@/queries/use-owner-accounting';
import { useProperties } from '@/queries/use-properties';
import type { HostAutomation as SavedAutomation, HostAutomationCase, HostAutomationRunResult, HostAutomationSettings, RequestCondition } from '@/types/host-automation.types';
import { HOST_KIND_OF, isWithoutAi, type HostKind } from './automation-model';
import type { AutomationRequest } from './automation-store';
import { Actions, Flow, ModeChoice, ModuleNeeded, StepBar, type AutomationStepProps } from './automation-parts';
import { caseSubject, caseText, HOST_SHAPE, isDone, REQUEST_CONDITIONS, settingsOf, startedText, withMode } from './host-automation-model';
import { useRoutinesPlace } from './use-automation-offers';
import { WhereChoice } from './where-choice';

type Props = AutomationStepProps & Pick<AutomationRequest, 'propertyId' | 'subjectId' | 'subject'> & { kind: HostKind };
type PlaceProps = { chosen: readonly string[]; onChange: (ids: string[], complete: boolean) => void };

const CANNOT_REACH = ['no_email', 'owner_no_access'];

function Homes({ propertyId, ...props }: PlaceProps & { propertyId?: string }) {
  const properties = useProperties({ mode: 'short' });
  return <WhereChoice of="homes" items={Array.isArray(properties.data) ? properties.data : []} hereId={propertyId} {...props} />;
}

function Owners(props: PlaceProps) {
  const owners = useOwnerNames();
  const items = (Array.isArray(owners.data) ? owners.data : []).map((owner) => ({ id: owner.id, name: `${owner.firstName} ${owner.lastName}`.trim() }));
  return <WhereChoice of="owners" items={items} {...props} />;
}

function Cases({ kind, cases }: { kind: HostKind; cases: readonly HostAutomationCase[] }) {
  const { t, i18n } = useTranslation();
  return (
    <div className="space-y-4" aria-live="polite" data-testid="automation-trial">
      <p className="text-muted-foreground">{t(cases.length ? 'automationMore.trial.intro' : `automationMore.trial.none.${kind}`)}</p>
      <ul role="list" className="divide-y">
        {cases.map((item) => {
          const stopped = !item.would && CANNOT_REACH.includes(item.code);
          const Icon = item.would ? Check : stopped ? CircleAlert : Minus;
          return (
            <li key={item.subjectId} className="flex gap-3 py-3.5" data-testid="automation-case">
              <span aria-hidden="true" className={cn('grid size-7 shrink-0 place-items-center rounded-full', item.would ? 'bg-success-soft text-success-foreground' : stopped ? 'bg-warning-soft text-warning-foreground' : 'bg-muted text-muted-foreground')}>
                <Icon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="font-semibold wrap-anywhere">{caseSubject(item, kind, i18n.language)}</p>
                <p className="text-sm text-muted-foreground wrap-anywhere">{caseText(item, t, i18n.language)}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function History({ kind }: { kind: HostKind }) {
  const { t, i18n } = useTranslation();
  const history = useAutomationHistory(HOST_KIND_OF[kind]);
  const items = Array.isArray(history.data) ? history.data : [];
  if (history.isError) return <p role="status" className="text-sm">{t('automationMore.history.error')}</p>;
  if (!history.isSuccess) return <SkeletonLine lines={2} />;
  return (
    <section data-testid="automation-history">
      <h3 className="font-semibold">{t('automationMore.history.title')}</h3>
      {items.length === 0 ? <p className="mt-1 text-sm text-muted-foreground">{t('automationMore.history.none')}</p> : (
        <ul role="list" className="mt-1 divide-y">
          {items.map((item) => (
            <li key={`${item.at}-${item.subject ?? ''}`} className="py-2.5 text-sm">
              <p className="font-semibold wrap-anywhere">{[item.subject, item.propertyName].filter(Boolean).join(', ')}</p>
              <p className="text-muted-foreground">{formatRomeDateTime(item.at, i18n.language)} · {startedText(item, t)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Steps({ kind, saved, propertyId, subjectId, subject, needsModule, onBack, onClose, onDone, onBusy }: Props & { saved: SavedAutomation | undefined }) {
  const { t } = useTranslation();
  const routinesPlace = useRoutinesPlace();
  const id = useId();
  const server = HOST_KIND_OF[kind];
  const shape = HOST_SHAPE[kind];
  const withoutAi = isWithoutAi(kind);
  const on = saved?.enabled === true;
  const [settings, setSettings] = useState<HostAutomationSettings>(() => settingsOf(kind, saved));
  const [placed, setPlaced] = useState(true);
  const [step, setStep] = useState(0);
  const [cases, setCases] = useState<HostAutomationCase[]>([]);
  const [startNow, setStartNow] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const preview = usePreviewHostAutomation();
  const save = useSaveHostAutomation();
  const run = useRunHostAutomation();
  const busy = preview.isPending || save.isPending || run.isPending;
  const set = (change: Partial<HostAutomationSettings>) => setSettings({ ...settings, ...change });
  const text = (key: string, values?: Record<string, unknown>) => t(`automationMore.${kind}.${key}`, values);
  const about = subject ?? t('automationMore.thisWork');
  const starts = Boolean(subjectId) && settings.mode !== 'Trial';

  const work = async (what: () => Promise<void>, failure: string) => {
    setError(null);
    onBusy(true);
    try {
      await what();
    } catch (reason) {
      setError(getProblemMessage(reason, t) ?? t(failure));
    } finally {
      onBusy(false);
    }
  };

  const tryIt = () => work(async () => {
    setCases(await preview.mutateAsync({ kind: server, settings }));
    setStep(1);
  }, 'automation.trial.error');

  const activate = () => work(async () => {
    await save.mutateAsync({ kind: server, settings });
    if (settings.mode === 'Trial') {
      onDone({ title: t('automationMore.done.trial'), body: t('automationMore.done.trialBody') });
      return;
    }
    const title = t(settings.mode === 'Prepare' ? 'automationMore.done.prepare' : withoutAi ? 'automationMore.done.casazen' : 'automation.done.ai');
    if (!starts || !startNow || !subjectId) {
      onDone({ title, body: t(kind === 'requests' ? 'automationMore.done.bodyRequests' : 'automationMore.done.body') });
      return;
    }
    // The automation is on whatever happens now: only this piece of work is said not to be done.
    const result: HostAutomationRunResult | null = await run.mutateAsync({ kind: server, subjectId }).catch(() => null);
    onDone({
      title,
      body: result === null ? t('automationMore.started.unknown')
        : isDone(result) ? t('automationMore.done.started', { what: text('started', { subject: about }) }) : startedText(result, t),
    });
  }, 'automation.activate.error');

  const turnOff = () => work(async () => {
    await save.mutateAsync({ kind: server, settings: { ...settingsOf(kind, saved), enabled: false } });
    onDone({ title: t('automationMore.done.off'), body: t('automationMore.done.offBody') });
  }, 'automationMore.offError');

  const place = shape.where === 'homes'
    ? <Homes propertyId={propertyId} chosen={settings.propertyIds} onChange={(propertyIds, complete) => { set({ propertyIds }); setPlaced(complete); }} />
    : shape.where === 'owners' ? <Owners chosen={settings.ownerIds} onChange={(ownerIds, complete) => { set({ ownerIds }); setPlaced(complete); }} /> : null;
  const condition = kind === 'requests' ? (
    <Select aria-label={t('automation.flow.onlyIf')} value={settings.condition} data-testid="automation-condition"
      onChange={(event) => {
        const next = event.target.value as RequestCondition;
        set({ condition: next, mode: next === 'AllChecks' ? settings.mode : 'Prepare' });
      }}>
      {REQUEST_CONDITIONS.map((option) => <option key={option} value={option}>{text(`condition.${option}`)}</option>)}
    </Select>
  ) : null;

  return (
    <>
      <StepBar steps={[t('automation.steps.what'), t('automation.steps.trial'), t('automation.steps.activate')]} current={step} />

      {step === 0 ? (
        <div className="space-y-5">
          {on ? (
            <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-success-soft p-3" data-testid="automation-on">
              <p className="min-w-0 flex-1 basis-40 font-semibold text-success-foreground">{t(saved.mode === 'Trial' ? 'automationMore.on.trial' : 'automationMore.on.live')}</p>
              <Button type="button" variant="outline" className="min-h-11" loading={save.isPending} disabled={busy} onClick={() => void turnOff()} data-testid="automation-off">{t('automationMore.on.off')}</Button>
            </div>
          ) : null}
          <Flow
            withoutAi={withoutAi}
            when={shape.days.length > 1 ? (
              <Select aria-label={t('automation.flow.when')} value={String(settings.daysBefore)} data-testid="automation-when" onChange={(event) => set({ daysBefore: Number(event.target.value) })}>
                {shape.days.map((days) => <option key={days} value={days}>{text(`days.${days}`)}</option>)}
              </Select>
            ) : text('when')}
            onlyLabel={place ? t('automation.flow.where') : undefined}
            only={place ?? condition ?? text('only')}
            does={text('does')}
            fail={text('fail')}
          />
          {kind === 'requests' ? <p className="text-sm text-muted-foreground">{text('rating')}</p> : null}
          {on ? <History kind={kind} /> : null}
          {needsModule ? <ModuleNeeded onClose={onClose} /> : null}
        </div>
      ) : step === 1 ? <Cases kind={kind} cases={cases} /> : (
        <div className="space-y-4">
          <ModeChoice
            legend={t('automation.activate.freedom')}
            value={settings.mode}
            onChange={(mode) => setSettings(withMode(settings, mode))}
            options={shape.modes.map((mode) => ({ value: mode, label: text(`mode.${mode}.label`), hint: text(`mode.${mode}.hint`) }))}
          />
          {starts ? (
            <div className="flex min-h-11 items-center gap-2.5" data-testid="automation-start">
              <Checkbox id={`${id}-start`} checked={startNow} onCheckedChange={(checked) => setStartNow(checked === true)} />
              <Label htmlFor={`${id}-start`} className="wrap-anywhere">{settings.mode === 'Prepare' ? t('automationMore.startPrepare', { subject: about }) : text('start', { subject: about })}</Label>
            </div>
          ) : null}
          <p className="text-sm text-muted-foreground">{withoutAi ? t('automationMore.note.casazen') : t('automationMore.note.ai', { place: routinesPlace })}</p>
        </div>
      )}

      {error ? <Alert variant="danger" className="mt-4" data-testid="automation-error">{error}</Alert> : null}

      <Actions>
        {step === 0 ? (
          <>
            <Button type="button" variant="outline" disabled={busy} onClick={onBack ?? onClose}>{t(onBack ? 'automation.back' : 'automation.cancel')}</Button>
            {needsModule ? null : <Button type="button" disabled={busy || !placed} loading={preview.isPending} onClick={() => void tryIt()} data-testid="automation-next">{t('automation.try')}</Button>}
          </>
        ) : (
          <>
            <Button type="button" variant="outline" disabled={busy} onClick={() => { setError(null); setStep(step - 1); }}>{t('automation.back')}</Button>
            {step === 1
              ? <Button type="button" onClick={() => setStep(2)} data-testid="automation-next">{t('automation.next')}</Button>
              : <Button type="button" loading={save.isPending || run.isPending} onClick={() => void activate()} data-testid="automation-activate">{t(on ? 'automationMore.save' : 'automation.activateAction')}</Button>}
          </>
        )}
      </Actions>
    </>
  );
}

export function HostAutomation(props: Props) {
  const { t } = useTranslation();
  const automations = useHostAutomations();
  if (automations.isError) {
    return (
      <Alert variant="danger" data-testid="automation-load-error">
        {t('automationMore.loadError')} <button type="button" className="min-h-11 font-semibold underline" onClick={() => void automations.refetch()}>{t('automation.retry')}</button>
      </Alert>
    );
  }
  if (!automations.data) return <SkeletonLine lines={5} />;
  return <Steps {...props} saved={automations.data.find((item) => item.kind === HOST_KIND_OF[props.kind])} />;
}
