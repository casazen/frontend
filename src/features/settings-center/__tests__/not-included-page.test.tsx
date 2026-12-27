import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { NotIncludedPage } from '../not-included-page';
import { SETTINGS_PAGES } from '../settings-catalog';
import type { SettingsPageView } from '../use-settings-center';

vi.mock('../use-see-plan-path', () => ({ useSeePlanPath: () => '/app/account/billing' }));

const eInvoicing = SETTINGS_PAGES.find((def) => def.id === 'payments.e-invoicing')!;

function view(module: string): SettingsPageView {
  return {
    def: eInvoicing,
    path: '/app/settings/payments/e-invoicing',
    title: 'Fatturazione elettronica',
    description: 'Servizio SDI per partita IVA',
    synonyms: [],
    state: 'notIncluded',
    module,
  };
}

beforeAll(async () => {
  await i18n.changeLanguage('it');
});
afterEach(() => cleanup());

describe('NotIncludedPage', () => {
  it('says what the SDI module does, what is already possible and leads to the plan and to the XML of the month', () => {
    render(<MemoryRouter><NotIncludedPage page={view('sdi')} /></MemoryRouter>);
    expect(screen.getByText(/Con il modulo «SDI e conservazione»/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cosa puoi fare già oggi' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Fatturazione ai clienti' })).toHaveAttribute('href', '/app/settings/payments/invoicing');
    expect(screen.getByRole('link', { name: 'Vedi il piano' })).toHaveAttribute('href', '/app/account/billing');
    expect(screen.getByTestId('settings-not-included-action').getAttribute('href')).toMatch(/^\/app\/short-rent\/fiscal\/documents\?from=\d{4}-\d{2}-01&to=\d{4}-\d{2}-\d{2}$/);
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('says that the prices come with the Base plans', () => {
    render(<MemoryRouter><NotIncludedPage page={view('pricing')} /></MemoryRouter>);
    expect(screen.getByText(/sono compresi in Host Base e Agency Base/)).toBeInTheDocument();
    expect(screen.queryByText(/Fa parte del modulo/)).not.toBeInTheDocument();
  });

  it('says who a page serves when the page has its own words', () => {
    const def = SETTINGS_PAGES.find(({ id }) => id === 'bookings.revenue-strategy')!;
    render(<MemoryRouter><NotIncludedPage page={{ ...view('ai'), def, title: 'Strategia dei ricavi' }} /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Strategia dei ricavi' })).toBeInTheDocument();
    expect(screen.getByText('Serve agli agenti AI, che il tuo piano non comprende.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Vedi il piano' })).toHaveAttribute('href', '/app/account/billing');
    expect(screen.queryByText(/Fa parte del modulo/)).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('keeps the generic sentence for a module without its own text', () => {
    render(<MemoryRouter><NotIncludedPage page={view('crm')} /></MemoryRouter>);
    expect(screen.getByText(/Fa parte del modulo/)).toBeInTheDocument();
    expect(screen.queryByTestId('settings-not-included-today')).not.toBeInTheDocument();
  });
});
