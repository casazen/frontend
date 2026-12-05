import type { ReactNode } from 'react';
import { CalendarCheck, CalendarClock, CalendarRange, Moon, MousePointerClick, Wallet, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { CalmTone } from '@/components/shared/calm/calm-tone';
import { CrmChannelName } from '@/features/crm/lib/crm-channel';
import { formatDecimal, formatMoney } from '@/features/crm/lib/crm-format';
import { ToneTile } from '@/features/marketing/tone-tile';
import type { GuestMarketingCategoriesDto } from '@/types/campaign.types';
import { DEFAULT_STAGE_LOOK, SEASON_ICONS, STAGE_LOOKS, categoryLabel } from './guest-category-labels';

interface Fact {
  id: string;
  icon: LucideIcon;
  tone: CalmTone;
  label: string;
  value: ReactNode;
}

export function GuestCategoryFacts({ categories: c }: { categories: GuestMarketingCategoriesDto }) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const noData = <span className="font-normal text-foreground/70">{t('marketingHub.guestCategories.noData')}</span>;
  const label = (key: string) => categoryLabel(t, i18n, key);
  const stage = Object.hasOwn(STAGE_LOOKS, c.loyalty) ? STAGE_LOOKS[c.loyalty] : DEFAULT_STAGE_LOOK;
  const firstSeason = c.period.find((season) => Object.hasOwn(SEASON_ICONS, season));

  const facts: Fact[] = [
    { id: 'stage', icon: stage.icon, tone: stage.tone, label: t('marketingHub.guestCategories.facts.stage'), value: label(c.loyalty) },
    {
      id: 'season',
      icon: firstSeason ? SEASON_ICONS[firstSeason] : CalendarRange,
      tone: 'info',
      label: t('marketingHub.guestCategories.facts.season'),
      value:
        c.period.length === 0 ? (
          noData
        ) : (
          <span className="flex flex-wrap gap-x-3 gap-y-1">
            {c.period.map((season) => {
              const Icon = Object.hasOwn(SEASON_ICONS, season) ? SEASON_ICONS[season] : CalendarRange;
              return (
                <span key={season} className="inline-flex items-center gap-1">
                  <Icon aria-hidden="true" className="size-4 text-foreground/70" />
                  {label(season)}
                </span>
              );
            })}
          </span>
        ),
    },
    {
      id: 'spend',
      icon: Wallet,
      tone: 'success',
      label: t('marketingHub.guestCategories.facts.spend'),
      value: c.spendBand ? (
        <>
          {label(c.spendBand)}
          {c.spend > 0 ? (
            <span className="block text-xs font-normal text-foreground/70">
              {t('marketingHub.guestCategories.spendTotal', { amount: formatMoney(c.spend, language) })}
            </span>
          ) : null}
        </>
      ) : c.spend > 0 ? (
        t('marketingHub.guestCategories.spendTotal', { amount: formatMoney(c.spend, language) })
      ) : (
        noData
      ),
    },
    {
      id: 'channel',
      icon: MousePointerClick,
      tone: 'neutral',
      label: t('marketingHub.guestCategories.facts.channel'),
      value:
        c.channels.length === 0 ? (
          noData
        ) : (
          <span className="flex flex-wrap items-center gap-2 py-1">
            {c.channels.map((channel) => (
              <CrmChannelName key={channel} channel={channel} />
            ))}
          </span>
        ),
    },
    {
      id: 'lastStay',
      icon: CalendarCheck,
      tone: 'success',
      label: t('marketingHub.guestCategories.facts.lastStay'),
      value:
        c.daysSinceLastStay === null
          ? noData
          : c.daysSinceLastStay <= 0
            ? t('marketingHub.guestCategories.today')
            : t('marketingHub.guestCategories.daysAgo', { count: c.daysSinceLastStay }),
    },
    {
      id: 'stayLength',
      icon: Moon,
      tone: 'info',
      label: t('marketingHub.guestCategories.facts.stayLength'),
      value: c.averageStayNights === null ? noData : t('marketingHub.guestCategories.nights', amountOf(c.averageStayNights, language)),
    },
    {
      id: 'leadTime',
      icon: CalendarClock,
      tone: 'warning',
      label: t('marketingHub.guestCategories.facts.leadTime'),
      value: c.averageLeadDays === null ? noData : t('marketingHub.guestCategories.days', amountOf(c.averageLeadDays, language)),
    },
  ];

  return (
    <ul
      role="list"
      aria-label={t('marketingHub.guestCategories.facts.label')}
      className="grid gap-2 grid-cols-[repeat(auto-fill,minmax(min(100%,13rem),1fr))]"
      data-testid="guest-category-facts"
    >
      {facts.map((fact) => (
        <li key={fact.id} className="flex min-w-0 items-start gap-3 rounded-xl bg-muted/40 p-3 ring-1 ring-inset ring-border" data-testid={`guest-fact-${fact.id}`}>
          <ToneTile icon={fact.icon} tone={fact.tone} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-foreground/70">{fact.label}</p>
            <div className="mt-0.5 break-words font-semibold">{fact.value}</div>
          </div>
        </li>
      ))}
    </ul>
  );
}

function amountOf(value: number, language: string) {
  const rounded = Math.round(Math.max(0, value) * 10) / 10;
  return { count: rounded, value: formatDecimal(rounded, language) };
}
