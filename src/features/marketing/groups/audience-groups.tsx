import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Sparkles } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ChoiceCard, ChoiceGroup } from '@/components/ui/choice-card';
import { usePreviewCount } from '@/queries/campaigns';
import type { Segment } from '@/types/campaign.types';
import { SegmentCount } from '../audience-count';
import { describeRule, rulesOf, type DescribeEnv } from '../segment-rules';
import { reasonCounts } from './audience-reasons';
import { THEME_LOOK, groupPath, isSystemGroup, systemGroupsByTheme } from './system-groups';

interface AudienceGroupsProps {
  segments: readonly Segment[];
  selectedId: string;
  recommendedId?: string;
  propertyId?: string;
  env: DescribeEnv;
  onSelect: (segmentId: string) => void;
}

// The groups of the host and the system groups the server keeps: a goal picks its system group, never a new copy of its rules.
export function AudienceGroups({ segments, selectedId, recommendedId, propertyId, env, onSelect }: AudienceGroupsProps) {
  const { t } = useTranslation();
  const recommended = segments.find((segment) => segment.id === recommendedId);
  const own = segments.filter((segment) => !isSystemGroup(segment) && segment.id !== recommendedId);
  const themes = systemGroupsByTheme(segments.filter((segment) => segment.id !== recommendedId));
  const selectedTheme = themes.find((item) => item.groups.some((segment) => segment.id === selectedId))?.theme;
  const [openThemes, setOpenThemes] = useState<ReadonlySet<string>>(() => new Set(selectedTheme ? [selectedTheme] : []));

  const choice = (segment: Segment) => {
    const sentences = rulesOf(segment.condition).map((rule) => describeRule(rule, env));
    return (
      <ChoiceCard
        key={segment.id}
        name="campaign-group"
        value={segment.id}
        checked={selectedId === segment.id}
        onChange={() => onSelect(segment.id)}
        title={
          <span className="flex flex-wrap items-center gap-2">
            {segment.name}
            {segment.id === recommendedId ? (
              <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-primary-text">{t('marketingHub.campaignWizard.audience.recommended')}</span>
            ) : null}
          </span>
        }
        description={
          <span className="block space-y-1">
            {isSystemGroup(segment) ? null : (
              <span className="block">{sentences.length > 0 ? sentences.join(' · ') : t('marketingHub.segmentWizard.refine.noRules')}</span>
            )}
            <span className="block font-medium">
              <SegmentCount segmentId={segment.id} propertyId={propertyId} />
            </span>
          </span>
        }
        data-testid={`campaign-group-${segment.id}`}
      />
    );
  };

  const toggle = (theme: string) =>
    setOpenThemes((current) => {
      const next = new Set(current);
      if (next.has(theme)) next.delete(theme);
      else next.add(theme);
      return next;
    });

  return (
    <div className="space-y-5" data-testid="campaign-audience-groups">
      {recommended || own.length > 0 ? (
        <div className="space-y-2">
          {own.length > 0 ? <h5 className="text-sm font-semibold text-foreground/75">{t('marketingGroups.wizard.own')}</h5> : null}
          <ChoiceGroup legend={t('marketingGroups.wizard.own')} minCardWidth={16}>
            {recommended ? choice(recommended) : null}
            {own.map(choice)}
          </ChoiceGroup>
        </div>
      ) : null}
      {themes.length > 0 ? (
        <div className="space-y-2">
          <h5 className="text-sm font-semibold text-foreground/75">{t('marketingGroups.wizard.system')}</h5>
          {themes.map(({ theme, groups }) => {
            const open = openThemes.has(theme);
            const Icon = THEME_LOOK[theme].icon;
            return (
              <div key={theme} className="rounded-xl ring-1 ring-inset ring-border">
                <button
                  type="button"
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-expanded={open}
                  onClick={() => toggle(theme)}
                  data-testid={`campaign-theme-${theme}`}
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0 text-foreground/70" />
                  <span className="min-w-0 flex-1">{t(`marketingGroups.themes.${theme}`)}</span>
                  <ChevronDown aria-hidden="true" className={open ? 'size-4 rotate-180 transition-transform' : 'size-4 transition-transform'} />
                </button>
                {open ? (
                  <div className="p-3 pt-0">
                    <ChoiceGroup legend={t(`marketingGroups.themes.${theme}`)} minCardWidth={16}>
                      {groups.map(choice)}
                    </ChoiceGroup>
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

// A group that reaches nobody says why, so that the host fixes the cause instead of trying another group of the same guests.
export function ZeroReachExplanation({ segmentId, propertyId }: { segmentId: string; propertyId?: string }) {
  const { t } = useTranslation();
  const preview = usePreviewCount(segmentId, propertyId);
  const items = reasonCounts(preview.data).filter((item) => item.reason !== 'reachable');
  return (
    <Alert
      variant="warning"
      icon={Sparkles}
      title={t('marketingGroups.wizard.zeroTitle')}
      action={
        <Button asChild size="sm" variant="outline">
          <Link to={groupPath(segmentId)} data-testid="campaign-group-detail-link">
            {t('marketingGroups.wizard.openDetail')}
          </Link>
        </Button>
      }
      data-testid="campaign-group-unreachable"
    >
      {items.length === 0 ? (
        t('marketingGroups.wizard.zeroEmpty')
      ) : (
        <span className="block space-y-1">
          <span className="block">{t('marketingGroups.wizard.zeroText')}</span>
          <span className="block">
            {items.map((item) => (
              <span key={item.reason} className="block" data-testid={`campaign-zero-${item.reason}`}>
                {t(`marketingGroups.top.${item.reason}`, { count: item.count })}
              </span>
            ))}
          </span>
        </span>
      )}
    </Alert>
  );
}
