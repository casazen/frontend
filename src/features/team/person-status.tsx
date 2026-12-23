import { useTranslation } from 'react-i18next';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { formatRomeDateTime } from '@/lib/stay-dates';
import type { PersonRow } from './people-rows';

const STATUS_DAY = { day: '2-digit', month: '2-digit' } as const;

export function PersonStatus({ row }: { row: PersonRow }) {
  const { t, i18n } = useTranslation();
  const day = (instant: string) => formatRomeDateTime(instant, i18n.language, STATUS_DAY);
  const label =
    row.status === 'Pending' && row.expiresAt
      ? t('team.list.pendingUntil', { date: day(row.expiresAt) })
      : row.status === 'Expired' && row.expiresAt
        ? t('team.list.expiredOn', { date: day(row.expiresAt) })
        : row.status === 'Deactivated' && row.deactivatedAt
          ? t('team.list.deactivatedOn', { date: day(row.deactivatedAt) })
          : undefined;
  return <StatusBadge kind="member" status={row.status} label={label} />;
}
