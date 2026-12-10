import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import type { AppContextKey } from '@/config/route-manifest';
import { AgencySettingsDirectory } from '../agency-settings-directory';

const access = vi.hoisted(() => ({ areas: [] as AppContextKey[], permission: vi.fn() }));
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({ contexts: access.areas.map(contextKey => ({ contextKey })), hasPermission: access.permission }),
}));

function open(areas: AppContextKey[], embed: boolean) {
  access.areas = areas;
  return render(
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={new QueryClient()}>
        <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, siteEmbed: embed }, isLoading: false }}>
          <MemoryRouter><AgencySettingsDirectory sections={[{ id: 'company', label: 'Organization' }]} /></MemoryRouter>
        </FeatureFlagsContext.Provider>
      </QueryClientProvider>
    </I18nextProvider>,
  );
}
const paths = () => screen.getAllByRole('link').map(link => link.getAttribute('href'));

describe('AgencySettingsDirectory', () => {
  afterEach(cleanup);

  it('collects permitted rental and agency settings once and filters the directory by name', () => {
    access.permission.mockReturnValue(true);
    open(['account', 'short-rent', 'long-rent'], true);
    expect(paths()).toEqual(expect.arrayContaining(['/app/account/people/roles', '/app/account/settings?portal=istat', '/app/short-rent/channels', '/app/short-rent/settings/embed', '/app/account/settings?section=company']));
    expect(paths().filter(path => path?.endsWith('/settings/plan'))).toHaveLength(1);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: i18n.t('nav.embed') } });
    expect(paths()).toEqual(['/app/short-rent/settings/embed']);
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
