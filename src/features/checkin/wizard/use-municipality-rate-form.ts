import { useState } from 'react';
import { z } from 'zod';
import { todayInRome } from '@/lib/stay-dates';
import { useMunicipalityRate, useSaveMunicipalityRate } from '@/queries/use-checkin-wizard';
import type { SaveMunicipalityRateRequest } from '@/types/checkin-wizard.types';
import { rateEffectiveFrom } from './lib/checkin-wizard-model';

const MIN_RATE = 0.01;
const MAX_RATE = 50;
const MAX_EXEMPTION_AGE = 18;
export const MAX_SOURCE_LENGTH = 500;
const SEASON_DAY = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

function parseNumber(value: string): number | null {
  const text = value.trim().replace(',', '.');
  if (text === '') return null;
  const number = Number(text);
  return Number.isFinite(number) ? number : null;
}

const rateFormSchema = z
  .object({
    rate: z.string(),
    minimumAge: z.string(),
    maxNights: z.string(),
    seasonStart: z.string(),
    seasonEnd: z.string(),
    sourceNote: z.string(),
  })
  .superRefine((values, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });

    const rate = parseNumber(values.rate);
    if (rate === null || rate < MIN_RATE || rate > MAX_RATE) issue('rate', 'checkin.wizard.tax.rateForm.rateInvalid');

    const age = parseNumber(values.minimumAge);
    if (age === null || !Number.isInteger(age) || age < 0 || age > MAX_EXEMPTION_AGE) issue('minimumAge', 'checkin.wizard.tax.rateForm.ageInvalid');

    if (values.maxNights.trim() !== '') {
      const nights = parseNumber(values.maxNights);
      if (nights === null || !Number.isInteger(nights) || nights < 1) issue('maxNights', 'checkin.wizard.tax.rateForm.nightsInvalid');
    }

    const start = values.seasonStart.trim();
    const end = values.seasonEnd.trim();
    if ((start === '') !== (end === '')) {
      issue(start === '' ? 'seasonStart' : 'seasonEnd', 'checkin.wizard.tax.rateForm.seasonBoth');
    } else if (start !== '') {
      if (!SEASON_DAY.test(start)) issue('seasonStart', 'checkin.wizard.tax.rateForm.seasonInvalid');
      if (!SEASON_DAY.test(end)) issue('seasonEnd', 'checkin.wizard.tax.rateForm.seasonInvalid');
    }

    const source = values.sourceNote.trim();
    if (source === '') issue('sourceNote', 'checkin.wizard.tax.rateForm.sourceRequired');
    else if (source.length > MAX_SOURCE_LENGTH) issue('sourceNote', 'checkin.wizard.tax.rateForm.sourceTooLong');
  });

type RateFormValues = z.infer<typeof rateFormSchema>;
type RateFormErrors = Partial<Record<keyof RateFormValues, string>>;

function requestOf(values: RateFormValues, effectiveFrom: string): SaveMunicipalityRateRequest {
  const maxNights = parseNumber(values.maxNights);
  const seasonStart = values.seasonStart.trim();
  const seasonEnd = values.seasonEnd.trim();
  return {
    ratePerPersonPerNight: parseNumber(values.rate) ?? 0,
    minimumAge: parseNumber(values.minimumAge) ?? 0,
    maxNights: maxNights === null ? null : Math.trunc(maxNights),
    seasonStart: seasonStart === '' ? null : seasonStart,
    seasonEnd: seasonEnd === '' ? null : seasonEnd,
    effectiveFrom,
    sourceNote: values.sourceNote.trim(),
  };
}

export function useMunicipalityRateForm(propertyId: string, checkIn: string, bookingId?: string) {
  const rate = useMunicipalityRate(propertyId);
  const save = useSaveMunicipalityRate(bookingId, propertyId);
  const declared = rate.data?.rate;
  const [edits, setEdits] = useState<Partial<RateFormValues>>({});
  const [errors, setErrors] = useState<RateFormErrors>({});

  const values: RateFormValues = {
    rate: edits.rate ?? (declared ? String(declared.ratePerPersonPerNight) : ''),
    minimumAge: edits.minimumAge ?? (declared ? String(declared.minimumAge) : ''),
    maxNights: edits.maxNights ?? (declared?.maxNights ? String(declared.maxNights) : ''),
    seasonStart: edits.seasonStart ?? declared?.seasonStart ?? '',
    seasonEnd: edits.seasonEnd ?? declared?.seasonEnd ?? '',
    sourceNote: edits.sourceNote ?? declared?.sourceNote ?? '',
  };
  const change = (name: keyof RateFormValues, value: string) => setEdits((previous) => ({ ...previous, [name]: value }));

  /** False when a field has to be corrected (it is focused); a refusal of the server is thrown. */
  const submit = async (): Promise<boolean> => {
    const parsed = rateFormSchema.safeParse(values);
    if (!parsed.success) {
      const found: RateFormErrors = {};
      for (const issue of parsed.error.issues) {
        const name = issue.path[0] as keyof RateFormValues;
        found[name] ??= issue.message;
      }
      setErrors(found);
      const first = (['rate', 'minimumAge', 'maxNights', 'seasonStart', 'seasonEnd', 'sourceNote'] as const).find((name) => found[name]);
      if (first) document.getElementById(`tax-rate-${first}`)?.focus();
      return false;
    }
    setErrors({});
    await save.mutateAsync(requestOf(values, rateEffectiveFrom(declared?.effectiveFrom, checkIn, todayInRome())));
    return true;
  };

  return { rate, values, errors, change, submit, saving: save.isPending };
}

export type MunicipalityRateForm = ReturnType<typeof useMunicipalityRateForm>;
export type RateField = keyof RateFormValues;
