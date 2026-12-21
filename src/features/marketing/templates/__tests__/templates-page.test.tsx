import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import type { CampaignWizardProps } from '@/features/marketing/campaign-wizard';
import { DEFAULT_FEATURE_FLAGS } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import { TemplatesPage } from '../templates-page';
import { comeback, orgTemplate, template } from './fixtures';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/features/marketing/campaign-wizard', () => ({
  CampaignWizard: ({ open, initialTemplate, onOpenChange }: CampaignWizardProps) =>
    open ? (
      <div data-testid="campaign-wizard">
        {initialTemplate?.name}
        <button type="button" onClick={() => onOpenChange(false)}>
          close-wizard
        </button>
      </div>
    ) : null,
}));

function view(canEdit = true) {
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === '/campaigns/studio/templates') return { language: 'it', canEdit, templates: [template(), comeback, orgTemplate] };
    throw new Error(path);
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <FeatureFlagsContext.Provider
      value={{ flags: { ...DEFAULT_FEATURE_FLAGS, crmMarketing: true, marketingEmailTemplates: true, marketingContentStudio: true }, isLoading: false }}
    >
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/app/short-rent/crm/templates']}>
          <TemplatesPage />
        </MemoryRouter>
      </QueryClientProvider>
    </FeatureFlagsContext.Provider>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  vi.mocked(ApiClient.delete).mockResolvedValue(undefined);
});

describe('templates page', () => {
  it('lists the ready-made e-mail templates under the heading of the mockup', async () => {
    view();
    expect(await screen.findByRole('heading', { level: 1, name: 'Modelli di e-mail' })).toBeVisible();
    expect(await screen.findByTestId('template-card-autumn')).toBeVisible();
    expect(screen.getByTestId('template-card-comeback-discount')).toBeVisible();
    expect(screen.queryByTestId('template-card-org-7')).toBeNull();
    expect(screen.getByText(/^Ti chiede: Sconto/)).toBeVisible();
  });

  it('starts a campaign from the chosen template and stays on the page when the wizard closes', async () => {
    view();
    fireEvent.click(await screen.findByTestId('template-use-comeback-discount'));
    expect(screen.getByTestId('campaign-wizard')).toHaveTextContent('Ti rivogliamo qui');
    fireEvent.click(screen.getByText('close-wizard'));
    expect(screen.queryByTestId('campaign-wizard')).toBeNull();
    expect(screen.getByTestId('template-gallery')).toBeVisible();
  });

  it('keeps creating, editing, duplicating and deleting the templates of the organization', async () => {
    view();
    fireEvent.click(await screen.findByTestId('template-tab-mine'));
    expect(await screen.findByTestId('template-card-org-7')).toBeVisible();
    expect(screen.getByTestId('template-create-manual')).toBeVisible();
    expect(screen.getByTestId('template-edit-org-7')).toBeVisible();
    expect(screen.getByTestId('template-duplicate-org-7')).toBeVisible();

    fireEvent.click(screen.getByTestId('template-create-manual'));
    expect(await screen.findByTestId('template-editor')).toBeVisible();
    fireEvent.keyDown(screen.getByTestId('template-editor'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByTestId('template-editor')).toBeNull());

    fireEvent.click(screen.getByTestId('template-delete-org-7'));
    fireEvent.click(await screen.findByRole('button', { name: 'Elimina' }));
    await waitFor(() => expect(ApiClient.delete).toHaveBeenCalledWith('/campaigns/studio/templates/7'));
  });

  it('hides the management of the templates from who cannot edit them', async () => {
    view(false);
    fireEvent.click(await screen.findByTestId('template-tab-mine'));
    expect(await screen.findByTestId('template-card-org-7')).toBeVisible();
    expect(screen.queryByTestId('template-create-manual')).toBeNull();
    expect(screen.queryByTestId('template-edit-org-7')).toBeNull();
    expect(screen.getByTestId('template-use-org-7')).toBeVisible();
  });
});
