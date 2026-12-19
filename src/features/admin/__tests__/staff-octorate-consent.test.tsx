import { StrictMode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { propertyPreparationApi, type PreparationRow } from '@/api/property-activation.api';
import i18n from '@/i18n/config';
import { OCTORATE_CONNECT_PATH } from '@/features/integrations/octorate/octorate-callback';
import { captureStaffOctorateCallback, rememberStaffConsentAgency, takeStaffOctorateCallback } from '../staff-octorate-callback';
import { StaffOctorateConsent } from '../staff-octorate-consent';

vi.mock('@/api/property-activation.api', () => ({ propertyPreparationApi: { startConsent: vi.fn(), completeConsent: vi.fn() } }));

const agency = 'bb000000-0000-4000-8000-000000000002';
const other = 'aa000000-0000-4000-8000-000000000001';
const state = 'staff.' + agency.replaceAll('-', '') + '.L9aYh69p-K_40';
const known: PreparationRow = {
  id: 'row-1', propertyId: 'one', batchId: 'batch-1', propertyName: 'Sample Home', accommodationId: '101',
  orgId: agency, organizationName: 'Agency One', canAuthorizeManagedConsent: true, status: 'WaitingForLicense',
  supplierReference: null, errorCode: 'octorate_auth_failed', updatedAt: '2026-12-03T10:15:00Z',
};

function enterCallback(search: string) {
  window.history.replaceState(null, '', OCTORATE_CONNECT_PATH + '?' + search);
  captureStaffOctorateCallback();
}

function show(rows = [known]) {
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<StrictMode><QueryClientProvider client={cache}><StaffOctorateConsent rows={rows} /></QueryClientProvider></StrictMode>);
}

beforeEach(async () => {
  vi.resetAllMocks();
  sessionStorage.clear();
  await i18n.changeLanguage('it');
});
afterEach(() => {
  takeStaffOctorateCallback();
  window.history.replaceState(null, '', '/');
});

describe('super admin agency consent', () => {
  it('offers one action across batches for the same agency and renews ready agencies; ineligible rows have no action', async () => {
    show([known, { ...known, id: 'row-2', batchId: 'batch-2', accommodationId: '102' },
      { ...known, orgId: other, organizationName: 'Agency Two', status: 'Ready' },
      { ...known, orgId: 'independent', organizationName: 'Independent', canAuthorizeManagedConsent: false },
      { ...known, orgId: 'new', organizationName: 'Without ID', accommodationId: null },
      { ...known, orgId: 'legacy', canAuthorizeManagedConsent: undefined }]);
    const action = within(screen.getByRole('region', { name: 'Agency One' })).getByRole('button', { name: 'Autorizza l’accesso alle strutture' });
    fireEvent.click(within(screen.getByRole('region', { name: 'Agency Two' })).getByText('Gestisci l’autorizzazione del channel manager'));
    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(within(screen.getByRole('region', { name: 'Agency Two' })).getByRole('button', { name: 'Rinnova l’accesso alle strutture' })).toBeInTheDocument();
    vi.mocked(propertyPreparationApi.startConsent).mockResolvedValue({ authorizationUrl: 'http://invalid.example.test' });
    fireEvent.click(action);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(propertyPreparationApi.startConsent).toHaveBeenCalledExactlyOnceWith(agency);
    expect(propertyPreparationApi.completeConsent).not.toHaveBeenCalled();
  });

  it('keeps renewal optional when the API confirms access and the licence is blocking setup', async () => {
    show([{ ...known, id: 'old', updatedAt: '2026-11-30T00:00:00Z' },
      { ...known, accommodationVerifiedAt: '2026-12-03T10:00:00Z', errorCode: 'octorate_preparation_license_inactive' }]);
    const agencyScope = within(screen.getByRole('region', { name: 'Agency One' }));
    expect(agencyScope.getByText('Accesso API già verificato per le strutture in elenco.')).toBeInTheDocument();
    expect(agencyScope.queryByRole('button', { name: 'Autorizza l’accesso alle strutture' })).not.toBeInTheDocument();
    const manage = agencyScope.getByText('Gestisci l’autorizzazione del channel manager');
    expect(manage.closest('details')).not.toHaveAttribute('open');
    fireEvent.click(manage);
    expect(agencyScope.getByRole('button', { name: 'Rinnova l’accesso alle strutture' })).toBeVisible();
  });

  it('cleans the callback before routing and completes once under Strict Mode with the agency from state', async () => {
    enterCallback(new URLSearchParams({ state, code: 'sample-code', error_uri: 'ignored' }).toString());
    expect(window.location.pathname).toBe('/app/admin/property-preparation');
    expect(window.location.search).toBe('');
    expect(window.history.state).toBeNull();
    expect(sessionStorage.length).toBe(0);
    vi.mocked(propertyPreparationApi.completeConsent).mockResolvedValue({ verifiedCount: 3 });
    show();
    expect(await screen.findByText('Accesso verificato per 3 strutture. CasaZen riprende la preparazione.')).toBeInTheDocument();
    expect(propertyPreparationApi.completeConsent).toHaveBeenCalledExactlyOnceWith(agency, 'sample-code', state);
  });

  it('leaves a host callback on the host route and forwards a cancelled staff return without state to the same agency', async () => {
    rememberStaffConsentAgency(agency);
    enterCallback('code=host-code&state=host-state');
    expect(window.location.pathname).toBe(OCTORATE_CONNECT_PATH);
    expect(takeStaffOctorateCallback()).toBeUndefined();
    enterCallback('error=access_denied&error_description=ignore');
    expect(window.location.search).toBe('');
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('Autorizzazione annullata sul channel manager');
    expect(propertyPreparationApi.completeConsent).not.toHaveBeenCalled();
  });

  it('refuses mismatched or malformed staff state without a request', async () => {
    rememberStaffConsentAgency(other);
    enterCallback(new URLSearchParams({ state, code: 'sample' }).toString());
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('La risposta del channel manager è incompleta');
    expect(propertyPreparationApi.completeConsent).not.toHaveBeenCalled();
    enterCallback('code=another&state=staff.malformed');
    expect(window.location.search).toBe('');
    expect(takeStaffOctorateCallback()?.kind).toBe('invalid');
  });

  it('explains a remote 403 with the returned property ID and error type and allows starting a fresh consent', async () => {
    enterCallback(new URLSearchParams({ state, code: 'sample' }).toString());
    vi.mocked(propertyPreparationApi.completeConsent).mockRejectedValue({
      isAxiosError: true, response: { status: 409, data: {
        code: 'octorate_managed_consent_refused', upstreamStatus: 403, upstreamType: 'AccessDenied',
        accommodationId: '101', body: 'private body must not be rendered',
      } },
    });
    show();
    const message = await screen.findByRole('alert');
    expect(message).toHaveTextContent('101 · HTTP 403 · AccessDenied');
    expect(message).not.toHaveTextContent('private body');
    await waitFor(() => expect(screen.getByRole('button')).toBeEnabled());
    expect(propertyPreparationApi.completeConsent).toHaveBeenCalledTimes(1);
  });
});
