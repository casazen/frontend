import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';
import { CurrentOffer } from '../current-offer';

describe('Listino 3.6', () => {
  it('shows current monthly rates without offering an incompatible legacy checkout', async () => {
    await i18n.changeLanguage('it');
    const { container } = render(<CurrentOffer detailsRef={null} />);
    expect(container).toHaveTextContent(/€ 12 per il primo immobile, poi € 4/);
    expect(container).toHaveTextContent(/€ 14 al mese per appartamento attivo/);
    expect(container).toHaveTextContent(/€ 9 al mese per organizzazione/);
    expect(container).toHaveTextContent('€ 16,90 al mese per partita IVA');
    expect(container).toHaveTextContent('IVA esclusa');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
