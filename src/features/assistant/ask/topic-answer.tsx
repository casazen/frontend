import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { ArrowRight, MapPin } from 'lucide-react';
import { bookingsApi } from '@/api/bookings.api';
import { Button } from '@/components/ui/button';
import { getManifestEntry } from '@/config/route-manifest';
import { useWorkspace } from '@/hooks/use-workspace';
import { getNavLabel } from '@/lib/nav-labels';
import { DraftFlow } from './draft-flow';
import { DRAFT_KINDS, type DraftGates } from './draft-kinds';
import type { AskTopic } from './topics';

/** The way to a page in the menus, from the top: «Impostazioni › Portale ospiti». */
function menuPath(path: string, t: TFunction): string[] {
  const labels: string[] = [];
  const seen = new Set<string>();
  let entry = getManifestEntry(path);
  while (entry && !seen.has(entry.path)) {
    seen.add(entry.path);
    labels.unshift(getNavLabel(entry, t));
    entry = entry.navParent ? getManifestEntry(entry.navParent) : undefined;
  }
  return labels;
}

export function TopicAnswer({
  topic,
  propertyId,
  bookingId,
  drafts,
  autoDraft,
  onNavigate,
}: {
  topic: AskTopic;
  propertyId: string | null;
  bookingId: string | null;
  drafts: DraftGates;
  autoDraft: boolean;
  onNavigate: () => void;
}) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const fromBooking = useQuery({
    queryKey: ['ask', 'booking-property', bookingId],
    queryFn: async () => (await bookingsApi.getById(bookingId ?? '')).propertyId,
    enabled: topic.perProperty && !propertyId && Boolean(bookingId),
    staleTime: 60_000,
    retry: false,
  });
  const contextProperty = propertyId ?? fromBooking.data ?? null;
  const waitingForContext = topic.perProperty && !propertyId && Boolean(bookingId) && fromBooking.isPending;
  const canDraft = Boolean(topic.draft && drafts[DRAFT_KINDS[topic.draft.kind].gate]);
  const linkKey = topic.perProperty && !contextProperty && topic.listLinkKey ? topic.listLinkKey : topic.linkKey;
  const area = getManifestEntry(topic.page)?.context;
  const canUseLink = !topic.permission || Boolean(area && hasPermission(area, topic.permission));
  const reader = canUseLink ? null : topic.readOnly;
  const link = reader?.link ?? topic.link;
  const where = [...menuPath(topic.page, t), ...(reader?.placeKeys ?? topic.placeKeys).map((key) => t(key))];

  return (
    <div className="space-y-3" data-testid="ask-topic" data-topic={topic.id}>
      <div className="space-y-3 rounded-xl border bg-surface-2 p-4 text-sm">
        <p>{t(reader?.answerKey ?? topic.answerKey)}</p>
        <p className="flex items-start gap-2">
          <MapPin className="mt-0.5 size-4 shrink-0 text-primary-text" aria-hidden="true" />
          <span>
            {t('ask.whereLabel')} <strong data-testid="ask-topic-where">{where.join(' › ')}</strong>
          </span>
        </p>
        <Button asChild variant="outline" className="min-h-11 h-auto whitespace-normal">
          <Link to={link(contextProperty)} onClick={onNavigate}>
            {t(linkKey)}
            <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
          </Link>
        </Button>
      </div>
      {topic.draft && canDraft && !waitingForContext && (
        <DraftFlow
          topic={topic}
          draft={topic.draft}
          propertyId={contextProperty}
          autoStart={autoDraft}
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
}
