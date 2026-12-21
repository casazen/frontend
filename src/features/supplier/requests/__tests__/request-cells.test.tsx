import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n/config';
import type { SupplierServiceRequest } from '@/types/service-request';
import { RequestWho, SourceCell, WhereCell } from '../request-cells';

const REQUEST: SupplierServiceRequest = {
  id: 'r-1',
  rentalContext: 'ShortRent',
  status: 'Richiesto',
  category: 'cleaning',
  urgency: 'Normal',
  notes: null,
  createdAt: '2026-09-20T08:00:00Z',
  updatedAt: '2026-09-20T08:00:00Z',
  propertyId: null,
  propertyName: 'Villa Rosa',
  city: 'Roma',
  postalCode: '00184',
  address: null,
  scheduledFor: '2026-10-12',
  stay: null,
  contactDisclosed: false,
  hostContact: null,
  clientName: 'Zen Stays',
};

const renderCell = (node: ReactNode) => render(<I18nextProvider i18n={i18n}>{node}</I18nextProvider>);

describe('request cells', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  it('RequestWho_WithAClient_ShowsItsInitialsBeforeTheNames', () => {
    const { container } = renderCell(<RequestWho request={REQUEST} />);

    expect(screen.getByText('Zen Stays · Villa Rosa')).toBeInTheDocument();
    expect(container.querySelector('[data-monogram]')).toHaveTextContent('ZS');
    expect(container.querySelector('[data-monogram]')).toHaveAttribute('aria-hidden', 'true');
  });

  it('RequestWho_WithoutAClient_ShowsThePropertyAndNoInitials', () => {
    const { container } = renderCell(<RequestWho request={{ ...REQUEST, clientName: undefined }} />);

    expect(screen.getByText('Villa Rosa')).toBeInTheDocument();
    expect(container.querySelector('[data-monogram]')).toBeNull();
  });

  it('SourceCell_ShowcaseAndCasaZen_HaveTheirOwnPictureNextToTheWords', () => {
    const showcase = renderCell(<SourceCell request={{ ...REQUEST, source: 'showcase' }} />);
    expect(showcase.container).toHaveTextContent('Dal tuo sito');
    expect(showcase.container.querySelector('svg.lucide-store')).not.toBeNull();
    showcase.unmount();

    const host = renderCell(<SourceCell request={{ ...REQUEST, source: 'casazen' }} />);
    expect(host.container).toHaveTextContent('Host di CasaZen');
    expect(host.container.querySelector('svg.lucide-store')).toBeNull();
    expect(host.container.querySelector('svg[viewBox="0 0 86 86"]')).toHaveAttribute('aria-hidden', 'true');
  });

  it('WhereCell_FromTheShowcase_SaysItWithTheShopIcon', () => {
    const { container } = renderCell(<WhereCell request={{ ...REQUEST, source: 'showcase' }} />);

    expect(container).toHaveTextContent('Roma (00184)');
    expect(container).toHaveTextContent('Dal tuo sito');
    expect(container.querySelector('svg.lucide-store')).not.toBeNull();
  });

  it('WhereCell_RequestWithoutAProperty_ShowsWhereTheHostWrote_OrSaysThereIsNoProperty', () => {
    const placeless = { ...REQUEST, propertyName: null, city: '', postalCode: null };
    const { container, rerender } = renderCell(<WhereCell request={{ ...placeless, location: 'Darsena, pontile B' }} />);

    expect(container).toHaveTextContent('Darsena, pontile B');

    rerender(<I18nextProvider i18n={i18n}><WhereCell request={{ ...placeless, location: null }} /></I18nextProvider>);
    expect(container).toHaveTextContent('Senza immobile');
  });
});
