import { renderHook } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import type { ReactNode } from 'react';
import i18n from '@/i18n/config';
import type { AccountPropertyRow } from '../account-properties-model';
import { useAccountPropertiesList, type AccountPropertyConfigure } from '../account-properties-list';

function Wrapper({ children }: { children: ReactNode }) {
  return <I18nextProvider i18n={i18n}><MemoryRouter>{children}</MemoryRouter></I18nextProvider>;
}

const row = {
  property: { id: 'p1', name: 'Casa Zen', city: 'Roma', address: 'Via Roma', rentalMode: 'Short' },
  mode: 'Short', state: null, lease: null, needsCompleting: false, missing: [], advice: [], responsible: null, people: 0,
} as unknown as AccountPropertyRow;

function listWith(configure: AccountPropertyConfigure | null) {
  const { result } = renderHook(() => useAccountPropertiesList({
    rights: { shortRead: true, shortWrite: true, longRead: true, longWrite: true },
    membersKnown: true, peopleKnown: true, onAssignOne: vi.fn(), onAssignMany: vi.fn(), onRestore: vi.fn(), onDelete: vi.fn(), onWho: vi.fn(), onAdd: undefined,
    configure,
  }), { wrapper: Wrapper });
  return result.current;
}

const menuWith = (configure: AccountPropertyConfigure | null) => listWith(configure).menu!;
const primaryWith = (configure: AccountPropertyConfigure | null) => listWith(configure).primaryAction!;

beforeAll(async () => {
  await i18n.changeLanguage('it');
});

describe('Amministrazione › Immobili: «Configura»', () => {
  it('keeps «Configura» in the menu of a property that has to be completed first', () => {
    const configure = { sheet: (id: string) => `/sheet/${id}`, houseGuide: null };
    const incomplete = { ...row, needsCompleting: true };
    expect(primaryWith(configure)(incomplete, () => undefined)).toEqual(expect.objectContaining({ id: 'complete' }));
    expect(menuWith(configure)(incomplete)).toContainEqual(expect.objectContaining({ id: 'configure' }));
  });

  const configure: AccountPropertyConfigure = { sheet: (id) => `/app/settings/properties/${id}/general`, houseGuide: (id) => `/app/short-rent/settings/house-guide?propertyId=${id}` };

  it('opens the sheet and the house guide of a short-rent property in Impostazioni', () => {
    const menu = menuWith(configure)(row);
    expect(menu).not.toContainEqual(expect.objectContaining({ id: 'configure' }));
    expect(primaryWith(configure)(row, () => undefined)).toEqual(expect.objectContaining({ id: 'configure', label: 'Configura', href: '/app/settings/properties/p1/general' }));
    expect(menu).toContainEqual(expect.objectContaining({ id: 'house-guide', label: 'Guida della casa', href: '/app/short-rent/settings/house-guide?propertyId=p1' }));
  });

  it('offers nothing to configure for a long rental, without the house guide or for who is not the agency admin', () => {
    expect(menuWith(configure)({ ...row, mode: 'Long' } as AccountPropertyRow)).not.toContainEqual(expect.objectContaining({ id: 'configure' }));
    expect(menuWith({ ...configure, houseGuide: null })(row)).not.toContainEqual(expect.objectContaining({ id: 'house-guide' }));
    const none = menuWith(null)(row);
    expect(primaryWith(null)(row, () => undefined)).not.toEqual(expect.objectContaining({ id: 'configure' }));
    expect(none).not.toContainEqual(expect.objectContaining({ id: 'configure' }));
    expect(none).not.toContainEqual(expect.objectContaining({ id: 'house-guide' }));
  });
});
