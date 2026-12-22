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
import { StepStay } from './step-stay';

export function DemoCheckout({ org, draft, onDraft }: {
  org: PublicOrgDto;
  draft: CheckoutDraft;
  onDraft: Dispatch<SetStateAction<CheckoutDraft>>;
}) {
  const { t } = useTranslation();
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

  if (create.isSuccess) {
    return (
      <section role="status" className="mx-auto max-w-xl space-y-5 py-12 text-center">
        <CheckCircle2 aria-hidden className="mx-auto size-14 text-[var(--cz-public-primary)]" />
        <h1 className="public-display text-4xl">{t('siteHome.demo.success')}</h1>
        <strong>{property.name} · {stay.checkIn} – {stay.checkOut}</strong>
        <p>{t('siteHome.demo.saved')}</p>
        <Link className="public-site-cta inline-flex px-6 py-3" to={buildOrgBookingPath(orgSlug)}>
          {t('publicBooking.backToOrg', { orgName: org.displayName })}
        </Link>
      </section>
    );
  }

  return (
    <div className="co mx-auto max-w-6xl" data-checkout="" data-step="1">
      <StepStay titleRef={title} ages={ages} draft={draft} onDraft={patch} onNext={submit}
        demo={{
          consent: draft.consent, busy: create.isPending, onConsent: consent => patch({ consent }),
          error: create.isError ? getProblemMessage(create.error, t) ?? t('publicBooking.checkoutError') : undefined,
        }}
      />
    </div>
  );
}
