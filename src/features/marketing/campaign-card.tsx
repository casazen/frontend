import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CalendarClock, CheckCircle2, ChevronDown, CircleAlert, Hourglass, Mail, MailX, MousePointerClick, PenLine, Send, UserMinus, UsersRound, type LucideIcon } from 'lucide-react';
import { TONE_STYLES, type CalmTone } from '@/components/shared/calm/calm-tone';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { isHtmlBody, messageDocument } from './studio/email-document';
import { useCampaignReport, usePreviewCount, useScheduleCampaign, useSubmitForApproval } from '@/queries/campaigns';
import type { Campaign } from '@/types/campaign.types';
import { MonthlyCapNotice, PausedNotice } from './audience-count';
import { marketingErrorText } from './marketing-error';
import { inThisMonth, reachOf, useEmailsPaused } from './reach';

type Status = Campaign['status'];

const PIPELINE = ['draft', 'approval', 'approved', 'scheduled', 'sent'] as const;
const STATUS_LOOK: Record<Status, { icon: LucideIcon; tone: CalmTone }> = {
  Draft: { icon: PenLine, tone: 'neutral' },
  PendingApproval: { icon: Hourglass, tone: 'warning' },
  Approved: { icon: CheckCircle2, tone: 'success' },
  Scheduled: { icon: CalendarClock, tone: 'info' },
  Sending: { icon: Send, tone: 'info' },
  Sent: { icon: Send, tone: 'success' },
  Failed: { icon: CircleAlert, tone: 'danger' },
};
const STATUS_INDEX: Record<Status, number> = { Draft: 0, PendingApproval: 1, Approved: 2, Scheduled: 3, Sending: 4, Sent: 4, Failed: 3 };

const pad = (value: number) => String(value).padStart(2, '0');
const toLocalInput = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;

function tomorrowMorning(): Date {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(10, 0, 0, 0);
  return date;
}

function saturdayMorning(): Date {
  const date = new Date();
  date.setDate(date.getDate() + ((6 - date.getDay() + 7) % 7 || 7));
  date.setHours(10, 0, 0, 0);
  return date;
}

function stepState(index: number, current: number): 'done' | 'current' | 'todo' {
  if (index < current) return 'done';
  return index === current ? 'current' : 'todo';
}

function Pipeline({ status }: { status: Status }) {
  const { t } = useTranslation();
  const current = STATUS_INDEX[status];
  return (
    <ol aria-label={t('marketingHub.campaigns.pipelineLabel')} className="flex gap-1.5" data-testid="campaign-pipeline">
      {PIPELINE.map((step, index) => {
        const state = stepState(index, current);
        return (
          <li key={step} aria-current={state === 'current' ? 'step' : undefined} className="flex min-w-0 flex-1 flex-col gap-1.5">
            <span
              aria-hidden="true"
              className={cn('h-1.5 rounded-full', state === 'todo' ? 'bg-muted' : 'bg-primary')}
            />
            <span className={cn('truncate text-xs max-sm:sr-only', state === 'current' ? 'font-semibold text-foreground' : 'text-foreground/70')}>
              {t(`marketingHub.pipeline.${step}`)}
              <span className="sr-only">{` (${t(`marketingHub.pipeline.${state}`)})`}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function SchedulePicker({ campaignId, blocked, capped }: { campaignId: string; blocked: boolean; capped: boolean }) {
  const { t } = useTranslation();
  const schedule = useScheduleCampaign();
  const [value, setValue] = useState('');
  const [invalid, setInvalid] = useState(false);
  const tooSoon = capped && value !== '' && inThisMonth(new Date(value));
  const inputId = `schedule-${campaignId}`;
  const quick = [
    { id: 'tomorrow', label: t('marketingHub.campaigns.schedule.tomorrow'), at: tomorrowMorning },
    { id: 'saturday', label: t('marketingHub.campaigns.schedule.saturday'), at: saturdayMorning },
  ];

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        const instant = new Date(value);
        if (!(instant.getTime() > Date.now())) {
          setInvalid(true);
          return;
        }
        schedule.mutate({ campaignId, scheduledAt: instant.toISOString() });
      }}
    >
      <div className="flex flex-wrap gap-2">
        {quick.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => {
              setValue(toLocalInput(option.at()));
              setInvalid(false);
            }}
            className="min-h-9 rounded-full bg-card px-3.5 text-sm font-medium ring-1 ring-inset ring-border hover:bg-muted pointer-coarse:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={inputId}>{t('campaigns.editor.schedule')}</Label>
          <Input
            id={inputId}
            type="datetime-local"
            required
            aria-invalid={invalid || undefined}
            value={value}
            onChange={(event) => {
              setValue(event.target.value);
              setInvalid(false);
            }}
          />
        </div>
        <Button type="submit" disabled={schedule.isPending || !value || blocked || tooSoon}>
          <CalendarClock aria-hidden="true" className="size-4" />
          {t('campaigns.editor.scheduleButton')}
        </Button>
      </div>
      {tooSoon ? <p className="text-sm font-medium text-warning-foreground" data-testid="campaign-schedule-next-month">{t('marketingHub.campaigns.schedule.nextMonth')}</p> : null}
      {invalid ? <p role="alert" className="text-sm text-danger-foreground">{t('marketingStudio.futureTime')}</p> : null}
      {schedule.isError ? <Alert variant="danger">{marketingErrorText(schedule.error, t)}</Alert> : null}
    </form>
  );
}

function Results({ campaign, open }: { campaign: Campaign; open: boolean }) {
  const { t } = useTranslation();
  const report = useCampaignReport(open && campaign.status === 'Sent' ? campaign.id : '');
  if (!report.data) return null;
  const data = report.data;
  const visits = typeof data.visitCount === 'number' ? data.visitCount : null;
  // No open or click rate: the e-mails carry no tracking pixel, and visits are a total that is not tied to a recipient, so not a share of them.
  const tiles: ReadonlyArray<{ id: 'sent' | 'bounced' | 'visits' | 'unsubscribed'; icon: LucideIcon; value: number }> = [
    { id: 'sent', icon: Send, value: data.sentCount },
    { id: 'bounced', icon: MailX, value: data.bouncedCount },
    ...(visits === null ? [] : [{ id: 'visits' as const, icon: MousePointerClick, value: visits }]),
    { id: 'unsubscribed', icon: UserMinus, value: data.unsubscribeCount },
  ];
  return (
    <div className="space-y-2">
      <dl className={cn('grid grid-cols-2 gap-2', tiles.length === 4 ? 'sm:grid-cols-4' : 'sm:grid-cols-3')} data-testid="campaign-results">
        {tiles.map((tile) => (
          <div key={tile.id} className="rounded-xl bg-muted/50 p-3" data-testid={`campaign-result-${tile.id}`}>
            <dt className="flex items-center gap-1.5 text-xs text-foreground/70">
              <tile.icon aria-hidden="true" className="size-4 shrink-0" />
              {t(`marketingHub.campaigns.results.${tile.id}`)}
            </dt>
            <dd className="mt-1 text-xl font-bold tabular-nums">{tile.value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-foreground/70" data-testid="campaign-results-note">
        {t('marketingHub.campaigns.results.privacy')}
        {visits === null ? null : ` ${t('marketingHub.campaigns.results.visitsHint')}`}
      </p>
    </div>
  );
}

const THUMBNAIL_FRAME = 'relative h-36 w-full shrink-0 overflow-hidden rounded-xl ring-1 ring-border sm:w-48';

// A hand-written campaign is plain text: shrunk like the designed e-mails it would be unreadable, so its first lines are drawn as a small envelope.
function MessageThumbnail({ campaign }: { campaign: Campaign }) {
  if (!isHtmlBody(campaign.body)) {
    return (
      <div aria-hidden="true" className={cn(THUMBNAIL_FRAME, 'flex flex-col gap-2 bg-card p-3')} data-testid="campaign-thumbnail">
        <span className="flex items-center gap-2">
          <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-text">
            <Mail className="size-3.5" />
          </span>
          <span className="h-2 w-16 rounded-full bg-muted" />
        </span>
        <span className="line-clamp-2 text-xs font-semibold leading-snug">{campaign.subject}</span>
        <span className="line-clamp-4 text-[0.7rem] leading-snug text-foreground/70">{campaign.body}</span>
      </div>
    );
  }
  return (
    <div
      aria-hidden="true"
      className={cn(THUMBNAIL_FRAME, 'bg-white')}
      data-testid="campaign-thumbnail"
    >
      <iframe
        title={campaign.subject}
        tabIndex={-1}
        sandbox=""
        referrerPolicy="no-referrer"
        loading="lazy"
        srcDoc={messageDocument(campaign.body)}
        className="pointer-events-none block h-[36rem] w-full border-0 sm:h-[450px] sm:w-[600px] sm:origin-top-left sm:scale-[0.32]"
      />
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white to-transparent" />
    </div>
  );
}

const FRAME_MIN_HEIGHT = 160;
const FRAME_MAX_HEIGHT = 448;

// The frame is sandboxed without same origin, so its document cannot be measured once loaded: the height is guessed from the HTML
// (parsed inert, nothing loads or runs), so that a short message has no empty page under it and a long one scrolls inside the frame.
function frameHeightOf(html: string): number {
  const body = new DOMParser().parseFromString(html, 'text/html').body;
  const text = (body.textContent ?? '').replace(/\s+/g, ' ').trim();
  const blocks = body.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li, tr, blockquote, br, hr').length;
  const pictures = body.querySelectorAll('img').length;
  const guess = 48 + (Math.ceil(text.length / 70) + blocks) * 26 + pictures * 220;
  return Math.min(FRAME_MAX_HEIGHT, Math.max(FRAME_MIN_HEIGHT, guess));
}

function MessageBody({ campaign }: { campaign: Campaign }) {
  const { t } = useTranslation();
  const html = isHtmlBody(campaign.body);
  const height = useMemo(() => (html ? frameHeightOf(campaign.body) : 0), [html, campaign.body]);
  if (!html) {
    return (
      <div className="max-h-[28rem] overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-card p-4 leading-relaxed ring-1 ring-inset ring-border" data-testid="campaign-body-text">
        {campaign.body}
      </div>
    );
  }
  return (
    <iframe
      title={t('marketingHub.studio.preview.frameTitle')}
      sandbox=""
      referrerPolicy="no-referrer"
      srcDoc={messageDocument(campaign.body)}
      style={{ height }}
      className="block w-full rounded-xl border-0 bg-white ring-1 ring-border"
      data-testid="campaign-body-frame"
    />
  );
}

// Nothing left either because nobody in the group could receive it (consent, address) or because the sending service
// refused every e-mail: only the first one is fixed among the guests.
function NoneSentNotice({ campaign }: { campaign: Campaign }) {
  const { t } = useTranslation();
  if (campaign.status !== 'Sent' || campaign.sentCount > 0) return null;
  const failed = campaign.errorCount > 0;
  return (
    <Alert
      variant="warning"
      icon={MailX}
      title={t('marketingStudio.campaignCard.noneSentTitle')}
      action={
        failed ? undefined : (
          <Button asChild size="sm" variant="outline">
            <Link to="/app/short-rent/crm/guests">
              <UsersRound aria-hidden="true" className="size-4" />
              {t('marketingStudio.campaignCard.checkGuests')}
            </Link>
          </Button>
        )
      }
      data-testid="campaign-none-sent"
    >
      {failed ? t('marketingStudio.campaignCard.noneSentFailed', { count: campaign.errorCount }) : t('marketingStudio.campaignCard.noneSent')}
    </Alert>
  );
}

// A draft saved for a group that reaches nobody, or while e-mails are paused, would leave as a sent campaign with no e-mail: it is
// stopped here as in the wizard. The preview must use the same property scope as the campaign.
function useReach(campaign: Campaign) {
  const actionable = campaign.status === 'Draft' || campaign.status === 'Approved';
  const reach = usePreviewCount(actionable ? campaign.segmentId : '', campaign.propertyId ?? undefined);
  const emailsPaused = useEmailsPaused();
  const paused = actionable && emailsPaused;
  return { ...reachOf(actionable ? reach.data : undefined, paused), paused, audience: actionable ? reach.data : undefined };
}

function UnreachableNotice() {
  const { t } = useTranslation();
  return (
    <Alert
      variant="warning"
      icon={MailX}
      title={t('marketingStudio.wizardAudience.zeroTitle')}
      action={
        <Button asChild size="sm" variant="outline">
          <Link to="/app/short-rent/crm/guests">
            <UsersRound aria-hidden="true" className="size-4" />
            {t('marketingStudio.campaignCard.checkGuests')}
          </Link>
        </Button>
      }
      data-testid="campaign-card-unreachable"
    >
      {t('marketingStudio.wizardAudience.sendBlocked')}
    </Alert>
  );
}

function StatusBadge({ status }: { status: Status }) {
  const { t } = useTranslation();
  const look = STATUS_LOOK[status];
  const tone = TONE_STYLES[look.tone];
  const statusKey = status[0].toLowerCase() + status.slice(1);
  return (
    <span className={cn('inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium', tone.badge, tone.accent)}>
      <look.icon aria-hidden="true" className="size-4" />
      {t(`campaigns.status.${statusKey}`)}
    </span>
  );
}

function SentFigures({ campaign }: { campaign: Campaign }) {
  const { t } = useTranslation();
  if (campaign.status !== 'Sent') return null;
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-foreground/75" data-testid="campaign-sent-figures">
      <span className="inline-flex items-center gap-1.5">
        <Send aria-hidden="true" className="size-4 shrink-0" />
        {t('marketingHub.campaigns.figures.sent', { count: campaign.sentCount })}
      </span>
      {campaign.unsubscribeCount > 0 ? (
        <span className="inline-flex items-center gap-1.5">
          <UserMinus aria-hidden="true" className="size-4 shrink-0" />
          {t('marketingHub.campaigns.figures.unsubscribed', { count: campaign.unsubscribeCount })}
        </span>
      ) : null}
    </p>
  );
}

export function CampaignCard({ campaign }: { campaign: Campaign }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const submit = useSubmitForApproval();
  const { unreachable, paused, capped, audience } = useReach(campaign);
  const blocked = unreachable || paused;
  const dateText = (iso: string) => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'long', timeStyle: 'short' }).format(new Date(iso));

  return (
    <article className="min-w-0 space-y-3 border-b py-4" data-testid="campaign-card" data-status={campaign.status}>
      <div className="flex flex-col gap-4 sm:flex-row">
        <MessageThumbnail campaign={campaign} />
        <div className="min-w-0 flex-1 space-y-3">
          <header className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="flex items-center gap-1.5 text-sm text-foreground/70">
                <UsersRound aria-hidden="true" className="size-4 shrink-0" />
                <span className="min-w-0 break-words">{campaign.segmentName}</span>
              </p>
              <h3 className="break-words text-base font-semibold leading-snug">{campaign.subject}</h3>
            </div>
            <StatusBadge status={campaign.status} />
          </header>
          {audience && <p className="text-sm font-medium">{t('marketingHub.count.reachableOf', { count: audience.count, total: Math.max(audience.count, audience.matching ?? audience.count) })}</p>}
          <SentFigures campaign={campaign} />
          <Pipeline status={campaign.status} />
        </div>
      </div>

      <NoneSentNotice campaign={campaign} />

      <div className="space-y-3 border-s-2 border-primary/40 ps-3" data-testid="campaign-next-step">
        <p className="font-medium">{t(`marketingHub.campaigns.next.${campaign.status}`, { date: campaign.scheduledAt ? dateText(campaign.scheduledAt) : '', sent: campaign.sentAt ? dateText(campaign.sentAt) : '' })}</p>
        {unreachable ? <UnreachableNotice /> : paused ? <PausedNotice testId="campaign-card-paused" /> : capped ? <MonthlyCapNotice testId="campaign-card-capped" /> : null}
        {campaign.status === 'Draft' ? (
          <Button type="button" size="sm" loading={submit.isPending} disabled={blocked} onClick={() => submit.mutate({ campaignId: campaign.id })}>
            <Send aria-hidden="true" className="size-4" />
            {t('campaigns.editor.submitForApproval')}
          </Button>
        ) : null}
        {campaign.status === 'PendingApproval' ? (
          <Button asChild size="sm" variant="outline">
            <Link to="/app/short-rent/approval-queue">{t('marketingStudio.reviewQueue')}</Link>
          </Button>
        ) : null}
        {campaign.status === 'Approved' ? <SchedulePicker campaignId={campaign.id} blocked={blocked} capped={capped} /> : null}
      </div>

      <div>
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-md text-sm font-medium text-primary-text hover:underline pointer-coarse:min-h-11 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronDown aria-hidden="true" className={cn('size-4 transition-transform motion-reduce:transition-none', open && 'rotate-180')} />
          {t(open ? 'marketingHub.campaigns.hideText' : campaign.status === 'Sent' ? 'marketingHub.campaigns.showResults' : 'marketingHub.campaigns.showText')}
        </button>
        {open ? (
          <div className="mt-3 space-y-4">
            <MessageBody campaign={campaign} />
            <Results campaign={campaign} open={open} />
          </div>
        ) : null}
      </div>
      {submit.isError ? <Alert variant="danger">{marketingErrorText(submit.error, t)}</Alert> : null}
    </article>
  );
}
