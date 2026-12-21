import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { UserRound, UsersRound } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LanguageSwitcher } from '@/components/layout/language-switcher';
import { InboxPreferences } from '@/features/owner-portal/inbox-preferences';
import { displayNameOf, useOwnerPortalLayout } from '@/features/owner-portal/owner-portal-layout-model';
import { ownerPortalPaths } from '@/features/owner-portal/paths';
import { PortalPageHeading, TOUCH } from '@/features/owner-portal/portal-parts';
import { useAuth } from '@/hooks/use-auth';
import { useCanManageOwnerContacts } from '@/queries/ownerPortal';

// The board of the user menu (41, note 7) names this page without drawing it: it gathers what the portal already has (the account, the language, the e-mail when the
// agency writes, the contacts) and adds no new setting.
export function OwnerProfile() {
  const { t } = useTranslation();
  const layout = useOwnerPortalLayout();
  const { user } = useAuth();
  const canManageContacts = useCanManageOwnerContacts();
  if (!layout) return <Navigate to={ownerPortalPaths.home} replace />;

  const name = displayNameOf(user);
  return (
    <div className="space-y-6" data-testid="owner-profile">
      <PortalPageHeading icon={UserRound} title={t('ownerPortal.layout.profile.title')} description={t('ownerPortal.layout.profile.description')} />

      <section aria-labelledby="owner-profile-account" className="space-y-3 rounded-2xl border bg-card p-4">
        <h2 id="owner-profile-account" className="text-lg font-semibold">{t('ownerPortal.layout.profile.account')}</h2>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-[auto_minmax(0,1fr)]">
          {name ? (
            <>
              <dt className="text-muted-foreground">{t('ownerPortal.layout.profile.name')}</dt>
              <dd className="break-words font-medium">{name}</dd>
            </>
          ) : null}
          {user?.email ? (
            <>
              <dt className="text-muted-foreground">{t('ownerPortal.layout.profile.email')}</dt>
              <dd className="break-words font-medium">{user.email}</dd>
            </>
          ) : null}
        </dl>
      </section>

      <section aria-labelledby="owner-profile-language" className="space-y-3 rounded-2xl border bg-card p-4">
        <h2 id="owner-profile-language" className="text-lg font-semibold">{t('ownerPortal.layout.profile.language')}</h2>
        <LanguageSwitcher />
      </section>

      <section aria-labelledby="owner-profile-notifications" className="space-y-3">
        <h2 id="owner-profile-notifications" className="text-lg font-semibold">{t('ownerPortal.layout.profile.notifications')}</h2>
        <InboxPreferences />
      </section>

      {canManageContacts ? (
        <section aria-labelledby="owner-profile-contacts" className="space-y-3 rounded-2xl border bg-card p-4">
          <h2 id="owner-profile-contacts" className="text-lg font-semibold">{t('ownerPortal.shell.nav.contacts')}</h2>
          <p className="text-sm text-muted-foreground">{t('ownerPortal.layout.profile.contactsHint')}</p>
          <Button asChild variant="outline" className={TOUCH}>
            <Link to={ownerPortalPaths.contacts} data-testid="owner-profile-contacts">
              <UsersRound aria-hidden="true" className="size-4" />
              {t('ownerPortal.layout.profile.contactsOpen')}
            </Link>
          </Button>
        </section>
      ) : null}
    </div>
  );
}
