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

function renderCard(item: SupplierPicker, onOpen = vi.fn()) {
  render(createElement(I18nextProvider, { i18n }, createElement(SupplierCard, { supplier: item, onOpen })));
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
    fireEvent.click(within(screen.getByTestId('marketplace-supplier-org-1')).getByRole('button', { name: 'Vedi la scheda' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('SupplierCard_WithoutAPhoto_ShowsThePlaceholder_AndWithOne_ShowsTheFirstPhoto', () => {
    renderCard(supplier());
    renderCard(supplier({ orgId: 'org-2', photoUrls: ['/uploads/old.jpg', 'https://cdn.example.com/team.jpg'] }));

    expect(within(screen.getByTestId('marketplace-supplier-org-1')).getByTestId('supplier-photo').querySelector('img')).toBeNull();
    expect(within(screen.getByTestId('marketplace-supplier-org-2')).getByTestId('supplier-photo').querySelector('img')).toHaveAttribute('src', 'https://cdn.example.com/team.jpg');
  });

  it('SupplierCard_Facts_AreTheServicesTheJobsThePriceWithItsCentsAndTheUsualAnswer', () => {
    renderCard(supplier({ categories: ['cleaning', 'laundry'], priceFromCents: 3500, priceFromUnit: 'PerVisit', medianResponseMinutes: 30, completedJobs: 38, hostOrigin: true }));

    expect(screen.getByTestId('marketplace-supplier-categories')).toHaveTextContent('Pulizie, Lavanderia');
    expect(screen.getByTestId('marketplace-supplier-jobs')).toHaveTextContent('38 lavori');
    expect(screen.getByTestId('marketplace-supplier-facts')).toHaveTextContent(/^da 35,00\s€/);
    expect(screen.getByTestId('supplier-trusted-badge')).toHaveTextContent('Fidato');
  });

  it('SupplierCard_WithVotes_ShowsTheMeanBeforeTheJobs_AndWithoutThem_ShowsNoStar', () => {
    renderCard(supplier({ completedJobs: 38, rating: 4.9, ratingCount: 21 }));
    renderCard(supplier({ orgId: 'org-2', completedJobs: 38 }));

    const voted = within(screen.getByTestId('marketplace-supplier-org-1')).getByTestId('marketplace-supplier-jobs');
    expect(voted).toHaveTextContent('4,94,9 su 5, da 21 voti· 38 lavori');
    expect(within(voted).getByText('4,9')).toHaveAttribute('aria-hidden', 'true');
    expect(within(screen.getByTestId('marketplace-supplier-org-2')).queryByTestId('marketplace-supplier-rating')).not.toBeInTheDocument();
  });

  it.each([
    ['cleaning', 'PerJob', 'a pulizia'],
    ['laundry', 'PerJob', 'a consegna'],
    ['maintenance', 'PerJob', 'a visita'],
    ['plumbing', 'PerJob', 'a intervento'],
    ['plumbing', 'PerHour', "l'ora"],
  ] as const)('SupplierCard_ThePriceOf_%s_%s_Is_%s', (category, priceFromUnit, words) => {
    renderCard(supplier({ categories: [category], priceFromCents: 4500, priceFromUnit, hostOrigin: true }));
    expect(screen.getByTestId('marketplace-supplier-facts').textContent?.endsWith(` ${words}`)).toBe(true);
  });

  it('useSupplierFilters_TheListStartsFromTheRanking_AndTheOtherOrdersAreOneChoiceAway', () => {
    expect(SUPPLIER_SORTS[0]).toBe('recommended');
    expect(SUPPLIER_SORTS).toEqual(['recommended', 'name', 'price', 'response']);

    const start = filtersAt('/marketplace');
    expect(start.sort).toBe('recommended');

    const byPrice = filtersAt('/marketplace?sort=price');
    expect(byPrice.sort).toBe('price');
    expect(filtersAt('/marketplace?sort=rating').sort).toBe('recommended');
  });
});
