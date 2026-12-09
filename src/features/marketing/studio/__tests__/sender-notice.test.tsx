import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContextBootstrapDto } from '@/api/contexts';
import { ApiClient } from '@/api/client';
import type { MarketingSender, RenderedEmail } from '@/api/marketing-studio.api';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import i18n from '@/i18n/config';
import { EmailRenderPreview } from '../email-render-preview';
import { SenderNotice } from '../sender-notice';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));

const complete: MarketingSender = {
  fromName: 'Casa Rossi',
  signedBy: 'Casa Rossi',
  legalNameSet: true,
  registeredOfficeSet: true,
  contactSet: true,
  replyTo: 'titolare@rossi-host.it',
  complete: true,
};

function workspace(roleKey: string): WorkspaceContextValue {
  return {
    contexts: [{ contextKey: 'short-rent', roleKey } as ContextBootstrapDto],
    activeContext: 'short-rent',
    isReady: true,
    setActiveContext: vi.fn(),
    hasPermission: vi.fn().mockReturnValue(true),
    getDefaultRoute: vi.fn(),
  };
}

function view(sender: MarketingSender | Error, roleKey?: string) {
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path !== '/campaigns/studio/sender') throw new Error(path);
    if (sender instanceof Error) throw sender;
    return sender;
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const notice = <SenderNotice />;
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{roleKey ? <WorkspaceContext.Provider value={workspace(roleKey)}>{notice}</WorkspaceContext.Provider> : notice}</MemoryRouter>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
});

describe('SenderNotice', () => {
  it('aCompleteSender_SaysOnlyWhereTheRepliesGo', async () => {
    view(complete, 'property_owner');

    expect(await screen.findByTestId('marketing-sender-reply')).toHaveTextContent('Le risposte arrivano a titolare@rossi-host.it');
    expect(screen.queryByTestId('marketing-sender-incomplete')).not.toBeInTheDocument();
  });

  it('anIncompleteSender_ListsWhatIsMissing_AndTheOwnerGetsTheWayToTheSettings', async () => {
    view({ ...complete, legalNameSet: false, registeredOfficeSet: false, complete: false }, 'property_owner');

    const warning = await screen.findByTestId('marketing-sender-incomplete');
    expect(warning).toHaveTextContent("Per ora in fondo all'e-mail il mittente è «Casa Rossi»");
    expect(warning).toHaveTextContent('la ragione sociale');
    expect(warning).toHaveTextContent('la sede legale');
    expect(warning).not.toHaveTextContent('un contatto');
    expect(screen.getByTestId('marketing-sender-settings')).toHaveAttribute('href', '/app/short-rent/settings/organization');
    expect(warning).not.toHaveTextContent("Chiedi a un amministratore");
  });

  it('namesTheSenderTheFooterPrints_NotTheDisplayNameOfTheInbox', async () => {
    view({ ...complete, fromName: 'Casa Sole', signedBy: 'Rossi S.r.l. (Casa Sole)', contactSet: false, complete: false }, 'property_owner');

    const warning = await screen.findByTestId('marketing-sender-incomplete');
    expect(warning).toHaveTextContent('«Rossi S.r.l. (Casa Sole)»');
    expect(warning).toHaveTextContent("un contatto: l'email di contatto");
    expect(warning).not.toHaveTextContent('telefono');
  });

  it('aMemberWhoCannotOpenTheSettings_IsToldToAskAnAdministrator', async () => {
    view({ ...complete, contactSet: false, replyTo: null, complete: false }, 'collaborator');

    const warning = await screen.findByTestId('marketing-sender-incomplete');
    expect(warning).toHaveTextContent("Chiedi a un amministratore dell'organizzazione");
    expect(screen.queryByTestId('marketing-sender-settings')).not.toBeInTheDocument();
    expect(screen.getByTestId('marketing-sender-reply')).toHaveTextContent('Nessun indirizzo per le risposte');
  });

  it('anOlderServerWithoutTheEndpoint_ShowsNothing', async () => {
    view(new Error('404'));

    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByTestId('marketing-sender')).not.toBeInTheDocument();
  });
});

describe('EmailRenderPreview', () => {
  const rendered: RenderedEmail = { subject: 'Vendemmia', preheader: 'Tre notti', html: '<p>Ciao</p>' };

  it('showsTheSenderNameTheEmailWillCarry_ElseTheOneItIsGiven', () => {
    const { rerender } = render(<EmailRenderPreview rendered={{ ...rendered, fromName: 'Casa Rossi' }} senderName="Villa Sofia" device="desktop" />);
    expect(screen.getByTestId('email-sender-name')).toHaveTextContent('Casa Rossi');

    rerender(<EmailRenderPreview rendered={rendered} senderName="Villa Sofia" device="desktop" />);
    expect(screen.getByTestId('email-sender-name')).toHaveTextContent('Villa Sofia');
  });
});
