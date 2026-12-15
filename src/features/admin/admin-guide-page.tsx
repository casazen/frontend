import { ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/layout/page-header';
import { Card } from '@/components/ui/card';

export function AdminGuidePage() {
  const { t } = useTranslation();
  const topics = [
    { title: t('nav.users'), description: t('admin.guide.users'), path: '/app/admin/users' },
    { title: t('nav.adminWorkspaces'), description: t('admin.guide.workspaces'), path: '/app/admin/workspaces' },
    { title: t('nav.adminBilling'), description: t('admin.guide.billing'), path: '/app/admin/billing' },
    { title: t('admin.dashboard.failed'), description: t('admin.guide.failed'), path: '/app/admin/billing?chip=failed' },
    { title: t('admin.dashboard.taxReview'), description: t('admin.guide.review'), path: '/app/admin/billing?f_taxReview=true' },
    { title: t('nav.adminIntegrations'), description: t('admin.guide.integrations'), path: '/app/admin/integrations' },
    { title: t('nav.jobs'), description: t('admin.guide.jobs'), path: '/app/admin/jobs' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title={t('admin.guide.title')} />
      <div className="grid gap-4 lg:grid-cols-2">
        {topics.map(({ title, path, description }) => (
          <Card className="space-y-2 p-5" key={path}>
            <h2 className="font-semibold">
              <Link to={path} className="inline-flex min-h-11 items-center gap-2 rounded text-primary-text hover:underline focus-visible:ring-2 focus-visible:ring-ring">
                {title}<ArrowRight className="size-4 shrink-0" aria-hidden />
              </Link>
            </h2>
            <p className="max-w-prose text-sm leading-6 text-foreground/80">{description}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
