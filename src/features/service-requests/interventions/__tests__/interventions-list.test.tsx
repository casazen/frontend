import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, renderHook, within } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/i18n/config';
import { LIST_MAX_DEFAULT_COLUMNS, type ListMenuEntry } from '@/components/shared/list-view/list-types';
import type { ServiceRequest } from '@/types/service-request';
import { INTERVENTION_CHIPS, type HostPermissions } from '../intervention-model';
import { useInterventionsList } from '../interventions-list';
import type { InterventionSteps } from '../use-intervention-actions';

const steps: InterventionSteps = {
  remind: vi.fn(),
  acceptProposal: vi.fn(),
  rejectProposal: vi.fn(),
  confirmAmount: vi.fn(),
  markPaid: vi.fn(),
  pay: vi.fn(),
  cancel: vi.fn(),
};

const MANAGER: HostPermissions = { canManage: true, canRequest: true };
const COLLABORATOR: HostPermissions = { canManage: false, canRequest: true };
const READER: HostPermissions = { canManage: false, canRequest: false };

function request(overrides: Partial<ServiceRequest>): ServiceRequest {
  return {
    id: 'sr-1',
    orgId: 'org-1',
    propertyId: 'prop-1',
    propertyName: 'Casa del Lago',
    supplierOrgId: 'sup-1',
    supplierName: 'Idraulica Rossi',
    category: 'plumbing',
    urgency: 'Normal',
    status: 'Richiesto',
    chargeToGuest: false,
    createdAt: '2026-10-20T08:00:00Z',
    updatedAt: '2026-10-20T08:00:00Z',
    hostAction: { kind: 'none' },
    availableActions: [],
    ...overrides,
  };
}

function wrapper({ children }: { children: ReactNode }) {
  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
}

function listFor(permissions: HostPermissions) {
  return renderHook(() => useInterventionsList({ steps, busy: false, permissions, properties: [], suppliers: [], categories: [] }), { wrapper }).result.current;
}

const idsOf = (entries: readonly ListMenuEntry[]) => entries.filter((entry) => entry !== 'separator').map((entry) => entry.id);

describe('useInterventionsList (SR-08)', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await i18n.changeLanguage('it');
  });

  it('useInterventionsList_Definition_HasAtMostFiveColumnsAndTheChipsOfTheApi', () => {
    const list = listFor(MANAGER);

    expect(list.columns.filter((column) => column.default || column.always)).toHaveLength(LIST_MAX_DEFAULT_COLUMNS);
    expect((list.chips ?? []).map((chip) => chip.id)).toEqual([...INTERVENTION_CHIPS]);
  });

  it.each([
    ['remind', 'Sollecita', 'remind'],
    ['acceptProposal', "Accetta l'orario", 'acceptProposal'],
    ['confirmFinalAmount', "Conferma l'importo", 'confirmAmount'],
    ['pay', 'Paga', 'pay'],
  ] as const)('useInterventionsList_%sFromTheServer_IsTheOneActionOfTheRow', (kind, label, step) => {
    const row = request({ hostAction: { kind } });

    const action = listFor(MANAGER).primaryAction?.(row);
    action?.onSelect?.();

    expect(action?.label).toBe(label);
    expect(steps[step]).toHaveBeenCalledWith(row);
  });

  it('useInterventionsList_ReminderSentRecently_ShowsWhenItCanBeDoneAgainAndCannotBePressed', () => {
    const inTwoHoursAndAHalf = new Date(Date.now() + 150 * 60_000).toISOString();

    const action = listFor(MANAGER).primaryAction?.(request({ hostAction: { kind: 'none', remindAvailableAt: inTwoHoursAndAHalf } }));

    expect(action?.label).toBe('Puoi sollecitare tra 3 ore');
    expect(action?.disabled).toBe(true);
    expect(action?.onSelect).toBeUndefined();
  });

  it('useInterventionsList_WordTheVersionDoesNotKnow_IsNoButton', () => {
    expect(listFor(MANAGER).primaryAction?.(request({ hostAction: { kind: 'respondToQuote' } }))).toBeNull();
  });

  it('useInterventionsList_CollaboratorWithoutPropertyWrite_HasNoPayRemindOrAnswerButtonAndNoManualPayment', () => {
    const list = listFor(COLLABORATOR);

    for (const kind of ['remind', 'acceptProposal', 'confirmFinalAmount', 'pay'] as const) {
      expect(list.primaryAction?.(request({ hostAction: { kind } })), kind).toBeNull();
    }
    expect(list.primaryAction?.(request({ hostAction: { kind: 'markPaid' } }))).toBeNull();
  });

  it('useInterventionsList_PersonWhoOnlyReads_HasNoButtonAtAll', () => {
    const list = listFor(READER);

    for (const kind of ['remind', 'acceptProposal', 'confirmFinalAmount', 'pay', 'markPaid', 'requestAgain'] as const) {
      expect(list.primaryAction?.(request({ hostAction: { kind } })), kind).toBeNull();
    }
    expect(list.empty.action).toBeUndefined();
  });

  it('useInterventionsList_Menu_CancelsOnlyWhatTheServerSaysCanBeCancelledAndOnlyForWhoMayManage', () => {
    const cancellable = request({ availableActions: ['remind', 'cancel'], supplierContact: { phone: '+39 02 1234567', hostOrigin: true } });
    const marketplace = request({ availableActions: ['remind', 'cancel'], supplierContact: { phone: '+39 02 1234567', hostOrigin: false } });
    const over = request({ status: 'Pagato', availableActions: ['requestAgain'] });

    expect(idsOf(listFor(MANAGER).menu?.(cancellable) ?? [])).toEqual(['page', 'call', 'whatsapp', 'cancel']);
    expect(idsOf(listFor(MANAGER).menu?.(marketplace) ?? [])).toEqual(['page', 'call', 'cancel']);
    expect(idsOf(listFor(MANAGER).menu?.(over) ?? [])).toEqual(['page']);
    expect(idsOf(listFor(COLLABORATOR).menu?.(cancellable) ?? [])).toEqual(['page', 'call', 'whatsapp']);
  });

  it('shows the linked guest and stay dates in the main column and mobile card only for linked requests', () => {
    const list = listFor(MANAGER);
    const column = list.columns.find((candidate) => candidate.id === 'request');
    const cell = { open: (children: ReactNode) => children };
    const row = request({ stay: { bookingId: 'b1', guestName: 'Ada Verdi', checkIn: '2026-12-17', checkOut: '2026-12-19' } });
    const view = render(<>{column?.render(row, cell)}</>);
    expect(view.container).toHaveTextContent(/Soggiorno.*Ada Verdi.*17 dic.*19 dic/);
    expect(list.card?.(row).meta).toContainEqual(expect.objectContaining({ label: 'Soggiorno', text: expect.stringMatching(/Ada Verdi.*17 dic.*19 dic/) }));
    view.rerender(<>{column?.render(request({}), cell)}</>);
    expect(view.container).not.toHaveTextContent('Soggiorno');
    expect(list.card?.(request({})).meta).not.toContainEqual(expect.objectContaining({ label: 'Soggiorno' }));
  });

  it('useInterventionsList_Rows_ShowThePictureOfTheWorkAndTheInitialsOfTheSupplier', () => {
    const list = listFor(MANAGER);
    const row = request({});
    const cell = { open: (children: ReactNode) => children };
    const column = (id: string) => list.columns.find((candidate) => candidate.id === id);

    const what = render(<>{column('request')?.render(row, cell)}</>);
    expect(what.container.querySelector('[data-category-mark="plumbing"]')).toHaveAttribute('aria-hidden', 'true');
    expect(what.container.querySelector('[data-category-mark="plumbing"] svg')).toHaveClass('lucide-droplets');
    const who = render(<>{column('supplier')?.render(row, cell)}</>);
    expect(who.container.querySelector('[data-monogram]')).toHaveTextContent('IR');
    expect(who.container).toHaveTextContent('Idraulica Rossi');
    const nobody = render(<>{column('supplier')?.render(request({ supplierName: null }), cell)}</>);
    expect(nobody.container.querySelector('[data-monogram]')).toBeNull();
  });

  it('useInterventionsList_Card_LeadsWithTheCoverOfThePropertyOrElseThePictureOfTheWork', () => {
    const properties = [{ id: 'prop-1', name: 'Casa del Lago', photoUrls: ['https://cdn.example.com/lago.jpg'] }];
    const list = renderHook(() => useInterventionsList({ steps, busy: false, permissions: MANAGER, properties, suppliers: [], categories: [] }), { wrapper }).result.current;

    const withCover = render(<>{list.card?.(request({})).lead}</>);
    expect(withCover.container.querySelector('img')).toHaveAttribute('src', 'https://cdn.example.com/lago.jpg');
    const withoutCover = render(<>{list.card?.(request({ propertyId: 'prop-2', category: 'cleaning' })).lead}</>);
    expect(withoutCover.container.querySelector('img')).toBeNull();
    expect(withoutCover.container.querySelector('[data-category-mark="cleaning"] svg')).toHaveClass('lucide-sparkles');
  });

  it('useInterventionsList_State_ShowsAReportedProblemNextToTheStatusOfTheRequest', () => {
    const list = listFor(MANAGER);
    const cell = { open: (children: ReactNode) => children };
    const state = list.columns.find((candidate) => candidate.id === 'state');

    const disputed = render(<>{state?.render(request({ status: 'Completato', dispute: { status: 'AwaitingSupplier', replyDueAt: '2026-10-22T12:00:00Z', redoAnswer: 'none', aiAppliesAt: null } }), cell)}</>);
    expect(within(disputed.container).getByTestId('dispute-list-badge')).toHaveTextContent(i18n.t('serviceDispute.badge.payerOpen'));
    const plain = render(<>{state?.render(request({ status: 'Completato', dispute: null }), cell)}</>);
    expect(within(plain.container).queryByTestId('dispute-list-badge')).toBeNull();
  });
  it('useInterventionsList_QuoteRequest_SaysItIsAQuoteNextToTheTitle', () => {
    const list = listFor(MANAGER);
    const cell = { open: (children: ReactNode) => children };
    const column = list.columns.find((candidate) => candidate.id === 'request');
    const quote = render(<>{column?.render(request({ kind: 'Quote' }), cell)}</>);
    expect(within(quote.container).getByTestId('intervention-kind-quote')).toHaveTextContent(i18n.t('interventions.kind.Quote'));
    const standard = render(<>{column?.render(request({ kind: 'Standard' }), cell)}</>);
    expect(within(standard.container).queryByTestId('intervention-kind-quote')).toBeNull();
  });
});
