import { Link, useSearchParams } from 'react-router-dom';
import { SETUP_RETURN_PARAM, propertySetupReturn } from '@/features/properties/wizard/property-setup-model';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { WizardDone } from '@/components/shared/wizard/wizard-done';
import { billingItemTextKey, billingStepOfItem } from '@/lib/onboarding-billing';
import { useBillingSetup } from '@/queries/use-billing-setup';
import { AREA_HOME_PATH, BILLING_SETUP_PATH, type BillingStepId } from './billing-wizard-ids';
import { flagOf, missingItemsOf, sectionOf } from './billing-wizard-model';

interface BillingWizardDoneProps {
  home: { to: string; label: string };
  editableSteps: readonly BillingStepId[];
}

/**
 * «What happens now» at the end of the wizard (NF-05, NF-10). It reads the setup from the server, so it is also what an address opened again shows (a reload), and it says
 * only what is true: a setup with nothing missing is told as ready and says what CasaZen does from now on, from what was saved; a setup with something missing is never told
 * as done, it says what is left (each point marked as still to do) and leads to the step that fixes the first of them.
 */
export function BillingWizardDone({ home, editableSteps }: BillingWizardDoneProps) {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const returnTo = propertySetupReturn(params, 'billing');
  const destination = returnTo ? { to: returnTo, label: t('propertySetup.returnToProperty') } : home;
  const setup = useBillingSetup();

  if (setup.isPending) return <LoadingScreen message={t('billingWizard.loading')} className="h-auto flex-1" />;
  const data = setup.data;
  if (!data || setup.isError) {
    return <ErrorState title={t('billingWizard.loadError')} error={setup.error} onRetry={() => void setup.refetch()} testId="billing-done-error" />;
  }

  const missing = missingItemsOf(data);
  const secondary = { label: t('billingWizard.done.toHome'), to: AREA_HOME_PATH };

  if (missing.length > 0) {
    const toStep = (step: string) => BILLING_SETUP_PATH + '?' + new URLSearchParams({ step, ...(returnTo ? { [SETUP_RETURN_PARAM]: params.get(SETUP_RETURN_PARAM)! } : {}) });
    return (
      <section className="mx-auto max-w-2xl space-y-4" data-testid="billing-done" data-complete="false">
        <h2 className="text-xl font-semibold">{t('billingWizard.done.partial.title')}</h2>
        <p>{t('billingWizard.done.partial.lead')}</p>
        <ul className="divide-y border-y">
          {missing.map(item => {
            const step = billingStepOfItem(item);
            const label = t(billingItemTextKey(item.key), item.count === undefined ? {} : { count: item.count });
            return (
              <li key={item.section + item.key} className="flex flex-wrap items-center justify-between gap-x-3 py-2 text-sm">
                <span>{label}</span>
                {step && editableSteps.includes(step) ? <Link to={toStep(step)} className="inline-flex min-h-11 items-center font-medium underline underline-offset-4" aria-label={t('financeFlow.completeSetting', { label })}>{t('billingWizard.done.partial.continue')}</Link> : null}
              </li>
            );
          })}
        </ul>
        <Link to={destination.to} className="inline-flex min-h-11 items-center text-sm underline underline-offset-4">{t('billingWizard.done.partial.later')}</Link>
      </section>
    );
  }

  const automation = sectionOf(data, 'automation')?.values;
  const auto = flagOf(automation, 'autoIssueGuestDocuments');
  const email = flagOf(automation, 'emailGuestDocuments');
  return (
    <div data-testid="billing-done" data-complete="true">
      <WizardDone
        title={t('billingWizard.done.title')}
        whatNext={[
          { text: t('billingWizard.done.draft') },
          { text: t(auto ? 'billingWizard.done.autoOn' : 'billingWizard.done.autoOff') },
          { text: t(email ? 'billingWizard.done.emailOn' : 'billingWizard.done.emailOff') },
          { text: t('billingWizard.done.change') },
        ]}
        primary={destination}
        secondary={secondary}
      />
    </div>
  );
}
