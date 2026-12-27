import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { hostAutomationsApi } from '@/api/host-automations.api';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import type { HostAutomation, HostAutomationCase } from '@/types/host-automation.types';
import AutomationPanel from '../automation-panel';
import { AutomationProposal } from '../automation-proposal';
import type { AutomationRequest } from '../automation-store';

vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true }) }));
const access = vi.hoisted(() => ({ ai: false }));
vi.mock('@/hooks/use-commercial-profile', async (original) => ({
  ...(await original<typeof import('@/hooks/use-commercial-profile')>()), useCommercialModule: () => access.ai,
}));
vi.mock('@/queries/use-assistant-settings', () => ({ useAssistantRules: () => ({ data: undefined }), useSaveAssistantRules: () => ({ mutate: vi.fn() }) }));
vi.mock('@/queries/use-properties', () => ({ useProperties: () => ({ data: [{ id: 'p1', name: 'Villa Test' }, { id: 'p2', name: 'Torre Test' }] }) }));
vi.mock('@/queries/use-owner-accounting', async (original) => ({ ...(await original<typeof import('@/queries/use-owner-accounting')>()), useOwnerNames: () => ({ data: [] }) }));
vi.mock('@/api/host-automations.api', () => ({
  hostAutomationsApi: { list: vi.fn(), save: vi.fn(), preview: vi.fn(), run: vi.fn(), proposals: vi.fn(), following: vi.fn(), history: vi.fn(), workLog: vi.fn(), todayOrder: vi.fn(), saveTodayOrder: vi.fn() },
}));

const automation = (over: Partial<HostAutomation>): HostAutomation => ({
  kind: 'Balances', enabled: false, mode: 'Prepare', daysBefore: 3, condition: 'AllChecks', propertyIds: [], ownerIds: [], available: true, needsAi: false, ...over,
} as HostAutomation);
const past = (over: Partial<HostAutomationCase>): HostAutomationCase => ({
  subjectId: 'x', subject: 'Ospite Test', propertyName: 'Villa Test', arrival: '2026-12-14', departure: '2026-12-16', on: '2026-12-11',
  would: true, code: 'would_send', amount: 240, currency: 'EUR', rating: null, ...over,
} as HostAutomationCase);

function show(children: React.ReactNode, more: Partial<typeof DEFAULT_FEATURE_FLAGS> = {}) {
  const flags = { ...DEFAULT_FEATURE_FLAGS, dashboardPlanner: true, dashboardTodayCards: true, ...more };
  return render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <FeatureFlagsContext.Provider value={{ flags, isLoading: false }}><MemoryRouter>{children}</MemoryRouter></FeatureFlagsContext.Provider>
    </QueryClientProvider>,
  );
}
const open = (request: AutomationRequest, more?: Partial<typeof DEFAULT_FEATURE_FLAGS>) => show(<AutomationPanel request={request} onClose={vi.fn()} />, more);

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage('it');
  access.ai = false;
  vi.mocked(hostAutomationsApi.list).mockResolvedValue([automation({}), automation({ kind: 'GuestDocuments' }), automation({ kind: 'OwnerDocuments' }), automation({ kind: 'BookingRequests', needsAi: true })]);
  vi.mocked(hostAutomationsApi.preview).mockResolvedValue([past({}), past({ subjectId: 'y', would: false, code: 'already_paid', on: null, amount: null })]);
  vi.mocked(hostAutomationsApi.save).mockResolvedValue(automation({ enabled: true }));
  vi.mocked(hostAutomationsApi.history).mockResolvedValue([]);
  vi.mocked(hostAutomationsApi.workLog).mockResolvedValue({ lastMonth: [], today: { people: 0, casaZen: 0 } });
});

async function toActivate(request: AutomationRequest) {
  open(request);
  fireEvent.click(await screen.findByTestId('automation-next'));
  await screen.findByTestId('automation-trial');
  fireEvent.click(screen.getByTestId('automation-next'));
}

describe('HostAutomation', () => {
  it('shows what it would have done before anything is saved', async () => {
    open({ kind: 'balances', subjectId: 'b1', subject: 'Ospite Test' });
    fireEvent.change(await screen.findByTestId('automation-when'), { target: { value: '7' } });
    fireEvent.click(screen.getByTestId('automation-next'));
    expect(await screen.findByText(/Avrebbe scritto l’11 dicembre per 240,00/)).toBeInTheDocument();
    expect(screen.getByText('Non avrebbe scritto: aveva già pagato')).toBeInTheDocument();
    expect(hostAutomationsApi.preview).toHaveBeenCalledWith('Balances', expect.objectContaining({ daysBefore: 7 }));
    expect(hostAutomationsApi.save).not.toHaveBeenCalled();
  });

  it('says it started from this one only when the message really left', async () => {
    vi.mocked(hostAutomationsApi.run).mockResolvedValue({ outcome: 'Sent', code: 'sent' } as never);
    await toActivate({ kind: 'balances', subjectId: 'b1', subject: 'Ospite Test' });
    fireEvent.click(screen.getByTestId('automation-activate'));
    expect(await screen.findByText('Ha già cominciato da questa: ha mandato il link di pagamento a Ospite Test.')).toBeInTheDocument();
    expect(screen.getByText('Da ora ci pensa CasaZen')).toBeInTheDocument();
  });

  it('says why nothing was sent', async () => {
    vi.mocked(hostAutomationsApi.run).mockResolvedValue({ outcome: 'Skipped', code: 'already_paid' } as never);
    await toActivate({ kind: 'balances', subjectId: 'b1', subject: 'Ospite Test' });
    fireEvent.click(screen.getByTestId('automation-activate'));
    expect(await screen.findByText('Non ha scritto: l’ospite ha già pagato.')).toBeInTheDocument();
  });

  it('does not claim a message left when the answer never came', async () => {
    vi.mocked(hostAutomationsApi.run).mockRejectedValue(new Error('network'));
    await toActivate({ kind: 'balances', subjectId: 'b1' });
    fireEvent.click(screen.getByTestId('automation-activate'));
    expect(await screen.findByText(/non sappiamo se ha fatto questa attività/)).toBeInTheDocument();
  });

  it('never starts from this one in trial', async () => {
    await toActivate({ kind: 'guestDocuments', subjectId: 'b1' });
    fireEvent.click(screen.getByLabelText(/Solo in prova/));
    expect(screen.queryByTestId('automation-start')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('automation-activate'));
    expect(await screen.findByText('La routine è in prova')).toBeInTheDocument();
    expect(hostAutomationsApi.run).not.toHaveBeenCalled();
  });

  it('does not go on while «I choose» has no home, because an empty list means every home', async () => {
    open({ kind: 'guestDocuments' });
    fireEvent.change(await screen.findByTestId('automation-where'), { target: { value: 'choose' } });
    expect(screen.getByTestId('automation-next')).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Torre Test'));
    fireEvent.click(screen.getByTestId('automation-next'));
    await waitFor(() => expect(hostAutomationsApi.preview).toHaveBeenCalledWith('GuestDocuments', expect.objectContaining({ propertyIds: ['p2'] })));
  });

  it('accepts requests by itself only with every check', async () => {
    access.ai = true;
    open({ kind: 'requests' });
    fireEvent.change(await screen.findByTestId('automation-condition'), { target: { value: 'Any' } });
    fireEvent.click(screen.getByTestId('automation-next'));
    await screen.findByTestId('automation-trial');
    fireEvent.click(screen.getByTestId('automation-next'));
    fireEvent.click(screen.getByLabelText(/Accetta da sola/));
    fireEvent.click(screen.getByTestId('automation-activate'));
    await waitFor(() => expect(hostAutomationsApi.save).toHaveBeenCalledWith('BookingRequests', expect.objectContaining({ mode: 'Automatic', condition: 'AllChecks' })));
  });

  it.each<[string, Partial<typeof DEFAULT_FEATURE_FLAGS>, string]>([
    ['the page of the routines', { routines: true }, 'Routine AI'],
    ['«Agenti AI», once it has taken the place of that page', { routines: true, agentEngine: true }, 'Agenti AI'],
  ])('says where an automation with the AI is changed or turned off: %s', async (_, flags, place) => {
    access.ai = true;
    open({ kind: 'requests' }, flags);
    fireEvent.click(await screen.findByTestId('automation-next'));
    await screen.findByTestId('automation-trial');
    fireEvent.click(screen.getByTestId('automation-next'));
    expect(screen.getByText(`La cambi o la spegni quando vuoi in Impostazioni › ${place} o da Automatizza, nel Cruscotto.`)).toBeInTheDocument();
  });

  it('turns off from the panel, also for who has no AI module', async () => {
    vi.mocked(hostAutomationsApi.list).mockResolvedValue([automation({ enabled: true, mode: 'Automatic' })]);
    open({ kind: 'balances' });
    fireEvent.click(await screen.findByTestId('automation-off'));
    expect(await screen.findByText('Automazione spenta')).toBeInTheDocument();
    expect(hostAutomationsApi.save).toHaveBeenCalledWith('Balances', expect.objectContaining({ enabled: false }));
  });
});

describe('AutomationProposal', () => {
  it('sends the prepared message only with the tap of the person', async () => {
    vi.mocked(hostAutomationsApi.proposals).mockResolvedValue([{ kind: 'Balances', subjectId: 'b1', text: '', reasons: [], recommended: false, amount: 240, currency: 'EUR' }] as never);
    vi.mocked(hostAutomationsApi.run).mockResolvedValue({ outcome: 'Sent', code: 'sent' } as never);
    const onSent = vi.fn();
    show(<AutomationProposal kind="balances" subjectId="b1" onSent={onSent} />);
    fireEvent.click(await screen.findByTestId('automation-proposal-send'));
    await waitFor(() => expect(onSent).toHaveBeenCalled());
    expect(hostAutomationsApi.run).toHaveBeenCalledWith('Balances', 'b1', true);
  });
});
