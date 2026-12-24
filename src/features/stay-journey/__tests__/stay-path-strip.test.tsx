import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import i18n from '@/i18n/config';
import type { StayJourney } from '@/types/stay-journey.types';
import { StayPathStripView } from '../stay-path-strip';

const journey: StayJourney = {
  bookingId: 'b1',
  arrivalBlocked: false,
  blockedReason: null,
  blockedThresholdHours: 48,
  nextAction: { step: 'identity', actor: 'Host', dueAt: null, text: 'verifica l\'identità' },
  pendingDecisions: 0,
  steps: [
    { key: 'payment', label: 'Pagamento', state: 'Done', actor: null, dueAt: null, text: 'fatto 12/12', task: null },
    { key: 'identity', label: 'Identità', state: 'YourTurn', actor: 'Host', dueAt: null, text: 'da verificare', task: 'identity' },
    { key: 'checkin', label: 'Check-in online', state: 'GuestTurn', actor: 'Guest', dueAt: null, text: '2 check-in da completare', task: null },
  ],
};

beforeAll(async () => {
  await i18n.changeLanguage('it');
});
afterEach(() => cleanup());

describe('StayPathStripView', () => {
  it('writes the text under each step and what the guest does after the host', () => {
    render(<StayPathStripView journey={journey} onOpenStep={vi.fn()} />);
    expect(screen.getByTestId('stay-step-payment')).toHaveTextContent('Pagamentofatto 12/12');
    expect(screen.getByTestId('stay-path-then')).toHaveTextContent('Poi tocca all\'ospite: 2 check-in da completare');
  });

  it('writes the short text on the chip and keeps the full one for whoever listens', () => {
    const step = { key: 'checkin' as const, label: 'Check-in online', state: 'GuestTurn' as const, actor: 'Guest' as const, dueAt: null, text: '1 di 3 ospiti completati', shortText: 'Ospite · 1 di 3', task: null };
    render(<StayPathStripView journey={{ ...journey, nextAction: null, steps: [step] }} onOpenStep={vi.fn()} />);
    expect(screen.getByTestId('stay-step-checkin')).toHaveTextContent('Ospite · 1 di 3');
    expect(screen.getByTestId('stay-step-checkin')).toHaveAccessibleName(/1 di 3 ospiti completati/);
  });

  it('keeps the labels visible in a row that scrolls on a phone', () => {
    render(<StayPathStripView journey={journey} onOpenStep={vi.fn()} />);
    const list = screen.getByRole('list', { name: /tappe/i });
    expect(list.className).toContain('overflow-x-auto');
    expect(screen.getByText('Identità')).not.toHaveClass('max-sm:sr-only');
  });

  it.each([['Alloggiati Web', 'Alloggiati'], ['Notifica cantonale', 'Notifica cantonale']])('writes «%s» as «%s», so a stay in Ticino is never sent to Alloggiati', (label, shown) => {
    const step = { key: 'alloggiati' as const, label, state: 'Waiting' as const, actor: null, dueAt: null, text: '', task: null };
    render(<StayPathStripView journey={{ ...journey, nextAction: null, steps: [step] }} onOpenStep={vi.fn()} />);
    expect(screen.getByTestId('stay-step-alloggiati')).toHaveTextContent(new RegExp(`^${shown}$`));
  });
});
