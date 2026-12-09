import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { AxiosError, type AxiosResponse } from 'axios';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiClient } from '@/api/client';
import i18n from '@/i18n/config';
import type { GuestInterestSuggestion, GuestMarketingCategoriesDto } from '@/types/campaign.types';
import { GuestMarketingCategories } from '../GuestMarketingCategories';

vi.mock('@/api/client', () => ({ ApiClient: { get: vi.fn(), post: vi.fn(), put: vi.fn() } }));
vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: { marketingGuestInterestAi: true } }) }));

const PATH = '/marketing/guests/profile-1/categories';

const base: GuestMarketingCategoriesDto = {
  tripType: ['couple'],
  tripTypeOverride: null,
  loyalty: 'loyal',
  spend: 1240,
  spendBand: 'upper',
  dismissedInterests: [],
  daysSinceLastStay: 12,
  period: ['summer'],
  channels: ['Direct'],
  averageStayNights: 3.5,
  averageLeadDays: 20,
  interests: ['beach'],
  suggestedInterests: [],
};

let categories: GuestMarketingCategoriesDto;

function view(node: ReactNode, client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })) {
  return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>);
}

function answer(result: GuestInterestSuggestion) {
  vi.mocked(ApiClient.post).mockImplementation(async (path: string) => {
    if (path === `${PATH}/suggest`) return result;
    throw new Error(path);
  });
}

beforeEach(async () => {
  vi.resetAllMocks();
  await i18n.changeLanguage('it');
  categories = base;
  vi.mocked(ApiClient.get).mockImplementation(async (path: string) => {
    if (path === PATH) return categories;
    throw new Error(path);
  });
  vi.mocked(ApiClient.put).mockResolvedValue(undefined);
});

describe('guest marketing categories', () => {
  it('shows each fact as a tile, with the booking channel by name and the categories in plain words', async () => {
    view(<GuestMarketingCategories profileId="profile-1" />);

    const facts = await screen.findByTestId('guest-category-facts');
    expect(within(facts).getByTestId('guest-fact-stage')).toHaveTextContent('Fedele');
    expect(within(facts).getByTestId('guest-fact-season')).toHaveTextContent('Estate');
    expect(within(facts).getByTestId('guest-fact-spend')).toHaveTextContent('Alta');
    expect(within(facts).getByTestId('guest-fact-channel')).toHaveTextContent('Sito diretto');
    expect(within(facts).getByTestId('guest-fact-channel')).not.toHaveTextContent('Direct');
    expect(within(facts).getByTestId('guest-fact-lastStay')).toHaveTextContent('12 giorni fa');
    expect(within(facts).getByTestId('guest-fact-stayLength')).toHaveTextContent('3,5 notti');
    expect(within(facts).getByTestId('guest-fact-leadTime')).toHaveTextContent('20 giorni');
    expect(screen.getByTestId('guest-trip-couple')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('guest-trip-source')).toHaveTextContent('Calcolato dai soggiorni');
  });

  it('names a guest with no stay and none to come in plain words, in both languages', async () => {
    categories = { ...base, loyalty: 'noStay', spend: 0, spendBand: null, daysSinceLastStay: null, period: [], channels: [] };
    view(<GuestMarketingCategories profileId="profile-1" />);

    expect(await screen.findByTestId('guest-fact-stage')).toHaveTextContent('Non ha ancora soggiornato');
    expect(screen.getByTestId('guest-fact-stage')).not.toHaveTextContent('Non riconosciuto');
    expect(i18n.getFixedT('en')('marketingStudio.category.noStay')).toBe('No stay yet');
  });

  it('shows nothing when the server no longer finds the guest (merged meanwhile or out of reach), and the error of any other failure', async () => {
    const failing = (status: number) =>
      new AxiosError('failed', AxiosError.ERR_BAD_REQUEST, undefined, undefined, { status, data: {}, statusText: '', headers: {}, config: {} } as unknown as AxiosResponse);
    vi.mocked(ApiClient.get).mockRejectedValue(failing(404));
    const hidden = view(<GuestMarketingCategories profileId="profile-1" />);
    await waitFor(() => expect(ApiClient.get).toHaveBeenCalledWith(PATH));
    await waitFor(() => expect(screen.queryByTestId('guest-marketing-categories')).not.toBeInTheDocument());
    hidden.unmount();

    vi.mocked(ApiClient.get).mockRejectedValue(failing(500));
    view(<GuestMarketingCategories profileId="profile-1" />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByTestId('guest-marketing-categories')).toBeInTheDocument();
  });

  it('names a category it does not know with a neutral word instead of its code', async () => {
    categories = { ...base, loyalty: 'mystery', period: ['monsoon'], spendBand: null, channels: [], daysSinceLastStay: null };
    view(<GuestMarketingCategories profileId="profile-1" />);

    expect(await screen.findByTestId('guest-fact-stage')).toHaveTextContent('Non riconosciuto');
    expect(screen.getByTestId('guest-fact-season')).toHaveTextContent('Non riconosciuto');
    expect(screen.getByTestId('guest-fact-season')).not.toHaveTextContent('monsoon');
    expect(screen.getByTestId('guest-fact-channel')).toHaveTextContent('Nessun dato');
  });

  it('changes the trip type and the interests with chips and saves the same body as before', async () => {
    view(<GuestMarketingCategories profileId="profile-1" />);

    fireEvent.click(await screen.findByTestId('guest-trip-family'));
    expect(screen.getByTestId('guest-trip-family')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('guest-trip-source')).toHaveTextContent('Scelto da te');

    fireEvent.click(screen.getByRole('button', { name: 'Togli Mare e spiaggia' }));
    fireEvent.click(screen.getByTestId('guest-interest-add-wellness'));
    fireEvent.change(screen.getByLabelText('Un altro interesse'), { target: { value: 'montagna' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aggiungi' }));
    fireEvent.change(screen.getByLabelText('Un altro interesse'), { target: { value: 'Vela' } });
    fireEvent.click(screen.getByRole('button', { name: 'Aggiungi' }));

    const chips = screen.getByTestId('guest-interests');
    expect(within(chips).getByText('Benessere e terme')).toBeVisible();
    expect(within(chips).getByText('Montagna')).toBeVisible();
    expect(within(chips).getByText('Vela')).toBeVisible();

    fireEvent.click(screen.getByTestId('guest-categories-save'));
    await waitFor(() =>
      expect(ApiClient.put).toHaveBeenCalledWith(PATH, {
        interests: ['wellness', 'mountain', 'Vela'],
        dismissedInterests: [],
        tripType: ['couple', 'family'],
      }),
    );
  });

  it('goes back to the computed trip type', async () => {
    categories = { ...base, tripType: ['business'], tripTypeOverride: ['business'] };
    view(<GuestMarketingCategories profileId="profile-1" />);

    fireEvent.click(await screen.findByTestId('guest-trip-computed'));
    expect(screen.getByTestId('guest-trip-source')).toHaveTextContent('Il tipo calcolato dai soggiorni torna quando salvi.');
    fireEvent.click(screen.getByTestId('guest-categories-save'));
    await waitFor(() => expect(ApiClient.put).toHaveBeenCalledWith(PATH, expect.objectContaining({ tripType: null })));
  });

  it('marks the counts of the groups old after a save, since the interests are tags of the group rules, and leaves the list alone', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    const preview = ['segments', 'g1', 'preview', null];
    const conditionPreview = ['segments', 'preview-condition', { groups: [] }, null];
    client.setQueryData(['segments'], []);
    client.setQueryData(preview, { count: 3 });
    client.setQueryData(conditionPreview, { count: 3 });
    view(<GuestMarketingCategories profileId="profile-1" />, client);

    fireEvent.click(await screen.findByTestId('guest-trip-family'));
    fireEvent.click(screen.getByTestId('guest-categories-save'));

    await waitFor(() => expect(client.getQueryState(preview)?.isInvalidated).toBe(true));
    expect(client.getQueryState(conditionPreview)?.isInvalidated).toBe(true);
    expect(client.getQueryState(['segments'])?.isInvalidated).toBe(false);
  });

  it('says what the AI is doing and adds or dismisses the interests it suggests', async () => {
    let resolve: (value: GuestInterestSuggestion) => void = () => undefined;
    vi.mocked(ApiClient.post).mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done as (value: GuestInterestSuggestion) => void;
        }),
    );
    view(<GuestMarketingCategories profileId="profile-1" />);

    expect(await screen.findByText(/solo quante volte i testi parlano di certi argomenti, mai i testi/)).toBeVisible();
    fireEvent.click(screen.getByTestId('guest-interests-suggest'));
    expect(await screen.findByText('Sto leggendo recensioni, messaggi e richieste…')).toBeVisible();
    expect(ApiClient.post).toHaveBeenCalledWith(`${PATH}/suggest`, {});

    resolve({ suggestedInterests: ['mountain', 'art'], textsRead: 3, outcome: 'suggested' });
    const list = await screen.findByTestId('guest-interest-suggestions');
    fireEvent.click(within(list).getByRole('button', { name: 'Aggiungi Montagna' }));
    fireEvent.click(within(list).getByRole('button', { name: 'Scarta Arte' }));
    expect(await screen.findByText('Non ci sono altri interessi da proporre.')).toBeVisible();

    fireEvent.click(screen.getByTestId('guest-categories-save'));
    await waitFor(() =>
      expect(ApiClient.put).toHaveBeenCalledWith(PATH, { interests: ['beach', 'mountain'], dismissedInterests: ['art'], tripType: null }),
    );
  });

  it('keeps the changes not saved yet and the answer of the AI when the card is read again in the background', async () => {
    answer({ suggestedInterests: [], textsRead: 2, outcome: 'noneJustified' });
    const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
    view(<GuestMarketingCategories profileId="profile-1" />, client);

    fireEvent.click(await screen.findByTestId('guest-interest-add-art'));
    fireEvent.click(screen.getByTestId('guest-interests-suggest'));
    expect(await screen.findByTestId('guest-interests-outcome-noneJustified')).toBeVisible();

    categories = { ...base, averageLeadDays: 21 };
    await client.refetchQueries({ queryKey: ['marketing-categories', 'profile-1'] });

    await waitFor(() => expect(screen.getByTestId('guest-fact-leadTime')).toHaveTextContent('21 giorni'));
    expect(within(screen.getByTestId('guest-interests')).getByText('Arte')).toBeVisible();
    expect(screen.getByTestId('guest-interests-outcome-noneJustified')).toBeVisible();
    expect(screen.getByTestId('guest-categories-save')).toBeEnabled();
  });

  it('starts again from the server after a save', async () => {
    view(<GuestMarketingCategories profileId="profile-1" />);
    fireEvent.click(await screen.findByTestId('guest-interest-add-art'));
    categories = { ...base, interests: ['beach', 'art'] };
    fireEvent.click(screen.getByTestId('guest-categories-save'));

    await waitFor(() => expect(screen.getByTestId('guest-categories-save')).toBeDisabled());
    expect(screen.queryByText('Hai modifiche non salvate.')).toBeNull();
    expect(within(screen.getByTestId('guest-interests')).getByText('Arte')).toBeVisible();
  });

  it('shows the total spent when there are too few guests to compare it', async () => {
    categories = { ...base, spendBand: null, spend: 480 };
    view(<GuestMarketingCategories profileId="profile-1" />);

    const spend = await screen.findByTestId('guest-fact-spend');
    expect(spend).toHaveTextContent('480');
    expect(spend).not.toHaveTextContent('Nessun dato');
  });

  it.each([
    ['noTexts', 0, 'Questo ospite non ha ancora lasciato recensioni, messaggi o richieste'],
    ['noSignals', 4, 'Ho letto 4 testi di questo ospite ma non parlano di interessi riconoscibili'],
    ['noneJustified', 2, 'Gli indizi trovati non bastano per proporre un interesse con sicurezza.'],
    ['alreadyKnown', 3, 'Gli interessi che emergono dai testi di questo ospite sono già tra i suoi o li hai scartati tu.'],
  ] as const)('always explains an empty answer of the AI (%s)', async (outcome, textsRead, text) => {
    answer({ suggestedInterests: [], textsRead, outcome });
    view(<GuestMarketingCategories profileId="profile-1" />);

    fireEvent.click(await screen.findByTestId('guest-interests-suggest'));
    expect(await screen.findByTestId(`guest-interests-outcome-${outcome}`)).toHaveTextContent(text);
  });
});
