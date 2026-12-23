import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { getArea } from '@/config/areas';
import type { AppContextKey } from '@/config/route-manifest';
import { useWorkspace } from '@/hooks/use-workspace';
import { stubViewportWidth } from '@/test/viewport';
import { AppShellContext } from '../app-shell-context';
import { Header } from '../header';

vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: vi.fn() }));
vi.mock('@/components/auth/user-menu', () => ({ UserMenu: () => <button type="button" data-testid="user-menu-trigger" /> }));
vi.mock('@/components/org/org-badge', () => ({ OrgBadge: ({ area }: { area?: AppContextKey }) => (
  <div data-testid="org-badge">{area && <span data-testid="header-area">{i18n.t(getArea(area).nameKey)}</span>}</div>
) }));

function renderHeader(props: React.ComponentProps<typeof Header> = {}, { contextKey, path = '/' }: { contextKey?: AppContextKey; path?: string } = {}) {
  vi.mocked(useWorkspace).mockReturnValue({ isReady: true } as unknown as ReturnType<typeof useWorkspace>);
  const header = <MemoryRouter initialEntries={[path]}><Header {...props} /></MemoryRouter>;
  return render(contextKey ? <AppShellContext.Provider value={{ contextKey }}>{header}</AppShellContext.Provider> : header);
}

describe('Header (UI-05)', () => {
  beforeEach(async () => {
    stubViewportWidth(1280);
    await i18n.changeLanguage('it');
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
  });

  it('Header_PropertiesPageOnAPhone_KeepsOnlyTheTitleAndTheBell', () => {
    stubViewportWidth(390);
    renderHeader(
      { search: <button type="button">Cerca</button>, notifications: <button type="button">Notifiche</button>, help: <button type="button">Guida</button> },
      { contextKey: 'short-rent', path: '/app/short-rent/properties' },
    );

    const header = screen.getByRole('banner');
    expect(header).toHaveTextContent('Immobili');
    expect(within(header).getByRole('button', { name: 'Notifiche' })).toBeInTheDocument();
    expect(within(header).queryByRole('button', { name: 'Cerca' })).not.toBeInTheDocument();
    expect(within(header).queryByTestId('user-menu-trigger')).not.toBeInTheDocument();
    expect(within(header).queryByTestId('org-badge')).not.toBeInTheDocument();
  });

  describe('what is always there', () => {
    it('Header_Rendered_HasTheOrganizationAndTheProfileAndNothingElse', () => {
      renderHeader();

      const header = screen.getByRole('banner');
      expect(within(header).getByTestId('org-badge')).toBeInTheDocument();
      expect(within(header).getByTestId('user-menu-trigger')).toBeInTheDocument();
      expect(within(header).queryAllByRole('button')).toHaveLength(1);
      expect(within(header).queryByTestId('header-search')).not.toBeInTheDocument();
    });

    it('Header_Rendered_HasNoMenuButtonAndNoLanguageSwitch', () => {
      renderHeader();

      expect(screen.queryByRole('button', { name: 'Apri menu di navigazione' })).not.toBeInTheDocument();
      expect(screen.queryByTestId('language-switcher')).not.toBeInTheDocument();
    });

    it('Header_Rendered_IsTheStickyBannerOfTheOneHeightOfTheApp', () => {
      renderHeader();

      const header = screen.getByRole('banner');
      expect(header.tagName).toBe('HEADER');
      expect(header).toHaveClass('sticky', 'top-0');
      expect(header).toHaveClass('h-[var(--header-height)]');
      expect(header.className).not.toMatch(/(^|\s)h-16(\s|$)/);
    });
  });

  describe('the places where the other functions plug in', () => {
    it('Header_FunctionsThatExist_AreMountedInTheirPlaces', () => {
      renderHeader({
        search: <button type="button">Cerca</button>,
        notifications: <button type="button">Notifiche</button>,
        help: <button type="button">Aiuto</button>,
      });

      const header = screen.getByRole('banner');
      const buttons = within(header).getAllByRole('button').map((button) => button.textContent || button.getAttribute('data-testid'));
      expect(buttons).toEqual(['Cerca', 'Notifiche', 'Aiuto', 'user-menu-trigger']);
      expect(within(screen.getByTestId('header-search')).getByRole('button', { name: 'Cerca' })).toBeInTheDocument();
    });

    it.each([
      ['search', { search: <button type="button">Cerca</button> }, 'Cerca'],
      ['notifications', { notifications: <button type="button">Notifiche</button> }, 'Notifiche'],
      ['help', { help: <button type="button">Aiuto</button> }, 'Aiuto'],
    ])('Header_Only%s_MountsOnlyThatOne', (_name, props, label) => {
      renderHeader(props);

      const labels = within(screen.getByRole('banner'))
        .getAllByRole('button')
        .map((button) => button.textContent)
        .filter(Boolean);
      expect(labels).toEqual([label]);
    });
  });

  describe('where the user is', () => {
    it('Header_Phone_NamesTheAreaWhereTheSidebarIsNotThere', () => {
      stubViewportWidth(390);
      renderHeader({}, { contextKey: 'long-rent' });

      expect(screen.getByTestId('header-area')).toHaveTextContent('Affitti lunghi');
    });

    it('Header_PhoneOutsideAShell_HasNoAreaToName', () => {
      stubViewportWidth(390);
      renderHeader();

      expect(screen.queryByTestId('header-area')).not.toBeInTheDocument();
    });

    it.each([768, 1024, 1280])('Header_%ipxWide_LeavesTheNameOfTheAreaToTheSidebar', (width) => {
      stubViewportWidth(width);
      renderHeader({}, { contextKey: 'short-rent' });

      expect(screen.queryByTestId('header-area')).not.toBeInTheDocument();
    });

    it('Header_AreaOnAPhone_IsOnlyALabelNotAButton', () => {
      stubViewportWidth(390);
      renderHeader({}, { contextKey: 'supplier' });

      const label = screen.getByTestId('header-area');
      expect(within(label).queryByRole('button')).not.toBeInTheDocument();
      expect(within(label).queryByRole('link')).not.toBeInTheDocument();
    });
  });
});
