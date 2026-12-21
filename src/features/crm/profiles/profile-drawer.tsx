import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import type { DetailContentProps, DetailTitleProps } from '@/components/shared/detail-drawer/detail-registry';
import { DetailPosition } from '@/components/shared/detail-drawer/detail-position';
import { neighbours } from '@/components/shared/detail-drawer/list-neighbours';
import { useDetailDrawer } from '@/components/shared/detail-drawer/use-detail-drawer';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { CrmAvatar } from '@/features/crm/lib/crm-avatar';
import { useWorkspace } from '@/hooks/use-workspace';
import { getHttpStatus } from '@/lib/api-errors';
import { useGuestCrmProfile, useShownCrmProfiles } from '@/queries/crm';
import type { CrmProfileDetail } from '@/types/crm.types';
import { useProfileFilters } from './profile-filter-state';
import { CRM_PROFILE_DRAWER_KIND } from './profile-panel';
import { PROFILE_SECTION_IDS, profileSince, usePropertyPhotos } from './profile-model';
import { ProfileFacts, ProfileSections, ProfileSkeleton } from './profile-view';

const INDEX: ReadonlyArray<{ id: string; labelKey: string }> = [
  { id: PROFILE_SECTION_IDS.summary, labelKey: 'crm.panel.index.summary' },
  { id: PROFILE_SECTION_IDS.contacts, labelKey: 'crm.panel.index.contacts' },
  { id: PROFILE_SECTION_IDS.figures, labelKey: 'crm.panel.index.figures' },
  { id: PROFILE_SECTION_IDS.history, labelKey: 'crm.panel.index.history' },
];

export function CrmProfileDrawerTitle({ id }: DetailTitleProps) {
  const { t } = useTranslation();
  const { data } = useGuestCrmProfile(id);
  if (!data) return <></>;
  return <>{data.displayName || t('crm.detail.unnamed')}</>;
}

export function CrmProfileDrawerContent({ id, close }: DetailContentProps) {
  const { t } = useTranslation();
  const { data: profile, isLoading, isError, error, refetch } = useGuestCrmProfile(id);

  if (isLoading) return <ProfileSkeleton label={t('crm.detail.loading')} />;
  // As on the page: only a 404 is "not found", even when the query still holds the profile it read before (merged into another one).
  const notFound = isError && getHttpStatus(error) === 404;
  if (isError && !notFound) {
    return <ErrorState testId="crm-panel-error" title={t('crm.detail.loadError')} error={error} onRetry={() => void refetch()} />;
  }
  if (!profile || notFound) {
    return (
      <div className="space-y-4 py-8 text-center" data-testid="crm-panel-not-found">
        <h2 className="text-lg font-semibold">{t('crm.detail.notFound.title')}</h2>
        <p className="text-muted-foreground">{t('crm.detail.notFound.description')}</p>
        <Button type="button" variant="outline" onClick={close}>{t('crm.detail.backToList')}</Button>
      </div>
    );
  }
  return <CrmProfilePanel profile={profile} />;
}

function CrmProfilePanel({ profile }: { profile: CrmProfileDetail }) {
  const { t, i18n } = useTranslation();
  const drawer = useDetailDrawer();
  const { hasPermission } = useWorkspace();
  const canWrite = hasPermission('short-rent', 'guest.write');
  const propertyPhotos = usePropertyPhotos(true);
  const { filters, params } = useProfileFilters();
  const { data } = useShownCrmProfiles(params);
  const rows = data?.items ?? [];
  const { index, previous, next } = neighbours(rows, profile.id);
  const offset = data ? (filters.page - 1) * data.pageSize : 0;

  const scrollTo = (sectionId: string) => document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="space-y-6" data-testid="crm-panel">
      {index >= 0 ? (
        <DetailPosition
          label={t('crm.panel.position', { index: offset + index + 1, count: Math.max(data?.totalCount ?? 0, rows.length) })}
          previousLabel={t('crm.panel.previous')}
          nextLabel={t('crm.panel.next')}
          onPrevious={previous ? () => drawer.open(CRM_PROFILE_DRAWER_KIND, previous.id) : undefined}
          onNext={next ? () => drawer.open(CRM_PROFILE_DRAWER_KIND, next.id) : undefined}
          testId="crm-panel"
        />
      ) : null}

      <div className="flex items-start gap-3">
        <CrmAvatar name={profile.displayName} />
        <div className="min-w-0 space-y-2">
          <p className="text-sm text-muted-foreground">{profileSince(profile, t, i18n.language)}</p>
          <ProfileFacts profile={profile} />
        </div>
      </div>

      {profile.primaryGuestId ? (
        <Button asChild variant="outline" className="w-full sm:w-auto">
          <Link to={`/app/short-rent/guests/${profile.primaryGuestId}`}>{t('crm.detail.guestRecord')}</Link>
        </Button>
      ) : null}

      <nav aria-label={t('crm.panel.index.label')} className="sticky top-0 z-10 -mx-1 flex gap-1 overflow-x-auto bg-background px-1 py-1" data-testid="crm-panel-index">
        {INDEX.map((entry) => (
          <button
            key={entry.id}
            type="button"
            onClick={() => scrollTo(entry.id)}
            className="inline-flex min-h-11 shrink-0 items-center rounded-full px-3 text-sm font-medium text-foreground/80 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t(entry.labelKey)}
          </button>
        ))}
      </nav>

      <ProfileSections profile={profile} propertyPhotos={propertyPhotos} canWrite={canWrite} panel />
    </div>
  );
}
