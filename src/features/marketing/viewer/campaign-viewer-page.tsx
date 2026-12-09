import { lazy, Suspense, useState, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import {
  ArrowLeft,
  CalendarClock,
  CalendarX,
  CheckCircle2,
  Copy,
  Mail,
  Monitor,
  PenLine,
  RotateCcw,
  Send,
  Smartphone,
  Trash2,
  Undo2,
  type LucideIcon,
} from 'lucide-react';
import { ErrorState } from '@/components/shared/error-state';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { Skeleton } from '@/components/ui/skeleton';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getHttpStatus } from '@/lib/api-errors';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { refreshCampaign, useCampaignCommand, useCampaignDetail, useCampaignPreview, type CampaignCommand } from '@/queries/campaigns';
import type { CampaignAction, CampaignDetail } from '@/types/campaign.types';
import { marketingErrorText } from '../marketing-error';
import { EmailRenderPreview, type PreviewDevice } from '../studio/email-render-preview';
import { AudienceCard, ResultsCard, TimelineCard } from './campaign-cards';
import { CampaignPill } from './campaign-pill';
import { CAMPAIGN_PATH, campaignPath, errorKeyOf, outcomeOf } from './campaign-status';
import { EditTextDialog } from './edit-text-dialog';
import { ScheduleDialog } from './schedule-dialog';

const ContentStudioDialog = lazy(() => import('../studio/content-studio').then((module) => ({ default: module.ContentStudioDialog })));

type Confirmable = 'withdraw' | 'unschedule' | 'sendNow' | 'delete' | 'editApproved';

const SENDING_ACTIONS: readonly CampaignAction[] = ['submit', 'approve', 'schedule', 'sendNow'];
const PRIMARY_ORDER: readonly CampaignAction[] = ['submit', 'approve', 'schedule', 'reschedule', 'retry'];
const SECONDARY_ORDER: readonly CampaignAction[] = ['edit', 'sendNow', 'withdraw', 'unschedule', 'test', 'duplicate', 'delete'];

const ACTION_ICON: Record<CampaignAction, LucideIcon> = {
  edit: PenLine,
  submit: Send,
  approve: CheckCircle2,
  withdraw: Undo2,
  schedule: CalendarClock,
  sendNow: Send,
  reschedule: CalendarClock,
  unschedule: CalendarX,
  retry: RotateCcw,
  duplicate: Copy,
  delete: Trash2,
  test: Mail,
};

function Preview({ campaign }: { campaign: CampaignDetail }) {
  const { t } = useTranslation();
  const [device, setDevice] = useState<PreviewDevice>('desktop');
  const preview = useCampaignPreview(campaign.id);
  return (
    <section aria-labelledby="campaign-preview-title" className="min-w-0 space-y-3 rounded-2xl bg-muted/40 p-3 sm:p-4" data-testid="campaign-preview">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="campaign-preview-title" className="text-sm font-semibold">
          {t('marketingViewer.preview.title')}
        </h2>
        <Segmented
          label={t('marketingViewer.preview.device')}
          value={device}
          onValueChange={setDevice}
          options={[
            { value: 'desktop', label: t('marketingViewer.preview.desktop'), icon: Monitor },
            { value: 'mobile', label: t('marketingViewer.preview.mobile'), icon: Smartphone },
          ]}
        />
      </div>
      {preview.isError ? (
        <ErrorState title={t('marketingViewer.preview.error')} error={preview.error} onRetry={() => void preview.refetch()} testId="campaign-preview-error" />
      ) : (
        <EmailRenderPreview rendered={preview.data} senderName={preview.data?.fromName ?? ''} device={device} loading={preview.isPending} stale={preview.isFetching} />
      )}
    </section>
  );
}

function Notices({ campaign }: { campaign: CampaignDetail }) {
  const { t, i18n } = useTranslation();
  const date = (iso: string | null) => (iso ? formatRomeDateTime(iso, i18n.language, { dateStyle: 'medium', timeStyle: 'short' }) : '');
  const outcome = outcomeOf(campaign);
  const notices: ReactNode[] = [];
  if (campaign.status === 'Failed') {
    notices.push(
      <Alert key="failed" variant="danger" title={t('marketingViewer.notice.failedTitle')} data-testid="campaign-failed">
        {t(`marketingViewer.errors.${errorKeyOf(campaign.lastError ?? '')}`)}
      </Alert>,
    );
  }
  if (outcome === 'sentNone') {
    notices.push(
      <Alert key="none" variant="warning" title={t('marketingViewer.notice.sentNoneTitle')} data-testid="campaign-sent-none">
        {campaign.errorCount > 0 ? t('marketingViewer.notice.sentNoneProvider', { count: campaign.errorCount }) : t('marketingViewer.notice.sentNone')}
      </Alert>,
    );
  }
  if (campaign.status === 'Draft' && campaign.lastDecision) {
    notices.push(
      <Alert key="decision" variant="info" data-testid="campaign-back-to-draft">
        {t(`marketingViewer.notice.${campaign.lastDecision.kind}`, { date: date(campaign.lastDecision.at) })}
      </Alert>,
    );
  }
  if (campaign.status === 'PendingApproval') {
    notices.push(
      <Alert
        key="pending"
        variant="info"
        data-testid="campaign-pending"
        action={
          <Button asChild size="sm" variant="outline">
            <Link to="/app/short-rent/approval-queue">{t('marketingViewer.notice.openQueue')}</Link>
          </Button>
        }
      >
        {campaign.approvalExpiresAt ? t('marketingViewer.notice.pendingUntil', { date: date(campaign.approvalExpiresAt) }) : t('marketingViewer.notice.pending')}
      </Alert>,
    );
  }
  if (campaign.status === 'Scheduled' && campaign.scheduledAt) {
    notices.push(
      <Alert key="scheduled" variant="info" icon={CalendarClock} data-testid="campaign-countdown">
        {t('marketingViewer.notice.scheduled', { date: date(campaign.scheduledAt) })}
      </Alert>,
    );
  }
  if (campaign.status === 'Sending') {
    notices.push(
      <Alert key="sending" variant="info" data-testid="campaign-sending">
        {t('marketingViewer.notice.sending')}
      </Alert>,
    );
  }
  return notices.length > 0 ? <div className="space-y-3">{notices}</div> : null;
}

function actionLabel(action: CampaignAction, campaign: CampaignDetail): string {
  if (action === 'duplicate' && campaign.status === 'Sent') return 'marketingViewer.actions.reuse';
  return `marketingViewer.actions.${action}`;
}

function Viewer({ campaign }: { campaign: CampaignDetail }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const command = useCampaignCommand(campaign.id);
  const [confirm, setConfirm] = useState<Confirmable | null>(null);
  const [scheduling, setScheduling] = useState(false);
  const [editingText, setEditingText] = useState(false);
  const [studioAssetId, setStudioAssetId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const allowed = new Set(campaign.allowedActions);
  const reachesNobody = campaign.reachNow !== null && campaign.reachNow.reachable === 0;

  const run = async (next: CampaignCommand): Promise<boolean> => {
    setError(null);
    try {
      const result = await command.mutateAsync(next);
      if (result.kind === 'duplicate') {
        toast.success(t('marketingViewer.toast.duplicated'));
        navigate(campaignPath(result.id));
      } else if (result.kind === 'test') {
        toast.success(t('marketingViewer.toast.testSent', { email: result.sentTo }));
      } else if (next.kind === 'delete') {
        toast.success(t('marketingViewer.toast.deleted'));
        navigate(CAMPAIGN_PATH);
      } else {
        toast.success(t(`marketingViewer.toast.${next.kind}`));
      }
      return true;
    } catch (failure) {
      setError(marketingErrorText(failure, t));
      return false;
    }
  };

  const openEditor = () => {
    if (campaign.assetId) setStudioAssetId(campaign.assetId);
    else setEditingText(true);
  };

  const onAction = (action: CampaignAction) => {
    switch (action) {
      case 'edit':
        if (campaign.status === 'Approved') setConfirm('editApproved');
        else openEditor();
        return;
      case 'schedule':
      case 'reschedule':
        setScheduling(true);
        return;
      case 'retry':
        void run({ kind: 'sendNow' });
        return;
      case 'withdraw':
      case 'unschedule':
      case 'sendNow':
      case 'delete':
        setConfirm(action);
        return;
      case 'submit':
      case 'approve':
      case 'duplicate':
      case 'test':
        void run({ kind: action });
        return;
    }
  };

  const primary = PRIMARY_ORDER.filter((action) => allowed.has(action));
  const secondary = SECONDARY_ORDER.filter((action) => allowed.has(action));
  const blocked = (action: CampaignAction) => SENDING_ACTIONS.includes(action) && reachesNobody;

  return (
    <div className="min-w-0 space-y-5" data-testid="campaign-viewer" data-status={campaign.status}>
      <div className="space-y-3">
        <Link to={CAMPAIGN_PATH} className="inline-flex min-h-9 items-center gap-1.5 rounded-md text-sm font-semibold text-foreground/70 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <ArrowLeft aria-hidden="true" className="size-4" />
          {t('marketingViewer.back')}
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="min-w-0 break-words text-2xl font-semibold tracking-tight">{campaign.subject}</h1>
          <CampaignPill outcome={outcomeOf(campaign)} />
        </div>
        <div className="flex flex-wrap gap-2" data-testid="campaign-actions">
          {primary.map((action) => {
            const Icon = ACTION_ICON[action];
            return (
              <Button key={action} type="button" disabled={command.isPending || blocked(action)} onClick={() => onAction(action)} data-testid={`campaign-action-${action}`}>
                <Icon aria-hidden="true" className="size-4" />
                {t(actionLabel(action, campaign))}
              </Button>
            );
          })}
          {secondary.map((action) => {
            const Icon = ACTION_ICON[action];
            return (
              <Button
                key={action}
                type="button"
                variant={action === 'delete' ? 'danger-outline' : 'outline'}
                disabled={command.isPending || blocked(action)}
                onClick={() => onAction(action)}
                data-testid={`campaign-action-${action}`}
              >
                <Icon aria-hidden="true" className="size-4" />
                {t(actionLabel(action, campaign))}
              </Button>
            );
          })}
        </div>
        {reachesNobody && SENDING_ACTIONS.some((action) => allowed.has(action)) ? (
          <p className="text-sm font-medium text-warning-foreground" data-testid="campaign-blocked">
            {t('marketingViewer.notice.reachesNobody')}
          </p>
        ) : null}
        {error ? (
          <Alert variant="danger" data-testid="campaign-action-error">
            {error}
          </Alert>
        ) : null}
      </div>

      <Notices campaign={campaign} />

      <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Preview campaign={campaign} />
        <div className="min-w-0 space-y-4">
          {campaign.status === 'Sent' || campaign.status === 'Failed' ? <ResultsCard campaign={campaign} /> : null}
          <TimelineCard campaign={campaign} />
          <AudienceCard campaign={campaign} />
        </div>
      </div>

      {confirm ? (
        <ConfirmationDialog
          open
          onOpenChange={(open) => !open && setConfirm(null)}
          title={t(`marketingViewer.confirm.${confirm}.title`)}
          description={t(`marketingViewer.confirm.${confirm}.text`)}
          confirmLabel={t(`marketingViewer.confirm.${confirm}.confirm`)}
          variant={confirm === 'delete' ? 'destructive' : undefined}
          isLoading={command.isPending}
          onConfirm={async () => {
            const kind = confirm === 'editApproved' ? 'returnToDraft' : confirm;
            const done = await run({ kind });
            setConfirm(null);
            if (done && confirm === 'editApproved') openEditor();
          }}
        />
      ) : null}

      <ScheduleDialog
        open={scheduling}
        initial={campaign.scheduledAt}
        pending={command.isPending}
        error={scheduling ? error : null}
        onOpenChange={(open) => {
          setScheduling(open);
          if (!open) setError(null);
        }}
        onSchedule={async (utc) => {
          if (await run({ kind: campaign.status === 'Scheduled' ? 'reschedule' : 'schedule', scheduledAt: utc })) setScheduling(false);
        }}
      />

      <EditTextDialog
        campaignId={editingText ? campaign.id : null}
        pending={command.isPending}
        error={editingText ? error : null}
        onOpenChange={(open) => {
          setEditingText(open);
          if (!open) setError(null);
        }}
        onSave={async (subject, body) => {
          if (await run({ kind: 'update', subject, body })) setEditingText(false);
        }}
      />

      {studioAssetId ? (
        <Suspense fallback={null}>
          <ContentStudioDialog
            assetId={studioAssetId}
            propertyName={campaign.propertyName ?? undefined}
            notice={campaign.status === 'PendingApproval' ? t('marketingHub.studio.pendingNotice') : undefined}
            onOpenChange={(open) => {
              if (!open) {
                setStudioAssetId(null);
                void refreshCampaign(queryClient);
              }
            }}
            onSaved={() => void refreshCampaign(queryClient)}
          />
        </Suspense>
      ) : null}
    </div>
  );
}

export function CampaignViewerPage() {
  const { t } = useTranslation();
  const { campaignId = '' } = useParams<{ campaignId: string }>();
  const { flags } = useFeatureFlags();
  const enabled = flags.marketingCampaignViewer && flags.marketingContentStudio;
  const detail = useCampaignDetail(enabled ? campaignId : '');

  if (!enabled) {
    return (
      <Alert variant="info" data-testid="campaign-viewer-off">
        {t('marketingViewer.off')}{' '}
        <Link to={CAMPAIGN_PATH} className="font-semibold underline">
          {t('marketingViewer.back')}
        </Link>
      </Alert>
    );
  }
  if (detail.isPending) {
    return (
      <div className="space-y-4" data-testid="campaign-viewer-loading">
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-[480px] w-full rounded-2xl" />
      </div>
    );
  }
  if (detail.isError) {
    const missing = getHttpStatus(detail.error) === 404;
    return (
      <ErrorState
        title={t(missing ? 'marketingViewer.notFound' : 'marketingViewer.loadError')}
        error={missing ? undefined : detail.error}
        onRetry={missing ? undefined : () => void detail.refetch()}
        testId="campaign-viewer-error"
      />
    );
  }
  return <Viewer campaign={detail.data} />;
}
