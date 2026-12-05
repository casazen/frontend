import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from 'axios';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import i18n from '@/i18n/config';
import { useSegments } from '@/queries/campaigns';
import type { Segment } from '@/types/campaign.types';
import { GroupCard } from '../group-card';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

const loyal: Segment = {
  id: 'group-1',
  name: 'Ospiti fedeli',
  createdAt: '2026-11-01T10:00:00Z',
  condition: { version: '1.0', groups: [{ operator: 'AND', rules: [{ fieldId: 'stage', operator: 'in', value: ['loyal'] }] }] },
  campaignCount: 0,
  activeCampaignCount: 0,
  contentCount: 0,
  usedByNewsletter: false,
};

function httpError(status: number, data: unknown): AxiosError {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError('Request failed', AxiosError.ERR_BAD_REQUEST, config, {}, { status, data, statusText: '', headers: {}, config });
}

function view(node: ReactNode, client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })) {
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

const env = { t: i18n.t.bind(i18n), language: 'it', propertyName: () => undefined };

function ListedCard({ segment }: { segment: Segment }) {
  const list = useSegments();
  const current = list.data?.find((item) => item.id === segment.id) ?? segment;
  return <GroupCard segment={current} env={env} onWrite={vi.fn()} onEdit={vi.fn()} />;
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === '/campaigns/segments/group-1/preview') return { count: 7 };
    if (path === '/campaigns/segments') return [{ ...loyal, campaignCount: 1, activeCampaignCount: 1 }];
    throw new Error(path);
  });
});

describe('group card', () => {
  it('opens the editor of the group from its edit button', () => {
    const onEdit = vi.fn();
    view(<GroupCard segment={loyal} env={env} onWrite={vi.fn()} onEdit={onEdit} />);
    fireEvent.click(screen.getByRole('button', { name: 'Modifica il gruppo «Ospiti fedeli»' }));
    expect(onEdit).toHaveBeenCalledWith(loyal);
    expect(screen.queryByTestId('group-usage')).toBeNull();
  });

  it('asks before deleting a group nobody uses and then deletes it', async () => {
    vi.mocked(ApiClient.delete).mockResolvedValue(undefined);
    view(<GroupCard segment={loyal} env={env} onWrite={vi.fn()} onEdit={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Elimina il gruppo «Ospiti fedeli»' }));
    const dialog = await screen.findByTestId('group-delete-dialog');
    expect(within(dialog).getByText('Eliminare il gruppo «Ospiti fedeli»?')).toBeVisible();

    fireEvent.click(within(dialog).getByTestId('group-delete-confirm'));
    await waitFor(() => expect(ApiClient.delete).toHaveBeenCalledWith('/campaigns/segments/group-1'));
    await waitFor(() => expect(screen.queryByTestId('group-delete-dialog')).toBeNull());
  });

  it('shows where a group in use is used and offers to change its rules instead of deleting it', async () => {
    const onEdit = vi.fn();
    const used = { ...loyal, campaignCount: 2, activeCampaignCount: 1, usedByNewsletter: true };
    view(<GroupCard segment={used} env={env} onWrite={vi.fn()} onEdit={onEdit} />);

    const usage = screen.getByTestId('group-usage');
    expect(within(usage).getByText('Usato da 2 campagne')).toBeVisible();
    expect(within(usage).getByText('Newsletter')).toBeVisible();

    fireEvent.click(screen.getByTestId('group-delete'));
    const dialog = await screen.findByTestId('group-delete-dialog');
    expect(within(dialog).getByText('Il gruppo «Ospiti fedeli» è in uso')).toBeVisible();
    expect(within(dialog).queryByTestId('group-delete-confirm')).toBeNull();

    fireEvent.click(within(dialog).getByRole('button', { name: /Modifica le regole/ }));
    expect(onEdit).toHaveBeenCalledWith(used);
    expect(ApiClient.delete).not.toHaveBeenCalled();
  });

  it('shows the message of the server when it refuses to delete a group in use, and reads the groups again', async () => {
    const detail = 'Il gruppo è usato da campagne, contenuti o dalla newsletter e non si può eliminare.';
    vi.mocked(ApiClient.delete).mockRejectedValue(httpError(409, { code: 'segment_in_use', detail }));
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnMount: false, staleTime: Infinity }, mutations: { retry: false } } });
    client.setQueryData(['segments'], [loyal]);
    view(<ListedCard segment={loyal} />, client);

    fireEvent.click(screen.getByTestId('group-delete'));
    fireEvent.click(await screen.findByTestId('group-delete-confirm'));

    expect(await screen.findByTestId('group-delete-reason')).toHaveTextContent(detail);
    expect(screen.getAllByText(detail)).toHaveLength(1);
    expect(screen.queryByTestId('group-delete-error')).toBeNull();
    expect(screen.getByTestId('group-delete-edit')).toBeVisible();
    await waitFor(() => expect(ApiClient.get).toHaveBeenCalledWith('/campaigns/segments'));
    expect(await screen.findAllByText('Usato da 1 campagna')).not.toHaveLength(0);
  });

  it('hides the edit and delete buttons of a group shared with homes the user does not manage, and says who can change it', () => {
    view(<GroupCard segment={{ ...loyal, canEdit: false }} env={env} onWrite={vi.fn()} onEdit={vi.fn()} />);
    expect(screen.queryByTestId('group-edit')).toBeNull();
    expect(screen.queryByTestId('group-delete')).toBeNull();
    expect(screen.getByTestId('group-shared')).toHaveTextContent("Usato anche per case che non gestisci: lo cambia chi gestisce tutta l'organizzazione.");
    expect(screen.getByTestId('group-write-campaign')).toBeVisible();
  });

  it('shows the message of the server when the group turned out to be shared, without offering to change its rules', async () => {
    const detail = 'Questo gruppo è usato anche per case che non gestisci: può cambiarlo solo chi gestisce tutta l\'organizzazione.';
    vi.mocked(ApiClient.delete).mockRejectedValue(httpError(409, { code: 'segment_shared', detail }));
    view(<GroupCard segment={loyal} env={env} onWrite={vi.fn()} onEdit={vi.fn()} />);

    fireEvent.click(screen.getByTestId('group-delete'));
    fireEvent.click(await screen.findByTestId('group-delete-confirm'));

    expect(await screen.findByTestId('group-delete-error')).toHaveTextContent(detail);
    expect(screen.queryByTestId('group-delete-confirm')).toBeNull();
    expect(screen.queryByTestId('group-delete-edit')).toBeNull();
    expect(screen.getByText('Eliminare il gruppo «Ospiti fedeli»?')).toBeVisible();
  });

  it('shows any other refusal of the server as an error and keeps the delete button', async () => {
    vi.mocked(ApiClient.delete).mockRejectedValue(httpError(500, {}));
    view(<GroupCard segment={loyal} env={env} onWrite={vi.fn()} onEdit={vi.fn()} />);

    fireEvent.click(screen.getByTestId('group-delete'));
    fireEvent.click(await screen.findByTestId('group-delete-confirm'));

    expect(await screen.findByTestId('group-delete-error')).toBeVisible();
    expect(screen.getByTestId('group-delete-confirm')).toBeVisible();
  });
});
