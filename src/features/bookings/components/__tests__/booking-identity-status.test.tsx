import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { fetchComplianceSummary } from '@/api/compliance.api';
import { bookingsApi } from '@/api/bookings.api';
import type { AppContextKey } from '@/config/route-manifest';
import i18n from '@/i18n/config';
import { expectNoAxeViolations } from '@/test/axe';
import type { ComplianceSummaryItem, ComplianceSummaryResult } from '@/types/compliance.types';
import type { GuestCheckInSessionStatus } from '@/types/public-checkin.types';
import { BookingIdentityStatus } from '../booking-identity-status';

vi.mock('@/api/compliance.api', () => ({ fetchComplianceSummary: vi.fn() }));
vi.mock('@/api/bookings.api', () => ({ bookingsApi: { getCheckInSession: vi.fn() } }));

const workspace = vi.hoisted(() => ({ granted: [] as string[] }));
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({
    hasPermission: (contextKey: AppContextKey, permission: string) => contextKey === 'short-rent' && workspace.granted.includes(permission),
  }),
}));

const BOOKING_ID = 'b0c1d2e3-0000-4000-8000-000000000001';
const OTHER_BOOKING_ID = 'b0c1d2e3-0000-4000-8000-000000000002';

const empty = { count: 0, items: [] };
const identity = (light: ComplianceSummaryItem['light'], reason: string, bookingId = BOOKING_ID): ComplianceSummaryItem => ({
  id: bookingId,
  label: 'Mario Rossi',
  action: 'VerifyIdentity',
  propertyId: null,
  bookingId,
  light,
  reason,
});
const summaryWith = (...items: ComplianceSummaryItem[]): ComplianceSummaryResult => ({
  propertiesPending: empty,
  guestCheckInsIncomplete: empty,
  checkoutsDue: empty,
  alloggiatiFailures: empty,
  alloggiatiManualRequired: empty,
  turnoversPending: empty,
  identityPending: { count: items.length, items },
});

function given(summary: ComplianceSummaryResult, checkIn: GuestCheckInSessionStatus | null) {
  vi.mocked(fetchComplianceSummary).mockResolvedValue(summary);
  vi.mocked(bookingsApi.getCheckInSession).mockResolvedValue({ status: checkIn, canIssueLink: false });
}

function renderStatus() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    createElement(QueryClientProvider, { client }, createElement(MemoryRouter, null, createElement(BookingIdentityStatus, { bookingId: BOOKING_ID }))),
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});

beforeEach(() => {
  workspace.granted = ['booking.read', 'booking.write'];
});

afterEach(() => {
  vi.clearAllMocks();
  cleanup();
});

describe('BookingIdentityStatus', () => {
  it('says the identity is verified, with the light of the adempimenti and nothing left to do', async () => {
    given(summaryWith(identity('Green', 'identity_verified')), 'Completo');
    renderStatus();

    const block = await screen.findByTestId('booking-identity-status');
    expect(block).toHaveAttribute('data-light', 'green');
    expect(block).toHaveTextContent("Identità dell'ospite");
    expect(screen.getByRole('img', { name: "In regola: L'identità dell'ospite è verificata." })).toBeInTheDocument();
    expect(screen.queryByTestId('booking-identity-hint')).not.toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    await expectNoAxeViolations(block);
  });

  it('tells the host that the guest verifies from the check-in link while the form is still open', async () => {
    given(summaryWith(identity('Yellow', 'selfie_awaited')), 'InCompilazione');
    renderStatus();

    const block = await screen.findByTestId('booking-identity-status');
    expect(block).toHaveAttribute('data-light', 'yellow');
    expect(block).toHaveTextContent("Aspettiamo il selfie dell'ospite prima dell'arrivo.");
    expect(await screen.findByTestId('booking-identity-hint')).toHaveTextContent(i18n.t('checkin.link.identity.fromLink'));
  });

  it('asks for the document in person when the form was sent without a verified identity and the arrival is near', async () => {
    given(summaryWith(identity('Red', 'identity_missing')), 'Completo');
    renderStatus();

    const block = await screen.findByTestId('booking-identity-status');
    expect(block).toHaveAttribute('data-light', 'red');
    expect(block).toHaveTextContent("L'arrivo è vicino e l'identità dell'ospite non è ancora verificata.");
    expect(await screen.findByTestId('booking-identity-hint')).toHaveTextContent(i18n.t('checkin.link.identity.linkClosed'));
    await expectNoAxeViolations(block);
  });

  it('takes whoever may decide to the verifications when a person has to decide', async () => {
    workspace.granted = ['booking.read', 'booking.write', 'verification.decision'];
    given(summaryWith(identity('Red', 'operator_decision_required')), 'Completo');
    renderStatus();

    expect(await screen.findByRole('link', { name: 'Apri le verifiche' })).toHaveAttribute('href', '/app/short-rent/verifications');
    expect(screen.queryByTestId('booking-identity-hint')).not.toBeInTheDocument();
  });

  it('offers no way into the verifications to who may not decide on them', async () => {
    given(summaryWith(identity('Red', 'operator_decision_required')), 'Completo');
    renderStatus();

    expect(await screen.findByTestId('booking-identity-status')).toHaveTextContent("Un operatore deve decidere sulla verifica dell'identità.");
    expect(screen.queryByTestId('booking-identity-open-verifications')).not.toBeInTheDocument();
  });

  it('shows nothing for a stay the summary gives no identity item, even when another stay has one', async () => {
    given(summaryWith(identity('Red', 'identity_missing', OTHER_BOOKING_ID)), 'Completo');
    renderStatus();

    await vi.waitFor(() => expect(fetchComplianceSummary).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByTestId('booking-identity-status')).not.toBeInTheDocument();
  });

  it('does not ask for the summary without the permission to read the bookings', async () => {
    workspace.granted = [];
    given(summaryWith(identity('Red', 'identity_missing')), 'Completo');
    renderStatus();

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fetchComplianceSummary).not.toHaveBeenCalled();
    expect(screen.queryByTestId('booking-identity-status')).not.toBeInTheDocument();
  });
});
