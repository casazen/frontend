import { act, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { expect, it, vi } from 'vitest';
import { getManifestEntry } from '@/config/route-manifest';
import i18n from '@/i18n/config';
import { ManifestRoute } from '../manifest-route';

vi.mock('@/pages/RoutinesPage', () => ({ RoutinesPage: () => <p>Routines</p> }));
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({ contexts: [{ contextKey: 'short-rent', roleKey: 'property_owner' }] }),
}));

it('updates a direct URL as the server confirms, grants and revokes access to a workspace without signup metadata', async () => {
  const path = '/app/short-rent/automations';
  const client = new QueryClient();
  const update = (active: boolean, modules: string[]) =>
    act(() => { client.setQueryData(['me'], { workspaceSubscriptionActive: active, commercialEnabledAddons: modules }); });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}><ManifestRoute entry={getManifestEntry(path)!} /></MemoryRouter>
    </QueryClientProvider>,
  );
  expect(screen.getByRole('heading')).toHaveTextContent(i18n.t('commercial.subscriptionRequired'));
  expect(screen.getByRole('link')).toHaveAttribute('href', '/app/short-rent/settings/billing');
  update(true, []);
  expect(screen.getByRole('heading')).toHaveTextContent(i18n.t('commercial.moduleRequired'));
  update(true, ['ai']);
  expect(await screen.findByText('Routines')).toBeVisible();
  update(false, ['ai']);
  expect(screen.queryByText('Routines')).not.toBeInTheDocument();
  expect(screen.getByRole('heading')).toHaveTextContent(i18n.t('commercial.subscriptionRequired'));
});
