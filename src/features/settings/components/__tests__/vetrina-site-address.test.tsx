import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { toast } from 'sonner';
import { propertiesApi } from '@/api/properties.api';
import i18n from '@/i18n/config';
import { resolveBookingSite } from '@/lib/booking-link';
import type { Property } from '@/types';
import type { OrgBookingSite } from '../../domain/use-org-domain';
import { VetrinaPropertyRow } from '../vetrina-property-row';
import { VetrinaPreviewPanel } from '../vetrina-preview-panel';
import { VetrinaUrlCopy } from '../vetrina-url-copy';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), warning: vi.fn(), error: vi.fn() } }));
vi.mock('@/api/properties.api', () => ({ propertiesApi: { update: vi.fn() } }));
vi.mock('qrcode', () => ({ default: { toDataURL: vi.fn(async () => 'data:image/png;base64,QQ==') } }));

/**
 * The copy of an address of the booking site in the Vetrina (E27/F01/US02, NF-123): the icon of a home and the box of the address of the org. The address is the one of the site
 * only when the settings that tell it were read; while they are read nothing is copied, and when they were not (a failed read, or a caller who may not read them) what goes to the
 * clipboard is the address of CasaZen and the host is told so, never «URL copiato» alone.
 */
const APP = 'https://app.example.test';
const home = { id: '6f1c2b8e-3a4d-4e5f-8a9b-0c1d2e3f4a5b', name: 'Casa Mare', city: 'Roma', slug: 'casa-mare', maxGuests: 4, isActive: true, isPaused: false, complianceStatus: 'Active' } as unknown as Property;
const OWN_HOST = resolveBookingSite({
  orgSlug: 'villa-rossi',
  publicUrls: { pathUrl: `${APP}/book/villa-rossi`, subdomainUrl: null, customDomainUrl: 'https://www.agenzia.it' },
  appOrigin: APP,
});
const PLATFORM = resolveBookingSite({ orgSlug: 'villa-rossi', publicUrls: null, appOrigin: APP });

const bookingSite = (status: OrgBookingSite['status'], site: OrgBookingSite['site']): OrgBookingSite => ({ site, status, retry: vi.fn() });

function renderRow(props: Partial<ComponentProps<typeof VetrinaPropertyRow>> = {}) {
  const onSelect = vi.fn();
  const onLink = vi.fn();
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <VetrinaPropertyRow property={home} bookingSite={bookingSite('ready', OWN_HOST)} isSelected={false} onSelect={onSelect} onLink={onLink} {...props} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, onSelect, onLink };
}

describe('the copy of the address of the site', () => {
  let writeText: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    vi.clearAllMocks();
    writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    await i18n.changeLanguage('it');
  });

  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(navigator, 'clipboard');
  });

  it('opens the internal listing for paused properties instead of sharing unavailable links', () => {
    renderRow({ property: { ...home, isPaused: true }, canReadProperty: true });
    expect(screen.getByRole('link', { name: /Apri immobile.*Casa Mare/ })).toHaveAttribute('href', `/app/short-rent/properties/${home.id}`);
    expect(screen.queryByTestId('vetrina-property-copy-url')).not.toBeInTheDocument();
  });

  it.each([{ isPaused: true }, { isActive: false }])('prepares links and print sheets, not the preview, for %o', (state) => {
    const { onLink, onSelect } = renderRow({ property: { ...home, ...state }, canReadProperty: true });
    fireEvent.click(screen.getByRole('button', { name: /Link di prenotazione.*Casa Mare/ }));
    expect(onLink).toHaveBeenCalledWith(expect.objectContaining({ id: home.id }));
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.queryByTestId('vetrina-property-row')).not.toBeInTheDocument();
  });

  it('does not expose the internal listing or the links without property access', () => {
    renderRow({ property: { ...home, isPaused: true } });
    expect(screen.getByText('In pausa')).toBeVisible();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('switch')).toBeDisabled();
  });

  it('hides a home from the site and shows it again with the switch of its row', async () => {
    vi.mocked(propertiesApi.update).mockResolvedValue(home);
    const { unmount } = renderRow({ canPublish: true });
    const shown = screen.getByRole('switch', { name: /Casa Mare/ });
    expect(shown).toBeChecked();
    fireEvent.click(shown);
    await waitFor(() => expect(propertiesApi.update).toHaveBeenCalledWith(home.id, { publishedOnSite: false }));
    unmount();

    renderRow({ property: { ...home, publishedOnSite: false }, canPublish: true });
    expect(screen.getByTestId('property-publish-badge')).toHaveTextContent('Nascosta dal sito');
    const hidden = screen.getByRole('switch', { name: /Casa Mare/ });
    expect(hidden).not.toBeChecked();
    fireEvent.click(hidden);
    await waitFor(() => expect(propertiesApi.update).toHaveBeenLastCalledWith(home.id, { publishedOnSite: true }));
  });

  it.each([
    ['who may not change it', { canPublish: false }],
    ['a home that cannot be published', { canPublish: true, property: { ...home, isPaused: true } }],
  ])('keeps the switch off limits for %s', (_label, props) => {
    renderRow(props);
    expect(screen.getByRole('switch')).toBeDisabled();
  });

  it('preserves the selected house and exposes the active preview size to assistive technology', () => {
    const path = '/book/villa-rossi/property/casa-mare';
    render(<VetrinaPreviewPanel bookingSitePath={path} publicUrl={`https://www.agenzia.it${path}`} />);
    const mobile = screen.getByRole('button', { name: 'Anteprima mobile' });
    const desktop = screen.getByRole('button', { name: 'Anteprima desktop' });
    fireEvent.click(mobile);
    expect(mobile).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('vetrina-mobile-frame').querySelector('iframe')).toHaveAttribute('src', path);
    fireEvent.click(desktop);
    expect(desktop).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByTestId('vetrina-mobile-frame')).toBeNull();
    expect(screen.getByTitle('Anteprima sito prenotazioni')).toHaveAttribute('src', path);
  });

  it.each([
    ['ready', OWN_HOST, 'https://www.agenzia.it/property/casa-mare', 'success', 'URL copiato negli appunti'],
    ['failed', PLATFORM, `${APP}/book/villa-rossi/property/casa-mare`, 'warning', "URL copiato, ma è l'indirizzo di CasaZen: non riusciamo a leggere quello del tuo sito."],
    ['restricted', PLATFORM, `${APP}/book/villa-rossi/property/casa-mare`, 'warning', "URL copiato, ma è l'indirizzo di CasaZen: quello del tuo sito lo vede solo chi amministra l'account."],
  ] as const)('VetrinaPropertyRow_CopyIconWithTheSettings_%s_SaysWhatWasCopied', async (status, site, copied, toastKind, text) => {
    const { onSelect } = renderRow({ bookingSite: bookingSite(status, site) });

    const row = screen.getByTestId('vetrina-property-row');
    const button = screen.getByTestId('vetrina-property-copy-url');
    expect(row).not.toContainElement(button);
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);

    await waitFor(() => expect(toast[toastKind]).toHaveBeenCalledWith(text));
    expect(writeText).toHaveBeenCalledWith(copied);
    expect(onSelect).not.toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledTimes(toastKind === 'success' ? 1 : 0);
    expect(toast.warning).toHaveBeenCalledTimes(toastKind === 'warning' ? 1 : 0);
  });

  it('VetrinaPropertyRow_CopyIconWhileTheSettingsAreRead_CopiesNothing', () => {
    renderRow({ bookingSite: bookingSite('loading', PLATFORM) });

    const button = screen.getByTestId('vetrina-property-copy-url');
    expect(button).toBeDisabled();
    fireEvent.click(button);

    expect(writeText).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
    expect(toast.warning).not.toHaveBeenCalled();
  });

  it.each([
    ['loading', "Leggiamo l'indirizzo del tuo sito…"],
    ['failed', "Non riusciamo a leggere l'indirizzo del tuo sito: questo è l'indirizzo di CasaZen."],
    ['restricted', "Questo è l'indirizzo di CasaZen: quello del tuo sito lo vede solo chi amministra l'account."],
  ] as const)('VetrinaUrlCopy_AddressOfTheOrgWithTheSettings_%s_SaysWhichAddressItIs', (status, note) => {
    render(<VetrinaUrlCopy url={`${APP}/book/villa-rossi`} status={status} />);

    expect(screen.getByTestId('vetrina-url-status')).toHaveTextContent(note);
    expect(screen.getByTestId('vetrina-public-url')).toHaveValue(`${APP}/book/villa-rossi`);
    if (status === 'loading') expect(screen.getByTestId('vetrina-url-copy-button')).toBeDisabled();
    else expect(screen.getByTestId('vetrina-url-copy-button')).toBeEnabled();
  });

  it('VetrinaUrlCopy_AddressOfTheSite_HasNoNoteAndIsCopiedAsTheAddressOfTheSite', async () => {
    render(<VetrinaUrlCopy url="https://www.agenzia.it/" status="ready" />);

    expect(screen.queryByTestId('vetrina-url-status')).toBeNull();
    fireEvent.click(screen.getByTestId('vetrina-url-copy-button'));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('URL copiato negli appunti'));
    expect(writeText).toHaveBeenCalledWith('https://www.agenzia.it/');
  });

  it('VetrinaUrlCopy_AddressOfCasaZen_IsToldInEnglishToo', async () => {
    await i18n.changeLanguage('en');
    render(<VetrinaUrlCopy url={`${APP}/book/villa-rossi`} status="failed" />);

    expect(screen.getByTestId('vetrina-url-status')).toHaveTextContent("We can't read the address of your site: this is the CasaZen address.");
    fireEvent.click(screen.getByTestId('vetrina-url-copy-button'));

    await waitFor(() => expect(toast.warning).toHaveBeenCalledWith("URL copied, but it's the CasaZen address: we can't read the address of your site."));
  });
});
