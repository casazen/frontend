import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle } from 'lucide-react';
import { OverviewCard } from '@/components/shared/overview-card';
import { Button } from '@/components/ui/button';
import { StatusPill } from '@/components/shared/status/status-pill';
import { SHEET_SECTIONS, propertySheetPath, sectionState, sheetSectionLabelKey, type SheetSectionSlug } from '@/features/settings-center/property-sheet/property-sheet-model';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import type { StatusTone } from '@/lib/status-dictionary';
import { useListingStatus } from '@/queries/use-listing-status';
import { usePropertyCompleteness } from '@/queries/use-property-sheet';
import { useChannelName } from './channel-name';

/** What is asked of a section to complete: its texts are reviewed, its instructions corrected, its duties verified. */
const TO_DO: Partial<Record<SheetSectionSlug, 'toReview' | 'toCorrect' | 'toVerify'>> = { texts: 'toReview', access: 'toCorrect', compliance: 'toVerify' };

interface SheetRow {
  slug: SheetSectionSlug;
  label: string;
  tone: StatusTone;
  state: string;
  shortState: string;
}

function useSheetRows(propertyId: string): SheetRow[] | null {
  const { t } = useTranslation();
  const channelName = useChannelName();
  const completeness = usePropertyCompleteness(propertyId).data;
  const hasChannels = completeness !== undefined && !['NotIncluded', null].includes(sectionState(completeness, 'channels').status);
  const channels = useListingStatus(propertyId, { enabled: hasChannels }).data?.channels ?? [];
  if (!completeness) return null;
  const failing = hasChannels ? channels.filter((channel) => channel.status === 'ToFix') : [];

  return SHEET_SECTIONS.flatMap(({ slug, key }): SheetRow[] => {
    const { status, missing } = sectionState(completeness, key);
    const label = t(slug === 'channels' ? 'property.detail.sheetStatus.channels' : sheetSectionLabelKey(slug));
    if (slug === 'channels' && failing.length > 0) {
      const shortState = t('property.detail.sheetStatus.errors', { count: failing.length });
      return [{ slug, label, tone: 'danger', shortState, state: `${shortState} (${failing.map((channel) => channelName(channel.channel)).join(', ')})` }];
    }
    if (status === 'ToComplete') {
      const count = Math.max(missing.length, 1);
      const toDo = TO_DO[slug];
      const state = toDo ? t(`property.detail.sheetStatus.${toDo}`, { count }) : t('propertySheet.status.toComplete', { count });
      return [{ slug, label, tone: 'warning', state, shortState: state }];
    }
    const complete = t('propertySheet.status.complete');
    return slug === 'general' && status === 'Complete' ? [{ slug, label, tone: 'success', state: complete, shortState: complete }] : [];
  });
}

/** «Generale» and the sections that ask for something: the others are in the sheet itself, that «Configura l'immobile» opens. */
export function PropertySheetStatusCard({ propertyId, propertyName }: { propertyId: string; propertyName: string }) {
  const { t } = useTranslation();
  const phone = useMediaQuery(PHONE_QUERY);
  const rows = useSheetRows(propertyId);
  if (!rows?.length) return null;
  const configure = (label: string) => t('property.detail.sheetStatus.configureSection', { section: label });

  if (phone) {
    const toDo = rows.filter((row) => row.tone !== 'success');
    return (
      <OverviewCard title={t('property.detail.sheetStatus.title')} data-testid="property-sheet-status">
        <ul className="flex flex-col gap-0.5">
          {(toDo.length > 0 ? toDo : rows).map((row) => (
            <li key={row.slug}>
              <Link to={propertySheetPath(propertyId, row.slug)} className="flex min-h-[26px] items-center justify-between gap-3 text-sm focus-visible:outline-2 focus-visible:outline-ring">
                <span className="min-w-0 break-words text-foreground/70"><span className="sr-only">{configure(row.label)}</span><span aria-hidden="true">{row.label}</span></span>
                <StatusPill tone={row.tone} icon={row.tone === 'success' ? undefined : AlertTriangle} className="shrink-0">{row.shortState}</StatusPill>
              </Link>
            </li>
          ))}
        </ul>
        <p className="text-xs text-foreground/70">{t('property.detail.sheetStatus.whereShort')}</p>
      </OverviewCard>
    );
  }

  return (
    <OverviewCard title={t('property.detail.sheetStatus.title')} data-testid="property-sheet-status">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-surface-2 text-xs text-foreground/70">
            <th scope="col" className="w-[46%] px-3 py-2.5 text-start font-semibold">{t('property.detail.sheetStatus.section')}</th>
            <th scope="col" className="w-[30%] px-3 py-2.5 text-start font-semibold">{t('property.detail.sheetStatus.state')}</th>
            <th scope="col" className="px-3 py-2.5"><span className="sr-only">{t('property.detail.sheetStatus.actions')}</span></th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.slug} className="border-b border-border/70">
              <th scope="row" className="px-3 py-2.5 text-start font-semibold">{row.label}</th>
              <td className="px-3 py-2.5"><StatusPill tone={row.tone}>{row.state}</StatusPill></td>
              <td className="px-3 py-2.5 text-end">
                <Button asChild variant="outline" size="sm">
                  <Link to={propertySheetPath(propertyId, row.slug)} aria-label={configure(row.label)}>
                    {t('property.detail.sheetStatus.configure')}
                  </Link>
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-xs text-foreground/70">{t('property.detail.sheetStatus.where', { name: propertyName })}</p>
    </OverviewCard>
  );
}
