import type { TFunction } from 'i18next';
import { formatStayDate } from '@/lib/stay-dates';
import type { Booking, BookingCancellationTerms } from '@/types';

export function cancellationTermsText(terms: BookingCancellationTerms, t: TFunction, language: string): string {
  const day = (value: string) => formatStayDate(value, language, { day: 'numeric', month: 'short' });
  const text = terms.status === 'FullRefund'
    ? terms.fullRefundUntil ? t('booking.detailPage.cancellation.fullUntil', { date: day(terms.fullRefundUntil) }) : t('booking.detailPage.cancellation.full')
    : terms.status === 'PartialRefund'
      ? terms.partialRefundUntil
        ? t('booking.detailPage.cancellation.partialUntil', { percent: terms.partialRefundPercent ?? 0, date: day(terms.partialRefundUntil) })
        : t('booking.detailPage.cancellation.partial', { percent: terms.partialRefundPercent ?? 0 })
      : terms.noRefundFrom ? t('booking.detailPage.cancellation.noneFrom', { date: day(terms.noRefundFrom) }) : t('booking.detailPage.cancellation.none');
  return terms.channelTermsApply ? `${text} · ${t('booking.detailPage.cancellation.channelTerms')}` : text;
}

export function guestLanguageText(guestLanguage: NonNullable<Booking['guestLanguage']>, t: TFunction, language: string): string | null {
  let name: string | undefined;
  try {
    name = new Intl.DisplayNames([language], { type: 'language' }).of(guestLanguage.language);
  } catch {
    // A code the browser does not know is not shown rather than shown raw.
  }
  if (!name) return null;
  return t(guestLanguage.source === 'CheckIn' ? 'booking.detailPage.guestLanguage.speaks' : 'booking.detailPage.guestLanguage.likely', { language: name });
}
