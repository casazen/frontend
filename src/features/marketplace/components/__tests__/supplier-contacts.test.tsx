import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n/config';
import type { SupplierPicker } from '@/types/service-request';
import { SupplierContacts } from '../supplier-sections';

const supplier = (overrides: Partial<SupplierPicker> = {}): SupplierPicker => ({
  orgId: 'org-1',
  legalName: 'TEST Pulizie Rossi',
  phone: '+39 333 123 4567',
  email: 'rossi@example.com',
  categories: ['cleaning'],
  comuni: ['Rimini'],
  photoUrls: [],
  ...overrides,
});

function renderContacts(item: SupplierPicker) {
  render(
    <I18nextProvider i18n={i18n}>
      <SupplierContacts supplier={item} />
    </I18nextProvider>,
  );
}

beforeEach(async () => {
  await i18n.changeLanguage('it');
});

describe('SupplierContacts', () => {
  it('SupplierContacts_HabitualSupplier_OpensItsWhatsAppChat', () => {
    renderContacts(supplier({ hostOrigin: true }));

    expect(screen.getByTestId('marketplace-supplier-whatsapp')).toHaveAttribute('href', 'https://wa.me/393331234567');
  });

  it('SupplierContacts_MarketplaceSupplier_IsReachedOnlyInsideCasaZen', () => {
    renderContacts(supplier({ hostOrigin: false }));

    expect(screen.queryByTestId('marketplace-supplier-whatsapp')).not.toBeInTheDocument();
  });

  it('SupplierContacts_OriginNotGiven_HasNoWhatsAppLink', () => {
    renderContacts(supplier());

    expect(screen.queryByTestId('marketplace-supplier-whatsapp')).not.toBeInTheDocument();
  });
});
