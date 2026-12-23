import { ChevronRight, QrCode, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/layout/page-header';
import { PanelSection } from '@/components/shared/panel-section';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { HostInviteForm } from '@/features/invites/host-invite-form';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { AdminInvitesList } from './components/admin-invites-list';

const QR_PATH = '/app/admin/invite-qr';

export function AdminInvitesPage() {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  return (
    <div className="space-y-6" data-testid="admin-invites-page">
      <PageHeader
        title={t('admin.invites.title')}
        description={t('admin.staffInvite.description')}
        action={isPhone ? undefined : <Button asChild variant="outline"><Link to={QR_PATH}><QrCode className="size-4" aria-hidden="true" />{t('admin.invites.qrLink')}</Link></Button>}
      />
      <Alert variant="info" icon={ShieldCheck}>{t('admin.staffInvite.hint')}</Alert>
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,7fr)]">
        <HostInviteForm scope="admin" />
        {isPhone ? <AdminInvitesList /> : <PanelSection title={t('admin.staffInvite.listTitle')}><AdminInvitesList /></PanelSection>}
      </div>
      {isPhone ? (
        <Link to={QR_PATH} className="flex min-h-14 items-center gap-3 rounded-lg border bg-card px-4 py-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <QrCode className="size-5 shrink-0 text-primary-text" aria-hidden="true" />
          <span className="min-w-0 flex-1">{t('admin.staffInvite.qrPage')}</span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}
