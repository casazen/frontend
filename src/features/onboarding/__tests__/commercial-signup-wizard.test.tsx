import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '@/i18n/config';
import type { UserDetail } from '@/types';
import { CommercialSignupApi } from '@/api/commercial-signup.api';
import { UsersApi } from '@/api/users.api';
import { DesignPartnerApi } from '@/api/design-partner.api';
import { CommercialSignupWizard } from '../commercial-signup-wizard';
const checkout = vi.fn();
const subscription = { status: 'none', billablePropertyCount: 0, billingCountry: 'IT' };
const refreshAccessToken = vi.fn();
vi.mock('@/api/users.api', () => ({ UsersApi: { postOnboarding: vi.fn(async () => ({ orgProvisioned: false, rolesSynced: true })) } }));
vi.mock('../components/consents-step', () => ({
  ConsentsStep: ({ onContinue }: { onContinue: () => void }) => <button onClick={onContinue}>Conferma consensi</button>,
}));
const flags = vi.hoisted(() => ({ value: {} as Record<string, boolean> }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: flags.value, isLoading: false }) }));
vi.mock('@/api/design-partner.api', () => ({ DesignPartnerApi: { check: vi.fn() } }));
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ refreshAccessToken }) }));
vi.mock('@/queries/use-billing', () => ({
  useBillingPlans: () => ({ data: ['Starter', 'Pro', 'Scale', 'Agency'].map(tier => ({ tier, displayName: tier, priceMonthly: tier === 'Agency' ? 11 : 20, agencyTariff: tier === 'Agency' ? { purchasable: true, minimum: 100, minimumUnits: 10, quoteFrom: 400, bands: [{ upTo: 49, unitPrice: 11 }, { upTo: 149, unitPrice: 9.9 }, { upTo: 399, unitPrice: 8.8 }] } : null, currency: 'EUR', unitAllowance: tier === 'Starter' ? 3 : tier === 'Pro' ? 50 : -1, features: ['Calendario'], purchasable: true })) }),
  useBillingSubscription: () => ({ data: subscription }),
  useOpenBillingPortal: () => ({ mutate: vi.fn() }),
  useStartCheckout: () => ({ mutate: checkout }),
}));
vi.mock('@/api/commercial-signup.api', () => ({ CommercialSignupApi: { getCatalog: vi.fn(async () => [
  { code: 'channels', context: 'short-rent', priceMonthly: 3, currency: 'EUR', purchasable: true, agencyIncluded: true, agencyPurchasable: true },
  { code: 'ai', context: 'short-rent', priceMonthly: 2, currency: 'EUR', purchasable: true, agencyPurchasable: true, agencyPriceMonthly: 2 },
]) } }));
function start(profile?: UserDetail, previous = true) {
  const view = render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><Routes><Route path="/" element={<CommercialSignupWizard profile={{ previousOfferEligible: true, ...profile } as UserDetail} />} /><Route path="/register" element={<p>Supplier registration</p>} /></Routes></MemoryRouter></QueryClientProvider>);
  const previousOffer = screen.queryByTestId('previous-offer');
  if (previous && previousOffer) fireEvent.click(previousOffer);
  return view;
}
afterEach(cleanup);
describe('commercial profile and configuration', () => {
  it('offers three profiles and routes suppliers to their registration', async () => {
    start();
    expect(screen.getAllByTestId(/^signup-profile-/)).toHaveLength(3);
    expect(screen.queryByText('Entrambi')).not.toBeInTheDocument();
    const supplier = screen.getByTestId('signup-profile-supplier');
    const plans = screen.getByTestId('supplier-plans');
    expect(plans).not.toHaveAttribute('open');
    expect(plans).toHaveTextContent(/Free.*Smart.*6,90.*Business.*12,90.*20 fatture.*Pro.*18,90.*50 fatture/);
    expect(plans).not.toHaveTextContent('16,90');
    fireEvent.click(supplier);
    expect(await screen.findByText('Supplier registration')).toBeVisible();
  });
  it('chooses rental areas independently and clears incompatible extras', async () => {
    start(); fireEvent.click(screen.getByTestId('signup-profile-owner'));
    fireEvent.click(screen.getByRole('button', { name: /Pro/ }));
    fireEvent.click(await screen.findByRole('checkbox', { name: /Channel manager/ }));
    fireEvent.click(screen.getByRole('radio', { name: 'Affitti lungo termine' }));
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Affitti brevi e lunghi' }));
    expect(screen.getByRole('checkbox', { name: /Channel manager/ })).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Vai al riepilogo' }));
    expect(screen.getByText('Affitti brevi e lunghi', { selector: 'dd' })).toBeVisible();
  });
  it('locks extras on Starter, unlocks on Pro and clears them when returning to Starter', async () => {
    start(); fireEvent.click(screen.getByTestId('signup-profile-owner'));
    const extra = await screen.findByRole('checkbox', { name: /Channel manager/ }); expect(extra).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /Pro/ })); expect(extra).toBeEnabled();
    fireEvent.click(extra); expect(extra).toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: /Starter/ })); expect(extra).not.toBeChecked(); expect(extra).toBeDisabled();
    expect(checkout).not.toHaveBeenCalled();
  });
  it.each(['Pro', 'Scale'])('shows missing extra prices separately from plan eligibility on %s', async tier => {
    vi.mocked(CommercialSignupApi.getCatalog).mockResolvedValueOnce([
      { code: 'channels', context: 'short-rent', priceMonthly: null, currency: 'EUR', purchasable: false },
      { code: 'operations', context: 'all', priceMonthly: null, currency: 'EUR', purchasable: true },
      { code: 'crm', context: 'short-rent', priceMonthly: 10, currency: 'EUR', purchasable: false },
      { code: 'fiscal', context: 'all', priceMonthly: 3, currency: 'EUR', purchasable: true, agencyIncluded: true, agencyPurchasable: true },
    ]);
    start();
    fireEvent.click(screen.getByTestId('signup-profile-owner'));
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(tier) }));
    const missingPrices = await screen.findAllByRole('checkbox', { name: /Prezzo da configurare/ });
    expect(missingPrices).toHaveLength(2);
    for (const extra of missingPrices) expect(extra).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: /Non ancora acquistabile/ })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: /3,00/ })).toBeEnabled();
  });
  it('keeps Starter checkout available when the catalog includes guest identification', async () => {
    vi.mocked(CommercialSignupApi.getCatalog).mockResolvedValueOnce([
      { code: 'identification', context: 'short-rent', priceMonthly: null, currency: 'EUR', purchasable: false, includedInPlans: ['Starter', 'Pro', 'Scale'] },
    ]);
    start();
    fireEvent.click(screen.getByTestId('signup-profile-owner'));
    expect(await screen.findByText(/identificazione ospiti.*NFC/i, { selector: 'li' })).toBeVisible();
    expect(screen.queryByRole('checkbox', { name: /Identificazione ospiti/ })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Vai al riepilogo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rivedi i documenti' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferma consensi' }));
    expect(UsersApi.postOnboarding).toHaveBeenLastCalledWith(expect.objectContaining({
      commercialSignup: expect.objectContaining({ planTier: 'Starter', addons: ['identification'] }),
    }));
    expect(await screen.findByRole('button', { name: 'Vai al pagamento sicuro' })).toBeEnabled();
  });
  it('keeps SDI and its paid fiscal prerequisite on Starter while removing other extras', async () => {
    vi.mocked(CommercialSignupApi.getCatalog).mockResolvedValueOnce([
      { code: 'fiscal', context: 'all', priceMonthly: 5, currency: 'EUR', purchasable: true, ownerOffer: { priceMonthly: 7, purchasable: true } },
      { code: 'sdi', context: 'all', priceMonthly: 4, currency: 'EUR', purchasable: true, requires: ['fiscal'] },
      { code: 'channels', context: 'short-rent', priceMonthly: 15, currency: 'EUR', purchasable: true },
    ]);
    start();
    fireEvent.click(screen.getByTestId('signup-profile-owner'));
    const sdi = await screen.findByRole('checkbox', { name: /^Invio fatture allo SDI/ });
    fireEvent.click(sdi);
    expect(screen.getByRole('checkbox', { name: /^Documenti fiscali/ })).toBeChecked();
    expect(screen.getByText(/29,00/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: /Pro/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Channel manager/ }));
    fireEvent.click(screen.getByRole('button', { name: /Starter/ }));
    expect(sdi).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Channel manager/ })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Channel manager/ })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Vai al riepilogo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rivedi i documenti' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferma consensi' }));
    expect(UsersApi.postOnboarding).toHaveBeenLastCalledWith(expect.objectContaining({
      commercialSignup: expect.objectContaining({ planTier: 'Starter', addons: ['sdi', 'fiscal'] }),
    }));
  });
  it('adds included and separately priced modules to the same owner plan', async () => {
    vi.mocked(CommercialSignupApi.getCatalog).mockResolvedValueOnce([
      { code: 'channels', context: 'short-rent', priceMonthly: null, currency: 'EUR', purchasable: false, includedInPlans: ['Pro', 'Scale'] },
      { code: 'direct-booking', context: 'short-rent', priceMonthly: null, currency: 'EUR', purchasable: false, includedInPlans: ['Pro', 'Scale'] },
      { code: 'fiscal', context: 'all', priceMonthly: null, currency: 'EUR', purchasable: false, ownerOffer: { priceMonthly: 3, purchasable: true } },
    ]);
    start();
    fireEvent.click(screen.getByTestId('signup-profile-owner'));
    expect(await screen.findByText('Sincronizzazione dei calendari OTA tramite iCal')).toBeVisible();
    fireEvent.click(await screen.findByRole('button', { name: /Pro/ }));
    expect(await screen.findByText('Sincronizzazione automatica con i portali OTA')).toBeVisible();
    expect(screen.getByText('Sincronizzazione dei contenuti con i portali OTA')).toBeVisible();
    expect(screen.getByText('Hub messaggi integrato con i portali OTA')).toBeVisible();
    expect(screen.queryByText(/tramite iCal/)).not.toBeInTheDocument();
    expect(await screen.findByText('Prenotazioni dirette', { selector: 'li' })).toBeVisible();
    expect(screen.queryByRole('checkbox', { name: /Prenotazioni dirette/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: /3,00/ }));
    expect(screen.getByText(/23,00/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Vai al riepilogo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rivedi i documenti' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferma consensi' }));
    expect(UsersApi.postOnboarding).toHaveBeenLastCalledWith(expect.objectContaining({
      commercialSignup: expect.objectContaining({ planTier: 'Pro', addons: ['fiscal', 'channels', 'direct-booking'] }),
    }));
  });
  it('drops SDI when a plan change removes the fiscal documents it requires', async () => {
    vi.mocked(CommercialSignupApi.getCatalog).mockResolvedValueOnce([
      { code: 'fiscal', context: 'all', priceMonthly: null, currency: 'EUR', purchasable: false, includedInPlans: ['Scale'], ownerOffer: { priceMonthly: 5, purchasable: true } },
      { code: 'sdi', context: 'all', priceMonthly: 4, currency: 'EUR', purchasable: true, requires: ['fiscal'] },
    ]);
    start();
    fireEvent.click(screen.getByTestId('signup-profile-owner'));
    fireEvent.click(await screen.findByRole('button', { name: /Scale/ }));
    fireEvent.click(await screen.findByRole('checkbox', { name: /^Invio fatture allo SDI/ }));
    fireEvent.click(screen.getByRole('button', { name: /Pro/ }));
    expect(screen.getByRole('checkbox', { name: /^Invio fatture allo SDI/ })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: /^Documenti fiscali/ })).not.toBeChecked();
    fireEvent.click(screen.getByRole('button', { name: 'Vai al riepilogo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rivedi i documenti' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferma consensi' }));
    expect(UsersApi.postOnboarding).toHaveBeenLastCalledWith(expect.objectContaining({
      commercialSignup: expect.objectContaining({ planTier: 'Pro', addons: [] }),
    }));
  });
  it('drops SDI when the rental area removes the fiscal documents it requires', async () => {
    vi.mocked(CommercialSignupApi.getCatalog).mockResolvedValueOnce([
      { code: 'fiscal', context: 'short-rent', priceMonthly: 5, currency: 'EUR', purchasable: true },
      { code: 'sdi', context: 'all', priceMonthly: 4, currency: 'EUR', purchasable: true, requires: ['fiscal'] },
    ]);
    start();
    fireEvent.click(screen.getByTestId('signup-profile-owner'));
    fireEvent.click(await screen.findByRole('button', { name: /Pro/ }));
    fireEvent.click(await screen.findByRole('checkbox', { name: /^Invio fatture allo SDI/ }));
    expect(screen.getByRole('checkbox', { name: /^Documenti fiscali/ })).toBeChecked();
    fireEvent.click(screen.getByRole('radio', { name: 'Affitti lungo termine' }));
    expect(screen.getByRole('checkbox', { name: /^Invio fatture allo SDI/ })).not.toBeChecked();
    expect(screen.queryByRole('checkbox', { name: /^Documenti fiscali/ })).not.toBeInTheDocument();
  });
  it('requires an agency name and explains founder administration and invite-only membership', async () => {
    start(); fireEvent.click(screen.getByTestId('signup-profile-agency'));
    await screen.findByText('Sincronizzazione automatica con i portali OTA', { selector: 'li' });
    fireEvent.click(screen.getByRole('button', { name: 'Vai al riepilogo' }));
    expect(screen.getByLabelText('Nome dell’agenzia')).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveTextContent('Inserisci il nome');
    expect(screen.getByText(/Ne sarai titolare e amministratore/)).toBeVisible();
    const name = screen.getByRole('textbox', { name: 'Nome dell’agenzia' });
    expect(name).toBeRequired();
    expect(name).toHaveAccessibleDescription('Inserisci il nome dell’agenzia per andare al riepilogo.');
    fireEvent.change(name, { target: { value: '   ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Vai al riepilogo' }));
    expect(name).toHaveFocus();
    fireEvent.change(name, { target: { value: 'Nuova Agenzia' } });
    expect(screen.getByRole('button', { name: 'Vai al riepilogo' })).toBeEnabled();
  });
  it('resumes the scoped review after a reload and pause, and keeps choices when revisiting the same profile', async () => {
    const user = { id: 'user:resume', orgId: null } as UserDetail;
    const wizard = start(user);
    fireEvent.click(screen.getByTestId('signup-profile-agency'));
    fireEvent.change(screen.getByLabelText('Nome dell’agenzia'), { target: { value: 'Agenzia Test' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Affitti brevi e lunghi' }));
    const agentOption = await screen.findByRole('checkbox', { name: /AI: agenti/ });
    expect(agentOption).toBeEnabled();
    expect(screen.queryByRole('checkbox', { name: /Channel manager/ })).not.toBeInTheDocument();
    fireEvent.click(agentOption);
    fireEvent.click(screen.getByRole('button', { name: 'Indietro' }));
    fireEvent.click(screen.getByTestId('signup-profile-agency'));
    expect(screen.getByRole('checkbox', { name: /AI: agenti/ })).toBeChecked();
    expect(screen.getByLabelText('Nome dell’agenzia')).toHaveValue('Agenzia Test');
    fireEvent.click(screen.getByRole('button', { name: 'Vai al riepilogo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Metti in pausa' }));
    expect(screen.getByRole('heading', { name: 'Configurazione in pausa' })).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Riprendi la configurazione' }));
    expect(screen.getByText('Agenzia Test')).toBeVisible();
    wizard.unmount();
    start({ ...user, id: 'other' });
    expect(screen.getByTestId('signup-profile-owner')).toBeVisible();
    cleanup();
    start(user);
    expect(await screen.findByText('Agenzia Test')).toBeVisible();
    expect(screen.getByText('AI: agenti e assistente messaggi', { selector: 'li' })).toBeVisible();
    expect(screen.getByText('Affitti brevi e lunghi', { selector: 'dd' })).toBeVisible();
    expect(screen.queryByText('Conferma consensi')).not.toBeInTheDocument();
    sessionStorage.clear();
  });

  it('recommends the Host tier and counts the channel fee once plus each property', async () => {
    vi.mocked(CommercialSignupApi.getCatalog).mockResolvedValueOnce([
      { code: 'channels', context: 'short-rent', priceMonthly: 19, pricePerPropertyMonthly: 4, currency: 'EUR', purchasable: true, includedInPlans: ['Scale'] },
    ]);
    start();
    fireEvent.click(screen.getByTestId('signup-profile-owner'));
    const homes = screen.getByRole('spinbutton');
    fireEvent.change(homes, { target: { value: '10' } });
    expect(screen.getByRole('button', { name: /^Pro/ })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(await screen.findByRole('checkbox', { name: /Channel manager/ }));
    expect(screen.getByText(/59,00/)).toBeVisible();
    expect(screen.getByText(/79,00/)).toBeVisible(); // Mock base 20 + 19 + 4 × 10
    fireEvent.change(homes, { target: { value: '51' } });
    expect(screen.getByRole('button', { name: /^Scale/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('checkbox', { name: /Channel manager/ })).toBeNull();
    fireEvent.change(homes, { target: { value: '' } });
    expect(screen.getByRole('button', { name: 'Vai al riepilogo' })).toBeDisabled();
  });
  it('updates the estimate for three rooms without changing the commercial selection', async () => {
    start(); fireEvent.click(screen.getByTestId('signup-profile-agency'));
    fireEvent.change(screen.getByRole('textbox', { name: 'Nome dell’agenzia' }), { target: { value: 'Nuova Agenzia' } });
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '3' } });
    expect(await screen.findByText('Sincronizzazione automatica con i portali OTA', { selector: 'li' })).toBeVisible();
    expect(screen.queryByText(/Minimo mensile.*100,00/)).toBeNull();
    expect(screen.getByText('3 unità previste')).toBeVisible();
    expect(screen.getAllByText(/110,00/).at(-1)).toBeVisible();
    expect(screen.getByText('Minimo fatturato: 10 immobili.')).toBeVisible();
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '' } });
    expect(screen.getByText(/Inserisci da 0 a 10/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Vai al riepilogo' })).toBeEnabled();
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '800' } });
    fireEvent.click(screen.getByRole('button', { name: 'Vai al riepilogo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Rivedi i documenti' }));
    fireEvent.click(screen.getByRole('button', { name: 'Conferma consensi' }));
    expect(UsersApi.postOnboarding).toHaveBeenCalledWith(expect.objectContaining({
      commercialSignup: expect.objectContaining({ profile: 'agency', rooms: 1, addons: ['channels'] }),
    }));
    expect(await screen.findByRole('combobox', { name: 'Paese' })).toBeVisible();
    expect(refreshAccessToken).not.toHaveBeenCalled();
  });
});

describe('Base offers for new signups', () => {
  it('prices Host with no tier ceiling and preserves the quote on review', () => {
    start(undefined, false);
    fireEvent.click(screen.getByTestId('signup-profile-owner'));
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '51' } });
    expect(screen.getAllByText(/212/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /Prepara la richiesta/ }));
    expect(screen.getByRole('textbox').textContent).toContain('212');
  });
  it('reproduces the documented Agency example with optional recharges', () => {
    start(undefined, false);
    fireEvent.click(screen.getByTestId('signup-profile-agency'));
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '260' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /AI operativa/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /SDI/ }));
    fireEvent.change(screen.getByRole('spinbutton', { name: /Ricariche/ }), { target: { value: '8' } });
    fireEvent.change(screen.getByRole('spinbutton', { name: /Blocchi/ }), { target: { value: '5' } });
    expect(screen.getByText(/3.754,40/)).toBeVisible();
    expect(screen.queryByText(/Starter|Scale/)).toBeNull();
  });
});

describe('Base checkout', () => {
  const profile = {
    id: 'auth0|new-subscription', previousOfferEligible: false,
    base31Purchasable: ['host', 'extra-home', 'agency', 'ai', 'sdi'],
  } as UserDetail;
  afterEach(() => {
    subscription.status = 'none';
    subscription.billablePropertyCount = 0;
  });

  it('keeps SDI out of the plan checkout when the workspace buys it per issuer', () => {
    start({ ...profile, separateSdi: true, base31Purchasable: ['host', 'extra-home', 'agency', 'ai'] }, false);
    fireEvent.click(screen.getByTestId('signup-profile-owner'));
    expect(screen.queryByRole('checkbox', { name: /SDI/ })).toBeNull();
    expect(screen.getByText(/per ciascuna partita IVA idonea/)).toBeVisible();
    expect(screen.getByRole('button', { name: /Continua al pagamento/ })).toBeEnabled();
  });

  it('updates a registered Host draft only at checkout without creating the workspace again', async () => {
    checkout.mockClear();
    vi.mocked(UsersApi.postOnboarding).mockClear();
    const saved: NonNullable<UserDetail['commercialSignup']> = {
      catalog: 4, profile: 'owner', planTier: 'Starter', rentalArea: 'LongTerm', rooms: 1, addons: [],
    };
    start({ ...profile, orgId: 'host', commercialSignup: saved }, false);
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Immobili in abbonamento' }), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('checkbox', { name: /AI operativa/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: /SDI/ }));
    const vats = screen.getByRole('spinbutton', { name: 'Partite IVA' });
    const pay = screen.getByRole('button', { name: /Vai al pagamento sicuro/ });
    for (const value of ['', '0', '1.5', '10001']) {
      fireEvent.change(vats, { target: { value } });
      expect(pay).toBeDisabled();
    }
    fireEvent.change(vats, { target: { value: '2' } });
    expect(screen.getByTestId('base-checkout-summary')).toHaveTextContent('62,80');
    expect(screen.queryByTestId('signup-profile-owner')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(checkout).not.toHaveBeenCalled();
    fireEvent.click(pay);
    await waitFor(() => expect(checkout).toHaveBeenCalledTimes(1));
    expect(checkout.mock.calls[0][0]).toEqual({
      planTier: 'Starter', billingCountry: 'IT', returnPath: '/onboarding',
      commercialSignup: { ...saved, rooms: 3, addons: ['ai', 'sdi'], vatCount: 2 },
    });
    expect(saved).toMatchObject({ rooms: 1, addons: [] });
    expect(UsersApi.postOnboarding).not.toHaveBeenCalled();
  });

  it('applies a Design Partner code at 30% off with the partner packages and sends it to checkout', async () => {
    checkout.mockClear();
    flags.value = { designPartnerProgram: true };
    vi.mocked(DesignPartnerApi.check).mockRejectedValueOnce({ isAxiosError: true, response: { status: 422, data: { code: 'design_partner_code_invalid' } } })
      .mockResolvedValueOnce({ code: 'TEST-PARTNER', percentOff: 30, durationMonths: 36 });
    const saved: NonNullable<UserDetail['commercialSignup']> = {
      catalog: 4, profile: 'agency', planTier: 'Agency', rentalArea: 'ShortTerm', agencyName: 'Test agency',
      rooms: 3, addons: ['ai', 'sdi'], vatCount: 1,
    };
    const purchasable = ['agency', 'ai', 'sdi', 'ai-partner', 'sdi-partner'];
    start({ ...profile, orgId: 'agency', commercialSignup: saved, base31Purchasable: purchasable }, false);
    const field = screen.getByRole('textbox', { name: 'Hai un codice Design Partner?' });
    fireEvent.change(field, { target: { value: 'x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Applica' }));
    expect(screen.getByRole('alert')).toHaveTextContent('non è valido');
    expect(DesignPartnerApi.check).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: ' wrong-code ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Applica' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Design Partner non è valido');
    expect(DesignPartnerApi.check).toHaveBeenLastCalledWith('WRONG-CODE', expect.anything());
    fireEvent.change(field, { target: { value: 'test-partner' } });
    fireEvent.click(screen.getByRole('button', { name: 'Applica' }));
    expect(await screen.findByText(/Codice TEST-PARTNER applicato/)).toBeVisible();
    const summary = screen.getByTestId('base-checkout-summary');
    expect(summary).toHaveTextContent(/Pacchetto AI Design Partner.*24,00/);
    expect(summary).toHaveTextContent(/Pacchetto SDI Design Partner.*64,50/);
    expect(summary).toHaveTextContent(/listino · 156,40/);
    expect(summary).toHaveTextContent(/36 mesi · -46,92/);
    expect(summary).toHaveTextContent(/Totale mensile · 109,48/);
    fireEvent.click(screen.getByRole('button', { name: /Vai al pagamento sicuro/ }));
    await waitFor(() => expect(checkout).toHaveBeenCalledTimes(1));
    expect(checkout.mock.calls[0][0].commercialSignup).toEqual({ ...saved, partnerCode: 'TEST-PARTNER' });
    fireEvent.click(screen.getByRole('button', { name: 'Rimuovi' }));
    expect(screen.getByTestId('base-checkout-summary')).not.toHaveTextContent('Pacchetto');
    flags.value = {};
  });

  it('blocks a Design Partner checkout when the partner packages are not on sale', async () => {
    checkout.mockClear();
    flags.value = { designPartnerProgram: true };
    vi.mocked(DesignPartnerApi.check).mockResolvedValueOnce({ code: 'TEST-PARTNER', percentOff: 30, durationMonths: 36 });
    const saved: NonNullable<UserDetail['commercialSignup']> = {
      catalog: 4, profile: 'agency', planTier: 'Agency', rentalArea: 'ShortTerm', agencyName: 'Test agency', rooms: 3, addons: ['ai'],
    };
    start({ ...profile, orgId: 'agency', commercialSignup: saved, base31Purchasable: ['agency', 'ai'] }, false);
    const pay = screen.getByRole('button', { name: /Vai al pagamento sicuro/ });
    expect(pay).toBeEnabled();
    fireEvent.change(screen.getByRole('textbox', { name: 'Hai un codice Design Partner?' }), { target: { value: 'TEST-PARTNER' } });
    fireEvent.click(screen.getByRole('button', { name: 'Applica' }));
    expect(await screen.findByText(/Codice TEST-PARTNER applicato/)).toBeVisible();
    expect(pay).toBeDisabled();
    flags.value = {};
  });

  it('reactivates an agency with at least its billable properties and lets it drop unavailable modules', async () => {
    checkout.mockClear();
    vi.mocked(UsersApi.postOnboarding).mockClear();
    subscription.status = 'canceled';
    subscription.billablePropertyCount = 6;
    const saved: NonNullable<UserDetail['commercialSignup']> = {
      catalog: 4, profile: 'agency', planTier: 'Agency', rentalArea: 'Both', agencyName: 'Test agency',
      rooms: 2, addons: ['ai', 'sdi'], vatCount: 3,
    };
    start({ ...profile, orgId: 'agency', commercialSignup: saved, base31Purchasable: ['agency'] }, false);
    const rooms = screen.getByRole('spinbutton', { name: 'Immobili in abbonamento' });
    const pay = screen.getByRole('button', { name: /Vai al pagamento sicuro/ });
    expect(rooms).toHaveValue(6);
    expect(rooms).toHaveAttribute('min', '6');
    expect(pay).toBeDisabled();
    for (const name of [/AI operativa/, /SDI/]) {
      const extra = screen.getByRole('checkbox', { name });
      expect(extra).toBeChecked();
      expect(extra).toBeEnabled();
      fireEvent.click(extra);
      expect(extra).toBeDisabled();
    }
    expect(screen.queryByRole('spinbutton', { name: 'Partite IVA' })).toBeNull();
    expect(screen.getByTestId('base-checkout-summary')).toHaveTextContent('Test agency');
    expect(screen.getByTestId('base-checkout-summary')).toHaveTextContent('84,00');
    for (const value of ['5', '6.5', '10001']) {
      fireEvent.change(rooms, { target: { value } });
      expect(pay).toBeDisabled();
    }
    fireEvent.change(rooms, { target: { value: '8' } });
    expect(pay).toBeEnabled();
    fireEvent.click(pay);
    await waitFor(() => expect(checkout).toHaveBeenCalledTimes(1));
    expect(checkout.mock.calls[0][0].commercialSignup).toEqual({ ...saved, rooms: 8, addons: [], vatCount: 0 });
    expect(UsersApi.postOnboarding).not.toHaveBeenCalled();
  });

  it('keeps an existing subscription awaiting payment on the billing portal flow', () => {
    subscription.status = 'incomplete';
    start({ ...profile, orgId: 'unpaid', commercialSignup: {
      catalog: 4, profile: 'owner', planTier: 'Starter', rooms: 1, addons: [],
    } }, false);
    expect(screen.queryByRole('spinbutton', { name: 'Immobili in abbonamento' })).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.getByRole('button', { name: /Gestisci o completa il pagamento/ })).toBeEnabled();
  });
  it('only shows previous terms to eligible users', () => {
    start(profile, false);
    expect(screen.queryByTestId('previous-offer')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('signup-profile-owner'));
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '2' } });
    expect(screen.getByRole('button', { name: /Continua al pagamento/ })).toBeVisible();
  });
  it('does not silently remove an unavailable extra to proceed with checkout', () => {
    start({ ...profile, base31Purchasable: ['host'] }, false);
    fireEvent.click(screen.getByTestId('signup-profile-owner'));
    fireEvent.click(screen.getByRole('checkbox', { name: /SDI/ }));
    expect(screen.queryByRole('button', { name: /Continua al pagamento/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Prepara la richiesta/ })).toBeVisible();
  });
  it.each([['owner', 'Starter', '58,80'], ['agency', 'Agency', '70,80']])(
    '%s preserves area, properties, VAT count and exact amount after consent',
    async (kind, tier, price) => {
      start(profile, false);
      fireEvent.click(screen.getByTestId('signup-profile-' + kind));
      if (kind === 'agency') fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Test agency' } });
      fireEvent.change(screen.getByRole('combobox'), { target: { value: 'bothAreas' } });
      fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '2' } });
      fireEvent.click(screen.getByRole('checkbox', { name: /AI operativa/ }));
      fireEvent.click(screen.getByRole('checkbox', { name: /SDI/ }));
      fireEvent.change(screen.getByRole('spinbutton', { name: /partite IVA/i }), { target: { value: '2' } });
      fireEvent.click(screen.getByRole('button', { name: /Continua al pagamento/ }));
      fireEvent.click(screen.getByRole('button', { name: /Conferma consensi/ }));
      expect(UsersApi.postOnboarding).toHaveBeenLastCalledWith(expect.objectContaining({
        rentalType: 'Both',
        commercialSignup: expect.objectContaining({ profile: kind, planTier: tier, rooms: 2, catalog: 4, vatCount: 2, addons: ['ai', 'sdi'] }),
      }));
      expect(await screen.findByTestId('base-checkout-summary')).toHaveTextContent(price);
    },
  );
});
