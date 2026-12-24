import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChartColumn } from 'lucide-react';
import { InfoCard } from '@/components/shared/calm';
import { StatusPill } from '@/components/shared/status/status-pill';
import { isAlloggiatiNotDue } from '@/features/alloggiati/alloggiati-status.utils';
import { IstatCoverageNotice } from '@/features/compliance/components/istat-coverage-notice';
import { useWorkspace } from '@/hooks/use-workspace';
import { COMPLIANCE_ACTION_TARGETS, complianceActionRoute } from '@/lib/compliance-routes';
import { useAlloggiatiStatus } from '@/queries/use-alloggiati';
import type { Booking } from '@/types';
import { stayDateOf } from '../lib/booking-price';

/** The ISTAT movement is told by month, not by stay: the card says which month this stay goes into, how the region wants it and where its proof is. */
export function BookingIstatCard({ booking }: { booking: Pick<Booking, 'id' | 'propertyId' | 'checkInDate'> }) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const status = useAlloggiatiStatus(booking.id).data;
  // ISTAT is owed in Italy only, and by a stay that took place: the same judgement as the communication to the police.
  if (!status || (status.guestNotification ?? 'Alloggiati') !== 'Alloggiati' || isAlloggiatiNotDue(status.status)) return null;

  const period = stayDateOf(booking.checkInDate).slice(0, 7);
  const [year, month] = period.split('-').map(Number);
  const monthName = new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString(i18n.language, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const proof = complianceActionRoute({ action: 'UploadIstatProof', propertyId: booking.propertyId, bookingId: null, period }, hasPermission);
  const canUpload = hasPermission('short-rent', COMPLIANCE_ACTION_TARGETS.UploadIstatProof.write);
  return (
    <InfoCard divided icon={ChartColumn} title={t('bookingWorkspace.istat.title')} data-testid="booking-istat-card"
      status={<StatusPill tone="neutral">{t('bookingWorkspace.istat.monthly')}</StatusPill>}>
      <p className="text-sm">{t('bookingWorkspace.istat.movement', { month: monthName })}</p>
      <IstatCoverageNotice propertyId={booking.propertyId} compact />
      {proof ? (
        <Link to={proof} className="inline-flex w-fit items-center text-sm font-medium text-primary-text underline underline-offset-2 hover:no-underline pointer-coarse:min-h-11" data-testid="booking-istat-proof">
          {t(canUpload ? 'istatCoverage.proof.action' : 'istatCoverage.proof.open', { month: monthName })}
        </Link>
      ) : null}
    </InfoCard>
  );
}
