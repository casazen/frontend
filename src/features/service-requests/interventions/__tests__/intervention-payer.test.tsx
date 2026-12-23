import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { FormProvider, useForm } from 'react-hook-form';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { expectNoAxeViolations } from '@/test/axe';
import type { ServiceRequest, SupplierPicker } from '@/types/service-request';
import { InterventionPayerSection } from '../intervention-payer';
import { ChangeSupplierButton } from '../reassign-supplier';
import { mayReassign, payerLocked, payerOf, payerProblemOf, reassignProblemOf } from '../intervention-payer-model';
import { PayerChoice } from '../request/request-steps';
import { toCreateRequest, requestProblemOf, type RequestValues } from '../request/request-model';

const api = vi.hoisted(() => ({
  setServiceRequestPayer: vi.fn(),
  reassignServiceRequest: vi.fn(),
  fetchSuppliersByProperty: vi.fn(),
}));
vi.mock('@/api/service-requests.api', async (original) => ({
  ...(await original<typeof import('@/api/service-requests.api')>()),
  ...api,
}));

const REQUEST: ServiceRequest = {
  id: 'sr-1',
  orgId: 'org-1',
  propertyId: 'prop-1',
  propertyName: 'Villa Ulivo TEST',
  supplierOrgId: 'sup-1',
  supplierName: 'Idraulica Test',
  supplierContact: { email: 'idraulica@example.com' },
  category: 'plumbing',
  urgency: 'Normal',
  status: 'Richiesto',
  chargeToGuest: false,
  createdAt: '2026-12-18T08:50:00Z',
  updatedAt: '2026-12-18T08:50:00Z',
  scheduledStart: '2026-12-21T13:00:00Z',
  bookingId: 'b-1',
  payer: 'Owner',
} as ServiceRequest;

const OTHER: SupplierPicker = { orgId: 'sup-2', legalName: 'Tubi Test Srl', phone: '', email: 'tubi@example.com', categories: ['plumbing'], comuni: [], photoUrls: [] };
const SAME: SupplierPicker = { orgId: 'sup-1', legalName: 'Idraulica Test', phone: '', email: 'idraulica@example.com', categories: ['plumbing'], comuni: [], photoUrls: [] };

function problem(code: string, status = 422): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, {}, { status, data: { code }, statusText: '', headers: {}, config });
}

function renderCards(overrides: Partial<ServiceRequest> = {}, { flag = true, canEdit = true } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const invalidate = vi.spyOn(client, 'invalidateQueries');
  const view = render(
    <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, interventionPayer: flag }, isLoading: false }}>
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <InterventionPayerSection request={{ ...REQUEST, ...overrides }} canEdit={canEdit} />
          <ChangeSupplierButton request={{ ...REQUEST, ...overrides }} canEdit={canEdit} />
        </MemoryRouter>
      </QueryClientProvider>
    </FeatureFlagsContext.Provider>,
  );
  return { ...view, client, invalidate };
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});
beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset());
  api.fetchSuppliersByProperty.mockResolvedValue({ items: [SAME, OTHER], total: 2 });
});
afterEach(cleanup);

describe('«Chi paga» on the intervention', () => {
  it('shows nothing new with the flag off', () => {
    renderCards({}, { flag: false });
    expect(screen.queryByTestId('intervention-payer-card')).not.toBeInTheDocument();
    expect(screen.queryByTestId('intervention-change-supplier')).not.toBeInTheDocument();
  });

  it('offers the owner and the agency with the mockup labels and the current one chosen', async () => {
    const { container } = renderCards();
    const group = screen.getByRole('group', { name: 'Chi paga' });
    expect(within(group).getByRole('radio', { name: 'Proprietario · va nella distinta di dicembre' })).toBeChecked();
    expect(within(group).getByRole('radio', { name: 'Agenzia' })).not.toBeChecked();
    expect(within(group).getAllByRole('radio')).toHaveLength(2);
    expect(group.textContent).not.toMatch(/automatic/i);
    await expectNoAxeViolations(container);
  });

  it('saves a new payer and puts the answer in the cache', async () => {
    api.setServiceRequestPayer.mockResolvedValue({ ...REQUEST, payer: 'Agency' });
    const { client, invalidate } = renderCards();
    fireEvent.click(screen.getByRole('radio', { name: 'Agenzia' }));
    await waitFor(() => expect(api.setServiceRequestPayer).toHaveBeenCalledWith('sr-1', 'Agency', false));
    await waitFor(() => expect(client.getQueryData(['service-requests', 'host', 'detail', 'sr-1'])).toMatchObject({ payer: 'Agency' }));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['service-requests'] });
  });

  it('says inline why the owner cannot pay', async () => {
    api.setServiceRequestPayer.mockRejectedValue(problem('service_request_payer_owner_missing'));
    renderCards({ payer: 'Agency' });
    fireEvent.click(screen.getByRole('radio', { name: /Proprietario/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent("L'immobile oggi non ha un proprietario attivo");
    expect(screen.getByRole('radio', { name: 'Agenzia' })).toBeChecked();
  });

  it('offers only the owner and the agency, never the guest', () => {
    renderCards({ bookingId: 'b-1' });
    const group = screen.getByRole('group', { name: 'Chi paga' });
    expect(within(group).getAllByRole('radio').map((radio) => radio.getAttribute('value'))).toEqual(['Owner', 'Agency']);
    expect(within(group).queryByRole('radio', { name: /Ospite/ })).not.toBeInTheDocument();
  });

  it('locks the choice once the work is completed', () => {
    renderCards({ status: 'Completato' });
    const group = screen.getByRole('group', { name: 'Chi paga' });
    within(group).getAllByRole('radio').forEach((radio) => expect(radio).toBeDisabled());
    expect(group).toHaveAccessibleDescription(/Non si può più cambiare/);
  });

  it('is read-only without the permission to manage requests', () => {
    renderCards({}, { canEdit: false });
    screen.getAllByRole('radio').forEach((radio) => expect(radio).toBeDisabled());
    expect(screen.queryByTestId('intervention-change-supplier')).not.toBeInTheDocument();
  });
});

describe('«Cambia» supplier on the intervention', () => {
  it('is offered only while the request is «Richiesto» and has no backups', () => {
    renderCards({ status: 'PresoInCarico' });
    expect(screen.queryByTestId('intervention-change-supplier')).not.toBeInTheDocument();
    cleanup();
    renderCards({ group: { id: 'g', phase: 'PrimaryWindow', primaryDueAt: '2026-12-18T10:00:00Z', createdAt: '2026-12-18T09:00:00Z', members: [] } });
    expect(screen.queryByTestId('intervention-change-supplier')).not.toBeInTheDocument();
  });

  it('moves the request to the supplier chosen after the confirmation', async () => {
    api.reassignServiceRequest.mockResolvedValue({ ...REQUEST, supplierOrgId: 'sup-2', supplierName: 'Tubi Test Srl' });
    const { invalidate } = renderCards();
    fireEvent.click(screen.getByRole('button', { name: 'Cambia fornitore: Idraulica Test' }));
    const dialog = await screen.findByRole('dialog', { name: 'Cambia fornitore' });
    await within(dialog).findByTestId('intervention-reassign-supplier-sup-2');
    expect(within(dialog).queryByTestId('intervention-reassign-supplier-sup-1')).not.toBeInTheDocument();
    expect(within(dialog).getByTestId('intervention-reassign-confirm')).toBeDisabled();

    fireEvent.click(within(dialog).getByRole('radio', { name: /Tubi Test Srl/ }));
    expect(within(dialog).getByTestId('intervention-reassign-consequences')).toHaveTextContent('La richiesta passa a Tubi Test Srl: Idraulica Test non la vede più.');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Invia a Tubi Test Srl' }));

    await waitFor(() => expect(api.reassignServiceRequest).toHaveBeenCalledWith('sr-1', 'sup-2', false));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['service-requests'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['latest-interventions'] });
  });

  it('keeps the dialog open with the reason of a refusal', async () => {
    api.reassignServiceRequest.mockRejectedValue(problem('supplier_commitment_conflict', 409));
    renderCards();
    fireEvent.click(screen.getByTestId('intervention-change-supplier'));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(await within(dialog).findByRole('radio', { name: /Tubi Test Srl/ }));
    fireEvent.click(within(dialog).getByTestId('intervention-reassign-confirm'));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent("Il fornitore ha già un impegno in quell'orario");
  });
});

describe('the rules of the payer and of the reassignment', () => {
  it('reads the payer and the lock', () => {
    expect(payerOf({ payer: null })).toBe('Agency');
    expect(payerLocked({ status: 'InCorso' })).toBe(false);
    expect(payerLocked({ status: 'Pagato' })).toBe(true);
    expect(mayReassign({ status: 'Richiesto', group: null })).toBe(true);
    expect(mayReassign({ status: 'Rifiutato', group: null })).toBe(false);
  });

  it('maps every code of the server', () => {
    expect(payerProblemOf(problem('service_request_payer_locked'))).toBe('locked');
    expect(payerProblemOf(problem('service_request_payer_owner_missing'))).toBe('ownerMissing');
    expect(payerProblemOf(problem('service_request_payer_guest_needs_booking'))).toBeNull();
    expect(payerProblemOf(problem('something_else'))).toBeNull();
    const codes = {
      service_request_reassign_not_allowed: 'notAllowed',
      service_request_reassign_same_supplier: 'sameSupplier',
      service_request_supplier_inactive: 'supplierInactive',
      service_request_supplier_outside_comune: 'outsideComune',
      service_request_supplier_currency_mismatch: 'currencyMismatch',
      supplier_not_found: 'supplierNotFound',
      supplier_commitment_conflict: 'commitmentConflict',
      service_request_state_changed: 'stateChanged',
    };
    for (const [code, kind] of Object.entries(codes)) {
      expect(reassignProblemOf(problem(code))).toBe(kind);
      expect(i18n.exists(`interventions.reassign.errors.${kind}`, { lng: 'en' })).toBe(true);
    }
  });

  it('sends the payer chosen with a new request, and nothing when none was chosen', () => {
    const values = { propertyId: 'prop-1', supplierOrgId: 'sup-1', category: 'plumbing', urgency: 'Normal', notes: '', bookingId: '', day: '', startTime: '', serviceId: '' } as unknown as RequestValues;
    expect(toCreateRequest(values)).not.toHaveProperty('payer');
    expect(toCreateRequest({ ...values, payer: 'Owner' })).toMatchObject({ payer: 'Owner' });
    expect(requestProblemOf(problem('service_request_payer_owner_missing'))).toEqual({ kind: 'payerOwnerMissing', step: 'review' });
    expect(requestProblemOf(problem('service_request_payer_guest_needs_booking'))).toBeNull();
  });
});

describe('«Chi paga» in a new request', () => {
  function Form({ bookingId, onPayer }: { bookingId: string; onPayer: (payer: unknown) => void }) {
    const form = useForm<RequestValues>({ defaultValues: { bookingId, day: '2026-12-21' } as RequestValues });
    onPayer(form.watch('payer'));
    return (
      <FormProvider {...form}>
        <PayerChoice />
      </FormProvider>
    );
  }

  function renderChoice(flag: boolean, bookingId = '') {
    const onPayer = vi.fn();
    render(
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, interventionPayer: flag }, isLoading: false }}>
        <Form bookingId={bookingId} onPayer={onPayer} />
      </FeatureFlagsContext.Provider>,
    );
    return onPayer;
  }

  it('is not offered with the flag off', () => {
    renderChoice(false);
    expect(screen.queryByRole('group', { name: 'Chi paga' })).not.toBeInTheDocument();
  });

  it('starts on the agency and records the choice', () => {
    const onPayer = renderChoice(true);
    expect(screen.getByRole('radio', { name: 'Agenzia' })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: /Proprietario · va nella distinta di dicembre/ }));
    expect(onPayer).toHaveBeenLastCalledWith('Owner');
  });

  it('never lets the guest pay, even with a linked stay', () => {
    renderChoice(true, 'b-1');
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(screen.queryByRole('radio', { name: /Ospite/ })).not.toBeInTheDocument();
  });
});
