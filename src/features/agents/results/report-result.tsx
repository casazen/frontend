import { Download } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { agentsApi } from '@/api/agents.api';
import { Button } from '@/components/ui/button';
import { contentDispositionFileName } from '@/features/document-archive/document-file';
import { getProblemMessage } from '@/lib/api-errors';
import { saveBlobAs } from '@/lib/file-download';
import { formatStayDate } from '@/lib/stay-dates';
import { FactList } from '../components/agent-parts';
import type { AgentResult } from './proof-model';
import { ResultCard } from './result-parts';

type Report = Extract<AgentResult, { kind: 'report' }>;

const OWNER_PAYMENTS = 'owner-payments';

/** A file made for the person. It is downloaded with their session: as a link it would open an error. */
export function ReportResult({ report }: { report: Report }) {
  const { t, i18n } = useTranslation();
  const { name, from, to, format } = report;
  const download = useMutation({
    mutationFn: () => agentsApi.report(report, i18n.language),
    onSuccess: ({ blob, contentDisposition }) => saveBlobAs(blob, contentDispositionFileName(contentDisposition) ?? fileNameOf(report)),
  });
  const month = (period: string) => formatStayDate(`${period}-01`, i18n.language, { month: 'long', year: 'numeric' });
  const facts = [
    ...(from ? [{ term: t('agents.results.report.period'), value: to && to !== from ? t('agents.results.report.months', { from: month(from), to: month(to) }) : month(from) }] : []),
    ...(format ? [{ term: t('agents.results.report.format'), value: t(`agents.results.report.formats.${format}`) }] : []),
  ];
  return (
    <ResultCard
      title={t(name === OWNER_PAYMENTS ? 'agents.results.report.ownerPayments' : 'agents.results.report.title')}
      testId="agent-result-report"
      action={(
        <Button type="button" className="min-h-11" loading={download.isPending} onClick={() => download.mutate()}>
          <Download aria-hidden="true" className="size-4" />{t('agents.results.report.download')}
        </Button>
      )}
    >
      {facts.length > 0 ? <FactList facts={facts} /> : null}
      {download.isError ? <p role="alert" className="mt-3 text-sm text-danger-foreground">{getProblemMessage(download.error, t) ?? t('agents.results.report.error')}</p> : null}
    </ResultCard>
  );
}

function fileNameOf({ name, from, to, format }: Report): string {
  return `${['casazen', name, from, to === from ? null : to].filter(Boolean).join('-')}${format ? `.${format}` : ''}`;
}
