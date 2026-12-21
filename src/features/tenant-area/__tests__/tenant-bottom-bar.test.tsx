import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import i18n from '@/i18n/config';
import { TenantAreaShell } from '../tenant-area-shell';

const logout = vi.fn();
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ logout }) }));

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/portale-conduttore" element={<TenantAreaShell />}>
          <Route index element={<p>contratti</p>} />
          <Route path="contratti/:leaseId/*" element={<p>contratto</p>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('it');
});
afterEach(cleanup);

describe('the bar at the bottom of the tenant portal (LR-24)', () => {
  it('has the four places of the lease and «Altro» with the contracts and the way out', async () => {
    renderAt('/portale-conduttore/contratti/lease-1');
    const bar = screen.getByTestId('tenant-bottom-nav');
    expect(within(bar).getByTestId('tenant-bottom-contract')).toHaveAttribute('href', '/portale-conduttore/contratti/lease-1');
    expect(within(bar).getByTestId('tenant-bottom-maintenance')).toHaveAttribute('href', '/portale-conduttore/contratti/lease-1/manutenzione');
    fireEvent.click(within(bar).getByTestId('tenant-bottom-more'));
    const sheet = await screen.findByTestId('tenant-bottom-more-sheet');
    expect(within(sheet).getByTestId('tenant-more-contracts')).toHaveAttribute('href', '/portale-conduttore');
    fireEvent.click(within(sheet).getByTestId('tenant-more-sign-out'));
    expect(logout).toHaveBeenCalled();
  });

  it('is not there on the list of the contracts', () => {
    renderAt('/portale-conduttore');
    expect(screen.queryByTestId('tenant-bottom-nav')).toBeNull();
  });
});
