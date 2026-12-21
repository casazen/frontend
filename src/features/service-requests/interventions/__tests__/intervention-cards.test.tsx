import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { expectNoAxeViolations } from '@/test/axe';
import type { ServiceRequest, ServiceRequestGroup } from '@/types/service-request';
import { InterventionCards } from '../intervention-cards';

vi.mock('@/queries/use-service-requests', () => ({ useWorkPhoto: () => ({ data: 'blob:photo', isError: false }) }));

const BASE: ServiceRequest = {
  id: 'sr-1',
  orgId: 'org-1',
  propertyId: 'prop-1',
  propertyName: 'FLORIDA ASCONA Room 10',
  propertyCity: 'Ascona',
  supplierOrgId: 'sup-1',
  supplierName: 'Quokka Housekeeping [TEST]',
  category: 'cleaning',
  urgency: 'Normal',
  status: 'Richiesto',
  chargeToGuest: false,
  createdAt: '2026-11-28T21:17:00Z',
  updatedAt: '2026-11-28T21:17:00Z',
  scheduledStart: '2026-12-01T09:30:00Z',
  scheduledEnd: '2026-12-01T11:30:00Z',
  stay: { bookingId: 'b-1', guestName: 'Luca La Malfa', checkIn: '2026-11-29', checkOut: '2026-12-01' },
  notes: '- cambio biancheria\n- pulizia generale\n- pulizia bagno\n- pulizia vetri',
  history: [{ status: 'Richiesto', at: '2026-11-28T21:17:00Z', actor: 'Host' }],
  availableActions: ['cancel'],
};

const GROUP: ServiceRequestGroup = {
  id: 'g-1',
  phase: 'PrimaryWindow',
  primaryDueAt: '2026-11-28T22:17:00Z',
  createdAt: '2026-11-28T21:17:00Z',
  members: [
    { requestId: 'r-1', role: 'Primary', supplierOrgId: 'sup-1', supplierName: 'Quokka Housekeeping [TEST]', status: 'Richiesto', tookTheJob: false },
    { requestId: 'r-2', role: 'Backup', supplierOrgId: 'sup-2', supplierName: 'Pulizie Rossi', status: 'Richiesto', tookTheJob: false },
  ],
};

function renderCards(overrides: Partial<ServiceRequest> = {}) {
  return render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter>
        <InterventionCards request={{ ...BASE, ...overrides }} />
      </MemoryRouter>
    </I18nextProvider>,
  );
}

const card = (name: string) => screen.getByRole('region', { name });
const hasCard = (name: string) => screen.queryByRole('region', { name }) !== null;

describe('the cards of an intervention (the page of the host)', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  afterEach(cleanup);

  it('InterventionCards_RequestedCleaning_IsWhenWhereSupplierPriceJobAndHistoryEachInItsCard', () => {
    renderCards();

    const when = card('Quando e dove');
    expect(within(when).getByText('martedì 1 dicembre 2026')).toBeInTheDocument();
    expect(within(when).getByText('10:30–12:30 · 2 ore')).toBeInTheDocument();
    expect(within(when).getByRole('link', { name: 'FLORIDA ASCONA Room 10 · Ascona' })).toHaveAttribute('href', expect.stringContaining('prop-1'));
    expect(within(when).getByTestId('intervention-stay-link')).toHaveTextContent('Luca La Malfa · dal 29 nov al 1 dic');
    expect(within(when).getByTestId('intervention-stay-link')).toHaveAttribute('href', '/app/short-rent/bookings/b-1');

    expect(within(card('Fornitore')).getByText('Quokka Housekeeping [TEST]')).toBeInTheDocument();
    expect(within(card('Prezzo')).getByTestId('intervention-price-tbd')).toHaveTextContent('Da definire con il fornitore');
    expect(within(card('Il lavoro')).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['cambio biancheria', 'pulizia generale', 'pulizia bagno', 'pulizia vetri']);
    expect(within(card('Cronologia')).getByText('Richiesta inviata')).toBeInTheDocument();
  });

  it('InterventionCards_WithoutAProperty_SaysWhereFromTheLocationWithNoPropertyLink', () => {
    renderCards({ propertyId: null, propertyName: null, propertyCity: null, stay: null, bookingId: null, location: 'Darsena, pontile B' });

    const when = card('Quando e dove');
    expect(within(when).getByTestId('intervention-no-property')).toHaveTextContent('Senza immobile · Darsena, pontile B');
    expect(within(when).queryByTestId('intervention-property-link')).not.toBeInTheDocument();
    expect(within(when).queryByTestId('intervention-stay-link')).not.toBeInTheDocument();
  });

  it('InterventionCards_NoPhotosNoGroupNoUrgency_HaveNoCardNorPillOfTheirOwn', () => {
    renderCards();

    expect(hasCard('Foto del lavoro')).toBe(false);
    expect(hasCard('Fornitori contattati')).toBe(false);
    expect(screen.queryByTestId('intervention-urgency')).not.toBeInTheDocument();
    expect(screen.queryByTestId('intervention-price-amount')).not.toBeInTheDocument();
  });

  it('InterventionCards_Price_IsTheBigNumberWithItsBasisAndTheWayItIsPaid', () => {
    renderCards({ status: 'PresoInCarico', price: { amountCents: 12050, basis: 'quoted' }, paymentMode: 'Online' });

    const price = card('Prezzo');
    expect(within(price).getByTestId('intervention-price-amount')).toHaveTextContent(/132,55/);
    expect(within(price).getByText('preventivo')).toBeInTheDocument();
    expect(within(price).getByText('Online, in CasaZen')).toBeInTheDocument();
    expect(within(price).queryByTestId('intervention-price-tbd')).not.toBeInTheDocument();
  });

  it('InterventionCards_PaymentMode_IsNotToldBeforeTheSupplierHasTakenTheJob', () => {
    renderCards({ status: 'Richiesto', price: { amountCents: 12000, basis: 'estimated' }, paymentMode: 'Online' });

    expect(within(card('Prezzo')).queryByText('Online, in CasaZen')).not.toBeInTheDocument();
  });

  it.each([
    ['High', 'Urgente'],
    ['Emergency', 'Emergenza'],
  ] as const)('InterventionCards_Urgency_%s_IsAPillWithAnIconAndTheWordInTheHeaderOfTheWhenCard', (urgency, word) => {
    renderCards({ urgency });

    const pill = within(card('Quando e dove')).getByTestId('intervention-urgency');
    expect(pill).toHaveTextContent(word);
    expect(pill.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('InterventionCards_RequestWithoutASchedule_SaysTheTimeIsToBeAgreed', () => {
    renderCards({ scheduledStart: null, scheduledEnd: null });

    expect(within(card('Quando e dove')).getByTestId('intervention-when-day')).toHaveTextContent('Da concordare');
  });

  it('InterventionCards_SupplierContact_AreLinksToCallAndToWrite', () => {
    renderCards({ supplierContact: { phone: '+41 91 123 45 67', email: 'info@quokka.test' } });

    const supplier = card('Fornitore');
    expect(within(supplier).getByTestId('intervention-supplier-phone')).toHaveAttribute('href', 'tel:+41911234567');
    expect(within(supplier).getByTestId('intervention-supplier-email')).toHaveAttribute('href', 'mailto:info@quokka.test');
  });

  it('InterventionCards_HabitualSupplierPhone_OpensItsWhatsAppChatWithTheRequestWritten', () => {
    renderCards({ supplierContact: { phone: '+41 91 123 45 67', hostOrigin: true } });

    const link = within(card('Fornitore')).getByRole('link', { name: /Scrivi su WhatsApp/ });
    const href = new URL(link.getAttribute('href') ?? '');
    expect(href.origin + href.pathname).toBe('https://wa.me/41911234567');
    expect(href.searchParams.get('text')).toMatch(/^Ciao, ti scrivo per la richiesta «Pulizie» per FLORIDA ASCONA Room 10 · Ascona, .+, che ti ho inviato su CasaZen\.$/);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('InterventionCards_MarketplaceSupplier_IsReachedOnlyInsideCasaZen', () => {
    renderCards({ supplierContact: { phone: '+41 91 123 45 67', hostOrigin: false } });

    expect(within(card('Fornitore')).getByTestId('intervention-supplier-phone')).toBeInTheDocument();
    expect(screen.queryByTestId('intervention-supplier-whatsapp')).not.toBeInTheDocument();
  });

  it('InterventionCards_SupplierOriginNotGiven_HasNoWhatsAppLink', () => {
    renderCards({ supplierContact: { phone: '+41 91 123 45 67' } });

    expect(screen.queryByTestId('intervention-supplier-whatsapp')).not.toBeInTheDocument();
  });

  it('InterventionCards_HabitualSupplierPhoneWhatsAppCannotOpen_HasNoWhatsAppLink', () => {
    renderCards({ supplierContact: { phone: 'chiamare in ufficio', hostOrigin: true } });

    expect(screen.queryByTestId('intervention-supplier-whatsapp')).not.toBeInTheDocument();
  });

  it('InterventionCards_SupplierWithoutContactOrName_ShowsNoLinkAndSaysTheNameIsNotGiven', () => {
    renderCards({ supplierName: null, supplierContact: null });

    const supplier = card('Fornitore');
    expect(within(supplier).getByText('Non indicato')).toBeInTheDocument();
    expect(within(supplier).queryByRole('link')).not.toBeInTheDocument();
  });

  it('InterventionCards_FreeTextNotes_StayOneParagraphAsWritten', () => {
    renderCards({ notes: 'Citofono guasto.\nChiamare prima di salire.' });

    const text = within(card('Il lavoro')).getByTestId('intervention-notes-text');
    expect(text).toHaveTextContent('Citofono guasto.');
    expect(text).toHaveTextContent('Chiamare prima di salire.');
    expect(within(card('Il lavoro')).queryByRole('list')).not.toBeInTheDocument();
  });

  it('InterventionCards_NothingToSayAboutTheJob_HasNoJobCard', () => {
    renderCards({ notes: null, serviceName: null, completionNotes: null });

    expect(hasCard('Il lavoro')).toBe(false);
  });

  it('InterventionCards_ServiceNameAndSupplierNotes_AddTheTypeAndWhatTheSupplierWrote', () => {
    renderCards({ notes: null, serviceName: 'Pulizia profonda', completionNotes: 'Lasciate le chiavi in cassetta.' });

    const work = card('Il lavoro');
    expect(within(work).getByText('Pulizie')).toBeInTheDocument();
    expect(within(work).getByText('Note del fornitore')).toBeInTheDocument();
    expect(within(work).getByTestId('intervention-completion-notes')).toHaveTextContent('Lasciate le chiavi in cassetta.');
  });

  it('InterventionCards_PhotosAndBackupSuppliers_AreCardsOnlyWhenTheRequestHasThem', () => {
    renderCards({ workPhotos: [{ id: 'p-1', url: '/photos/1', uploadedAt: '2026-12-01T11:00:00Z' }], group: GROUP });

    expect(within(card('Foto del lavoro')).getAllByTestId('intervention-photo')).toHaveLength(1);
    const group = card('Fornitori contattati');
    expect(within(group).getByTestId('intervention-group-members').className).not.toContain('ring-1');
    expect(within(group).getByText('Pulizie Rossi')).toBeInTheDocument();
  });

  it('InterventionCards_JobWithAList_ShowsTheProofInPlaceOfThePhotos', () => {
    renderCards({
      status: 'Completato',
      paymentMode: 'Manual',
      startedAt: '2026-12-01T09:30:00Z',
      requiredAfterPhotos: 2,
      requiredBeforePhotos: 1,
      checklist: [
        { id: 'cleaning.rooms', done: true, doneAt: '2026-12-01T10:00:00Z' },
        { id: 'cleaning.amenities', done: false, doneAt: null },
      ],
      workPhotos: [
        { id: 'p-1', url: '/photos/1', uploadedAt: '2026-12-01T09:31:00Z', phase: 'Before' },
        { id: 'p-2', url: '/photos/2', uploadedAt: '2026-12-01T11:00:00Z', phase: 'After' },
        { id: 'p-3', url: '/photos/3', uploadedAt: '2026-12-01T11:01:00Z', phase: 'After' },
      ],
    });

    const proof = card('Prova del lavoro');
    expect(hasCard('Foto del lavoro')).toBe(false);
    expect(within(proof).getByTestId('intervention-proof-progress')).toHaveTextContent('Foto all’arrivo 1 di 1 · Lista 1 di 2 · Foto finali 2 di 2');
    expect(within(proof).getByTestId('intervention-proof-summary')).toHaveTextContent('Asciugamani e kit di cortesia pronti');
    expect(within(proof).getByText('Fatto alle 1 dic, 11:00')).toBeInTheDocument();
    expect(within(proof).getAllByTestId('intervention-photo')).toHaveLength(3);
    expect(within(proof).getByTestId('intervention-proof-own-supplier')).toBeInTheDocument();
  });

  it('InterventionCards_GuestService_ExplainsWhyThereAreNoPhotos', () => {
    renderCards({
      status: 'Completato',
      proofKind: 'GuestService',
      requiredAfterPhotos: 0,
      checklist: [{ id: 'excursion.done', done: true, doneAt: '2026-12-01T10:00:00Z' }],
    });

    const proof = card('Prova del lavoro');
    expect(within(proof).getByTestId('intervention-proof-progress')).toHaveTextContent('Lista 1 di 1');
    expect(within(proof).getByTestId('intervention-proof-guest-note')).toHaveTextContent('niente foto delle persone');
  });

  it('InterventionCards_GuaranteedJob_DoesNotSendTheHostToTheSupplierForRefunds', () => {
    renderCards({
      status: 'Completato',
      requiresPrepayment: true,
      requiredAfterPhotos: 0,
      checklist: [{ id: 'linen.delivered', done: true, doneAt: '2026-12-01T10:00:00Z' }],
    });

    expect(within(card('Prova del lavoro')).getByTestId('intervention-proof-summary')).toHaveTextContent('Il fornitore ha spuntato tutta la lista.');
    expect(screen.queryByTestId('intervention-proof-own-supplier')).toBeNull();
  });

  it('InterventionCards_EverythingAtOnce_HasNoAccessibilityViolation', async () => {
    const { container } = renderCards({
      urgency: 'High',
      status: 'Completato',
      price: { amountCents: 12000, basis: 'final' },
      paymentMode: 'Manual',
      supplierContact: { phone: '+41 91 123 45 67', email: 'info@quokka.test' },
      completionNotes: 'Fatto.',
      workPhotos: [{ id: 'p-1', url: '/photos/1', uploadedAt: '2026-12-01T11:00:00Z' }],
      group: GROUP,
    });

    await expectNoAxeViolations(container);
  });
});
