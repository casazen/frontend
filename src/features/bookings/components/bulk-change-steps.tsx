import { useContext, useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormContext, useWatch } from 'react-hook-form';
import type { TFunction } from 'i18next';
import { Check, Plug, PlugZap, RefreshCw, TriangleAlert } from 'lucide-react';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { WizardSummary, type WizardSummaryItem } from '@/components/shared/wizard/wizard-summary';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { translateValidationMessage } from '@/i18n/validation-message';
import { getProblemMessage } from '@/lib/api-errors';
import { addDays, formatStayDate, todayInRome } from '@/lib/stay-dates';
import { useProperties } from '@/queries/use-properties';
import { usePreviewCalendarChange } from '@/queries/use-calendar-changes';
import { WEEKDAYS, type CalendarChangePreview, type CalendarChangeValues, type Weekday } from '@/types/calendar-changes.types';
import { formatDayPrice } from '../lib/day-layer';
import { KEEP, type DayRuleField, type DayRulesValues, type FieldAction, type NumberRuleField } from '../lib/day-rules-model';
import { BULK_CHANGE_STEP, BULK_MAX_PROPERTIES, changedDaysOf, changedFields, completePreview, firstInvalidStep, periodDays, toChangeRequest, type BulkChangeValues } from '../lib/bulk-change-model';
import { useDayLayer } from '../lib/use-day-layer';

const A_MONDAY = '2026-01-05';

/** The words of each value of a night, by key, written out so that the i18n test finds a missing translation. */
const FIELD_KEYS: Record<DayRuleField, { name: string; what: string }> = {
  price: { name: 'booking.calendar.bulk.fields.price', what: 'booking.calendar.bulk.summary.what.price' },
  minNights: { name: 'booking.calendar.bulk.fields.minNights', what: 'booking.calendar.bulk.summary.what.minNights' },
  maxNights: { name: 'booking.calendar.bulk.fields.maxNights', what: 'booking.calendar.bulk.summary.what.maxNights' },
  closedToArrival: { name: 'booking.calendar.bulk.fields.closedToArrival', what: 'booking.calendar.bulk.summary.what.closedToArrival' },
  closedToDeparture: { name: 'booking.calendar.bulk.fields.closedToDeparture', what: 'booking.calendar.bulk.summary.what.closedToDeparture' },
  closedToSale: { name: 'booking.calendar.bulk.fields.closedToSale', what: 'booking.calendar.bulk.summary.what.closedToSale' },
  minAdvanceDays: { name: 'booking.calendar.bulk.fields.minAdvanceDays', what: 'booking.calendar.bulk.summary.what.minAdvanceDays' },
  maxAdvanceDays: { name: 'booking.calendar.bulk.fields.maxAdvanceDays', what: 'booking.calendar.bulk.summary.what.maxAdvanceDays' },
};

const NUMBER_UNIT: Record<NumberRuleField, 'currency' | 'nights' | 'days'> = {
  price: 'currency',
  minNights: 'nights',
  maxNights: 'nights',
  minAdvanceDays: 'days',
  maxAdvanceDays: 'days',
};

const FLAG_FIELDS: readonly DayRuleField[] = ['closedToArrival', 'closedToDeparture', 'closedToSale'];
const FIELD_ORDER: readonly DayRuleField[] = ['price', 'minNights', 'maxNights', 'closedToArrival', 'closedToDeparture', 'minAdvanceDays', 'maxAdvanceDays'];
const PANEL_FIELD_ORDER: readonly DayRuleField[] = ['price', 'minNights', 'maxNights', 'minAdvanceDays', 'maxAdvanceDays', 'closedToArrival', 'closedToDeparture', 'closedToSale'];

function useErrorText() {
  const { t, i18n } = useTranslation();
  return (message: string | undefined) => translateValidationMessage(message, t, i18n);
}

export function PropertiesStep() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const { control, setValue, formState: { errors } } = useFormContext<BulkChangeValues>();
  const values = useWatch({ control }) as BulkChangeValues;
  const properties = useProperties({ mode: 'short' });
  const list = Array.isArray(properties.data) ? properties.data : [];
  const [query, setQuery] = useState('');
  const search = query.trim().toLocaleLowerCase();
  const visible = list.filter((property) => [property.name, property.city].some((value) => value?.toLocaleLowerCase().includes(search)));
  const canRead = useContext(WorkspaceContext)?.hasPermission('short-rent', 'property.read') ?? false;
  const connectorOn = useFeatureFlags().flags.octorateConnector;
  const today = todayInRome();
  const { layer } = useDayLayer(canRead ? { from: today, to: today } : undefined, canRead);
  const chosen = values.propertyIds ?? [];

  const choose = (ids: string[]) => setValue('propertyIds', ids, { shouldDirty: true });
  const selectVisible = () => choose([...new Set([...chosen, ...visible.map((property) => property.id)])].slice(0, BULK_MAX_PROPERTIES));
  const clearVisible = () => choose(chosen.filter((id) => !visible.some((property) => property.id === id)));
  const toggle = (id: string, on: boolean) => choose(on ? [...chosen.filter((other) => other !== id), id] : chosen.filter((other) => other !== id));
  const message = errorText((errors.propertyIds as { message?: string } | undefined)?.message);

  return (
    <div className="min-w-0 space-y-3" data-testid="bulk-properties-step">
      {properties.isError ? (
        <p role="alert" className="text-sm text-destructive" data-testid="bulk-properties-error">
          {t('booking.form.propertiesLoadError')}
        </p>
      ) : null}
      {!properties.isLoading && !properties.isError && list.length === 0 ? (
        <p className="text-sm text-foreground/70" data-testid="bulk-properties-empty">
          {t('booking.form.noProperties')}
        </p>
      ) : null}

      {list.length > 1 || query ? (
        <div className="flex flex-wrap items-center gap-2">
          <Input type="search" className="min-w-40 flex-1" aria-label={t('property.list.search')} placeholder={t('property.list.search')} value={query} onChange={(event) => setQuery(event.target.value)} />
          <Button type="button" size="sm" variant="outline" onClick={selectVisible} data-testid="bulk-select-all">
            {t('booking.calendar.bulk.properties.all')}
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={clearVisible} data-testid="bulk-select-none">
            {t('booking.calendar.bulk.properties.none')}
          </Button>
        </div>
      ) : null}

      {search && visible.length === 0 && <p role="status" className="rounded-xl bg-muted p-4 text-sm">{t('listView.noResults.title')}</p>}
      <ul className="grid gap-2 sm:grid-cols-2" role="list">
        {visible.map((property) => {
          const mirrored = connectorOn ? layer?.get(property.id)?.mirrored : undefined;
          const Icon = mirrored ? PlugZap : Plug;
          return (
            <li key={property.id}>
              <label className="flex h-full min-h-11 cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 has-checked:border-primary/60 has-checked:bg-primary/5">
                <input
                  type="checkbox"
                  className="mt-1 size-5 shrink-0 accent-[color:var(--color-primary)]"
                  checked={chosen.includes(property.id)}
                  onChange={(event) => toggle(property.id, event.target.checked)}
                  data-testid="bulk-property"
                  data-property-id={property.id}
                />
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-medium">{property.name}</span>
                  {property.city ? <span className="block break-words text-sm text-foreground/70">{property.city}</span> : null}
                  {mirrored !== undefined ? (
                    <span className="mt-1 flex items-center gap-1.5 text-sm text-foreground/80" data-testid="bulk-property-connection" data-mirrored={mirrored}>
                      <Icon aria-hidden="true" className="size-4 shrink-0" />
                      {t(mirrored ? 'booking.calendar.bulk.properties.connected' : 'booking.calendar.bulk.properties.notConnected')}
                    </span>
                  ) : null}
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {message ? (
        <p role="alert" className="text-sm text-destructive" data-testid="bulk-properties-problem">
          {message}
        </p>
      ) : null}
    </div>
  );
}

export function PeriodStep() {
  const { t, i18n } = useTranslation();
  const { control, register, setValue, formState: { errors } } = useFormContext<BulkChangeValues>();
  const values = useWatch({ control }) as BulkChangeValues;
  const days = periodDays(values.from, values.to);
  const weekdays = values.weekdays ?? [];

  const toggle = (weekday: Weekday, on: boolean) => setValue('weekdays', WEEKDAYS.filter((other) => (other === weekday ? on : weekdays.includes(other))), { shouldDirty: true });

  return (
    <div className="min-w-0 space-y-6" data-testid="bulk-period-step">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="bulk-from" label={t('booking.calendar.bulk.period.from')} error={errors.from}>
          {(field) => <Input {...field} type="date" {...register('from')} />}
        </Field>
        <Field
          id="bulk-to"
          label={t('booking.calendar.bulk.period.to')}
          error={errors.to}
          hint={days > 0 ? t('booking.calendar.bulk.period.days', { count: days }) : undefined}
        >
          {(field) => <Input {...field} type="date" min={todayInRome()} {...register('to')} />}
        </Field>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">{t('booking.calendar.bulk.period.weekdays')}</legend>
        <p className="text-sm text-foreground/70">{t('booking.calendar.bulk.period.weekdaysHint')}</p>
        <div className="flex flex-wrap gap-2">
          {WEEKDAYS.map((weekday, index) => (
            <label key={weekday} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm">
              <input
                type="checkbox"
                className="size-5 shrink-0 accent-[color:var(--color-primary)]"
                checked={weekdays.includes(weekday)}
                onChange={(event) => toggle(weekday, event.target.checked)}
                data-testid={`bulk-weekday-${weekday}`}
              />
              {formatStayDate(addDays(A_MONDAY, index), i18n.language, { weekday: 'long' })}
            </label>
          ))}
        </div>
        {errors.weekdays ? (
          <p role="alert" className="text-sm text-destructive" data-testid="bulk-weekdays-problem">
            {t((errors.weekdays as { message?: string }).message ?? BULK_WEEKDAYS_FALLBACK)}
          </p>
        ) : null}
      </fieldset>
    </div>
  );
}

const BULK_WEEKDAYS_FALLBACK = 'booking.calendar.bulk.errors.weekdaysRequired';

function shortActionLabel(action: FieldAction, phone: boolean, t: TFunction): string {
  if (action === 'Keep') return t(phone ? 'planner.bulk.keep' : 'booking.calendar.bulk.changes.keep');
  return t(action === 'Set' ? 'booking.calendar.bulk.changes.set' : 'planner.bulk.clear');
}

function actionLabel(flag: boolean, action: FieldAction, t: TFunction): string {
  if (action === 'Keep') return t('booking.calendar.bulk.changes.keep');
  if (action === 'Set') return t(flag ? 'booking.calendar.bulk.changes.close' : 'booking.calendar.bulk.changes.set');
  return t(flag ? 'booking.calendar.bulk.changes.reopen' : 'booking.calendar.bulk.changes.clear');
}

export function ChangesStep() {
  const { t } = useTranslation();
  const errorText = useErrorText();
  const inPanel = useFeatureFlags().flags.plannerCompact;
  const phone = useMediaQuery(PHONE_QUERY);
  const { control, setValue, formState: { errors } } = useFormContext<BulkChangeValues>();
  const rules = (useWatch({ control }) as BulkChangeValues).rules;
  const ruleErrors = errors.rules as ({ message?: string } & Partial<Record<DayRuleField, { text?: { message?: string } }>>) | undefined;

  const edit = (field: DayRuleField, next: DayRulesValues[DayRuleField]) => setValue(`rules.${field}`, next, { shouldDirty: true });

  return (
    <div className={inPanel ? 'planner-bulk__rules' : 'min-w-0 space-y-6'} data-testid="bulk-changes-step">
      {(inPanel ? PANEL_FIELD_ORDER : FIELD_ORDER).map((field) => {
        const flag = FLAG_FIELDS.includes(field);
        const rule = rules[field];
        const unit = flag ? null : NUMBER_UNIT[field as NumberRuleField];
        return (
          <div key={field} className={inPanel ? 'planner-bulk__rule' : 'space-y-3 rounded-xl border bg-card p-4'} data-testid={`bulk-rule-${field}`}>
            <p className="font-semibold">{t(inPanel && flag ? `booking.calendar.dayRules.${field}` : inPanel && field === 'price' ? 'booking.calendar.bulk.changes.priceLabel' : FIELD_KEYS[field].name)}</p>
            <Segmented<FieldAction>
              label={t(FIELD_KEYS[field].name)}
              value={rule.action}
              onValueChange={(action) => edit(field, action === 'Keep' ? KEEP : { action, text: action === 'Set' ? rule.text : '' })}
              options={(['Keep', 'Set', 'Clear'] as const).map((action) => ({
                value: action,
                label: inPanel ? shortActionLabel(action, phone, t) : actionLabel(flag, action, t),
                testId: `bulk-rule-${field}-${action}`,
              }))}
            />
            {rule.action === 'Set' && unit ? (
              <Field
                label={t(unit === 'currency' ? 'booking.calendar.bulk.changes.priceLabel' : unit === 'nights' ? 'booking.calendar.bulk.changes.nightsLabel' : 'booking.calendar.bulk.changes.daysLabel')}
                hint={unit === 'currency' ? t('booking.calendar.dayRules.priceHint') : undefined}
                error={errorText(ruleErrors?.[field]?.text?.message)}
              >
                <Input
                  inputMode={unit === 'currency' ? 'decimal' : 'numeric'}
                  autoComplete="off"
                  value={rule.text}
                  onChange={(event) => edit(field, { action: 'Set', text: event.target.value })}
                  data-testid={`bulk-rule-${field}-input`}
                />
              </Field>
            ) : null}
          </div>
        );
      })}
      {errorText(ruleErrors?.message) ? (
        <p role="alert" className="text-sm text-destructive" data-testid="bulk-changes-problem">
          {errorText(ruleErrors?.message)}
        </p>
      ) : null}
    </div>
  );
}

type PreviewMutation = ReturnType<typeof usePreviewCalendarChange>;

function valueText(field: DayRuleField, values: CalendarChangeValues, currency: string, language: string, t: TFunction): string {
  switch (field) {
    case 'price':
      return formatDayPrice(values.priceCents, currency, language);
    case 'minNights':
      return t('booking.calendar.dayRules.current.nights', { count: values.minNights });
    case 'maxNights':
      return values.maxNights === undefined ? t('booking.calendar.dayRules.current.none') : t('booking.calendar.dayRules.current.nights', { count: values.maxNights });
    case 'closedToArrival':
      return t(values.closedToArrival ? 'booking.calendar.dayRules.current.closed' : 'booking.calendar.dayRules.current.open');
    case 'closedToDeparture':
      return t(values.closedToDeparture ? 'booking.calendar.dayRules.current.closed' : 'booking.calendar.dayRules.current.open');
    case 'closedToSale':
      return t(values.closedToSale ? 'booking.calendar.dayRules.current.saleClosed' : 'booking.calendar.dayRules.current.saleOpen');
    case 'minAdvanceDays':
      return values.minAdvanceDays === undefined ? t('booking.calendar.dayRules.current.none') : t('booking.calendar.dayRules.current.days', { count: values.minAdvanceDays });
    default:
      return values.maxAdvanceDays === undefined ? t('booking.calendar.dayRules.current.none') : t('booking.calendar.dayRules.current.days', { count: values.maxAdvanceDays });
  }
}

function diffTexts(before: CalendarChangeValues, after: CalendarChangeValues, currency: string, language: string, t: TFunction): string[] {
  return FIELD_ORDER.filter((field) => valueText(field, before, currency, language, t) !== valueText(field, after, currency, language, t)).map((field) =>
    t('booking.calendar.bulk.summary.diff', {
      field: t(FIELD_KEYS[field].name),
      from: valueText(field, before, currency, language, t),
      to: valueText(field, after, currency, language, t),
    }),
  );
}

function summaryItems(values: BulkChangeValues, names: (id: string) => string, t: TFunction, language: string): WizardSummaryItem[] {
  const days = periodDays(values.from, values.to);
  const period = `${formatStayDate(values.from, language)} - ${formatStayDate(values.to, language)} (${t('booking.calendar.bulk.period.days', { count: days })})`;
  const weekdays =
    values.weekdays.length === WEEKDAYS.length
      ? t('priceReview.allDays')
      : WEEKDAYS.filter((weekday) => values.weekdays.includes(weekday))
          .map((weekday) => formatStayDate(addDays(A_MONDAY, WEEKDAYS.indexOf(weekday)), language, { weekday: 'long' }))
          .join(', ');
  const changes = changedFields(values.rules).map((field) => {
    const rule = values.rules[field];
    const flag = FLAG_FIELDS.includes(field);
    const what = rule.action === 'Set' ? (flag ? t('booking.calendar.bulk.changes.close') : rule.text.trim()) : actionLabel(flag, 'Clear', t);
    return `${t(FIELD_KEYS[field].name)}: ${what}`;
  });
  return [
    { id: 'properties', label: t('booking.calendar.bulk.steps.properties.label'), value: values.propertyIds.map(names).join(', '), stepId: BULK_CHANGE_STEP.properties },
    { id: 'period', label: t('booking.calendar.bulk.steps.period.label'), value: weekdays ? `${period} · ${weekdays}` : period, stepId: BULK_CHANGE_STEP.period },
    {
      id: 'changes',
      label: t('booking.calendar.bulk.steps.changes.label'),
      value: changes.length > 0 ? (
        <ul className="list-none space-y-0.5 font-normal">
          {changes.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null,
      stepId: BULK_CHANGE_STEP.changes,
    },
  ];
}

interface SummaryStepProps {
  preview: PreviewMutation;
}

export function SummaryStep({ preview }: SummaryStepProps) {
  const { t, i18n } = useTranslation();
  const { control } = useFormContext<BulkChangeValues>();
  const values = useWatch({ control }) as BulkChangeValues;
  const properties = useProperties({ mode: 'short' });
  const canRead = useContext(WorkspaceContext)?.hasPermission('short-rent', 'property.read') ?? false;
  const today = todayInRome();
  const { layer } = useDayLayer(canRead ? { from: today, to: today } : undefined, canRead);

  const connectorOn = useFeatureFlags().flags.octorateConnector;
  const propertyList = Array.isArray(properties.data) ? properties.data : [];
  const names = (id: string) => propertyList.find((property) => property.id === id)?.name ?? '';
  const currencyOf = (id: string) => propertyList.find((property) => property.id === id)?.currency ?? layer?.get(id)?.currency ?? 'EUR';
  const invalidStep = firstInvalidStep(values);
  const requestKey = invalidStep ? null : JSON.stringify(toChangeRequest(values));
  const { mutate } = preview;
  useEffect(() => {
    if (requestKey) mutate(JSON.parse(requestKey) as Parameters<typeof mutate>[0]);
  }, [requestKey, mutate]);

  const items = summaryItems(values, names, t, i18n.language);
  const data = requestKey && preview.isSuccess && JSON.stringify(preview.variables) === requestKey ? preview.data : undefined;

  return (
    <div className="min-w-0 space-y-4" data-testid="bulk-summary-step">
      <WizardSummary items={items} />

      {invalidStep ? (
        <Alert variant="warning" data-testid="bulk-summary-invalid" title={t('booking.calendar.bulk.summary.invalidTitle')}>
          {t(`booking.calendar.bulk.summary.invalid.${invalidStep}`)}
        </Alert>
      ) : preview.isError ? (
        <div className="space-y-2" data-testid="bulk-summary-error">
          <Alert variant="danger" title={t('booking.calendar.bulk.summary.previewFailed')}>
            {getProblemMessage(preview.error, t) ?? t('booking.calendar.bulk.summary.previewFailedHint')}
          </Alert>
          <Button type="button" variant="outline" onClick={() => requestKey && mutate(JSON.parse(requestKey) as Parameters<typeof mutate>[0])} data-testid="bulk-summary-retry">
            {t('booking.calendar.bulk.summary.retry')}
          </Button>
        </div>
      ) : data ? (
        <>
          {!completePreview(data, values.propertyIds) && (
            <Alert variant="warning" title={t('priceReview.incomplete')}>
              <Button type="button" variant="outline" onClick={() => mutate(toChangeRequest(values))}>{t('booking.calendar.bulk.summary.retry')}</Button>
            </Alert>
          )}
          <PreviewBody preview={data} values={values} names={names} currencyOf={currencyOf} connectorOn={connectorOn} />
        </>
      ) : (
        <p role="status" aria-busy="true" className="text-sm text-foreground/70" data-testid="bulk-summary-loading">
          {t('booking.calendar.bulk.summary.loading')}
        </p>
      )}
    </div>
  );
}

interface PreviewBodyProps {
  preview: CalendarChangePreview;
  values: BulkChangeValues;
  names: (id: string) => string;
  currencyOf: (id: string) => string;
  connectorOn: boolean;
}

interface PanelPreviewProps extends PreviewBodyProps {
  what: string;
  roomMissing: ReadonlySet<string>;
}

function PanelPreview({ preview, values, names, currencyOf, connectorOn, what, roomMissing }: PanelPreviewProps) {
  const { t, i18n } = useTranslation();
  const changedDays = changedDaysOf(preview);
  const total = (key: 'unchangedDays' | 'skippedPastDays' | 'takenDays') => preview.properties.reduce((sum, property) => sum + property[key], 0);
  const counts = ([['changed', changedDays], ['unchanged', total('unchangedDays')], ['skippedPast', total('skippedPastDays')], ['taken', total('takenDays')]] as const)
    .filter(([, count]) => count > 0)
    .map(([key, count]) => t(`booking.calendar.bulk.summary.${key}`, { count }));
  const nameOf = (id: string, name: string) => name || names(id);
  const fields = changedFields(values.rules);
  const samples = preview.properties.flatMap((property) => property.samples.map((sample) => ({ sample, id: property.propertyId, name: nameOf(property.propertyId, property.name) })));
  const describe = (id: string, side: CalendarChangeValues) => fields.map((field) => valueText(field, side, currencyOf(id), i18n.language, t)).join(' · ');
  return (
    <div className="flex flex-col gap-3 text-[0.8125rem]" data-testid="bulk-summary-preview">
      {changedDays > 0 ? (
        <p className="font-semibold" data-testid="bulk-summary-headline">
          {t('booking.calendar.bulk.summary.headline', { what, days: t('booking.calendar.bulk.period.days', { count: changedDays }), count: preview.properties.length })}
        </p>
      ) : <p data-testid="bulk-summary-nothing">{t('booking.calendar.bulk.summary.nothingChanges')}</p>}
      <ul className="planner-bulk__lines" data-testid="bulk-summary-words">
        {counts.length > 0 ? <li><Check aria-hidden="true" /><span>{counts.join(' · ')}</span></li> : null}
        {connectorOn ? preview.properties.map((property) => {
          const name = nameOf(property.propertyId, property.name);
          const missing = roomMissing.has(property.propertyId);
          const Icon = property.mirrored && !missing ? RefreshCw : TriangleAlert;
          return (
            <li key={property.propertyId}>
              <Icon aria-hidden="true" />
              <span>{missing ? t('booking.calendar.bulk.summary.roomNotChosen', { name }) : property.mirrored ? t('booking.calendar.bulk.summary.mirrored', { name, count: property.estimatedQuotaUnits }) : t('booking.calendar.bulk.summary.notMirrored', { name })}</span>
            </li>
          );
        }) : null}
      </ul>
      {connectorOn && preview.estimatedQuotaUnits > 0 ? <p className="text-muted-foreground" data-testid="bulk-summary-quota">{t('booking.calendar.bulk.summary.quota', { count: preview.estimatedQuotaUnits })}</p> : null}
      <p className="text-muted-foreground">{t(fields.length < PANEL_FIELD_ORDER.length ? 'priceReview.unchanged' : 'priceReview.existing')}{connectorOn ? ` ${t('priceReview.notSent')}` : ''}</p>
      {samples.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="planner-bulk__table">
            <caption className="sr-only">{t('booking.calendar.bulk.summary.samples')}</caption>
            <thead><tr>{(['day', 'property', 'before', 'after'] as const).map((column) => <th key={column} scope="col">{t(`planner.bulk.${column}`)}</th>)}</tr></thead>
            <tbody>
              {samples.map(({ sample, id, name }) => (
                <tr key={`${id}|${sample.date}`} data-testid="bulk-summary-sample">
                  <td>{formatStayDate(sample.date, i18n.language, { weekday: 'short', day: '2-digit', month: '2-digit' })}</td>
                  <td>{name}</td>
                  <td>{describe(id, sample.before)}</td>
                  <td><strong>{describe(id, sample.after)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

function PreviewBody({ preview, values, names, currencyOf, connectorOn }: PreviewBodyProps) {
  const inPanel = useFeatureFlags().flags.plannerCompact;
  const { t, i18n } = useTranslation();
  const what = new Intl.ListFormat(i18n.language, { style: 'long', type: 'conjunction' }).format(changedFields(values.rules).map((field) => t(FIELD_KEYS[field].what)));
  const changedDays = changedDaysOf(preview);
  const fields = changedFields(values.rules);
  const request = toChangeRequest(values);
  const roomMissing = new Set(preview.warnings.filter((warning) => warning.code === 'room_not_chosen').map((warning) => warning.propertyId));

  const lines: ReactNode[] = connectorOn ? preview.properties.map((property) => {
    const name = property.name || names(property.propertyId);
    if (roomMissing.has(property.propertyId)) return <li key={property.propertyId}>{t('booking.calendar.bulk.summary.roomNotChosen', { name })}</li>;
    return property.mirrored ? (
      <li key={property.propertyId}>{t('booking.calendar.bulk.summary.mirrored', { name, count: property.estimatedQuotaUnits })}</li>
    ) : (
      <li key={property.propertyId}>{t('booking.calendar.bulk.summary.notMirrored', { name })}</li>
    );
  }) : [];

  if (inPanel) return <PanelPreview preview={preview} values={values} names={names} currencyOf={currencyOf} connectorOn={connectorOn} what={what} roomMissing={roomMissing} />;

  return (
    <div className="space-y-4" data-testid="bulk-summary-preview">
      <div className="space-y-2 text-sm" data-testid="bulk-summary-words">
        {changedDays > 0 ? (
          <p className="font-medium" data-testid="bulk-summary-headline">
            {t('booking.calendar.bulk.summary.headline', { what, days: t('booking.calendar.bulk.period.days', { count: changedDays }), count: preview.properties.length })}
          </p>
        ) : null}
        {lines.length > 0 ? <ul className="list-disc space-y-1 pl-5">{lines}</ul> : null}
        {connectorOn && preview.estimatedQuotaUnits > 0 ? <p data-testid="bulk-summary-quota">{t('booking.calendar.bulk.summary.quota', { count: preview.estimatedQuotaUnits })}</p> : null}
        {changedDays === 0 ? <p data-testid="bulk-summary-nothing">{t('booking.calendar.bulk.summary.nothingChanges')}</p> : null}
        <p className="text-muted-foreground">{t(fields.length < FIELD_ORDER.length ? 'priceReview.unchanged' : 'priceReview.existing')}</p>
        {connectorOn && <p className="text-muted-foreground">{t('priceReview.notSent')}</p>}
      </div>

      <ul className="divide-y border-y" role="list">
        {preview.properties.map((property) => {
          const currency = currencyOf(property.propertyId);
          return (
            <li key={property.propertyId} className="space-y-2 py-4 text-sm" data-testid="bulk-summary-property">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="break-words text-base font-semibold">{property.name || names(property.propertyId)}</p>
                {property.changedDays > 0 && request.price.action === 'Set' && request.price.value !== undefined && (
                  <strong className="text-base tabular-nums">{t('booking.calendar.day.price', { price: formatDayPrice(Math.round(request.price.value * 100), currency, i18n.language) })}</strong>
                )}
              </div>
              {property.changedDays > 0 && (
                <p className="text-muted-foreground">
                  {fields.filter((field) => field !== 'price' || request.price.action === 'Clear').map((field) => {
                    const rule = values.rules[field];
                    const action = FLAG_FIELDS.includes(field) || rule.action === 'Clear' ? actionLabel(FLAG_FIELDS.includes(field), rule.action, t) : rule.text;
                    return `${t(FIELD_KEYS[field].name)} · ${action}`;
                  }).join(' · ')}
                </p>
              )}
              <ul className="list-none space-y-0.5" role="list">
                <li>{t('booking.calendar.bulk.summary.changed', { count: property.changedDays })}</li>
                {property.unchangedDays > 0 ? <li>{t('booking.calendar.bulk.summary.unchanged', { count: property.unchangedDays })}</li> : null}
                {property.skippedPastDays > 0 ? <li data-testid="bulk-summary-skipped-past">{t('booking.calendar.bulk.summary.skippedPast', { count: property.skippedPastDays })}</li> : null}
                {property.takenDays > 0 ? <li data-testid="bulk-summary-taken">{t('booking.calendar.bulk.summary.taken', { count: property.takenDays })}</li> : null}
              </ul>
              {property.samples.length > 0 ? (
                <div className="space-y-1">
                  <p className="text-foreground/70">{t('booking.calendar.bulk.summary.samples')}</p>
                  <ul className="list-none space-y-0.5" role="list">
                    {property.samples.map((sample) => (
                      <li key={sample.date} data-testid="bulk-summary-sample">
                        <span className="font-medium">{formatStayDate(sample.date, i18n.language, { day: 'numeric', month: 'long' })}</span>
                        {': '}
                        {diffTexts(sample.before, sample.after, currency, i18n.language, t).join(' · ')}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
