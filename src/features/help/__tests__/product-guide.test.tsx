import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_FEATURE_FLAGS, type FeatureFlags } from '@/config/feature-flags';
import { FeatureFlagsContext } from '@/contexts/feature-flags-context';
import i18n from '@/i18n/config';
import { MemoryRouter } from 'react-router-dom';
import { ProductGuidePage } from '../product-guide-page';

beforeEach(async () => { await i18n.changeLanguage('it'); });
afterEach(cleanup);

describe('Product guide', () => {
  it('searches instructions as well as titles and restores topics when cleared', () => {
    render(<MemoryRouter initialEntries={['/app/short-rent/help']}><ProductGuidePage /></MemoryRouter>);
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(12);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '  WSKEY-no-match  ' } });
    expect(screen.getByRole('status')).toHaveTextContent('Nessun argomento trovato');
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ricevuta del portale' } });
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(2);
    expect(screen.getByRole('link', { name: /^Rendicontazione proprietari/ })).toHaveAttribute('href', '/app/short-rent/help#guide-owner-settlement');
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'ricevuta del portale Alloggiati' } });
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1);
    expect(screen.getByRole('heading', { name: 'Alloggiati e adempimenti' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Alloggiati e adempimenti' })).toHaveAttribute('href', '/app/short-rent/help#guide-compliance');
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: '' } });
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(12);
  });

  it('offers the full static manual right under the search, in a new tab', () => {
    render(<MemoryRouter initialEntries={['/app/short-rent/help']}><ProductGuidePage /></MemoryRouter>);
    const manual = screen.getByRole('link', { name: /Apri il manuale completo/ });
    expect(manual).toHaveAttribute('href', '/guida/');
    expect(manual).toHaveAttribute('target', '_blank');
    expect(manual).toHaveAttribute('rel', expect.stringContaining('noopener'));
    const search = screen.getByRole('searchbox');
    expect(search.compareDocumentPosition(manual) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(manual.compareDocumentPosition(screen.getAllByRole('heading', { level: 2 })[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('changes the content and search labels with the app language', async () => {
    render(<MemoryRouter initialEntries={['/app/short-rent/help']}><ProductGuidePage /></MemoryRouter>);
    await act(() => i18n.changeLanguage('en'));
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('CasaZen guide');
    expect(screen.getByRole('searchbox', { name: 'Search the guide' })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(12);
    fireEvent.click(screen.getByRole('link', { name: /Alloggiati/ }));
    expect(screen.getByText(/As a rule CasaZen prepares the information/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2 })).toHaveFocus();
    fireEvent.click(screen.getByRole('link', { name: 'Back to topics' }));
    expect(screen.getByRole('link', { name: /Alloggiati/ })).toHaveFocus();
  });

  it.each<[string, Partial<FeatureFlags>, number]>([
    ['nothing with the sites off', { agentEngine: true, agentSpidAccess: true }, 0],
    ['only the sites', { agentEngine: true, agentBrowser: true }, 1],
    ['also SPID', { agentEngine: true, agentBrowser: true, agentSpidAccess: true }, 2],
  ])('says of the connected sites %s', (_, flags, count) => {
    render(
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false }}>
        <MemoryRouter initialEntries={['/app/short-rent/help']}><ProductGuidePage /></MemoryRouter>
      </FeatureFlagsContext.Provider>,
    );
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(13 + count);
    expect(screen.queryAllByRole('link', { name: /Siti collegati|SPID/ })).toHaveLength(count);
  });

  it.each<[string, Partial<FeatureFlags>]>([
    ['shown', { agentEngine: true, agentMcp: true }],
    ['hidden', { agentEngine: true }],
  ])('keeps the topic of the assistants %s with their flag', (state, flags) => {
    render(
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false }}>
        <MemoryRouter initialEntries={['/app/short-rent/help']}><ProductGuidePage /></MemoryRouter>
      </FeatureFlagsContext.Provider>,
    );
    expect(screen.queryAllByRole('link', { name: 'Collega un assistente' })).toHaveLength(state === 'shown' ? 1 : 0);
  });

  it('tells what the agents do and what they do not, only where they are on', () => {
    const guide = (flags: Partial<FeatureFlags>) => (
      <FeatureFlagsContext.Provider value={{ flags: { ...DEFAULT_FEATURE_FLAGS, ...flags }, isLoading: false }}>
        <MemoryRouter initialEntries={['/app/short-rent/help#guide-agents']}><ProductGuidePage /></MemoryRouter>
      </FeatureFlagsContext.Provider>
    );
    render(guide({ agentEngine: true }));
    expect(screen.getByRole('heading', { level: 2, name: 'Agenti AI' })).toHaveFocus();
    expect(screen.getByText(/gli agenti non pagano, paghi tu dalla pagina del pagamento\. Non rimborsano nessuno senza il tuo sì/)).toBeInTheDocument();
    cleanup();
    render(guide({}));
    expect(screen.queryByRole('heading', { name: 'Agenti AI' })).toBeNull();
  });
});
