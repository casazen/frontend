import { useForm, useWatch, type Control, type UseFormSetValue } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { Loader2, Minus, Plus } from 'lucide-react';
import { FIELD_COLUMNS } from '@/components/layout/page-columns';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ComunePicker } from '@/components/shared/comune-picker';
import { FormFieldError } from '@/components/shared/form-field-error';
import type { CreatePropertyDto } from '@/types';
import { DEFAULT_PROPERTY_TIMEZONE } from '../schemas/property.schema';
import { isDuplicateAddressError } from '../property-errors';
import { SwissLocalityPicker } from './swiss-locality-picker';

const baseShape = {
  name: z.string().trim().min(3, 'property.validation.name.minLength').max(100, 'property.validation.name.maxLength'),
  address: z.string().trim().min(5, 'property.validation.address.required'),
  country: z.enum(['IT', 'CH']),
  comuneIstatCode: z.string(),
  swissMunicipalityCode: z.string(),
  city: z.string().min(2, 'property.validation.city.required'),
  postalCode: z.string().trim().min(3, 'property.validation.postalCode.required'),
};

type PlaceValues = { country?: unknown; comuneIstatCode?: unknown; swissMunicipalityCode?: unknown };

// The place is the one thing a property cannot do without afterwards: in Italy the comune (regional rules, CIN check, tourist tax), in Switzerland the
// municipality, from which the canton and the rules for the guests follow. Checked even while other fields are invalid, so every missing field shows at once.
function withPlace<T extends z.ZodType<PlaceValues>>(schema: T) {
  const always = { when: () => true };
  return schema
    .refine((v) => v.country !== 'IT' || /^[0-9]{6}$/.test(String(v.comuneIstatCode ?? '')), {
      ...always,
      path: ['comuneIstatCode'],
      message: 'property.quick.validation.comuneRequired',
    })
    .refine((v) => v.country !== 'CH' || /^[0-9]{1,4}$/.test(String(v.swissMunicipalityCode ?? '')), {
      ...always,
      path: ['swissMunicipalityCode'],
      message: 'property.quick.validation.swissPlaceRequired',
    });
}

const shortRentSchema = withPlace(
  z.object({
    ...baseShape,
    maxGuests: z.number({ message: 'property.validation.maxGuests.min' }).int().min(1, 'property.validation.maxGuests.min').max(100),
    nightlyRate: z.number({ message: 'property.validation.nightlyRate.min' }).min(1, 'property.validation.nightlyRate.min').max(100000),
  }),
);
const longRentSchema = withPlace(z.object(baseShape));

type QuickValues = z.infer<typeof shortRentSchema>;

interface QuickPropertyFormProps {
  variant: 'short-rent' | 'long-rent';
  onSubmit: (dto: CreatePropertyDto) => Promise<void>;
  isLoading: boolean;
  disabled?: boolean;
  onFullForm: () => void;
}

/**
 * First property of a new host (onboarding): only what the API cannot do without. Everything else (description, photos,
 * CIN, rules, fees) is asked afterwards by the checklist, one step at a time, so the host sees its property in the app
 * within a minute. The same endpoint and defaults as the complete form: nothing is invented, the rest is "not set yet".
 */
export function QuickPropertyForm({ variant, onSubmit, isLoading, disabled, onFullForm }: QuickPropertyFormProps) {
  const { t } = useTranslation();
  const shortStay = variant === 'short-rent';
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    watch,
    control,
    formState: { errors },
  } = useForm<QuickValues>({
    resolver: zodResolver(shortStay ? shortRentSchema : longRentSchema) as never,
    defaultValues: {
      country: 'IT',
      comuneIstatCode: '',
      swissMunicipalityCode: '',
      maxGuests: shortStay ? 2 : 0,
      nightlyRate: shortStay ? undefined : 0,
    },
  });
  const comuneIstatCode = watch('comuneIstatCode') || null;
  const swissMunicipalityCode = watch('swissMunicipalityCode') || null;
  const country = watch('country');
  const guests = watch('maxGuests');
  const guestLabel = t('property.form.maxGuests');
  const changeGuests = (delta: number) => {
    const next = Number.isFinite(guests) ? Math.trunc(guests) + delta : 1;
    setValue('maxGuests', Math.max(1, Math.min(100, next)), { shouldDirty: true, shouldValidate: true });
  };
  const swiss = country === 'CH';

  // A place chosen for one country says nothing of the other: changing country asks for it again.
  const onCountryChange = () => {
    setValue('comuneIstatCode', '');
    setValue('swissMunicipalityCode', '');
    setValue('city', '');
  };

  const submit = async (values: QuickValues) => {
    try {
      const swissPlace = values.country === 'CH';
      await onSubmit({
        name: values.name.trim(),
        address: values.address.trim(),
        city: values.city,
        country: values.country,
        ...(swissPlace ? { swissMunicipalityCode: values.swissMunicipalityCode } : { comuneIstatCode: values.comuneIstatCode }),
        postalCode: values.postalCode.trim(),
        description: '',
        bedrooms: 1,
        bathrooms: 1,
        maxGuests: shortStay ? values.maxGuests : 0,
        nightlyRate: shortStay ? values.nightlyRate : 0,
        // A Swiss property takes its time zone from its country on the server.
        ...(shortStay && !swissPlace ? { timezone: DEFAULT_PROPERTY_TIMEZONE } : {}),
      });
    } catch (error) {
      if (isDuplicateAddressError(error)) {
        setError('address', { type: 'server', message: 'property.quick.validation.duplicate' }, { shouldFocus: true });
        return;
      }
      // The create mutation reports other failures. Keep the form and its values available for a retry.
    }
  };

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-6" data-testid="quick-property-form">
      <Card className="rounded-2xl motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2 motion-safe:duration-300">
        <CardContent className="@container pt-6">
          <div className={FIELD_COLUMNS}>
            <div className="min-w-0 space-y-5">
              <div className="space-y-2">
                <Label htmlFor="name">{t('property.quick.name')}</Label>
                <Input id="name" autoFocus {...register('name')} placeholder={t('property.quick.namePlaceholder')} disabled={disabled} />
                <FormFieldError error={errors.name} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="country">{t('property.country')}</Label>
                <select
                  id="country"
                  className="flex h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                  {...register('country', { onChange: onCountryChange })}
                  disabled={disabled}
                >
                  <option value="IT">{t('property.country.it')}</option>
                  <option value="CH">{t('property.country.ch')}</option>
                </select>
              </div>
              {swiss ? (
                <QuickSwissPlace control={control} setValue={setValue} municipalityCode={swissMunicipalityCode} disabled={!!disabled} error={errors.swissMunicipalityCode ?? errors.city} />
              ) : (
              <div className="space-y-2" data-testid="property-comune-field">
                <Label htmlFor="comune">{t('property.form.comune.label')}</Label>
                <ComunePicker
                  id="comune"
                  istatCode={comuneIstatCode}
                  disabled={disabled}
                  describedBy={errors.comuneIstatCode || errors.city ? 'comune-hint comune-error' : 'comune-hint'}
                  invalid={Boolean(errors.comuneIstatCode || errors.city)}
                  onChange={(comune) => {
                    setValue('comuneIstatCode', comune?.istatCode ?? '', { shouldValidate: true });
                    setValue('city', comune?.name ?? '', { shouldValidate: true });
                  }}
                />
                <p id="comune-hint" className="text-xs text-muted-foreground">{t('property.form.comune.hint')}</p>
                <FormFieldError id="comune-error" error={errors.comuneIstatCode ?? errors.city} />
              </div>
              )}
            </div>
            <div className="min-w-0 space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="address">{t('property.form.address')}</Label>
                  <Input id="address" autoComplete="street-address" aria-invalid={Boolean(errors.address)} aria-describedby={errors.address ? 'address-error' : undefined}
                    {...register('address')} placeholder={t('property.form.placeholder.address')} disabled={disabled} />
                  <FormFieldError id="address-error" error={errors.address} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="postalCode">{t('property.form.postalCode')}</Label>
                  <Input id="postalCode" inputMode="numeric" autoComplete="postal-code" {...register('postalCode')} disabled={disabled} />
                  <FormFieldError error={errors.postalCode} />
                </div>
              </div>
              {shortStay && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="maxGuests">{guestLabel}</Label>
                    <div className="flex items-center gap-2">
                      <Button type="button" variant="outline" size="icon" className="size-11 shrink-0 rounded-full motion-safe:transition-transform motion-safe:active:scale-90"
                        aria-label={t('qty.decrease', { label: guestLabel })} disabled={disabled || guests <= 1} onClick={() => changeGuests(-1)}>
                        <Minus aria-hidden="true" />
                      </Button>
                      <Input id="maxGuests" type="number" min={1} max={100} inputMode="numeric"
                        className="min-w-0 text-center font-semibold tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                        {...register('maxGuests', { valueAsNumber: true })} disabled={disabled} />
                      <Button type="button" variant="outline" size="icon" className="size-11 shrink-0 rounded-full motion-safe:transition-transform motion-safe:active:scale-90"
                        aria-label={t('qty.increase', { label: guestLabel })} disabled={disabled || guests >= 100} onClick={() => changeGuests(1)}>
                        <Plus aria-hidden="true" />
                      </Button>
                    </div>
                    <FormFieldError error={errors.maxGuests} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="nightlyRate">{t('property.form.nightlyRate')}</Label>
                    <Input
                      id="nightlyRate"
                      type="number"
                      min={1}
                      step="0.01"
                      {...register('nightlyRate', { valueAsNumber: true })}
                      placeholder={t('property.form.placeholder.nightlyRate')}
                      disabled={disabled}
                    />
                    <p className="text-xs text-muted-foreground">{t('property.quick.rateHint')}</p>
                    <FormFieldError error={errors.nightlyRate} />
                  </div>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-3">
        <Button type="button" variant="link" className="h-auto min-h-11 px-2" onClick={onFullForm} data-testid="quick-property-full-form">
          {t('property.quick.fullForm')}
        </Button>
        <Button type="submit" size="lg" disabled={isLoading || disabled} data-testid="quick-property-submit">
          {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
          {isLoading ? t('property.quick.saving') : t('property.quick.submit')}
        </Button>
      </div>
    </form>
  );
}

interface QuickSwissPlaceProps {
  control: Control<QuickValues>;
  setValue: UseFormSetValue<QuickValues>;
  municipalityCode: string | null;
  disabled: boolean;
  error?: { message?: string };
}

function QuickSwissPlace({ control, setValue, municipalityCode, disabled, error }: QuickSwissPlaceProps) {
  const { t } = useTranslation();
  const [postalCode, city] = useWatch({ control, name: ['postalCode', 'city'] });

  return (
    <div className="space-y-2" data-testid="property-swiss-place-field">
      <Label htmlFor="swissPlace">{t('swissPlace.form.label')}</Label>
      <SwissLocalityPicker
        id="swissPlace"
        municipalityCode={municipalityCode}
        postalCode={postalCode ?? ''}
        city={city ?? ''}
        disabled={disabled}
        describedBy={error ? 'swiss-place-hint swiss-place-error' : 'swiss-place-hint'}
        onChange={(place) => {
          setValue('swissMunicipalityCode', place?.municipalityCode ?? '', { shouldValidate: true });
          setValue('city', place?.name ?? '', { shouldValidate: true });
          if (place) setValue('postalCode', place.postalCode, { shouldValidate: true });
        }}
      />
      <p id="swiss-place-hint" className="text-xs text-muted-foreground">{t('swissPlace.form.hint')}</p>
      <FormFieldError id="swiss-place-error" error={error} />
    </div>
  );
}
