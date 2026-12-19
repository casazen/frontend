import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { createElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { messageHubApi } from '@/api/message-hub.api';
import type { MessageHubPage, MessageHubThread } from '@/types';
import { InboxPage } from '../inbox-page';
import { awaitsReply, sentForYou, viewCountsOf } from '../lib/inbox-state';

const state = vi.hoisted(() => ({ flags: {} as Record<string, boolean>, desktop: true, admin: true }));

vi.mock('@/queries/use-assistant-settings', () => ({ useAssistantRules: () => ({ isSuccess: true, data: { enabled: true } }) }));
vi.mock('@/api/approvalQueue.api', () => ({ approvalQueueApi: { getPending: vi.fn().mockResolvedValue([]) } }));
vi.mock('@/api/message-hub.api', () => ({
  messageHubApi: { whatsAppSenders: vi.fn(), startWhatsApp: vi.fn(), list: vi.fn(), unread: vi.fn(), getContactOptions: vi.fn() },
}));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: state.flags }) }));
vi.mock('@/hooks/use-media-query', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/hooks/use-media-query')>()),
  useMediaQuery: () => state.desktop,
}));
vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({ hasPermission: (_: string, permission: string) => permission !== 'org.billing.admin' || state.admin }),
}));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: [] }) }));
vi.mock('@/components/layout/app-shell', () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => createElement('div', null, children),
}));

const BOOKING = '0c9d2a10-aaaa-4bbb-8ccc-123456789abc';

const thread = (threadKey: string): MessageHubThread => ({
  threadKey,
  source: 'Ota',
  channel: 'Booking',
  kind: 'Reservation',
  state: 'Open',
  propertyName: 'Villa Ulivo',
  unassigned: false,
  guestName: 'Greta Test',
  lastMessageAt: '2026-12-18T08:40:00Z',
  lastMessageOrigin: 'Guest',
  preview: 'Arriviamo verso le 17:30.',
  unreadCount: 1,
  needsReply: true,
});

const PAGE: MessageHubPage = { items: [thread('ota:1'), thread('ota:2')], totalCount: 7, page: 1, pageSize: 20 };
const COUNTED: MessageHubPage = { ...PAGE, counts: { unread: 4, toRespond: 3, reviews: 1, suppliers: 0 } };

function renderInbox(address = '/app/short-rent/messages') {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[address]}>
        <InboxPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const lastFilters = () => vi.mocked(messageHubApi.list).mock.calls.at(-1)?.[0];

describe('InboxPage with inboxTwoColumns', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    state.flags = { inboxTwoColumns: true, whatsAppHub: true };
    state.desktop = true;
    state.admin = true;
    vi.mocked(messageHubApi.list).mockResolvedValue(COUNTED);
    vi.mocked(messageHubApi.whatsAppSenders).mockResolvedValue([{ id: 'n1', displayNumber: '+39 031 000 000', openingText: 'Ciao' }]);
    await i18n.changeLanguage('it');
  });
  afterEach(() => cleanup());

  it('keeps the list and the conversation side by side on a wide screen, with nothing chosen yet', async () => {
    renderInbox();
    await screen.findAllByTestId('message-thread-row');
    expect(screen.getByTestId('messages-no-selection')).toHaveTextContent(i18n.t('messages.inbox.noSelection.title'));
    expect(screen.queryByText(`${i18n.t('messages.inbox.listLabel')}`, { selector: 'h2:not(.sr-only)' })).not.toBeInTheDocument();
    expect(screen.getByTestId('messages-inbox-summary')).toHaveTextContent('7 conversazioni · 3 da rispondere');
  });

  it('shows the list alone on a phone', async () => {
    state.desktop = false;
    renderInbox();
    await screen.findAllByTestId('message-thread-row');
    expect(screen.queryByTestId('messages-no-selection')).not.toBeInTheDocument();
  });

  it('draws the views as pills with the counts the server sent', async () => {
    renderInbox();
    const pills = await screen.findByTestId('messages-view-pills');
    await screen.findByTestId('messages-view-unread-count');
    expect(within(pills).getAllByRole('button').map((pill) => pill.textContent)).toEqual(['Tutte', 'Non lette4', 'Da rispondere3', 'Ospiti', 'Recensioni1', 'Fornitori']);
    expect(screen.getByTestId('messages-view-all')).toHaveAttribute('aria-pressed', 'true');
  });

  it('says «Inviato con AI» or «Inviato in automatico» instead of «Da rispondere» when CasaZen had the last word', async () => {
    vi.mocked(messageHubApi.list).mockResolvedValue({
      ...COUNTED,
      items: [
        thread('ota:1'),
        { ...thread('ota:2'), guestName: 'Lorenzo TEST', lastMessageOrigin: 'Assistant', needsReply: true },
        { ...thread('ota:3'), guestName: 'Sofia TEST Verdi', lastMessageOrigin: 'Automation', needsReply: false },
      ],
    });
    renderInbox();
    const rows = await screen.findAllByTestId('message-thread-row');
    expect(within(rows[0]).getByText('Da rispondere')).toBeInTheDocument();
    expect(within(rows[0]).queryByTestId('thread-sent-for-you')).not.toBeInTheDocument();
    expect(within(rows[1]).getByTestId('thread-sent-for-you')).toHaveTextContent('Inviato con AI');
    expect(within(rows[1]).queryByText('Da rispondere')).not.toBeInTheDocument();
    expect(within(rows[2]).getByTestId('thread-sent-for-you')).toHaveTextContent('Inviato in automatico');
  });

  it('hides the counts when the server sends none', async () => {
    vi.mocked(messageHubApi.list).mockResolvedValue(PAGE);
    renderInbox();
    await screen.findAllByTestId('message-thread-row');
    expect(screen.queryByTestId('messages-view-unread-count')).not.toBeInTheDocument();
    expect(screen.getByTestId('messages-inbox-summary')).toHaveTextContent(/^7 conversazioni$/);
  });

  it('asks the conversations of the guests only, without the supplier chats, from «Ospiti»', async () => {
    renderInbox();
    fireEvent.click(await screen.findByTestId('messages-view-guests'));
    await waitFor(() => expect(lastFilters()).toMatchObject({ suppliers: false }));
  });

  it('keeps one booking in the filter menu, opened, with the way back to every conversation', async () => {
    renderInbox(`/app/short-rent/messages?booking=${BOOKING}`);
    const chip = await screen.findByTestId('messages-booking-filter');
    expect(chip).toBeVisible();
    expect(chip.closest('[hidden]')).toBeNull();
    expect(screen.getByRole('button', { name: i18n.t('messages.filter.options', { count: 1 }) })).toHaveAttribute('aria-expanded', 'true');
  });

  it('replaces «Gestisci numeri» with the state of the numbers and «Configura» for who may change them', async () => {
    renderInbox();
    const status = await screen.findByTestId('messages-whatsapp-numbers');
    expect(status).toHaveTextContent('WhatsApp: 1 numero attivo · Configura');
    expect(status).toHaveAttribute('href', '/app/short-rent/settings/whatsapp');
    expect(screen.queryByText(i18n.t('whatsAppSettings.manage'))).not.toBeInTheDocument();
  });

  it('shows the state of the numbers without «Configura» to who may not change them', async () => {
    state.admin = false;
    renderInbox();
    const status = await screen.findByTestId('messages-whatsapp-numbers');
    expect(status.tagName).toBe('SPAN');
    expect(status).toHaveTextContent(/^WhatsApp: 1 numero attivo$/);
  });

  it('keeps the page of today when the flag is off', async () => {
    state.flags = { whatsAppHub: true };
    renderInbox();
    await screen.findAllByTestId('message-thread-row');
    expect(screen.queryByTestId('messages-view-pills')).not.toBeInTheDocument();
    expect(screen.queryByTestId('messages-no-selection')).not.toBeInTheDocument();
    expect(screen.queryByTestId('messages-inbox-summary')).not.toBeInTheDocument();
    expect(screen.getByText(i18n.t('whatsAppSettings.manage'))).toBeInTheDocument();
  });

  it('keeps «Da rispondere» and no sent pill with the flag off', async () => {
    state.flags = { whatsAppHub: true };
    vi.mocked(messageHubApi.list).mockResolvedValue({ ...PAGE, items: [{ ...thread('ota:2'), lastMessageOrigin: 'Assistant' }] });
    renderInbox();
    const [row] = await screen.findAllByTestId('message-thread-row');
    expect(within(row).getByText('Da rispondere')).toBeInTheDocument();
    expect(within(row).queryByTestId('thread-sent-for-you')).not.toBeInTheDocument();
  });
});

describe('sentForYou', () => {
  it('tells the assistant from an automatic message and leaves the guest and the host out', () => {
    expect(sentForYou({ lastMessageOrigin: 'Assistant' })).toBe('assistant');
    expect(sentForYou({ lastMessageOrigin: 'Automation' })).toBe('automation');
    expect(sentForYou({ lastMessageOrigin: 'Person' })).toBeNull();
    expect(sentForYou({ lastMessageOrigin: null })).toBeNull();
    expect(awaitsReply({ needsReply: true, lastMessageOrigin: 'Assistant' })).toBe(false);
    expect(awaitsReply({ needsReply: true, lastMessageOrigin: 'Guest' })).toBe(true);
    expect(awaitsReply({ needsReply: false, lastMessageOrigin: 'Guest' })).toBe(false);
  });
});

describe('viewCountsOf', () => {
  it('reads the counts only when every one of them is a number', () => {
    expect(viewCountsOf(COUNTED)).toEqual(COUNTED.counts);
    expect(viewCountsOf(PAGE)).toBeNull();
    expect(viewCountsOf({ ...PAGE, counts: { unread: 1 } as never })).toBeNull();
    expect(viewCountsOf(undefined)).toBeNull();
  });
});
