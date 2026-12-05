import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import i18n from '@/i18n/config';
import type { Segment } from '@/types/campaign.types';
import { SegmentWizard } from '../segment-wizard';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

const suggested = {
  name: 'Chi torna spesso',
  condition: { version: '1.0', groups: [{ operator: 'AND', rules: [{ fieldId: 'totalStays', operator: 'greaterThan', value: 2 }] }] },
};

const saved: Segment = {
  id: 'group-1',
  name: 'Ospiti fedeli',
  createdAt: '2026-11-01T10:00:00Z',
  condition: { version: '1.0', groups: [{ operator: 'AND', rules: [{ fieldId: 'stage', operator: 'in', value: ['loyal'] }] }] },
  campaignCount: 3,
  activeCampaignCount: 2,
  contentCount: 0,
  usedByNewsletter: false,
};

const italians = {
  name: 'Ospiti fedeli italiani',
  condition: {
    version: '1.0',
    groups: [
      {
        operator: 'AND',
        rules: [
          { fieldId: 'stage', operator: 'in', value: ['loyal'] },
          { fieldId: 'country', operator: 'in', value: ['IT'] },
        ],
      },
    ],
  },
};

const combined: Segment = {
  ...saved,
  activeCampaignCount: 0,
  campaignCount: 0,
  condition: {
    version: '1.0',
    groups: [
      {
        operator: 'OR',
        rules: [
          { fieldId: 'stage', operator: 'in', value: ['loyal'] },
          { fieldId: 'totalStays', operator: 'greaterThan', value: 2 },
        ],
      },
      { operator: 'AND', rules: [{ fieldId: 'country', operator: 'in', value: ['IT'] }] },
    ],
  },
};

function httpError(status: number, data: unknown): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, {}, { status, data, statusText: '', headers: {}, config });
}

function view(node: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <MemoryRouter>
      <QueryClientProvider client={client}>{node}</QueryClientProvider>
    </MemoryRouter>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === '/properties') return [{ id: 'house', name: 'Villa Sofia', photoUrls: [] }];
    throw new Error(path);
  });
  vi.mocked(ApiClient.post).mockImplementation(async (path: string, data?: unknown) => {
    if (path === '/campaigns/segments/preview') return { count: 14 };
    if (path === '/campaigns/segments') return { id: 'group-1', createdAt: '2026-11-27T10:00:00Z', ...(data as object) };
    if (path === '/campaigns/studio/suggest-segment') return (data as { current?: unknown }).current ? italians : suggested;
    throw new Error(path);
  });
  vi.mocked(ApiClient.put).mockImplementation(async (path: string, data?: unknown) => {
    if (path === '/campaigns/segments/group-1') return { ...saved, ...(data as object) };
    throw new Error(path);
  });
});

describe('segment wizard', () => {
  it('explains that the guests of the rules are there but cannot receive e-mails', async () => {
    const answer = vi.mocked(ApiClient.post).getMockImplementation()!;
    vi.mocked(ApiClient.post).mockImplementation(async (path: string, data?: unknown) =>
      path === '/campaigns/segments/preview' ? { count: 0, matching: 5 } : answer(path, data),
    );
    view(<SegmentWizard open onOpenChange={() => undefined} onCreated={vi.fn()} onWriteCampaign={vi.fn()} />);

    fireEvent.click(await screen.findByTestId('segment-recipe-loyal'));
    const count = await screen.findByTestId('segment-count');
    expect(count).toHaveTextContent('0');
    expect(count).toHaveTextContent('5 ospiti corrispondono alle regole');
    expect(count).not.toHaveTextContent('Per ora nessuno corrisponde');
  });

  it('says how many guests already got all of this month’s e-mails', async () => {
    const answer = vi.mocked(ApiClient.post).getMockImplementation()!;
    vi.mocked(ApiClient.post).mockImplementation(async (path: string, data?: unknown) =>
      path === '/campaigns/segments/preview' ? { count: 2, eligible: 5, matching: 7 } : answer(path, data),
    );
    view(<SegmentWizard open onOpenChange={() => undefined} initialRecipeId="loyal" />);

    const count = await screen.findByTestId('segment-count');
    expect(count).toHaveTextContent('7 ospiti corrispondono alle regole');
    expect(count).toHaveTextContent('3 ospiti hanno già ricevuto tutte le e-mail di questo mese: potranno riceverne di nuovo dal mese prossimo.');
  });

  it('says marketing e-mails are paused, not that the guests already got this month’s e-mails, when the monthly limit is none', async () => {
    const post = vi.mocked(ApiClient.post).getMockImplementation()!;
    const get = vi.mocked(ApiClient.get).getMockImplementation()!;
    vi.mocked(ApiClient.post).mockImplementation(async (path: string, data?: unknown) =>
      path === '/campaigns/segments/preview' ? { count: 0, eligible: 5, matching: 7 } : post(path, data),
    );
    vi.mocked(ApiClient.get).mockImplementation(async (path: string, config?: unknown) =>
      path === '/campaigns/studio/settings' ? { monthlyEmailLimit: 0 } : get(path, config as never),
    );
    view(<SegmentWizard open onOpenChange={() => undefined} initialRecipeId="loyal" />);

    await waitFor(() => expect(screen.getByTestId('segment-count')).toHaveTextContent('Le e-mail di marketing sono in pausa'));
    expect(screen.getByTestId('segment-count')).not.toHaveTextContent('hanno già ricevuto tutte le e-mail di questo mese');
  });

  it('takes a ready-made group to creation, with the live count, and offers the campaign next', async () => {
    const onWriteCampaign = vi.fn();
    const onCreated = vi.fn();
    view(<SegmentWizard open onOpenChange={() => undefined} onCreated={onCreated} onWriteCampaign={onWriteCampaign} />);

    fireEvent.click(await screen.findByTestId('segment-recipe-loyal'));
    expect(await screen.findByText('Ospiti fedeli')).toBeVisible();
    expect(await screen.findByTestId('segment-count')).toHaveTextContent('14');

    fireEvent.click(screen.getByTestId('segment-wizard-next'));
    expect(await screen.findByLabelText('Nome del gruppo')).toHaveValue('Ospiti fedeli');

    fireEvent.click(screen.getByTestId('segment-wizard-next'));
    await waitFor(() =>
      expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/segments', {
        name: 'Ospiti fedeli',
        condition: { version: '1.0', groups: [{ operator: 'AND', rules: [{ fieldId: 'stage', operator: 'in', value: ['loyal'] }] }] },
      }),
    );
    expect(await screen.findByText('Il gruppo «Ospiti fedeli» è pronto')).toBeVisible();
    expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ id: 'group-1' }));

    fireEvent.click(screen.getByTestId('segment-wizard-write'));
    expect(onWriteCampaign).toHaveBeenCalledWith(expect.objectContaining({ id: 'group-1', name: 'Ospiti fedeli' }));
  }, 20_000);

  it('shows the rules proposed by the AI in plain words and says that they come from it', async () => {
    view(<SegmentWizard open onOpenChange={() => undefined} />);
    fireEvent.change(await screen.findByLabelText(/Scrivilo con parole tue/), { target: { value: 'Chi torna più di una volta' } });
    fireEvent.click(screen.getByTestId('segment-ai-submit'));

    expect(await screen.findByText('Hanno soggiornato almeno 3 volte')).toBeVisible();
    expect(screen.getByText(/le ha proposte l'AI/)).toBeVisible();
    expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/studio/suggest-segment', { brief: 'Chi torna più di una volta' });

    fireEvent.click(screen.getByTestId('segment-wizard-next'));
    expect(await screen.findByLabelText('Nome del gruppo')).toHaveValue('Chi torna spesso');
  });

  it('lets the host change a rule and add another one without typing a single technical word', async () => {
    view(<SegmentWizard open onOpenChange={() => undefined} initialRecipeId="recent" />);

    fireEvent.click(await screen.findByRole('button', { name: /Modifica la regola: Ultimo soggiorno negli ultimi 60 giorni/ }));
    const editor = await screen.findByTestId('rule-editor');
    fireEvent.click(within(editor).getByRole('button', { name: '90 giorni' }));
    fireEvent.click(within(editor).getByTestId('rule-editor-apply'));
    expect(await screen.findByText('Ultimo soggiorno negli ultimi 90 giorni')).toBeVisible();

    fireEvent.click(screen.getByTestId('segment-add-stays'));
    const second = await screen.findByTestId('rule-editor');
    fireEvent.change(within(second).getByLabelText('Quanti soggiorni'), { target: { value: '4' } });
    fireEvent.click(within(second).getByTestId('rule-editor-apply'));
    expect(await screen.findByText('Hanno soggiornato almeno 4 volte')).toBeVisible();
    expect(screen.getByText('Rispetta tutte le regole')).toBeVisible();
  });

  it('removes a rule and says that an empty group reaches everyone', async () => {
    view(<SegmentWizard open onOpenChange={() => undefined} initialRecipeId="recent" />);
    fireEvent.click(await screen.findByRole('button', { name: /Togli la regola: Ultimo soggiorno negli ultimi 60 giorni/ }));
    expect(await screen.findByTestId('segment-no-rules')).toBeVisible();
  });

  it('keeps the next button closed while a rule is being edited and the name empty', async () => {
    view(<SegmentWizard open onOpenChange={() => undefined} />);
    fireEvent.click(await screen.findByTestId('segment-scratch'));
    fireEvent.click(await screen.findByTestId('segment-add-lastStay'));
    expect(screen.getByTestId('segment-wizard-next')).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Annulla', hidden: false }));
    fireEvent.click(screen.getByTestId('segment-wizard-next'));
    expect(await screen.findByLabelText('Nome del gruppo')).toHaveValue('');
    expect(screen.getByTestId('segment-wizard-next')).toBeDisabled();
  });

  it('opens an existing group on its rules, changes them with the AI and saves them', async () => {
    view(<SegmentWizard open onOpenChange={() => undefined} segment={saved} />);

    expect(await screen.findByText('Modifica gruppo')).toBeVisible();
    expect(screen.queryByTestId('segment-recipes')).toBeNull();
    expect((await screen.findByTestId('segment-rules')).querySelectorAll('li')).toHaveLength(1);
    expect(screen.getAllByText('Regole').length).toBeGreaterThan(0);
    expect(screen.queryByText('Scegli')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Solo ospiti italiani' }));
    expect(screen.getByLabelText('Descrivi cosa cambiare')).toHaveValue('Solo ospiti italiani');
    fireEvent.click(screen.getByTestId('segment-ai-change-submit'));

    await waitFor(() =>
      expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/studio/suggest-segment', {
        brief: 'Solo ospiti italiani',
        current: { name: 'Ospiti fedeli', condition: saved.condition },
      }),
    );
    expect(await screen.findByText(/le ha proposte l'AI/)).toBeVisible();
    expect(screen.getByTestId('segment-rules').querySelectorAll('li')).toHaveLength(2);

    fireEvent.click(screen.getByTestId('segment-wizard-next'));
    expect(await screen.findByLabelText('Nome del gruppo')).toHaveValue('Ospiti fedeli italiani');
    expect(screen.getByTestId('segment-edit-impact')).toHaveTextContent('2 campagne non ancora inviate useranno le nuove regole.');
    expect(screen.getByTestId('segment-wizard-next')).toHaveTextContent('Salva modifiche');

    fireEvent.click(screen.getByTestId('segment-wizard-next'));
    await waitFor(() => expect(ApiClient.put).toHaveBeenCalledWith('/campaigns/segments/group-1', italians));
    expect(ApiClient.post).not.toHaveBeenCalledWith('/campaigns/segments', expect.anything());
    expect(await screen.findByText('Gruppo aggiornato')).toBeVisible();
    expect(screen.getByText('Il gruppo «Ospiti fedeli italiani» è aggiornato')).toBeVisible();
  });

  it('saves a rule changed by hand without going back to the ready-made groups', async () => {
    view(<SegmentWizard open onOpenChange={() => undefined} segment={{ ...saved, activeCampaignCount: 0, campaignCount: 0 }} />);
    fireEvent.click(await screen.findByRole('button', { name: /Togli la regola/ }));
    expect(screen.getByTestId('segment-no-rules')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Indietro' })).toBeNull();

    fireEvent.click(screen.getByTestId('segment-wizard-next'));
    expect(screen.queryByTestId('segment-edit-impact')).toBeNull();
    fireEvent.click(screen.getByTestId('segment-wizard-next'));
    await waitFor(() =>
      expect(ApiClient.put).toHaveBeenCalledWith('/campaigns/segments/group-1', {
        name: 'Ospiti fedeli',
        condition: { version: '1.0', groups: [{ operator: 'AND', rules: [] }] },
      }),
    );
  });

  it('changes a rule of a group with several blocks of rules inside its own block, leaving the others as they were', async () => {
    view(<SegmentWizard open onOpenChange={() => undefined} segment={combined} />);

    fireEvent.click(await screen.findByRole('button', { name: /Modifica la regola: Hanno soggiornato almeno 3 volte/ }));
    const editor = await screen.findByTestId('rule-editor');
    fireEvent.change(within(editor).getByLabelText('Quanti soggiorni'), { target: { value: '4' } });
    fireEvent.click(within(editor).getByTestId('rule-editor-apply'));
    expect(await screen.findByText('Hanno soggiornato almeno 4 volte')).toBeVisible();
    expect(screen.queryByText('Rispetta tutte le regole')).toBeNull();

    fireEvent.click(screen.getByTestId('segment-wizard-next'));
    fireEvent.click(screen.getByTestId('segment-wizard-next'));
    await waitFor(() =>
      expect(ApiClient.put).toHaveBeenCalledWith('/campaigns/segments/group-1', {
        name: 'Ospiti fedeli',
        condition: {
          version: '1.0',
          groups: [
            {
              operator: 'OR',
              rules: [
                { fieldId: 'stage', operator: 'in', value: ['loyal'] },
                { fieldId: 'totalStays', operator: 'greaterThan', value: 3 },
              ],
            },
            { operator: 'AND', rules: [{ fieldId: 'country', operator: 'in', value: ['IT'] }] },
          ],
        },
      }),
    );
  });

  it('adds a new rule as a block of its own and drops a block left without rules', async () => {
    view(<SegmentWizard open onOpenChange={() => undefined} segment={combined} />);

    fireEvent.click(await screen.findByTestId('segment-add-lastStay'));
    fireEvent.click(within(await screen.findByTestId('rule-editor')).getByTestId('rule-editor-apply'));
    const removes = await screen.findAllByRole('button', { name: /Togli la regola/ });
    expect(removes).toHaveLength(4);
    fireEvent.click(removes[2]);
    expect(screen.getByTestId('segment-rules').querySelectorAll('li')).toHaveLength(3);

    fireEvent.click(screen.getByTestId('segment-wizard-next'));
    fireEvent.click(screen.getByTestId('segment-wizard-next'));
    await waitFor(() => expect(ApiClient.put).toHaveBeenCalled());
    const body = vi.mocked(ApiClient.put).mock.calls[0][1] as { condition: { groups: unknown[] } };
    expect(body.condition.groups).toEqual([combined.condition.groups[0], { operator: 'AND', rules: [{ fieldId: 'lastStayAt', operator: 'inLast', value: 60 }] }]);
  });

  it('shows the message of the server when a group shared with homes the user does not manage cannot be changed', async () => {
    const detail = "Questo gruppo è usato anche per case che non gestisci: può cambiarlo solo chi gestisce tutta l'organizzazione.";
    vi.mocked(ApiClient.put).mockRejectedValue(httpError(409, { code: 'segment_shared', detail }));
    view(<SegmentWizard open onOpenChange={() => undefined} segment={saved} />);

    fireEvent.click(await screen.findByTestId('segment-wizard-next'));
    fireEvent.click(screen.getByTestId('segment-wizard-next'));

    expect(await screen.findByText(detail)).toBeVisible();
    expect(screen.queryByText('Gruppo aggiornato')).toBeNull();
  });
});
