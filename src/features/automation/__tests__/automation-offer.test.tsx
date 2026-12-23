import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import i18n from '@/i18n/config';
import { AutomationOffer } from '../automation-offer';
import { useAutomationStore } from '../automation-store';
import type { AutomationOffers } from '../use-automation-offers';

const state = vi.hoisted(() => ({ offers: {} as AutomationOffers, log: undefined as unknown, sender: undefined as unknown }));
vi.mock('../use-automation-offers', async (original) => ({
  ...(await original<typeof import('../use-automation-offers')>()), useAutomationOffers: () => state.offers,
}));
vi.mock('@/queries/use-host-automations', () => ({ useWorkLog: () => ({ data: state.log }) }));
vi.mock('@/queries/use-property-sender', () => ({ useSender: () => ({ data: state.sender }) }));

beforeEach(async () => {
  await i18n.changeLanguage('it');
  useAutomationStore.setState({ request: null });
  Object.assign(state, { offers: { balances: 'available', cleaning: 'active', alloggiati: 'available' }, log: undefined, sender: undefined });
});

describe('AutomationOffer', () => {
  it('opens the wizard with the work of the card', () => {
    const onOpen = vi.fn();
    state.log = { today: { people: 0, casaZen: 0 }, lastMonth: [{ kind: 'Balance', count: 5 }] };
    render(<AutomationOffer kind="balances" propertyId="p1" subjectId="b1" subject="Ospite Test" onOpen={onOpen} />);
    expect(screen.getByText('5 volte nell’ultimo mese')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Automatizza: Chiedi i saldi' }));
    expect(onOpen).toHaveBeenCalled();
    expect(useAutomationStore.getState().request).toEqual({ kind: 'balances', propertyId: 'p1', subjectId: 'b1', subject: 'Ospite Test' });
  });

  it('says nothing about how often when the server does not know', () => {
    render(<AutomationOffer kind="balances" />);
    expect(screen.getByTestId('automation-offer')).toBeInTheDocument();
    expect(screen.queryByTestId('automation-times')).not.toBeInTheDocument();
  });

  it('is not there when the work is already handed over or cannot be', () => {
    const { container, rerender } = render(<AutomationOffer kind="cleaning" />);
    expect(container).toBeEmptyDOMElement();
    rerender(<AutomationOffer kind="requests" />);
    expect(container).toBeEmptyDOMElement();
    state.sender = { sender: 'Automatic', state: 'Active' };
    rerender(<AutomationOffer kind="alloggiati" propertyId="p1" />);
    expect(container).toBeEmptyDOMElement();
  });
});
