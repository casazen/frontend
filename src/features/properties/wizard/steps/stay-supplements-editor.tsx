import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { PawPrint, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { Select } from '@/components/ui/select';
import { translateValidationMessage } from '@/i18n/validation-message';
import type { PetFeeUnit } from '@/types';
import type { PropertyWizardValues } from '../property-wizard-model';
import { CHILD_AGES, MAX_CHILD_BANDS, type ChildBandDraft } from '../stay-supplements-model';

interface StaySupplementsEditorProps {
  form: UseFormReturn<PropertyWizardValues>;
  currency: string;
}

const PET_FEE_UNITS: readonly PetFeeUnit[] = ['PerStay', 'PerNight'];

export function StaySupplementsEditor({ form, currency }: StaySupplementsEditorProps) {
  const { t, i18n } = useTranslation();
  const bands = form.watch('childBands');
  const petsPolicy = form.watch('petsPolicy');
  const petFeeUnit = form.watch('petFeeUnit');
  const { errors } = form.formState;
  const listProblem = errors.childBands?.message;

  const update = (next: ChildBandDraft[]) => form.setValue('childBands', next, { shouldDirty: true });
  const change = (index: number, patch: Partial<ChildBandDraft>) => update(bands.map((band, position) => (position === index ? { ...band, ...patch } : band)));

  return (
    <section aria-labelledby="property-wizard-supplements-title" className="min-w-0 space-y-4" data-testid="property-wizard-supplements">
      <div className="space-y-1">
        <h3 id="property-wizard-supplements-title" className="text-base font-semibold">
          {t('propertyWizard.prices.supplements.title')}
        </h3>
        <p className="text-sm text-foreground/70">{t('propertyWizard.prices.supplements.hint')}</p>
      </div>

      <div className="space-y-3" role="group" aria-labelledby="property-wizard-child-bands-title">
        <p id="property-wizard-child-bands-title" className="text-sm font-medium">
          {t('propertyWizard.prices.supplements.children.title')}
        </p>
        <p className="text-sm text-foreground/70">{t('propertyWizard.prices.supplements.children.hint', { max: MAX_CHILD_BANDS })}</p>

        {bands.map((band, index) => {
          const problems = errors.childBands?.[index];
          return (
            <div key={index} className="flex min-w-0 flex-wrap items-start gap-3" data-testid="property-wizard-child-band">
              <Field label={t('propertyWizard.prices.supplements.children.fromAge', { number: index + 1 })} error={problems?.fromAge} className="min-w-28 flex-1">
                <Select value={band.fromAge} onChange={(event) => change(index, { fromAge: event.target.value })}>
                  <option value="">{t('propertyWizard.prices.supplements.children.choose')}</option>
                  {CHILD_AGES.map((age) => (
                    <option key={age} value={String(age)}>
                      {t('touristTaxRules.childAgeOption', { count: age })}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label={t('propertyWizard.prices.supplements.children.toAge', { number: index + 1 })} error={problems?.toAge} className="min-w-28 flex-1">
                <Select value={band.toAge} onChange={(event) => change(index, { toAge: event.target.value })}>
                  <option value="">{t('propertyWizard.prices.supplements.children.choose')}</option>
                  {CHILD_AGES.map((age) => (
                    <option key={age} value={String(age)}>
                      {t('touristTaxRules.childAgeOption', { count: age })}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field
                label={t('propertyWizard.prices.supplements.children.amount', { number: index + 1, currency })}
                hint={t('propertyWizard.prices.supplements.children.amountHint')}
                error={problems?.amount}
                className="min-w-40 flex-1"
              >
                <Input inputMode="decimal" autoComplete="off" value={band.amount} onChange={(event) => change(index, { amount: event.target.value })} />
              </Field>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="mt-6 min-h-11"
                aria-label={t('propertyWizard.prices.supplements.children.remove', { number: index + 1 })}
                onClick={() => update(bands.filter((_band, position) => position !== index))}
              >
                <Trash2 aria-hidden="true" className="size-4 text-destructive" />
                {t('propertyWizard.prices.supplements.children.removeShort')}
              </Button>
            </div>
          );
        })}

        {listProblem ? (
          <p role="alert" className="text-sm text-danger-foreground">
            {translateValidationMessage(listProblem, t, i18n)}
          </p>
        ) : null}

        <Button
          type="button"
          variant="outline"
          disabled={bands.length >= MAX_CHILD_BANDS}
          onClick={() => update([...bands, { fromAge: '', toAge: '', amount: '' }])}
          data-testid="property-wizard-child-band-add"
        >
          <Plus aria-hidden="true" className="size-4" />
          {t('propertyWizard.prices.supplements.children.add')}
        </Button>
      </div>

      <div className="space-y-3" role="group" aria-labelledby="property-wizard-pet-fee-title">
        <p id="property-wizard-pet-fee-title" className="flex items-center gap-2 text-sm font-medium">
          <PawPrint aria-hidden="true" className="size-4" />
          {t('propertyWizard.prices.supplements.pets.title')}
        </p>
        <div className="flex min-w-0 flex-wrap items-end gap-3">
          <Field
            label={t('propertyWizard.prices.supplements.pets.amount', { currency })}
            optional
            hint={t('propertyWizard.prices.supplements.pets.amountHint')}
            error={errors.petFee}
            className="min-w-40 max-w-xs flex-1"
          >
            <Input inputMode="decimal" autoComplete="off" {...form.register('petFee')} data-testid="property-wizard-pet-fee" />
          </Field>
          <Segmented
            label={t('propertyWizard.prices.supplements.pets.unitLabel')}
            options={PET_FEE_UNITS.map((unit) => ({ value: unit, label: t(`propertyWizard.prices.supplements.pets.unit.${unit}`), testId: `property-wizard-pet-fee-${unit}` }))}
            value={petFeeUnit}
            onValueChange={(unit) => form.setValue('petFeeUnit', unit, { shouldDirty: true })}
            className="mb-1"
          />
        </div>
        {petsPolicy === 'No' ? <p className="text-sm text-foreground/70">{t('propertyWizard.prices.supplements.pets.notAllowed')}</p> : null}
      </div>
    </section>
  );
}
