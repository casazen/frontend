import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { AdminOtaReport } from '../admin-ota-report';

const ota = vi.hoisted(() => ({ items: [] as { id: string; propertyName: string; platform: string; lastSyncAt: string | null }[] }));

vi.mock('@/queries/use-admin', () => ({
  useAdminOtaSync: () => ({ data: { items: ota.items, totalCount: ota.items.length }, isError: false, error: null, refetch: vi.fn() }),
}));
vi.mock('@/components/layout/page-header', () => ({ PageHeader: ({ title }: { title: string }) => createElement('h1', null, title) }));

function renderReport() {
  return render(createElement(MemoryRouter, null, createElement(AdminOtaReport, { status: 'failed' })));
}

describe('AdminOtaReport', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  it('AdminOtaReport_KnownPortal_IsItsLogoWithTheNameForScreenReaders', () => {
    ota.items = [{ id: 'i-1', propertyName: 'Casa Verdi', platform: 'BOOKING_COM', lastSyncAt: null }];
    const { container } = renderReport();

    const logo = container.querySelector('[data-brand-logo="BOOKING_COM"]');
    expect(logo?.querySelector('img')).toHaveAttribute('alt', '');
    expect(logo).toHaveTextContent('Booking.com');
    expect(logo?.querySelector('.sr-only')).toHaveTextContent('Booking.com');
  });

  it('AdminOtaReport_PortalWithoutALogo_IsItsName', () => {
    ota.items = [{ id: 'i-2', propertyName: 'Casa Rossi', platform: 'OCTORATE', lastSyncAt: null }];
    const { container } = renderReport();

    expect(container.querySelector('[data-brand-logo]')).toBeNull();
    expect(screen.getByText('OCTORATE')).toBeInTheDocument();
  });
});
