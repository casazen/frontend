import { createElement, useMemo } from 'react';
import { Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { defineList } from '@/components/shared/list-view/define-list';
import { GuestName } from './components/guest-name';
import { GUEST_DRAWER_KIND, guestPagePath } from './lib/guest-panel';
import { formatDate } from '@/lib/utils';
import type { GuestSummary } from '@/types';

const guestPath = (guest: GuestSummary) => guestPagePath(guest.id);
const fullName = (guest: GuestSummary) => `${guest.firstName} ${guest.lastName}`.trim();

/**
 * The list of guests (the pilot of the unified list) in the words of the person. A server pages it and searches it
 * (`POST /api/guests/search`, with the search, page and pageSize in the body), so the list is used in `server` mode and has no
 * column to sort by (sorting the 20 rows of a page would sort a fragment).
 *
 * The columns of the design (docs, section 8) are guest, last stay, stays, documents and marketing. The summary the API gives
 * for the list (`GuestSummaryDto`) holds the name, e-mail, phone, city, country and the day the guest was created, and on
 * purpose "never documents or consent data": there is no last stay, no count of stays, no documents and no marketing consent
 * to show, and none of them is made up. They come, as columns, the day the API sends them (a last stay and a count of stays
 * from the bookings, documents from the check-in, consent from the GDPR record); the list is ready for them: a column more
 * here, a `chip` for "in casa ora" or "con consenso".
 *
 * With `panel` a row opens the guest in the panel over the list (`?detail=guest:<id>`); the page of the guest stays its direct address.
 */
export function useGuestsList({ panel = false }: { panel?: boolean } = {}) {
  const { t } = useTranslation();

  return useMemo(
    () =>
      defineList<GuestSummary>({
        key: 'guests',
        title: t('guests.title'),
        rowKey: (guest) => guest.id,
        rowLabel: fullName,
        columns: [
          { id: 'name', label: t('guests.anagrafica'), default: true, always: true, rowHeader: true, priority: 1, render: (guest) => createElement(GuestName, { guest }), csv: fullName },
          { id: 'email', label: t('guests.email'), default: true, priority: 2, render: (guest) => guest.email },
          { id: 'city', label: t('guests.city'), default: true, priority: 3, render: (guest) => guest.city || '—', csv: (guest) => guest.city },
          { id: 'createdAt', label: t('guests.createdAt'), default: true, priority: 4, render: (guest) => formatDate(guest.createdAt) },
          { id: 'phone', label: t('guests.phone'), render: (guest) => guest.phoneNumber || '—', csv: (guest) => guest.phoneNumber },
          { id: 'country', label: t('guests.country'), render: (guest) => guest.country || '—', csv: (guest) => guest.country },
        ],
        search: { label: t('guests.search'), placeholder: t('guests.search') },
        card: (guest, columns) => ({
          title: createElement('span', { className: 'flex flex-wrap items-baseline gap-x-3 gap-y-1' },
            createElement('span', { className: 'min-w-0' }, fullName(guest)),
            columns.filter(({ id }) => id !== 'name').map((column) =>
              createElement('span', {
                key: column.id,
                className: 'min-w-0 text-sm font-normal text-muted-foreground [overflow-wrap:anywhere]',
              },
              createElement('span', { className: column.id === 'createdAt' ? 'text-xs' : 'sr-only' }, column.label, ' '),
              column.render(guest, { open: (children) => children })),
            )),
        }),
        rowHref: guestPath,
        ...(panel ? { detail: { drawerKind: GUEST_DRAWER_KIND } } : {}),
        bulk: ['export'],
        cardsUntil: 'xl',
        csv: { fileName: 'ospiti' },
        empty: { icon: Users, title: t('guests.emptyTitle'), description: t('guests.empty') },
        noResults: { title: t('guests.noResults') },
      }),
    [t, panel],
  );
}
