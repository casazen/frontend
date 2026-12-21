import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Copy, Pencil, Send, Sparkles, Trash2, Users } from 'lucide-react';
import { TONE_STYLES } from '@/components/shared/calm/calm-tone';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { usePreviewCount } from '@/queries/campaigns';
import type { Segment } from '@/types/campaign.types';
import { DeleteGroupDialog } from '../delete-group-dialog';
import { describeRule, rulesOf, type DescribeEnv } from '../segment-rules';
import { SegmentUsageChips } from '../segment-usage-chips';
import { ReachBar } from './reach-breakdown';
import { topBlockingReason } from './audience-reasons';
import { THEME_LOOK, groupPath, isSystemGroup, themeOf } from './system-groups';

function ReachLine({ segmentId }: { segmentId: string }) {
  const { t } = useTranslation();
  const preview = usePreviewCount(segmentId);
  if (preview.isPending) return <Skeleton className="h-4 w-32" />;
  if (!preview.data) return null;
  const matching = Math.max(preview.data.matching ?? preview.data.count, preview.data.count);
  const top = topBlockingReason(preview.data);
  return (
    <div className="space-y-1.5" data-testid="group-card-reach">
      <p className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground/85">
        <Users aria-hidden="true" className="size-4 shrink-0" />
        {matching === 0 ? t('marketingGroups.card.nobody') : t('marketingHub.count.reachableOf', { count: preview.data.count, total: matching })}
      </p>
      {matching > 0 ? <ReachBar result={preview.data} /> : null}
      {matching > 0 && (top || matching === preview.data.count) ? (
        <p className="text-xs text-foreground/75" data-testid="group-card-top-reason">
          {top ? t(`marketingGroups.top.${top.reason}`, { count: top.count }) : t('marketingGroups.card.allReachable')}
        </p>
      ) : null}
    </div>
  );
}

interface InsightGroupCardProps {
  segment: Segment;
  env: DescribeEnv;
  onWrite: (segment: Segment) => void;
  onEdit: (segment: Segment) => void;
  onDuplicate: (segment: Segment) => void;
}

export function InsightGroupCard({ segment, env, onWrite, onEdit, onDuplicate }: InsightGroupCardProps) {
  const { t } = useTranslation();
  const [deleting, setDeleting] = useState(false);
  const system = isSystemGroup(segment);
  const look = system ? THEME_LOOK[themeOf(segment)] : { icon: Users, tone: 'neutral' as const };
  const tone = TONE_STYLES[look.tone];
  const rules = rulesOf(segment.condition);
  const editable = !system && segment.canEdit !== false;

  return (
    <article className="relative grid min-w-0 items-center gap-2 border-b py-3 hover:bg-muted/30 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-6" data-testid="group-card">
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className={`grid size-7 shrink-0 place-items-center ${tone.accent}`}>
          <look.icon className="size-5" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="break-words font-semibold leading-snug">
            {/* The whole card opens the group: the link stretches over it, the buttons sit above it. */}
            <Link
              to={groupPath(segment.id)}
              aria-label={t('marketingGroups.card.open', { name: segment.name })}
              className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:rounded-2xl focus-visible:after:ring-2 focus-visible:after:ring-ring"
              data-testid="group-card-open"
            >
              {segment.name}
            </Link>
          </h3>
          {system ? (
            <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-foreground/75">
              <Sparkles aria-hidden="true" className="size-3.5" />
              {t('marketingGroups.card.auto')}
            </span>
          ) : null}
        </div>
        <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-foreground/60" />
      </div>
      <div className="grid min-w-0 items-center gap-2 xl:grid-cols-[minmax(0,1fr)_auto] xl:gap-x-5">
        <ReachLine segmentId={segment.id} />
        {!system && rules.length > 0 ? (
          <ul role="list" aria-label={t('marketingHub.groups.rulesLabel')} className="flex flex-wrap gap-1.5">
            {rules.map((rule, index) => (
              <li key={`${rule.fieldId}-${index}`} className="max-w-full break-words border-s-2 ps-2 text-xs text-foreground/85">
                {describeRule(rule, env)}
              </li>
            ))}
          </ul>
        ) : null}
        <SegmentUsageChips segment={segment} />
        <div className="relative z-10 flex flex-wrap items-center gap-2 xl:col-start-2 xl:row-start-1">
          <Button type="button" size="sm" className="min-h-11" variant="soft" onClick={() => onWrite(segment)} data-testid="group-write-campaign">
            <Send aria-hidden="true" className="size-4" />
            {t('marketingHub.groups.write')}
          </Button>
          {system ? (
            <Button
              type="button"
              size="sm" className="min-h-11"
              variant="outline"
              aria-label={t('marketingGroups.card.duplicateLabel', { name: segment.name })}
              onClick={() => onDuplicate(segment)}
              data-testid="group-duplicate"
            >
              <Copy aria-hidden="true" className="size-4" />
              {t('marketingGroups.card.duplicate')}
            </Button>
          ) : null}
          {editable ? (
            <>
              <Button
                type="button"
                size="sm" className="min-h-11"
                variant="outline"
                aria-label={t('marketingHub.groups.editLabel', { name: segment.name })}
                onClick={() => onEdit(segment)}
                data-testid="group-edit"
              >
                <Pencil aria-hidden="true" className="size-4" />
                {t('marketingHub.groups.edit')}
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="ml-auto text-foreground/70 hover:bg-danger-soft hover:text-danger-foreground"
                aria-label={t('marketingHub.groups.deleteLabel', { name: segment.name })}
                title={t('marketingHub.groups.deleteLabel', { name: segment.name })}
                onClick={() => setDeleting(true)}
                data-testid="group-delete"
              >
                <Trash2 aria-hidden="true" className="size-4" />
              </Button>
            </>
          ) : null}
        </div>
      </div>
      {deleting ? <DeleteGroupDialog segment={segment} open onOpenChange={setDeleting} onEdit={onEdit} /> : null}
    </article>
  );
}
