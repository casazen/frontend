import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Plus } from 'lucide-react';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Segmented } from '@/components/ui/segmented';
import { MarketplaceDialog } from '@/features/marketplace/components/marketplace-dialog';
import { getProblemMessage } from '@/lib/api-errors';
import { useDeleteRevenuePeriod, useSaveRevenuePeriod } from '@/queries/use-revenue-strategy';
import { PERIOD_DEMANDS, type RevenuePeriod, type RevenueStrategyHouse } from '@/types/revenue-strategy.types';
import { PropertyLabel } from '../components/property-label';
import { PERIOD_MAX_DAYS, PERIOD_NAME_MAX, periodDraft, periodErrors, periodInput, type PeriodDraft } from './revenue-strategy-model';

interface RevenuePeriodDialogProps {
  period?: RevenuePeriod;
  houses: readonly RevenueStrategyHouse[];
  phone: boolean;
  onClose: () => void;
  onDeleted: () => void;
}

export function RevenuePeriodDialog({ period, houses, phone, onClose, onDeleted }: RevenuePeriodDialogProps) {
  const { t } = useTranslation();
  const save = useSaveRevenuePeriod();
  const [draft, setDraft] = useState(() => periodDraft(period, houses));
  const [submitted, setSubmitted] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const errors = submitted ? periodErrors(draft) : {};
  const set = (patch: Partial<PeriodDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const dateError = (error: 'required' | 'endBeforeStart' | 'tooLong' | undefined) =>
    error && (error === 'required' ? t('validation.required') : t(`settingsCenter.revenueStrategy.periods.errors.${error}`, { max: PERIOD_MAX_DAYS }));

  const close = () => {
    if (!save.isPending) onClose();
  };
  const submit = () => {
    if (save.isPending) return;
    setSubmitted(true);
    if (Object.keys(periodErrors(draft)).length > 0) return;
    save.mutate({ id: period?.id, body: periodInput(draft) }, { onSuccess: onClose });
  };

  return (
    <MarketplaceDialog
      title={period ? t('settingsCenter.revenueStrategy.periods.edit', { name: period.name }) : t('settingsCenter.revenueStrategy.periods.new')}
      backLabel={t('settingsCenter.revenueStrategy.periods.form.close')}
      onClose={close}
      onSubmit={submit}
      testId="strategy-period-form"
      footer={(
        <>
          {period && <Button type="button" variant="danger-outline" className="md:me-auto" disabled={save.isPending} onClick={() => setDeleting(true)}>{t('settingsCenter.groups.delete')}</Button>}
          <Button type="button" variant="outline" disabled={save.isPending} onClick={close}>{t('common.cancel')}</Button>
          <Button type="submit" loading={save.isPending} disabled={Object.keys(errors).length > 0}>{t('propertySheet.save.save')}</Button>
        </>
      )}
    >
      <Field
        label={t('settingsCenter.revenueStrategy.periods.form.name')}
        hint={t('settingsCenter.revenueStrategy.periods.form.nameHint', { max: PERIOD_NAME_MAX })}
        error={errors.name && t('settingsCenter.revenueStrategy.periods.errors.name')}
      >
        <Input value={draft.name} maxLength={PERIOD_NAME_MAX} onChange={(event) => set({ name: event.target.value })} className="max-md:h-11" />
      </Field>
      <div className="grid grid-cols-2 items-start gap-3">
        <Field label={t('settingsCenter.revenueStrategy.periods.form.from')} error={dateError(errors.from)}>
          <Input type="date" value={draft.from} onChange={(event) => set({ from: event.target.value })} className="max-md:h-11" />
        </Field>
        <Field label={t('settingsCenter.revenueStrategy.periods.form.to')} error={dateError(errors.to)}>
          <Input type="date" min={draft.from || undefined} value={draft.to} onChange={(event) => set({ to: event.target.value })} className="max-md:h-11" />
        </Field>
      </div>
      <div className="space-y-1.5">
        <span aria-hidden="true" className="block text-sm font-medium">{t('settingsCenter.revenueStrategy.periods.form.demand')}</span>
        <Segmented
          label={t('settingsCenter.revenueStrategy.periods.form.demand')}
          options={PERIOD_DEMANDS.map((value) => ({ value, label: t(`settingsCenter.revenueStrategy.periods.demand.${value}`) }))}
          value={draft.demand}
          onValueChange={(demand) => set({ demand })}
          className="max-md:[&>button]:min-h-11"
        />
        <p className="text-sm text-muted-foreground">
          {t(phone ? 'settingsCenter.revenueStrategy.periods.form.demandHintPhone' : 'settingsCenter.revenueStrategy.periods.form.demandHint')}
        </p>
      </div>
      <PeriodHouses draft={draft} houses={houses} onChange={set} error={errors.properties && t('settingsCenter.revenueStrategy.periods.errors.noProperty')} />
      {save.isError && <Alert variant="danger">{getProblemMessage(save.error, t) ?? t('propertySheet.save.failed')}</Alert>}
      {period && <DeletePeriod period={period} open={deleting} onOpenChange={setDeleting} onDeleted={onDeleted} />}
    </MarketplaceDialog>
  );
}

interface PeriodHousesProps {
  draft: PeriodDraft;
  houses: readonly RevenueStrategyHouse[];
  onChange: (patch: Partial<PeriodDraft>) => void;
  error?: string;
}

function PeriodHouses({ draft, houses, onChange, error }: PeriodHousesProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const errorId = useId();
  const label = ({ name, code }: RevenueStrategyHouse) => <PropertyLabel property={{ name, shortCode: code }} />;
  const toggle = (id: string, on: boolean) =>
    onChange({ propertyIds: houses.map((house) => house.propertyId).filter((houseId) => (houseId === id ? on : draft.propertyIds.includes(houseId))) });

  return (
    <div role="radiogroup" aria-labelledby={titleId} aria-describedby={error ? errorId : undefined} aria-invalid={error ? true : undefined} className="space-y-1.5">
      <span id={titleId} className="block text-sm font-medium">{t('settingsCenter.revenueStrategy.periods.form.properties')}</span>
      {([true, false] as const).map((everyHouse) => (
        <label key={String(everyHouse)} className="flex min-h-9 cursor-pointer items-center gap-2.5 text-sm max-md:min-h-11">
          <input type="radio" name="revenue-period-properties" className="size-4 accent-primary" checked={draft.everyHouse === everyHouse} onChange={() => onChange({ everyHouse })} />
          {t(everyHouse ? 'settingsCenter.revenueStrategy.periods.form.all' : 'settingsCenter.revenueStrategy.periods.form.some')}
        </label>
      ))}
      {!draft.everyHouse && (
        <div className="flex flex-wrap items-center gap-2">
          {houses.filter((house) => draft.propertyIds.includes(house.propertyId)).map((house) => <StatusPill key={house.propertyId}>{label(house)}</StatusPill>)}
          <Popover modal>
            <PopoverTrigger asChild>
              <Button type="button" variant="outline" size="sm" className="max-md:min-h-11"><Plus aria-hidden="true" />{t('settingsCenter.revenueStrategy.periods.form.add')}</Button>
            </PopoverTrigger>
            <PopoverContent className="max-h-72 overflow-y-auto p-2" aria-label={t('settingsCenter.revenueStrategy.periods.form.properties')}>
              <ul>
                {houses.map((house) => (
                  <li key={house.propertyId}>
                    <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md px-2 text-sm hover:bg-muted">
                      <Checkbox checked={draft.propertyIds.includes(house.propertyId)} onCheckedChange={(checked) => toggle(house.propertyId, checked === true)} />
                      {label(house)}
                    </label>
                  </li>
                ))}
              </ul>
            </PopoverContent>
          </Popover>
        </div>
      )}
      {error && (
        <p id={errorId} role="alert" className="flex items-start gap-1.5 text-sm text-danger-foreground">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />{error}
        </p>
      )}
    </div>
  );
}

function DeletePeriod({ period, open, onOpenChange, onDeleted }: { period: RevenuePeriod; open: boolean; onOpenChange: (open: boolean) => void; onDeleted: () => void }) {
  const { t } = useTranslation();
  const remove = useDeleteRevenuePeriod();
  return (
    <ConfirmationDialog
      open={open}
      onOpenChange={(next) => { if (!next) remove.reset(); onOpenChange(next); }}
      title={t('settingsCenter.revenueStrategy.periods.deleteTitle', { name: period.name })}
      description={t('settingsCenter.revenueStrategy.periods.deleteHint')}
      confirmLabel={t('settingsCenter.groups.delete')}
      variant="destructive"
      isLoading={remove.isPending}
      onConfirm={async () => { await remove.mutateAsync(period.id); onDeleted(); }}
    >
      {remove.isError && <Alert variant="danger">{getProblemMessage(remove.error, t) ?? t('propertySheet.save.failed')}</Alert>}
    </ConfirmationDialog>
  );
}
