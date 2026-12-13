import { createElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import type { SupplierPicker } from '@/types/service-request';
import { SupplierCard } from '../components/supplier-card';
import { SUPPLIER_SORTS, useSupplierFilters } from '../lib/use-supplier-filters';

const supplier = (overrides: Partial<SupplierPicker> = {}): SupplierPicker => ({
  orgId: 'org-1',
  legalName: 'Pulizie Rossi',
  phone: '',
  email: '',
  categories: ['cleaning'],
  comuni: ['Rimini'],
  photoUrls: [],
  ...overrides,
});

function renderCard(item: SupplierPicker, onOpen = vi.fn(), rows = { facts: false, bio: false }) {
  render(createElement(I18nextProvider, { i18n }, createElement(SupplierCard, { supplier: item, rows, onOpen })));
  return onOpen;
}

function filtersAt(address: string) {
  const wrapper = ({ children }: { children: ReactNode }) => createElement(MemoryRouter, { initialEntries: [address] }, children);
  return renderHook(() => useSupplierFilters(), { wrapper }).result.current;
}

beforeEach(async () => {
  await i18n.changeLanguage('it');
});

describe('the ranking of the suppliers (SP-REL): what the host sees', () => {
  it('SupplierCard_OnlyTheSupplierTheServerMarks_IsSaidRecommended_WithoutAnyScore', () => {
    renderCard(supplier({ recommended: true, verified: true }));

    expect(screen.getByTestId('supplier-recommended-badge')).toHaveTextContent('Consigliato');
    expect(screen.getByTestId('marketplace-supplier-org-1').textContent).not.toMatch(/\d+\s*(punti|pt|\/\s*100)/i);
    expect(screen.getByTestId('marketplace-verified-badge')).toBeInTheDocument();
  });

  it('SupplierCard_ASupplierThatIsNotMarked_HasNoBadge_AndTheCardStillOpens', () => {
    const onOpen = renderCard(supplier({ recommended: false }));
    renderCard(supplier({ orgId: 'org-2' }));

    expect(screen.queryByTestId('supplier-recommended-badge')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('marketplace-supplier-org-1'));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('SupplierCard_WithoutAPhoto_ShowsItsInitials_AndWithOne_ShowsTheFirstPhoto', () => {
    renderCard(supplier());
    renderCard(supplier({ orgId: 'org-2', photoUrls: ['/uploads/old.jpg', 'https://cdn.example.com/team.jpg'] }));

    expect(within(screen.getByTestId('marketplace-supplier-org-1')).getByText('PR')).toHaveAttribute('aria-hidden', 'true');
    expect(within(screen.getByTestId('marketplace-supplier-org-2')).getByTestId('supplier-photo')).toHaveAttribute('src', 'https://cdn.example.com/team.jpg');
  });

  it('SupplierCard_CategoriesAndFacts_AreShortChipsWithAnIconAndTheirWords', () => {
    renderCard(supplier({ categories: ['cleaning', 'laundry'], priceFromCents: 3500, priceFromUnit: 'PerVisit', medianResponseMinutes: 30 }), vi.fn(), { facts: true, bio: false });

    const chips = within(screen.getByTestId('marketplace-supplier-categories')).getAllByRole('listitem');
    expect(chips.map((chip) => chip.textContent)).toEqual(['Pulizie', 'Lavanderia']);
    chips.forEach((chip) => expect(chip.querySelector('svg')).toHaveAttribute('aria-hidden', 'true'));
    const facts = within(screen.getByTestId('marketplace-supplier-facts')).getAllByRole('listitem');
    expect(facts.map((fact) => fact.textContent)).toEqual([expect.stringContaining('38,50'), 'Risposta in ~30 minuti']);
  });

  it('useSupplierFilters_TheListStartsFromTheRanking_AndTheOtherOrdersAreOneChoiceAway', () => {
    expect(SUPPLIER_SORTS[0]).toBe('recommended');
    expect(SUPPLIER_SORTS).toEqual(['recommended', 'name', 'price', 'response']);

    const start = filtersAt('/marketplace');
    expect(start.sort).toBe('recommended');
    expect(start.active).toBe(0);

    expect(filtersAt('/marketplace?sort=recommended').active).toBe(0);
    const byPrice = filtersAt('/marketplace?sort=price');
    expect(byPrice.sort).toBe('price');
    expect(byPrice.active).toBe(1);
    expect(filtersAt('/marketplace?sort=rating').sort).toBe('recommended');
  });
});
