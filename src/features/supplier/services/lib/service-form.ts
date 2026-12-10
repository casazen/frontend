import { zodResolver } from '@hookform/resolvers/zod';
import type { Resolver } from 'react-hook-form';
import { z } from 'zod';
import {
  SUPPLIER_SERVICE_WEEKDAYS,
  SUPPLIER_SUPPLEMENT_UNITS,
  type SaveSupplierServiceBody,
  type SupplierService,
  type SupplierServiceSupplement,
  type SupplierServiceWeekday,
  type SupplierSupplementUnit,
} from '@/types/supplier-services';
import type { PriceInput } from './service-labels';
import { SERVICE_LIMITS } from './service-limits';
import { centsToInput, parseEuros } from './service-money';

export type PriceMode = 'fixed' | 'hourly' | 'quote';
export type FixedPriceUnit = (typeof FIXED_PRICE_UNITS)[number];

export const FIXED_PRICE_UNITS = ['PerJob', 'PerSet', 'PerSquareMeter'] as const;

export interface SupplementFormValue {
  code: string;
  label: string;
  amount: string;
  per: SupplierSupplementUnit;
  max: string;
}

export interface ServiceFormValues {
  name: string;
  category: string;
  summary: string;
  description: string;
  included: string;
  excluded: string;
  priceMode: PriceMode;
  fixedUnit: FixedPriceUnit;
  amount: string;
  pricesIncludeVat: boolean;
  guestPortalApproved: boolean | null;
  supplements: SupplementFormValue[];
  durationMinutes: number | null;
  minNoticeHours: number | null;
  weekdays: SupplierServiceWeekday[];
}

export function emptyServiceForm(): ServiceFormValues {
  return {
    name: '',
    category: '',
    summary: '',
    description: '',
    included: '',
    excluded: '',
    priceMode: 'fixed',
    fixedUnit: 'PerJob',
    amount: '',
    pricesIncludeVat: false,
    guestPortalApproved: false,
    supplements: [],
    durationMinutes: 120,
    minNoticeHours: null,
    weekdays: [...SUPPLIER_SERVICE_WEEKDAYS],
  };
}

const oneLine = (text: string): string => text.replace(/\p{Cc}/gu, ' ').trim();

const manyLines = (text: string): string => text.replace(/(?![\n\r\t])\p{Cc}/gu, ' ').trim();

export function splitLines(text: string): string[] {
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = oneLine(raw);
    const key = line.toLocaleLowerCase();
    if (line === '' || seen.has(key)) continue;
    seen.add(key);
    lines.push(line);
  }
  return lines;
}

function slugify(label: string, maxLength: number): string {
  const slug = label
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
  return slug;
}

function newSupplementCode(label: string, taken: Set<string>): string {
  const base = slugify(label, SERVICE_LIMITS.supplementCodeMaxLength) || 'supplemento';
  let code = base;
  for (let n = 2; taken.has(code); n++) {
    const suffix = `-${n}`;
    code = `${base.slice(0, SERVICE_LIMITS.supplementCodeMaxLength - suffix.length).replace(/-+$/g, '')}${suffix}`;
  }
  taken.add(code);
  return code;
}

function toSupplementBodies(rows: readonly SupplementFormValue[]): SupplierServiceSupplement[] {
  const taken = new Set(rows.map((row) => row.code).filter(Boolean));
  return rows.map((row) => {
    const max = row.per === 'flat' || row.max.trim() === '' ? null : Number(row.max);
    return {
      code: row.code || newSupplementCode(row.label, taken),
      label: oneLine(row.label),
      amountCents: parseEuros(row.amount).cents ?? 0,
      per: row.per,
      max: max !== null && Number.isFinite(max) ? max : null,
    };
  });
}

const emptyToNull = (text: string): string | null => (text === '' ? null : text);

export function priceInputOf(values: Pick<ServiceFormValues, 'priceMode' | 'fixedUnit' | 'amount'>): PriceInput {
  const quote = values.priceMode === 'quote';
  return {
    requiresQuote: quote,
    priceFromCents: quote ? null : parseEuros(values.amount).cents,
    priceUnit: values.priceMode === 'hourly' ? 'PerHour' : quote ? 'PerJob' : values.fixedUnit,
  };
}

/**
 * The body of a save: the whole service, because the API replaces it (a field left out takes its default). A service on
 * quote has no price and the default unit; the days are sent in the week's order. The photos are not part of it: they
 * stay as they are unless `photoUrls` is sent.
 */
export function toServiceBody(values: ServiceFormValues): SaveSupplierServiceBody {
  const price = priceInputOf(values);
  return {
    name: oneLine(values.name),
    category: values.category,
    summary: emptyToNull(oneLine(values.summary)),
    description: emptyToNull(manyLines(values.description)),
    priceFromCents: price.priceFromCents,
    priceUnit: price.priceUnit,
    pricesIncludeVat: values.pricesIncludeVat,
    guestPortalApproved: values.guestPortalApproved,
    requiresQuote: price.requiresQuote,
    durationMinutes: values.durationMinutes,
    minNoticeHours: values.minNoticeHours,
    weekdays: SUPPLIER_SERVICE_WEEKDAYS.filter((day) => values.weekdays.includes(day)),
    supplements: toSupplementBodies(values.supplements),
    included: splitLines(values.included),
    excluded: splitLines(values.excluded),
  };
}

export function bodyFromService(service: SupplierService, photoUrls: readonly string[]): SaveSupplierServiceBody {
  return {
    name: service.name,
    category: service.category,
    summary: service.summary,
    description: service.description,
    priceFromCents: service.priceFromCents,
    priceUnit: service.priceUnit,
    pricesIncludeVat: service.pricesIncludeVat,
    guestPortalApproved: service.guestPortalApproved ?? null,
    requiresQuote: service.requiresQuote,
    durationMinutes: service.durationMinutes,
    minNoticeHours: service.minNoticeHours,
    weekdays: service.weekdays,
    supplements: service.supplements.map((supplement) => ({ ...supplement, max: supplement.max ?? null })),
    included: service.included,
    excluded: service.excluded,
    photoUrls: [...photoUrls],
  };
}

export function serviceToForm(service: SupplierService, decimalSeparator: ',' | '.'): ServiceFormValues {
  const priceMode: PriceMode = service.requiresQuote ? 'quote' : service.priceUnit === 'PerHour' ? 'hourly' : 'fixed';
  const fixedUnit = FIXED_PRICE_UNITS.find((unit) => unit === service.priceUnit) ?? 'PerJob';
  return {
    name: service.name,
    category: service.category,
    summary: service.summary ?? '',
    description: service.description ?? '',
    included: service.included.join('\n'),
    excluded: service.excluded.join('\n'),
    priceMode,
    fixedUnit,
    amount: priceMode === 'quote' ? '' : centsToInput(service.priceFromCents, decimalSeparator),
    pricesIncludeVat: service.pricesIncludeVat,
    guestPortalApproved: service.guestPortalApproved ?? null,
    supplements: service.supplements.map((supplement) => ({
      code: supplement.code,
      label: supplement.label,
      amount: centsToInput(supplement.amountCents, decimalSeparator),
      per: supplement.per,
      max: supplement.max === null || supplement.max === undefined ? '' : String(supplement.max),
    })),
    durationMinutes: service.durationMinutes,
    minNoticeHours: service.minNoticeHours,
    weekdays: service.weekdays,
  };
}

interface Issue {
  path: (string | number)[];
  message: string;
}

function amountProblem(text: string, blankMessage: string): string | null {
  const { cents, problem } = parseEuros(text);
  if (problem === 'blank') return blankMessage;
  if (problem === 'invalid' || cents === null) return 'supplier.services.errors.amountInvalid';
  return cents < 1 || cents > SERVICE_LIMITS.maxAmountCents ? 'supplier.services.errors.amountRange' : null;
}

function addIssues(context: z.RefinementCtx, issues: Issue[]) {
  for (const issue of issues) context.addIssue({ code: 'custom', ...issue });
}

const linesSchema = z.string().superRefine((text, context) => {
  const lines = splitLines(text);
  if (lines.length > SERVICE_LIMITS.maxListItems) context.addIssue({ code: 'custom', message: 'supplier.services.errors.listTooMany' });
  else if (lines.some((line) => line.length > SERVICE_LIMITS.listItemMaxLength)) {
    context.addIssue({ code: 'custom', message: 'supplier.services.errors.listItemTooLong' });
  }
});

const supplementSchema = z
  .object({
    code: z.string(),
    label: z
      .string()
      .trim()
      .min(1, 'supplier.services.errors.supplementLabelRequired')
      .max(SERVICE_LIMITS.supplementLabelMaxLength, 'supplier.services.errors.supplementLabelTooLong'),
    amount: z.string(),
    per: z.enum(SUPPLIER_SUPPLEMENT_UNITS),
    max: z.string(),
  })
  .superRefine((supplement, context) => {
    const issues: Issue[] = [];
    const amount = amountProblem(supplement.amount, 'supplier.services.errors.supplementAmountRequired');
    if (amount) issues.push({ path: ['amount'], message: amount });
    const max = supplement.max.trim();
    if (supplement.per !== 'flat' && max !== '') {
      const count = Number(max);
      if (!/^\d+$/.test(max) || count < 1 || count > SERVICE_LIMITS.maxSupplementQuantity) {
        issues.push({ path: ['max'], message: 'supplier.services.errors.supplementMaxInvalid' });
      }
    }
    addIssues(context, issues);
  });

export const serviceStepSchema = z.object({
  guestPortalApproved: z.boolean().nullable(),
  name: z
    .string()
    .trim()
    .min(1, 'supplier.services.errors.nameRequired')
    .max(SERVICE_LIMITS.nameMaxLength, 'supplier.services.errors.nameTooLong'),
  category: z.string().min(1, 'supplier.services.errors.categoryRequired'),
  summary: z.string().max(SERVICE_LIMITS.summaryMaxLength, 'supplier.services.errors.summaryTooLong'),
  description: z.string().max(SERVICE_LIMITS.descriptionMaxLength, 'supplier.services.errors.descriptionTooLong'),
  included: linesSchema,
  excluded: linesSchema,
});

export const priceStepSchema = z
  .object({
    priceMode: z.enum(['fixed', 'hourly', 'quote']),
    fixedUnit: z.enum(FIXED_PRICE_UNITS),
    amount: z.string(),
    pricesIncludeVat: z.boolean(),
    supplements: z.array(supplementSchema).max(SERVICE_LIMITS.maxSupplements, 'supplier.services.errors.supplementsTooMany'),
  })
  .superRefine((values, context) => {
    if (values.priceMode === 'quote') return;
    const problem = amountProblem(values.amount, 'supplier.services.errors.amountRequired');
    if (problem) addIssues(context, [{ path: ['amount'], message: problem }]);
  });

export const bookingStepSchema = z.object({
  durationMinutes: z
    .number({ error: 'supplier.services.errors.durationRequired' })
    .int('supplier.services.errors.durationRequired')
    .min(SERVICE_LIMITS.minDurationMinutes, 'supplier.services.errors.durationRequired')
    .max(SERVICE_LIMITS.maxDurationMinutes, 'supplier.services.errors.durationRequired'),
  minNoticeHours: z.number().int().min(0).max(SERVICE_LIMITS.maxNoticeHours).nullable(),
  weekdays: z.array(z.enum(SUPPLIER_SERVICE_WEEKDAYS)).min(1, 'supplier.services.errors.weekdaysRequired'),
});

const STEPS = [
  { schema: serviceStepSchema, fields: ['name', 'category', 'guestPortalApproved', 'summary', 'description', 'included', 'excluded'] },
  { schema: priceStepSchema, fields: ['priceMode', 'fixedUnit', 'amount', 'pricesIncludeVat', 'supplements'] },
  { schema: bookingStepSchema, fields: ['durationMinutes', 'minNoticeHours', 'weekdays'] },
] as const satisfies readonly { schema: z.ZodType; fields: readonly (keyof ServiceFormValues)[] }[];

export function draftValues(values: ServiceFormValues, saved: ServiceFormValues): ServiceFormValues {
  const draft = { ...values };
  for (const { schema, fields } of STEPS) {
    if (schema.safeParse(values).success) continue;
    for (const field of fields) Object.assign(draft, { [field]: saved[field] });
  }
  return draft;
}

/**
 * The rules of the three steps at once, for the page of a service where they are one form (the resolver of react-hook-form).
 * Each step is judged on its own schema, so there is one set of rules for both screens, and a problem in one step never
 * hides a problem in another (a rule that crosses fields, such as "an amount unless on quote", does not run on a form
 * that already has a value of the wrong type).
 */
export const serviceFormResolver: Resolver<ServiceFormValues> = async (values, context, options) => {
  const results = await Promise.all(
    STEPS.map(({ schema }) => (zodResolver(schema) as unknown as Resolver<ServiceFormValues>)(values, context, options)),
  );
  const errors = Object.assign({}, ...results.map((result) => result.errors));
  return Object.keys(errors).length === 0 ? { values, errors: {} } : { values: {}, errors };
};
