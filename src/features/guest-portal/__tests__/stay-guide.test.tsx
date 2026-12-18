import { QueryClient, QueryClientProvider, useMutation } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { wifiPassword } from '../guide-steps';
import type { HouseGuide } from '../house-guide-fields';
import { StayGuide } from '../stay-guide';
import { redesignText } from '../stay-redesign-copy';

const say = redesignText('it');
const labels = {
  arrival: 'Come arrivare', access: 'Istruzioni di accesso', wifi: 'Wi-Fi', parking: 'Parcheggio', checkInHours: 'Orari di check-in',
  house: 'La casa', departure: 'Partenza', checkOutHours: 'Orari di check-out', contacts: 'Numeri utili', localTips: 'Consigli sulla zona',
};
const guide: HouseGuide = {
  arrival: 'Dalla stazione prendi la scalinata.',
  wifi: 'Rete: Glicine-Guest\nPassword: lagodicomo2026',
  parking: 'Piazza San Giorgio.',
};

function Guide({ code = vi.fn(async () => ({ code: '4821#' })), accessCodeAvailable = true, address = 'Via del Lago 14' as string | null, checkedIn = true, houseRules = 'Niente feste.', content = guide }: {
  code?: () => Promise<{ code: string }>; accessCodeAvailable?: boolean; address?: string | null; checkedIn?: boolean; houseRules?: string; content?: HouseGuide;
}) {
  const accessCode = useMutation({ mutationFn: code });
  return (
    <StayGuide say={say} language="it" hostName="Villa Glicine" checkedIn={checkedIn} checkInFrom="15:00" checkOutBy="10:00"
      stay={{ propertyName: 'Villa Glicine', city: 'Varenna', address, guide: content, houseRules, accessCodeAvailable }}
      mediaPath="/public/guest-portal/x/guide/media" labels={labels} stepOf={(step, total) => `Passo ${step} di ${total}`}
      backHref="/" chatHref="/?page=chat" accessCode={accessCode} />
  );
}

function renderGuide(props: Parameters<typeof Guide>[0] = {}) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter><Guide {...props} /></MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('StayGuide', () => {
  afterEach(() => vi.restoreAllMocks());

  it('AccessCodeReady_ShowsTheCodeOnlyAfterTheGuestAsksForIt', async () => {
    const code = vi.fn(async () => ({ code: '4821#' }));
    renderGuide({ code });

    expect(screen.queryByTestId('guest-access-code')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mostra il codice' }));

    expect(await screen.findByTestId('guest-access-code')).toHaveTextContent('4821#');
    expect(code).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Nascondi' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('BeforeCheckIn_SaysWhereCodeWifiAndAddressWillAppear', () => {
    renderGuide({ accessCodeAvailable: false, checkedIn: false, address: null, content: { arrival: 'Dalla stazione.' } });

    expect(screen.queryByRole('button', { name: 'Mostra il codice' })).not.toBeInTheDocument();
    expect(screen.getByText('Lo trovi qui dopo il check-in online')).toBeInTheDocument();
    expect(screen.getByText('Dati dopo il check-in')).toBeInTheDocument();
    expect(screen.getByText(/L’indirizzo completo compare dopo il check-in/)).toBeInTheDocument();
    expect(screen.queryByTestId('guest-guide-maps')).not.toBeInTheDocument();
  });

  it('WifiInTheGuide_IsAKeyCardWhoseCopyTakesThePasswordAndIsNotRepeatedBelow', async () => {
    const writeText = vi.fn(async () => undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    renderGuide();

    expect(screen.getByTestId('guest-guide-wifi')).toHaveTextContent('Password: lagodicomo2026');
    fireEvent.click(screen.getByRole('button', { name: 'Copia: Wi-Fi' }));
    expect(writeText).toHaveBeenCalledWith('lagodicomo2026');
    expect(await screen.findByText('Copiato')).toBeInTheDocument();
    expect(document.querySelector('[data-guide-field="wifi"]')).toBeNull();
  });

  it('GuideSections_AreListedInTheIndexWithTheHouseRules', () => {
    renderGuide({ content: { ...guide, house: 'La caldaia è in corridoio.' } });

    const index = screen.getByRole('navigation', { name: 'In questa guida' });
    expect(within(index).getAllByRole('link').map((link) => link.textContent))
      .toEqual(['Come arrivare', 'Parcheggio', 'La casa', 'Regole della casa']);
    expect(screen.getByRole('link', { name: 'Apri in Mappe' })).toHaveAttribute('href', expect.stringContaining('Via%20del%20Lago%2014'));
    expect(screen.getByRole('link', { name: 'Scrivi a Villa Glicine' })).toHaveAttribute('href', '/?page=chat');
  });

  it('EmptyGuide_PointsTheGuestToTheChat', () => {
    renderGuide({ content: {}, houseRules: '' });

    expect(screen.getByText(/L’host non ha ancora scritto la guida/)).toBeInTheDocument();
  });
});

describe('wifiPassword', () => {
  it.each([
    ['Rete: Casa\nPassword: abc 123', 'abc 123'],
    ['WLAN: Haus\nPasswort = geheim', 'geheim'],
    ['Rete Casa, chiedi la chiave all’host', undefined],
  ])('%s', (text, expected) => expect(wifiPassword(text)).toBe(expected));
});
