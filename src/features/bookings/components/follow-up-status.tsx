import type { ReactNode } from 'react';
import { CalendarDays, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useBookingCheckInSession } from '@/queries/use-checkin';
import { useCheckInWizardState } from '@/queries/use-checkin-wizard';
import { addDays, formatStayDate, romeDateOf, todayInRome } from '@/lib/stay-dates';
import { issueSentence } from '@/features/checkin/wizard/lib/issue-sentence';

export function FollowUpStatus({ bookingId, arrival, canReadWizard, children }: {
  bookingId: string; arrival: string; canReadWizard: boolean; children: ReactNode;
}) {
  const { t, i18n } = useTranslation();
  const { data: session } = useBookingCheckInSession(bookingId);
  const { data: wizard } = useCheckInWizardState(bookingId, canReadWizard);
  const issue = wizard?.issues?.find(i => i.blocking || i.code === 'guest_field_required' || i.code === 'guests_count_mismatch');
  const complete = !!session?.completedAt || session?.status === 'Completo' || session?.status === 'AlloggiatiInviato';
  const sent = session?.reminderSentAt && session.emailStatus === 'Sent' && session.sentAt;
  const next = addDays(arrival, -1);
  const day = (value: string) => formatStayDate(value, i18n.language, { day: 'numeric', month: 'short' });
  return <section className="space-y-6 rounded-2xl border border-primary/20 border-l-4 border-l-primary bg-card p-5 shadow-sm sm:p-7">
    <div className="flex gap-4"><UserRound className="size-12 shrink-0 rounded-full bg-primary/10 p-3 text-primary" />
      <div className="space-y-2"><span className="rounded-full bg-muted px-3 py-1 text-sm font-medium">{t(complete ? 'checkInFollowUp.done' : 'checkInFollowUp.progress')}</span>
        <h3 className="text-xl font-semibold">{issue && wizard ? issueSentence(issue, wizard, t) : t(complete ? 'checkInFollowUp.done' : 'checkInFollowUp.incomplete')}</h3>
        {session?.emailStatus === 'Failed' && <p className="text-destructive">{t('checkInFollowUp.failed')}</p>}
        {sent && <p className="flex items-center gap-2"><CalendarDays size={17}/>{t('checkInFollowUp.reminder', { date: day(romeDateOf(sent)) })}</p>}
        {!complete && todayInRome() <= next && (!sent || romeDateOf(sent) < next) && <p className="flex items-center gap-2 text-muted-foreground"><CalendarDays size={17}/>{t('checkInFollowUp.next', { date: day(next) })}</p>}
      </div>
    </div>{children}
  </section>;
}
