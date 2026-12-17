import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/layout/page-header';
import { STAFF_PATHS, staffSteps, type StaffPath } from '@/config/staff-paths';
import { useStaffAccess } from './use-staff-access';

export function AdminGuidePage() {
  const { t } = useTranslation();
  const allowed = useStaffAccess();
  const topics = [
    { title: t('nav.users'), description: t('admin.guide.users'), path: '/app/admin/users' },
    { title: t('nav.adminWorkspaces'), description: t('admin.guide.workspaces'), path: '/app/admin/workspaces' },
    { title: t('nav.adminBilling'), description: t('admin.guide.billing'), path: '/app/admin/billing' },
    { title: t('admin.dashboard.failed'), description: t('admin.guide.failed'), path: '/app/admin/billing?chip=failed' },
    { title: t('admin.dashboard.taxReview'), description: t('admin.guide.review'), path: '/app/admin/billing?f_taxReview=true' },
    { title: t('nav.adminIntegrations'), description: t('admin.guide.integrations'), path: '/app/admin/integrations' },
    { title: t('nav.jobs'), description: t('admin.guide.jobs'), path: '/app/admin/jobs' },
  ].filter(topic => allowed(topic.path));

  return (
    <div className="space-y-6">
      <PageHeader title={t('admin.guide.title')} />
      <div className="divide-y border-y">
        {(Object.keys(STAFF_PATHS) as StaffPath[]).map(group => {
          const links = staffSteps(group, allowed);
          if (!links.length) return null;
          return (
            <section key={group} className="grid gap-x-6 gap-y-1 py-4 lg:grid-cols-[14rem_1fr]">
              <h2 className="font-semibold">{t(`admin.staff.groups.${group}`)}</h2>
              <div>
                <p className="max-w-prose text-sm leading-6 text-foreground/80">{t(`admin.staff.guide.${group}`)}</p>
                <div className="flex flex-wrap gap-x-5">
                  {links.map(({ href, label }) => (
                    <Link key={href} to={href} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary-text hover:underline">
                      {t(label)} <ArrowRight className="size-4 shrink-0" aria-hidden />
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          );
        })}
      </div>
      {topics.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer font-semibold">{t('admin.staff.details')}</summary>
          {topics.map(({ title, path, description }) => (
            <section key={path} className="border-t py-2">
              <Link to={path} className="inline-flex min-h-11 items-center font-medium text-primary-text hover:underline">{title}</Link>
              <p className="max-w-prose text-sm leading-6 text-foreground/80">{description}</p>
            </section>
          ))}
        </details>
      )}
    </div>
  );
}
