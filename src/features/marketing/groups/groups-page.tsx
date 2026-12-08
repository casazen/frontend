import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Plus, Upload, UsersRound } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { refreshSegmentList, useSegments } from '@/queries/campaigns';
import { useProperties } from '@/queries/use-properties';
import type { Segment } from '@/types/campaign.types';
import { CampaignWizard } from '../campaign-wizard';
import { ImportWizard } from '../import-wizard';
import { SegmentWizard } from '../segment-wizard';
import { InsightGroupCard } from './insight-group-card';
import { isSystemGroup, systemGroupsByTheme } from './system-groups';

interface WizardRequest {
  segment?: Segment;
  copyOf?: Segment;
}

const GRID = 'grid gap-3 sm:grid-cols-2 xl:grid-cols-3';

export function GroupsPage() {
  const { t, i18n } = useTranslation();
  const [params, setParams] = useSearchParams();
  const queryClient = useQueryClient();
  const segments = useSegments(true, { fresh: true });
  const properties = useProperties({ mode: 'short' });
  const [wizard, setWizard] = useState<WizardRequest | null>(() => (params.has('new') ? {} : null));
  const [importOpen, setImportOpen] = useState(() => params.has('import'));
  const [campaignFor, setCampaignFor] = useState<string | null>(null);

  useEffect(() => {
    if (!params.has('new') && !params.has('import')) return;
    const next = new URLSearchParams(params);
    next.delete('new');
    next.delete('import');
    setParams(next, { replace: true });
  }, [params, setParams]);

  const propertyList = useMemo(() => (properties.data ?? []).map((property) => ({ id: property.id, name: property.name })), [properties.data]);
  const env = { t, language: i18n.language, propertyName: (id: string) => propertyList.find((property) => property.id === id)?.name };
  const all = segments.data ?? [];
  const themes = systemGroupsByTheme(all);
  const own = all.filter((segment) => !isSystemGroup(segment));

  const card = (segment: Segment) => (
    <InsightGroupCard
      key={segment.id}
      segment={segment}
      env={env}
      onWrite={(item) => setCampaignFor(item.id)}
      onEdit={(item) => setWizard({ segment: item })}
      onDuplicate={(item) => setWizard({ copyOf: item })}
    />
  );

  return (
    <div className="min-w-0 space-y-8" data-testid="segments-page">
      <PageHeader
        icon={UsersRound}
        title={t('marketingHub.groups.title')}
        description={t('marketingHub.groups.description')}
        primary={{ label: t('marketingHub.groups.create'), icon: Plus, onClick: () => setWizard({}), testId: 'groups-create' }}
        secondary={[{ label: t('marketingHub.groups.import'), icon: Upload, onClick: () => setImportOpen(true), testId: 'groups-import' }]}
      />

      {segments.isPending ? (
        <div className={GRID}>
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="h-40 rounded-2xl" />
          <Skeleton className="hidden h-40 rounded-2xl xl:block" />
        </div>
      ) : null}

      {segments.isError ? (
        <ErrorState title={t('campaigns.loadError')} error={segments.error} onRetry={() => void segments.refetch()} testId="groups-error" />
      ) : null}

      {segments.data ? (
        <>
          <section aria-labelledby="own-groups-title" className="space-y-3" data-testid="groups-own">
            <div className="space-y-1">
              <h2 id="own-groups-title" className="text-lg font-semibold">
                {t('marketingGroups.page.ownTitle')}
              </h2>
              <p className="text-sm text-foreground/75">{t('marketingGroups.page.ownText')}</p>
            </div>
            {own.length > 0 ? (
              <div className={GRID} data-testid="groups-list">
                {own.map(card)}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-muted/50 p-4" data-testid="groups-own-empty">
                <p className="min-w-0 flex-1 text-sm text-foreground/80">{t('marketingGroups.page.ownEmpty')}</p>
                <Button type="button" variant="outline" size="sm" onClick={() => setWizard({})}>
                  <Plus aria-hidden="true" className="size-4" />
                  {t('marketingGroups.page.ownEmptyCreate')}
                </Button>
              </div>
            )}
          </section>

          {themes.length > 0 ? (
            <section aria-labelledby="system-groups-title" className="space-y-5" data-testid="groups-system">
              <div className="space-y-1">
                <h2 id="system-groups-title" className="text-lg font-semibold">
                  {t('marketingGroups.page.systemTitle')}
                </h2>
                <p className="max-w-prose text-sm text-foreground/75">{t('marketingGroups.page.systemText')}</p>
              </div>
              {themes.map(({ theme, groups }) => (
                <section key={theme} aria-labelledby={`system-theme-${theme}`} className="space-y-2" data-testid={`groups-theme-${theme}`}>
                  <h3 id={`system-theme-${theme}`} className="text-sm font-semibold uppercase tracking-wide text-foreground/70">
                    {t(`marketingGroups.themes.${theme}`)}
                  </h3>
                  <div className={GRID}>{groups.map(card)}</div>
                </section>
              ))}
            </section>
          ) : null}
        </>
      ) : null}

      <SegmentWizard
        key={wizard?.segment?.id ?? wizard?.copyOf?.id ?? 'new'}
        open={wizard !== null}
        onOpenChange={(open) => {
          if (!open) setWizard(null);
        }}
        segment={wizard?.segment}
        copyOf={wizard?.copyOf}
        onWriteCampaign={(segment) => {
          setWizard(null);
          setCampaignFor(segment.id);
        }}
      />
      <CampaignWizard
        open={campaignFor !== null}
        onOpenChange={(open) => {
          if (open) return;
          setCampaignFor(null);
          void refreshSegmentList(queryClient);
        }}
        initialSegmentId={campaignFor ?? undefined}
      />
      <ImportWizard
        open={importOpen}
        onOpenChange={setImportOpen}
        onCreateGroup={() => {
          setImportOpen(false);
          setWizard({});
        }}
      />
    </div>
  );
}
