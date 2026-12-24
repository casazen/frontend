import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { accessCodeApi } from '@/api/access-code.api';
import { scheduledMessagesApi } from '@/api/scheduled-messages.api';
import { Input } from '@/components/ui/input';
import { ScheduledMessageText } from '@/features/bookings/components/scheduled-message-text';
import { describeScheduledMessageError } from '@/features/bookings/lib/scheduled-message-errors';
import { failureReasonOf, FIX_LABEL_KEYS, missingCodesOf, missingItemOf, sortedInTimeOrder, type FixPlace } from '@/features/bookings/lib/scheduled-messages';
import { useWorkspace } from '@/hooks/use-workspace';
import type { ScheduledMessage } from '@/types';
import { KnownPanelError, knownPanelMessage } from '../known-panel-error';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelField } from '../panel-field';
import { PanelFrame } from '../panel-frame';
import { PanelNote } from '../panel-parts';

const LINK = 'inline-flex min-h-11 items-center font-semibold underline underline-offset-3';
const ACCESS_CODE = 'variable_missing:access_code';

export default function ScheduledMessagePanel() {
  const { t } = useTranslation();
  const { item } = usePanel();
  const bookingId = item.bookingId ?? '';
  const query = useQuery({ queryKey: ['today-panels', 'scheduled-messages', bookingId], queryFn: () => scheduledMessagesApi.list(bookingId), gcTime: 0, staleTime: Infinity });
  if (!query.data) return <PanelFrame loading={!query.isError} failed={query.isError && { error: describeScheduledMessageError(query.error, t), onRetry: () => void query.refetch() }} />;
  const stuck = sortedInTimeOrder(query.data).filter(({ status }) => status === 'Blocked' || status === 'Failed');
  if (stuck.length === 0) return <PanelFrame><PanelNote>{t('panels.replies.scheduled.nothing')}</PanelNote></PanelFrame>;
  return <StuckMessage key={stuck[0].id} message={stuck[0]} left={stuck.length - 1} next={async () => { await query.refetch(); }} />;
}

function StuckMessage({ message, left, next }: { message: ScheduledMessage; left: number; next: () => Promise<void> }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { item, setDirty } = usePanel();
  const action = usePanelAction();
  const [code, setCode] = useState('');
  const missing = missingCodesOf(message);
  const asksCode = missing.includes(ACCESS_CODE) && item.propertyId !== null && hasPermission('short-rent', 'property.write');
  const elsewhere = missing.filter((entry) => entry !== ACCESS_CODE || !asksCode);
  const pages: Record<FixPlace, string> = {
    guest: `/app/short-rent/bookings/${message.bookingId}?tab=guest`,
    tax: `/app/short-rent/bookings/${message.bookingId}/check-in?step=tax`,
    property: `/app/short-rent/properties/${item.propertyId}`,
    routines: '/app/short-rent/automations',
  };
  const name = item.stay?.guestName ?? '';
  const wordsOf = (error: unknown) => knownPanelMessage(error) ?? describeScheduledMessageError(error, t);
  const finish = async (title: string) => {
    if (left === 0) return { title };
    setDirty(false);
    await next();
  };

  const send = () => void action.run(async () => {
    if (asksCode) await accessCodeApi.setCode(item.propertyId ?? '', { code: code.trim() });
    const sent = await scheduledMessagesApi.sendNow(message.id);
    if (sent.status !== 'Sent') {
      const waits = missingCodesOf(sent).map((entry) => t(missingItemOf(entry).itemKey));
      throw new KnownPanelError(waits.length > 0 ? t('booking.scheduledMessages.errors.blockedNamed', { missing: waits.join('; ') }) : t(failureReasonOf(sent.blockedReason).reasonKey));
    }
    return finish(t('panels.replies.scheduled.sent', { name }));
  }, { message: wordsOf });
  const skip = () => void action.run(async () => {
    await scheduledMessagesApi.skip(message.id);
    return finish(t('panels.replies.scheduled.skipped', { name }));
  }, { key: 'skip', message: wordsOf });

  const canSend = message.canSendNow && elsewhere.length === 0;
  return (
    <PanelFrame action={action} submitLabel={t(asksCode ? 'panels.replies.scheduled.saveAndSend' : 'panels.replies.scheduled.send')} onSubmit={canSend ? send : undefined}
      others={message.canSkip ? [{ label: t('panels.replies.scheduled.skip'), onClick: skip, key: 'skip' }] : []}>
      <PanelNote tone="warn" testId="scheduled-message-why">
        <p className="font-semibold">{message.routineName}</p>
        {message.status === 'Failed' ? <p>{t(failureReasonOf(message.blockedReason).reasonKey)}</p> : null}
        {asksCode ? <p>{t('panels.replies.scheduled.codeMissing')}</p> : null}
        {elsewhere.map((entry) => {
          const { itemKey, fix } = missingItemOf(entry);
          return <p key={entry}>{t('panels.replies.scheduled.missing', { what: t(itemKey) })} {fix ? <Link to={pages[fix]} className={LINK}>{t(FIX_LABEL_KEYS[fix])}</Link> : null}</p>;
        })}
      </PanelNote>
      {asksCode ? (
        <PanelField label={t('panels.replies.scheduled.code')} hint={t('panels.replies.scheduled.codeHint', { property: item.row.property?.name })} needed={!code.trim()}>
          <Input className="h-11 w-48" autoComplete="off" value={code} maxLength={50} onChange={(event) => setCode(event.target.value)} />
        </PanelField>
      ) : null}
      {message.text ? <div className="space-y-1.5"><p className="text-sm font-semibold">{t('panels.replies.scheduled.preview')}</p><ScheduledMessageText text={message.text} /></div> : null}
      {left > 0 ? <p className="text-sm text-muted-foreground">{t('panels.replies.scheduled.more', { count: left })}</p> : null}
    </PanelFrame>
  );
}
