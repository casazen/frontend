import { render, screen, within } from '@testing-library/react';
import { UserPlus } from 'lucide-react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@/i18n/config';
import { stubViewportWidth } from '@/test/viewport';
import { AppShellContext } from '../app-shell-context';
import { PageHeader } from '../page-header';
import { STAFF_PHONE_BAR_ID } from '../use-staff-phone-bar';

function renderHeader(contextKey: string, path = '/app/admin/users') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppShellContext.Provider value={{ contextKey } as never}>
        <div id={STAFF_PHONE_BAR_ID} data-testid="bar" />
        <main><PageHeader title="Utenti" description="Descrizione" primary={{ label: 'Invita', icon: UserPlus, to: '/x' }} /></main>
      </AppShellContext.Provider>
    </MemoryRouter>,
  );
  return within(screen.getByTestId('bar'));
}

describe('the title of a staff page on a phone', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is in the top bar with the main action as an icon', () => {
    stubViewportWidth(390);
    const bar = renderHeader('admin');
    expect(bar.getByRole('heading', { level: 1, name: 'Utenti' })).toBeVisible();
    expect(bar.getByRole('link', { name: 'Invita' })).toHaveAttribute('href', '/x');
    expect(screen.queryByText('Descrizione')).toBeNull();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('has the way back on the settings', () => {
    stubViewportWidth(390);
    expect(renderHeader('admin', '/app/admin/settings').getByRole('link', { name: 'Indietro' })).toHaveAttribute('href', '/app/admin');
  });

  it('stays in the page on a computer and in the other areas', () => {
    stubViewportWidth(1440);
    expect(renderHeader('admin').queryByRole('heading')).toBeNull();
  });
});
