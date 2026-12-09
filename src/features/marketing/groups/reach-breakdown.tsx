import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MailCheck, QrCode, Settings2, Upload, UserSearch } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { isFeatureEnabled } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { cn } from '@/lib/utils';
import { useRequestGroupConfirmations } from '@/queries/marketing-groups';
import type { AudienceReason, SegmentPreviewResult } from '@/types/campaign.types';
import { BAR_COLOR, REASON_ACTION, reasonCounts } from './audience-reasons';

const MARKETING_SETTINGS_PATH = '/app/short-rent/settings/marketing';
const GUEST_PORTAL_SETTINGS_PATH = '/app/short-rent/settings/guest-portal';
const PROPERTIES_PATH = '/app/short-rent/properties';
const IMPORT_PATH = '/app/short-rent/crm/segments?import=1';

// With the soft opt-in of the stay (`checkInSoftOptIn`) only the leads of a list or of the welcome page wait for the confirmation.
const STAY_EXPLAINED: readonly AudienceReason[] = ['reachable', 'not_confirmed'];

export function ReachBar({ result }: { result: SegmentPreviewResult }) {
  const { t } = useTranslation();
  const items = reasonCounts(result);
  const total = items.reduce((sum, item) => sum + item.count, 0);
  if (total === 0) return null;
  return (
    <div role="img" aria-label={t('marketingGroups.detail.barLabel')} className="flex h-3 w-full overflow-hidden rounded-full bg-muted" data-testid="group-reach-bar">
      {items.map((item) => (
        <span key={item.reason} className={cn('h-full', BAR_COLOR[item.reason])} style={{ width: `${(item.count / total) * 100}%` }} />
      ))}
    </div>
  );
}

interface ReachBreakdownProps {
  result: SegmentPreviewResult;
  segmentId: string;
  onShowMembers?: (reason: AudienceReason) => void;
}

export function ConsentOffNotice({ result }: { result: SegmentPreviewResult }) {
  const { t } = useTranslation();
  if (result.consentCollectionActive !== false) return null;
  return (
    <Alert variant="warning" title={t('marketingGroups.detail.consentOffTitle')} data-testid="group-consent-off">
      {t('marketingGroups.detail.consentOffText')}
    </Alert>
  );
}

export function ReachBreakdown({ result, segmentId, onShowMembers }: ReachBreakdownProps) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const stayTied = isFeatureEnabled(flags, 'checkInSoftOptIn');
  const items = reasonCounts(result);
  return (
    <div className="space-y-4" data-testid="group-reach-breakdown">
      <ReachBar result={result} />
      <ul role="list" className="space-y-3">
        {items.map((item) => (
          <li key={item.reason} className="rounded-xl bg-card p-4 ring-1 ring-inset ring-border" data-testid={`group-reason-${item.reason}`}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span aria-hidden="true" className={cn('size-3 shrink-0 rounded-full', BAR_COLOR[item.reason])} />
              <span className="font-semibold">{t(`marketingGroups.reasons.${item.reason}.label`)}</span>
              <span className="text-sm text-foreground/75">{t('marketingGroups.detail.reasonCount', { count: item.count })}</span>
            </div>
            <p className="mt-1.5 text-sm text-foreground/80">{t(
                stayTied && STAY_EXPLAINED.includes(item.reason)
                  ? `marketingGroups.reasons.${item.reason}.explainStay`
                  : `marketingGroups.reasons.${item.reason}.explain`,
              )}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <ReasonAction reason={item.reason} segmentId={segmentId} withMembers={Boolean(onShowMembers)} />
              {onShowMembers ? (
                <Button type="button" size="sm" variant="ghost" onClick={() => onShowMembers(item.reason)} data-testid={`group-reason-members-${item.reason}`}>
                  <UserSearch aria-hidden="true" className="size-4" />
                  {t('marketingGroups.actions.showMembers')}
                </Button>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReasonAction({ reason, segmentId, withMembers }: { reason: AudienceReason; segmentId: string; withMembers: boolean }) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const confirmAll = useRequestGroupConfirmations();
  const canWrite = hasPermission('short-rent', 'guest.write');

  switch (REASON_ACTION[reason]) {
    case 'monthlyLimit':
      return (
        <Button asChild size="sm" variant="outline">
          <Link to={MARKETING_SETTINGS_PATH}>
            <Settings2 aria-hidden="true" className="size-4" />
            {t('marketingGroups.actions.capped')}
          </Link>
        </Button>
      );
    case 'confirm':
      if (flags.marketingImportConfirmation && canWrite) {
        return (
          <Button
            type="button"
            size="sm"
            variant="outline"
            loading={confirmAll.isPending}
            onClick={() => confirmAll.mutate(segmentId)}
            data-testid="group-confirm-all"
          >
            <MailCheck aria-hidden="true" className="size-4" />
            {t('marketingGroups.actions.confirmAll')}
          </Button>
        );
      }
      return withMembers && canWrite ? <p className="text-sm text-foreground/75">{t('marketingGroups.actions.confirmEach')}</p> : null;
    case 'askConsent':
      return (
        <>
          <Button asChild size="sm" variant="outline">
            <Link to={GUEST_PORTAL_SETTINGS_PATH}>
              <Settings2 aria-hidden="true" className="size-4" />
              {t('marketingGroups.actions.askConsent')}
            </Link>
          </Button>
          <Button asChild size="sm" variant="outline">
            <Link to={PROPERTIES_PATH}>
              <QrCode aria-hidden="true" className="size-4" />
              {t('marketingGroups.actions.welcomeQr')}
            </Link>
          </Button>
        </>
      );
    case 'import':
      return (
        <Button asChild size="sm" variant="outline">
          <Link to={IMPORT_PATH}>
            <Upload aria-hidden="true" className="size-4" />
            {t('marketingGroups.actions.import')}
          </Link>
        </Button>
      );
    default:
      return null;
  }
}
