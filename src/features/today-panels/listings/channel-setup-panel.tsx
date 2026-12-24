import { useTranslation } from 'react-i18next';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { OctoratePanelStep } from '@/features/onboarding/components/octorate-panel-step';
import { useWorkspace } from '@/hooks/use-workspace';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { usePanelSteps } from '@/queries/use-onboarding-panel-step';
import { usePanel } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelNote } from '../panel-parts';

export default function ChannelSetupPanel({ item }: { item: WorkItem }) {
  const { t } = useTranslation();
  const { contexts } = useWorkspace();
  const { close, done } = usePanel();
  const steps = usePanelSteps();
  const step = steps.data?.find((candidate) => candidate.id === item.row.source?.activity?.entityId);
  if (!isOrgBillingAdmin(contexts)) return <PanelFrame><PanelNote>{t('onboardingPlan.panel.adminOnly')}</PanelNote></PanelFrame>;
  return (
    <PanelFrame loading={steps.isLoading} failed={steps.isError && { onRetry: () => void steps.refetch() }} title={t('panels.channels.title')}>
      {step ? (
        <OctoratePanelStep kind={step.kind} propertyId={step.propertyId} channelCode={step.channelCode} cameFromPanel
          onRecovered={() => done({ title: t('panels.channels.done') })} onSaveAndExit={close} />
      ) : <PanelNote>{t('panels.channels.gone')}</PanelNote>}
    </PanelFrame>
  );
}
