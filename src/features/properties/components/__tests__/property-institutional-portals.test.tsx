import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n/config';
import { ApiClient } from '@/api/client';
import type { PropertyDetailDto } from '@/types';
import { PropertyInstitutionalPortals } from '../property-institutional-portals';

vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ contexts: [], hasPermission: () => false }) }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: {} }) }));

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('the ISTAT portal of a property', () => {
  it.each([
    [{ status: 'ToVerify', host: 'region.example.com', source: '', checkedOn: '2026-12-24' }, 'ross1000.area.to_verify'],
    [{ status: 'NoAddress', host: null, source: '', checkedOn: '2026-12-24' }, 'ross1000.area.no_address'],
    [null, 'accountSettings.portals.istatUnavailable'],
    [undefined, 'accountSettings.portals.istatUnavailable'],
  ])('says why CasaZen sends nothing from here: %o', async (istatArea, key) => {
    await i18n.changeLanguage('it');
    vi.spyOn(ApiClient, 'get').mockResolvedValue({
      alloggiatiAvailable: false, istatSupported: false, istatAvailable: false, effectiveFrom: { alloggiati: null, istat: null }, delegationVersion: '2026-11-v1', istatArea,
    });
    const property = { id: 'p1', name: 'TEST Roma', country: 'IT', city: 'Roma', comuneIstatCode: '058091' } as PropertyDetailDto;
    render(<I18nextProvider i18n={i18n}><QueryClientProvider client={new QueryClient()}><MemoryRouter>
      <PropertyInstitutionalPortals property={property} canWrite section="istat" />
    </MemoryRouter></QueryClientProvider></I18nextProvider>);

    expect(await screen.findByText(i18n.t(key))).toBeInTheDocument();
  });
});
