import { createElement, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, CircleDashed, Clock, Wrench, type LucideIcon } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select } from '@/components/ui/select';
import { StatusPill } from '@/components/shared/status/status-pill';
import { categoryIcon } from '@/features/marketplace/lib/category-icons';
import type { StatusTone } from '@/lib/status-dictionary';
import { useUpdateActivityStatus } from '@/queries/internalActivities';
import type { InternalActivity } from '@/api/internal-activities.api';

const STATUS_VIEW: Record<string, { tone: StatusTone; icon: LucideIcon }> = {
  Pending: { tone: 'warning', icon: Clock },
  InProgress: { tone: 'info', icon: Wrench },
  Completed: { tone: 'success', icon: CheckCircle2 },
};
const UNKNOWN_STATUS: { tone: StatusTone; icon: LucideIcon } = { tone: 'neutral', icon: CircleDashed };

const TYPE_ICON = 'size-4';

// Staff activities say «checkin»; the catalogue of service categories says «check-in».
function ActivityTypeIcon({ type }: { type: string }) {
  return createElement(categoryIcon(type === 'checkin' ? 'check-in' : type), { className: TYPE_ICON });
}

interface ActivityCardProps {
  activity: InternalActivity;
}

export function ActivityCard({ activity }: ActivityCardProps) {
  const { t } = useTranslation();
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

  const getStatusKey = (status: string): string => {
    const statusMap: Record<string, string> = {
      'Pending': 'pending',
      'InProgress': 'in_progress',
      'Completed': 'completed',
    };
    return statusMap[status] || status.toLowerCase();
  };

  const type = activity.activityType.toLowerCase();
  const statusView = STATUS_VIEW[activity.status] ?? UNKNOWN_STATUS;

  return (
    <Card data-testid={`activity-card-${activity.id}`}>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex min-w-0 items-start gap-3">
            <span className="cz-icon-tile bg-primary-soft text-primary-text" aria-hidden="true" data-activity-icon={type}>
              <ActivityTypeIcon type={type} />
            </span>
            <div className="min-w-0">
              <CardTitle className="break-words text-lg">
                {t(`activity.type.${type}`)}
              </CardTitle>
              <CardDescription>
                {t('activity.scheduledAt', {
                  date: new Date(activity.scheduledAt).toLocaleString(),
                })}
              </CardDescription>
            </div>
          </div>
          <StatusPill tone={statusView.tone} icon={statusView.icon} data-testid="activity-status-badge">
            {t(`activity.status.${getStatusKey(activity.status)}`)}
          </StatusPill>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">{t('activity.propertyId')}</Label>
            <p className="text-sm" data-testid="activity-property-id">
              {activity.propertyId}
            </p>
          </div>
          {activity.bookingId && (
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">{t('activity.bookingId')}</Label>
              <p className="text-sm" data-testid="activity-booking-id">
                {activity.bookingId}
              </p>
            </div>
          )}
          {activity.internalRate !== null && (
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">{t('activity.internalRate')}</Label>
              <p className="text-sm" data-testid="activity-internal-rate">
                €{activity.internalRate.toFixed(2)}
              </p>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor={`status-${activity.id}`}>{t('activity.updateStatus')}</Label>
          <Select
            id={`status-${activity.id}`}
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            data-testid="activity-status-select"
          >
            <option value="Pending">{t('activity.status.pending')}</option>
            <option value="InProgress">{t('activity.status.in_progress')}</option>
            <option value="Completed">{t('activity.status.completed')}</option>
          </Select>
        </div>

        <div className="space-y-2">
          <Label htmlFor={`notes-${activity.id}`}>{t('activity.notes')}</Label>
          <Textarea
            id={`notes-${activity.id}`}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('activity.notesPlaceholder')}
            rows={3}
            data-testid="activity-notes-textarea"
          />
        </div>

        {hasChanges && (
          <Button
            onClick={handleUpdateStatus}
            disabled={isUpdating}
            className="w-full"
            data-testid="activity-save-button"
          >
            {isUpdating ? t('common.saving') : t('common.save')}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
