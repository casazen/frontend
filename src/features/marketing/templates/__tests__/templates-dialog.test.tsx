import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import i18n from '@/i18n/config';
import { TemplatesDialog } from '../templates-dialog';
import { orgTemplate, template } from './fixtures';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const proposal = {
  language: 'en',
  theme: 'offer',
  name: 'Wellness weekend',
  prompt: 'A wellness weekend in autumn',
  content: { subject: 'A wellness weekend at {{property_name}}', preheader: 'Spa and quiet', headline: 'Slow down', body: 'Dear guest, {{discount}} off.', callToAction: 'Book' },
};

function view(node: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === '/campaigns/studio/templates') return { language: 'it', canEdit: true, templates: [template(), orgTemplate] };
    throw new Error(path);
  });
  vi.mocked(ApiClient.post).mockImplementation(async (path: string, data?: unknown) => {
    if (path === '/campaigns/studio/templates/proposal') return proposal;
    if (path === '/campaigns/studio/templates') return { ...template(), ...(data as object), key: 'org-8', id: '8', kind: 'org' };
    throw new Error(path);
  });
  vi.mocked(ApiClient.put).mockImplementation(async (_path: string, data?: unknown) => ({ ...orgTemplate, ...(data as object), revision: 4 }));
  vi.mocked(ApiClient.delete).mockResolvedValue(undefined);
});

describe('templates dialog', () => {
  it('lets the AI write a template in the chosen language only, and saves it after the host reviews it', async () => {
    view(<TemplatesDialog open onOpenChange={vi.fn()} onUse={vi.fn()} />);
    fireEvent.click(await screen.findByTestId('template-tab-mine'));
    fireEvent.click(await screen.findByTestId('template-create-ai'));

    fireEvent.click(await screen.findByTestId('template-editor-language-en'));
    expect(screen.getByText(/scritto solo in Inglese/)).toBeVisible();
    const propose = screen.getByTestId('template-editor-propose');
    expect(propose).toBeDisabled();
    fireEvent.change(screen.getByTestId('template-editor-description'), { target: { value: 'A wellness weekend in autumn' } });
    fireEvent.click(propose);

    expect(await screen.findByDisplayValue('Wellness weekend')).toBeVisible();
    expect(ApiClient.post).toHaveBeenCalledWith(
      '/campaigns/studio/templates/proposal',
      { language: 'en', theme: 'news', description: 'A wellness weekend in autumn' },
      expect.anything(),
    );

    fireEvent.click(screen.getByTestId('template-variable-city'));
    await waitFor(() => expect(screen.getByTestId('template-editor-body')).toHaveValue('{{city}}Dear guest, {{discount}} off.'));

    fireEvent.click(screen.getByTestId('template-editor-save'));
    await waitFor(() => expect(screen.queryByTestId('template-editor')).toBeNull());
    expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/studio/templates', {
      language: 'en',
      name: 'Wellness weekend',
      theme: 'offer',
      content: { ...proposal.content, body: '{{city}}Dear guest, {{discount}} off.' },
      source: 'ai',
      prompt: 'A wellness weekend in autumn',
      basedOn: undefined,
      baseRevision: undefined,
    });
  });

  it('does not save a template with a field the server does not know', async () => {
    view(<TemplatesDialog open onOpenChange={vi.fn()} onUse={vi.fn()} />);
    fireEvent.click(await screen.findByTestId('template-tab-mine'));
    fireEvent.click(await screen.findByTestId('template-create-manual'));
    fireEvent.change(await screen.findByTestId('template-editor-name'), { target: { value: 'Promemoria' } });
    fireEvent.change(screen.getByTestId('template-editor-subject'), { target: { value: 'Ciao {{guest_name}}' } });
    fireEvent.change(screen.getByTestId('template-editor-body'), { target: { value: 'Ti aspettiamo.' } });
    expect(screen.getByTestId('template-editor-unknown')).toHaveTextContent('{{guest_name}}');
    expect(screen.getByTestId('template-editor-save')).toBeDisabled();
  });

  it('edits an org template at its revision and duplicates a preset as a copy', async () => {
    view(<TemplatesDialog open onOpenChange={vi.fn()} onUse={vi.fn()} />);
    fireEvent.click(await screen.findByTestId('template-duplicate-autumn'));
    expect(await screen.findByDisplayValue('Autunno in casa (copia)')).toBeVisible();
    fireEvent.click(screen.getByTestId('template-editor-save'));
    await waitFor(() =>
      expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/studio/templates', expect.objectContaining({ source: 'copy', basedOn: 'autumn', name: 'Autunno in casa (copia)' })),
    );
    await waitFor(() => expect(screen.queryByTestId('template-editor')).toBeNull());

    fireEvent.click(screen.getByTestId('template-tab-mine'));
    fireEvent.click(await screen.findByTestId('template-edit-org-7'));
    fireEvent.change(await screen.findByTestId('template-editor-name'), { target: { value: 'Weekend relax' } });
    fireEvent.click(screen.getByTestId('template-editor-save'));
    await waitFor(() =>
      expect(ApiClient.put).toHaveBeenCalledWith('/campaigns/studio/templates/7', expect.objectContaining({ name: 'Weekend relax', baseRevision: 3, source: 'ai' })),
    );
  });

  it('asks before deleting an org template', async () => {
    view(<TemplatesDialog open onOpenChange={vi.fn()} onUse={vi.fn()} />);
    fireEvent.click(await screen.findByTestId('template-tab-mine'));
    fireEvent.click(await screen.findByTestId('template-delete-org-7'));
    expect(await screen.findByText(/sparisce per tutta l'organizzazione/)).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: 'Elimina' }));
    await waitFor(() => expect(ApiClient.delete).toHaveBeenCalledWith('/campaigns/studio/templates/7'));
  });

  it('hands the chosen template over and closes', async () => {
    const onUse = vi.fn();
    const onOpenChange = vi.fn();
    view(<TemplatesDialog open onOpenChange={onOpenChange} onUse={onUse} />);
    fireEvent.click(await screen.findByTestId('template-use-autumn'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onUse).toHaveBeenCalledWith(expect.objectContaining({ key: 'autumn' }));
  });
});
