import { useBookingFlowSettings } from './use-booking-flow-settings';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useEffect, useRef, useState } from 'react';
import { isGuidedDemo } from '@/lib/guided-demo/session';
import { verificationPath } from '@/lib/arrival-routes';
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRightLeft, Bed, BedDouble, Building2, CalendarDays, ClipboardCheck, DoorOpen, ExternalLink, File, FileDown, Globe, HandCoins, History, Link2, Phone, MessageSquare, Pencil, Smartphone, Users, Wallet, XCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import type { PageHeaderMenuItem } from '@/components/layout/page-header-actions';
import { InfoCard, PlainSection } from '@/components/shared/calm';
import { DemoTourContact } from '@/components/shared/demo-tour-contact';
import { EmptyState } from '@/components/shared/empty-state';
import { ErrorState } from '@/components/shared/error-state';
import { Monogram } from '@/components/shared/monogram';
import { BookingAttendanceBadge } from './components/booking-attendance-badge';
import { WhatsAppButton } from '@/components/shared/whatsapp-button';
import { Button } from '@/components/ui/button';
import { messagesOfBookingPath } from '@/lib/message-hub-routes';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, type TabItem } from '@/components/ui/tabs';
import { useWorkspace } from '@/hooks/use-workspace';
import { cn } from '@/lib/utils';
import { getHttpStatus } from '@/lib/api-errors';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { OTA_STAY_SOURCES } from '@/types/booking.types';
import { BookingTaxDetails } from './components/booking-tax-details';
import { BookingTaxReminder } from './components/booking-tax-reminder';
import { useAlloggiatiStatus } from '@/queries/use-alloggiati';
import { useBookingCheckInSession } from '@/queries/use-checkin';
import { useBooking } from '@/queries/use-bookings';
import { useBookingThread } from '@/queries/use-booking-messages';
import { useGuestExtraRequests } from '@/queries/use-guest-extra-requests';
import { BookingGuestRequestsBanner } from '@/features/guest-requests/components/booking-guest-requests-banner';
import { BookingComplianceSection } from './booking-compliance-section';
import { GUIDE_PARAM, guideOf, withGuide } from '@/features/guided-path/guides';
import { BookingGuestNotificationCard } from './components/booking-guest-notification-card';
import { BookingGuestPortalPanel } from './components/booking-guest-portal-panel';
import { BookingHero } from './components/booking-hero';
import { ManualCheckInRelease } from './components/manual-checkin-release';
import { BookingIdentityStatus } from './components/booking-identity-status';
import { BookingMessagesSection } from './components/booking-messages-section';
import { BookingMessagesWorkspace } from './workspace/booking-messages-workspace';
import { BookingCommands } from './workspace/booking-commands';
import { BookingNextStep } from './components/booking-next-step';
import { BookingPaymentTab } from './components/booking-payment-tab';
import { BookingRoutines, BookingStayTab } from './components/booking-stay-tab';
import { BookingFlowError } from './components/booking-flow-error';
import { CancelBookingDialog } from './components/cancel-booking-dialog';
import { CheckInDialog } from './components/check-in-dialog';
import { CheckInLinkPanel } from './components/checkin-link-panel';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { ConfirmBookingDialog } from './components/confirm-booking-dialog';
import { DeclineBookingDialog } from './components/decline-booking-dialog';
import { OtaReviewNotice } from './components/ota-review-notice';
import { bookingNights, stayDateOf } from './lib/booking-price';
import { BOOKINGS_PATH } from './lib/booking-list-query';
import { bookingHasMessages } from './lib/booking-messages';
import { bookingOriginName } from './lib/ota-stay';
import { bookingCanCancel, bookingCanEdit, bookingCanOfferMove } from './lib/booking-change';
import { channelExtranetUrl } from './lib/channel-extranet';
import { bookingPanelOf, type BookingPanel } from './lib/booking-tabs';
import { canOpenCheckOut, canRegisterArrival, checkInWizardPath, isNoShow } from './lib/stay-actions';
import { workspaceTabOf, type WorkspaceTab } from './lib/booking-workspace-tabs';
import { balanceOf, canRecordPayment } from '@/features/payments/lib/record-payment';
import { useBookingGuestSlots, useBookingMoney } from '@/queries/use-booking-workspace';
import { channelGuidanceOf } from './lib/booking-change';
import { BookingWorkspaceHeader, type PhoneBarAction } from './workspace/booking-workspace-header';
import { BookingPaymentsWorkspace } from './workspace/booking-payments-workspace';
import { useGuestDues } from './workspace/payments/use-guest-dues';
import { RecordCollectionDialog } from './workspace/payments/record-collection-dialog';
import { BookingGuestExtras } from './workspace/booking-guest-extras';
import { BookingIstatCard } from './workspace/booking-istat-card';
import { BookingNotesTab } from './workspace/booking-notes-tab';
import { BookingHistoryTab } from './workspace/booking-history-tab';
import { BookingLabelsRow } from './components/booking-labels-menu';
import { MoveBookingDialog } from './workspace/move-booking-dialog';
import { BookingGuestsSummary } from './workspace/booking-guests-summary';
import { BookingGuestSlotsSection } from './workspace/booking-guest-slots';
import { StayPathStrip } from '@/features/stay-journey/stay-path-strip';
import { StayTaskPanel } from '@/features/stay-journey/task-panel/stay-task-panel';
import { stepOfTask, tasksFromJourney } from '@/features/stay-journey/stay-journey-model';
import { useTaskPanelParams } from '@/features/stay-journey/task-panel-params';
import { useStayJourney } from '@/queries/use-stay-journey';
import { useBookingSummaryPdf } from './workspace/use-booking-summary-pdf';

function BookingDetailSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="min-w-0 space-y-6" data-testid="booking-detail-loading">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-2/3 max-w-sm motion-reduce:animate-none" />
          <Skeleton className="h-4 w-1/2 max-w-xs motion-reduce:animate-none" />
        </div>
        <Skeleton className="h-36 w-full rounded-xl motion-reduce:animate-none" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-full motion-reduce:animate-none" />
          <Skeleton className="h-4 w-11/12 motion-reduce:animate-none" />
          <Skeleton className="h-4 w-2/3 motion-reduce:animate-none" />
        </div>
      </div>
    </div>
  );
}

// The header of the booking and its tabs are one band across the page, closed by a line under the tabs.
const WORKSPACE_TABS_ROW = '-mx-[var(--workspace-gutter)] mb-5 bg-background px-[var(--workspace-gutter)] pt-1 shadow-[0_6px_12px_-10px_rgb(23_44_46/0.25)]';

export function BookingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const [searchParams] = useSearchParams();
  const { state } = useLocation();
  const tabParam = searchParams.get('tab');
  const requestedTab = bookingPanelOf(tabParam);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [arrivalOpen, setArrivalOpen] = useState(false);
  // `?tab=payment&record=1`, from the balance to collect of the Cruscotto: the payment of this booking opens ready to be recorded.
  const [recordOpen, setRecordOpen] = useState(() => searchParams.get('record') === '1');
  const [moveOpen, setMoveOpen] = useState(false);
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const workspace = flags.bookingWorkspace;
  const workspaceTab = workspaceTabOf(tabParam);
  const panelAsked: BookingPanel = !workspace ? requestedTab
    : workspaceTab === 'guests' ? 'guest' : workspaceTab === 'notes' || workspaceTab === 'history' ? 'details' : workspaceTab;
  const { data: booking, isLoading, isError, error, refetch } = useBooking(id!, { fresh: true });
  const noShow = !!booking && isNoShow(booking);
  const canReadFlow = !noShow && hasPermission('short-rent', 'booking.read') && (booking?.status === 'Confirmed' || booking?.status === 'CheckedIn');
  const flowSettings = useBookingFlowSettings(canReadFlow);
  const flow = canReadFlow && flowSettings.isSuccess ? flowSettings.data : undefined;
  const directBooking = useCommercialModule('direct-booking');
  const identification = useCommercialModule('identification');
  const compliance = useCommercialModule('compliance');
  const hasMessages = directBooking && booking !== undefined && hasPermission('short-rent', 'booking.read') && bookingHasMessages(booking, flags.guestPortal);
  const unreadMessages = useBookingThread(id!, hasMessages).data?.unreadCount ?? 0;
  // With the workspace the scheduled messages sit next to the conversation; without a Messages tab they stay in Dettagli.
  const scheduledBeside = workspace && hasMessages && flags.scheduledMessages;
  // The tour only reads, but the offer to a guest can be tried there: the demo answers it in the page.
  const hasPortal = !noShow && flags.guestPortal && (hasPermission('short-rent', 'booking.write') || isGuidedDemo())
    && booking !== undefined && ['Confirmed', 'CheckedIn', 'CheckedOut'].includes(booking.status);
  const canDecideExtras = flags.guestExtraRequestInbox && hasPermission('short-rent', 'booking.write');
  const extraRequests = useGuestExtraRequests('todo', { bookingId: id, enabled: canDecideExtras && !noShow });
  const pendingExtras = canDecideExtras ? (extraRequests.data?.items ?? []).filter((request) => request.bookingId === id) : [];
  const hiddenTab = (panelAsked === 'guest' && !identification && !compliance && !workspace) || (panelAsked === 'messages' && !hasMessages) || (panelAsked === 'portal' && !hasPortal);
  const activeTab: BookingPanel = hiddenTab ? 'details' : panelAsked;
  const activeWorkspaceTab: WorkspaceTab = hiddenTab ? 'details' : workspaceTab;
  const showDetails = activeTab === 'details' && (!workspace || activeWorkspaceTab === 'details');
  const canReadPayments = hasPermission('short-rent', 'payment.read');
  const money = useBookingMoney(id!, workspace && canReadPayments && booking !== undefined);
  const guestDues = useGuestDues(booking, workspace ? money.data : undefined);
  const summaryPdf = useBookingSummaryPdf(id!, booking?.bookingCode);
  const guestSlots = useBookingGuestSlots(id!, workspace && flags.bookingGuestSlots && booking !== undefined && !noShow).data;
  const guestsToComplete = guestSlots ? guestSlots.slots.length - guestSlots.complete : 0;
  const stayJourneyOn = flags.stayJourney && !noShow;
  const journey = useStayJourney(id ?? '', stayJourneyOn && booking !== undefined);
  const taskPanel = useTaskPanelParams(id);
  const canWrite = hasPermission('short-rent', 'booking.write');
  const canOpenCheckInWizard = !!booking && !noShow && identification && canWrite && hasPermission('short-rent', 'alloggiati.submit')
    && (booking.status === 'Confirmed' || booking.status === 'CheckedIn');
  const activeWorkspaceNotes = workspace && activeWorkspaceTab === 'notes';
  const session = useBookingCheckInSession(!noShow && identification && (flags.checkInFollowUp || canOpenCheckInWizard) && (activeTab === 'guest' || activeWorkspaceNotes) ? id ?? '' : '');
  const submitted = session.data?.status === 'Completo' || session.data?.status === 'AlloggiatiInviato';
  const guestStatus = useAlloggiatiStatus(id ?? '', (activeTab === 'guest' || activeWorkspaceNotes) && canOpenCheckInWizard && submitted);
  const needsGuestData = !submitted || (guestStatus.isSuccess && guestStatus.data.dataComplete === false);
  const showMessages = activeTab === 'messages';

  // The links of the arrival and of the cockpit ask for Alloggiati Web (`?tab=alloggiati`): the tab that holds it opens at its section.
  const alloggiatiRef = useRef<HTMLDivElement>(null);
  const arrivalRef = useRef<HTMLDivElement>(null);
  const scrollToAlloggiati = tabParam === 'alloggiati' && booking !== undefined;
  const focusArrival = activeTab === 'guest' && searchParams.get('focus') === 'arrival';
  const arrivalActionsReady = flags.checkInFollowUp && focusArrival && booking !== undefined && session.data?.showCheckInFollowUp === true;
  useEffect(() => {
    if (scrollToAlloggiati) alloggiatiRef.current?.scrollIntoView?.({ block: 'start' });
  }, [scrollToAlloggiati]);
  const guided = guideOf(searchParams.get(GUIDE_PARAM)) !== null;
  useEffect(() => {
    // The guided path puts the cursor on the control to use: the whole section must not take it back.
    if (arrivalActionsReady && !guided) arrivalRef.current?.focus();
  }, [arrivalActionsReady, guided]);

  if (isLoading) {
    return <BookingDetailSkeleton label={t('booking.detailPage.loading')} />;
  }

  // A to-do about a scheduled message asks for `?tab=messages&focus=scheduled`: where the scheduled messages are not next to the conversation they are in Dettagli.
  if (booking && flags.scheduledMessages && hasMessages && !scheduledBeside && tabParam === 'messages' && searchParams.get('focus') === 'scheduled') {
    return <Navigate to={withGuide(`${BOOKINGS_PATH}/${booking.id}?section=scheduled`, guideOf(searchParams.get(GUIDE_PARAM)) ?? undefined)} replace />;
  }

  // An API error is never shown as "not found" (only a 404 is), and a 404 is "not found" whatever the cache still holds of the booking: the query keeps the old data
  // when a read fails, and the page of a booking that is gone must not open on it. A read that fails when the page already shows the booking (the page is read again
  // whenever it opens) leaves the page as it is: the error screen is for a page that has nothing to show.
  const status = isError ? getHttpStatus(error) : undefined;
  const gone = status === 404;
  const accessLost = status === 401 || status === 403;
  if (isError && !gone && (!booking || accessLost)) {
    return (
      <AppShell>
        <div className="min-w-0 space-y-6">
          <PageHeader crumbs="auto" title={t('booking.detailPage.fallbackTitle')} />
          <ErrorState testId="booking-load-error" title={t('booking.detailPage.loadError')} error={error} onRetry={() => void refetch()} />
        </div>
      </AppShell>
    );
  }

  if (gone || !booking) {
    return (
      <AppShell>
        <div className="min-w-0 space-y-6">
          <PageHeader crumbs="auto" title={t('booking.detailPage.fallbackTitle')} />
          <EmptyState
            icon={Building2}
            title={t('booking.detailPage.notFound')}
            description={t('booking.detailPage.notFoundDescription')}
            action={{ label: t('booking.next.toBookings'), href: BOOKINGS_PATH }}
          />
        </div>
      </AppShell>
    );
  }

  // The privacy requests of a guest reach the host as work about a booking: they are handled on the page of the guest.
  if (searchParams.get('focus') === 'privacy' && booking.guestId) {
    return <Navigate to={withGuide(`/app/short-rent/guests/${booking.guestId}?tab=privacy`, guideOf(searchParams.get(GUIDE_PARAM)) ?? undefined)} replace />;
  }

  if (arrivalActionsReady && session.data?.identityAction === 'operator' && hasPermission('short-rent', 'verification.decision')) {
    return <Navigate to={withGuide(verificationPath(booking.id), searchParams.has(GUIDE_PARAM) ? 'identity' : undefined)} replace />;
  }

  const pendingManual = booking.status === 'Pending' && booking.source === 'Manual';
  const canConfirm = canWrite && (pendingManual || (booking.status === 'Pending' && booking.onSiteRequestState === 'AwaitingHostApproval'));
  const canDecline = canWrite && booking.status === 'Pending' && booking.onSiteRequestState === 'AwaitingHostApproval';
  const canCancel = canWrite && bookingCanCancel(booking);
  const canEdit = canWrite && bookingCanEdit(booking);
  const canMove = canWrite && bookingCanOfferMove(booking, flags.plannerDragMove);
  const canCheckIn = canWrite && canRegisterArrival(booking);

  const language = i18n.language;
  const thisYear = todayInRome().slice(0, 4);
  const day = (value: string) => {
    const stay = stayDateOf(value);
    return formatStayDate(stay, language, stay.startsWith(thisYear) ? { day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' });
  };
  const nights = bookingNights(booking);
  const guestName = `${booking.guest?.firstName ?? ''} ${booking.guest?.lastName ?? ''}`.trim() || t('compliance.checkout.guestFallback');
  const followUpTab = flags.checkInFollowUp && activeTab === 'guest' && session.data?.showCheckInFollowUp === true;
  const canReleaseCheckIn = followUpTab && canOpenCheckInWizard && flags.checkInIdentityVerification
    && hasPermission('short-rent', 'verification.decision');
  const summary = [
    booking.propertyName,
    `${day(booking.checkInDate)} – ${day(booking.checkOutDate)}`,
    nights > 0 ? t('booking.list.nights', { count: nights }) : '',
    t('booking.list.guestCount', { count: booking.numberOfGuests }),
  ]
    .filter(Boolean)
    .join(' · ');

  const menu: PageHeaderMenuItem[] = [
    ...(hasPortal && activeTab !== 'guest' ? [{ label: t('bookingWorkspace.tabs.portal'), icon: Globe, to: `${BOOKINGS_PATH}/${booking.id}?tab=portal` }] : []),
    ...(canCheckIn && (noShow || flow?.arrivalMode === 'Manual')
      ? [{ label: t('booking.arrival.action'), icon: DoorOpen, onClick: () => setArrivalOpen(true), testId: 'open-register-arrival' }] : []),
    ...(canWrite && canOpenCheckOut(booking) && flow?.departureMode === 'Manual'
      ? [{ label: t('booking.list.actions.departure'), icon: CalendarDays, to: `${BOOKINGS_PATH}/${booking.id}/checkout`, testId: 'open-checkout-wizard' }] : []),
    ...(canEdit ? [{ label: t('booking.detailPage.editBooking'), icon: Pencil, to: `${BOOKINGS_PATH}/${booking.id}/edit`, testId: 'edit-booking' }] : []),
    ...(hasPermission('short-rent', 'property.read') ? [{ label: t('booking.detailPage.openProperty'), icon: Building2, to: `/app/short-rent/properties/${booking.propertyId}`, testId: 'booking-open-property' }] : []),
    { label: t('dashboard.today.free.cta'), icon: CalendarDays, to: `${BOOKINGS_PATH}/calendar?${new URLSearchParams({ view: 'timeline', from: stayDateOf(booking.checkInDate), propertyId: booking.propertyId })}` },
    ...(canCancel
      ? [{ separator: true as const }, { label: t('booking.cancel.action'), icon: XCircle, danger: true, onClick: () => setCancelOpen(true), testId: 'open-cancel-booking' }]
      : []),
  ];

  const balance = balanceOf(booking);
  const stillDue = !guestDues && Boolean(booking.paymentState) && booking.paymentState !== 'Paid' && booking.paymentState !== 'Refunded' && (balance === null || balance > 0) && canRecordPayment(booking);
  const canRecord = (guestDues ? guestDues.length > 0 : stillDue) && hasPermission('short-rent', 'payment.write');
  const modifyOnChannel = canWrite ? channelGuidanceOf(booking.changeOptions, 'modify') : null;
  const extranet = channelExtranetUrl(booking);
  const workspaceMenu: PageHeaderMenuItem[] = [
    ...(canRecord || hasPermission('short-rent', 'payment.write') ? [{ label: t('bookingWorkspace.menu.paymentLink'), icon: Link2, to: `${BOOKINGS_PATH}/${booking.id}?tab=payment`, testId: 'booking-menu-payment-link' }] : []),
    { label: t('bookingWorkspace.menu.pdf'), icon: FileDown, onClick: () => summaryPdf.mutate(), disabled: summaryPdf.isPending, testId: 'booking-menu-pdf' },
    ...(modifyOnChannel ? [{ label: t('bookingWorkspace.menu.editOnChannel', { channel: bookingOriginName(booking, t) ?? '' }), icon: ExternalLink,
      ...(extranet ? { onClick: () => window.open(extranet, '_blank', 'noopener,noreferrer') } : { to: `${BOOKINGS_PATH}/${booking.id}?tab=details` }) }] : []),
    ...(canEdit ? [{ label: t('booking.detailPage.editBooking'), icon: Pencil, to: `${BOOKINGS_PATH}/${booking.id}/edit`, testId: 'edit-booking' }] : []),
    ...(canCheckIn && (noShow || flow?.arrivalMode === 'Manual')
      ? [{ label: t('booking.arrival.action'), icon: DoorOpen, onClick: () => setArrivalOpen(true), testId: 'open-register-arrival' }] : []),
    ...(canWrite && canOpenCheckOut(booking) && flow?.departureMode === 'Manual'
      ? [{ label: t('booking.list.actions.departure'), icon: CalendarDays, to: `${BOOKINGS_PATH}/${booking.id}/checkout`, testId: 'open-checkout-wizard' }] : []),
    { separator: true as const },
    ...(canMove ? [{ label: t('bookingWorkspace.menu.move'), icon: ArrowRightLeft, onClick: () => setMoveOpen(true), testId: 'booking-menu-move' }] : []),
    { label: t('bookingWorkspace.menu.planner'), icon: CalendarDays, to: `${BOOKINGS_PATH}/calendar?${new URLSearchParams({ view: 'timeline', from: stayDateOf(booking.checkInDate), propertyId: booking.propertyId })}` },
    ...(hasPermission('short-rent', 'property.read') ? [{ label: t('booking.detailPage.openProperty'), icon: Building2, to: `/app/short-rent/properties/${booking.propertyId}`, testId: 'booking-open-property' }] : []),
    ...(canCancel
      ? [{ separator: true as const }, { label: t('bookingWorkspace.menu.cancel'), icon: XCircle, danger: true, onClick: () => setCancelOpen(true), testId: 'open-cancel-booking' }]
      : []),
  ];

  const recordPayment = canRecord ? () => setRecordOpen(true) : undefined;
  const throughChannel = Boolean(booking.externalCode);
  const phoneAction: PhoneBarAction | undefined = canConfirm
    ? { label: t('booking.confirm.action'), onClick: () => setConfirmOpen(true), testId: 'booking-bar-confirm' }
    : throughChannel ? undefined
      : activeTab === 'guest' && canOpenCheckInWizard && !noShow && needsGuestData
        ? { label: t('booking.detailPage.openCheckInWizard'), to: checkInWizardPath(booking.id, true), testId: 'booking-bar-checkin' }
        : activeTab === 'payment' && recordPayment
          ? { label: t('bookingWorkspace.recordPayment'), icon: Wallet, onClick: recordPayment, testId: 'booking-bar-record' }
          : undefined;

  const workspaceTabs: TabItem<WorkspaceTab>[] = [
    { value: 'details', icon: Bed, label: t('bookingWorkspace.tabs.details'), testId: 'booking-tab-details',
      count: pendingExtras.length, countLabel: t('guestRequests.banner.tabCount', { count: pendingExtras.length }) },
    { value: 'guests', icon: Users, label: t('bookingWorkspace.tabs.guests'), testId: 'booking-tab-guests',
      note: guestsToComplete > 0 ? t('bookingWorkspace.guests.toComplete', { count: guestsToComplete }) : undefined },
    { value: 'payment', icon: Wallet, label: t('bookingWorkspace.tabs.payment'), testId: 'booking-tab-payment' },
    ...(hasMessages ? [{ value: 'messages' as const, icon: MessageSquare, label: t('booking.detailPage.tabs.messages'), testId: 'booking-tab-messages',
      count: unreadMessages, countLabel: t('booking.messages.unread', { count: unreadMessages }) }] : []),
    { value: 'notes', icon: File, label: t('bookingWorkspace.tabs.notes'), testId: 'booking-tab-notes' },
    { value: 'history', icon: History, label: t('bookingWorkspace.tabs.history'), testId: 'booking-tab-history' },
  ];

  const tabs: TabItem<BookingPanel>[] = [
    { value: 'details', icon: BedDouble, label: t('booking.detailPage.tabs.details'), testId: 'booking-tab-details' },
    ...(hasMessages
      ? [
          {
            value: 'messages' as const,
            icon: MessageSquare,
            label: t('booking.detailPage.tabs.messages'),
            testId: 'booking-tab-messages',
            count: unreadMessages,
            countLabel: t('booking.messages.unread', { count: unreadMessages }),
            tone: 'warning' as const,
          },
        ]
      : []),
    ...(identification || compliance ? [{ value: 'guest' as const, icon: ClipboardCheck, label: t('booking.detailPage.checkInOnline'), testId: 'booking-tab-guest' }] : []),
    { value: 'payment', icon: Wallet, label: t('booking.detailPage.tabs.payment'), testId: 'booking-tab-payment' },
    ...(activeTab === 'portal' || (hasPortal && pendingExtras.length > 0)
      ? [{
          value: 'portal' as const,
          icon: DoorOpen,
          label: t('guestPortal.host.title'),
          testId: 'booking-tab-portal',
          count: pendingExtras.length,
          countLabel: t('guestRequests.banner.tabCount', { count: pendingExtras.length }),
          solid: true,
        }]
      : []),
  ];
  const nextStep = noShow ? null : (
    <BookingNextStep
      booking={booking}
      canWrite={canWrite}
      viewingCheckIn={activeTab === 'guest'}
      useGuestPortal={flags.guestPortal}
      onConfirm={() => setConfirmOpen(true)}
      onDecline={() => setDeclineOpen(true)}
    />
  );

  const stayTasks = stayJourneyOn
    ? tasksFromJourney(journey.data, {
      id: booking.id, bookingCode: booking.bookingCode, guestName, propertyId: booking.propertyId, propertyName: booking.propertyName,
      propertyShortCode: booking.propertyShortCode, arrival: stayDateOf(booking.checkInDate),
    }, (type) => hasPermission('short-rent', type === 'identity' ? 'verification.decision' : 'booking.write'))
    : [];
  const stayStrip = stayJourneyOn
    ? <StayPathStrip bookingId={booking.id} selected={taskPanel.open?.step ?? (taskPanel.open?.type ? stepOfTask(taskPanel.open.type) : null)} onOpenStep={taskPanel.openStep} arrivesToday={stayDateOf(booking.checkInDate) === todayInRome()} />
    : null;

  const flowNotice = canWrite && canReadFlow && flowSettings.isError && (canCheckIn || canOpenCheckOut(booking)) && (
    <BookingFlowError retry={() => void flowSettings.refetch()} />
  );
  const taxNotice = compliance && !noShow && (booking.status === 'Confirmed' || booking.status === 'CheckedIn') && (showDetails || (activeTab === 'guest' && !workspace)) && (
    <BookingTaxReminder key={booking.id} bookingId={booking.id} canWrite={canWrite}
      portal={booking.origin === 'Portal' || booking.source === 'OtherChannel' || OTA_STAY_SOURCES.some((source) => source === booking.source)} />
  );

  return (
    <AppShell>
      <div
        className={showMessages ? cn('flex min-w-0 flex-1 flex-col lg:min-h-0', !workspace && 'gap-6') : cn('min-w-0', !workspace && 'space-y-6')}
        data-app-viewport={showMessages ? '' : undefined}
      >
        {workspace && (
          <BookingCommands
            booking={booking}
            guestName={guestName}
            actions={[
              ...(hasMessages ? [{ label: t('bookingWorkspace.message'), icon: MessageSquare, to: `${BOOKINGS_PATH}/${booking.id}?tab=messages` }] : []),
              ...(canRecord ? [{ label: t('bookingWorkspace.recordPayment'), icon: HandCoins, onClick: () => setRecordOpen(true) }] : []),
              ...workspaceMenu,
            ]}
          />
        )}
        {workspace ? (
          <BookingWorkspaceHeader
            booking={booking}
            guestName={guestName}
            money={money.data}
            messagesTo={hasMessages ? `${BOOKINGS_PATH}/${booking.id}?tab=messages` : undefined}
            onRecordPayment={recordPayment}
            phoneAction={phoneAction}
            menu={workspaceMenu}
            writing={showMessages}
            backTo={typeof state?.arrivalsSearch === 'string'
              ? { label: t('dashboard.today.arrivalsLabel'), to: `/app/short-rent?${new URLSearchParams(state.arrivalsSearch)}` }
              : undefined}
          >
            <BookingLabelsRow bookingId={booking.id} canWrite={canWrite} />
            {stayStrip}
          </BookingWorkspaceHeader>
        ) : <PageHeader
          crumbs={typeof state?.arrivalsSearch === 'string'
            ? [{ label: t('dashboard.today.arrivalsLabel'), to: `/app/short-rent?${new URLSearchParams(state.arrivalsSearch)}` }, { label: guestName }]
            : 'auto'}
          title={guestName}
          media={!followUpTab && <Monogram name={guestName} className="size-10 rounded-full" />}
          status={<BookingAttendanceBadge booking={booking} testId="booking-detail-status" />}
          description={showMessages || activeTab === 'guest' ? summary : activeTab === 'details' ? undefined : booking.propertyName || undefined}
          secondary={menu}
        />}
        {!workspace && <BookingLabelsRow bookingId={booking.id} canWrite={canWrite} />}
        {!workspace && stayStrip}

        {!workspace && flowNotice}

        {!workspace && <BookingGuestRequestsBanner requests={pendingExtras} />}

        {!workspace && activeTab !== 'details' && !showMessages && activeTab !== 'guest' ? <BookingHero booking={booking} /> : null}

        {!workspace && taxNotice}

        <Tabs<string>
          label={t('booking.detailPage.tabsLabel')}
          items={workspace ? workspaceTabs : tabs}
          defaultValue="details"
          value={workspace ? activeWorkspaceTab : activeTab}
          rowClassName={workspace ? WORKSPACE_TABS_ROW : undefined}
          selectLabel={workspace ? t('bookingWorkspace.tabs.section') : undefined}
          selectTestId="booking-tabs-select"
          className={showMessages ? 'lg:flex lg:min-h-[26rem] lg:flex-1 lg:flex-col' : undefined}
          panelClassName={cn(showMessages && 'lg:flex lg:min-h-0 lg:flex-1 lg:flex-col', workspace && !showMessages && 'space-y-5')}
        >
          {workspace && (flowNotice || taxNotice) ? <div className="mb-5 space-y-4 empty:hidden">{flowNotice}{taxNotice}</div> : null}

          {showDetails && (
            <div className="space-y-6">
              <OtaReviewNotice booking={booking} canWrite={canWrite} />
              <BookingStayTab booking={booking} nextStep={workspace && stayStrip && booking.status !== 'Pending' ? null : nextStep} flow={flow} withoutScheduled={scheduledBeside}
                guestExtras={workspace && hasPortal && <BookingGuestExtras key={booking.id} booking={booking} focused={tabParam === 'portal'} onStayChanged={() => { void refetch(); }} />} />
            </div>
          )}

          {showMessages && workspace && <BookingMessagesWorkspace booking={booking} canWrite={canWrite} withScheduled={scheduledBeside} />}

          {showMessages && !workspace && (
            <PlainSection title={t('booking.messages.title')} className="lg:flex lg:min-h-0 lg:flex-1 lg:flex-col">
              <BookingMessagesSection booking={booking} expanded />
            </PlainSection>
          )}

          {workspace && activeTab === 'guest' && (
            <BookingGuestsSummary booking={booking} slotsOn={flags.bookingGuestSlots && !noShow} />
          )}

          {workspace && flags.bookingGuestSlots && activeTab === 'guest' && !noShow && <BookingGuestSlotsSection bookingId={booking.id} canEdit={canWrite} />}

          {activeTab === 'guest' && (
            <div className="@container min-w-0">
              <div ref={arrivalRef} tabIndex={focusArrival ? -1 : undefined} data-testid="booking-arrival-actions"
                className={cn('grid min-w-0 items-start gap-5 outline-none', workspace ? canReleaseCheckIn && '@4xl:grid-cols-[minmax(0,1.6fr)_minmax(18rem,1fr)]' : '@4xl:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]')}>
                <div className="min-w-0 space-y-4">
                  {noShow && <p className="text-sm">{t('checkin.wizard.notExpected.NoShow.text')}</p>}
                  {!noShow && identification && <InfoCard divided
                    data-guide="checkin"
                    icon={workspace ? Link2 : Smartphone}
                    tone="info"
                    title={t(arrivalActionsReady ? 'checkInFollowUp.arrivalActions' : workspace ? 'checkin.link.copyTitle' : 'booking.detailPage.checkInOnline')}
                    action={!workspace && canOpenCheckInWizard && !arrivalActionsReady && !session.isLoading && needsGuestData ? { label: t('booking.detailPage.openCheckInWizard'), href: checkInWizardPath(booking.id, true), testId: 'booking-open-checkin-wizard' } : undefined}
                  >
                    <CheckInLinkPanel
                      key={booking.id}
                      arrivalDay={stayDateOf(booking.checkInDate)}
                      bookingId={booking.id}
                      canWrite={canWrite}
                      useGuestPortal={flags.guestPortal}
                      arrivalActions={arrivalActionsReady}
                      identity={<BookingIdentityStatus bookingId={booking.id} guestName={guestName} />}
                      onShowGuestData={workspace ? undefined : () => alloggiatiRef.current?.focus()}
                      essential={workspace}
                      messagesTo={hasMessages ? messagesOfBookingPath(booking.id) : undefined}
                    >
                      {!workspace && followUpTab && !session.data?.manualReleaseAt && (
                        <div className="flex flex-wrap items-center gap-2 border-t pt-3">
                          <span className="text-sm font-medium">{t('checkInFollowUp.contact')}</span>
                          {booking.guest?.phone && (
                            <Button asChild size="sm" variant="outline">
                              <a href={`tel:${booking.guest.phone}`}><Phone aria-hidden="true" className="size-4" />{t('checkInFollowUp.call')}</a>
                            </Button>
                          )}
                          {hasMessages && (
                            <Button asChild size="sm" variant="outline">
                              <Link to={messagesOfBookingPath(booking.id)}><MessageSquare aria-hidden="true" className="size-4" />{t('checkInFollowUp.chat')}</Link>
                            </Button>
                          )}
                          <WhatsAppButton phone={booking.guest?.phone} size="sm" />
                        </div>
                      )}
                      {(workspace ? !flags.guestPortal : !followUpTab) && hasMessages && (
                        <Button asChild size="sm" variant="outline" className="min-h-11">
                          <Link to={messagesOfBookingPath(booking.id)}><MessageSquare aria-hidden="true" className="size-4" />{t(workspace ? 'guestPortal.host.write' : 'checkInFollowUp.chat')}</Link>
                        </Button>
                      )}
                    </CheckInLinkPanel>
                  </InfoCard>}
                  {compliance && !workspace && <BookingComplianceSection booking={booking} />}
                </div>
                <div className="min-w-0 space-y-4 empty:hidden">
                  {!workspace && booking.status === 'Confirmed' && flow?.arrivalMode === 'Automatic' && (
                    <div className="space-y-1 border-b pb-3 text-sm">
                      <h2 className="font-semibold">{t('stayUx.autoArrival', { day: day(booking.checkInDate) })}</h2>
                      {booking.agreedCheckInTime && (
                        <p className="font-medium text-info-foreground">{t('booking.agreedTime', { time: booking.agreedCheckInTime.slice(0, 5) })}</p>
                      )}
                    </div>
                  )}
                  {hasPortal && !workspace && (
                    <Link className="inline-flex min-h-11 items-center gap-2 font-medium text-primary-text hover:underline" to={`${BOOKINGS_PATH}/${booking.id}?tab=portal`}>
                      <DoorOpen aria-hidden="true" className="size-4" />{t('guestPortal.host.title')}
                    </Link>
                  )}
                  {!workspace && <BookingRoutines booking={booking} />}
                  {canReleaseCheckIn && <ManualCheckInRelease key={booking.id} bookingId={booking.id} />}
                  {compliance && !workspace && <details open={!followUpTab || scrollToAlloggiati} key={String(followUpTab && !scrollToAlloggiati)}>
                    <summary className={followUpTab ? 'cursor-pointer py-3 text-sm text-muted-foreground' : 'hidden'}>{t('checkInFollowUp.details')}</summary>
                    <div ref={alloggiatiRef} tabIndex={-1} className="scroll-mt-6 rounded-xl" data-testid="booking-alloggiati-card" data-guide="alloggiati">
                      <BookingGuestNotificationCard booking={booking} />
                    </div>
                  </details>}
                </div>
              </div>
              <DemoTourContact />
            </div>
          )}

          {activeTab === 'portal' && (
            <BookingGuestPortalPanel key={booking.id} booking={booking}
              canManage={hasPermission('short-rent', 'guestportal.manage')}
              canConfigure={hasPermission('short-rent', 'guestportal.manage') && hasPermission('short-rent', 'property.read')}
              onStayChanged={() => { void refetch(); }} />
          )}

          {activeTab === 'payment' && canReadPayments && compliance && !guestDues && <BookingTaxDetails booking={booking} />}
          {activeTab === 'payment' && (workspace && money.data
            ? <BookingPaymentsWorkspace booking={booking} money={money.data} dues={guestDues ?? []} onRecordPayment={canRecord ? () => setRecordOpen(true) : undefined}
                taxDetails={compliance && <BookingTaxDetails booking={booking} />} />
            : <BookingPaymentTab booking={booking} />)}

          {workspace && activeWorkspaceTab === 'notes' && <BookingNotesTab booking={booking} obligations={compliance && (
            <>
              <div ref={alloggiatiRef} tabIndex={-1} className="scroll-mt-20 rounded-lg outline-none" data-testid="booking-alloggiati-card" data-guide="alloggiati">
                <BookingGuestNotificationCard booking={booking} split dataOpen={scrollToAlloggiati} />
                {canOpenCheckInWizard && !session.isLoading && needsGuestData && (
                  <Button asChild size="sm" variant="outline" className="mt-3 pointer-coarse:min-h-11">
                    <Link to={checkInWizardPath(booking.id, true)} data-testid="booking-open-checkin-wizard"><ClipboardCheck aria-hidden="true" className="size-4" />{t('booking.detailPage.openCheckInWizard')}</Link>
                  </Button>
                )}
              </div>
              <BookingIstatCard booking={booking} />
              <BookingComplianceSection booking={booking} />
            </>
          )} />}

          {workspace && activeWorkspaceTab === 'history' && <BookingHistoryTab booking={booking} />}

        </Tabs>
      </div>

      {(canCancel || cancelOpen) && <CancelBookingDialog bookingId={booking.id} open={cancelOpen} onOpenChange={setCancelOpen} />}
      {(canConfirm || confirmOpen) && <ConfirmBookingDialog bookingId={booking.id} open={confirmOpen} onOpenChange={setConfirmOpen} />}
      {(canDecline || declineOpen) && (
        <DeclineBookingDialog booking={declineOpen ? booking : null} open={declineOpen} onOpenChange={setDeclineOpen} />
      )}
      {(canCheckIn || arrivalOpen) && <CheckInDialog booking={booking} open={arrivalOpen} onOpenChange={setArrivalOpen} />}
      {workspace && canRecord && (
        <RecordCollectionDialog bookingId={booking.id} currency={money.data?.currency ?? booking.currency} open={recordOpen} onOpenChange={setRecordOpen}
          dues={guestDues ?? [{ kind: 'stay', id: 'stay', amount: balance ?? 0 }]} />
      )}
      {stayJourneyOn && <StayTaskPanel tasks={stayTasks} bookingOfPage={booking.id} />}
      {workspace && canMove && <MoveBookingDialog booking={booking} open={moveOpen} onOpenChange={setMoveOpen} />}
    </AppShell>
  );
}
