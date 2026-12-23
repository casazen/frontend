import { Ban, Check, CircleDashed, Pencil, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StatusPill } from '@/components/shared/status/status-pill';
import type { StatusTone } from '@/lib/status-dictionary';
import type { SeoPageAdmin } from '@/types/seo.types';
import { contentStatusKey, isPublishableContent } from './seo-review-helpers';

const PUBLICATION: Record<'published' | 'publishedWithPending' | 'toReview' | 'withdrawn' | 'notPublished', { tone: StatusTone; icon: LucideIcon }> = {
  published: { tone: 'success', icon: Check },
  publishedWithPending: { tone: 'warning', icon: Pencil },
  toReview: { tone: 'warning', icon: Pencil },
  withdrawn: { tone: 'neutral', icon: Ban },
  notPublished: { tone: 'neutral', icon: CircleDashed },
};

function publicationOf({ isPublished, hasPendingRevision, lastReviewEvent, latestRevision }: SeoPageAdmin): keyof typeof PUBLICATION {
  if (isPublished) return hasPendingRevision ? 'publishedWithPending' : 'published';
  // The API counts the withdrawn text as pending again: only a text generated after the withdrawal is something new to review.
  const newerText = latestRevision && lastReviewEvent && Date.parse(latestRevision.generatedAt) > Date.parse(lastReviewEvent.occurredAt);
  if (lastReviewEvent?.action === 'Withdrawn' && !newerText) return 'withdrawn';
  return hasPendingRevision && latestRevision && isPublishableContent(latestRevision.contentStatus) ? 'toReview' : 'notPublished';
}

export function SeoPublicationBadge({ page, testId }: { page: SeoPageAdmin; testId?: string }) {
  const { t } = useTranslation();
  const state = publicationOf(page);
  return <StatusPill tone={PUBLICATION[state].tone} icon={PUBLICATION[state].icon} data-testid={testId}>{t(`admin.seo.publication.${state}`)}</StatusPill>;
}

/** What the publication does not say already: a text written by hand, or one that was not generated and why. */
export function SeoLatestRevisionStatus({ page }: { page: SeoPageAdmin }) {
  const { t } = useTranslation();
  const latest = page.latestRevision;
  if (latest?.contentStatus === 'Generated') return null;
  return (
    <span className={latest && !isPublishableContent(latest.contentStatus) ? 'block text-xs text-danger-foreground' : 'block text-xs text-muted-foreground'}>
      {latest ? t(contentStatusKey(latest.contentStatus, latest.id === page.publishedRevisionId)) : t('admin.seo.contentStatus.none')}
    </span>
  );
}
