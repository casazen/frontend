import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { SettlementSummary } from './settlement-summary';
import { SettlementPreview } from './settlement-preview';
import { Switch } from '@/components/ui/switch';
import { SkeletonCard } from '@/components/ui/skeleton';
import { todayInRome } from '@/lib/stay-dates';
import { usePropertySettlement, useSavePropertySettlement } from '@/queries/use-owner-settlement';
import type { PropertySettlementSettings } from '@/types';
import { OwnerAccountingError } from '@/features/owner-accounting/components/owner-accounting-error';
import { messageOf, problemFacts } from '@/features/owner-accounting/owner-accounting-model';
import {
  draftOf,
  hasErrors,
  isPast,
  moveRow,
  newChannelCommission,
  newPercentCharge,
  newRevenueItem,
  newRule,
  settingsOf,
  validateDraft,
  type DraftErrors,
  type SettlementDraft,
  type SettlementSection as SectionKey,
} from '../settlement-model';
import { ChannelCommissionRow, PercentChargeRow, ReferenceOnlyNote, RevenueItemRow, RuleRow, SettlementSection } from './settlement-sections';

const SECTIONS: readonly SectionKey[] = ['rules', 'revenueItems', 'percentCharges', 'channelCommissions'];

const NO_ERRORS: DraftErrors = { rules: {}, revenueItems: {}, percentCharges: {}, channelCommissions: {} };

interface EditorProps {
  propertyId: string;
  properties: { id: string; name: string }[];
}

export function PropertySettlementEditor({ propertyId, properties }: EditorProps) {
  const { t } = useTranslation();
  const settings = usePropertySettlement(propertyId);

  if (settings.isPending) return <SkeletonCard lines={4} label={t('ownerSettlement.loading')} />;
  if (settings.isError)
    return <OwnerAccountingError error={settings.error} title={t('ownerSettlement.loadError')} onRetry={() => void settings.refetch()} />;
  return <Editor properties={properties} propertyId={propertyId} saved={settings.data} />;
}

function sectionOfField(field: string | undefined): SectionKey | null {
  const root = field?.split(/[.[]/)[0];
  return SECTIONS.find((section) => section === root) ?? null;
}

function Editor({ propertyId, properties, saved }: EditorProps & { saved: PropertySettlementSettings }) {
  const { t } = useTranslation();
  const save = useSavePropertySettlement(propertyId);
  const [today] = useState(() => todayInRome());
  const [draft, setDraft] = useState<SettlementDraft>(() => draftOf(saved));
  const [sourceId, setSourceId] = useState('');
  const [sectionToCopy, setSectionToCopy] = useState<SectionKey>('rules');
  const source = usePropertySettlement(sourceId);
  const candidates = useMemo(
    () => (source.data ? draftOf(source.data)[sectionToCopy].filter((row) => !isPast(row, today)) : []),
    [source.data, sectionToCopy, today],
  );
  const [copied, setCopied] = useState<{ section: SectionKey; keys: Set<string> } | null>(null);
  const copySection = () => {
    const rows = candidates.map((row) => ({ ...row, id: null, ...('applyDocumentRouting' in row && { applyDocumentRouting: false }) }));
    setDraft({ ...draft, [sectionToCopy]: [...draft[sectionToCopy], ...rows] });
    setCopied({ section: sectionToCopy, keys: new Set(rows.map((row) => row.key)) });
    setSourceId('');
    setFailure(null);
    setShowErrors(true);
  };
  const undoCopy = () => {
    if (!copied) return;
    setDraft({ ...draft, [copied.section]: draft[copied.section].filter((row) => !copied.keys.has(row.key)) });
    setCopied(null);
    setFailure(null);
  };
  const [hidePast, setHidePast] = useState(true);
  const [showErrors, setShowErrors] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const errors = useMemo(() => validateDraft(draft), [draft]);
  const shownErrors = showErrors ? errors : NO_ERRORS;

  const update = <K extends SectionKey>(section: K, key: string, patch: Partial<SettlementDraft[K][number]>) => {
    setFailure(null);
    setDraft((current) => ({
      ...current,
      [section]: (current[section] as SettlementDraft[K][number][]).map((row) => (row.key === key ? { ...row, ...patch } : row)),
    }));
  };
  const remove = (section: SectionKey, key: string) => {
    setFailure(null);
    setDraft((current) => ({ ...current, [section]: (current[section] as { key: string }[]).filter((row) => row.key !== key) }));
  };
  const add = (section: SectionKey) => {
    setFailure(null);
    setDraft((current) => {
      switch (section) {
        case 'rules':
          return { ...current, rules: [...current.rules, newRule(today)] };
        case 'revenueItems':
          return { ...current, revenueItems: [...current.revenueItems, newRevenueItem(today)] };
        case 'percentCharges':
          return { ...current, percentCharges: [...current.percentCharges, newPercentCharge(today)] };
        default:
          return { ...current, channelCommissions: [...current.channelCommissions, newChannelCommission(today)] };
      }
    });
  };
  const move = (index: number, offset: -1 | 1) =>
    setDraft((current) => ({ ...current, percentCharges: moveRow(current.percentCharges, index, offset) }));

  const visible = <T extends { key: string; validTo: string }>(section: SectionKey, rows: readonly T[]) =>
    rows
      .map((row, index) => ({ row, index, past: isPast(row, today) }))
      .filter(({ row, past }) => !hidePast || !past || shownErrors[section][row.key] !== undefined);
  const shown = {
    rules: visible('rules', draft.rules),
    revenueItems: visible('revenueItems', draft.revenueItems),
    percentCharges: visible('percentCharges', draft.percentCharges),
    channelCommissions: visible('channelCommissions', draft.channelCommissions),
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (save.isPending) return;
    setFailure(null);
    if (hasErrors(errors)) {
      setShowErrors(true);
      setFailure(t('ownerSettlement.errors.fixFields'));
      return;
    }
    try {
      const result = await save.mutateAsync(settingsOf(draft));
      setDraft(draftOf(result));
      setCopied(null);
      setShowErrors(false);
      toast.success(t('ownerSettlement.saved'));
    } catch (error) {
      const facts = problemFacts(error);
      const section = facts.status === 422 ? sectionOfField(facts.field ?? fieldOfExtensions(error)) : null;
      setFailure(section ? t('ownerSettlement.errors.server', { section: t(`ownerSettlement.${section}.title`) }) : messageOf(error, t));
    }
  };

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-4" data-testid="settlement-form">
      <label className="flex items-center gap-3 text-sm font-medium">
        <Switch checked={hidePast} onCheckedChange={setHidePast} data-testid="settlement-hide-past" />
        {t('ownerSettlement.hidePast')}
      </label>
      <SettlementSummary draft={draft} today={today} />
      {properties.length > 1 && (
        <details className="rounded-lg border bg-card px-4 py-3.5 sm:px-5">
          <summary className="cursor-pointer text-sm font-semibold">{t('ownerSettlement.template.title')}</summary>
          <p className="my-3 text-sm text-muted-foreground">{t('ownerSettlement.template.hint')}</p>
          <div className="flex flex-wrap items-end gap-3">
            <Field label={t('ownerSettlement.template.source')} className="min-w-0 flex-[1_1_12rem]">
              <Select value={sourceId} onChange={(e) => setSourceId(e.target.value)} data-testid="template-property">
                <option value="">{t('ownerSettlement.chooseProperty')}</option>
                {properties
                  .filter((p) => p.id !== propertyId)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
              </Select>
            </Field>
            <Field label={t('ownerSettlement.template.section')} className="min-w-0 flex-[1_1_14rem]">
              <Select value={sectionToCopy} onChange={(e) => setSectionToCopy(e.target.value as SectionKey)} data-testid="template-section">
                {SECTIONS.map((section) => (
                  <option key={section} value={section}>
                    {t(`ownerSettlement.${section}.title`)}
                  </option>
                ))}
              </Select>
            </Field>
            <Button
              type="button"
              variant="outline"
              onClick={copySection}
              data-testid="copy-section"
              disabled={!sourceId || !candidates.length || source.isFetching || source.isError || save.isPending}
            >
              {t('ownerSettlement.template.add', { count: candidates.length })}
            </Button>
          </div>
          {sourceId && source.isError && (
            <OwnerAccountingError error={source.error} title={t('ownerSettlement.loadError')} onRetry={() => void source.refetch()} />
          )}
          {copied && (
            <Button className="mt-3" type="button" variant="outline" onClick={undoCopy} data-testid="undo-copy" disabled={save.isPending}>
              {t('ownerSettlement.template.undo')}
            </Button>
          )}
        </details>
      )}
      <SettlementPreview
        propertyId={propertyId}
        propertyName={properties.find((p) => p.id === propertyId)?.name ?? propertyId}
        draft={draft}
        valid={!hasErrors(errors)}
        onInvalid={() => {
          setShowErrors(true);
          setFailure(t('ownerSettlement.errors.fixFields'));
        }}
      />
      <SettlementSection
        id="rules"
        title={t('ownerSettlement.rules.title')}
        description={t('ownerSettlement.rules.description')}
        empty={t('ownerSettlement.rules.empty')}
        hiddenCount={draft.rules.length - shown.rules.length}
        onAdd={() => add('rules')}
        note={<ReferenceOnlyNote />}
      >
        {shown.rules.map(({ row, index, past }) => (
          <RuleRow
            key={row.key}
            row={row}
            index={index}
            past={past}
            errors={shownErrors.rules[row.key] ?? {}}
            onChange={(patch) => update('rules', row.key, patch)}
            onRemove={() => remove('rules', row.key)}
          />
        ))}
      </SettlementSection>

      <SettlementSection
        id="revenueItems"
        title={t('ownerSettlement.revenueItems.title')}
        description={t('ownerSettlement.revenueItems.description')}
        empty={t('ownerSettlement.revenueItems.empty')}
        hiddenCount={draft.revenueItems.length - shown.revenueItems.length}
        onAdd={() => add('revenueItems')}
      >
        {shown.revenueItems.map(({ row, index, past }) => (
          <RevenueItemRow
            key={row.key}
            row={row}
            index={index}
            past={past}
            errors={shownErrors.revenueItems[row.key] ?? {}}
            onChange={(patch) => update('revenueItems', row.key, patch)}
            onRemove={() => remove('revenueItems', row.key)}
          />
        ))}
      </SettlementSection>

      <SettlementSection
        id="percentCharges"
        title={t('ownerSettlement.percentCharges.title')}
        description={t('ownerSettlement.percentCharges.description')}
        empty={t('ownerSettlement.percentCharges.empty')}
        hiddenCount={draft.percentCharges.length - shown.percentCharges.length}
        onAdd={() => add('percentCharges')}
      >
        {shown.percentCharges.map(({ row, index, past }) => (
          <PercentChargeRow
            key={row.key}
            row={row}
            index={index}
            past={past}
            errors={shownErrors.percentCharges[row.key] ?? {}}
            onChange={(patch) => update('percentCharges', row.key, patch)}
            onRemove={() => remove('percentCharges', row.key)}
            onMoveUp={index > 0 ? () => move(index, -1) : undefined}
            onMoveDown={index < draft.percentCharges.length - 1 ? () => move(index, 1) : undefined}
          />
        ))}
      </SettlementSection>

      <SettlementSection
        id="channelCommissions"
        title={t('ownerSettlement.channelCommissions.title')}
        description={t('ownerSettlement.channelCommissions.description')}
        empty={t('ownerSettlement.channelCommissions.empty')}
        hiddenCount={draft.channelCommissions.length - shown.channelCommissions.length}
        onAdd={() => add('channelCommissions')}
      >
        {shown.channelCommissions.map(({ row, index, past }) => (
          <ChannelCommissionRow
            key={row.key}
            row={row}
            index={index}
            past={past}
            errors={shownErrors.channelCommissions[row.key] ?? {}}
            onChange={(patch) => update('channelCommissions', row.key, patch)}
            onRemove={() => remove('channelCommissions', row.key)}
          />
        ))}
      </SettlementSection>

      <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-3 border-t border-border bg-background/95 px-1 py-3 backdrop-blur">
        <Button type="submit" loading={save.isPending} data-testid="settlement-save">
          {t('ownerSettlement.save')}
        </Button>
        {failure ? (
          <Alert variant="danger" className="min-w-0 flex-1" data-testid="settlement-error">
            {failure}
          </Alert>
        ) : null}
      </div>
    </form>
  );
}

function fieldOfExtensions(error: unknown): string | undefined {
  const data = (error as { response?: { data?: { extensions?: { field?: unknown } } } } | null)?.response?.data;
  const field = data?.extensions?.field;
  return typeof field === 'string' ? field : undefined;
}
