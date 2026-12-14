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
    expect(cells[3].textContent).toBe(i18n.t('site.calc.included'));
    expect(cells[1].textContent).toContain('39');
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '10' } });
    expect(cells[2].textContent).toContain('59');
    expect(container.textContent).not.toContain('site.calc.');
  });

  it('fills recognized values, adds required fiscal documents and computes a twelve-month projection', () => {
    const { container } = show('calcolatore');
    const total = () => container.querySelector('.cz-amount strong')!.textContent;
    expect(total()).toContain('199');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Gestisco 7 immobili. Voglio automatizzare i messaggi.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Compila con l’AI' }));
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('pro');
    expect((screen.getByLabelText('Immobili') as HTMLInputElement).value).toBe('7');
    expect(total()).toContain('108');
    fireEvent.click(screen.getByLabelText('Invio fatture allo SDI'));
    expect((screen.getByLabelText('Documenti fiscali') as HTMLInputElement).checked).toBe(true);
    expect(total()).toContain('129');
    fireEvent.click(screen.getByRole('button', { name: 'Anno' }));
    expect(total()).toContain('1548');
    fireEvent.click(screen.getByLabelText('Documenti fiscali'));
    expect((screen.getByLabelText('Invio fatture allo SDI') as HTMLInputElement).checked).toBe(false);
    expect(total()).toContain('1296');
  });

  it('respects explicitly requested seat counts when suggesting a plan', () => {
    show('calcolatore');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Gestisco 2 immobili e servono 12 utenti.' } });
    fireEvent.click(screen.getByRole('button', { name: 'Compila con l’AI' }));
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('scale');
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '2 immobili, 4 utenti' } });
    fireEvent.click(screen.getByRole('button', { name: 'Compila con l’AI' }));
    expect((screen.getByRole('combobox') as HTMLSelectElement).value).toBe('pro');
  });

  it('keeps an over-capacity plan or custom quote from displaying invented savings', () => {
    const { container } = show('calcolatore', 'en');
    const plan = screen.getByRole('combobox');
    fireEvent.change(plan, { target: { value: 'starter' } });
    expect(container.querySelector('.cz-amount strong')?.textContent).toBe('—');
    fireEvent.change(plan, { target: { value: 'agency' } });
    fireEvent.change(screen.getByLabelText('Properties'), { target: { value: '400' } });
    expect(container.querySelector('.cz-benefit strong')?.textContent).toBe('—');
    expect(container.querySelector('.cz-price-alert')?.textContent).toContain('400');
  });
});
