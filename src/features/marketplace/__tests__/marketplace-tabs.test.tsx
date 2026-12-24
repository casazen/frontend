import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import i18n from '@/i18n/config';
import { MarketplaceTabs } from '../components/marketplace-tabs';

const viewport = vi.hoisted(() => ({ phone: true }));
vi.mock('@/hooks/use-media-query', async (original) => ({
  ...(await original<typeof import('@/hooks/use-media-query')>()),
  useMediaQuery: () => viewport.phone,
}));
vi.mock('../lib/use-active-count', () => ({ useActiveCount: () => 2 }));

function Address() {
  return <output>{useLocation().pathname}</output>;
}

function renderTabs(select: boolean) {
  return render(
    <MemoryRouter initialEntries={['/app/short-rent/marketplace/category/cleaning']}>
      <MarketplaceTabs section="discover" select={select} />
      <Address />
    </MemoryRouter>,
  );
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});
afterEach(() => {
  cleanup();
  viewport.phone = true;
});

describe('MarketplaceTabs', () => {
  it('is one field on a phone where the suppliers are searched, and opens the chosen section', () => {
    renderTabs(true);
    const field = screen.getByRole('combobox', { name: 'Sezione' });
    expect(field).toHaveValue('discover');
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument();

    fireEvent.change(field, { target: { value: 'mine' } });

    expect(screen.getByRole('status')).toHaveTextContent('/app/short-rent/marketplace/mine');
  });

  it('stays two links on the other pages of a phone and on a computer', () => {
    renderTabs(false);
    expect(screen.getAllByRole('link')).toHaveLength(2);
    cleanup();
    viewport.phone = false;
    renderTabs(true);
    expect(screen.getAllByRole('link')).toHaveLength(2);
  });
});
