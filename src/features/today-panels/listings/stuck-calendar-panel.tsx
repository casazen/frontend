import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { translateErrorCode } from '@/lib/api-errors';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useReplacePropertyIcalFeedUrl, useSyncPropertyIcalFeed } from '@/queries/use-property-ical';
import type { DashboardIcalFeed } from '@/types/dashboard.types';
import { usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelFacts, PanelNote } from '../panel-parts';

export default function StuckCalendarPanel({ item }: { item: WorkItem }) {
  const feed = item.row.source?.feed;
  return feed ? <StuckCalendar feed={feed} /> : null;
}

function StuckCalendar({ feed }: { feed: DashboardIcalFeed }) {
  const { t, i18n } = useTranslation();
  const action = usePanelAction();
  const replace = useReplacePropertyIcalFeedUrl(feed.propertyId);
  const sync = useSyncPropertyIcalFeed(feed.propertyId, { quiet: true });
  const [address, setAddress] = useState('');
  const name = feed.label?.trim() || t(`ical.channels.${feed.channel}`);

  const save = () => void action.run(async () => {
    if (!/^https:\/\/\S+$/i.test(address.trim())) {
      action.setError(t('panels.ical.https'));
      return;
    }
    await replace.mutateAsync({ feedId: feed.feedId, importUrl: address.trim() });
    return { title: t('panels.ical.replaced'), body: t('panels.ical.started', { channel: name }) };
  }, { fallback: t('panels.ical.failed') });

  const retry = () => void action.run(async () => {
    await sync.mutateAsync(feed.feedId);
    return { title: t('panels.ical.retried'), body: t('panels.ical.started', { channel: name }) };
  }, { key: 'retry', fallback: t('ical.feedSyncFailed') });

  return (
    <PanelFrame
      action={action}
      title={t('panels.ical.title', { home: feed.propertyName })}
      subtitle={t('panels.ical.subtitle', { channel: name })}
      submitLabel={t('panels.ical.submit')}
      onSubmit={save}
      others={[{ key: 'retry', label: t('panels.ical.retry'), onClick: retry }]}
    >
      <PanelNote tone="warn">
        <p>{translateErrorCode(feed.lastErrorCode ?? null, t) ?? feed.lastError ?? t('panels.ical.silent')}</p>
        <p>{t('panels.ical.missing', { channel: name })}</p>
      </PanelNote>
      <PanelFacts facts={[Boolean(feed.lastImportAt) && { label: t('panels.ical.last'), value: formatRomeDateTime(feed.lastImportAt ?? '', i18n.language) }]} />
      <Field label={t('panels.ical.address')} hint={t('panels.ical.where', { channel: name })}>
        <Input type="url" inputMode="url" autoComplete="off" spellCheck={false} placeholder={t('ical.importUrlPlaceholder')} value={address} onChange={(event) => setAddress(event.target.value)}
          data-panel-needed={address.trim() === '' ? '' : undefined} />
      </Field>
      <PanelNote>{t('panels.ical.kept')}</PanelNote>
    </PanelFrame>
  );
}
