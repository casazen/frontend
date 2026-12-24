import { useTranslation } from 'react-i18next';
import { FormFieldError } from '@/components/shared/form-field-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MAX_SOURCE_LENGTH, type MunicipalityRateForm, type RateField } from '../use-municipality-rate-form';

export function MunicipalityRateFields({ form, highlightNeeded = false }: { form: MunicipalityRateForm; highlightNeeded?: boolean }) {
  const { t } = useTranslation();
  const idOf = (name: RateField) => `tax-rate-${name}`;
  const neededOf = (name: RateField) => (highlightNeeded && !form.values[name].trim() ? '' : undefined);
  const a11yOf = (name: RateField) => ({
    id: idOf(name),
    'aria-invalid': form.errors[name] ? (true as const) : undefined,
    'aria-describedby': `${idOf(name)}-error`,
  });
  const a11y = {
    rate: { ...a11yOf('rate'), 'aria-required': true as const },
    minimumAge: { ...a11yOf('minimumAge'), 'aria-required': true as const },
    maxNights: a11yOf('maxNights'),
    seasonStart: a11yOf('seasonStart'),
    seasonEnd: a11yOf('seasonEnd'),
    sourceNote: { ...a11yOf('sourceNote'), 'aria-required': true as const },
  };

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div data-panel-needed={neededOf('rate')} className="space-y-2">
        <Label htmlFor={idOf('rate')}>{t('checkin.wizard.tax.rateForm.rate')}</Label>
        <Input
          inputMode="decimal"
          className="h-11"
          value={form.values.rate}
          onChange={(event) => form.change('rate', event.target.value)}
          {...a11y.rate}
        />
        <FormFieldError id={`${idOf('rate')}-error`} message={form.errors.rate} />
      </div>
      <div data-panel-needed={neededOf('minimumAge')} className="space-y-2">
        <Label htmlFor={idOf('minimumAge')}>{t('checkin.wizard.tax.rateForm.age')}</Label>
        <Input
          inputMode="numeric"
          className="h-11"
          value={form.values.minimumAge}
          onChange={(event) => form.change('minimumAge', event.target.value)}
          {...a11y.minimumAge}
        />
        <p className="text-xs text-muted-foreground">{t('checkin.wizard.tax.rateForm.ageHint')}</p>
        <FormFieldError id={`${idOf('minimumAge')}-error`} message={form.errors.minimumAge} />
      </div>
      <div className="space-y-2">
        <Label htmlFor={idOf('maxNights')}>{t('checkin.wizard.tax.rateForm.nights')}</Label>
        <Input
          inputMode="numeric"
          className="h-11"
          value={form.values.maxNights}
          onChange={(event) => form.change('maxNights', event.target.value)}
          {...a11y.maxNights}
        />
        <p className="text-xs text-muted-foreground">{t('checkin.wizard.tax.rateForm.nightsHint')}</p>
        <FormFieldError id={`${idOf('maxNights')}-error`} message={form.errors.maxNights} />
      </div>
      <div className="space-y-2">
        <Label htmlFor={idOf('seasonStart')}>{t('checkin.wizard.tax.rateForm.seasonStart')}</Label>
        <Input
          className="h-11"
          maxLength={5}
          placeholder={t('checkin.wizard.tax.rateForm.seasonPlaceholder')}
          value={form.values.seasonStart}
          onChange={(event) => form.change('seasonStart', event.target.value)}
          {...a11y.seasonStart}
        />
        <FormFieldError id={`${idOf('seasonStart')}-error`} message={form.errors.seasonStart} />
      </div>
      <div className="space-y-2">
        <Label htmlFor={idOf('seasonEnd')}>{t('checkin.wizard.tax.rateForm.seasonEnd')}</Label>
        <Input
          className="h-11"
          maxLength={5}
          placeholder={t('checkin.wizard.tax.rateForm.seasonPlaceholder')}
          value={form.values.seasonEnd}
          onChange={(event) => form.change('seasonEnd', event.target.value)}
          {...a11y.seasonEnd}
        />
        <p className="text-xs text-muted-foreground">{t('checkin.wizard.tax.rateForm.seasonHint')}</p>
        <FormFieldError id={`${idOf('seasonEnd')}-error`} message={form.errors.seasonEnd} />
      </div>
      <div data-panel-needed={neededOf('sourceNote')} className="space-y-2 sm:col-span-2">
        <Label htmlFor={idOf('sourceNote')}>{t('checkin.wizard.tax.rateForm.source')}</Label>
        <Input
          className="h-11"
          maxLength={MAX_SOURCE_LENGTH}
          value={form.values.sourceNote}
          onChange={(event) => form.change('sourceNote', event.target.value)}
          {...a11y.sourceNote}
        />
        <p className="text-xs text-muted-foreground">{t('checkin.wizard.tax.rateForm.sourceHint')}</p>
        <FormFieldError id={`${idOf('sourceNote')}-error`} message={form.errors.sourceNote} />
      </div>
    </div>
  );
}
