import { beforeEach, describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import type { DayEvent } from '../../lib/supplier-agenda';
import { AgendaEventItem } from '../agenda-event-item';

const REQUEST: DayEvent = {
  id: 'req-r-1',
  kind: 'request',
  label: 'plumbing',
  timeRange: '09:00–10:00',
  requestId: 'r-1',
  status: 'PresoInCarico',
  clientLabel: 'Zen Stays',
};

const GUEST_ORDER: DayEvent = { id: 'guest-order-g-1', kind: 'guestOrder', guestOrderId: 'g-1', label: 'Colazione in camera', timeRange: '08:00' };

function renderItem(event: DayEvent, layout: 'row' | 'stack') {
  return render(
    <MemoryRouter>
      <ul>
        <AgendaEventItem event={event} layout={layout} />
      </ul>
    </MemoryRouter>,
  );
}

describe('AgendaEventItem', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  it.each(['row', 'stack'] as const)('AgendaEventItem_Request_ShowsTheIconOfItsCategory (%s)', (layout) => {
    const { container } = renderItem(REQUEST, layout);

    expect(container.querySelector('svg.lucide-droplets')).not.toBeNull();
    expect(container.querySelector('svg.lucide-wrench')).toBeNull();
    expect(container).toHaveTextContent('Idraulico');
  });

  it('AgendaEventItem_GuestOrder_KeepsTheIconOfItsKind', () => {
    const { container } = renderItem(GUEST_ORDER, 'row');

    expect(container.querySelector('svg.lucide-wrench')).not.toBeNull();
  });
});
