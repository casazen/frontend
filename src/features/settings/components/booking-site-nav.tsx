import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useWorkspace } from '@/hooks/use-workspace';
import { isOrgBillingAdmin, ORG_BILLING_ADMIN_PERMISSION } from '@/lib/org-billing-admin';

export function BookingSiteNav() {
  const { t } = useTranslation();
  const { contexts, hasPermission } = useWorkspace();
  if (!isOrgBillingAdmin(contexts) || !hasPermission?.('short-rent', ORG_BILLING_ADMIN_PERMISSION)) return null;
  const links = [
    ['vetrina', 'directBooking.sections.site'],
    ['settings/site-appearance', 'directBooking.sections.style'],
    ['settings/site-documents', 'directBooking.sections.documents'],
    ...(hasPermission('short-rent', 'property.write') ? [['settings/domain', 'directBooking.sections.domain']] : []),
  ];
  return (
    <nav aria-label={t('directBooking.title')} className="flex flex-wrap gap-x-3 border-b text-sm sm:gap-x-6">
      {links.map(([path, label]) => (
        <NavLink
          key={path}
          to={`/app/short-rent/${path}`}
          className="inline-flex min-h-11 items-center border-b-2 border-transparent font-medium text-muted-foreground hover:text-foreground aria-[current=page]:border-primary aria-[current=page]:text-primary-text"
        >
          {t(label)}
        </NavLink>
      ))}
    </nav>
  );
}
