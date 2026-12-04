import { useTranslation } from 'react-i18next';
import { StatusPill } from '@/components/shared/status/status-pill';
import { STATUS_ICONS } from '@/components/shared/status/status-icons';
import type { StatusIconName, StatusTone } from '@/lib/status-dictionary';

type JobLastStatus = 'Succeeded' | 'Failed' | 'Processing' | 'Enqueued' | 'Unknown';

interface JobStatusBadgeProps {
  status: JobLastStatus;
}

const STATUS_VIEW: Record<JobLastStatus, { key: string; tone: StatusTone; icon: StatusIconName }> = {
  Succeeded: { key: 'succeeded', tone: 'success', icon: 'check-circle' },
  Failed: { key: 'failed', tone: 'danger', icon: 'alert-circle' },
  Processing: { key: 'processing', tone: 'info', icon: 'hourglass' },
  Enqueued: { key: 'enqueued', tone: 'neutral', icon: 'clock' },
  Unknown: { key: 'unknown', tone: 'neutral', icon: 'circle-dashed' },
};

export function JobStatusBadge({ status }: JobStatusBadgeProps) {
  const { t } = useTranslation();
  const view = STATUS_VIEW[status] ?? STATUS_VIEW.Unknown;
  return (
    <StatusPill tone={view.tone} icon={STATUS_ICONS[view.icon]}>
      {t(`admin.badges.job.${view.key}`)}
    </StatusPill>
  );
}
