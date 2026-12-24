import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Files } from 'lucide-react';
import type { SharedOwnerDocument } from '@/api/owner-collaboration.api';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { isFeatureEnabled } from '@/config/feature-flags';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { useOwnerFormat } from '@/features/owner-accounting/use-owner-format';
import { renewDocumentPanel } from '@/features/today-panels/owners/registry';
import { PanelSheet } from '@/features/today-panels/panel-sheet';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { todayInRome } from '@/lib/stay-dates';
import { useSharedOwnerDocuments } from '@/queries/use-owner-collaboration';
import { OwnerCard, StateChip } from './owner-ui';

/** The panel of the Cruscotto reads the version from the activity: from this page the activity may not exist yet. */
function renewalOf({ document }: SharedOwnerDocument, page: string): WorkItem {
  const versionId = document.versions.reduce((last, version) => (version.versionNumber > last.versionNumber ? version : last)).id;
  return {
    group: 'later', index: 0, propertyId: document.propertyId ?? null, bookingId: null,
    row: {
      id: document.id, title: document.title, to: page, activityType: 'OwnerDocumentExpiring',
      source: {
        activity: {
          id: document.id, activityType: 'OwnerDocumentExpiring', action: 'RenewOwnerDocument', entityType: 'OwnerDocumentVersion', entityId: versionId,
          propertyId: document.propertyId ?? null, dueAt: null, urgency: 'Medium', reason: null, createdAt: document.updatedAt,
        },
      },
    },
  };
}

export function OwnerSharedDocuments({ ownerId }: { ownerId: string }) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const { date } = useOwnerFormat();
  const phone = useMediaQuery(PHONE_QUERY);
  const enabled = isFeatureEnabled(flags, 'dashboardTodayCards') && isFeatureEnabled(flags, 'agencyTier');
  const documents = useSharedOwnerDocuments(ownerId, enabled);
  const [renewing, setRenewing] = useState<WorkItem | null>(null);
  if (!enabled) return null;

  return (
    <OwnerCard icon={Files} title={t('panels.shared.title')} id="owner-shared-documents" data-testid="owner-shared-documents">
      {documents.isPending ? <SkeletonLine lines={3} label={t('panels.frame.loading')} /> : null}
      {documents.isError ? (
        <Alert variant="danger" title={t('panels.shared.failed')} action={<Button type="button" size="sm" variant="outline" onClick={() => void documents.refetch()}>{t('panels.frame.retry')}</Button>} />
      ) : null}
      {documents.data?.length === 0 ? <p className="text-sm text-muted-foreground">{t('panels.shared.none')}</p> : null}
      {documents.data && documents.data.length > 0 ? (
        <ul className="divide-y">
          {documents.data.map((shared) => {
            const { document } = shared;
            const late = document.expiryState === 'expiring' || document.expiryState === 'expired';
            return (
              <li key={document.id} className="flex flex-wrap items-center gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium wrap-anywhere">{document.title}</p>
                  <p className="text-sm text-muted-foreground">
                    {document.expiresOn ? t(document.expiryState === 'expired' ? 'panels.ownerDocument.expired' : 'panels.ownerDocument.validUntil', { date: date(document.expiresOn) }) : t('panels.shared.noExpiry')}
                  </p>
                </div>
                {shared.visible ? (
                  <Button type="button" size="sm" variant={late ? 'default' : 'outline'} className="min-h-11" aria-label={t('panels.shared.renewOne', { document: document.title })}
                    onClick={() => setRenewing(renewalOf(shared, `/app/account/owners/${ownerId}/financial?tab=documents`))}>{t('panels.shared.renew')}</Button>
                ) : <StateChip tone="neutral">{t('panels.shared.withdrawn')}</StateChip>}
              </li>
            );
          })}
        </ul>
      ) : null}
      {renewing ? (
        <PanelSheet item={renewing} def={renewDocumentPanel} today={todayInRome()} phone={phone} onClose={() => setRenewing(null)} onNext={() => undefined} onDone={() => undefined} />
      ) : null}
    </OwnerCard>
  );
}
