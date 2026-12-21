import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import i18n from '@/i18n/config';
import { PropertyPreparationFacts } from '../property-preparation-facts';

describe('Octorate property preparation evidence', () => {
  it('distinguishes confirmed access, room and licence observations, including zero and unknown', async () => {
    await i18n.changeLanguage('it');
    const { rerender } = render(<PropertyPreparationFacts evidence={{}} />);
    expect(screen.queryByRole('definition')).not.toBeInTheDocument();

    rerender(<PropertyPreparationFacts evidence={{
      accommodationVerifiedAt: '2026-03-26T14:00:00Z', verifiedLicenseTier: 'BASIC', verifiedRoomsLimit: 0,
      verifiedLicenseExpiry: '2026-03-25', inventoryRoomCount: null, licenseBlockReason: 'Expired',
    }} />);
    const value = (name: string) => screen.getByText(name).nextElementSibling;
    expect(value('Ultimo accesso API riuscito')).toHaveTextContent('Verificato il');
    expect(value('Piano licenza')).toHaveTextContent('BASIC');
    expect(value('Scadenza licenza')).toHaveTextContent('25 marzo 2026');
    expect(value('Limite camere della licenza')).toHaveTextContent('0');
    expect(value('Camere nell’inventario del tuo channel manager')).toHaveTextContent('Dato non disponibile');
    expect(screen.getByText('La licenza è scaduta.')).toBeInTheDocument();

    rerender(<PropertyPreparationFacts evidence={{ inventoryRoomCount: 0 }} />);
    expect(value('Camere nell’inventario del tuo channel manager')).toHaveTextContent('0');
    expect(value('Piano licenza')).toHaveTextContent('Dato non disponibile');
    expect(value('Limite camere della licenza')).toHaveTextContent('Dato non disponibile');
  });
});
