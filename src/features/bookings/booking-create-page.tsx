import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { WizardShell, type WizardStep } from '@/components/shared/wizard/wizard-shell';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { fetchHostBookingQuote, fetchStayAvailability, useCreateManualBooking, usePaymentLinkAccountReady } from '@/queries/use-bookings';
import { NewBookingAside } from './components/new-booking-aside';
import { NewBookingDone } from './components/new-booking-done';
import { PaymentStep } from './components/new-booking-payment-step';
import { GuestStep, PriceStep, StayStep, SummaryStep } from './components/new-booking-steps';
import {
  NEW_BOOKING_DRAFT_EXCLUDE,
  NEW_BOOKING_DRAFT_ID,
  NEW_BOOKING_DRAFT_VERSION,
  NEW_BOOKING_STEP,
  activeLink,
  agreedTotal,
  channelManagerBlockedMessage,
  channelManagerConflict,
  channelManagerOf,
  checkedStayOf,
  emptyNewBooking,
  guestStepSchema,
  paymentLinkBlockOf,
  paymentStepSchemaFor,
  portalName,
  priceStepSchema,
  stayStepSchema,
  toAvailabilityParams,
  toManualBookingDto,
  toQuotePayload,
  type CheckedStay,
  type NewBookingResult,
  type NewBookingValues,
} from './lib/new-booking-model';

import { messageHubApi } from '@/api/message-hub.api';
import { Button } from '@/components/ui/button';
import { messageThreadPath } from '@/lib/message-hub-routes';
import { invalidateMessageHubLists, MESSAGE_HUB_QUERY } from '@/queries/use-message-hub';

interface ChatLead {
  threadKey: string;
  name: string;
  phone: string;
}

const BOOKINGS_PATH = '/app/short-rent/bookings';

/**
 * The five steps (stay, guest, price, payment, summary) and the result, on the wizard kit (NF-74). The booking is created Confirmed with the source "Manual"
 * (PC-01) with only the name and the email of the guest (SR-06a), or completes the reservation a portal sent as a block of its calendar: the API prices it and
 * answers 409 when the dates overlap another booking or a calendar block, and the message stays above the buttons until the next try. For a property connected
 * to the channel manager the dates are asked there too, and the booking is created there once CasaZen has it (the result tells how that went).
 */
function NewBookingWizard({ propertyId, lead }: { propertyId?: string; lead?: ChatLead }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const createBooking = useCreateManualBooking();
  const { hasPermission } = useWorkspace();
  const channels = useCommercialModule('channels');
  const directBooking = useCommercialModule('direct-booking');
  const connectorOn = useFeatureFlags().flags.octorateConnector && channels;
  const [defaults] = useState(() => {
    const initial = emptyNewBooking(propertyId);
    if (lead) initial.guest = { name: lead.name.startsWith('•••') || lead.name === lead.phone ? '' : lead.name, phone: lead.phone, email: '' };
    return initial;
  });
  const linkBooking = useMutation({
    mutationFn: ({ threadKey, id }: { threadKey: string; id: string }) => messageHubApi.setWhatsAppLink(threadKey, 'Booking', id, true),
    onSuccess: (_, { threadKey }) => {
      invalidateMessageHubLists(queryClient);
      void queryClient.invalidateQueries({ queryKey: [MESSAGE_HUB_QUERY, 'whatsapp-context', threadKey] });
    },
  });
  // A step that is left with something the API needs and no field can show: the wizard says it above the buttons.
  const [problem, setProblem] = useState<string | null>(null);
  const [agesMissing, setAgesMissing] = useState(false);
  const [checkedStay, setCheckedStay] = useState<CheckedStay | null>(null);

  // The payment link needs `payment.write` (the API answers 403 otherwise) and a Stripe account ready. The account is read only for who may read payments: a
  // read they may not make would send them to the page of no access. While it is not known the link is offered, and the API, which checks before it writes anything,
  // has the last word.
  const canWritePayments = hasPermission('short-rent', 'payment.write');
  const accountReady = usePaymentLinkAccountReady(directBooking && canWritePayments && hasPermission('short-rent', 'payment.read'));

  const checkStay = async (values: NewBookingValues) => {
    setProblem(null);
    setAgesMissing(false);
    const payload = toQuotePayload(values);
    if (!payload) return;
    const quote = await fetchHostBookingQuote(queryClient, payload).catch((error: unknown) => {
      setProblem(t('booking.form.price.loadError'));
      throw error;
    });
    if ((quote.touristTax.ageRulesApply || quote.childAgesMatter) && values.minors > 0 && !payload.childrenAges) {
      setAgesMissing(true);
      setProblem(t('booking.form.childrenAgesMissing'));
      throw new Error('The age of each minor is needed for the tourist tax');
    }

    const params = toAvailabilityParams(values);
    const availability = params ? await fetchStayAvailability(queryClient, params).catch(() => null) : null;
    if (availability) setCheckedStay(checkedStayOf(values, availability));
    if (availability?.state === 'occupied' || availability?.state === 'invalid') {
      const channelManager = availability.state === 'occupied' ? channelManagerConflict(availability) : undefined;
      setProblem(channelManager ? channelManagerBlockedMessage(channelManager, t) : t('booking.create.availability.blocked'));
      throw new Error('The dates are not free');
    }
    if (availability?.state === 'linkableBlock' && activeLink(values)?.blockId !== availability.linkableBlockId) {
      setProblem(t('booking.create.availability.linkRequired', { portal: portalName(availability.conflicts[0]?.channel, t) }));
      throw new Error('The dates are a reservation of a portal: link it first');
    }
  };

  const create = async (values: NewBookingValues): Promise<NewBookingResult> => {
    setProblem(null);
    const booking = await createBooking.mutateAsync(toManualBookingDto(values));
    // Once created, only the link can be retried, never the booking.
    if (lead) await linkBooking.mutateAsync({ threadKey: lead.threadKey, id: booking.id }).catch(() => undefined);
    return { booking, channelManager: channelManagerOf(checkedStay, values) };
  };

  const stepsFor = (values: NewBookingValues): WizardStep<NewBookingValues>[] => {
    const linkBlock = !directBooking ? 'module' : paymentLinkBlockOf({ canWritePayments, accountReady, agreed: agreedTotal(values) });
    return [
      {
        id: NEW_BOOKING_STEP.stay,
        label: t('booking.create.steps.stay.label'),
        title: t('booking.create.steps.stay.title'),
        purpose: t('booking.create.steps.stay.purpose'),
        schema: stayStepSchema,
        beforeNext: checkStay,
        render: () => <StayStep agesMissing={agesMissing} onAgesChange={() => setAgesMissing(false)} />,
      },
      {
        id: NEW_BOOKING_STEP.guest,
        label: t('booking.create.steps.guest.label'),
        title: t('booking.create.steps.guest.title'),
        purpose: t('booking.create.steps.guest.purpose'),
        schema: guestStepSchema,
        render: () => <GuestStep />,
      },
      {
        id: NEW_BOOKING_STEP.price,
        label: t('booking.create.steps.price.label'),
        title: t('booking.create.steps.price.title'),
        purpose: t('booking.create.steps.price.purpose'),
        schema: priceStepSchema,
        render: () => <PriceStep />,
      },
      ...(activeLink(values)
        ? []
        : [
            {
              id: NEW_BOOKING_STEP.payment,
              label: t('booking.create.steps.payment.label'),
              title: t('booking.create.steps.payment.title'),
              purpose: t('booking.create.steps.payment.purpose'),
              schema: paymentStepSchemaFor(linkBlock),
              render: () => <PaymentStep linkBlock={linkBlock} />,
            },
          ]),
      {
        id: NEW_BOOKING_STEP.summary,
        label: t('booking.create.steps.summary.label'),
        title: t('booking.create.steps.summary.title'),
        purpose: t('booking.create.steps.summary.purpose'),
        render: () => <SummaryStep channelManager={channelManagerOf(checkedStay, values)} connectorOn={connectorOn} />,
      },
    ];
  };

  return (
    <WizardShell<NewBookingValues, NewBookingResult>
      id={NEW_BOOKING_DRAFT_ID}
      look="guided"
      aside={() => <NewBookingAside draftKept={!lead} />}
      steps={stepsFor(defaults)}
      stepsFor={stepsFor}
      defaultValues={defaults}
      finishLabel={t('booking.create.finish')}
      finishFailedMessage={problem ?? t('toast.bookingCreateFailed')}
      onFinish={create}
      // A property in the address is the one the host came from: a draft for another property gives way to it.
      draft={lead ? false : {
        exclude: NEW_BOOKING_DRAFT_EXCLUDE,
        version: NEW_BOOKING_DRAFT_VERSION,
        accept: (saved) => !propertyId || saved.values.propertyId === propertyId,
      }}
      onExit={() => navigate(propertyId ? `/app/short-rent/properties/${encodeURIComponent(propertyId)}` : BOOKINGS_PATH)}
      renderDone={({ result, values }) =>
        result ? <>
          {lead && <div className="mb-4 space-y-2">
            {linkBooking.isError && <div role="alert"><p>{t('messages.whatsApp.context.linkFailure')}</p>
              <Button type="button" variant="outline" onClick={() => linkBooking.mutate({ threadKey: lead.threadKey, id: result.booking.id })}>{t('messages.whatsApp.context.linkBooking')}</Button>
            </div>}
            <Link className="underline" to={messageThreadPath(lead.threadKey)}>{t('messages.whatsApp.context.returnChat')}</Link>
          </div>}
          <NewBookingDone result={result} values={values} />
        </> : <Navigate to={BOOKINGS_PATH} replace />
      }
      testIds={{
        root: 'booking-wizard',
        back: 'booking-wizard-back',
        next: 'booking-wizard-next',
        finish: 'booking-create-button',
        finishError: 'booking-submit-error',
      }}
    />
  );
}

/**
 * Nuova prenotazione (SR-06): a booking taken by phone or in person, in five short steps (stay, guest, price, payment, summary) and a result that says what
 * happened to each part of it, on the wizard kit. The page header has no primary action of its own: the wizard has the one main button.
 */
function BookingFromChat({ threadKey, propertyId }: { threadKey: string; propertyId?: string }) {
  const { t } = useTranslation();
  const context = useQuery({
    queryKey: [MESSAGE_HUB_QUERY, 'booking-lead', threadKey],
    queryFn: ({ signal }) => messageHubApi.whatsAppContext(threadKey, '', signal),
    gcTime: 0,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  });
  // Keep the wizard mounted when the new booking causes a background refresh.
  if (context.isPending) return <p role="status">{t('messages.thread.loading')}</p>;
  if (!context.data) return <div role="alert"><p>{t('messages.whatsApp.context.loadError')}</p>
    <Button variant="outline" onClick={() => void context.refetch()}>{t('messages.whatsApp.context.retry')}</Button></div>;
  const lead = context.data.linked.find(item => item.kind === 'Lead');
  if (!lead || !context.data.leadPhone) return <div><p>{t('messages.whatsApp.context.leadMissing')}</p>
    <Link className="underline" to={messageThreadPath(threadKey)}>{t('messages.whatsApp.context.returnChat')}</Link></div>;
  return <NewBookingWizard propertyId={propertyId} lead={{ threadKey, name: lead.name, phone: context.data.leadPhone }} />;
}

export function BookingCreatePage() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const propertyId = searchParams.get('propertyId') ?? undefined;
  const chatId = searchParams.get('whatsAppChat');

  return (
    <AppShell>
      <div className="min-w-0 space-y-5" data-testid="booking-create-page">
        <PageHeader title={t('booking.create.title')} description={t('booking.create.description')} crumbs="auto" />
        <div>
          {chatId ? <BookingFromChat key={chatId} propertyId={propertyId} threadKey={`wa:${chatId}`} /> : <NewBookingWizard propertyId={propertyId} />}
        </div>
      </div>
    </AppShell>
  );
}
