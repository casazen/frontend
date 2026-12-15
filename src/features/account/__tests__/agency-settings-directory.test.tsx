import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import type { AppContextKey } from '@/config/route-manifest';
import { AgencySettingsDetail } from '../agency-settings-detail';
import { AgencySettingsDirectory } from '../agency-settings-directory';

const access = vi.hoisted(() => ({ admin: false, areas: [] as AppContextKey[], permission: vi.fn() }));
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({ contexts: access.areas.map(contextKey => ({ contextKey, roleKey: access.admin ? 'org_admin' : 'member' })), hasPermission: access.permission }),
}));

function open(areas: AppContextKey[], embed: boolean, path?: string, admin = false, mandates = false) {
  access.admin = admin;
  access.areas = areas;
  const client = new QueryClient();
  client.setQueryData(['me'], {
    workspaceSubscriptionActive: true,
    commercialEnabledAddons: ['channels', 'direct-booking', 'compliance', 'operations', 'fiscal', 'ai'],
  });
  return render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={client}>
        <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, agencyTier: true, ownerMandateRepresentation: mandates, siteEmbed: embed, guestPortal: true }, isLoading: false }}>
          <MemoryRouter initialEntries={[path ?? '/app/account/settings']}>
            {path ? <AgencySettingsDetail><span data-testid="editor" /></AgencySettingsDetail> : <AgencySettingsDirectory />}
          </MemoryRouter>
        </FeatureFlagsContext.Provider>
      </QueryClientProvider>
    </I18nextProvider>,
  );
}
const paths = () => screen.getAllByRole('link').map(link => link.getAttribute('href')?.replace('?from=agency-settings', '')).filter(path => !path?.includes('?category='));

describe('AgencySettingsDirectory', () => {
  afterEach(cleanup);

  it.each([[true, true], [true, false], [false, true]])('checks mandate visibility for admin=%s and flag=%s', (admin, enabled) => {
    access.permission.mockReturnValue(true);
    const view = open(['account', 'short-rent'], true, undefined, admin, enabled);
    expect(view.container.querySelectorAll('a[href="/app/account/settings?section=mandates"]')).toHaveLength(admin && enabled ? 1 : 0);
  });

  it('collects permitted rental and agency settings once and filters the directory by name', () => {
    access.permission.mockReturnValue(true);
    open(['account', 'short-rent', 'long-rent'], true);
    expect(paths()).toEqual(expect.arrayContaining(['/app/account/people/roles', '/app/account/settings?portal=istat', '/app/short-rent/channels', '/app/short-rent/settings/embed', '/app/account/settings?section=company']));
    expect(paths().filter(path => path?.endsWith('/settings/plan'))).toHaveLength(1);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: i18n.t('nav.embed') } });
    expect(paths()).toEqual(['/app/short-rent/settings/embed']);
  });

  it.each([
    ['PEC', '/app/account/billing?section=billing&from=agency-settings'],
    ['posti letto', '/app/account/settings?portal=istat'],
    ['wordpress', '/app/short-rent/settings/embed?from=agency-settings'],
    ['iCal', '/app/account/settings?option=ical'],
    ['galleria', '/app/account/settings?option=photos'],
  ])('finds the configuration for %s and links to its editor', async (query, destination) => {
    await i18n.changeLanguage('it');
    access.permission.mockReturnValue(true);
    open(['account', 'short-rent'], true);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: query } });
    expect(screen.getAllByRole('link').map(link => link.getAttribute('href'))).toContain(destination);
  });

  it.each([
    ['workspace', '/app/account/people/roles'], ['operations', '/app/short-rent/bookings/flow'],
    ['reference', '/app/account/settings?portal=istat'], ['business', '/app/account/settings?option=rules'],
    ['channels', '/app/account/settings?option=ical'], ['access', '/app/short-rent/settings/guest-portal'],
    ['website', '/app/short-rent/settings/domain'], ['communication', '/app/short-rent/settings/ai'],
    ['money', '/app/account/settings?section=billing'],
  ])('opens the %s category and its own configuration links', (category, destination) => {
    access.permission.mockReturnValue(true);
    const view = open(['account', 'short-rent'], true, '/app/account/settings?category=' + category);
    expect(screen.getByRole('heading', { level: 1 })).toBeVisible();
    expect(paths()).toContain(destination);
    view.unmount();
    open(['account', 'short-rent'], true, destination);
    expect(screen.getByTestId('editor')).toBeVisible();
    expect(document.querySelector('a[aria-current="page"]')).toBeTruthy();
  });

  it('respects permissions, feature flags and the available rental areas', () => {
    access.permission.mockImplementation((_area, perm) => perm !== 'org.members.manage');
    const view = open(['account', 'short-rent'], false);
    expect(paths()).not.toContain('/app/short-rent/settings/embed');
    expect(paths()).not.toContain('/app/account/people/roles');
    view.unmount();
    open(['account', 'long-rent'], true);
    expect(paths()).toContain('/app/long-rent/settings/plan');
    expect(paths()).not.toContain('/app/account/settings?portal=istat');
    expect(paths().some(path => path?.includes('/short-rent/'))).toBe(false);
  });
});
