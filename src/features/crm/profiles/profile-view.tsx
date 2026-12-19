import { type ReactNode } from 'react';
import { Baby, CalendarCheck, Clock, Coins, Heart, Languages, MapPin, Star, UserRound, UsersRound, Wallet, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { GuestMarketingCategories } from '@/components/campaigns/GuestMarketingCategories';
import { PAGE_COLUMNS, PAGE_COLUMN } from '@/components/layout/page-columns';
import { PlainSection, StatStrip, StatTile } from '@/components/shared/calm';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CrmChannelName } from '@/features/crm/lib/crm-channel';
import { formatDecimal, formatInstantDay, formatMoney } from '@/features/crm/lib/crm-format';
import { countryLabel, languageLabel } from '@/features/crm/lib/crm-labels';
import { PropertyNameWithThumb } from '@/features/properties/components/property-thumb';
import { useWorkspace } from '@/hooks/use-workspace';
import { cn } from '@/lib/utils';
import type { CrmGroupKind, CrmProfileDetail } from '@/types/crm.types';
import { ProfileContacts } from './profile-contacts';
import { PROFILE_SECTION_IDS, type PropertyPhotos } from './profile-model';
import { ProfileHistory } from './profile-history';
import { ProfileTags } from './profile-tags';

const MERGE_PATH = '/app/short-rent/crm/merge';

/** How a guest usually comes, with the key of the words of each (written out, so that the i18n test finds a missing translation). */
const GROUPS: ReadonlyArray<{ group: CrmGroupKind; labelKey: string; icon: LucideIcon }> = [
  { group: 'Single', labelKey: 'crm.detail.group.single', icon: UserRound },
  { group: 'Couple', labelKey: 'crm.detail.group.couple', icon: Heart },
  { group: 'Family', labelKey: 'crm.detail.group.family', icon: Baby },
  { group: 'Group', labelKey: 'crm.detail.group.group', icon: UsersRound },
];

export function ProfileSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-busy="true" className="min-w-0 space-y-6" data-testid="crm-profile-loading">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true" className="space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-8 w-2/3 max-w-sm motion-reduce:animate-none" />
          <Skeleton className="h-4 w-1/2 max-w-xs motion-reduce:animate-none" />
        </div>
        <Skeleton className="h-24 w-full motion-reduce:animate-none" />
        <Skeleton className="h-48 w-full motion-reduce:animate-none" />
      </div>
    </div>
  );
}

function BreakdownList({ label, rows }: { label: string; rows: Array<{ key: string; name: ReactNode; detail: string }> }) {
  return (
    <ul role="list" aria-label={label} className="divide-y text-sm">
      {rows.map((row) => (
        <li key={row.key} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 py-2">
          <span className="min-w-0 break-words font-medium">{row.name}</span>
          <span className="text-foreground/70">{row.detail}</span>
        </li>
      ))}
    </ul>
  );
}

function ProfileFigures({ profile, propertyPhotos, className }: { profile: CrmProfileDetail; propertyPhotos: PropertyPhotos; className?: string }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const { totals, reviews } = profile;
  const group = GROUPS.find((entry) => entry.group === totals.typicalGroup);

  return (
    <div className={cn(PAGE_COLUMN, className)} id={PROFILE_SECTION_IDS.figures}>
      <PlainSection className="rounded-xl border bg-card p-4" title={t('crm.detail.group.title')} data-testid="crm-group-section">
        {group ? (
          <p className="flex items-start gap-3 text-sm">
            <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-info-soft text-info-foreground">
              <group.icon className="size-5" />
            </span>
            <span className="min-w-0">
              {t(group.labelKey)}
              <span className="block text-foreground/70">
                {t('crm.detail.group.average', {
                  adults: formatDecimal(totals.averageAdults, language),
                  children: formatDecimal(totals.averageChildren, language),
                })}
              </span>
            </span>
          </p>
        ) : (
          <p className="text-sm text-foreground/70">{t('crm.detail.group.none')}</p>
        )}
      </PlainSection>

      <PlainSection className="rounded-xl border bg-card p-4" title={t('crm.detail.channels.title')} data-testid="crm-channels-section">
        {totals.byChannel.length === 0 ? (
          <p className="text-sm text-foreground/70">{t('crm.detail.channels.empty')}</p>
        ) : (
          <BreakdownList
            label={t('crm.detail.channels.title')}
            rows={totals.byChannel.map((entry) => ({
              key: entry.channel,
              name: <CrmChannelName channel={entry.channel} directOrigins={entry.directOrigins} />,
              detail: `${t('crm.detail.staysCount', { count: entry.stays })} · ${formatMoney(entry.spend, language)}`,
            }))}
          />
        )}
      </PlainSection>

      <PlainSection className="rounded-xl border bg-card p-4" title={t('crm.detail.properties.title')} data-testid="crm-properties-section">
        {totals.byProperty.length === 0 ? (
          <p className="text-sm text-foreground/70">{t('crm.detail.properties.empty')}</p>
        ) : (
          <BreakdownList
            label={t('crm.detail.properties.title')}
            rows={totals.byProperty.map((entry) => ({
              key: entry.propertyId,
              name: <PropertyNameWithThumb name={entry.propertyName} photoUrls={propertyPhotos.get(entry.propertyId)} />,
              detail: t('crm.detail.staysCount', { count: entry.stays }),
            }))}
          />
        )}
      </PlainSection>

      <PlainSection className="rounded-xl border bg-card p-4" title={t('crm.detail.reviews.title')} data-testid="crm-reviews-section">
        {reviews.count === 0 || reviews.averageRating === null ? (
          <p className="text-sm text-foreground/70">{t('crm.detail.reviews.empty')}</p>
        ) : (
          <div className="space-y-2 text-sm">
            <p className="flex items-center gap-1.5">
              <Star className="size-4 shrink-0 fill-warning text-warning" aria-hidden="true" />
              <span>
                {t('crm.detail.reviews.average', { rating: formatDecimal(reviews.averageRating, language) })}
                <span className="text-foreground/70"> · {t('crm.detail.reviews.count', { count: reviews.count })}</span>
              </span>
            </p>
            <ul role="list" aria-label={t('crm.detail.reviews.latest')} className="divide-y">
              {reviews.latest.map((review, index) => (
                <li key={`${review.publishedAt}-${index}`} className="flex flex-wrap items-baseline justify-between gap-x-4 py-1.5">
                  <span>{t('crm.detail.reviews.entry', { rating: review.rating })}</span>
                  <span className="text-foreground/70">{formatInstantDay(review.publishedAt, language) ?? ''}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </PlainSection>
    </div>
  );
}

/** The country and the language of the guest, under the name. */
export function ProfileFacts({ profile }: { profile: CrmProfileDetail }) {
  const { t, i18n } = useTranslation();
  const facts = [
    profile.country ? { key: 'country', icon: MapPin, text: countryLabel(profile.country, i18n.language) } : null,
    profile.language ? { key: 'language', icon: Languages, text: languageLabel(t, profile.language) } : null,
  ].filter((fact) => fact !== null);
  if (facts.length === 0) return null;
  return (
    <ul role="list" aria-label={t('crm.detail.facts')} className="flex flex-wrap gap-1.5" data-testid="crm-profile-facts">
      {facts.map((fact) => (
        <li key={fact.key} className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-sm">
          <fact.icon aria-hidden="true" className="size-4 shrink-0 text-foreground/70" />
          {fact.text}
        </li>
      ))}
    </ul>
  );
}

interface ProfileSectionsProps {
  profile: CrmProfileDetail;
  propertyPhotos: PropertyPhotos;
  canWrite: boolean;
  /** In the panel over the list the parts are in one column. */
  panel?: boolean;
}

/** The parts of a CRM profile under its head, the same on the page and in the panel over the list. */
export function ProfileSections({ profile, propertyPhotos, canWrite, panel = false }: ProfileSectionsProps) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const language = i18n.language;
  const { totals } = profile;

  return (
    <>
      {canWrite && profile.mergeProposalCount > 0 ? (
        <Alert
          variant="info"
          data-testid="crm-profile-merge-note"
          action={
            <Button asChild size="sm" variant="outline">
              <Link to={MERGE_PATH}>{t('crm.detail.mergeLink')}</Link>
            </Button>
          }
        >
          {t('crm.detail.mergeProposals', { count: profile.mergeProposalCount })}
        </Alert>
      ) : null}

      <StatStrip id={PROFILE_SECTION_IDS.summary} className="scroll-mt-4 rounded-xl border bg-card px-4 sm:px-6" label={t('crm.detail.totals.label')} pairsOnPhone>
        <StatTile icon={CalendarCheck} label={t('crm.detail.totals.stays')} value={totals.stays} />
        <StatTile icon={Wallet} label={t('crm.detail.totals.spend')} value={formatMoney(totals.spend, language)} />
        <StatTile icon={Coins} label={t('crm.detail.totals.averageSpend')} value={totals.stays > 0 ? formatMoney(totals.averageSpend, language) : '—'} />
        <StatTile
          icon={Clock}
          label={t('crm.detail.totals.advance')}
          value={totals.averageAdvanceDays === null ? '—' : t('crm.detail.totals.advanceDays', { count: Math.round(totals.averageAdvanceDays) })}
        />
      </StatStrip>

      <div className={panel ? 'space-y-6' : PAGE_COLUMNS}>
        <div className={cn(PAGE_COLUMN, 'scroll-mt-4')} id={PROFILE_SECTION_IDS.contacts}>
          <ProfileContacts profileId={profile.id} contacts={profile.contacts} primaryGuestId={profile.primaryGuestId} canWrite={canWrite} />
          {hasPermission('short-rent', 'marketing.manage') && <GuestMarketingCategories profileId={profile.id}/>}
          <ProfileTags profileId={profile.id} tags={profile.tags} canWrite={canWrite} />
        </div>
        <ProfileFigures profile={profile} propertyPhotos={propertyPhotos} className="scroll-mt-4" />
      </div>

      <div id={PROFILE_SECTION_IDS.history} className="scroll-mt-4">
        <ProfileHistory stays={profile.stays} truncated={profile.staysTruncated} propertyPhotos={propertyPhotos} />
      </div>
    </>
  );
}
