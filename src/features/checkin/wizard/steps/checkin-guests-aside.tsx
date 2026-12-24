import { useFormContext, useWatch } from 'react-hook-form';
import { IdCard } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { InfoCard } from '@/components/shared/calm';
import { StatusPill } from '@/components/shared/status/status-pill';
import { ageOn } from '@/features/bookings/lib/booking-guests';
import { documentLevelsOf } from '@/features/checkin/schemas/checkin.schema';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import type { CheckInWizardState } from '@/types/checkin-wizard.types';
import { swissRulesOfState, type CheckInWizardValues } from '../lib/checkin-wizard-model';
import { GuestInitials } from './guest-initials';

/** The people of the stay as they are filled in so far, and whose document is still to complete. */
export function CheckInGuestsAside({ state }: { state: CheckInWizardState }) {
  const { t } = useTranslation();
  const { control } = useFormContext<CheckInWizardValues>();
  const guests = useWatch({ control, name: 'guests' });
  const phone = useMediaQuery(PHONE_QUERY);
  if (phone) return null;
  const levels = documentLevelsOf(guests, swissRulesOfState(state));

  return (
    <InfoCard divided title={t('checkin.wizard.aside.title')} data-testid="checkin-wizard-people">
      <ul role="list" className="-my-3.5 divide-y divide-border">
        {guests.map((guest, index) => {
          const name = `${guest.firstName} ${guest.lastName}`.trim() || t('checkin.guestHeading', { index: index + 1 });
          const needsDocument = levels[index] !== null;
          const hasDocument = guest.documentNumber.trim() !== '' || Boolean(guest.documentNumberOnFile);
          const age = guest.dateOfBirth ? ageOn(guest.dateOfBirth, state.booking.checkIn) : null;
          const minor = age !== null && age >= 0 && age < 18;
          const complete = !needsDocument && state.guests.some((saved) => saved.position === index && saved.saved) && !state.issues.some((issue) => issue.position === index && issue.blocking);
          return (
            <li key={index} className="flex min-w-0 items-center gap-3 py-3">
              <GuestInitials name={name} />
              <div className="min-w-0 text-sm">
                <p className="font-semibold wrap-break-word">{name}</p>
                <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[13px] text-muted-foreground">
                  <span>{[t(`checkin.guestKind.${guest.type}`), minor ? t('checkin.wizard.aside.age', { count: age }) : complete ? t('checkin.wizard.aside.complete') : null].filter(Boolean).join(' · ')}</span>
                  {needsDocument ? (
                    <StatusPill tone={hasDocument ? 'success' : 'warning'} icon={IdCard}>
                      {t(hasDocument ? 'checkin.wizard.aside.documentReady' : 'checkin.wizard.aside.documentMissing')}
                    </StatusPill>
                  ) : null}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </InfoCard>
  );
}
