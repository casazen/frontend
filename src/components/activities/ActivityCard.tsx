import { createElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { categoryIcon } from '@/features/marketplace/lib/category-icons';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useUpdateActivityStatus } from '@/queries/internalActivities';
import type { InternalActivity } from '@/api/internal-activities.api';

const TYPE_ICON = 'size-4';

// Staff activities say «checkin»; the catalogue of service categories says «check-in».
function ActivityTypeIcon({ type }: { type: string }) {
  return createElement(categoryIcon(type === 'checkin' ? 'check-in' : type), { className: TYPE_ICON });
}

interface ActivityCardProps {
  activity: InternalActivity;
  property?: string;
}

const SCHEDULED = { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' } as const;

export function ActivityCard({ activity, property }: ActivityCardProps) {
  const { t, i18n } = useTranslation();
  const updateStatus = useUpdateActivityStatus();

  const [selectedStatus, setSelectedStatus] = useState(activity.status);
  const [notes, setNotes] = useState(activity.notes || '');

  const handleUpdateStatus = () => {
    if (selectedStatus === activity.status && notes === (activity.notes || '')) {
      return;
    }

    updateStatus.mutate({
      id: activity.id,
      status: selectedStatus,
      notes: notes || undefined,
    });
  };

  const isUpdating = updateStatus.isPending;
  const hasChanges = selectedStatus !== activity.status || notes !== (activity.notes || '');

  const type = activity.activityType.toLowerCase();

  return (
    <article className="min-w-0 space-y-3 rounded-lg border bg-card p-4" data-testid={`activity-card-${activity.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 basis-40 items-start gap-3">
          <span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary-soft text-primary-text" aria-hidden="true" data-activity-icon={type}>
            <ActivityTypeIcon type={type} />
          </span>
          <div className="min-w-0">
            <h2 className="break-words text-sm font-semibold">{t(`activity.type.${type}`)}</h2>
            <p className="break-words text-xs text-muted-foreground">
              <span data-testid="activity-property">{property || t('activity.unknownProperty')}</span> · {formatRomeDateTime(activity.scheduledAt, i18n.language, SCHEDULED)}
            </p>
          </div>
        </div>
        <Select
          id={`status-${activity.id}`}
          aria-label={t('activity.updateStatus')}
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="w-auto max-w-40"
          data-testid="activity-status-select"
        >
          <option value="Pending">{t('activity.status.pending')}</option>
          <option value="InProgress">{t('activity.status.in_progress')}</option>
          <option value="Completed">{t('activity.status.completed')}</option>
        </Select>
      </div>

      {(activity.bookingId || activity.internalRate !== null) && (
        <dl className="flex flex-wrap gap-x-5 gap-y-1 text-xs">
          {activity.bookingId && <div className="flex min-w-0 gap-1.5"><dt className="text-muted-foreground">{t('activity.bookingId')}</dt><dd className="break-all" data-testid="activity-booking-id">{activity.bookingId}</dd></div>}
          {activity.internalRate !== null && <div className="flex gap-1.5"><dt className="text-muted-foreground">{t('activity.internalRate')}</dt><dd data-testid="activity-internal-rate">€{activity.internalRate.toFixed(2)}</dd></div>}
        </dl>
      )}

      <div className="space-y-1.5">
        <Label htmlFor={`notes-${activity.id}`}>{t('activity.notes')}</Label>
        <Textarea
          id={`notes-${activity.id}`}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={t('activity.notesPlaceholder')}
          rows={2}
          data-testid="activity-notes-textarea"
        />
      </div>

      <div className="flex justify-end">
        <Button size="sm" onClick={handleUpdateStatus} disabled={isUpdating || !hasChanges} data-testid="activity-save-button">
          {isUpdating ? t('common.saving') : t('common.save')}
        </Button>
      </div>
    </article>
  );
}
