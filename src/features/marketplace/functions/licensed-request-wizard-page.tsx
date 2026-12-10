import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Store } from 'lucide-react';
import { EmptyState } from '@/components/shared/empty-state';
import { WizardShell, type WizardStep } from '@/components/shared/wizard/wizard-shell';
import { useMarketplaceEntry, useRequestLicensedFunctionForAll } from '@/queries/use-marketplace';
import type { MarketplaceFunctionBulkRequest } from '@/types';
import { SaveAndExit, WizardFrame } from '../components/wizard-frame';
import { parseMarketplaceEntry } from '../lib/marketplace-entry';
import { MARKETPLACE_PATH } from '../lib/marketplace-paths';
import { useWizardLeave, useWizardReturn } from '../lib/use-wizard-exit';
import {
  LICENSED_DRAFT_VERSION,
  LICENSED_REQUEST_DEFAULTS,
  LICENSED_STEP,
  licensedWizardId,
  type LicensedContext,
  type LicensedRequestValues,
} from './licensed-request-model';
import { AskStep } from './steps/ask-step';
import { FunctionStep } from './steps/function-step';
import { RequestedStep } from './steps/requested-step';

function LicensedRequestWizard({ moduleCode }: { moduleCode: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { exitPath } = useWizardReturn();
  const leave = useWizardLeave(exitPath, t('marketplace.licensed.exit.saved'));
  const requestForAll = useRequestLicensedFunctionForAll();

  const entryQuery = useMarketplaceEntry('LicensedFunction', moduleCode, undefined);
  const name = entryQuery.data?.name ?? t('marketplace.licensed.thisFunction');

  const context: LicensedContext = {
    moduleCode,
    entry: entryQuery.data,
    entryStatus: entryQuery.isPending ? 'pending' : entryQuery.isError ? 'error' : 'ready',
  };

  const steps: WizardStep<LicensedRequestValues>[] = [
    {
      id: LICENSED_STEP.function,
      label: t('marketplace.licensed.steps.function.label'),
      title: t('marketplace.licensed.steps.function.title', { name }),
      purpose: t('marketplace.licensed.steps.function.purpose'),
      render: () => <FunctionStep context={context} />,
    },
    {
      id: LICENSED_STEP.ask,
      label: t('marketplace.licensed.steps.ask.label'),
      title: t('marketplace.licensed.steps.ask.title', { name }),
      purpose: t('marketplace.licensed.steps.ask.purpose'),
      render: () => <AskStep context={context} />,
    },
  ];

  const recordRequest = () => requestForAll.mutateAsync(moduleCode);

  return (
    <WizardFrame title={t('marketplace.licensed.title', { name })} description={t('marketplace.licensed.description')} testId="licensed-wizard-page">
      <WizardShell<LicensedRequestValues, MarketplaceFunctionBulkRequest>
        id={licensedWizardId(moduleCode)}
        steps={steps}
        defaultValues={LICENSED_REQUEST_DEFAULTS}
        draft={{ version: LICENSED_DRAFT_VERSION }}
        finishLabel={t('marketplace.licensed.ask.finish')}
        finishFailedMessage={t('marketplace.licensed.errors.requestFailed')}
        onFinish={recordRequest}
        onExit={() => navigate(exitPath)}
        aboveFooter={<SaveAndExit label={t('marketplace.licensed.exit.saveAndExit')} onLeave={leave} testId="licensed-save-exit" />}
        renderDone={({ result }) => <RequestedStep context={context} result={result} exitPath={exitPath} />}
        testIds={{
          root: 'licensed-wizard',
          back: 'licensed-back',
          next: 'licensed-next',
          finish: 'licensed-finish',
          exit: 'licensed-exit',
          finishError: 'licensed-finish-error',
        }}
      />
    </WizardFrame>
  );
}

export function LicensedRequestWizardPage() {
  const { t } = useTranslation();
  const { moduleCode } = useParams();
  const valid = moduleCode !== undefined && parseMarketplaceEntry(`LicensedFunction:${moduleCode}`) !== null;

  if (!valid) {
    return (
      <WizardFrame title={t('marketplace.licensed.titleGeneric')} testId="licensed-wizard-page">
        <EmptyState
          icon={Store}
          title={t('marketplace.licensed.notFound.title')}
          description={t('marketplace.licensed.notFound.text')}
          action={{ label: t('marketplace.licensed.backToMarketplace'), href: MARKETPLACE_PATH }}
        />
      </WizardFrame>
    );
  }

  return <LicensedRequestWizard moduleCode={moduleCode} />;
}
