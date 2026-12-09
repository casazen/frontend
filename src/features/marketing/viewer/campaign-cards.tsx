import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  CalendarClock,
  CheckCircle2,
  CircleAlert,
  CircleDot,
  Hourglass,
  Home,
  MailX,
  MousePointerClick,
  PenLine,
  Send,
  ShoppingBag,
  UserMinus,
  UsersRound,
  Wallet,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import { useCampaignReport } from '@/queries/campaigns';
import type { AudienceReason, CampaignAudienceSnapshot, CampaignDetail, CampaignTimelineKind } from '@/types/campaign.types';

const UNREACHABLE_GUESTS = '/app/short-rent/crm/guests?email=unreachable';

function Card({ title, children, testId }: { title: string; children: ReactNode; testId: string }) {
  const id = `${testId}-title`;
  return (
    <section aria-labelledby={id} className="min-w-0 space-y-3 rounded-2xl border bg-card p-4" data-testid={testId}>
      <h2 id={id} className="text-base font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

const TIMELINE_ICON: Record<CampaignTimelineKind, LucideIcon> = {
  created: PenLine,
  submitted: Hourglass,
  rejected: XCircle,
  expired: Hourglass,
  approved: CheckCircle2,
  scheduled: CalendarClock,
  sent: Send,
  failed: CircleAlert,
};

export function TimelineCard({ campaign }: { campaign: CampaignDetail }) {
  const { t, i18n } = useTranslation();
  const date = (iso: string) => formatRomeDateTime(iso, i18n.language, { dateStyle: 'medium', timeStyle: 'short' });
  const label = (kind: CampaignTimelineKind) =>
    kind === 'approved' && campaign.approvedByName
      ? t('marketingViewer.timeline.approvedBy', { name: campaign.approvedByName })
      : t(`marketingViewer.timeline.${kind}`);
  return (
    <Card title={t('marketingViewer.timeline.title')} testId="campaign-timeline">
      <ol className="space-y-3">
        {campaign.timeline.map((entry, index) => {
          const Icon = TIMELINE_ICON[entry.kind] ?? CircleDot;
          const future = entry.kind === 'scheduled';
          return (
            <li key={`${entry.kind}-${index}`} className="flex items-start gap-3" data-testid={`campaign-timeline-${entry.kind}`}>
              <span
                aria-hidden="true"
                className={cn(
                  'grid size-8 shrink-0 place-items-center rounded-full',
                  entry.kind === 'failed' || entry.kind === 'rejected' ? 'bg-danger-soft text-danger-foreground' : future ? 'bg-muted text-foreground/70' : 'bg-primary-soft text-primary-text',
                )}
              >
                <Icon className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-medium">{label(entry.kind)}</span>
                <span className="block text-sm text-foreground/70">
                  <time dateTime={entry.at}>{date(entry.at)}</time>
                </span>
              </span>
            </li>
          );
        })}
      </ol>
      {campaign.lastDecision?.reason ? (
        <p className="rounded-xl bg-muted/60 p-3 text-sm" data-testid="campaign-decision-reason">
          {t('marketingViewer.timeline.reason', { reason: campaign.lastDecision.reason })}
        </p>
      ) : null}
    </Card>
  );
}

const KNOWN_REASONS = ['capped', 'not_confirmed', 'no_basis', 'ota_forward', 'test_address', 'undeliverable', 'suppressed', 'no_email'] as const satisfies readonly AudienceReason[];
type KnownReason = (typeof KNOWN_REASONS)[number];
const FIXABLE: ReadonlySet<string> = new Set<KnownReason>(['no_basis', 'not_confirmed', 'no_email']);

function reasonKey(code: string): KnownReason | 'other' {
  return (KNOWN_REASONS as readonly string[]).includes(code) ? (code as KnownReason) : 'other';
}

function SnapshotBreakdown({ snapshot }: { snapshot: CampaignAudienceSnapshot }) {
  const { t } = useTranslation();
  const reasons = Object.entries(snapshot.reasons ?? {}).filter(([, count]) => count > 0);
  const extra: Array<[string, number]> = [
    ['suppressed', snapshot.suppressed],
    ['capped', snapshot.skipped],
  ];
  const rows = [...reasons, ...extra.filter(([code, count]) => count > 0 && !reasons.some(([known]) => known === code))];
  const fixable = rows.some(([code]) => FIXABLE.has(code));
  return (
    <div className="space-y-2" data-testid="campaign-snapshot">
      <p className="text-sm">{t('marketingViewer.audience.atSend', { matching: snapshot.matching, reachable: snapshot.reachable, sent: snapshot.sent })}</p>
      {rows.length > 0 ? (
        <ul className="space-y-1.5">
          {rows.map(([code, count]) => (
            <li key={code} className={cn('flex items-start justify-between gap-3 rounded-lg px-3 py-2 text-sm', code === 'test_address' ? 'bg-warning-soft font-medium' : 'bg-muted/50')} data-testid={`campaign-reason-${code}`}>
              <span className="min-w-0">{t(`marketingViewer.audience.reasons.${reasonKey(code)}`)}</span>
              <span className="shrink-0 font-semibold tabular-nums">{count}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {fixable ? (
        <Button asChild size="sm" variant="outline">
          <Link to={UNREACHABLE_GUESTS} data-testid="campaign-fix-contacts">
            <UsersRound aria-hidden="true" className="size-4" />
            {t('marketingViewer.audience.fixContacts')}
          </Link>
        </Button>
      ) : null}
    </div>
  );
}

export function AudienceCard({ campaign }: { campaign: CampaignDetail }) {
  const { t } = useTranslation();
  const reach = campaign.reachNow;
  return (
    <Card title={t('marketingViewer.audience.title')} testId="campaign-audience">
      <dl className="space-y-2 text-sm">
        <div className="flex items-start gap-2">
          <dt className="sr-only">{t('marketingViewer.audience.group')}</dt>
          <UsersRound aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-foreground/70" />
          <dd className="min-w-0 font-medium">{campaign.segmentName}</dd>
        </div>
        <div className="flex items-start gap-2">
          <dt className="sr-only">{t('marketingViewer.audience.homes')}</dt>
          <Home aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-foreground/70" />
          <dd className="min-w-0">{campaign.propertyId ? (campaign.propertyName ?? t('marketingViewer.row.oneHome')) : t('marketingViewer.row.allHomes')}</dd>
        </div>
      </dl>
      {reach ? (
        <div className={cn('rounded-xl p-3 text-sm', reach.reachable === 0 ? 'bg-warning-soft' : 'bg-muted/50')} data-testid="campaign-reach-now">
          <p className="font-medium">{t('marketingViewer.audience.reachNow', { reachable: reach.reachable, matching: reach.matching })}</p>
          {reach.reachable < reach.matching ? <p className="mt-1 text-foreground/75">{t('marketingViewer.audience.reachWhy')}</p> : null}
          {reach.reachable === 0 ? (
            <Button asChild size="sm" variant="outline" className="mt-2">
              <Link to={UNREACHABLE_GUESTS}>
                <UsersRound aria-hidden="true" className="size-4" />
                {t('marketingViewer.audience.fixContacts')}
              </Link>
            </Button>
          ) : null}
        </div>
      ) : null}
      {campaign.audienceSnapshot ? <SnapshotBreakdown snapshot={campaign.audienceSnapshot} /> : null}
    </Card>
  );
}

interface Tile {
  id: string;
  icon: LucideIcon;
  value: string;
}

export function ResultsCard({ campaign }: { campaign: CampaignDetail }) {
  const { t, i18n } = useTranslation();
  const report = useCampaignReport(campaign.id);
  const data = report.data;
  if (!data) return null;
  const number = (value: number) => new Intl.NumberFormat(i18n.language).format(value);
  const money = (value: number, currency: string) => new Intl.NumberFormat(i18n.language, { style: 'currency', currency }).format(value);
  const results = data.results;
  const tiles: Tile[] = [
    { id: 'sent', icon: Send, value: number(data.sentCount) },
    { id: 'bounced', icon: MailX, value: number(data.bouncedCount) },
    ...(typeof data.visitCount === 'number' ? [{ id: 'visits', icon: MousePointerClick, value: number(data.visitCount) }] : []),
    { id: 'unsubscribed', icon: UserMinus, value: number(data.unsubscribeCount) },
    ...(results && !results.externalDestination
      ? [
          { id: 'bookings', icon: ShoppingBag, value: number(results.bookings) },
          {
            id: 'revenue',
            icon: Wallet,
            value: results.revenueByCurrency.length === 0 ? money(0, 'EUR') : results.revenueByCurrency.map((r) => money(r.revenue, r.currency)).join(' · '),
          },
        ]
      : []),
  ];
  return (
    <Card title={t('marketingViewer.results.title')} testId="campaign-results-card">
      <dl className="grid grid-cols-2 gap-2">
        {tiles.map((tile) => (
          <div key={tile.id} className="rounded-xl bg-muted/50 p-3" data-testid={`campaign-result-${tile.id}`}>
            <dt className="flex items-center gap-1.5 text-xs text-foreground/70">
              <tile.icon aria-hidden="true" className="size-4 shrink-0" />
              {t(`marketingViewer.results.${tile.id}`)}
            </dt>
            <dd className="mt-1 break-words text-lg font-bold tabular-nums">{tile.value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-foreground/70">{t('marketingViewer.results.privacy')}</p>
      {results?.externalDestination ? <p className="text-xs text-foreground/70">{t('marketingViewer.results.external')}</p> : null}
    </Card>
  );
}
