import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { fetchComplianceSummary } from '@/api/compliance.api';
import { bookingsApi } from '@/api/bookings.api';
import { verificationApi } from '@/api/verification.api';
import type { AppContextKey } from '@/config/route-manifest';
import i18n from '@/i18n/config';
import { expectNoAxeViolations } from '@/test/axe';
import type { ComplianceSummaryItem, ComplianceSummaryResult } from '@/types/compliance.types';
import type { GuestCheckInSessionStatus } from '@/types/public-checkin.types';
import { BookingIdentityStatus } from '../booking-identity-status';

vi.mock('@/api/compliance.api', () => ({ fetchComplianceSummary: vi.fn() }));
vi.mock('@/api/bookings.api', () => ({ bookingsApi: { getCheckInSession: vi.fn() } }));
vi.mock('@/api/verification.api', () => ({
  verificationApi: { getEvidence: vi.fn(), getEvidencePicture: vi.fn(), requestNewPhoto: vi.fn(), recordVerification: vi.fn() },
}));

const featureFlags = vi.hoisted(() => ({ flags: {} as Record<string, boolean> }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: featureFlags.flags }) }));
const PHOTOS_ON = { checkInIdentityVerification: true, checkInIdentitySelfHosted: true, checkInIdentityReviewEvidence: true };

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
  featureFlags.flags = {};
  URL.createObjectURL = vi.fn(() => 'blob:evidence');
  URL.revokeObjectURL = vi.fn();
});

const EXPIRES = '2026-12-10T09:00:00Z';
const evidenceOfTheStay = [
  { id: 'e-frame-1', kind: 'frame', createdAt: '2026-12-08T09:00:00Z', expiresAt: EXPIRES },
  { id: 'e-portrait', kind: 'documentPortrait', createdAt: '2026-12-08T09:00:00Z', expiresAt: EXPIRES },
  { id: 'e-frame-2', kind: 'frame', createdAt: '2026-12-08T09:00:01Z', expiresAt: EXPIRES },
];

async function openTheReview() {
  workspace.granted = ['booking.read', 'verification.decision'];
  featureFlags.flags = PHOTOS_ON;
  given(summaryWith(identity('Red', 'operator_decision_required')), 'Completo');
  vi.mocked(verificationApi.getEvidence).mockResolvedValue(evidenceOfTheStay);
  vi.mocked(verificationApi.getEvidencePicture).mockResolvedValue(new Blob(['png'], { type: 'image/png' }));
  vi.mocked(verificationApi.recordVerification).mockResolvedValue(undefined);
  vi.mocked(verificationApi.requestNewPhoto).mockResolvedValue(undefined);
  renderStatus();
  fireEvent.click(await screen.findByRole('button', { name: 'Confronta le foto' }));
  const dialog = await screen.findByRole('dialog');
  await within(dialog).findByRole('img', { name: 'Foto del documento' });
  return dialog;
}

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

  it('sends a new link for the photos when the form was sent without a verified identity, never a check in person', async () => {
    workspace.granted = ['booking.read', 'verification.decision'];
    given(summaryWith(identity('Red', 'identity_missing')), 'Completo');
    vi.mocked(verificationApi.requestNewPhoto).mockResolvedValue(undefined);
    renderStatus();

    const block = await screen.findByTestId('booking-identity-status');
    expect(block).toHaveAttribute('data-light', 'red');
    expect(block).toHaveTextContent("L'arrivo è vicino e l'identità dell'ospite non è ancora verificata.");
    expect(await screen.findByTestId('booking-identity-hint')).toHaveTextContent(i18n.t('checkin.link.identity.linkClosed'));
    expect(block).not.toHaveTextContent(/di persona/);
    await expectNoAxeViolations(block);

    fireEvent.click(screen.getByRole('button', { name: 'Richiedi una nuova foto' }));
    await vi.waitFor(() => expect(verificationApi.requestNewPhoto).toHaveBeenCalledWith(BOOKING_ID));
  });

  it('tells who may not send the link who can, with no button', async () => {
    given(summaryWith(identity('Red', 'identity_missing')), 'Completo');
    renderStatus();

    expect(await screen.findByTestId('booking-identity-hint')).toHaveTextContent(i18n.t('checkin.link.identity.linkClosedAsk'));
    expect(screen.queryByTestId('booking-identity-request-photo')).not.toBeInTheDocument();
  });

  it('opens the document and the selfies side by side when the automatic check left the decision to a person', async () => {
    const dialog = await openTheReview();

    const pictures = within(dialog).getAllByTestId('identity-review-picture');
    expect(pictures.map((picture) => picture.getAttribute('data-kind'))).toEqual(['documentPortrait', 'frame', 'frame']);
    expect(within(dialog).getByRole('img', { name: 'Selfie 1' })).toBeInTheDocument();
    expect(await within(dialog).findByRole('img', { name: 'Selfie 2' })).toHaveAttribute('src', 'blob:evidence');
    expect(verificationApi.getEvidencePicture).toHaveBeenCalledWith(BOOKING_ID, 'e-portrait', expect.anything());
    expect(dialog).toHaveTextContent('Dopo la tua scelta le foto vengono cancellate.');
    await expectNoAxeViolations(dialog);
  });

  it('accepts the identity from the photos and closes them', async () => {
    const dialog = await openTheReview();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Accetta' }));

    await vi.waitFor(() => expect(verificationApi.recordVerification).toHaveBeenCalledWith(BOOKING_ID, { outcome: true }));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:evidence');
  });

  it('rejects the identity only with a reason', async () => {
    const dialog = await openTheReview();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Rifiuta' }));
    const confirm = within(dialog).getByRole('button', { name: 'Conferma il rifiuto' });
    expect(confirm).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText('Perché rifiuti la verifica? (obbligatorio)'), { target: { value: 'Non è la stessa persona' } });
    fireEvent.click(confirm);

    await vi.waitFor(() =>
      expect(verificationApi.recordVerification).toHaveBeenCalledWith(BOOKING_ID, { outcome: false, note: 'Non è la stessa persona' }),
    );
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('asks the guest for a new photo from the photos', async () => {
    const dialog = await openTheReview();

    fireEvent.click(within(dialog).getByRole('button', { name: 'Richiedi una nuova foto' }));

    await vi.waitFor(() => expect(verificationApi.requestNewPhoto).toHaveBeenCalledWith(BOOKING_ID));
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(verificationApi.recordVerification).not.toHaveBeenCalled();
  });

  it('keeps the way to the verifications when no photos were kept', async () => {
    workspace.granted = ['booking.read', 'verification.decision'];
    featureFlags.flags = PHOTOS_ON;
    given(summaryWith(identity('Red', 'operator_decision_required')), 'Completo');
    vi.mocked(verificationApi.getEvidence).mockResolvedValue([]);
    renderStatus();

    expect(await screen.findByRole('link', { name: 'Apri le verifiche' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Confronta le foto' })).not.toBeInTheDocument();
  });

  it('takes whoever may decide to the verifications when a person has to decide', async () => {
    workspace.granted = ['booking.read', 'booking.write', 'verification.decision'];
    given(summaryWith(identity('Red', 'operator_decision_required')), 'Completo');
    renderStatus();

    expect(await screen.findByRole('link', { name: 'Apri le verifiche' })).toHaveAttribute('href', `/app/short-rent/verifications?booking=${BOOKING_ID}`);
    expect(screen.queryByTestId('booking-identity-hint')).not.toBeInTheDocument();
    expect(verificationApi.getEvidence).not.toHaveBeenCalled();
  });

  it('lets whoever decides verify by hand a guest who has not done the check-in yet', async () => {
    workspace.granted = ['booking.read', 'verification.decision'];
    featureFlags.flags = { identityOperatorWorkbench: true };
    given(summaryWith(identity('Red', 'identity_missing')), 'InCompilazione');
    renderStatus();

    const link = await screen.findByRole('link', { name: 'Apri la verifica' });
    expect(link).toHaveAttribute('href', `/app/short-rent/verifications?booking=${BOOKING_ID}`);
    expect(screen.getByTestId('booking-identity-by-hand')).toHaveTextContent('verifica tu l\'identità');
    await expectNoAxeViolations(await screen.findByTestId('booking-identity-status'));
  });

  it('offers the verification by hand also with no check-in at all', async () => {
    workspace.granted = ['booking.read', 'verification.decision'];
    featureFlags.flags = { identityOperatorWorkbench: true };
    given(summaryWith(identity('Red', 'identity_missing')), null);
    renderStatus();

    expect(await screen.findByTestId('booking-identity-verify-by-hand')).toBeInTheDocument();
  });

  it.each([
    ['without the verification desk', ['booking.read', 'verification.decision'], {}],
    ['to who may not decide', ['booking.read'], { identityOperatorWorkbench: true }],
  ])('offers no verification by hand %s', async (_case, granted, flags) => {
    workspace.granted = granted;
    featureFlags.flags = flags;
    given(summaryWith(identity('Red', 'identity_missing')), 'InCompilazione');
    renderStatus();

    await screen.findByTestId('booking-identity-status');
    expect(screen.queryByTestId('booking-identity-verify-by-hand')).not.toBeInTheDocument();
  });

  it('does not offer it once the identity is verified', async () => {
    workspace.granted = ['booking.read', 'verification.decision'];
    featureFlags.flags = { identityOperatorWorkbench: true };
    given(summaryWith(identity('Green', 'identity_verified')), 'Completo');
    renderStatus();

    await screen.findByTestId('booking-identity-status');
    expect(screen.queryByTestId('booking-identity-verify-by-hand')).not.toBeInTheDocument();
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
