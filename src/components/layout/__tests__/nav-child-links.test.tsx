import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { ROUTE_MANIFEST } from '@/config/route-manifest';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import { NavChildLinks } from '../nav-child-links';

vi.mock('@/hooks/use-commercial-profile', () => import('@/test/subscribed-workspace'));
function renderLinks(parentPath: string, hasPermission: WorkspaceContextValue['hasPermission'] = () => true) {
  const workspace: WorkspaceContextValue = {
    contexts: [],
    activeContext: null,
    isReady: true,
    setActiveContext: vi.fn(),
    hasPermission,
    getDefaultRoute: () => '/app',
  };
  return render(
    <WorkspaceContext.Provider value={workspace}>
      <MemoryRouter>
        <NavChildLinks parentPath={parentPath} />
      </MemoryRouter>
    </WorkspaceContext.Provider>,
  );
}

describe('NavChildLinks (UI-04a)', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  afterEach(() => {
    cleanup();
  });

  it('NavChildLinks_PageWithChildren_LinksToEachOfThemByItsMenuName', () => {
    renderLinks('/app/short-rent/compliance');

    const group = screen.getByRole('group', { name: 'Pagine collegate' });
    const links = within(group).getAllByRole('link');
    expect(links.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['Alloggiati', '/app/short-rent/alloggiati'],
      ['ISTAT', '/app/short-rent/compliance/istat'],
      ['Imposta di soggiorno', '/app/short-rent/reports/tourist-tax'],
      ['CIN', '/app/short-rent/compliance/cin'],
      ['Notifica cantonale', '/app/short-rent/compliance/cantonal'],
      ['Verifiche', '/app/short-rent/verifications'],
    ]);
  });

  it('NavChildLinks_EnglishUi_UsesTheEnglishNames', async () => {
    await i18n.changeLanguage('en');
    renderLinks('/app/admin/settings');

    expect(screen.getByRole('group', { name: 'Related pages' })).toBeInTheDocument();
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Integrations',
      'Demo environment',
      'AI configuration',
      'Tourist tax',
      'Long-term rental reference data',
      'ISTAT regions',
    ]);
  });

  it('NavChildLinks_UserWhoMayOpenOnlySomeChildren_ListsOnlyThose', () => {
    renderLinks('/app/short-rent/compliance', (_ctx, permission) => permission !== 'booking.read');

    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual(['Imposta di soggiorno', 'CIN', 'Verifiche']);
  });

  it('NavChildLinks_UserWhoMayOpenNone_ShowsNothing', () => {
    const { container } = renderLinks('/app/short-rent/approval-queue', (_ctx, permission) => permission !== 'verification.decision');

    expect(container).toBeEmptyDOMElement();
  });

  it('NavChildLinks_PageWithoutChildren_ShowsNothing', () => {
    const { container } = renderLinks('/app/short-rent/marketplace');

    expect(container).toBeEmptyDOMElement();
  });

  it('NavChildLinks_NoWorkspace_ListsEveryChildOfThePage', () => {
    render(
      <MemoryRouter>
        <NavChildLinks parentPath="/app/short-rent/compliance" />
      </MemoryRouter>,
    );

    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Alloggiati',
      'ISTAT',
      'Imposta di soggiorno',
      'CIN',
      'Notifica cantonale',
      'Verifiche',
    ]);
  });

  it('NavChildLinks_NoRouter_ShowsNothingAndDoesNotFail', () => {
    const { container } = render(<NavChildLinks parentPath="/app/short-rent/compliance" />);

    expect(container).toBeEmptyDOMElement();
  });
});

describe('pages that hang from a menu entry link to their children', () => {
  const sources = import.meta.glob<string>(['/src/**/*.tsx', '!/src/**/*.test.tsx', '!/src/**/__tests__/**'], {
    query: '?raw',
    import: 'default',
    eager: true,
  });
  const parents = [
    ...new Set(
      ROUTE_MANIFEST.filter((entry) => entry.navParent && entry.context === 'supplier').map((entry) => entry.navParent as string),
    ),
  ];

  it('has at least one parent', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(100);
    expect(parents.length).toBeGreaterThanOrEqual(1);
  });

  it.each(parents)('%s links its children (NavChildLinks, or the groups of a settings hub)', (parent) => {
    const files = Object.entries(sources)
      .filter(
        ([, source]) =>
          source.includes(`<NavChildLinks parentPath="${parent}"`) || (source.includes('<SettingsLinkGroups') && source.includes(`'${parent}'`)),
      )
      .map(([file]) => file);
    expect(files.length, `no page links the children of ${parent}`).toBeGreaterThanOrEqual(1);
  });
});
