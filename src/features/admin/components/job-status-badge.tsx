import { AlertTriangle, Check, CircleDashed, Clock, RefreshCw, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StatusPill } from '@/components/shared/status/status-pill';
import type { StatusTone } from '@/lib/status-dictionary';

type JobLastStatus = 'Succeeded' | 'Failed' | 'Processing' | 'Enqueued' | 'Unknown';

interface JobStatusBadgeProps {
  status: JobLastStatus;
}

const STATUS_VIEW: Record<JobLastStatus, { key: string; tone: StatusTone; icon: LucideIcon }> = {
  Succeeded: { key: 'succeeded', tone: 'success', icon: Check },
  Failed: { key: 'failed', tone: 'danger', icon: AlertTriangle },
  Processing: { key: 'processing', tone: 'info', icon: RefreshCw },
  Enqueued: { key: 'enqueued', tone: 'neutral', icon: Clock },
  Unknown: { key: 'unknown', tone: 'neutral', icon: CircleDashed },
};

export function JobStatusBadge({ status }: JobStatusBadgeProps) {
  const { t } = useTranslation();
  const view = STATUS_VIEW[status] ?? STATUS_VIEW.Unknown;
  return (
    <StatusPill tone={view.tone} icon={view.icon}>
      {t(`admin.badges.job.${view.key}`)}
    </StatusPill>
  );
}
