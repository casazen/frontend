import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { PropertySheetStatusCard } from '../property-sheet-status-card';

const completeness = vi.fn();
const listing = vi.fn();
const phone = vi.fn(() => false);
vi.mock('@/queries/use-property-sheet', () => ({ usePropertyCompleteness: () => completeness() }));
vi.mock('@/queries/use-listing-status', () => ({ useListingStatus: (...args: unknown[]) => listing(...args) }));
vi.mock('@/hooks/use-media-query', async (original) => ({ ...(await original<object>()), useMediaQuery: () => phone() }));

const section = (key: string, status: string, missing: string[] = []) => ({ key, status, count: null, missing });
const answer = (...sections: ReturnType<typeof section>[]) => completeness.mockReturnValue({ data: { propertyId: 'p1', complete: 1, total: 13, sections } });
const show = () => render(<MemoryRouter><PropertySheetStatusCard propertyId="p1" propertyName="Villa Ulivo" /></MemoryRouter>);

beforeAll(async () => {
  await i18n.changeLanguage('it');
});

beforeEach(() => {
  phone.mockReturnValue(false);
  listing.mockReturnValue({ data: undefined });
});

describe('PropertySheetStatusCard', () => {
  it('lists «Generale» and the sections that ask for something, each with «Configura» to its page in Impostazioni', () => {
    answer(section('general', 'Complete'), section('texts', 'ToComplete', ['description']), section('photos', 'Complete'), section('access', 'ToComplete', ['access_fields']), section('compliance', 'ToComplete', ['cin', 'alloggiati_credentials']), section('channels', 'Complete'));
    listing.mockReturnValue({ data: { channels: [{ channel: 'expedia', status: 'ToFix' }, { channel: 'airbnb', status: 'Published' }] } });
    show();
    const card = screen.getByTestId('property-sheet-status');
    expect(within(card).getAllByRole('row').slice(1).map((row) => row.textContent)).toEqual([
      'GeneraleCompletoConfigura',
      'Testi e lingue1 da rivedereConfigura',
      'Accesso e istruzioni1 da correggereConfigura',
      'Adempimenti2 da verificareConfigura',
      'Canali1 errore (Expedia)Configura',
    ]);
    expect(within(card).getByRole('link', { name: 'Configura Generale' })).toHaveAttribute('href', '/app/settings/properties/p1/general');
    expect(card).toHaveTextContent('«Configura» apre la scheda in Impostazioni › Immobili e annunci › Villa Ulivo, alla sezione giusta.');
  });

  it('on a phone lists only what is left to do, and each line opens its section', () => {
    phone.mockReturnValue(true);
    answer(section('general', 'Complete'), section('texts', 'ToComplete', ['description']), section('channels', 'Complete'));
    listing.mockReturnValue({ data: { channels: [{ channel: 'expedia', status: 'ToFix' }] } });
    show();
    const links = screen.getAllByRole('link');
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/app/settings/properties/p1/texts', '/app/settings/properties/p1/channels']);
    expect(links[1]).toHaveTextContent('1 errore');
    expect(links[1]).not.toHaveTextContent('Expedia');
  });

  it('on a phone says «Completo» when nothing is left to do', () => {
    phone.mockReturnValue(true);
    answer(section('general', 'Complete'), section('photos', 'Complete'));
    show();
    expect(screen.getByRole('link')).toHaveTextContent('Completo');
  });

  it('does not ask for the channels where the plan has none', () => {
    answer(section('general', 'Complete'), section('channels', 'NotIncluded'));
    show();
    expect(listing).toHaveBeenCalledWith('p1', { enabled: false });
    expect(screen.queryByRole('row', { name: /Canali/ })).not.toBeInTheDocument();
  });

  it('shows nothing until the completeness is there', () => {
    completeness.mockReturnValue({ data: undefined });
    const { container } = show();
    expect(container).toBeEmptyDOMElement();
  });
});
