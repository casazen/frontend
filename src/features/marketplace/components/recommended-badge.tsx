import { Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DeskPill } from '@/components/shared/desk/desk';

/**
 * «Consigliato»: the server decides it (the best-ranked supplier of a list, the portals the channel manager prefers) and sends only this
 * word: the score is never shown. A `span`, because it also goes inside the title of a choice card, which is a label.
 */
export function RecommendedBadge({ tone = 'info', testId = 'supplier-recommended-badge' }: { tone?: 'info' | 'neutral'; testId?: string }) {
  const { t } = useTranslation();
  return (
    <DeskPill tone={tone} className="shrink-0 gap-1" data-testid={testId}>
      {tone === 'info' ? <Star aria-hidden="true" className="size-3" /> : null}
      {t('marketplace.recommended')}
    </DeskPill>
  );
}
