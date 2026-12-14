import { fireEvent, render, screen, within } from '@testing-library/react';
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
  it.each(['it', 'en'] as const)('compares plans, distinguishes paid from unavailable and adjusts channel cost in %s', lng => {
    const { container, i18n } = show('confronto', lng);
    const row = screen.getByText(i18n.t('site.calc.features.channels'), { selector: 'th' }).closest('tr')!;
    const cells = within(row).getAllByRole('cell');
    expect(cells[0].textContent).toBe(i18n.t('site.calc.no'));
    fireEvent.change(screen.getAllByRole('spinbutton')[2], { target: { value: '10' } });
    expect(cells[1].textContent).toContain('59');
    expect(container.querySelector('.cz-agency .cz-all-in')?.textContent).toContain('187');
    expect(container.querySelector('tfoot')?.textContent).toContain('222');
    expect(container.querySelector('tfoot')?.textContent).toContain('254');
    fireEvent.change(screen.getAllByRole('spinbutton')[2], { target: { value: '20' } });
    expect(cells[1].textContent).toContain('99');
    expect(cells[2].textContent).toBe(i18n.t('site.calc.included'));
    const checks = screen.getByText(i18n.t('site.calc.features.identification'), { selector: 'th' }).closest('tr')!;
    expect(within(checks).getAllByText(i18n.t('site.calc.included'))).toHaveLength(3);
    expect(container.textContent).not.toContain('site.calc.');
  });

  it.each(['it', 'en'] as const)('only asks for apartments and distinguishes mandates in %s', lng => {
    const { container } = show('prezzi', lng);
    expect(container.querySelectorAll('.cz-calculator input, .cz-calculator select')).toHaveLength(1);
    fireEvent.change(screen.getAllByRole('spinbutton')[0], { target: { value: '260' } });
    expect(container.querySelector('.cz-recommend h3')?.textContent).toBe('Agency');
    expect(container.querySelector('.cz-recommend strong')?.textContent).toContain(lng === 'it' ? '2.288' : '2,288');
    expect(container.querySelector('.cz-saving-amount')?.textContent).toContain(lng === 'it' ? '7.072' : '7,072');
    expect(container.querySelector('.cz-agency .cz-all-in')?.textContent).toContain(lng === 'it' ? '4.290' : '4,290');
    expect(container.textContent).not.toMatch(/site\.calc|NaN|{{/);
  });

  it('updates on either stepper, handles quote-only portfolios and suppresses estimates for invalid inputs', () => {
    const { container, i18n } = show('calcolatore');
    const units = screen.getAllByRole('spinbutton')[0];
    fireEvent.change(units, { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: i18n.t('site.calc.more') }));
    expect(container.querySelector('.cz-agency .cz-all-in')?.textContent).toContain('140,80');
    fireEvent.click(screen.getByRole('button', { name: i18n.t('site.calc.less') }));
    expect(container.querySelector('.cz-agency .cz-all-in')?.textContent).toContain('133,10');
    expect(container.querySelector('#host strong')?.textContent).toContain('Starter');
    fireEvent.change(units, { target: { value: '400' } });
    expect(container.querySelector('.cz-recommend')?.textContent).toContain('preventivo');
    fireEvent.change(units, { target: { value: '' } });
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(container.querySelector('.cz-saving-amount')?.textContent).toBe('—');
  });
});
