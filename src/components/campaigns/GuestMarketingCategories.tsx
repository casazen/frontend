import { useId, useState } from 'react';
import { Baby, Briefcase, Check, Heart, PawPrint, RotateCcw, Save, User, UserPen, UsersRound, Wand2, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PlainSection } from '@/components/shared/calm';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getHttpStatus } from '@/lib/api-errors';
import { cn } from '@/lib/utils';
import { useGuestCategories, useSaveGuestCategories } from '@/queries/campaigns';
import type { GuestMarketingCategoriesDto as Categories } from '@/types/campaign.types';
import { GuestCategoryFacts } from './GuestCategoryFacts';
import { GuestInterestsEditor } from './GuestInterestsEditor';
import { MarketingError } from './MarketingInputs';

const TRIP_KINDS: ReadonlyArray<{ id: string; icon: LucideIcon; labelKey: string }> = [
  { id: 'single', icon: User, labelKey: 'marketingHub.guestCategories.trip.single' },
  { id: 'family', icon: Baby, labelKey: 'marketingStudio.category.family' },
  { id: 'couple', icon: Heart, labelKey: 'marketingStudio.category.couple' },
  { id: 'group', icon: UsersRound, labelKey: 'marketingStudio.category.group' },
  { id: 'business', icon: Briefcase, labelKey: 'marketingStudio.category.business' },
  { id: 'withPets', icon: PawPrint, labelKey: 'marketingStudio.category.withPets' },
];

const sameList = (a: readonly string[] | null, b: readonly string[] | null) =>
  a === null || b === null ? a === b : a.length === b.length && a.every((item) => b.includes(item));

// The editor starts again from the server only when what the host can change there changed (after a save, or someone
// else's): a refetch on focus or new AI proposals keep the changes not saved yet.
const editableKey = (profileId: string, c: Categories) =>
  JSON.stringify([profileId, c.interests, c.dismissedInterests, c.tripTypeOverride]);

export function GuestMarketingCategories({ profileId }: { profileId: string }) {
  const { t } = useTranslation();
  const query = useGuestCategories(profileId);
  // A guest merged into another meanwhile, or no longer within the user's houses, is not found (404): the card stays out rather than show an error.
  if (getHttpStatus(query.error) === 404) return null;
  return (
    <PlainSection className="rounded-xl border bg-card p-4" title={t('marketingStudio.categories')} data-testid="guest-marketing-categories">
      <p className="text-sm text-foreground/70">{t('marketingHub.guestCategories.description')}</p>
      <MarketingError error={query.error} />
      {query.isPending ? <Skeleton className="h-48 w-full rounded-xl" /> : null}
      {query.data ? <CategoriesEditor key={editableKey(profileId, query.data)} profileId={profileId} categories={query.data} /> : null}
    </PlainSection>
  );
}

function CategoriesEditor({ categories: c, profileId }: { categories: Categories; profileId: string }) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const tripTitleId = useId();
  const [interests, setInterests] = useState<string[]>(c.interests);
  const [dismissed, setDismissed] = useState<string[]>(c.dismissedInterests);
  const [trip, setTrip] = useState<string[] | null>(c.tripTypeOverride);
  const save = useSaveGuestCategories(profileId);

  // The server answers the chosen type in place of the computed one, so after «use the computed type» that one is known only once saved.
  const computedKnown = c.tripTypeOverride === null;
  const shownTrip = trip ?? (computedKnown ? c.tripType : []);
  const dirty = !sameList(interests, c.interests) || !sameList(dismissed, c.dismissedInterests) || !sameList(trip, c.tripTypeOverride);

  const toggleTrip = (kind: string) =>
    setTrip(shownTrip.includes(kind) ? shownTrip.filter((item) => item !== kind) : [...shownTrip, kind]);

  return (
    <div className="space-y-5">
      <GuestCategoryFacts categories={c} />

      <section aria-labelledby={tripTitleId} className="space-y-2">
        <h3 id={tripTitleId} className="font-semibold">
          {t('marketingStudio.trip')}
        </h3>
        <div role="group" aria-labelledby={tripTitleId} className="flex flex-wrap gap-2" data-testid="guest-trip-types">
          {TRIP_KINDS.map((kind) => {
            const on = shownTrip.includes(kind.id);
            return (
              <button
                key={kind.id}
                type="button"
                aria-pressed={on}
                onClick={() => toggleTrip(kind.id)}
                data-testid={`guest-trip-${kind.id}`}
                className={cn(
                  'inline-flex min-h-10 items-center gap-2 rounded-full px-3.5 text-sm font-medium ring-1 ring-inset transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 pointer-coarse:min-h-11',
                  on ? 'bg-primary text-primary-foreground ring-primary' : 'bg-card ring-border hover:bg-muted',
                )}
              >
                <kind.icon aria-hidden="true" className="size-4 shrink-0" />
                {t(kind.labelKey)}
                {on ? <Check aria-hidden="true" className="size-4 shrink-0" /> : null}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-foreground/70">
          {trip === null ? (
            <span className="inline-flex items-center gap-1.5" data-testid="guest-trip-source">
              <Wand2 aria-hidden="true" className="size-4 shrink-0" />
              {computedKnown ? t('marketingHub.guestCategories.trip.computed') : t('marketingHub.guestCategories.trip.afterSave')}
            </span>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5" data-testid="guest-trip-source">
                <UserPen aria-hidden="true" className="size-4 shrink-0" />
                {t('marketingHub.guestCategories.trip.manual')}
              </span>
              <Button type="button" size="sm" variant="ghost" onClick={() => setTrip(null)} data-testid="guest-trip-computed">
                <RotateCcw aria-hidden="true" className="size-4" />
                {t('marketingHub.guestCategories.trip.useComputed')}
              </Button>
            </>
          )}
        </div>
      </section>

      <GuestInterestsEditor
        profileId={profileId}
        interests={interests}
        dismissed={dismissed}
        storedSuggestions={c.suggestedInterests}
        aiEnabled={flags.marketingGuestInterestAi === true}
        onInterestsChange={setInterests}
        onDismissedChange={setDismissed}
      />

      <MarketingError error={save.error} />
      <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4">
        {dirty ? <p className="text-sm text-foreground/70">{t('marketingHub.guestCategories.unsaved')}</p> : null}
        <Button
          type="button"
          loading={save.isPending}
          disabled={!dirty}
          onClick={() => save.mutate({ interests, dismissedInterests: dismissed, tripType: trip })}
          data-testid="guest-categories-save"
        >
          <Save aria-hidden="true" className="size-4" />
          {t('marketingHub.guestCategories.save')}
        </Button>
      </div>
    </div>
  );
}
