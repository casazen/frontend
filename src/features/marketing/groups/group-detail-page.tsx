import { useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Copy, Send, Sparkles, UsersRound } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { getHttpStatus } from '@/lib/api-errors';
import { refreshSegmentList, usePreviewCount } from '@/queries/campaigns';
import { useGroup } from '@/queries/marketing-groups';
import { useProperties } from '@/queries/use-properties';
import type { AudienceReason, Segment } from '@/types/campaign.types';
import { CampaignWizard } from '../campaign-wizard';
import { SegmentWizard } from '../segment-wizard';
import { describeRule, rulesOf } from '../segment-rules';
import { isAudienceReason, reasonCounts } from './audience-reasons';
import { GroupMembers } from './group-members';
import { ConsentOffNotice, ReachBreakdown } from './reach-breakdown';
import { THEME_LOOK, isSystemGroup, themeOf } from './system-groups';

const GROUPS_PATH = '/app/short-rent/crm/segments';

export function GroupDetailPage() {
  const { t } = useTranslation();
  const { segmentId = '' } = useParams<{ segmentId: string }>();
  const group = useGroup(segmentId);

  if (group.isPending) {
    return (
      <div className="space-y-4" data-testid="group-detail-loading">
        <Skeleton className="h-16 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }
  if (group.isError) {
    const missing = getHttpStatus(group.error) === 404;
    return (
      <ErrorState
        title={t(missing ? 'marketingGroups.detail.notFound' : 'marketingGroups.detail.loadError')}
        error={missing ? undefined : group.error}
        onRetry={missing ? undefined : () => void group.refetch()}
        testId="group-detail-error"
      />
    );
  }
  return <GroupDetail segment={group.data} />;
}

function GroupDetail({ segment }: { segment: Segment }) {
  const { t, i18n } = useTranslation();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [writing, setWriting] = useState(false);
  const [copying, setCopying] = useState(false);
  const preview = usePreviewCount(segment.id);
  const properties = useProperties({ mode: 'short' });
  const system = isSystemGroup(segment);
  const look = system ? THEME_LOOK[themeOf(segment)] : { icon: UsersRound };
  const env = {
    t,
    language: i18n.language,
    propertyName: (id: string) => properties.data?.find((property) => property.id === id)?.name,
  };
  const rules = rulesOf(segment.condition);

  // The reason and the page of the members live in the address, so that Back and a shared link keep the view.
  const rawReason = params.get('reason');
  const reason: AudienceReason | null = isAudienceReason(rawReason) ? rawReason : null;
  const page = Math.max(1, Number.parseInt(params.get('page') ?? '1', 10) || 1);
  const showMembers = (next: AudienceReason | null, nextPage = 1) => {
    const search = new URLSearchParams(params);
    if (next) search.set('reason', next);
    else search.delete('reason');
    if (nextPage > 1) search.set('page', String(nextPage));
    else search.delete('page');
    setParams(search);
  };

  const result = preview.data;
  const total = result ? Math.max(result.matching ?? result.count, result.count) : 0;

  return (
    <div className="min-w-0 space-y-8" data-testid="group-detail">
      <PageHeader
        icon={look.icon}
        title={segment.name}
        crumbs={[{ label: t('marketingGroups.detail.back'), to: GROUPS_PATH }, { label: segment.name }]}
        status={
          system ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary-text">
              <Sparkles aria-hidden="true" className="size-3.5" />
              {t('marketingGroups.card.auto')}
            </span>
          ) : undefined
        }
        primary={{ label: t('marketingGroups.detail.write'), icon: Send, onClick: () => setWriting(true), testId: 'group-detail-write' }}
        secondary={
          system
            ? [{ label: t('marketingGroups.card.duplicate'), icon: Copy, onClick: () => setCopying(true), testId: 'group-detail-duplicate' }]
            : undefined
        }
      />

      <section aria-labelledby="group-rules-title" className="space-y-2">
        <h2 id="group-rules-title" className="text-lg font-semibold">
          {t('marketingGroups.detail.rules')}
        </h2>
        {rules.length > 0 ? (
          <ul role="list" className="flex flex-wrap gap-1.5" data-testid="group-detail-rules">
            {rules.map((rule, index) => (
              <li key={`${rule.fieldId}-${index}`} className="max-w-full break-words rounded-full bg-muted px-3 py-1 text-sm text-foreground/85">
                {describeRule(rule, env)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-foreground/75">{t('marketingGroups.detail.everyone')}</p>
        )}
        {system ? <p className="text-sm text-foreground/70">{t('marketingGroups.detail.autoNote')}</p> : null}
      </section>

      <section aria-labelledby="group-reach-title" className="space-y-3">
        <h2 id="group-reach-title" className="text-lg font-semibold">
          {t('marketingGroups.detail.reachTitle')}
        </h2>
        {preview.isPending ? (
          <Skeleton className="h-32 w-full rounded-2xl" />
        ) : preview.isError ? (
          <ErrorState title={t('marketingGroups.detail.loadError')} error={preview.error} onRetry={() => void preview.refetch()} />
        ) : result ? (
          <>
            <ConsentOffNotice result={result} />
            {total === 0 ? (
              <Alert variant="info" data-testid="group-detail-empty">
                {t('marketingGroups.detail.reachEmpty')}
              </Alert>
            ) : (
              <>
                <p className="text-base font-medium" data-testid="group-detail-summary">
                  {t('marketingGroups.detail.reachSummary', { count: result.count, total })}
                </p>
                <ReachBreakdown result={result} segmentId={segment.id} onShowMembers={(next) => showMembers(next)} />
              </>
            )}
          </>
        ) : null}
      </section>

      {total > 0 ? (
        <GroupMembers
          segmentId={segment.id}
          reason={reason}
          page={page}
          presentReasons={reasonCounts(result).map((item) => item.reason)}
          onReasonChange={(next) => showMembers(next)}
          onPageChange={(next) => showMembers(reason, next)}
        />
      ) : null}

      <CampaignWizard
        open={writing}
        onOpenChange={(open) => {
          if (open) return;
          setWriting(false);
          void refreshSegmentList(queryClient);
        }}
        initialSegmentId={segment.id}
      />
      <SegmentWizard open={copying} onOpenChange={setCopying} copyOf={segment} />
    </div>
  );
}
