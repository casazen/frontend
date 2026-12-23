import { useState } from 'react';
import { QrCode } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { PanelSection } from '@/components/shared/panel-section';
import { StaffCard } from '@/components/shared/staff-card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { hostInviteUrl, sanitizeCampaign, supplierInviteUrl } from '@/lib/invite-links';
import { InviteQr } from './invite-qr';

/** The public codes, for a flyer or a stand: who scans one signs up alone. The personal invitation of an agency is in «Inviti». */
export function AdminInviteQrPage() {
  const { t } = useTranslation();
  const [campaign, setCampaign] = useState('');
  const { origin } = window.location;
  const codes = [
    { id: 'supplier', url: supplierInviteUrl(origin) },
    { id: 'host', url: hostInviteUrl(origin, campaign) },
  ];

  return (
    <div className="space-y-6" data-testid="admin-invite-qr-page">
      <PageHeader
        title={t('admin.inviteQr.title')}
        description={t('admin.inviteQr.description')}
        crumbs={[{ label: t('admin.invites.title'), to: '/app/admin/suppliers/invite' }, { label: t('admin.inviteQr.title') }]}
      />
      <PanelSection title={t('admin.inviteQr.campaignTitle')}>
        <div className="space-y-1.5">
          <Label htmlFor="invite-qr-campaign">{t('admin.inviteQr.campaign')}</Label>
          <Input id="invite-qr-campaign" className="max-w-105" maxLength={80} value={campaign} placeholder={t('admin.inviteQr.campaignPlaceholder')} aria-describedby="invite-qr-campaign-hint" onChange={(event) => setCampaign(event.target.value)} />
          <p id="invite-qr-campaign-hint" className="text-xs text-muted-foreground [overflow-wrap:anywhere]">
            {t('admin.inviteQr.campaignHint', { value: sanitizeCampaign(campaign) ? `utm_campaign=${sanitizeCampaign(campaign)}` : '—' })}
          </p>
        </div>
      </PanelSection>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        {codes.map(({ id, url }) => {
          const title = t(`admin.inviteQr.${id}.title`);
          const printSubtitle = t(`admin.inviteQr.${id}.printSubtitle`);
          return (
            <StaffCard key={id} icon={QrCode} title={title}>
              <p className="text-sm">{t(`admin.inviteQr.${id}.description`)}</p>
              <InviteQr testId={`qr-${id}`} title={title} printSubtitle={printSubtitle} url={url} addressShown>
                <p className="text-muted-foreground">{t('admin.inviteQr.printText', { text: printSubtitle })}</p>
              </InviteQr>
            </StaffCard>
          );
        })}
      </div>
    </div>
  );
}
