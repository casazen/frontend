import { describe, it, expect, vi, afterEach, beforeAll, beforeEach } from 'vitest';
import { act, cleanup, configure, render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AxiosError, AxiosHeaders } from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';
import { toast } from 'sonner';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import { CheckInPage } from '../checkin-page';
import { publicCheckinApi } from '@/api/checkin.api';
import type { PublicCheckInContextDto, PublicCheckInGuestPrefill } from '@/types/public-checkin.types';

vi.mock('@/api/checkin.api', () => ({
  publicCheckinApi: { getContext: vi.fn(), requestInvoice: vi.fn(), readDocument: vi.fn(), submit: vi.fn(), searchCodes: vi.fn(), setLanguage: vi.fn() },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const TOKEN = 'tok-123';

const FORM_TEST_TIMEOUT_MS = 30_000;

configure({ asyncUtilTimeout: 15_000 });

const booker: PublicCheckInGuestPrefill = {
  type: 'SingleGuest',
  firstName: 'Mario',
  lastName: 'Rossi',
  gender: null,
  dateOfBirth: null,
  bornInItaly: null,
  birthComuneName: '',
  birthCountryName: '',
  citizenshipName: '',
  documentNumberMasked: null,
  documentIssuePlaceName: '',
};

const openContext: PublicCheckInContextDto = {
  completed: false,
  status: 'InCompilazione',
  sessionId: '11111111-1111-1111-1111-111111111111',
  propertyName: 'Villa Demo',
  checkInDate: '2026-10-10T00:00:00Z',
  checkOutDate: '2026-10-12T00:00:00Z',
  declaredGuests: 1,
  guests: [booker],
  availableCodeTables: [],
};

function httpError(status: number, data?: unknown): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, {}, {
    status,
    data,
    statusText: '',
    headers: {},
    config,
  });
}

function renderPage(search = '', { checkInSoftOptIn = false } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const view = render(
    createElement(
      FeatureFlagsContext.Provider,
      { value: { flags: { ...DEFAULT_FEATURE_FLAGS, checkInSoftOptIn }, isLoading: false } },
      createElement(
        QueryClientProvider,
        { client },
        createElement(
          MemoryRouter,
          { initialEntries: [`/checkin/${TOKEN}${search}`] },
          createElement(Routes, null, createElement(Route, { path: '/checkin/:token', element: createElement(CheckInPage) })),
        ),
      ),
    ),
  );
  return { ...view, client };
}

function guestCard(index: number) {
  return within(screen.getByTestId(`stay-guest-${index}`));
}

function change(scope: ReturnType<typeof within>, label: RegExp, value: string) {
  fireEvent.change(scope.getByLabelText(label), { target: { value } });
}

interface GuestInput {
  firstName: string;
  lastName?: string;
  gender?: string;
  dateOfBirth?: string;
  bornIn?: 'yes' | 'no';
  place?: string;
}

function fillGuest(index: number, guest: GuestInput) {
  if (!screen.queryByTestId(`stay-guest-${index}`) && screen.queryByTestId('checkin-document-step')) {
    fireEvent.click(screen.getByTestId('checkin-enter-manually'));
  }
  const card = guestCard(index);
  change(card, /^Nome/, guest.firstName);
  change(card, /^Cognome/, guest.lastName ?? 'Bianchi');
  change(card, /^Sesso/, guest.gender ?? 'Female');
  change(card, /^Data di nascita/, guest.dateOfBirth ?? '1992-03-08');
  change(card, /^Luogo di nascita/, guest.bornIn ?? 'yes');
  if ((guest.bornIn ?? 'yes') === 'yes') {
    change(card, /^Comune di nascita/, guest.place ?? 'Firenze');
    change(card, /^Provincia/, 'FI');
  } else {
    change(card, /^Stato di nascita/, guest.place ?? 'Francia');
  }
  change(card, /^Cittadinanza/, 'Italia');
}

async function formReady() {
  await screen.findByTestId('checkin-page');
  if (screen.queryByTestId('checkin-document-step')) {
    fireEvent.click(screen.getByTestId('checkin-enter-manually'));
  }
  await waitFor(() => expect(guestCard(0).getByLabelText(/^Nome/)).toHaveValue('Mario'));
}

async function goToDocuments() {
  await screen.findByTestId('stay-guest-0-document');
}

function fillDocument(index: number) {
  const card = within(screen.getByTestId(`stay-guest-${index}-document`));
  change(card, /^Tipo documento/, 'IdentityCard');
  change(card, /^Numero documento/, 'CA12345AB');
  change(card, /^Luogo di rilascio/, 'Firenze');
}

async function acceptAndSubmit() {
  await goToConsents();
  acknowledgePrivacy();
    fireEvent.click(screen.getByTestId('checkin-submit'));
}

async function goToConsents() {
  fireEvent.click(screen.getByTestId('checkin-next'));
  await screen.findByTestId('checkin-privacy-notice');
}

function acknowledgePrivacy() {
  fireEvent.click(within(screen.getByTestId('checkin-privacy-notice')).getByRole('checkbox'));
}

async function submitSingleGuest() {
  await screen.findByTestId('checkin-page');
  fillGuest(0, { firstName: 'Giulia' });
  await goToDocuments();
  fillDocument(0);
  await acceptAndSubmit();
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});

afterEach(async () => {
  cleanup();
  await i18n.changeLanguage('it');
  document.documentElement.lang = 'it';
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(publicCheckinApi.getContext).mockResolvedValue(openContext);
  vi.mocked(publicCheckinApi.searchCodes).mockResolvedValue([]);
});

describe('CheckInPage', () => {
  it('consentStep_alloggiatiIsALegalObligation_requiresAcknowledgementBeforeSubmitting', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
    vi.mocked(publicCheckinApi.getContext).mockResolvedValue({ ...openContext, privacyNoticeVersion: 'notice-2026-10' });
    vi.mocked(publicCheckinApi.submit).mockResolvedValue({ sessionId: openContext.sessionId!, message: 'ok' });
    renderPage();
    await screen.findByTestId('checkin-page');
    fillGuest(0, { firstName: 'Giulia' });
    await goToDocuments();
    fillDocument(0);
    await goToConsents();

    const notice = screen.getByTestId('checkin-privacy-notice');
    expect(notice).toHaveTextContent('obbligo di legge (art. 109 TULPS)');
    expect(notice).toHaveTextContent("art. 6, par. 1, lett. c) del GDPR e non richiede il tuo consenso");
    expect(notice).toHaveTextContent('Versione dell’informativa: notice-2026-10');
    expect(within(notice).getByRole('checkbox')).not.toBeChecked();
    expect(screen.getByTestId('checkin-submit')).toBeDisabled();
    expect(screen.getByTestId('checkin-submit-hint')).toHaveTextContent('spunta prima le caselle obbligatorie');
    expect(screen.getByTestId('checkin-submit')).toHaveAttribute('aria-describedby', 'checkin-submit-hint');

    acknowledgePrivacy();
    expect(screen.queryByTestId('checkin-submit-hint')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('checkin-submit'));

    await waitFor(() => expect(publicCheckinApi.submit).toHaveBeenCalledTimes(1));
    const [, payload] = vi.mocked(publicCheckinApi.submit).mock.calls[0];
    expect(payload).not.toHaveProperty('gdprConsent');
    expect(payload.marketingConsentEmail).toBe(false);
    expect(payload.marketingConsentWhatsApp).toBe(false);
    expect(payload.marketingObjection).toBe(false);
  });

  it('marketingConsent_flagOff_isTheSingleBoxOfBefore_neverPreTickedAndSentOnlyOnceTicked', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
    vi.mocked(publicCheckinApi.getContext).mockResolvedValue({ ...openContext, marketingConsentVersion: 'marketing-2026-10' });
    vi.mocked(publicCheckinApi.submit).mockResolvedValue({ sessionId: openContext.sessionId!, message: 'ok' });
    renderPage();
    await screen.findByTestId('checkin-page');
    fillGuest(0, { firstName: 'Giulia' });
    await goToDocuments();
    fillDocument(0);
    await goToConsents();

    const marketing = screen.getByTestId('checkin-marketing-consent');
    expect(marketing).toHaveTextContent('Facoltativo. Versione del testo: marketing-2026-10');
    expect(marketing).toHaveTextContent('Consenso al marketing (facoltativo)');
    expect(screen.queryByTestId('checkin-soft-opt-in')).not.toBeInTheDocument();
    const checkboxes = within(marketing).getAllByRole('checkbox');
    expect(checkboxes).toHaveLength(1);
    expect(checkboxes[0]).not.toBeChecked();
    expect(marketing).toHaveTextContent('Desidero ricevere comunicazioni promozionali.');
    expect(screen.queryByLabelText(/il tuo indirizzo email/i)).not.toBeInTheDocument();
    fireEvent.click(checkboxes[0]);
    expect(checkboxes[0]).toBeChecked();

    acknowledgePrivacy();
    fireEvent.click(screen.getByTestId('checkin-submit'));

    await waitFor(() => expect(publicCheckinApi.submit).toHaveBeenCalledTimes(1));
    const payload = vi.mocked(publicCheckinApi.submit).mock.calls[0][1];
    expect(payload.marketingConsentWhatsApp).toBe(true);
    expect(payload.marketingConsentEmail).toBe(false);
    expect(payload.marketingEmail).toBeNull();
    expect(payload.marketingObjection).toBe(false);
  });

  it('softOptIn_noticeForTheGuestWhoBooked_hasOnlyAnUntickedObjectionAndSendsNoObjection', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
    vi.mocked(publicCheckinApi.getContext).mockResolvedValue({
      ...openContext,
      softOptInNoticeVersion: 'soft-2026-12',
      marketingConsentVersion: 'marketing-2026-10',
    });
    vi.mocked(publicCheckinApi.submit).mockResolvedValue({ sessionId: openContext.sessionId!, message: 'ok' });
    renderPage('', { checkInSoftOptIn: true });
    await screen.findByTestId('checkin-page');
    fillGuest(0, { firstName: 'Giulia' });
    await goToDocuments();
    fillDocument(0);
    await goToConsents();

    const softOptIn = screen.getByTestId('checkin-soft-opt-in');
    expect(softOptIn).toHaveTextContent('Offerte per chi ha prenotato');
    expect(softOptIn).toHaveTextContent('Non serve confermare nulla');
    expect(softOptIn).toHaveTextContent("Versione dell'informativa: soft-2026-12");
    const objection = within(softOptIn).getByRole('checkbox', { name: 'Non voglio ricevere offerte e novità' });
    expect(objection).not.toBeChecked();
    expect(within(softOptIn).getAllByRole('checkbox')).toHaveLength(1);
    const companions = screen.getByTestId('checkin-marketing-consent');
    expect(companions).toHaveTextContent('Altri ospiti: offerte via email (facoltativo)');
    expect(within(companions).getByRole('checkbox')).not.toBeChecked();

    fireEvent.change(within(softOptIn).getByLabelText(/indirizzo email per le offerte/i), { target: { value: ' Vera.Ospite@Example.it ' } });
    acknowledgePrivacy();
    fireEvent.click(screen.getByTestId('checkin-submit'));

    await waitFor(() => expect(publicCheckinApi.submit).toHaveBeenCalledTimes(1));
    const payload = vi.mocked(publicCheckinApi.submit).mock.calls[0][1];
    expect(payload.marketingObjection).toBe(false);
    expect(payload.softOptInEmail).toBe('Vera.Ospite@Example.it');
    expect(payload.marketingConsentEmail).toBe(false);
    expect(payload.marketingConsentWhatsApp).toBe(false);
  });

  it('softOptIn_objectionTicked_isSentAndDropsTheAddressTypedForTheOffers', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
    vi.mocked(publicCheckinApi.getContext).mockResolvedValue({ ...openContext, softOptInNoticeVersion: 'soft-2026-12' });
    vi.mocked(publicCheckinApi.submit).mockResolvedValue({ sessionId: openContext.sessionId!, message: 'ok' });
    renderPage('', { checkInSoftOptIn: true });
    await screen.findByTestId('checkin-page');
    fillGuest(0, { firstName: 'Giulia' });
    await goToDocuments();
    fillDocument(0);
    await goToConsents();

    const softOptIn = screen.getByTestId('checkin-soft-opt-in');
    fireEvent.change(within(softOptIn).getByLabelText(/indirizzo email per le offerte/i), { target: { value: 'vera@example.it' } });
    fireEvent.click(within(softOptIn).getByRole('checkbox', { name: 'Non voglio ricevere offerte e novità' }));
    expect(within(softOptIn).queryByLabelText(/indirizzo email per le offerte/i)).not.toBeInTheDocument();
    acknowledgePrivacy();
    fireEvent.click(screen.getByTestId('checkin-submit'));

    await waitFor(() => expect(publicCheckinApi.submit).toHaveBeenCalledTimes(1));
    const payload = vi.mocked(publicCheckinApi.submit).mock.calls[0][1];
    expect(payload.marketingObjection).toBe(true);
    expect(payload.softOptInEmail).toBeNull();
    expect(payload.marketingConsentEmail).toBe(false);
  });

  it('companionConsent_tickedWithTheAddress_isSentBesideTheSoftOptInOfTheGuestWhoBooked', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
    vi.mocked(publicCheckinApi.getContext).mockResolvedValue({
      ...openContext,
      softOptInNoticeVersion: 'soft-2026-12',
      marketingConsentVersion: 'marketing-2026-10',
    });
    vi.mocked(publicCheckinApi.submit).mockResolvedValue({ sessionId: openContext.sessionId!, message: 'ok' });
    renderPage('', { checkInSoftOptIn: true });
    await screen.findByTestId('checkin-page');
    fillGuest(0, { firstName: 'Giulia' });
    await goToDocuments();
    fillDocument(0);
    await goToConsents();

    const companions = screen.getByTestId('checkin-marketing-consent');
    fireEvent.click(within(companions).getByRole('checkbox'));
    const address = await within(companions).findByLabelText(/il tuo indirizzo email/i);
    fireEvent.change(address, { target: { value: 'non-un-indirizzo' } });
    acknowledgePrivacy();
    fireEvent.click(screen.getByTestId('checkin-submit'));

    expect(await within(companions).findByText(/inserisci un indirizzo email valido/i)).toBeInTheDocument();
    expect(publicCheckinApi.submit).not.toHaveBeenCalled();

    fireEvent.change(address, { target: { value: 'compagna@example.it' } });
    fireEvent.click(screen.getByTestId('checkin-submit'));

    await waitFor(() => expect(publicCheckinApi.submit).toHaveBeenCalledTimes(1));
    const payload = vi.mocked(publicCheckinApi.submit).mock.calls[0][1];
    expect(payload.marketingConsentEmail).toBe(true);
    expect(payload.marketingEmail).toBe('compagna@example.it');
    expect(payload.marketingConsentWhatsApp).toBe(false);
    expect(payload.marketingObjection).toBe(false);
    expect(payload.softOptInEmail).toBeNull();
  });

  it('softOptIn_flagOff_showsNoNoticeAndNoObjectionEvenWithAVersionInTheContext', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
    vi.mocked(publicCheckinApi.getContext).mockResolvedValue({
      ...openContext,
      softOptInNoticeVersion: 'soft-2026-12',
      marketingConsentVersion: 'marketing-2026-10',
    });
    renderPage();
    await screen.findByTestId('checkin-page');
    fillGuest(0, { firstName: 'Giulia' });
    await goToDocuments();
    fillDocument(0);
    await goToConsents();

    expect(screen.queryByTestId('checkin-soft-opt-in')).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Non voglio ricevere offerte e novità' })).not.toBeInTheDocument();
    expect(screen.getByTestId('checkin-marketing-consent')).toHaveTextContent('Consenso al marketing (facoltativo)');
  });

  it('marketingConsent_versionNotConfigured_isNotOffered', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
    renderPage();
    await screen.findByTestId('checkin-page');
    fillGuest(0, { firstName: 'Giulia' });
    await goToDocuments();
    fillDocument(0);
    await goToConsents();

    expect(screen.queryByTestId('checkin-marketing-consent')).not.toBeInTheDocument();
    expect(screen.getByTestId('checkin-privacy-notice')).not.toHaveTextContent('Versione dell’informativa');
  });

  it('genderSelect_openSession_offersOnlyAlloggiatiValues', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
    renderPage();
    await screen.findByTestId('checkin-document-step');
    fireEvent.click(screen.getByTestId('checkin-enter-manually'));
    await screen.findByTestId('stay-guest-0');

    const select = guestCard(0).getByLabelText(/^Sesso/) as HTMLSelectElement;

    expect(Array.from(select.options).map((option) => option.value)).toEqual(['', 'Male', 'Female']);
    expect(Array.from(select.options).map((option) => option.textContent)).toEqual(['Seleziona', 'Maschio', 'Femmina']);
  });

  it('next_missingRequiredFields_showsErrorOnEachFieldAndStaysOnStep', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
    vi.mocked(publicCheckinApi.getContext).mockResolvedValue({
      ...openContext,
      guests: [{ ...booker, firstName: '', lastName: '' }],
    });
    renderPage();
    await screen.findByTestId('checkin-document-step');
    fireEvent.click(screen.getByTestId('checkin-enter-manually'));
    await screen.findByTestId('stay-guest-0');

    fireEvent.click(screen.getByTestId('checkin-next'));

    expect(await screen.findByText('Seleziona il sesso')).toBeInTheDocument();
    expect(screen.getByText('Nome obbligatorio')).toBeInTheDocument();
    expect(screen.getByText('Data di nascita obbligatoria')).toBeInTheDocument();
    expect(screen.getByText("Indica se l'ospite è nato in Italia o all'estero")).toBeInTheDocument();
    expect(screen.getByText('Cittadinanza obbligatoria')).toBeInTheDocument();
    const gender = guestCard(0).getByLabelText(/^Sesso/);
    expect(gender).toHaveAttribute('aria-invalid', 'true');
    expect(gender).toHaveAttribute('aria-describedby', 'guest-0-gender-error');
    expect(screen.getByTestId('stay-guest-0-document')).toBeInTheDocument();
  });

  it('bornInItaly_conditionalFields_comuneAndProvinceInItalyStateAbroad', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
    renderPage();
    await screen.findByTestId('checkin-document-step');
    fireEvent.click(screen.getByTestId('checkin-enter-manually'));
    await screen.findByTestId('stay-guest-0');
    const card = guestCard(0);

    change(card, /^Luogo di nascita/, 'yes');
    expect(card.getByLabelText(/^Comune di nascita/)).toBeInTheDocument();
    expect(card.getByLabelText(/^Provincia/)).toBeInTheDocument();
    expect(card.queryByLabelText(/^Stato di nascita/)).not.toBeInTheDocument();

    change(card, /^Luogo di nascita/, 'no');
    expect(card.getByLabelText(/^Stato di nascita/)).toBeInTheDocument();
    expect(card.queryByLabelText(/^Comune di nascita/)).not.toBeInTheDocument();
  });

  it.each([
    { bookedType: 'HeadOfFamily' as const, head: 'HeadOfFamily', member: 'FamilyMember', headLabel: 'Capofamiglia', memberLabel: 'Familiare' },
    { bookedType: 'SingleGuest' as const, head: 'HeadOfGroup', member: 'GroupMember', headLabel: 'Capogruppo', memberLabel: 'Membro del gruppo' },
  ])('submits $head with one entry per guest and document details only for the head', { timeout: FORM_TEST_TIMEOUT_MS }, async ({ bookedType, head, member, headLabel, memberLabel }) => {
    vi.mocked(publicCheckinApi.getContext).mockResolvedValue({
      ...openContext,
      declaredGuests: 3,
      guests: [{ ...booker, type: bookedType }],
    });
    vi.mocked(publicCheckinApi.submit).mockResolvedValue({ sessionId: openContext.sessionId!, message: 'ok' });
    renderPage();
    await screen.findByTestId('checkin-document-step');
    fireEvent.click(screen.getByTestId('checkin-enter-manually'));
    await screen.findByTestId('stay-guest-2');

    expect(screen.getByTestId('stay-guest-0-type')).toHaveTextContent(headLabel);
    expect(screen.getByTestId('stay-guest-1-type')).toHaveTextContent(memberLabel);
    expect(screen.getByTestId('stay-guest-2-type')).toHaveTextContent(memberLabel);
    fillGuest(0, { firstName: 'Giulia', dateOfBirth: '1982-05-01' });
    fillGuest(1, { firstName: 'Marco', gender: 'Male', dateOfBirth: '2018-07-21', bornIn: 'no', place: 'Francia' });
    fillGuest(2, { firstName: 'Anna', dateOfBirth: '1950-01-02' });
    expect(screen.getByTestId('stay-guest-1-minor')).toHaveTextContent('Minore');
    expect(screen.queryByTestId('stay-guest-0-minor')).not.toBeInTheDocument();

    await goToDocuments();
    expect(screen.queryByTestId('stay-guest-1-document')).not.toBeInTheDocument();
    expect(screen.queryByTestId('stay-guest-2-document')).not.toBeInTheDocument();
    fillDocument(0);
    await acceptAndSubmit();

    await waitFor(() => expect(publicCheckinApi.submit).toHaveBeenCalledTimes(1));
    const [token, payload] = vi.mocked(publicCheckinApi.submit).mock.calls[0];
    expect(token).toBe(TOKEN);
    expect(payload.guests.map((g) => g.type)).toEqual([head, member, member]);
    expect(payload.guests.map((g) => g.firstName)).toEqual(['Giulia', 'Marco', 'Anna']);
    expect(payload.guests[0]).toMatchObject({ documentType: 'IdentityCard', documentNumber: 'CA12345AB', documentIssuePlaceName: 'Firenze' });
    expect(payload.guests[1]).toMatchObject({
      bornInItaly: false,
      birthCountryName: 'Francia',
      birthComuneName: '',
      documentType: null,
      documentNumber: null,
    });
    expect(payload.guests[2]).toMatchObject({ bornInItaly: true, birthComuneName: 'Firenze', birthProvince: 'FI', documentNumber: null });
    expect(await screen.findByText('Check-in completato!')).toBeInTheDocument();
  });

  it('addGuestAndStayKind_changesTheKindOfTheOtherGuests', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
    vi.mocked(publicCheckinApi.getContext).mockResolvedValue({ ...openContext, declaredGuests: 2 });
    renderPage();
    await screen.findByTestId('checkin-document-step');
    fireEvent.click(screen.getByTestId('checkin-enter-manually'));
    await screen.findByTestId('stay-guest-0');

    expect(screen.getByTestId('stay-guest-0-type')).toHaveTextContent('Capogruppo');
    expect(screen.getByTestId('stay-guest-1-type')).toHaveTextContent('Membro del gruppo');
    expect(screen.queryByTestId('stay-guest-1-document')).not.toBeInTheDocument();
    expect(screen.queryByTestId('checkin-add-guest')).not.toBeInTheDocument();

    change(guestCard(0), /^Chi soggiorna/, 'SingleGuest');
    expect(await screen.findByTestId('stay-guest-1-type')).toHaveTextContent('Ospite singolo');
    expect(screen.queryByTestId('checkin-guest-count-mismatch')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('stay-guest-1-remove'));
    expect(screen.getByTestId('checkin-guest-count-mismatch')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('checkin-add-guest'));
    expect(await screen.findByTestId('stay-guest-1-type')).toHaveTextContent('Ospite singolo');
  });

  it('next_familyWithOnlyTheHead_showsTheCompositionErrorOnTheKind', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
    renderPage();
    await screen.findByTestId('checkin-document-step');
    fireEvent.click(screen.getByTestId('checkin-enter-manually'));
    await screen.findByTestId('stay-guest-0');
    change(guestCard(0), /^Chi soggiorna/, 'HeadOfFamily');
    fillGuest(0, { firstName: 'Giulia' });

    fireEvent.click(screen.getByTestId('checkin-next'));

    expect(await screen.findByText(/Aggiungi almeno un familiare o un membro del gruppo/)).toBeInTheDocument();
    expect(screen.getByTestId('stay-guest-0-document')).toBeInTheDocument();
  });

  it('codeTablesImported_choosingAnOfficialEntry_sendsItsCode', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
    vi.mocked(publicCheckinApi.getContext).mockResolvedValue({ ...openContext, availableCodeTables: ['Comuni', 'Stati'] });
    vi.mocked(publicCheckinApi.searchCodes).mockImplementation(async (_token, list) => {
      if (list === 'stati') return [{ table: 'Stati', code: '100000100', description: 'ITALIA', citizenshipLabel: 'Italiano' }];
      if (list === 'comuni' || list === 'luoghi') return [{ table: 'Comuni', code: '900000001', description: 'TEST Firenze', province: 'FI' }];
      return [];
    });
    vi.mocked(publicCheckinApi.submit).mockResolvedValue({ sessionId: openContext.sessionId!, message: 'ok' });
    renderPage();
    await screen.findByTestId('checkin-document-step');
    fireEvent.click(screen.getByTestId('checkin-enter-manually'));
    await screen.findByTestId('stay-guest-0');
    fillGuest(0, { firstName: 'Giulia', place: 'TE' });

    await waitFor(() => expect(publicCheckinApi.searchCodes).toHaveBeenCalledWith(TOKEN, 'comuni', 'TE'));
    fireEvent.focus(guestCard(0).getByLabelText(/^Comune di nascita/));
    fireEvent.click(await screen.findByRole('option', { name: 'TEST Firenze (FI)' }));
    expect(await screen.findByTestId('guest-0-birthComuneName-code')).toHaveTextContent('900000001');
    fireEvent.focus(guestCard(0).getByLabelText(/^Cittadinanza/));
    fireEvent.click(await guestCard(0).findByRole('option', { name: 'Italiano' }));

    await goToDocuments();
    fillDocument(0);
    fireEvent.focus(within(screen.getByTestId('stay-guest-0-document')).getByLabelText(/^Luogo di rilascio/));
    fireEvent.click(await screen.findByRole('option', { name: 'TEST Firenze (FI)' }));
    await acceptAndSubmit();

    await waitFor(() => expect(publicCheckinApi.submit).toHaveBeenCalledTimes(1));
    const [, payload] = vi.mocked(publicCheckinApi.submit).mock.calls[0];
    expect(payload.guests[0]).toMatchObject({ birthComuneName: 'TEST Firenze', birthComuneCode: '900000001', birthProvince: 'FI' });
  });

  it('submit_serverValidationProblem_showsServerErrorsOnTheirGuestFields', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
    vi.mocked(publicCheckinApi.submit).mockRejectedValue(
      httpError(400, {
        code: 'validation_error',
        errors: {
          'Guests[0].Gender': ['Seleziona maschio o femmina: sono gli unici valori accettati da Alloggiati Web.'],
          'Guests[0].DocumentNumber': ['Campo obbligatorio.'],
        },
      }),
    );
    renderPage();

    await submitSingleGuest();

    expect(
      await screen.findByText('Seleziona maschio o femmina: sono gli unici valori accettati da Alloggiati Web.'),
    ).toBeInTheDocument();
    expect(guestCard(0).getByLabelText(/^Sesso/)).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByTestId('checkin-submit-error')).toHaveTextContent('correggi i campi evidenziati');

    const document = within(await screen.findByTestId('stay-guest-0-document'));
    expect(document.getByText('Campo obbligatorio.')).toBeInTheDocument();
    expect(document.getByLabelText(/^Numero documento/)).toHaveAttribute('aria-invalid', 'true');
  });

  it('submit_errorWithoutFieldErrors_showsProblemMessageInline', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
    vi.mocked(publicCheckinApi.submit).mockRejectedValue(
      httpError(400, { code: 'bad_request', detail: 'Richiesta non valida per questo soggiorno.' }),
    );
    renderPage();

    await submitSingleGuest();

    expect(await screen.findByTestId('checkin-submit-error')).toHaveTextContent('Richiesta non valida per questo soggiorno.');
  });

  it('submit_alreadySubmittedConflict_showsAlreadyCompletedState', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
    vi.mocked(publicCheckinApi.submit).mockRejectedValue(
      httpError(409, { code: 'checkin_already_submitted', detail: 'Il check-in è già stato completato.' }),
    );
    renderPage();
    await screen.findByTestId('checkin-page');
    vi.mocked(publicCheckinApi.getContext).mockResolvedValue({ completed: true, status: 'AlloggiatiInviato' });

    fillGuest(0, { firstName: 'Giulia' });
    await goToDocuments();
    fillDocument(0);
    await acceptAndSubmit();

    expect(await screen.findByText('Check-in già completato')).toBeInTheDocument();
  });

  it('completedContext_showsAlreadyCompletedWithoutFormOrGuestData', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
    vi.mocked(publicCheckinApi.getContext).mockResolvedValue({ completed: true, status: 'Completo' });

    renderPage();

    expect(await screen.findByText('Check-in già completato')).toBeInTheDocument();
    expect(screen.getByText(/non vengono più mostrati/)).toBeInTheDocument();
    expect(screen.queryByTestId('guest-data-form')).not.toBeInTheDocument();
    expect(screen.queryByText('Link non valido')).not.toBeInTheDocument();
  });

  it('shows the document correction request in the guest check-in', async () => {
    vi.mocked(publicCheckinApi.getContext).mockResolvedValue({ ...openContext, documentCorrectionNeeded: true });
    renderPage();

    expect(await screen.findByTestId('guest-document-correction')).toHaveTextContent('Correggi il numero del documento');
  });

  it('prefill_maskedDocumentNumber_isShownAsHintAndNeverPrefilled', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
    vi.mocked(publicCheckinApi.getContext).mockResolvedValue({
      ...openContext,
      guests: [
        {
          ...booker,
          gender: 'Male',
          dateOfBirth: '1985-03-10T00:00:00Z',
          bornInItaly: true,
          birthComuneName: 'Milano',
          birthProvince: 'MI',
          citizenshipName: 'Italia',
          documentType: 'Passport',
          documentNumberMasked: '*****456',
          documentIssuePlaceName: 'Milano',
        },
      ],
    });
    renderPage();
    await screen.findByTestId('checkin-document-step');
    fireEvent.click(screen.getByTestId('checkin-enter-manually'));
    await screen.findByTestId('stay-guest-0');
    await waitFor(() => expect(guestCard(0).getByLabelText(/^Sesso/)).toHaveValue('Male'));

    await goToDocuments();

    const document = within(screen.getByTestId('stay-guest-0-document'));
    expect(document.getByLabelText(/^Numero documento/)).toHaveValue('');
    expect(screen.getByTestId('stay-guest-0-document-on-file')).toHaveTextContent('*****456');
    expect(document.getByLabelText(/^Tipo documento/)).toHaveValue('Passport');
  });

  describe('five languages (NF-40)', () => {
    it('language_ApiResolvedGerman_OpensInGermanWithTheChoiceShown', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      vi.mocked(publicCheckinApi.getContext).mockResolvedValue({
        ...openContext,
        language: 'de',
        supportedLanguages: ['it', 'en', 'de', 'fr', 'es'],
      });
      renderPage();

      expect(await screen.findByRole('heading', { name: 'Gäste-Check-in' })).toBeInTheDocument();
      fireEvent.click(screen.getByTestId('checkin-enter-manually'));
      expect(screen.getByLabelText('Sprache')).toHaveValue('de');
      expect(document.documentElement.lang).toBe('de');
      expect(guestCard(0).getByLabelText(/^Vorname/)).toBeInTheDocument();
      expect(publicCheckinApi.setLanguage).not.toHaveBeenCalled();
    });

    it('language_Switcher_OffersFiveLanguagesInTheirOwnNamesWithTheirLangAndFortyFourPixels', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      renderPage();
      const select = (await screen.findByLabelText('Lingua')) as HTMLSelectElement;

      expect(Array.from(select.options).map((option) => option.textContent)).toEqual([
        'Italiano',
        'English',
        'Deutsch',
        'Français',
        'Español',
      ]);
      expect(Array.from(select.options).map((option) => option.lang)).toEqual(['it', 'en', 'de', 'fr', 'es']);
      expect(select.className).toContain('h-11');
    });

    it('language_Choosing_SavesItChangesThePageAndLeavesTheLanguageOfTheAppStored', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      localStorage.removeItem('casazen.locale');
      vi.mocked(publicCheckinApi.setLanguage).mockResolvedValue({ language: 'fr' });
      const view = renderPage();
      const select = await screen.findByLabelText('Lingua');

      fireEvent.change(select, { target: { value: 'fr' } });

      expect(await screen.findByRole('heading', { name: 'Check-in des invités' })).toBeInTheDocument();
      expect(publicCheckinApi.setLanguage).toHaveBeenCalledWith(TOKEN, 'fr');
      expect(document.documentElement.lang).toBe('fr');
      expect(localStorage.getItem('casazen.locale')).toBeNull();

      view.unmount();
      await waitFor(() => expect(i18n.language).toBe('it'));
      expect(localStorage.getItem('casazen.locale')).toBeNull();
    });

    it('language_ChoiceCannotBeSaved_PageStaysInTheChosenLanguageAndSaysSo', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      vi.mocked(publicCheckinApi.setLanguage).mockRejectedValue(httpError(500));
      renderPage();

      fireEvent.change(await screen.findByLabelText('Lingua'), { target: { value: 'es' } });

      expect(await screen.findByRole('heading', { name: 'Check-in de huéspedes' })).toBeInTheDocument();
      expect(await screen.findByTestId('checkin-language-not-saved')).toHaveTextContent('No hemos podido guardar');
    });

    it('language_TextsCannotBeLoaded_GoBackToThePreviousLanguageAndSayWhy', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      vi.mocked(publicCheckinApi.setLanguage).mockResolvedValue({ language: 'de' });
      i18n.removeResourceBundle('de', 'translation');
      const addBundle = vi.spyOn(i18n, 'addResourceBundle').mockImplementationOnce(() => {
        throw new Error('chunk');
      });
      try {
        renderPage();
        const select = (await screen.findByLabelText('Lingua')) as HTMLSelectElement;

        fireEvent.change(select, { target: { value: 'de' } });

        expect(await screen.findByTestId('checkin-language-not-loaded')).toHaveTextContent('Non siamo riusciti a caricare questa lingua');
        expect(select.value).toBe('it');
        expect(document.documentElement.lang).toBe('it');
        expect(i18n.language).toBe('it');
      } finally {
        addBundle.mockRestore();
      }
    });

    it('language_CompletedLink_StillChangesTheLanguageButSavesNothing', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      vi.mocked(publicCheckinApi.getContext).mockResolvedValue({ completed: true, status: 'Completo' });
      renderPage();

      fireEvent.change(await screen.findByLabelText('Lingua'), { target: { value: 'de' } });

      expect(await screen.findByText('Check-in bereits abgeschlossen')).toBeInTheDocument();
      expect(publicCheckinApi.setLanguage).not.toHaveBeenCalled();
    });

    it('language_Choosing_AfterTypingKeepsWhatTheGuestTyped', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      let saved: (answer: { language: string }) => void = () => undefined;
      vi.mocked(publicCheckinApi.setLanguage).mockImplementationOnce(() => new Promise((resolve) => { saved = resolve; }));
      renderPage();
      await formReady();
      fillGuest(0, { firstName: 'Giulia' });

      fireEvent.change(screen.getByLabelText('Lingua'), { target: { value: 'fr' } });
      expect(await screen.findByRole('heading', { name: 'Check-in des invités' })).toBeInTheDocument();
      await act(async () => {
        saved({ language: 'fr' });
        await new Promise((resolve) => setTimeout(resolve, 0));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(publicCheckinApi.setLanguage).toHaveBeenCalledWith(TOKEN, 'fr');
      expect(guestCard(0).getByLabelText(/^Prénom/)).toHaveValue('Giulia');
    });

    it('prefill_ContextReadAgainWithTheSameGuests_KeepsWhatTheGuestTyped', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      const view = renderPage();
      await formReady();
      fillGuest(0, { firstName: 'Giulia' });

      vi.mocked(publicCheckinApi.getContext).mockResolvedValue({ ...openContext, status: 'Inviato' });
      await act(async () => {
        await view.client.refetchQueries({ queryKey: ['checkin', TOKEN] });
        await new Promise((resolve) => setTimeout(resolve, 0));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });

      expect(publicCheckinApi.getContext).toHaveBeenCalledTimes(2);
      expect(guestCard(0).getByLabelText(/^Nome/)).toHaveValue('Giulia');
    });

    it('language_GermanKeyMissingFromTheSubsetFile_FallsBackToEnglish', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      vi.mocked(publicCheckinApi.getContext).mockResolvedValue({ ...openContext, language: 'de' });
      renderPage();
      await screen.findByRole('heading', { name: 'Gäste-Check-in' });

      expect(i18n.t('checkin.link.copyTitle')).toBe('Check-in link');
    });
  });

  describe('new fields (NF-40)', () => {
    it('residence_Italy_AsksComuneAndProvinceAndSendsThemDocumentDatesToo', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      vi.mocked(publicCheckinApi.submit).mockResolvedValue({ sessionId: openContext.sessionId!, message: 'ok' });
      renderPage();
      await screen.findByTestId('checkin-page');
      fillGuest(0, { firstName: 'Giulia' });
      const card = guestCard(0);
      expect(card.queryByLabelText(/^Comune di residenza/)).not.toBeInTheDocument();
      change(card, /^Residenza/, 'yes');
      change(card, /^Comune di residenza/, 'Roma');
      change(card, /^Provincia di residenza/, 'rm');
      await goToDocuments();
      fillDocument(0);
      const documentCard = within(screen.getByTestId('stay-guest-0-document'));
      change(documentCard, /^Data di rilascio/, '2020-05-10');
      change(documentCard, /^Data di scadenza/, '2030-05-09');
      await acceptAndSubmit();

      await waitFor(() => expect(publicCheckinApi.submit).toHaveBeenCalledTimes(1));
      const [, payload] = vi.mocked(publicCheckinApi.submit).mock.calls[0];
      expect(payload.guests[0]).toMatchObject({
        residenceInItaly: true,
        residenceComuneName: 'Roma',
        residenceProvince: 'RM',
        documentIssuedOn: '2020-05-10',
        documentExpiresOn: '2030-05-09',
      });
      expect(payload.guests[0]).not.toHaveProperty('tourismType');
      expect(payload.guests[0]).not.toHaveProperty('taxExemptionCode');
    });

    it('statisticalFields_RegionDoesNotRequireThem_AreNotShown', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      renderPage();
      await screen.findByTestId('checkin-document-step');
    fireEvent.click(screen.getByTestId('checkin-enter-manually'));
    await screen.findByTestId('stay-guest-0');

      expect(guestCard(0).queryByLabelText(/^Motivo del viaggio/)).not.toBeInTheDocument();
      expect(guestCard(0).queryByLabelText(/^Mezzo usato per arrivare/)).not.toBeInTheDocument();
      expect(guestCard(0).queryByLabelText(/^Titolo di studio/)).not.toBeInTheDocument();
    });

    it('statisticalFields_RegionRequiresTwo_AreAskedMustBeChosenAndAreTheOnlyOnesSent', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      vi.mocked(publicCheckinApi.getContext).mockResolvedValue({ ...openContext, requiredGuestFields: ['TourismType', 'TravelWay'] });
      vi.mocked(publicCheckinApi.submit).mockResolvedValue({ sessionId: openContext.sessionId!, message: 'ok' });
      renderPage();
      await screen.findByTestId('checkin-document-step');
      fireEvent.click(screen.getByTestId('checkin-enter-manually'));
      const card = guestCard(0);
      await waitFor(() => expect(card.getByLabelText(/^Motivo del viaggio/)).toBeInTheDocument());
      expect(card.queryByLabelText(/^Titolo di studio/)).not.toBeInTheDocument();

      fillGuest(0, { firstName: 'Giulia' });
      fireEvent.click(screen.getByTestId('checkin-next'));
      expect(await screen.findByText('Seleziona il motivo del viaggio')).toBeInTheDocument();
      expect(screen.getByText('Seleziona il mezzo usato per arrivare')).toBeInTheDocument();
      expect(screen.getByTestId('stay-guest-0-document')).toBeInTheDocument();

      change(card, /^Motivo del viaggio/, 'business');
      change(card, /^Mezzo usato per arrivare/, 'train');
      await goToDocuments();
      fillDocument(0);
      await acceptAndSubmit();

      await waitFor(() => expect(publicCheckinApi.submit).toHaveBeenCalledTimes(1));
      const [, payload] = vi.mocked(publicCheckinApi.submit).mock.calls[0];
      expect(payload.guests[0]).toMatchObject({ tourismType: 'business', travelWay: 'train' });
      expect(payload.guests[0]).not.toHaveProperty('educationLevel');
    });

    it('prefill_NewFieldsOnFile_ArePutBackInTheForm', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      vi.mocked(publicCheckinApi.getContext).mockResolvedValue({
        ...openContext,
        guests: [
          {
            ...booker,
            residenceInItaly: false,
            residenceCountryName: 'Francia',
            documentIssuedOn: '2020-05-10',
            documentExpiresOn: '2030-05-09',
          },
        ],
      });
      renderPage();
      await screen.findByTestId('checkin-document-step');
    fireEvent.click(screen.getByTestId('checkin-enter-manually'));
    await screen.findByTestId('stay-guest-0');

      await waitFor(() => expect(guestCard(0).getByLabelText(/^Residenza/)).toHaveValue('no'));
      expect(guestCard(0).getByLabelText(/^Stato di residenza/)).toHaveValue('Francia');
      fillGuest(0, { firstName: 'Giulia' });
      await goToDocuments();
      expect(within(screen.getByTestId('stay-guest-0-document')).getByLabelText(/^Data di rilascio/)).toHaveValue('2020-05-10');
    });
  });

  describe('errors in the language of the page (NF-40, NF-11)', () => {
    it('submit_ServerCodes_AreTranslatedWithTheGuestLocaleAndUnknownKeysKeepTheServerMessage', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      vi.mocked(publicCheckinApi.getContext).mockResolvedValue({ ...openContext, language: 'de' });
      vi.mocked(publicCheckinApi.submit).mockRejectedValue(
        httpError(400, {
          code: 'validation_error',
          errors: {
            'Guests[0].DocumentNumber': ['Il numero del documento può avere solo lettere e cifre, al massimo 20.'],
            'Guests[0].DocumentIssuePlaceName': ['Un messaggio che questa versione non conosce.'],
          },
          codes: {
            'Guests[0].DocumentNumber': 'CheckInDocumentNumberInvalid',
            'Guests[0].DocumentIssuePlaceName': 'CheckInSomethingNew',
          },
        }),
      );
      renderPage();
      await screen.findByRole('heading', { name: 'Gäste-Check-in' });
      fireEvent.click(screen.getByTestId('checkin-enter-manually'));
      await screen.findByLabelText(/^Vorname/);
      const setField = (id: string, value: string) => fireEvent.change(window.document.getElementById(id)!, { target: { value } });
      setField('guest-0-firstName', 'Giulia');
      setField('guest-0-lastName', 'Bianchi');
      setField('guest-0-gender', 'Female');
      setField('guest-0-dateOfBirth', '1992-03-08');
      setField('guest-0-bornInItaly', 'no');
      setField('guest-0-birthCountryName', 'Francia');
      setField('guest-0-citizenship', 'Italia');
      fireEvent.click(screen.getByRole('button', { name: 'Angaben bestätigen und weiter' }));
      await screen.findByTestId('stay-guest-0-document');
      setField('guest-0-documentType', 'IdentityCard');
      setField('guest-0-documentNumber', 'CA12345AB');
      setField('guest-0-documentIssuePlaceName', 'Firenze');
      fireEvent.click(screen.getByRole('button', { name: 'Angaben bestätigen und weiter' }));
      await screen.findByTestId('checkin-privacy-notice');
      acknowledgePrivacy();
    fireEvent.click(screen.getByTestId('checkin-submit'));

      expect(await screen.findByText('Die Dokumentnummer darf nur Buchstaben und Ziffern enthalten, höchstens 20.')).toBeInTheDocument();
      expect(screen.getByText('Un messaggio che questa versione non conosce.')).toBeInTheDocument();
    });

    it('next_MissingFields_FocusGoesToTheFirstErrorAndTheCountIsAnnounced', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      vi.mocked(publicCheckinApi.getContext).mockResolvedValue({
        ...openContext,
        guests: [{ ...booker, firstName: '', lastName: '' }],
      });
      renderPage();
      await screen.findByTestId('checkin-document-step');
    fireEvent.click(screen.getByTestId('checkin-enter-manually'));
    await screen.findByTestId('stay-guest-0');

      fireEvent.click(screen.getByTestId('checkin-next'));

      await waitFor(() => expect(guestCard(0).getByLabelText(/^Nome/)).toHaveFocus());
      expect(await screen.findByTestId('checkin-announcement')).toHaveTextContent(/campi da controllare/);
      expect(screen.getByTestId('checkin-announcement')).toHaveAttribute('role', 'status');
    });
  });

  /**
   * «Ti serve la fattura?» (FIS-01, NF-81, E06/F02/US03/T02): an optional step between the document and the privacy notice. Only a «yes» sends
   * the `invoice` block; the step never blocks the check-in; the page never shows what the booking holds.
   */
  describe('invoice step (FIS-01)', () => {
    const FISCAL_CODE = 'RSSMRA80A01H501U';


    async function toInvoiceStep() {
      renderPage('?invoice=1');
      await screen.findByTestId('checkin-invoice-step');
    }

    const field = (name: string) => screen.getByTestId(`checkin-invoice-${name}`) as HTMLInputElement;
    const type = (name: string, value: string) => fireEvent.change(field(name), { target: { value } });
    const next = () => fireEvent.click(screen.getByRole('button', { name: /Salva risposta/ }));

    async function sendFromInvoiceStep() {
      next();
      await screen.findByText(i18n.t('checkin.invoiceFinished'));
      expect(publicCheckinApi.submit).not.toHaveBeenCalled();
      const invoice = vi.mocked(publicCheckinApi.requestInvoice).mock.lastCall?.[1];
      return invoice ? { invoice } : {};
    }

    it('invoiceLink_AsksTheQuestionAndShowsNoFieldBeforeAnAnswer', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      await toInvoiceStep();

      expect(screen.getByRole('group', { name: 'Ti serve la fattura?' })).toBeInTheDocument();
      expect(screen.getByTestId('checkin-invoice-step')).toHaveTextContent('Facoltativo');
      expect(screen.queryByTestId('checkin-progress')).not.toBeInTheDocument();
      expect(screen.getByTestId('checkin-invoice-yes')).not.toBeChecked();
      expect(screen.getByTestId('checkin-invoice-no')).not.toBeChecked();
      expect(screen.queryByTestId('checkin-invoice-data')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Codice fiscale')).not.toBeInTheDocument();
    });

    it('invoiceStep_PassedWithNoAnswer_IsSkippedAndSendsNoDataAtAll', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      await toInvoiceStep();

      const payload = await sendFromInvoiceStep();

      expect(payload).not.toHaveProperty('invoice');
      expect(publicCheckinApi.requestInvoice).not.toHaveBeenCalled();
    });

    it('invoiceStep_ANo_SendsNoDataAtAllAndShowsNoField', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      await toInvoiceStep();

      fireEvent.click(screen.getByTestId('checkin-invoice-no'));

      expect(screen.getByTestId('checkin-invoice-no')).toBeChecked();
      expect(screen.queryByTestId('checkin-invoice-data')).not.toBeInTheDocument();
      expect(await sendFromInvoiceStep()).not.toHaveProperty('invoice');
    });

    it('invoiceStep_AYesWithData_ShowsTheFieldsAndSendsTheBlockNormalizedWithTheKindAndTheCountry', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      await toInvoiceStep();

      fireEvent.click(screen.getByTestId('checkin-invoice-yes'));
      type('name', '  Mario   Rossi ');
      type('fiscalCode', ' rssmra80a01 h501u ');
      type('city', 'Roma');

      const payload = await sendFromInvoiceStep();

      expect(payload.invoice).toEqual({
        needInvoice: true,
        recipientKind: 'Guest',
        countryCode: 'IT',
        name: 'Mario Rossi',
        fiscalCode: FISCAL_CODE,
        city: 'Roma',
      });
    });

    it('invoiceStep_ACompany_SendsItsKindAndItsVatNumber', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      await toInvoiceStep();

      fireEvent.click(screen.getByTestId('checkin-invoice-yes'));
      fireEvent.click(screen.getByTestId('checkin-invoice-kind-Company'));
      type('name', 'Rossi S.r.l.');
      type('vatNumber', '12345678903');
      type('sdiRecipientCode', 'abc1234');

      expect((await sendFromInvoiceStep()).invoice).toEqual({
        needInvoice: true,
        recipientKind: 'Company',
        countryCode: 'IT',
        name: 'Rossi S.r.l.',
        vatNumber: 'IT12345678903',
        sdiRecipientCode: 'ABC1234',
      });
    });

    it('invoiceStep_AYesWithNothingWritten_SendsOnlyTheYesAndLeavesTheDataToTheHost', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      await toInvoiceStep();

      fireEvent.click(screen.getByTestId('checkin-invoice-yes'));
      fireEvent.click(screen.getByTestId('checkin-invoice-kind-Company'));

      expect((await sendFromInvoiceStep()).invoice).toEqual({ needInvoice: true });
    });

    it('invoiceStep_DataWithoutAFiscalCode_StopsOnTheFieldAndTheGuestCanAlwaysGoOnByAnsweringNo', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      await toInvoiceStep();
      fireEvent.click(screen.getByTestId('checkin-invoice-yes'));
      type('name', 'Mario Rossi');

      next();

      expect(await screen.findByText('Scrivi il codice fiscale: serve per intestare la fattura.')).toBeInTheDocument();
      expect(field('fiscalCode')).toHaveAttribute('aria-invalid', 'true');
      await waitFor(() => expect(field('fiscalCode')).toHaveFocus());
      expect(screen.getByTestId('checkin-invoice-step')).toBeInTheDocument();
      expect(screen.queryByTestId('checkin-privacy-notice')).not.toBeInTheDocument();

      fireEvent.click(screen.getByTestId('checkin-invoice-no'));
      expect(await sendFromInvoiceStep()).not.toHaveProperty('invoice');
    });

    it('invoiceStep_AYes_ShowsOnlyWhatIdentifiesTheGuestAndKeepsTheAddressUnderMoreOptions', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      await toInvoiceStep();

      fireEvent.click(screen.getByTestId('checkin-invoice-yes'));

      const more = screen.getByTestId('checkin-invoice-more') as HTMLDetailsElement;
      expect(more.open).toBe(false);
      const inView = within(screen.getByTestId('checkin-invoice-fields'))
        .getAllByRole('textbox')
        .filter((box) => !more.contains(box))
        .map((box) => box.id);
      expect(inView).toEqual(['checkin-invoice-name', 'checkin-invoice-fiscalCode']);
      for (const name of ['addressStreet', 'addressCivic', 'postalCode', 'city', 'province']) expect(more.contains(field(name)), name).toBe(true);
    });

    it('invoiceStep_NoAddress_IsAcceptedAndSentWithoutOneBecauseTheServerAsksNone', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      await toInvoiceStep();
      fireEvent.click(screen.getByTestId('checkin-invoice-yes'));
      type('name', 'Mario Rossi');
      type('fiscalCode', FISCAL_CODE);

      const payload = await sendFromInvoiceStep();

      expect(payload.invoice).toEqual({ needInvoice: true, recipientKind: 'Guest', countryCode: 'IT', name: 'Mario Rossi', fiscalCode: FISCAL_CODE });
    });

    it('invoiceStep_AnAddressProblem_OpensTheOptionsAndStopsOnTheField', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      await toInvoiceStep();
      fireEvent.click(screen.getByTestId('checkin-invoice-yes'));
      type('name', 'Mario Rossi');
      type('fiscalCode', FISCAL_CODE);
      type('postalCode', '12');
      expect((screen.getByTestId('checkin-invoice-more') as HTMLDetailsElement).open).toBe(false);

      next();

      expect(await screen.findByText(/In Italia il CAP ha 5 cifre/)).toBeInTheDocument();
      expect((screen.getByTestId('checkin-invoice-more') as HTMLDetailsElement).open).toBe(true);
      expect(field('postalCode')).toHaveAttribute('aria-invalid', 'true');
      await waitFor(() => expect(field('postalCode')).toHaveFocus());
      expect(screen.queryByTestId('checkin-privacy-notice')).not.toBeInTheDocument();
    });

    it('invoiceStep_EveryFormatIsCheckedOnItsFieldWithTheSharedRules', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      await toInvoiceStep();
      fireEvent.click(screen.getByTestId('checkin-invoice-yes'));
      type('fiscalCode', 'XYZ');
      type('vatNumber', '123');
      type('sdiRecipientCode', 'AB');
      type('pec', 'no');

      next();

      expect(await screen.findByText(/Il codice fiscale non è valido/)).toBeInTheDocument();
      expect(screen.getByText(/La partita IVA non è valida/)).toBeInTheDocument();
      expect(screen.getByText('Il codice destinatario ha 7 lettere o cifre.')).toBeInTheDocument();
      expect(screen.getByText(/L'indirizzo PEC non è valido/)).toBeInTheDocument();
      expect(screen.queryByTestId('checkin-privacy-notice')).not.toBeInTheDocument();
      expect(publicCheckinApi.submit).not.toHaveBeenCalled();
    });

    it('invoiceStep_AbroadWithoutAFiscalCodeOrAVatNumber_IsAccepted', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      await toInvoiceStep();
      fireEvent.click(screen.getByTestId('checkin-invoice-yes'));
      type('name', 'Hans Meier');
      fireEvent.change(field('countryCode'), { target: { value: 'DE' } });

      expect((await sendFromInvoiceStep()).invoice).toEqual({ needInvoice: true, recipientKind: 'Guest', countryCode: 'DE', name: 'Hans Meier' });
    });

    it('invoiceStep_ServerRefusesTheBlock_BringsTheGuestBackToTheStepWithTheDataKeptAndNoToast', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      vi.mocked(publicCheckinApi.requestInvoice)
        .mockRejectedValueOnce(
          httpError(422, {
            code: 'invoice_data_fiscal_code_invalid',
            field: 'fiscalCode',
            errors: [{ field: 'fiscalCode', code: 'invoice_data_fiscal_code_invalid' }],
          }),
        )
        .mockResolvedValueOnce(undefined);
      await toInvoiceStep();
      fireEvent.click(screen.getByTestId('checkin-invoice-yes'));
      type('name', 'Mario Rossi');
      type('fiscalCode', FISCAL_CODE);
      type('city', 'Roma');
      next();


      expect(await screen.findByText(/Il codice fiscale non è valido/)).toBeInTheDocument();
      expect(screen.getByTestId('checkin-invoice-step')).toBeInTheDocument();
      expect(field('fiscalCode')).toHaveAttribute('aria-invalid', 'true');
      expect(field('name').value).toBe('Mario Rossi');
      expect(field('fiscalCode').value).toBe(FISCAL_CODE);
      expect(field('city').value).toBe('Roma');
      expect(screen.getByTestId('checkin-submit-error')).toHaveTextContent('correggi i campi evidenziati');
      expect(toast.error).not.toHaveBeenCalled();

      type('fiscalCode', 'rssmra80a01h501u');
      const payload = await sendFromInvoiceStep();
      expect(payload.invoice).toMatchObject({ needInvoice: true, name: 'Mario Rossi', fiscalCode: FISCAL_CODE, city: 'Roma' });
      expect(publicCheckinApi.submit).not.toHaveBeenCalled();

    });

    it('invoiceStep_TheGuestSaidYesBefore_StartsAnsweredAndAsksForTheFields', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      vi.mocked(publicCheckinApi.getContext).mockResolvedValue({ ...openContext, invoiceRequested: true });
      await toInvoiceStep();

      expect(screen.getByTestId('checkin-invoice-yes')).toBeChecked();
      expect(screen.getByTestId('checkin-invoice-data')).toBeInTheDocument();
      expect(field('name').value).toBe('');
    });

    it('invoiceStep_TheBookingHasData_SaysSoShowsNothingOfItAndStartsTheNewFieldsEmpty', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      const leaked = { fiscalCode: FISCAL_CODE, vatNumber: 'IT12345678903', pec: 'segreto@pec.it', name: 'Nome Segreto' };
      vi.mocked(publicCheckinApi.getContext).mockResolvedValue({ ...openContext, hasInvoiceData: true, invoiceRequested: true, ...leaked });
      await toInvoiceStep();

      const onFile = screen.getByTestId('checkin-invoice-on-file');
      expect(onFile).toHaveTextContent('Abbiamo già i tuoi dati di fatturazione');
      expect(screen.queryByTestId('checkin-invoice-yes')).not.toBeInTheDocument();
      expect(screen.queryByTestId('checkin-invoice-data')).not.toBeInTheDocument();
      for (const value of Object.values(leaked)) expect(window.document.body.textContent).not.toContain(value);

      fireEvent.click(screen.getByTestId('checkin-invoice-replace'));

      expect(screen.getByTestId('checkin-invoice-data')).toBeInTheDocument();
      expect(field('name').value).toBe('');
      expect(field('fiscalCode').value).toBe('');
      for (const input of window.document.querySelectorAll<HTMLInputElement>('[data-testid^="checkin-invoice-"]')) {
        for (const value of Object.values(leaked)) expect(input.value).not.toBe(value);
      }
    });

    it('invoiceStep_TheBookingHasDataAndTheGuestKeepsIt_SendsNothing', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      vi.mocked(publicCheckinApi.getContext).mockResolvedValue({ ...openContext, hasInvoiceData: true });
      await toInvoiceStep();

      expect(await sendFromInvoiceStep()).not.toHaveProperty('invoice');
    });

    it('invoiceStep_TheBookingHasDataAndTheGuestReplacesIt_SendsTheNewData', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      vi.mocked(publicCheckinApi.getContext).mockResolvedValue({ ...openContext, hasInvoiceData: true });
      await toInvoiceStep();

      fireEvent.click(screen.getByTestId('checkin-invoice-replace'));
      type('name', 'Mario Bianchi');
      type('fiscalCode', FISCAL_CODE);

      expect((await sendFromInvoiceStep()).invoice).toMatchObject({ needInvoice: true, name: 'Mario Bianchi', fiscalCode: FISCAL_CODE });
    });

    it('invoiceStep_TheBookingHasDataAndTheGuestChangesHerMind_KeepsWhatWasTypedButSendsNothing', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      vi.mocked(publicCheckinApi.getContext).mockResolvedValue({ ...openContext, hasInvoiceData: true });
      await toInvoiceStep();
      fireEvent.click(screen.getByTestId('checkin-invoice-replace'));
      type('name', 'Mario Bianchi');

      fireEvent.click(screen.getByTestId('checkin-invoice-replace'));
      expect(screen.queryByTestId('checkin-invoice-data')).not.toBeInTheDocument();
      expect(await sendFromInvoiceStep()).not.toHaveProperty('invoice');
    });

    it('invoiceStep_InTheLanguageOfThePage_AsksAndExplainsInGerman', { timeout: FORM_TEST_TIMEOUT_MS }, async () => {
      vi.mocked(publicCheckinApi.getContext).mockResolvedValue({ ...openContext, language: 'de' });
      await toInvoiceStep();
      expect(screen.getByRole('group', { name: 'Benötigen Sie eine Rechnung?' })).toBeInTheDocument();
      expect(screen.getByTestId('checkin-invoice-step')).toHaveTextContent('Freiwillig');
      fireEvent.click(screen.getByTestId('checkin-invoice-yes'));
      expect(screen.getByLabelText(/Steuernummer \(codice fiscale\)/)).toBeInTheDocument();
      expect(screen.getByText(/Warum wir fragen: Der Vermieter braucht sie/)).toHaveTextContent('Beispiel: RSSMRA80A01H501U');
      type('fiscalCode', 'XYZ');
      fireEvent.click(screen.getByRole('button', { name: /Antwort speichern/ }));

      expect(await screen.findByText(/Die Steuernummer \(codice fiscale\) ist ungültig/)).toBeInTheDocument();
      expect(screen.getByTestId('checkin-invoice-step')).not.toHaveTextContent(/Esempio|Example|Perché/);
    });
  });
});
