import { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import { GuideBanner } from '../guide-banner';

beforeEach(async () => {
  await i18n.changeLanguage('it');
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
  vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function Address() {
  const { search } = useLocation();
  return <output data-testid="address">{search}</output>;
}

function Reply() {
  const [text, setText] = useState('');
  return (
    <form data-guide="reply" data-testid="target">
      <textarea aria-label="Risposta" value={text} onChange={(event) => setText(event.target.value)} />
      <button type="submit" disabled={!text}>Invia</button>
    </form>
  );
}

const open = (address: string, page = <Reply />) => render(<MemoryRouter initialEntries={[address]}><main><GuideBanner />{page}</main><Address /></MemoryRouter>);
const wait = (ms = 250) => act(() => { vi.advanceTimersByTime(ms); });

describe('GuideBanner', () => {
  it('says what to do, marks the place and goes from the empty field to the button', () => {
    open('/x?guide=reply');
    wait();
    expect(screen.getByTestId('guide-banner')).toHaveTextContent('Rispondi all\'ospite');
    expect(screen.getByTestId('target')).toHaveAttribute('data-guide-active');
    const field = screen.getByLabelText('Risposta');
    expect(field).toHaveAttribute('data-guide-next');
    expect(field).toHaveFocus();
    expect(screen.getByTestId('guide-hint')).toHaveTextContent('Compila qui');

    fireEvent.change(field, { target: { value: 'Ciao' } });
    wait();
    expect(field).not.toHaveAttribute('data-guide-next');
    expect(screen.getByRole('button', { name: 'Invia' })).toHaveAttribute('data-guide-next');
    expect(screen.getByTestId('guide-hint')).toHaveTextContent('Ora premi qui');
  });

  it('leaves the page as it was when it is closed', () => {
    open('/x?tab=messages&guide=reply');
    wait();
    fireEvent.click(screen.getByTestId('guide-close'));
    expect(screen.queryByTestId('guide-banner')).toBeNull();
    expect(screen.queryByTestId('guide-hint')).toBeNull();
    expect(screen.getByTestId('target')).not.toHaveAttribute('data-guide-active');
    expect(screen.getByLabelText('Risposta')).not.toHaveAttribute('data-guide-next');
    expect(screen.getByTestId('address')).toHaveTextContent('?tab=messages');
  });

  it('says there is nothing to complete when the place never comes', () => {
    open('/x?guide=reply', <p>Vuota</p>);
    wait(11_000);
    expect(screen.getByTestId('guide-banner')).toHaveAttribute('data-state', 'missing');
  });

  it('is not there without a guide it knows', () => {
    open('/x?guide=other');
    expect(screen.queryByTestId('guide-banner')).toBeNull();
  });
});
