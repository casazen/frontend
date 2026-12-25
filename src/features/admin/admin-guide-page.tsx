import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/layout/page-header';
import { PanelSection } from '@/components/shared/panel-section';
import { STAFF_PATHS, staffSteps, type StaffPath } from '@/config/staff-paths';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { cn } from '@/lib/utils';
import { useStaffAccess } from './use-staff-access';

export function AdminGuidePage() {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const allowed = useStaffAccess();
  const topics = [
    { title: t('nav.users'), description: t('admin.guide.users'), path: '/app/admin/users' },
    { title: t('nav.adminWorkspaces'), description: t('admin.guide.workspaces'), path: '/app/admin/workspaces' },
    { title: t('nav.adminBilling'), description: t('admin.guide.billing'), path: '/app/admin/billing' },
    { title: t('admin.dashboard.failed'), description: t('admin.guide.failed'), path: '/app/admin/billing?chip=failed' },
    { title: t('admin.dashboard.taxReview'), description: t('admin.guide.review'), path: '/app/admin/billing?f_taxReview=true' },
    { title: t('nav.adminIntegrations'), description: t('admin.guide.integrations'), path: '/app/admin/integrations' },
    { title: t('nav.jobs'), description: t('admin.guide.jobs'), path: '/app/admin/jobs' },
    { title: t('nav.agentHealth'), description: t('admin.guide.agentHealth'), path: '/app/admin/agents' },
  ].filter(topic => allowed(topic.path));

  const link = 'rounded-sm text-[13px] text-primary-text underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center';
  const groups = (Object.keys(STAFF_PATHS) as StaffPath[]).map(group => ({ group, links: staffSteps(group, allowed) })).filter(({ links }) => links.length > 0);

  return (
    <div className="space-y-5 max-md:space-y-2.5">
      <PageHeader title={t(isPhone ? 'admin.guide.short' : 'admin.guide.title')} description={t('admin.guide.description')} />
      <div className="grid gap-3.5 max-md:gap-2.5 md:grid-cols-2 xl:grid-cols-3">
        {groups.map(({ group, links }) => {
          const content = <>
            <p className="text-[13px] leading-snug">{t(`admin.staff.guide.${group}`)}</p>
            <div className="flex flex-wrap gap-x-3 gap-y-1.5">
              {links.map(({ href, label }) => <Link key={href} to={href} className={link}>{t(label)} ›</Link>)}
            </div>
          </>;
          return (
            <PanelSection key={group} level={2} title={t(`admin.staff.groups.${group}`)}>
              {isPhone ? <>
                <p className="text-[13px]">{t(`admin.guide.shortGroups.${group}`)}</p>
                <details>
                  <summary className={cn(link, 'flex w-fit cursor-pointer list-none')} aria-label={`${t('admin.guide.open')} ${t(`admin.staff.groups.${group}`)}`}>{t('admin.guide.open')} ›</summary>
                  <div className="space-y-2 pt-1">{content}</div>
                </details>
              </> : content}
            </PanelSection>
          );
        })}
      </div>
      {topics.length > 0 && (
        <PanelSection level={2} title={t('admin.guide.topics')} className="max-md:space-y-0">
          {isPhone ? topics.map(({ title, path, description }) => (
            <details key={path}>
              <summary className={cn(link, 'flex w-fit cursor-pointer list-none')}>{title} ›</summary>
              <p className="pb-1 text-[13px] leading-snug">{description}</p>
              <Link to={path} className={link}>{t('admin.guide.openPage')} ›<span className="sr-only"> {title}</span></Link>
            </details>
          )) : (
            <ul className="divide-y border-t">
              {topics.map(({ title, path, description }) => (
                <li key={path} className="py-2.5 last:pb-0">
                  <Link to={path} className={cn(link, 'text-sm font-semibold')}>{title}</Link>
                  <p className="text-[13px] leading-snug">{description}</p>
                </li>
              ))}
            </ul>
          )}
        </PanelSection>
      )}
    </div>
  );
}
