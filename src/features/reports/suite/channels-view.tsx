import { useTranslation } from 'react-i18next';
import type { ReportChannelRow, ReportChannelsAnswer, ReportChannelState, ReportChannelStatus } from '@/api/report-suite-views.api';
import { formatAbsolute, formatRelative } from '@/components/shared/timeline/timeline-time';
import { cn } from '@/lib/utils';
import { ReportChannelCosts } from './report-channel-costs';
import { CHANNEL_COLORS, channelName, shareParts } from './report-channel-names';
import { Kpi, KpiGrid, ReportCard, ReportTable, ShareBar } from './report-parts';
import { percentChange, pointsChange } from './report-suite-format';
import { ReportSuiteLayout, type ReportViewContent } from './report-suite-layout';

export function ChannelsView() {
  return <ReportSuiteLayout<ReportChannelsAnswer> view="channels">{(content) => <Channels {...content} />}</ReportSuiteLayout>;
}

const STATUS_COLOR: Record<ReportChannelStatus, string> = {
  Active: 'text-[#166534]',
  Late: 'text-[#b4232a]',
  Failed: 'text-[#b4232a]',
  Waiting: 'text-(--stone-700)',
};

function bestOf(rows: readonly ReportChannelRow[]): ReportChannelRow | null {
  return rows.reduce<ReportChannelRow | null>((best, row) => (row.netPerNight !== null && (best === null || row.netPerNight > (best.netPerNight ?? 0)) ? row : best), null);
}

function Channels({ data, frame, format }: ReportViewContent<ReportChannelsAnswer>) {
  const { t, i18n } = useTranslation();
  const { current, previous, rows, shares, states } = data.channels;
  const on = format.onComparison;
  const best = bestOf(rows);
  const toCheck = states.filter((state) => state.toCheck > 0);
  const worst = toCheck[0];
  const text = (share: number) => format.percent(share);
  const before = shareParts(shares, (share) => share.previousShare, t);
  const now = shareParts(shares, (share) => share.share, t);
  const notes = [
    current.estimatedStays > 0 ? t('reportsSuite.channels.estimated', { count: current.estimatedStays }) : null,
    current.unknownStays > 0 ? t('reportsSuite.channels.unknown', { count: current.unknownStays }) : null,
  ].filter((note) => note !== null);

  return (
    <>
      <KpiGrid label={t('reportsSuite.views.channels')}>
        <Kpi
          label={t('reportsSuite.channels.direct')}
          value={current.directShare === null ? null : format.percent(current.directShare)}
          delta={{ value: pointsChange(current.directShare, previous?.directShare), unit: 'points', on }}
          note={t('reportsSuite.channels.ofRevenue')}
          testId="kpi-direct"
        />
        <Kpi
          label={t('reportsSuite.channels.commission')}
          value={format.money(current.commission)}
          estimate={current.estimatedStays > 0}
          delta={{ value: percentChange(current.commission, previous?.commission), better: 'down', on }}
          note={current.revenue > 0 ? t('reportsSuite.channels.rateOfRevenue', { percent: format.percent(current.commission / current.revenue, 1) }) : undefined}
          testId="kpi-commission"
        />
        <Kpi label={t('reportsSuite.channels.net')} value={format.money(current.net)} delta={{ value: percentChange(current.net, previous?.net), on }} note={t('reportsSuite.channels.netNote')} testId="kpi-net" />
        <Kpi
          label={t('reportsSuite.channels.cancellations')}
          value={current.cancellationRate === null ? null : format.percent(current.cancellationRate)}
          delta={{ value: pointsChange(current.cancellationRate, previous?.cancellationRate), unit: 'points', better: 'down', on }}
          note={previous?.cancellationRate === null || previous?.cancellationRate === undefined ? undefined : t('reportsSuite.revenue.was', { value: format.percent(previous.cancellationRate) })}
          testId="kpi-cancellations"
        />
        <Kpi
          label={t('reportsSuite.channels.best')}
          value={best ? channelName(best.channel, t) : null}
          note={best?.netPerNight ? t('reportsSuite.channels.netPerNightNote', { amount: format.money(best.netPerNight) }) : undefined}
          testId="kpi-best"
        />
        <Kpi
          label={t('reportsSuite.channels.toCheck')}
          value={states.length === 0 ? t('reportsSuite.channels.none') : format.number(toCheck.length)}
          note={worst ? <b className="font-semibold text-[#b4232a]">{t('reportsSuite.channels.worst', { name: worst.name, status: t(`reportsSuite.channels.status.${worst.status}`).toLocaleLowerCase(i18n.language) })}</b> : undefined}
          testId="kpi-to-check"
        />
      </KpiGrid>

      <ReportCard title={t('reportsSuite.channels.left')} description={notes.length > 0 ? notes.join(' ') : undefined} testId="card-channels">
        {rows.length === 0 ? (
          <p className="text-sm text-(--stone-700)">{t('reportsSuite.states.noStays')}</p>
        ) : (
          <ReportTable
            caption={t('reportsSuite.channels.left')}
            rows={rows}
            rowKey={(row) => row.channel}
            columns={[
              {
                key: 'channel',
                label: t('reportsSuite.columns.channel'),
                cell: (row) => (
                  <b className="inline-flex items-center gap-2 font-semibold">
                    <span aria-hidden="true" className="size-3 rounded-[3px]" style={{ backgroundColor: CHANNEL_COLORS[row.channel] }} />
                    {channelName(row.channel, t)}
                  </b>
                ),
              },
              { key: 'revenue', label: t('reportsSuite.columns.revenue'), number: true, cell: (row) => format.money(row.revenue) },
              { key: 'share', label: t('reportsSuite.columns.share'), number: true, cell: (row) => format.percent(row.share) },
              { key: 'commission', label: t('reportsSuite.columns.commission'), number: true, cell: (row) => (row.stays > 0 && row.unknownStays === row.stays ? t('reportsSuite.notKnown') : format.money(row.commission)) },
              { key: 'net', label: t('reportsSuite.columns.net'), number: true, cell: (row) => format.money(row.net) },
              { key: 'netPerNight', label: t('reportsSuite.columns.netPerNight'), number: true, cell: (row) => (row.netPerNight === null ? '–' : format.money(row.netPerNight)) },
              { key: 'cancellations', label: t('reportsSuite.columns.cancellations'), number: true, cell: (row) => (row.cancellationRate === null ? '–' : format.percent(row.cancellationRate)) },
              { key: 'stays', label: t('reportsSuite.columns.stays'), number: true, cell: (row) => format.number(row.stays) },
            ]}
          />
        )}
      </ReportCard>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <ReportCard title={t(before.length > 0 ? 'reportsSuite.channels.shares' : 'reportsSuite.channels.sharesAlone')} testId="card-shares">
          {now.length === 0 && before.length === 0 ? <p className="text-sm text-(--stone-700)">{t('reportsSuite.states.noRevenue')}</p> : null}
          <div className="space-y-5">
            {now.length > 0 ? <ShareBar title={format.currentName} parts={now} text={text} /> : null}
            {before.length > 0 ? <ShareBar title={format.comparisonName} parts={before} text={text} /> : null}
          </div>
        </ReportCard>
        <ReportCard title={t('reportsSuite.channels.states')} testId="card-states">
          {states.length === 0 ? <p className="text-sm text-(--stone-700)">{t('reportsSuite.channels.noStates')}</p> : (
            <ul>
              {states.map((state) => <StateRow key={`${state.link}-${state.name}`} state={state} />)}
            </ul>
          )}
        </ReportCard>
      </div>

      <ReportChannelCosts frame={frame} />
    </>
  );
}

function StateRow({ state }: { state: ReportChannelState }) {
  const { t, i18n } = useTranslation();
  const at = state.updatedAt === null ? null : new Date(state.updatedAt);
  const now = new Date();
  const when = at ? formatRelative(at, now, i18n.language) ?? formatAbsolute(at, now, i18n.language) : null;
  const text = state.link === 'Site'
    ? t('reportsSuite.channels.siteNote', { count: state.properties })
    : when === null ? t('reportsSuite.channels.neverUpdated') : t(`reportsSuite.channels.updated.${state.link}`, { when });
  return (
    <li className="flex items-center justify-between gap-3 border-b border-(--stone-200) py-3 text-sm first:pt-0 last:border-b-0 last:pb-0">
      <div className="min-w-0">
        <p className="break-words font-semibold">{state.link === 'Site' ? t('reportsSuite.channels.site') : state.name}</p>
        <p className="text-[13.5px] text-(--stone-700)">{text}</p>
        {state.toCheck > 0 ? <p className="text-[13.5px] text-(--stone-700)">{t('reportsSuite.channels.toCheckOf', { count: state.toCheck })}</p> : null}
      </div>
      <b className={cn('shrink-0 font-semibold', STATUS_COLOR[state.status])}>{t(`reportsSuite.channels.status.${state.status}`)}</b>
    </li>
  );
}
