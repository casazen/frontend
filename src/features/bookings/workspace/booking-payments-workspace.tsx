import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarClock, ShieldCheck, type LucideIcon } from 'lucide-react';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import type { Booking } from '@/types';
import type { BookingMoney } from '@/types/booking-workspace.types';
import { BookingFiscalDocuments } from '../components/booking-fiscal-documents';
import { useFiscalDocumentsOn } from '../lib/fiscal-documents-on';
import { BalancePanel } from './payments/balance-panel';
import { ChargesPanel } from './payments/charges-panel';
import { CollectionsPanel } from './payments/collections-panel';
import { CommissionPanel } from './payments/commission-panel';
import type { GuestDue } from './payments/guest-dues';
import { OwnerNetPanel } from './payments/owner-net-panel';
import { PaymentLinkPanel } from './payments/payment-link-panel';
import { SdiPanel } from './payments/sdi-panel';

interface Props {
  booking: Booking;
  money: BookingMoney;
  dues: readonly GuestDue[];
  onRecordPayment?: () => void;
  taxDetails?: ReactNode;
}

const COLUMN = 'min-w-0 space-y-5';
const TITLE = 'scroll-mt-20 font-display text-[1.375rem] font-medium text-[var(--ink-800)] outline-none';

/** Two questions, one per column: what is owed and to whom, and what already came in. «Da incassare» is one term, Totale − Incassato. */
export function BookingPaymentsWorkspace({ booking, money, dues, onRecordPayment, taxDetails }: Props) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const { hasPermission } = useWorkspace();
  const documentsOn = useFiscalDocumentsOn();
  const jumps = [
    { id: 'booking-owed', label: t('bookingWorkspace.jump.owed') },
    { id: 'booking-collected', label: t('bookingWorkspace.payments.collected') },
    { id: 'booking-link', label: t('bookingWorkspace.jump.link') },
    ...(flags.bookingDeposits ? [{ id: 'booking-deposit', label: t('bookingWorkspace.jump.deposit') }] : []),
    ...(flags.bookingDueDates ? [{ id: 'booking-due-dates', label: t('bookingWorkspace.payments.dueDates') }] : []),
    ...(documentsOn ? [{ id: 'booking-documents', label: t('bookingWorkspace.jump.documents') }] : []),
  ];

  return (
    <div className="min-w-0 space-y-5" data-testid="booking-payments-workspace" data-guide="payment">
      <nav aria-label={t('bookingWorkspace.jump.label')} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] md:hidden">
        {jumps.map((jump) => (
          <button key={jump.id} type="button" onClick={() => jumpTo(jump.id)}
            className="min-h-11 shrink-0 rounded-full border bg-card px-4 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {jump.label}
          </button>
        ))}
      </nav>
      <div className="grid min-w-0 items-start gap-x-6 gap-y-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <div className={COLUMN}>
          <h2 className={TITLE}>{t('bookingWorkspace.payments.owedTitle')}</h2>
          <ChargesPanel booking={booking} money={money} canWrite={hasPermission('short-rent', 'payment.write')} />
          <CommissionPanel booking={booking} money={money} />
          {flags.ownerBookingNet && <OwnerNetPanel booking={booking} />}
          {taxDetails}
        </div>
        <div className={COLUMN}>
          <h2 className={TITLE}>{t('bookingWorkspace.payments.collectedTitle')}</h2>
          <BalancePanel money={money} />
          <CollectionsPanel bookingId={booking.id} money={money} showDocuments={!documentsOn} onRecord={onRecordPayment} />
          <PaymentLinkPanel booking={booking} currency={money.currency} dues={dues} />
          {flags.bookingDeposits && <ClosedSection id="booking-deposit" icon={ShieldCheck} title={t('bookingWorkspace.payments.deposit')} state={t('bookingWorkspace.payments.noDeposit')} />}
          {flags.bookingDueDates && <ClosedSection id="booking-due-dates" icon={CalendarClock} title={t('bookingWorkspace.payments.dueDates')} state={t('bookingWorkspace.payments.noDueDates')} />}
          <SdiPanel bookingId={booking.id} />
        </div>
      </div>
      <div id="booking-documents" tabIndex={-1} className="scroll-mt-20 outline-none"><BookingFiscalDocuments booking={booking} /></div>
    </div>
  );
}

function jumpTo(id: string) {
  const target = document.getElementById(id);
  target?.scrollIntoView?.({ block: 'start' });
  target?.focus({ preventScroll: true });
}

/** Deposits and due dates are declared but switched off: when on, the section is shown closed, with no collection flow behind it yet. */
function ClosedSection({ id, icon: Icon, title, state }: { id: string; icon: LucideIcon; title: string; state: string }) {
  return (
    <section id={id} tabIndex={-1} className="flex min-h-16 scroll-mt-20 flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border bg-card px-4 py-3 text-sm outline-none sm:px-5">
      <span aria-hidden="true" className="cz-icon-tile shrink-0 bg-info-soft text-info-foreground [--cz-icon-size:1rem] [--cz-icon-tile-size:2rem]"><Icon strokeWidth={1.75} /></span>
      <h3 className="font-semibold">{title}</h3>
      <span className="text-muted-foreground">{state}</span>
    </section>
  );
}
