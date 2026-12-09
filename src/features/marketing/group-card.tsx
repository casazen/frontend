import { useState } from 'react';
import { CalendarCheck, Globe, Home, Languages, Lock, Pencil, Repeat, Send, Tag, Trash2, Users, UsersRound, Wallet, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TONE_STYLES, type CalmTone } from '@/components/shared/calm/calm-tone';
import { Button } from '@/components/ui/button';
import { PropertyThumb } from '@/features/properties/components/property-thumb';
import type { Segment } from '@/types/campaign.types';
import { SegmentCount } from './audience-count';
import { DeleteGroupDialog } from './delete-group-dialog';
import { SEGMENT_RECIPES } from './segment-recipes';
import { describeRule, kindOfRule, rulesOf, type ConditionRule, type DescribeEnv, type FilterKind } from './segment-rules';
import { SegmentUsageChips } from './segment-usage-chips';

const KIND_LOOK: Record<FilterKind, { icon: LucideIcon; tone: CalmTone }> = {
  lastStay: { icon: CalendarCheck, tone: 'success' },
  stays: { icon: Repeat, tone: 'neutral' },
  stage: { icon: UsersRound, tone: 'neutral' },
  properties: { icon: Home, tone: 'neutral' },
  language: { icon: Languages, tone: 'info' },
  country: { icon: Globe, tone: 'info' },
  tag: { icon: Tag, tone: 'warning' },
  spend: { icon: Wallet, tone: 'success' },
};

// A group made of one stage («loyal», «first visit»…) wears the picture of the ready-made group of that stage, so that the two read as one.
function lookOf(rules: readonly ConditionRule[]): { icon: LucideIcon; tone: CalmTone } {
  const first = rules[0];
  if (!first) return { icon: Users, tone: 'neutral' };
  const kind = kindOfRule(first);
  const values: unknown[] = Array.isArray(first.value) ? first.value : [];
  if (kind === 'stage' && values.length === 1) {
    const recipe = SEGMENT_RECIPES.find((item) => item.id === values[0]);
    if (recipe) return { icon: recipe.icon, tone: recipe.tone };
  }
  return kind ? KIND_LOOK[kind] : { icon: UsersRound, tone: 'neutral' };
}

const propertyIdsOf = (rules: readonly ConditionRule[]): string[] =>
  rules.flatMap((rule) => (kindOfRule(rule) === 'properties' && Array.isArray(rule.value) ? rule.value.map(String) : []));

interface GroupCardProps {
  segment: Segment;
  env: DescribeEnv;
  onWrite: (segment: Segment) => void;
  onEdit: (segment: Segment) => void;
  photosOf?: (propertyId: string) => readonly string[] | undefined;
}

export function GroupCard({ segment, env, onWrite, onEdit, photosOf }: GroupCardProps) {
  const { t } = useTranslation();
  const [deleting, setDeleting] = useState(false);
  const rules = rulesOf(segment.condition);
  const look = lookOf(rules);
  const tone = TONE_STYLES[look.tone];
  const houses = photosOf ? propertyIdsOf(rules).slice(0, 3) : [];
  const editable = segment.canEdit !== false;
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card" data-testid="group-card">
      <div className={`flex items-center gap-3 px-4 py-3 sm:px-5 ${tone.badge}`}>
        <span aria-hidden="true" className={`grid size-11 shrink-0 place-items-center rounded-xl bg-card shadow-sm ${tone.accent}`}>
          <look.icon className="size-5" strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1 space-y-0.5">
          <h3 className="break-words font-semibold leading-snug">{segment.name}</h3>
          <div className="text-sm font-medium">
            <SegmentCount segmentId={segment.id} />
          </div>
        </div>
        {houses.length > 0 ? (
          <span className="flex shrink-0 -space-x-3">
            {houses.map((id) => (
              <PropertyThumb key={id} photoUrls={photosOf?.(id)} className="size-10 rounded-full ring-2 ring-card" />
            ))}
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-4 p-4 sm:p-5">
        {rules.length > 0 ? (
          <ul role="list" aria-label={t('marketingHub.groups.rulesLabel')} className="flex flex-wrap gap-1.5">
            {rules.map((rule, index) => (
              <li key={`${rule.fieldId}-${index}`} className="max-w-full break-words rounded-full bg-muted px-2.5 py-1 text-xs text-foreground/85">
                {describeRule(rule, env)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-foreground/70">{t('marketingHub.groups.everyone')}</p>
        )}
        <SegmentUsageChips segment={segment} />
        <div className="mt-auto flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="soft" onClick={() => onWrite(segment)} data-testid="group-write-campaign">
            <Send aria-hidden="true" className="size-4" />
            {t('marketingHub.groups.write')}
          </Button>
          {editable ? (
            <>
              <Button
                type="button"
                size="sm"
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
          ) : (
            <p className="flex min-w-0 basis-full items-start gap-1.5 text-xs text-foreground/70" data-testid="group-shared">
              <Lock aria-hidden="true" className="mt-px size-3.5 shrink-0" />
              <span className="min-w-0">{t('marketingHub.groups.shared')}</span>
            </p>
          )}
        </div>
      </div>
      {deleting ? <DeleteGroupDialog segment={segment} open onOpenChange={setDeleting} onEdit={onEdit} /> : null}
    </article>
  );
}
