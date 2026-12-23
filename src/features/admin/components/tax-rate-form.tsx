import { useEffect, useId, type ComponentProps } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { ListPanel } from '@/components/shared/list-view/list-panels';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import {
  TOURIST_TAX_CALCULATION_METHODS,
  TOURIST_TAX_RATE_VERIFICATIONS,
  type TouristTaxRate,
  type CreateTouristTaxRateDto,
  type TouristTaxRateVerification,
} from '@/types';
import { todayInRome, utcStayDate } from '@/lib/stay-dates';

/** Empty inputs become null instead of NaN (`valueAsNumber` would block optional fields). */
const toOptionalNumber = (value: unknown) =>
  value === '' || value === null || value === undefined ? null : Number(value);

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:';
  } catch {
    return false;
  }
}

function isSeasonDay(value: string): boolean {
  const match = /^(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const month = Number(match[1]);
  const day = Number(match[2]);
  return month >= 1 && month <= 12 && day >= 1 && day <= new Date(Date.UTC(2024, month, 0)).getUTCDate();
}

const optionalAmount = (max: number, message: string) =>
  z.number({ error: message }).min(0.01, message).max(max, message).nullable();

const taxRateSchema = z
  .object({
    city: z.string().trim().min(2, 'taxRates.validation.cityRequired').max(100, 'taxRates.validation.cityTooLong'),
    regionCode: z.string().trim().min(2, 'taxRates.validation.regionRequired').max(10, 'taxRates.validation.regionTooLong'),
    istatCode: z
      .string()
      .trim()
      .refine((value) => value === '' || /^[0-9]{6}$/.test(value), 'taxRates.validation.istatCodeInvalid'),
    accommodationCategory: z.string().trim().max(100, 'taxRates.validation.categoryTooLong'),
    seasonStart: z.string().trim(),
    seasonEnd: z.string().trim(),
    calculationMethod: z.enum(TOURIST_TAX_CALCULATION_METHODS),
    ratePerPersonPerNight: z
      .number({ error: 'taxRates.validation.rateMin' })
      .min(0, 'taxRates.validation.rateMin')
      .max(1000, 'taxRates.validation.rateMax'),
    percentOfNightlyPrice: optionalAmount(100, 'taxRates.validation.percentRange'),
    capPerPersonPerNight: optionalAmount(1000, 'taxRates.validation.capRange'),
    reducedRateMaxAge: z
      .number({ error: 'taxRates.validation.reducedInvalid' })
      .int('taxRates.validation.reducedInvalid')
      .min(0, 'taxRates.validation.reducedInvalid')
      .max(17, 'taxRates.validation.reducedInvalid')
      .nullable(),
    reducedRatePerPersonPerNight: optionalAmount(1000, 'taxRates.validation.reducedInvalid'),
    maxNights: z
      .number({ error: 'taxRates.validation.maxNightsRange' })
      .int('taxRates.validation.maxNightsRange')
      .min(1, 'taxRates.validation.maxNightsRange')
      .max(365, 'taxRates.validation.maxNightsRange')
      .nullable(),
    minimumAge: z
      .number({ error: 'taxRates.validation.minimumAgeRange' })
      .int('taxRates.validation.minimumAgeRange')
      .min(0, 'taxRates.validation.minimumAgeRange')
      .max(18, 'taxRates.validation.minimumAgeRange'),
    effectiveFrom: z.string().min(1, 'taxRates.validation.effectiveFromRequired'),
    effectiveTo: z.string(),
    notes: z.string().max(500, 'taxRates.validation.notesTooLong'),
    sourceUrl: z
      .string()
      .trim()
      .max(500, 'taxRates.validation.sourceUrlInvalid')
      .refine((value) => value === '' || isHttpUrl(value), 'taxRates.validation.sourceUrlInvalid'),
    verificationLevel: z.union([z.literal(''), z.enum(TOURIST_TAX_RATE_VERIFICATIONS)]),
  })
  .superRefine((values, ctx) => {
    if (values.effectiveTo && values.effectiveTo < values.effectiveFrom) {
      ctx.addIssue({ code: 'custom', path: ['effectiveTo'], message: 'taxRates.validation.effectiveToBeforeFrom' });
    }
    const percentage = values.calculationMethod === 'PercentOfNightlyPrice';
    if (!percentage && values.ratePerPersonPerNight < 0.01) {
      ctx.addIssue({ code: 'custom', path: ['ratePerPersonPerNight'], message: 'taxRates.validation.rateMin' });
    }
    if (percentage && values.percentOfNightlyPrice === null) {
      ctx.addIssue({ code: 'custom', path: ['percentOfNightlyPrice'], message: 'taxRates.validation.percentRange' });
    }
    const hasSeason = values.seasonStart !== '' || values.seasonEnd !== '';
    if (hasSeason && !(isSeasonDay(values.seasonStart) && isSeasonDay(values.seasonEnd))) {
      ctx.addIssue({ code: 'custom', path: ['seasonStart'], message: 'taxRates.validation.seasonInvalid' });
    }
    const hasReducedAge = values.reducedRateMaxAge !== null;
    const hasReducedAmount = values.reducedRatePerPersonPerNight !== null;
    // With a percentage the reduced rate is closed in the form and never sent: it cannot be an error there.
    if (!percentage && (hasReducedAge !== hasReducedAmount || (hasReducedAge && (values.reducedRateMaxAge ?? 0) < values.minimumAge))) {
      ctx.addIssue({ code: 'custom', path: ['reducedRateMaxAge'], message: 'taxRates.validation.reducedInvalid' });
    }
  });

type TaxRateFormValues = z.infer<typeof taxRateSchema>;

type NumberField =
  | 'ratePerPersonPerNight' | 'percentOfNightlyPrice' | 'capPerPersonPerNight' | 'maxNights'
  | 'minimumAge' | 'reducedRateMaxAge' | 'reducedRatePerPersonPerNight';

function toDateInput(value: Date | string | null | undefined): string {
  if (!value) return '';
  return typeof value === 'string' ? value.slice(0, 10) : utcStayDate(value);
}

function toFormValues(existing: TouristTaxRate | null | undefined): TaxRateFormValues {
  if (!existing) {
    return {
      city: '',
      regionCode: '',
      istatCode: '',
      accommodationCategory: '',
      seasonStart: '',
      seasonEnd: '',
      calculationMethod: 'PerPersonPerNight',
      ratePerPersonPerNight: 1,
      percentOfNightlyPrice: null,
      capPerPersonPerNight: null,
      reducedRateMaxAge: null,
      reducedRatePerPersonPerNight: null,
      maxNights: null,
      minimumAge: 14,
      effectiveFrom: todayInRome(),
      effectiveTo: '',
      notes: '',
      sourceUrl: '',
      verificationLevel: '',
    };
  }

  return {
    city: existing.city,
    regionCode: existing.regionCode,
    istatCode: existing.istatCode ?? '',
    accommodationCategory: existing.accommodationCategory ?? '',
    seasonStart: existing.seasonStart ?? '',
    seasonEnd: existing.seasonEnd ?? '',
    calculationMethod: existing.calculationMethod ?? 'PerPersonPerNight',
    ratePerPersonPerNight: existing.ratePerPersonPerNight,
    percentOfNightlyPrice: existing.percentOfNightlyPrice ?? null,
    capPerPersonPerNight: existing.capPerPersonPerNight ?? null,
    reducedRateMaxAge: existing.reducedRateMaxAge ?? null,
    reducedRatePerPersonPerNight: existing.reducedRatePerPersonPerNight ?? null,
    maxNights: existing.maxNights,
    minimumAge: existing.minimumAge,
    effectiveFrom: toDateInput(existing.effectiveFrom),
    effectiveTo: toDateInput(existing.effectiveTo),
    notes: existing.notes ?? '',
    sourceUrl: existing.sourceUrl ?? '',
    verificationLevel: existing.verificationLevel ?? '',
  };
}

interface TaxRateFormProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: CreateTouristTaxRateDto) => Promise<void>;
  isLoading?: boolean;
  existing?: TouristTaxRate | null;
  /** On a phone the way to delete the rate is in its panel. */
  onDelete?: () => void;
}

export function TaxRateForm({ open, onOpenChange, onSubmit, isLoading, existing, onDelete }: TaxRateFormProps) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const formId = useId();

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
    reset,
  } = useForm<TaxRateFormValues>({
    resolver: zodResolver(taxRateSchema),
    defaultValues: toFormValues(existing),
  });

  useEffect(() => {
    if (open) reset(toFormValues(existing));
  }, [open, existing, reset]);

  const percentage = useWatch({ control, name: 'calculationMethod' }) === 'PercentOfNightlyPrice';

  const onFormSubmit = async (values: TaxRateFormValues) => {
    const isPercentage = values.calculationMethod === 'PercentOfNightlyPrice';
    const payload: CreateTouristTaxRateDto = {
      city: values.city,
      regionCode: values.regionCode,
      istatCode: values.istatCode || null,
      accommodationCategory: values.accommodationCategory || null,
      seasonStart: values.seasonStart || null,
      seasonEnd: values.seasonEnd || null,
      calculationMethod: values.calculationMethod,
      ratePerPersonPerNight: isPercentage ? 0 : values.ratePerPersonPerNight,
      percentOfNightlyPrice: isPercentage ? values.percentOfNightlyPrice : null,
      capPerPersonPerNight: isPercentage ? values.capPerPersonPerNight : null,
      reducedRateMaxAge: isPercentage ? null : values.reducedRateMaxAge,
      reducedRatePerPersonPerNight: isPercentage ? null : values.reducedRatePerPersonPerNight,
      maxNights: values.maxNights,
      minimumAge: values.minimumAge,
      effectiveFrom: values.effectiveFrom,
      effectiveTo: values.effectiveTo || null,
      notes: values.notes || null,
      sourceUrl: values.sourceUrl || null,
      verificationLevel: (values.verificationLevel || null) as TouristTaxRateVerification | null,
      isActive: existing?.isActive ?? true,
    };
    try {
      await onSubmit(payload);
    } catch {
      return;
    }
    onOpenChange(false);
  };

  const number = (name: NumberField, props?: ComponentProps<typeof Input>) => (
    <Input type="number" className="min-h-11" {...props} {...register(name, { setValueAs: toOptionalNumber })} />
  );
  // A value the chosen method does not use stays visible, closed and empty.
  const unused = <Input key="unused" disabled value="—" readOnly className="min-h-11 bg-surface-2" />;

  return (
    <ListPanel open={open} onOpenChange={onOpenChange} testId="tax-rate-panel"
      eyebrow={existing ? t('taxRates.edit') : t('taxRates.title')}
      title={existing ? existing.city : t('taxRates.create')}
      description={existing ? t('taxRates.editDescription') : t('taxRates.createDescription')}
      footer={<>
        {isPhone && onDelete
          ? <Button type="button" variant="danger-outline" className="min-h-12 w-full" onClick={onDelete} disabled={isLoading}>{t('taxRates.deleteReversible')}</Button>
          : <Button type="button" size="sm" variant="outline" className="max-md:min-h-12 pointer-coarse:min-h-11" onClick={() => onOpenChange(false)} disabled={isLoading}>{t('shared.cancel')}</Button>}
        <Button type="submit" form={formId} size="sm" variant="ink" className="max-md:min-h-12 pointer-coarse:min-h-11" loading={isLoading}>
          {isLoading ? t('taxRates.saving') : existing ? t('taxRates.update') : t('taxRates.createAction')}
        </Button>
      </>}>
      <form id={formId} onSubmit={handleSubmit(onFormSubmit)} noValidate className="grid gap-3.5 md:grid-cols-2">
        <Field label={t('taxRates.city')} error={errors.city}><Input className="min-h-11" aria-required {...register('city')} /></Field>
        <Field label={t('taxRates.region')} error={errors.regionCode}><Input className="min-h-11" aria-required {...register('regionCode')} /></Field>
        <Field label={t('taxRates.istatCode')} error={errors.istatCode}><Input className="min-h-11" inputMode="numeric" maxLength={6} {...register('istatCode')} /></Field>
        <Field label={t('taxRates.category')} error={errors.accommodationCategory}>
          <Input className="min-h-11" placeholder={t('taxRates.categoryPlaceholder')} {...register('accommodationCategory')} />
        </Field>
        <Field label={t('taxRates.calculationMethod')}>
          <Select className="min-h-11" {...register('calculationMethod')}>
            {TOURIST_TAX_CALCULATION_METHODS.map((method) => <option key={method} value={method}>{t(`taxRates.calculationMethods.${method}`)}</option>)}
          </Select>
        </Field>
        <Field label={t('taxRates.ratePerNightAmount')} error={percentage ? undefined : errors.ratePerPersonPerNight}>
          {percentage ? unused : number('ratePerPersonPerNight', { step: '0.01', min: '0', 'aria-required': true })}
        </Field>
        <Field label={t('taxRates.percentOfNightlyPrice')} error={percentage ? errors.percentOfNightlyPrice : undefined}>
          {percentage ? number('percentOfNightlyPrice', { step: '0.01', min: '0', 'aria-required': true }) : unused}
        </Field>
        <Field label={t('taxRates.capPerPersonPerNight')} error={percentage ? errors.capPerPersonPerNight : undefined}>
          {percentage ? number('capPerPersonPerNight', { step: '0.01', min: '0' }) : unused}
        </Field>
        <Field label={t('taxRates.maxNights')} error={errors.maxNights}>{number('maxNights', { min: '1' })}</Field>
        <Field label={t('taxRates.minimumAge')} error={errors.minimumAge}>{number('minimumAge', { min: '0', 'aria-required': true })}</Field>
        <Field label={t('taxRates.reducedRateMaxAge')} error={percentage ? undefined : errors.reducedRateMaxAge}>
          {percentage ? unused : number('reducedRateMaxAge', { min: '0', max: '17' })}
        </Field>
        <Field label={t('taxRates.reducedRatePerPersonPerNight')} error={percentage ? undefined : errors.reducedRatePerPersonPerNight}>
          {percentage ? unused : number('reducedRatePerPersonPerNight', { step: '0.01', min: '0' })}
        </Field>
        <Field label={t('taxRates.seasonStart')} error={errors.seasonStart}><Input className="min-h-11" placeholder={t('taxRates.seasonPlaceholder')} maxLength={5} {...register('seasonStart')} /></Field>
        <Field label={t('taxRates.seasonEnd')} error={errors.seasonEnd}><Input className="min-h-11" placeholder={t('taxRates.seasonPlaceholder')} maxLength={5} {...register('seasonEnd')} /></Field>
        <Field label={t('taxRates.effectiveFrom')} error={errors.effectiveFrom}><Input className="min-h-11" type="date" aria-required {...register('effectiveFrom')} /></Field>
        <Field label={t('taxRates.effectiveTo')} error={errors.effectiveTo}><Input className="min-h-11" type="date" {...register('effectiveTo')} /></Field>
        <Field label={t('taxRates.sourceUrl')} error={errors.sourceUrl} className="md:col-span-2"><Input className="min-h-11" type="url" placeholder="https://" {...register('sourceUrl')} /></Field>
        <Field label={t('taxRates.verification')} error={errors.verificationLevel} className="md:col-span-2">
          <Select className="min-h-11" {...register('verificationLevel')}>
            <option value="">{t('taxRates.verificationLevels.none')}</option>
            {TOURIST_TAX_RATE_VERIFICATIONS.map((level) => <option key={level} value={level}>{t(`taxRates.verificationLevels.${level}`)}</option>)}
          </Select>
        </Field>
        <Field label={t('taxRates.notes')} error={errors.notes} className="md:col-span-2"><Textarea rows={3} {...register('notes')} /></Field>
      </form>
    </ListPanel>
  );
}
