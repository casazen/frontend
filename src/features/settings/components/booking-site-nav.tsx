import { useContext } from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AgencySettingsLayoutContext } from '@/contexts/agency-settings-layout-context';
import { useWorkspace } from '@/hooks/use-workspace';
import { isOrgBillingAdmin, ORG_BILLING_ADMIN_PERMISSION } from '@/lib/org-billing-admin';

export function BookingSiteNav() {
  const { t } = useTranslation();
  const { contexts, hasPermission } = useWorkspace();
  // Inside Impostazioni the menu of the section already leads to these pages.
  const inSettings = useContext(AgencySettingsLayoutContext);
  if (inSettings || !isOrgBillingAdmin(contexts) || !hasPermission?.('short-rent', ORG_BILLING_ADMIN_PERMISSION)) return null;
  const links = [
    ['vetrina', 'directBooking.sections.site'],
    ['settings/site-appearance', 'directBooking.sections.style'],
    ['settings/site-documents', 'directBooking.sections.documents'],
    ...(hasPermission('short-rent', 'property.write') ? [['settings/domain', 'directBooking.sections.domain']] : []),
  ];
  return (
    <nav
      aria-label={t('directBooking.title')}
      className="flex gap-2 overflow-x-auto text-sm [scrollbar-width:none] max-sm:-mx-4 max-sm:px-4 max-sm:py-1 sm:gap-5 sm:border-b"
    >
      {links.map(([path, label]) => (
        <NavLink
          key={path}
          to={`/app/short-rent/${path}`}
          className="inline-flex min-h-11 shrink-0 items-center font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring max-sm:rounded-full max-sm:border max-sm:border-[color:var(--stone-400)] max-sm:bg-card max-sm:px-3.5 max-sm:text-foreground max-sm:aria-[current=page]:border-[color:var(--ink-700)] max-sm:aria-[current=page]:bg-[color:var(--ink-700)] max-sm:aria-[current=page]:text-white sm:border-b-2 sm:border-transparent sm:aria-[current=page]:border-primary sm:aria-[current=page]:text-primary-text"
        >
          {t(label)}
        </NavLink>
      ))}
    </nav>
  );
}
