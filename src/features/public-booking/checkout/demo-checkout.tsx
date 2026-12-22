import { useRef, type Dispatch, type SetStateAction } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { useBooking } from '@/features/public-booking/booking/booking-context';
import { getProblemMessage } from '@/lib/api-errors';
import { buildOrgBookingPath } from '@/lib/booking-url';
import { completeChildrenAges, resizeChildrenAges } from '@/lib/tourist-tax';
import { useCreateDirectBooking } from '@/queries/use-public-booking';
import type { PublicOrgDto } from '@/types';
import { buildBookingPayload, EMPTY_DETAILS, type CheckoutDraft } from './checkout-model';
import { CoastalCover } from '../coastal-cover';
import { formatStayWithYear, guestsSummary } from '@/features/public-site/stay/stay-format';
import { siteLocale } from '@/lib/site-language';
import { StepStay } from './step-stay';

export function DemoCheckout({ org, draft, onDraft }: {
  org: PublicOrgDto;
  draft: CheckoutDraft;
  onDraft: Dispatch<SetStateAction<CheckoutDraft>>;
}) {
  const { t, i18n } = useTranslation();
  const title = useRef<HTMLHeadingElement>(null);
  const lock = useRef(false);
  const { property, stay, quote, orgSlug } = useBooking();
  const create = useCreateDirectBooking();
  const cache = useQueryClient();
  const ages = resizeChildrenAges(draft.childrenAges, stay.children);
  const patch = (change: Partial<CheckoutDraft>) => onDraft(current => ({ ...current, ...change }));
  const submit = () => {
    if (lock.current || quote.status !== 'ready' || !draft.consent || !stay.checkIn || !stay.checkOut) return;
    lock.current = true;
    create.mutate(buildBookingPayload({
      propertyId: property.id,
      checkIn: stay.checkIn,
      checkOut: stay.checkOut,
      adults: stay.adults,
      children: stay.children,
      pets: stay.pets,
      childrenAges: completeChildrenAges(ages),
      draft: { ...draft, mode: 'request', details: { ...EMPTY_DETAILS, firstName: 'Ospite', lastName: 'Demo', country: 'IT', email: 'ospite@example.com' } },
      softOptInNoticeVersion: org.softOptInNoticeVersion,
    }), {
      onError: () => { lock.current = false; },
      onSuccess: () => {
        void cache.invalidateQueries({ predicate: q => String(q.queryKey[0]).startsWith('public-'), refetchType: 'none' });
      },
    });
  };

  const photo = property.photoUrls?.[0];
  if (create.isSuccess) {
    return (
      <section role="status" className="coast-success">
        <CoastalCover enabled photo={photo}>
          <p>{property.city}</p>
          <h1>{property.name}</h1>
        </CoastalCover>
        <div className="coast-receipt">
          <CheckCircle2 aria-hidden className="mx-auto size-14 text-[var(--cz-public-primary)]" />
          <h2>{t('siteHome.demo.success')}</h2>
          <strong>{formatStayWithYear(stay.checkIn, stay.checkOut, siteLocale(i18n.language), 'long')}</strong>
          <span>{guestsSummary(t, stay.adults, stay.children, stay.pets)}</span>
          <p>{t('siteHome.demo.saved')}</p>
          <Link className="public-site-cta inline-flex px-6 py-3" to={buildOrgBookingPath(orgSlug)}>
            {t('publicBooking.backToOrg', { orgName: org.displayName })}
          </Link>
        </div>
      </section>
    );
  }

  return (
    <>
      <CoastalCover enabled photo={photo}>
        <p>{t('siteHome.demo.title')}</p>
        <div className="coast-title">{property.name}</div>
      </CoastalCover>
      <div className="co mx-auto max-w-6xl" data-checkout="" data-step="1">
        <StepStay titleRef={title} ages={ages} draft={draft} onDraft={patch} onNext={submit}
          demo={{
            consent: draft.consent, busy: create.isPending, onConsent: consent => patch({ consent }),
            error: create.isError ? getProblemMessage(create.error, t) ?? t('publicBooking.checkoutError') : undefined,
          }}
        />
      </div>
    </>
  );
}
