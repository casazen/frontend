import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AxiosError, AxiosHeaders } from 'axios';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import { PropertySheetPage } from '../property-sheet/property-sheet-page';

const state = vi.hoisted(() => ({ archivedAt: null as string | null }));
const duplicate = vi.hoisted(() => vi.fn());
const archive = vi.hoisted(() => vi.fn());
vi.mock('@/queries/use-properties', () => ({
  useProperty: () => ({
    isPending: false,
    isError: false,
    data: { id: 'p1', name: 'Villa Test', address: 'Via delle Prove 8', unit: '', postalCode: '22021', city: 'Bellagio', maxGuests: 4, currency: 'EUR', cinCode: '', archivedAt: state.archivedAt },
  }),
  useDuplicateProperty: () => ({ mutateAsync: duplicate, isPending: false }),
  useArchiveProperty: () => ({ mutateAsync: archive, isPending: false }),
}));
vi.mock('@/queries/use-property-sheet', () => ({
  usePropertyCompleteness: () => ({ data: undefined }),
  usePropertyGroups: () => ({ data: [] }),
}));
vi.mock('@/features/settings-center/use-see-plan-path', () => ({ useSeePlanPath: () => '/app/account/billing' }));
vi.mock('../property-sheet/sheet-general-section', () => ({ SheetGeneralSection: () => <p>general</p> }));

const workspace: WorkspaceContextValue = {
  contexts: [{ contextKey: 'short-rent', roleKey: 'property_owner', displayName: 'short-rent', permissions: ['property.write'], defaultRoute: '/app/short-rent' }],
  activeContext: 'short-rent',
  isReady: true,
  setActiveContext: () => undefined,
  hasPermission: (_context, permission) => permission === 'property.write',
  getDefaultRoute: (key) => `/app/${key}`,
};

function renderSheet(propertyGeneralDetails: boolean) {
  return render(
    <WorkspaceContext.Provider value={workspace}>
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, propertyGeneralDetails }, isLoading: false }}>
        <QueryClientProvider client={new QueryClient()}>
          <MemoryRouter initialEntries={['/app/settings/properties/p1/general']}>
            <Routes>
              <Route path="/app/settings/properties/:propertyId/:section" element={<PropertySheetPage />} />
            </Routes>
          </MemoryRouter>
        </QueryClientProvider>
      </FeatureFlagsContext.Provider>
    </WorkspaceContext.Provider>,
  );
}

function problem(status: number, code: string) {
  const headers = new AxiosHeaders();
  return new AxiosError('Refused', String(status), { headers }, undefined, {
    status, statusText: 'Refused', headers: {}, config: { headers }, data: { code, detail: 'refused' },
  });
}

async function choose(item: string) {
  fireEvent.keyDown(screen.getByTestId('property-sheet-more'), { key: 'Enter' });
  fireEvent.click(within(await screen.findByRole('menu')).getByRole('menuitem', { name: item }));
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});
beforeEach(() => {
  state.archivedAt = null;
  duplicate.mockReset();
  archive.mockReset();
});
afterEach(() => cleanup());

describe('PropertySheetPage: Duplica and Archivia', () => {
  it('has no «…» menu with the flag off', () => {
    renderSheet(false);
    expect(screen.queryByTestId('property-sheet-more')).not.toBeInTheDocument();
  });

  it('duplicates with the name «(copia)» and a different unit', async () => {
    duplicate.mockResolvedValue({ id: 'p2' });
    renderSheet(true);
    await choose('Duplica');
    const dialog = await screen.findByTestId('property-duplicate-dialog');
    expect(within(dialog).getByTestId('property-duplicate-name')).toHaveValue('Villa Test (copia)');
    fireEvent.click(within(dialog).getByTestId('property-duplicate-confirm'));
    expect(await within(dialog).findByText(i18n.t('propertySheet.duplicate.errors.sameAddress'))).toBeInTheDocument();
    expect(duplicate).not.toHaveBeenCalled();
    fireEvent.change(within(dialog).getByTestId('property-duplicate-unit'), { target: { value: 'Interno 2' } });
    fireEvent.click(within(dialog).getByTestId('property-duplicate-confirm'));
    await waitFor(() => expect(duplicate).toHaveBeenCalledWith({ id: 'p1', data: { name: 'Villa Test (copia)', unit: 'Interno 2' } }));
  });

  it('shows the address refused by the server next to the unit', async () => {
    duplicate.mockRejectedValue(problem(409, 'duplicate_property_address'));
    renderSheet(true);
    await choose('Duplica');
    const dialog = await screen.findByTestId('property-duplicate-dialog');
    fireEvent.change(within(dialog).getByTestId('property-duplicate-unit'), { target: { value: 'B' } });
    fireEvent.click(within(dialog).getByTestId('property-duplicate-confirm'));
    expect(await within(dialog).findByText(i18n.t('propertySheet.duplicate.errors.sameAddress'))).toBeInTheDocument();
    expect(within(dialog).getByTestId('property-duplicate-unit')).toHaveAttribute('aria-invalid', 'true');
  });

  it('links the plan when the plan has no room for another property', async () => {
    duplicate.mockRejectedValue(problem(403, 'plan_limit_reached'));
    renderSheet(true);
    await choose('Duplica');
    const dialog = await screen.findByTestId('property-duplicate-dialog');
    fireEvent.change(within(dialog).getByTestId('property-duplicate-unit'), { target: { value: 'B' } });
    fireEvent.click(within(dialog).getByTestId('property-duplicate-confirm'));
    const limit = await within(dialog).findByTestId('property-duplicate-plan-limit');
    expect(within(limit).getByRole('link', { name: 'Vedi il piano' })).toHaveAttribute('href', '/app/account/billing');
  });

  it('archives after a confirmation and shows why the server refuses', async () => {
    archive.mockRejectedValueOnce(problem(409, 'property_archive_has_upcoming_bookings'));
    renderSheet(true);
    await choose('Archivia');
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Archivia' }));
    expect(await within(dialog).findByTestId('property-archive-refusal')).toHaveTextContent(i18n.t('propertySheet.archive.errors.upcomingBookings'));
    expect(archive).toHaveBeenCalledWith({ id: 'p1', archived: true });
  });

  it('restores an archived property', async () => {
    state.archivedAt = '2026-12-01T10:00:00Z';
    archive.mockResolvedValue({ isArchived: false, archivedAt: null });
    renderSheet(true);
    expect(screen.getByTestId('property-sheet-archived')).toHaveTextContent('Archiviato');
    await choose('Ripristina');
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Ripristina' }));
    await waitFor(() => expect(archive).toHaveBeenCalledWith({ id: 'p1', archived: false }));
  });
});
