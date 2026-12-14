import { formatEuro } from "../site-pricing";
import { fireEvent, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it } from 'vitest';
import { createSiteI18n, type SiteLocale } from '../site-i18n';
import { PricingSection } from '../components/ai-sections';

function show(view: string, lng: SiteLocale = 'it') {
  history.replaceState(null, '', '#' + view);
  const i18n = createSiteI18n(lng);
  const { container } = render(<I18nextProvider i18n={i18n}>
    <PricingSection legal={{ name: null, address: null, vatId: null, email: null }} />
  </I18nextProvider>);
  return { container, i18n };
}

afterEach(() => history.replaceState(null, '', '/'));

describe('Price tools', () => {
  it.each(['it', 'en'] as const)('shows independent estimates, totals and savings in %s', lng => {
    const { container } = show('prezzi', lng);
    const [agency, host] = screen.getAllByRole('spinbutton');
    fireEvent.change(agency, { target: { value: '260' } });
    fireEvent.change(host, { target: { value: '10' } });
    expect(container.querySelector('.cz-saving-amount')?.textContent).toContain(formatEuro(5720, lng));
    for (const n of [3663.9, 71.9]) expect(container.querySelector('tfoot')?.textContent).toContain(formatEuro(n, lng));
    expect(container.querySelector('#agency-extra')?.textContent).toContain(formatEuro(3640, lng));
    expect(container.querySelector('#host-extra')?.textContent).toContain(formatEuro(48, lng));
    fireEvent.change(agency, { target: { value: '' } });
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(container.querySelector('.cz-saving-amount')?.textContent).toBe('—');
    expect(container.textContent).not.toMatch(/NaN|site\.calc|{{/);
  });
});
