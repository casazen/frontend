import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { Settings } from 'lucide-react';
import { ApiClient } from '@/api/client';
import { NoticeBar } from '@/components/shared/notice-bar';
import type { Booking } from '@/types';
import { GuestPortalLinkCard } from './guest-portal-link-card';
import { GuestStayChangePanel } from './guest-stay-change-panel';
import { HostExtraDialog } from './host-extra-dialog';
import { emptyHostExtra, HOST_EXTRAS_KEY, type Extra } from './host-extra-model';
import { HouseExtrasCard } from './house-extras-card';
import { StayOrdersCard } from './stay-orders-card';

export function BookingGuestPortalPanel({ booking, canManage, canConfigure, onStayChanged }: {
  booking: Pick<Booking, 'id' | 'propertyId' | 'status' | 'checkInDate' | 'checkOutDate' | 'currency'>;
  canManage: boolean;
  canConfigure: boolean;
  onStayChanged: () => void;
}) {
  const { t } = useTranslation();
  const catalogPath = `/properties/${booking.propertyId}/guest-host-extras`;
  const catalog = useQuery({ queryKey: [HOST_EXTRAS_KEY, booking.propertyId], enabled: canManage, queryFn: () => ApiClient.get<Extra[]>(catalogPath) });
  const [draft, setDraft] = useState<Extra>();
  const settings = canConfigure ? `/app/short-rent/settings/guest-portal?propertyId=${encodeURIComponent(booking.propertyId)}` : null;
  return (
    <div className="@container min-w-0">
      <div className="grid min-w-0 items-start gap-5 @4xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,1fr)]">
        <div className="@container min-w-0 space-y-5">
          <GuestPortalLinkCard bookingId={booking.id} />
          <GuestStayChangePanel booking={booking} onApproved={onStayChanged} />
          {canManage && <StayOrdersCard booking={booking} onNewExtra={() => setDraft(emptyHostExtra)} manageHref={settings} />}
        </div>
        <div className="min-w-0 space-y-5">
          {canManage && <HouseExtrasCard catalog={catalog} currency={booking.currency} manageHref={settings} onEdit={setDraft} />}
          <div data-testid="booking-portal-configure">
            <NoticeBar tone="neutral" icon={Settings} className="text-[0.8125rem] max-md:border-dashed max-md:bg-transparent" actions={settings && (
              <Link to={settings} className="inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold text-primary-text hover:underline"><Settings aria-hidden="true" className="size-4" />{t('bookingWorkspace.portal.configure')}</Link>
            )}>
              <Trans i18nKey="bookingWorkspace.portal.configureHint" components={{ b: <b className="font-semibold" /> }} />
            </NoticeBar>
          </div>
        </div>
      </div>
      {draft && <HostExtraDialog item={catalog.data?.find((extra) => extra.id === draft.id) ?? draft} catalogPath={catalogPath} onClose={() => setDraft(undefined)} refresh={catalog.refetch} />}
    </div>
  );
}
