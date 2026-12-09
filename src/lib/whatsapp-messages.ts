import type { TFunction } from 'i18next';
import { formatStayDate } from '@/lib/stay-dates';

const STAY_DAY: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' };

interface StayOfGuest {
  firstName?: string | null;
  propertyName?: string | null;
  checkInDate: string;
  checkOutDate: string;
}

export function guestStayMessage(stay: StayOfGuest, language: string, t: TFunction): string {
  const name = stay.firstName?.trim() ?? '';
  const from = formatStayDate(stay.checkInDate, language, STAY_DAY);
  const to = formatStayDate(stay.checkOutDate, language, STAY_DAY);
  const property = stay.propertyName?.trim();
  const text = property ? t('whatsAppLink.guestStay', { name, property, from, to }) : t('whatsAppLink.guestStayNoProperty', { name, from, to });
  return withoutEmptyName(text);
}

export function greetingMessage(name: string | null | undefined, t: TFunction): string | undefined {
  const trimmed = name?.trim();
  return trimmed ? t('whatsAppLink.greeting', { name: trimmed }) : undefined;
}

function withoutEmptyName(text: string): string {
  return text.replace(/\s+,/g, ',');
}
