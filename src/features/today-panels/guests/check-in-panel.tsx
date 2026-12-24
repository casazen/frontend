import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { checkInWizardApi } from '@/api/checkin-wizard.api';
import { stayJourneyApi } from '@/api/stay-journey.api';
import { getProblemCode } from '@/lib/api-errors';
import type { AlloggiatiGuestSummaryDto } from '@/types/alloggiati.types';
import { guestNameOf, isGuestComplete } from '../guest-rows';
import { usePanel, type PanelAction } from '../panel-context';
import { PanelNote } from '../panel-parts';
import { StayGuestsPanel } from '../stay-guests-panel';

const REMINDER_ERRORS: Readonly<Record<string, string>> = {
  checkin_reminder_too_soon: 'stayJourney.panel.checkin.tooSoon',
  checkin_already_completed: 'stayJourney.panel.checkin.completed',
};

export default function CheckInPanel() {
  const { t } = useTranslation();
  const { item } = usePanel();
  const bookingId = item.bookingId ?? '';

  const nameOf = (summary?: AlloggiatiGuestSummaryDto) => item.stay?.guestName ?? (summary?.guests[0] ? guestNameOf(summary.guests[0]) : '');
  const missing = (summary: AlloggiatiGuestSummaryDto) => {
    const total = Math.max(summary.declaredGuests, summary.guests.length);
    const incomplete = summary.guests.filter((row) => !isGuestComplete(row));
    const done = summary.guests.length - incomplete.length;
    const only = done === total - 1 ? incomplete[0] : undefined;
    return only && guestNameOf(only) ? t('panels.guests.checkIn.onlyOne', { done, total, name: guestNameOf(only) }) : t('panels.guests.checkIn.some', { done, total });
  };

  const confirm = async () => {
    const { octorate } = await checkInWizardApi.confirm(bookingId);
    const refused = octorate.state === 'Failed' || octorate.state === 'PartlyFailed';
    return { title: t('panels.guests.checkIn.done', { name: nameOf() }), body: refused ? t('panels.guests.checkIn.channelManagerFailed') : undefined };
  };
  const remind = (action: PanelAction, name: string) => void action.run(async () => {
    await stayJourneyApi.remindCheckIn(bookingId);
    return { title: t('panels.guests.checkIn.reminded', { name }), body: t('panels.guests.checkIn.remindedBody') };
  }, {
    key: 'remind',
    message: (error) => {
      const known = isAxiosError(error) ? REMINDER_ERRORS[getProblemCode(error.response?.data) ?? ''] : undefined;
      return known ? t(known) : undefined;
    },
    fallback: t('stayJourney.panel.checkin.failed'),
  });

  return (
    <StayGuestsPanel bookingId={bookingId} submitLabel={t('panels.guests.checkIn.submit')} afterSave={confirm}
      intro={(summary) => <PanelNote testId="check-in-state">{missing(summary)}</PanelNote>}
      others={(action, summary) => [{ label: t('panels.guests.checkIn.remind', { name: nameOf(summary).split(' ')[0] }), onClick: () => remind(action, nameOf(summary)), key: 'remind' }]} />
  );
}
