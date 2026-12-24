import { z, type ZodType } from 'zod';
import type { FieldValues } from 'react-hook-form';
import {
  CHECKOUT_WIZARD_STEPS,
  TOURIST_TAX_COLLECTIONS,
  type CheckoutCleaningChoice,
  type CheckoutWizardCompleteCommand,
  type CheckoutWizardProgressCommand,
  type CheckoutWizardState,
  type CheckoutWizardStepId,
  type TouristTaxCollection,
  type TouristTaxNotDueReason,
} from '@/types/compliance.types';

export const DEFAULT_CLEANING_CATEGORY = 'cleaning';

export interface CheckoutAnswers {
  departureConfirmed: boolean;
  cleaningChoice: CheckoutCleaningChoice | null;
  supplierOrgId: string | null;
  serviceCategory: string;
  serviceNotes: string;
  touristTaxCollection: TouristTaxCollection | null;
  touristTaxNotDueReason: TouristTaxNotDueReason | null;
  propertyReady: boolean | null;
  propertyNotes: string;
}

function isCheckoutStepId(value: string | null | undefined): value is CheckoutWizardStepId {
  return (CHECKOUT_WIZARD_STEPS as readonly string[]).includes(value ?? '');
}

export function stepFromState(state: CheckoutWizardState): CheckoutWizardStepId {
  return isCheckoutStepId(state.currentStep) ? state.currentStep : CHECKOUT_WIZARD_STEPS[0];
}

export function answersFromState(state: CheckoutWizardState): CheckoutAnswers {
  return {
    departureConfirmed: state.stay.departureConfirmed,
    cleaningChoice: state.cleaning.choice,
    supplierOrgId: state.cleaning.supplierOrgId,
    serviceCategory: state.cleaning.category ?? DEFAULT_CLEANING_CATEGORY,
    serviceNotes: state.cleaning.notes ?? '',
    touristTaxCollection:
      state.touristTax.collection ?? (state.touristTax.collectedWithOnlinePayment ? 'CollectedOnline' : null),
    touristTaxNotDueReason: state.touristTax.notDueReason ?? null,
    propertyReady: state.propertyReady.ready,
    propertyNotes: state.propertyReady.notes ?? '',
  };
}

const departureShape = {
  departureConfirmed: z.boolean().refine((confirmed) => confirmed, 'compliance.checkout.errors.confirmDeparture'),
};

const cleaningShape = {
  cleaningChoice: z.enum(['Request', 'Skip'], 'compliance.checkout.errors.cleaningChoice'),
  supplierOrgId: z.string().nullable(),
  serviceCategory: z.string(),
};

const taxShape = { touristTaxCollection: z.enum(TOURIST_TAX_COLLECTIONS, 'compliance.checkout.errors.taxCollection') };

function checkCleaning(cleaning: z.output<z.ZodObject<typeof cleaningShape>>, context: z.RefinementCtx) {
  if (cleaning.cleaningChoice !== 'Request') return;
  if (!cleaning.supplierOrgId) {
    context.addIssue({ code: 'custom', path: ['supplierOrgId'], message: 'compliance.checkout.errors.cleaningSupplier' });
  }
  if (!cleaning.serviceCategory) {
    context.addIssue({ code: 'custom', path: ['serviceCategory'], message: 'compliance.checkout.errors.cleaningCategory' });
  }
}

/**
 * What each step asks before the next ones open (messages are i18n keys, as in every form). The Alloggiati step is
 * informational: a communication still to send is shown, never blocking the check-out, so it has no rules.
 */
export const checkoutStepSchemas: Partial<Record<CheckoutWizardStepId, ZodType<unknown, FieldValues>>> = {
  'stay-summary': z.object(departureShape),
  cleaning: z.object(cleaningShape).superRefine(checkCleaning),
  'tourist-tax': z.object(taxShape),
  'property-ready': z.object({
    propertyReady: z.boolean('compliance.checkout.errors.propertyReady'),
  }),
};

/** What the one-page check-out asks: the questions of the steps together, but whether the property is ready, which is declared after the closing. */
export const checkoutPageSchema: ZodType<unknown, FieldValues> = z.object({ ...departureShape, ...cleaningShape, ...taxShape }).superRefine(checkCleaning);

function textOrNull(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export function progressCommand(answers: CheckoutAnswers, step: CheckoutWizardStepId): CheckoutWizardProgressCommand {
  const request = answers.cleaningChoice === 'Request';
  return {
    currentStep: step,
    departureConfirmed: answers.departureConfirmed,
    cleaningChoice: answers.cleaningChoice,
    supplierOrgId: request ? answers.supplierOrgId : null,
    serviceCategory: request ? textOrNull(answers.serviceCategory) : null,
    serviceNotes: request ? textOrNull(answers.serviceNotes) : null,
    touristTaxCollection: answers.touristTaxCollection,
    touristTaxNotDueReason: answers.touristTaxCollection === 'NotDue' ? answers.touristTaxNotDueReason : null,
    propertyReady: answers.propertyReady,
    propertyNotes: textOrNull(answers.propertyNotes),
  };
}

export function completeCommand(answers: CheckoutAnswers): CheckoutWizardCompleteCommand {
  const request = answers.cleaningChoice === 'Request';
  return {
    confirmDeparture: answers.departureConfirmed,
    cleaningChoice: answers.cleaningChoice,
    supplierOrgId: request ? answers.supplierOrgId : null,
    serviceCategory: request ? textOrNull(answers.serviceCategory) : null,
    serviceNotes: request ? textOrNull(answers.serviceNotes) : null,
    touristTaxCollection: answers.touristTaxCollection,
    touristTaxNotDueReason: answers.touristTaxCollection === 'NotDue' ? answers.touristTaxNotDueReason : null,
    propertyReady: answers.propertyReady === true,
    propertyNotes: textOrNull(answers.propertyNotes),
  };
}
