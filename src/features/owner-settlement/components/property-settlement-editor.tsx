import { useMemo, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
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

export function PropertySettlementEditor({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  const settings = usePropertySettlement(propertyId);

  if (settings.isPending) return <SkeletonCard lines={4} label={t('ownerSettlement.loading')} />;
  if (settings.isError) return <OwnerAccountingError error={settings.error} title={t('ownerSettlement.loadError')} onRetry={() => void settings.refetch()} />;
  return <Editor propertyId={propertyId} saved={settings.data} />;
}

function sectionOfField(field: string | undefined): SectionKey | null {
  const root = field?.split(/[.[]/)[0];
  return SECTIONS.find((section) => section === root) ?? null;
}

function Editor({ propertyId, saved }: { propertyId: string; saved: PropertySettlementSettings }) {
  const { t } = useTranslation();
  const save = useSavePropertySettlement(propertyId);
  const [today] = useState(() => todayInRome());
  const [draft, setDraft] = useState<SettlementDraft>(() => draftOf(saved));
  const [hidePast, setHidePast] = useState(true);
  const [showErrors, setShowErrors] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const errors = useMemo(() => validateDraft(draft), [draft]);
  const shownErrors = showErrors ? errors : NO_ERRORS;

  const update = <K extends SectionKey>(section: K, key: string, patch: Partial<SettlementDraft[K][number]>) => {
    setFailure(null);
    setDraft((current) => ({ ...current, [section]: (current[section] as SettlementDraft[K][number][]).map((row) => (row.key === key ? { ...row, ...patch } : row)) }));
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
  const move = (index: number, offset: -1 | 1) => setDraft((current) => ({ ...current, percentCharges: moveRow(current.percentCharges, index, offset) }));

  const visible = <T extends { key: string; validTo: string }>(section: SectionKey, rows: readonly T[]) =>
    rows.map((row, index) => ({ row, index, past: isPast(row, today) })).filter(({ row, past }) => !hidePast || !past || shownErrors[section][row.key] !== undefined);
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
      setShowErrors(false);
      toast.success(t('ownerSettlement.saved'));
    } catch (error) {
      const facts = problemFacts(error);
      const section = facts.status === 422 ? sectionOfField(facts.field ?? fieldOfExtensions(error)) : null;
      setFailure(section ? t('ownerSettlement.errors.server', { section: t(`ownerSettlement.${section}.title`) }) : messageOf(error, t));
    }
  };

  return (
    <form onSubmit={(event) => void onSubmit(event)} noValidate className="space-y-8" data-testid="settlement-form">
      <label className="flex items-center gap-3 text-sm font-medium">
        <Switch checked={hidePast} onCheckedChange={setHidePast} data-testid="settlement-hide-past" />
        {t('ownerSettlement.hidePast')}
      </label>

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
