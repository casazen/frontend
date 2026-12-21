import { UserRoundSearch } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { CrmAvatar } from '@/features/crm/lib/crm-avatar';
import { profileSince, usePropertyPhotos } from '@/features/crm/profiles/profile-model';
import { ProfileFacts, ProfileSections, ProfileSkeleton } from '@/features/crm/profiles/profile-view';
import { crmProfilePanelHref } from '@/features/crm/profiles/profile-panel';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { getHttpStatus } from '@/lib/api-errors';
import { useGuestCrmProfile } from '@/queries/crm';

const LIST_PATH = '/app/short-rent/crm/guests';

/**
 * CRM guest detail: one profile read by its own id (`GET api/crm/guests/{id}`), so a reload works. The header
 * says who the guest is and since when, and opens the guest record; under it the totals, the contacts with what the host may do with
 * each, the tags the host can edit, how the guest books and travels, and the history of the stays. A profile of another org or out of the
 * caller's reach is "not found", like a missing one. Nothing of the Alloggiati registration (document, birth date, birth place,
 * co-guests) is shown or asked for.
 */
export default function GuestDetail() {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canWrite = hasPermission('short-rent', 'guest.write');
  const { flags } = useFeatureFlags();
  const [params] = useSearchParams();
  // With the unified menu the profile opens in the panel over the list; the old address leads there, `?view=page` keeps the page.
  const toPanel = flags.unifiedNavigation === true && !!id && !params.has('view');
  const { data: profile, isLoading, isError, error, refetch } = useGuestCrmProfile(toPanel ? undefined : id);
  const propertyPhotos = usePropertyPhotos(!!profile);

  if (toPanel) return <Navigate to={crmProfilePanelHref(id)} replace />;

  if (isLoading) {
    return <ProfileSkeleton label={t('crm.detail.loading')} />;
  }

  // An API error is never shown as "not found": only a 404 is. And a 404 is "not found" even when the page still holds the profile it read
  // before (a query keeps its last data when the next read fails): the profile was merged into another (what goes stays as a tombstone),
  // or the caller lost its reach. The old page must not stay on the screen, with controls that can only fail.
  const notFound = isError && getHttpStatus(error) === 404;
  if (isError && !notFound) {
    return (
      <div className="min-w-0 space-y-6">
        <PageHeader crumbs="auto" title={t('crm.detail.fallbackTitle')} />
        <ErrorState testId="crm-profile-error" title={t('crm.detail.loadError')} error={error} onRetry={() => void refetch()} />
      </div>
    );
  }

  if (!profile || notFound) {
    return (
      <div className="min-w-0 space-y-6">
        <PageHeader crumbs="auto" title={t('crm.detail.fallbackTitle')} />
        <EmptyState
          icon={UserRoundSearch}
          title={t('crm.detail.notFound.title')}
          description={t('crm.detail.notFound.description')}
          action={{ label: t('crm.detail.backToList'), href: LIST_PATH }}
        />
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-8" data-testid="crm-profile">
      <PageHeader
        crumbs="auto"
        title={profile.displayName || t('crm.detail.unnamed')}
        media={<CrmAvatar name={profile.displayName} />}
        status={<ProfileFacts profile={profile} />}
        description={profileSince(profile, t, i18n.language)}
        action={
          profile.primaryGuestId ? (
            <Button asChild variant="outline">
              <Link to={`/app/short-rent/guests/${profile.primaryGuestId}`}>{t('crm.detail.guestRecord')}</Link>
            </Button>
          ) : undefined
        }
      />

      <ProfileSections profile={profile} propertyPhotos={propertyPhotos} canWrite={canWrite} />
    </div>
  );
}
