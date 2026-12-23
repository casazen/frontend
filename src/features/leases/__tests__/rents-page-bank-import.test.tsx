import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { createElement } from 'react';
import i18n from '@/i18n/config';
import axios from '@/lib/axios';
import { holdForUndo } from '@/lib/hold-for-undo';
import { toastUndo } from '@/lib/toast-undo';
import type { RentRegisterPage, RentRegisterRow } from '@/types';
import { BANK_IMPORT_KEY } from '../lib/bank-import';
import { RentsPage } from '../rents-page';
import { renderAt } from './lease-test-utils';

const permissions = vi.hoisted(() => new Set<string>());

vi.mock('@/hooks/use-workspace', () => ({
  useWorkspace: () => ({ hasPermission: (_context: string, permission: string) => permissions.has(permission) }),
}));
vi.mock('@/hooks/use-list-views-scope', () => ({ useListViewsScope: () => ({ userId: 'auth0|tester', context: 'long-rent' }) }));
vi.mock('@/lib/axios', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/lib/toast-undo', () => ({ toastUndo: vi.fn() }));

const get = vi.mocked(axios.get);

function row(): RentRegisterRow {
  return {
    id: 'installment-1',
    leaseId: 'lease-1',
    propertyId: 'property-1',
    propertyName: 'Casa Trastevere',
    tenantFirstName: 'Giulia',
    tenantLastName: 'Verdi',
    tenantAnonymized: false,
    periodStart: '2026-10-01',
    periodEnd: '2026-10-31',
    dueDate: '2026-10-05',
    amount: 950,
    currency: 'EUR',
    status: 'Scheduled',
    isOverdue: true,
    daysOverdue: 19,
    paidVia: null,
    paidOn: null,
    paymentRequestedAt: null,
    lastReminderAt: null,
    reminderCount: 0,
    canRemind: true,
  };
}

function register(overrides: Partial<RentRegisterPage['counters']> = {}): RentRegisterPage {
  return {
    month: '2026-10',
    counters: {
      expected: { count: 2, amount: 1900 },
      collected: { count: 1, amount: 950 },
      pending: { count: 0, amount: 0 },
      overdue: { count: 1, amount: 950 },
      ...overrides,
    },
    items: [row()],
    total: 1,
    page: 1,
    pageSize: 25,
    onlinePaymentsAvailable: false,
    reminderIntervalHours: 24,
  };
}

function renderPage() {
  return renderAt('/app/long-rent/rents', '/app/long-rent/rents', createElement(RentsPage));
}

describe('RentsPage: the import of the bank statement', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    window.localStorage.clear();
    permissions.clear();
    await i18n.changeLanguage('it');
  });

  afterEach(() => {
    act(() => {
      for (const [, options] of vi.mocked(toastUndo).mock.calls) options.undo();
    });
  });

  it.each([
    ['with rent to collect', {}],
    ['with nothing to collect', { overdue: { count: 0, amount: 0 }, pending: { count: 0, amount: 0 } }],
  ])('opens the import from the head of the page, %s', async (_name, counters) => {
    permissions.add('lease.create');
    get.mockImplementation((url: string) => Promise.resolve({ data: url === '/long-rent/rents' ? register(counters) : [] }));

    renderPage();

    await screen.findByTestId('rents-numbers');
    const button = within(screen.getByTestId('page-header')).getByRole('button', { name: 'Importa estratto conto' });
    expect(screen.queryByTestId('bank-import-dialog')).not.toBeInTheDocument();
    fireEvent.click(button);

    const dialog = await screen.findByTestId('bank-import-dialog');
    expect(dialog).toHaveAttribute('data-stage', 'choose');
    expect(within(dialog).getByRole('heading', { name: 'Importa estratto conto' })).toBeInTheDocument();
    expect(axios.post).not.toHaveBeenCalled();
  });

  it('shows what was collected, what is late and what is still to collect above the list', async () => {
    get.mockImplementation((url: string) => Promise.resolve({ data: url === '/long-rent/rents' ? register({ pending: { count: 1, amount: 400 } }) : [] }));

    renderPage();

    expect(await screen.findByTestId('rents-number-collected')).toHaveTextContent(/Incassati\s*950,00/);
    expect(screen.getByTestId('rents-number-overdue')).toHaveTextContent(/In ritardo\s*950,00/);
    expect(screen.getByTestId('rents-number-pending')).toHaveTextContent(/Da incassare\s*400,00/);
    expect(screen.getByTestId('rents-numbers')).toHaveTextContent(/1.?900,00.*attesi · 1 di 2 canoni/);
  });

  it('cannot start an import again while one waits its six seconds', async () => {
    permissions.add('lease.create');
    get.mockImplementation((url: string) => Promise.resolve({ data: url === '/long-rent/rents' ? register() : [] }));
    holdForUndo({ key: BANK_IMPORT_KEY, message: "Registro 2 incassi dall'estratto conto", commit: async () => undefined });

    renderPage();

    const button = await screen.findByRole('button', { name: 'Importa estratto conto' });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(screen.queryByTestId('bank-import-dialog')).not.toBeInTheDocument();

    act(() => {
      vi.mocked(toastUndo).mock.calls[0][1].undo();
    });
    expect(button).toBeEnabled();
  });

  it('render_WhoMayOnlyReadTheRents_SeesNoWayToImport', async () => {
    get.mockImplementation((url: string) => Promise.resolve({ data: url === '/long-rent/rents' ? register() : [] }));

    renderPage();

    await screen.findByTestId('rents-numbers');
    expect(screen.queryByRole('button', { name: 'Importa estratto conto' })).not.toBeInTheDocument();
  });
});
