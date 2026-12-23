import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { getProblemMessage } from '@/lib/api-errors';
import { formatStayDate } from '@/lib/stay-dates';
import { useDisableReportEmail, useEnableReportEmail, useReportEmail } from '@/queries/use-report-email';
import type { ReportEmailChoice, ReportEmailFrequency, ReportEmailSettings } from '@/types/report-suite-money.types';
import { ReportCard } from './report-parts';

const PARTS = ['overview', 'margins', 'collections'] as const;
const FREQUENCIES: readonly ReportEmailFrequency[] = ['Monthly', 'Weekly'];

export function ReportEmailCard() {
  const { t } = useTranslation();
  const settings = useReportEmail();
  return (
    <ReportCard title={t('reportsSuiteMoney.email.title')} description={t('reportsSuiteMoney.email.description')} testId="report-email">
      {settings.data ? (
        <ReportEmailForm key={`${settings.data.enabled}`} saved={settings.data} />
      ) : settings.isError ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-destructive">{getProblemMessage(settings.error, t) ?? t('reportsSuiteMoney.email.loadFailed')}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void settings.refetch()}>{t('reports.retry')}</Button>
        </div>
      ) : (
        <Skeleton className="h-52 rounded-lg" />
      )}
    </ReportCard>
  );
}

function ReportEmailForm({ saved }: { saved: ReportEmailSettings }) {
  const { t, i18n } = useTranslation();
  const enable = useEnableReportEmail();
  const disable = useDisableReportEmail();
  const known = saved.recipients.some((recipient) => recipient.userId === saved.recipientUserId);
  const [choice, setChoice] = useState<ReportEmailChoice>({
    recipientUserId: known ? saved.recipientUserId : (saved.recipients.find((recipient) => recipient.isYou) ?? saved.recipients[0])?.userId ?? '',
    frequency: saved.frequency,
    overview: saved.overview,
    margins: saved.margins,
    collections: saved.collections,
  });
  const nothingChosen = !PARTS.some((part) => choice[part]);
  const pending = enable.isPending || disable.isPending;
  const failure = enable.error ?? disable.error;

  if (saved.recipients.length === 0) return <p className="text-sm text-(--stone-700)">{t('reportsSuiteMoney.email.noAddress')}</p>;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (nothingChosen || pending) return;
    disable.reset();
    enable.mutate(choice, { onSuccess: () => toast.success(t('reportsSuiteMoney.email.saved')) });
  };
  const stop = () => {
    enable.reset();
    disable.mutate(undefined, { onSuccess: () => toast.success(t('reportsSuiteMoney.email.stopped')) });
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {saved.enabled && saved.nextSendOn ? (
        <p className="text-sm font-semibold" data-testid="report-email-next">
          {t('reportsSuiteMoney.email.next', { day: formatStayDate(saved.nextSendOn, i18n.language, { day: 'numeric', month: 'long', year: 'numeric' }) })}
        </p>
      ) : null}
      <Field label={t('reportsSuiteMoney.email.address')}>
        <Select value={choice.recipientUserId} onChange={(event) => setChoice({ ...choice, recipientUserId: event.target.value })} data-testid="report-email-address">
          {saved.recipients.map((recipient) => (
            <option key={recipient.userId} value={recipient.userId}>{recipient.email}</option>
          ))}
        </Select>
      </Field>
      <Field label={t('reportsSuiteMoney.email.when')}>
        <Select value={choice.frequency} onChange={(event) => setChoice({ ...choice, frequency: event.target.value as ReportEmailFrequency })} data-testid="report-email-when">
          {FREQUENCIES.map((frequency) => <option key={frequency} value={frequency}>{t(`reportsSuiteMoney.email.frequency.${frequency}`)}</option>)}
        </Select>
      </Field>
      <fieldset className="space-y-1">
        <legend className="sr-only">{t('reportsSuiteMoney.email.parts')}</legend>
        {PARTS.map((part) => (
          <label key={part} className="flex min-h-9 items-center gap-2.5 text-sm pointer-coarse:min-h-11">
            <Checkbox checked={choice[part]} onCheckedChange={(checked) => setChoice({ ...choice, [part]: checked === true })} data-testid={`report-email-${part}`} />
            {t(`reportsSuiteMoney.email.part.${part}`)}
          </label>
        ))}
      </fieldset>
      {nothingChosen ? <p role="alert" className="text-sm text-destructive">{t('reportsSuiteMoney.email.chooseOne')}</p> : null}
      {failure ? <p role="alert" className="text-sm text-destructive">{getProblemMessage(failure, t) ?? t('reportsSuiteMoney.email.failed')}</p> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={enable.isPending} disabled={nothingChosen || pending} data-testid="report-email-enable">
          {t(saved.enabled ? 'reportsSuiteMoney.email.save' : 'reportsSuiteMoney.email.enable')}
        </Button>
        {saved.enabled ? (
          <Button type="button" variant="outline" loading={disable.isPending} disabled={pending} onClick={stop} data-testid="report-email-disable">
            {t('reportsSuiteMoney.email.disable')}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
