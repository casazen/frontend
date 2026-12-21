import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { getProblemMessage } from '@/lib/api-errors';
import { useOwnerInboxPreferences, useSetOwnerInboxPreferences } from '@/queries/ownerPortal';
import { CheckRow } from './portal-parts';

export function InboxPreferences() {
  const { t } = useTranslation();
  const preferences = useOwnerInboxPreferences();
  const save = useSetOwnerInboxPreferences();

  if (preferences.isLoading) return null;
  if (preferences.isError) {
    return (
      <Alert variant="warning" data-testid="owner-preferences-error">
        {getProblemMessage(preferences.error, t) ?? t('ownerPortal.inbox.preferences.readFailed')}
      </Alert>
    );
  }
  if (!preferences.data) return null;

  return (
    <div className="rounded-md border bg-card p-3" data-testid="owner-preferences">
      <CheckRow
        id="owner-email-notifications"
        checked={preferences.data.emailNotifications}
        disabled={save.isPending}
        onChange={(checked) => save.mutate(checked)}
        label={t('ownerPortal.inbox.preferences.label')}
        description={t('ownerPortal.inbox.preferences.description')}
        testId="owner-email-notifications"
      />
      {save.isError ? (
        <Alert variant="danger" className="mt-2" data-testid="owner-preferences-failed">
          {getProblemMessage(save.error, t) ?? t('ownerPortal.inbox.preferences.saveFailed')}
        </Alert>
      ) : null}
    </div>
  );
}
