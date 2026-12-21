import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { PropertySheetStatusCard } from '../property-sheet-status-card';

const completeness = vi.fn();
vi.mock('@/queries/use-property-sheet', () => ({ usePropertyCompleteness: () => completeness() }));

beforeAll(async () => {
  await i18n.changeLanguage('it');
});

describe('PropertySheetStatusCard', () => {
  it('lists the state of every section with «Configura» to its page in Impostazioni', () => {
    completeness.mockReturnValue({
      data: {
        propertyId: 'p1',
        complete: 1,
        total: 13,
        sections: [
          { key: 'general', status: 'Complete', count: null, missing: [] },
          { key: 'texts', status: 'ToComplete', count: null, missing: ['en'] },
        ],
      },
    });
    render(<MemoryRouter><PropertySheetStatusCard propertyId="p1" /></MemoryRouter>);
    const card = screen.getByTestId('property-sheet-status');
    expect(within(card).getByRole('heading', { name: 'Stato della scheda' })).toBeInTheDocument();
    const general = within(card).getByRole('row', { name: /Generale/ });
    expect(general).toHaveTextContent(i18n.t('propertySheet.status.complete'));
    expect(within(general).getByRole('link', { name: 'Configura Generale' })).toHaveAttribute('href', '/app/settings/properties/p1/general');
    expect(within(card).queryByRole('row', { name: /Storico/ })).not.toBeInTheDocument();
  });

  it('shows nothing until the completeness is there', () => {
    completeness.mockReturnValue({ data: undefined });
    const { container } = render(<MemoryRouter><PropertySheetStatusCard propertyId="p1" /></MemoryRouter>);
    expect(container).toBeEmptyDOMElement();
  });
});
