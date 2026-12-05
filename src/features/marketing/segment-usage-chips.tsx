import { Megaphone, Newspaper, Sparkles, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { SegmentUsage } from './segment-usage';

export function SegmentUsageChips({ segment, className }: { segment: SegmentUsage; className?: string }) {
  const { t } = useTranslation();
  const campaigns = segment.campaignCount ?? 0;
  const contents = segment.contentCount ?? 0;
  const items: Array<{ id: string; icon: LucideIcon; text: string }> = [
    ...(campaigns > 0 ? [{ id: 'campaigns', icon: Megaphone, text: t('marketingHub.groups.usage.campaigns', { count: campaigns }) }] : []),
    ...(contents > 0 ? [{ id: 'contents', icon: Sparkles, text: t('marketingHub.groups.usage.contents', { count: contents }) }] : []),
    ...(segment.usedByNewsletter ? [{ id: 'newsletter', icon: Newspaper, text: t('marketingHub.groups.usage.newsletter') }] : []),
  ];
  if (items.length === 0) return null;
  return (
    <ul role="list" aria-label={t('marketingHub.groups.usage.label')} className={cn('flex flex-wrap gap-1.5', className)} data-testid="group-usage">
      {items.map((item) => (
        <li key={item.id} className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-info-soft px-2.5 py-1 text-xs font-medium text-foreground ring-1 ring-inset ring-info-border">
          <item.icon aria-hidden="true" className="size-3.5 shrink-0 text-info-foreground" />
          <span className="min-w-0 break-words">{item.text}</span>
        </li>
      ))}
    </ul>
  );
}
