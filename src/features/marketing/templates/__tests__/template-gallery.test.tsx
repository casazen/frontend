import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import i18n from '@/i18n/config';
import { TemplateApplyPanel } from '../template-apply-panel';
import { TemplateGallery } from '../template-gallery';
import { comeback, orgTemplate, template } from './fixtures';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

function view(node: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  vi.mocked(ApiClient.get).mockImplementation(async (path: string, params?: unknown) => {
    if (path === '/campaigns/studio/templates') {
      const language = (params as { language?: string } | undefined)?.language ?? 'it';
      return { language, canEdit: true, templates: [template({ language: language as 'it' | 'en' }), comeback, orgTemplate] };
    }
    throw new Error(path);
  });
  vi.mocked(ApiClient.post).mockImplementation(async (path: string, data?: unknown) => {
    if (path === '/campaigns/studio/templates/preview') {
      const request = data as { variables?: Record<string, string> };
      return { subject: `Uno sconto del ${request.variables?.discount ?? '[sconto]'}`, preheader: '', html: '<p>anteprima</p>' };
    }
    if (path === '/campaigns/studio/templates/apply') return { assetId: 'asset-9', subject: 'Uno sconto del 10%', body: 'Per te 10%.', revision: 1, campaignId: null };
    throw new Error(path);
  });
});

describe('template gallery', () => {
  it('shows the suggested templates first, filters by theme and keeps the org templates in their tab', async () => {
    const onUse = vi.fn();
    view(<TemplateGallery language={undefined} onLanguageChange={vi.fn()} onUse={onUse} suggested={['comeback-discount']} />);

    const cards = await screen.findAllByTestId(/^template-card-/);
    expect(cards.map((card) => card.dataset.testid)).toEqual(['template-card-comeback-discount', 'template-card-autumn']);
    expect(within(cards[0]).getByText('Consigliato')).toBeVisible();
    expect(within(cards[0]).getByText(/Ti chiede: Sconto, Periodo dell'offerta/)).toBeVisible();

    fireEvent.click(screen.getByTestId('template-theme-season'));
    expect(screen.queryByTestId('template-card-comeback-discount')).toBeNull();

    fireEvent.click(screen.getByTestId('template-tab-mine'));
    fireEvent.click(screen.getByTestId('template-theme-all'));
    expect(await screen.findByTestId('template-card-org-7')).toBeVisible();
    expect(screen.getByText("Creato con l'AI")).toBeVisible();
    expect(screen.queryByTestId('template-create-ai')).toBeNull();

    fireEvent.click(screen.getByTestId('template-use-org-7'));
    expect(onUse).toHaveBeenCalledWith(expect.objectContaining({ key: 'org-7' }));
  });

  it('asks the gallery for the other language', async () => {
    const onLanguageChange = vi.fn();
    view(<TemplateGallery language={undefined} onLanguageChange={onLanguageChange} onUse={vi.fn()} />);
    fireEvent.click(await screen.findByTestId('template-filters-button'));
    fireEvent.click(await screen.findByTestId('template-language-en'));
    expect(onLanguageChange).toHaveBeenCalledWith('en');
  });

  it('offers to create, edit and delete only with management actions and the right to edit', async () => {
    const manage = { onCreate: vi.fn(), onEdit: vi.fn(), onDuplicate: vi.fn(), onDelete: vi.fn() };
    view(<TemplateGallery language={undefined} onLanguageChange={vi.fn()} onUse={vi.fn()} manage={manage} />);
    fireEvent.click(await screen.findByTestId('template-duplicate-autumn'));
    expect(manage.onDuplicate).toHaveBeenCalledWith(expect.objectContaining({ key: 'autumn' }));
    expect(screen.queryByTestId('template-edit-autumn')).toBeNull();

    fireEvent.click(screen.getByTestId('template-tab-mine'));
    fireEvent.click(await screen.findByTestId('template-create-ai'));
    expect(manage.onCreate).toHaveBeenCalledWith('it', 'ai');
    fireEvent.click(screen.getByTestId('template-delete-org-7'));
    expect(manage.onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: '7' }));
  });
});

describe('template apply panel', () => {
  it('asks for the missing details, previews them and creates the content for the group', async () => {
    const onApplied = vi.fn();
    view(<TemplateApplyPanel template={comeback} target={{ propertyId: null, segmentId: 'group-1', event: null }} senderName="Villa Sofia" onApplied={onApplied} />);

    const submit = screen.getByTestId('template-apply-submit');
    expect(submit).toBeDisabled();
    await waitFor(() => expect(screen.getByTestId('email-render-preview')).toHaveTextContent('Uno sconto del [sconto]'));

    fireEvent.change(screen.getByTestId('template-input-discount'), { target: { value: '10%' } });
    fireEvent.change(screen.getByTestId('template-input-offer_period'), { target: { value: 'novembre' } });
    await waitFor(() => expect(screen.getByTestId('email-render-preview')).toHaveTextContent('Uno sconto del 10%'));
    expect(submit).toBeEnabled();

    fireEvent.click(submit);
    await waitFor(() => expect(onApplied).toHaveBeenCalledWith(expect.objectContaining({ assetId: 'asset-9' })));
    expect(ApiClient.post).toHaveBeenCalledWith('/campaigns/studio/templates/apply', {
      template: 'comeback-discount',
      language: 'it',
      propertyId: null,
      subjectKind: null,
      segmentId: 'group-1',
      variables: { discount: '10%', offer_period: 'novembre' },
      sourceEvent: undefined,
      assetId: undefined,
      baseRevision: undefined,
    });
  });

  it('replaces the text of an existing content at its revision, without a group or a home', async () => {
    const onApplied = vi.fn();
    view(<TemplateApplyPanel template={template()} target={{ assetId: 'asset-1', baseRevision: 4, propertyId: 'house', segmentId: 'group-1' }} senderName="Villa Sofia" onApplied={onApplied} />);
    expect(screen.getByText(/La foto resta la stessa/)).toBeVisible();
    fireEvent.click(screen.getByTestId('template-apply-submit'));
    await waitFor(() => expect(onApplied).toHaveBeenCalled());
    expect(ApiClient.post).toHaveBeenCalledWith(
      '/campaigns/studio/templates/apply',
      expect.objectContaining({ template: 'autumn', assetId: 'asset-1', baseRevision: 4, propertyId: undefined, segmentId: undefined }),
    );
  });
});
