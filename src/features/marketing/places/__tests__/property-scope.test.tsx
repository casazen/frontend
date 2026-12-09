import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { PropertyScopePicker } from '../property-scope-picker';
import { ALL_HOMES, NO_HOME, apiPropertyId, apiSubject, choiceOf, isHome, scopeLabel } from '../property-scope';

const ONE_HOME = [{ id: 'house', name: 'Villa Sofia', photoUrl: 'https://img.example/villa.jpg' }];
const TWO_HOMES = [...ONE_HOME, { id: 'sea', name: 'Casa del Mare', photoUrl: null }];

beforeEach(async () => {
  await i18n.changeLanguage('it');
});

describe('the place of a marketing content', () => {
  it('sends neither a home nor a subject for all the homes, and the brand subject without a home', () => {
    expect([apiPropertyId(NO_HOME), apiSubject(NO_HOME)]).toEqual([null, 'brand']);
    expect([apiPropertyId(ALL_HOMES), apiSubject(ALL_HOMES)]).toEqual([null, null]);
    expect([apiPropertyId('house'), apiSubject('house')]).toEqual(['house', null]);
    expect([apiPropertyId(''), apiSubject('')]).toEqual([null, null]);
    expect([isHome('house'), isHome(NO_HOME), isHome(ALL_HOMES), isHome('')]).toEqual([true, false, false, false]);
  });

  it('reads a stored content back as the choice it was made with', () => {
    expect(choiceOf({ propertyId: 'house', subjectKind: null })).toBe('house');
    expect(choiceOf({ propertyId: null, subjectKind: 'brand' })).toBe(NO_HOME);
    expect(choiceOf({ propertyId: null })).toBe(ALL_HOMES);
  });

  it('labels a campaign of no home as «Nessuna casa», not as all the homes', () => {
    const t = i18n.t.bind(i18n);
    expect(scopeLabel({ propertyId: null, subjectKind: 'brand' }, t)).toBe('Nessuna casa');
    expect(scopeLabel({ propertyId: null, subjectKind: null }, t)).toBe('Tutte le case');
    expect(scopeLabel({ propertyId: 'house', propertyName: 'Villa Sofia', subjectKind: null }, t)).toBe('Villa Sofia');
  });

  it('labels it in English too', async () => {
    await i18n.changeLanguage('en');
    expect(scopeLabel({ propertyId: null, subjectKind: 'brand' }, i18n.t.bind(i18n))).toBe('No specific home');
  });
});

describe('PropertyScopePicker', () => {
  it('puts «Nessuna casa» first, with an icon instead of photos, even with a single home', () => {
    const onChange = vi.fn();
    render(
      <PropertyScopePicker legend="Dove" name="place" options={ONE_HOME} value="house" onChange={onChange} testIdPrefix="place" allowAll={false} allowNoHome />,
    );

    const radios = within(screen.getByRole('group', { name: 'Dove' })).getAllByRole('radio');
    expect(radios.map((radio) => radio.getAttribute('value'))).toEqual([NO_HOME, 'house']);
    expect(screen.getByRole('radio', { name: /Nessuna casa/ })).toBe(screen.getByTestId('place-brand'));
    expect(screen.getByText(/Per un evento o per il tuo marchio/)).toBeVisible();
    expect(screen.getByTestId('no-home-icon')).toBeVisible();

    fireEvent.click(screen.getByTestId('place-brand'));
    expect(onChange).toHaveBeenCalledWith(NO_HOME);
  });

  it('offers it before «Tutte le case» and hides it when not allowed', () => {
    const { rerender } = render(
      <PropertyScopePicker legend="Dove" name="place" options={TWO_HOMES} value="" onChange={vi.fn()} testIdPrefix="place" allowAll allowNoHome />,
    );
    expect(screen.getAllByRole('radio').map((radio) => radio.getAttribute('value'))).toEqual([NO_HOME, ALL_HOMES, 'house', 'sea']);

    rerender(<PropertyScopePicker legend="Dove" name="place" options={TWO_HOMES} value="" onChange={vi.fn()} testIdPrefix="place" allowAll />);
    expect(screen.queryByTestId('place-brand')).toBeNull();
  });
});
