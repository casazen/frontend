import { useCurrentUser } from '@/queries/use-users';
import { readWizardDraft } from '@/lib/wizard-draft';
import { Button } from '@/components/ui/button';
import { useCallback, useMemo, useReducer, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Store } from 'lucide-react';
import { z, type ZodType } from 'zod';
import type { FieldValues } from 'react-hook-form';
import { EmptyState } from '@/components/shared/empty-state';
import { WizardShell, type WizardStep } from '@/components/shared/wizard/wizard-shell';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { findPanelStep, isPanelStepDone } from '@/lib/onboarding-panel';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import {
  activationReadOf,
  cachedActivation,
  fetchActivationMapping,
  fetchActivationPlan,
  useActivate,
  useActivationPlans,
  useSaveActivationMapping,
} from '@/queries/use-marketplace';
import { usePanelSteps } from '@/queries/use-onboarding-panel-step';
import { useProperties } from '@/queries/use-properties';
import type { MarketplaceActivationPlan, MarketplaceConnectionKind } from '@/types';
import { SaveAndExit, WizardFrame } from '../components/wizard-frame';
import { parseMarketplaceEntry } from '../lib/marketplace-entry';
import { MARKETPLACE_PATH, MARKETPLACE_PROPERTY_PARAM } from '../lib/marketplace-paths';
import { draftOfThePropertyOf, forgetReturnTo, useWizardLeave, useWizardReturn } from '../lib/use-wizard-exit';
import {
  ACTIVATION_DRAFT_VERSION,
  ACTIVATION_STEP,
  ACTIVATION_WIZARD_DEFAULTS,
  NO_CREDENTIALS,
  activationStepIds,
  activationWizardId,
  connectionKindOfSlug,
  isAccessComplete,
  mappingProblem,
  hotelIdsFor,
  missingAccess,
  outcomeOfFailure,
  outcomeOfState,
  panelAccessStatus,
  problemCodeOf,
  requirementsOf,
  roomChoices,
  roomChoicesToSave,
  type ActivationContext,
  type ActivationOutcome,
  type ActivationStepId,
  type ActivationWizardValues,
  type PanelAccessStatus,
  type PortalCredentials,
} from './activation-wizard-model';
import { AccessStep, type PanelAccess, type PanelAvailability } from './steps/access-step';
import { ActivateStep } from './steps/activate-step';
import { ConnectionStep } from './steps/connection-step';
import { ImportStep } from './steps/import-step';
import { MappingStep } from './steps/mapping-step';
import { PropertyStep } from './steps/property-step';
import { ResultStep } from './steps/result-step';

type StepSchema = ZodType<unknown, FieldValues>;

const PROPERTY_STEP_SCHEMA: StepSchema = z.object({
  propertyIds: z.array(z.string()).min(1, 'marketplace.activation.errors.noProperty'),
});

const SHORT_RENT = { mode: 'short' } as const;

class StepBlockedError extends Error {}

type Failing = 'property' | 'access' | 'connection' | 'import' | 'mappingNone' | 'mappingUndecided' | 'mappingSave';

interface ActivationResult {
  outcomes: ActivationOutcome[];
}

function ActivationWizard({ kind, code }: { kind: MarketplaceConnectionKind; code: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const returnKey = activationWizardId(kind, code);
  const { exitPath } = useWizardReturn(returnKey);
  const leave = useWizardLeave(exitPath, t('marketplace.activation.exit.saved'), returnKey);
  const { contexts } = useWorkspace();
  const { flags } = useFeatureFlags();
  const saveMapping = useSaveActivationMapping();
  const activate = useActivate();

  const [credentials, setCredentials] = useState<PortalCredentials>(NO_CREDENTIALS);
  const forgetCredentials = useCallback(() => setCredentials(NO_CREDENTIALS), []);
  const [showAccessErrors, setShowAccessErrors] = useState(false);
  const [overrides, setOverrides] = useState<Record<string, Record<string, string>>>({});
  const [showMappingErrors, setShowMappingErrors] = useState(false);
  const [failing, setFailing] = useState<Failing>('property');
  const [attempt, setAttempt] = useState(0);
  const [restart, setRestart] = useState<ActivationWizardValues | null>(null);

  const requestedPropertyId = searchParams.get(MARKETPLACE_PROPERTY_PARAM);
  const [showPortfolio, setShowPortfolio] = useState(false);
  const { user, org } = useCurrentUser();
  const userId = user?.id;
  const orgId = org?.id ?? null;
  const batchDraft = useMemo(() => {
    if (!requestedPropertyId || !userId) return false;
    const draft = readWizardDraft(returnKey, { userId, orgId }, { version: ACTIVATION_DRAFT_VERSION });
    const ids = draft?.values.propertyIds;
    return Array.isArray(ids) && ids.includes(requestedPropertyId) && ids.length > 1;
  }, [requestedPropertyId, userId, orgId, returnKey]);
  const propertiesQuery = useProperties(SHORT_RENT);
  const properties = useMemo(() => propertiesQuery.data ?? [], [propertiesQuery.data]);
  const focusProperty = !showPortfolio && !batchDraft ? properties.find((property) => property.id === requestedPropertyId) : undefined;
  const propertyIds = useMemo(() => focusProperty ? [focusProperty.id] : properties.map((property) => property.id), [focusProperty, properties]);
  const planQueries = useActivationPlans(kind, code, propertyIds);
  const plans = useMemo(() => {
    const read = new Map<string, MarketplaceActivationPlan>();
    planQueries.forEach((query, index) => {
      if (query.data) read.set(propertyIds[index], query.data);
    });
    return read;
  }, [planQueries, propertyIds]);

  const firstPlan = plans.values().next().value;
  const requirements = firstPlan ? requirementsOf(firstPlan.requirements) : null;
  const channelName = firstPlan?.name ?? null;
  const planError = plans.size === 0 ? (planQueries.find((query) => query.isError)?.error ?? null) : null;
  const unreadProperties = propertyIds.filter((propertyId, index) => planQueries[index]?.isError === true && !plans.has(propertyId));

  const context: ActivationContext = {
    kind,
    code,
    channelName,
    requirements,
    properties,
    propertiesStatus: propertiesQuery.isPending ? 'pending' : propertiesQuery.isError ? 'error' : 'ready',
    plans,
    plansPending: planQueries.some((query) => query.isPending),
    planError,
    unreadProperties,
    onRetry: () => {
      void propertiesQuery.refetch();
      planQueries.forEach((query) => void query.refetch());
    },
  };

  const managedByStaff = [...plans.values()].some((plan) => plan.managedByStaff);
  const panelAvailability: PanelAvailability = managedByStaff ? 'staff'
    : !flags.octorateOnboarding ? 'unavailable' : isOrgBillingAdmin(contexts) ? 'ready' : 'notAdmin';
  const needsPanel = requirements?.panelAccess === true;
  const panelSteps = usePanelSteps(undefined, { enabled: needsPanel && panelAvailability === 'ready' });
  const panel: PanelAccess = { availability: panelAvailability, steps: panelSteps.data };
  // What the access step read of the activations (`panelAccessDone`) is in the cache of the wizard; the step tells the page when it read, so that «Continua» follows it.
  const [, noteActivationsRead] = useReducer((count: number) => count + 1, 0);

  const name = channelName ?? t('marketplace.activation.thisChannel');
  const activationIdOf = (propertyId: string) => plans.get(propertyId)?.activationId ?? null;
  const panelAccessOf = (propertyId: string): PanelAccessStatus => {
    const read = activationReadOf(queryClient, activationIdOf(propertyId));
    return panelAccessStatus({
      hasActivation: read.hasActivation,
      panelAccessDone: read.state?.panelAccessDone,
      reading: read.reading,
      stepDone: isPanelStepDone(findPanelStep(panelSteps.data, { kind: 'channelAccess', propertyId, channelCode: code })),
    });
  };
  /** The activation of a property for a button that acts on it: from the plan read, or from a new read, so that a plan not read yet is never taken for «no activation». */
  const resolveActivationId = async (propertyId: string): Promise<string | null> =>
    activationIdOf(propertyId) ?? (await fetchActivationPlan(queryClient, kind, code, propertyId)).activationId;

  const reopenAt = (propertyId: string, step: ActivationStepId, values: ActivationWizardValues) => {
    setRestart({ propertyIds: [propertyId], hotelIds: values.hotelIds });
    setShowAccessErrors(false);
    setShowMappingErrors(false);
    setAttempt((current) => current + 1);
    const next = new URLSearchParams(searchParams);
    next.set('step', step);
    next.set(MARKETPLACE_PROPERTY_PARAM, propertyId);
    navigate({ search: `?${next.toString()}` }, { replace: true });
  };

  const activateAll = async (values: ActivationWizardValues): Promise<ActivationResult> => {
    const outcomes: ActivationOutcome[] = [];
    for (const propertyId of values.propertyIds) {
      try {
        const activationId = await resolveActivationId(propertyId);
        outcomes.push(activationId ? outcomeOfState(propertyId, await activate.mutateAsync(activationId)) : outcomeOfFailure(propertyId, 'marketplace_connection_missing'));
      } catch (error) {
        outcomes.push(outcomeOfFailure(propertyId, problemCodeOf(error)));
      }
    }
    return { outcomes };
  };

  const stepsFor = (values: ActivationWizardValues): WizardStep<ActivationWizardValues>[] => {
    const propertyStep: WizardStep<ActivationWizardValues> = {
      id: ACTIVATION_STEP.property,
      label: t('marketplace.activation.steps.property.label'),
      title: t('marketplace.activation.steps.property.title'),
      purpose: t('marketplace.activation.steps.property.purpose', { name }),
      schema: PROPERTY_STEP_SCHEMA,
      beforeNext: (answers) => {
        if (!answers.propertyIds.every((propertyId) => plans.get(propertyId)?.propertyLinked === true)) {
          setFailing('property');
          throw new StepBlockedError('A property that is not linked to the channel manager cannot be chosen');
        }
      },
      nextDisabled:
        context.planError !== null ||
        (!context.plansPending && ![...plans.values()].some((plan) => plan.propertyLinked)) ||
        [...plans.values()].some((plan) => !plan.creatable) ||
        (context.plansPending && values.propertyIds.some((propertyId) => !plans.has(propertyId))),
      render: () => (
        <div className="space-y-3">
          <PropertyStep context={context} />
          {focusProperty && properties.length > 1 && (
            <Button type="button" variant="outline" className="min-h-11" onClick={() => setShowPortfolio(true)}>
              {t('marketplace.activation.property.showPortfolio')}
            </Button>
          )}
        </div>
      ),
    };

    const accessStep: WizardStep<ActivationWizardValues> = {
      id: ACTIVATION_STEP.access,
      label: t('marketplace.activation.steps.access.label'),
      title: t('marketplace.activation.steps.access.title', { name }),
      purpose: t('marketplace.activation.steps.access.purpose'),
      nextDisabled: needsPanel && panelAvailability !== 'staff' && (panelAvailability !== 'ready' || !values.propertyIds.every((propertyId) => panelAccessOf(propertyId) === 'given')),
      beforeNext: (answers) => {
        const missing = missingAccess(requirements ?? requirementsOf([]), answers.propertyIds, hotelIdsFor(answers.hotelIds, plans), credentials);
        if (!isAccessComplete(missing)) {
          setShowAccessErrors(true);
          setFailing('access');
          throw new StepBlockedError('The access data the portal asks for is not complete');
        }
      },
      render: ({ goTo }) => (
        <AccessStep
          context={context}
          credentials={credentials}
          onCredentialsChange={setCredentials}
          showErrors={showAccessErrors}
          panel={panel}
          onSaveAndExit={leave}
          onActivationsRead={noteActivationsRead}
          onChoose={() => goTo(ACTIVATION_STEP.property)}
        />
      ),
    };

    const connectionStep: WizardStep<ActivationWizardValues> = {
      id: ACTIVATION_STEP.connection,
      label: t('marketplace.activation.steps.connection.label'),
      title: t('marketplace.activation.steps.connection.title', { name }),
      purpose: t('marketplace.activation.steps.connection.purpose'),
      beforeNext: (answers) => {
        if (!answers.propertyIds.every((propertyId) => cachedActivation(queryClient, activationIdOf(propertyId))?.connectionFound === true)) {
          setFailing('connection');
          throw new StepBlockedError('Not every chosen property is connected yet');
        }
      },
      render: ({ goTo }) => (
        <ConnectionStep
          context={context}
          credentials={credentials}
          onCredentialsUsed={forgetCredentials}
          onFix={goTo}
          onAdvance={() => goTo(ACTIVATION_STEP.import)}
          onChoose={() => goTo(ACTIVATION_STEP.property)}
        />
      ),
    };

    const importStep: WizardStep<ActivationWizardValues> = {
      id: ACTIVATION_STEP.import,
      label: t('marketplace.activation.steps.import.label'),
      title: t('marketplace.activation.steps.import.title'),
      purpose: t('marketplace.activation.steps.import.purpose'),
      beforeNext: async (answers) => {
        setFailing('import');
        for (const propertyId of answers.propertyIds) {
          const activationId = await resolveActivationId(propertyId);
          const mapping = activationId ? await fetchActivationMapping(queryClient, activationId, { fresh: true }) : null;
          if (!mapping || mapping.channelRooms.length === 0) throw new StepBlockedError('The rooms of the channel are not in yet');
        }
      },
      render: ({ goTo }) => (
        <ImportStep context={context} onFix={goTo} onAdvance={() => goTo(ACTIVATION_STEP.mapping)} onChoose={() => goTo(ACTIVATION_STEP.property)} />
      ),
    };

    const mappingStep: WizardStep<ActivationWizardValues> = {
      id: ACTIVATION_STEP.mapping,
      label: t('marketplace.activation.steps.mapping.label'),
      title: t('marketplace.activation.steps.mapping.title'),
      purpose: t('marketplace.activation.steps.mapping.purpose'),
      nextLabel: t('marketplace.activation.mapping.next'),
      beforeNext: async (answers) => {
        setFailing('mappingSave');
        const ready: Array<{ id: string; mappings: ReturnType<typeof roomChoicesToSave> }> = [];
        for (const propertyId of answers.propertyIds) {
          const activationId = await resolveActivationId(propertyId);
          if (!activationId) throw new StepBlockedError('A property with no connection has no rooms to map');
          const choices = roomChoices((await fetchActivationMapping(queryClient, activationId)).channelRooms, overrides[propertyId] ?? {});
          const problem = mappingProblem(choices);
          if (problem) {
            setShowMappingErrors(true);
            setFailing(problem === 'noneMapped' ? 'mappingNone' : 'mappingUndecided');
            throw new StepBlockedError('The mapping of the rooms is not ready to be saved');
          }
          ready.push({ id: activationId, mappings: roomChoicesToSave(choices) });
        }
        for (const { id, mappings } of ready) await saveMapping.mutateAsync({ id, mappings });
      },
      render: ({ goTo }) => (
        <MappingStep
          context={context}
          overrides={overrides}
          onChange={(propertyId, channelRoomId, productId) =>
            setOverrides((current) => ({ ...current, [propertyId]: { ...current[propertyId], [channelRoomId]: productId } }))
          }
          showErrors={showMappingErrors}
          onFix={goTo}
          onChoose={() => goTo(ACTIVATION_STEP.property)}
        />
      ),
    };

    const activateStep: WizardStep<ActivationWizardValues> = {
      id: ACTIVATION_STEP.activate,
      label: t('marketplace.activation.steps.activate.label'),
      title: t('marketplace.activation.steps.activate.title'),
      purpose: t('marketplace.activation.steps.activate.purpose'),
      render: ({ goTo }) => <ActivateStep context={context} onChoose={() => goTo(ACTIVATION_STEP.property)} />,
    };

    const built: Record<ActivationStepId, WizardStep<ActivationWizardValues>> = {
      [ACTIVATION_STEP.property]: propertyStep,
      [ACTIVATION_STEP.access]: accessStep,
      [ACTIVATION_STEP.connection]: connectionStep,
      [ACTIVATION_STEP.import]: importStep,
      [ACTIVATION_STEP.mapping]: mappingStep,
      [ACTIVATION_STEP.activate]: activateStep,
    };
    return activationStepIds(requirements).map((id) => built[id]);
  };

  const failedMessage = {
    property: t('marketplace.activation.errors.propertyNotLinked'),
    access: t('marketplace.activation.errors.accessIncomplete'),
    connection: t('marketplace.activation.errors.connectionNotReady'),
    import: t('marketplace.activation.errors.roomsNotIn'),
    mappingNone: t('marketplace.activation.errors.mappingNone'),
    mappingUndecided: t('marketplace.activation.errors.mappingUndecided'),
    mappingSave: t('marketplace.activation.errors.mappingSave'),
  }[failing];

  return (
    <WizardFrame
      title={channelName ? t('marketplace.activation.title', { name: channelName }) : t('marketplace.activation.titleGeneric')}
      description={t('marketplace.activation.description')}
      testId="activation-wizard-page"
    >
      <WizardShell<ActivationWizardValues, ActivationResult>
        key={attempt}
        id={activationWizardId(kind, code)}
        steps={stepsFor(ACTIVATION_WIZARD_DEFAULTS)}
        stepsFor={stepsFor}
        defaultValues={restart ?? { ...ACTIVATION_WIZARD_DEFAULTS, propertyIds: requestedPropertyId ? [requestedPropertyId] : [] }}
        draft={{ version: ACTIVATION_DRAFT_VERSION, accept: draftOfThePropertyOf(requestedPropertyId) }}
        finishLabel={t('marketplace.activation.activate.finish', { name })}
        finishFailedMessage={failedMessage}
        onFinish={activateAll}
        onExit={() => {
          forgetReturnTo(returnKey);
          navigate(exitPath);
        }}
        aboveFooter={
          needsPanel && panelAvailability === 'ready' && searchParams.get('step') === ACTIVATION_STEP.access ? null : (
            <SaveAndExit label={t('marketplace.activation.exit.saveAndExit')} onLeave={leave} testId="activation-save-exit" />
          )
        }
        renderDone={({ result, values }) => (
          <ResultStep
            context={context}
            outcomes={result?.outcomes ?? null}
            exitPath={exitPath}
            onFix={(propertyId, step) => reopenAt(propertyId, step, values)}
          />
        )}
        testIds={{
          root: 'activation-wizard',
          back: 'activation-back',
          next: 'activation-next',
          finish: 'activation-finish',
          exit: 'activation-exit',
          finishError: 'activation-finish-error',
        }}
      />
    </WizardFrame>
  );
}

export function ActivationWizardPage() {
  const { t } = useTranslation();
  const { kind: kindSlug, code } = useParams();
  const kind = connectionKindOfSlug(kindSlug);
  const valid = kind !== null && code !== undefined && parseMarketplaceEntry(`${kind}:${code}`) !== null;

  if (!valid) {
    return (
      <WizardFrame title={t('marketplace.activation.titleGeneric')} testId="activation-wizard-page">
        <EmptyState
          icon={Store}
          title={t('marketplace.activation.notFound.title')}
          description={t('marketplace.activation.notFound.text')}
          action={{ label: t('marketplace.activation.notFound.back'), href: MARKETPLACE_PATH }}
        />
      </WizardFrame>
    );
  }

  return <ActivationWizard kind={kind} code={code} />;
}
