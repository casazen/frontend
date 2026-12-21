import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import type { ServiceRequest } from '@/types/service-request';
import type { HostPermissions } from '../intervention-model';
import { InterventionNow } from '../intervention-now';
import type { InterventionSteps } from '../use-intervention-actions';

vi.mock('@/api/service-payment-terms.api', () => ({ fetchServicePaymentTerms: () => Promise.reject(new Error('offline')) }));

const steps: InterventionSteps = {
  remind: vi.fn(),
  acceptProposal: vi.fn(),
  rejectProposal: vi.fn(),
  confirmAmount: vi.fn(),
  markPaid: vi.fn(),
  pay: vi.fn(),
  cancel: vi.fn(),
};

const MANAGER: HostPermissions = { canManage: true, canRequest: true };
const COLLABORATOR: HostPermissions = { canManage: false, canRequest: true };

const BASE: ServiceRequest = {
  id: 'sr-1',
  orgId: 'org-1',
  propertyId: 'prop-1',
  propertyName: 'Casa del Lago',
  supplierOrgId: 'sup-1',
  supplierName: 'Idraulica Rossi',
  category: 'plumbing',
  urgency: 'Normal',
  status: 'Completato',
  chargeToGuest: false,
  createdAt: '2026-10-20T08:00:00Z',
  updatedAt: '2026-10-22T08:00:00Z',
  price: { amountCents: 12000, basis: 'final' },
  hostAction: { kind: 'pay' },
  availableActions: ['pay', 'cancel'],
};

function renderBlock(request: ServiceRequest, permissions: HostPermissions) {
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <I18nextProvider i18n={i18n}>
        <MemoryRouter>
          <InterventionNow request={request} steps={steps} busy={false} permissions={permissions} />
        </MemoryRouter>
      </I18nextProvider>
    </QueryClientProvider>,
  );
}

describe('InterventionNow (SR-08)', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
  });

  it('InterventionNow_PayFromTheServer_OffersThePaymentToWhoMayManage', () => {
    renderBlock(BASE, MANAGER);

    expect(screen.getByTestId('intervention-next-step')).toHaveAttribute('data-action', 'pay');
    fireEvent.click(screen.getByRole('button', { name: /^Paga/ }));
    expect(steps.pay).toHaveBeenCalledWith(BASE);
  });

  it('shows the 10% fee on top of a €200 supplier price before payment', () => {
    renderBlock({ ...BASE, price: { amountCents: 20000 } }, MANAGER);
    expect(screen.getByRole('button', { name: /^Paga/ })).toHaveTextContent('220 €');
  });

  it('requests authorization before a supplier can take a fixed price job', () => {
    const request: ServiceRequest = { ...BASE, status: 'Richiesto', requiresPrepayment: true, price: { amountCents: 20000 } };
    renderBlock(request, MANAGER);
    fireEvent.click(screen.getByRole('button', { name: /Autorizza 220\s*€/ }));
    expect(steps.pay).toHaveBeenCalledWith(request);
  });

  it('says before the authorization what happens to the money and for how long it holds', () => {
    renderBlock({ ...BASE, status: 'Richiesto', requiresPrepayment: true, price: { amountCents: 20000 } }, MANAGER);

    expect(screen.getByTestId('host-authorization')).toHaveTextContent(i18n.t('serviceAuthorization.hold'));
    expect(screen.getByTestId('host-authorization-validity')).toHaveTextContent('L’autorizzazione resta valida 48 ore.');
    const money = screen.getByTestId('host-authorization-money');
    expect(money).toHaveTextContent('Cosa succede ai tuoi soldi');
    expect(within(money).getAllByRole('listitem')).toHaveLength(4);
    expect(within(money).getByText('bloccato').tagName).toBe('STRONG');
    expect(money).toHaveTextContent('hai 24 ore per «Tutto a posto» o «Segnala un problema»');
  });

  it('requires authorization before the host can accept a new date', () => {
    const request: ServiceRequest = {
      ...BASE, status: 'Richiesto', requiresPrepayment: true, hostAction: { kind: 'acceptProposal' },
      proposal: { startUtc: '2027-07-01T10:00:00Z', endUtc: '2027-07-01T12:00:00Z', proposedAt: BASE.createdAt },
    };
    renderBlock(request, MANAGER);
    expect(screen.queryByRole('button', { name: /Accetta/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Autorizza/ }));
    expect(steps.pay).toHaveBeenCalledWith(request);
    expect(steps.acceptProposal).not.toHaveBeenCalled();
  });

  it('uses the exact Stripe amount without adding a second fee', () => {
    renderBlock({ ...BASE, paymentAmountCents: 22000 }, MANAGER);
    expect(screen.getByRole('button', { name: /^Paga/ })).toHaveTextContent('220 €');
  });

  it('InterventionNow_PayWithoutPropertyWrite_ShowsNoPaymentButtonOnlyTheWayBackToTheList', () => {
    renderBlock(BASE, COLLABORATOR);

    expect(screen.queryByRole('button', { name: /^Paga/ })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Tutti gli interventi' })).toHaveAttribute('href', '/app/short-rent/interventions');
  });

  it('InterventionNow_PaidOutsideCasaZen_NeverOffersManualSettlement', () => {
    const request = { ...BASE, hostAction: { kind: 'markPaid' }, paymentMode: 'Online' };
    renderBlock(request, COLLABORATOR);

    expect(screen.queryByRole('button', { name: 'Segna come pagato' })).not.toBeInTheDocument();
    expect(steps.markPaid).not.toHaveBeenCalled();
  });

  it('InterventionNow_FinishedJobWithAmountAboveTheQuote_AsksToConfirmItBeforeAnyPayment', () => {
    const request: ServiceRequest = {
      ...BASE,
      hostAction: { kind: 'confirmFinalAmount' },
      price: { amountCents: 18000, quotedAmountCents: 12000, finalAmountCents: 18000, basis: 'final' },
    };
    renderBlock(request, MANAGER);

    expect(screen.queryByRole('button', { name: /^Paga/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Conferma/ }));
    expect(steps.confirmAmount).toHaveBeenCalledWith(request);
  });

  it('InterventionNow_WaitingForTheSupplier_SaysUntilWhenItCanAnswerOnTheLineOfTheClock', () => {
    renderBlock({ ...BASE, status: 'Richiesto', hostAction: null, respondBy: '2099-11-28T22:17:00Z' }, MANAGER);

    const until = screen.getByText(/^Ha tempo per rispondere fino a /);
    expect(until.closest('li')).not.toBeNull();
    expect(until.closest('li')?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Tocca al fornitore').closest('ul')).toBe(until.closest('ul'));
  });

  it('InterventionNow_WaitingForTheSupplierWhoseTimeHasPassed_SaysNothingAboutTheTime', () => {
    renderBlock({ ...BASE, status: 'Richiesto', hostAction: null, respondBy: '2020-01-01T10:00:00Z' }, MANAGER);

    expect(screen.queryByText(/Ha tempo per rispondere/)).not.toBeInTheDocument();
    expect(screen.getByText('Tocca al fornitore')).toBeInTheDocument();
  });
});
