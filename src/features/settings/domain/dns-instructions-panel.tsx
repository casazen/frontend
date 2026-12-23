import { useTranslation } from 'react-i18next';
import { Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { DnsInstructions } from '@/types/domain.types';

export function CopyDomainValue({ value, label, testId }: { value: string; label: string; testId?: string }) {
  const { t } = useTranslation();
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(t('domain.dns.copied'));
    } catch {
      toast.error(t('domain.dns.copyFailed'));
    }
  }
  return (
    <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0 text-primary-text"
      data-testid={testId} onClick={copy} aria-label={label} title={label}>
      <Copy aria-hidden="true" className="size-4" />
    </Button>
  );
}

interface DnsInstructionsPanelProps {
  instructions: DnsInstructions;
  detail?: string | null;
}

export function DnsInstructionsPanel({ instructions, detail }: DnsInstructionsPanelProps) {
  const { t } = useTranslation();
  const records = [
    { id: 'txt', type: 'TXT', name: t('domain.dns.txt'), hint: t('domain.dns.txtHint'), host: instructions.txtHost,
      values: [instructions.txtValue], copy: t('domain.dns.copyTxt'), testId: 'copy-txt-value' },
    { id: 'cname', type: 'CNAME', name: t('domain.dns.cname'), hint: t('domain.dns.cnameHint'), host: instructions.cnameHost,
      values: [instructions.cnameTarget], copy: t('domain.dns.copyCname'), testId: 'copy-cname-value' },
    ...(instructions.aRecordValues?.length ? [
      { id: 'a', type: 'A', name: t('domain.dns.aRecord'), hint: t('domain.dns.aRecordHint'), host: instructions.cnameHost,
        values: instructions.aRecordValues, copy: t('domain.dns.copyA'), testId: 'copy-a-value' },
    ] : []),
    ...(instructions.vercelTxtHost && instructions.vercelTxtValue ? [
      { id: 'provider-txt', type: 'TXT', name: t('domain.dns.providerTxt'), hint: t('domain.dns.providerTxtHint'), host: instructions.vercelTxtHost,
        values: [instructions.vercelTxtValue], copy: t('domain.dns.copyProviderTxt'), testId: 'copy-provider-txt-value' },
    ] : []),
  ];
  const first = detail === 'dns_not_pointing' ? 'cname'
    : detail === 'vercel_verification_pending' && instructions.vercelTxtValue ? 'provider-txt' : 'txt';
  records.sort((a, b) => Number(b.id === first) - Number(a.id === first));

  const cell = 'px-4 py-2 align-middle max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-2 max-sm:py-1 sm:px-5';
  const heading = 'px-4 py-2.5 text-start text-xs font-semibold text-muted-foreground sm:px-5';

  return (
    <div className="text-sm" data-testid="dns-instructions-panel">
      <table className="w-full max-sm:block">
        <caption className="sr-only">{t('domain.dns.title')}</caption>
        <thead className="border-b bg-muted/50 max-sm:sr-only">
          <tr>
            <th scope="col" className={heading}>{t('domain.dns.type')}</th>
            <th scope="col" className={heading}>{t('domain.dns.host')}</th>
            <th scope="col" className={heading}>{t('domain.dns.value')}</th>
          </tr>
        </thead>
        <tbody className="divide-y max-sm:block">
          {records.flatMap((record) => record.values.map((value, index) => (
            <tr
              key={`${record.id}-${value}`}
              className="max-sm:block max-sm:py-2"
              data-testid={index ? `dns-record-${record.id}-${index}` : `dns-record-${record.id}`}
              data-outstanding={record.id === first || undefined}
            >
              <th scope="row" className={cn(cell, 'text-start font-semibold')}>
                <span>
                  {record.type}
                  <span className="block text-xs font-normal text-muted-foreground">{record.name}</span>
                </span>
              </th>
              <td className={cell}>
                <span className="flex items-center gap-1 max-sm:w-full max-sm:justify-between">
                  <code className="select-all break-all text-[13px]">{record.host}</code>
                  <CopyDomainValue value={record.host} label={t('domain.dns.copyHost', { record: record.name })} />
                </span>
              </td>
              <td className={cell}>
                <span className="flex items-center gap-1 max-sm:w-full max-sm:justify-between">
                  <code className="select-all break-all text-[13px]">{value}</code>
                  <CopyDomainValue
                    value={value}
                    label={record.values.length > 1 ? `${record.copy} ${index + 1}` : record.copy}
                    testId={index ? `${record.testId}-${index}` : record.testId}
                  />
                </span>
              </td>
            </tr>
          )))}
        </tbody>
      </table>
      <details className="border-t px-4 sm:px-5">
        <summary className="min-h-11 cursor-pointer py-3 font-medium">{t('domain.dns.help')}</summary>
        <p>{t('domain.dns.description')}</p>
        <dl className="space-y-2 py-3">
          {records.map((record) => (
            <div key={record.id}>
              <dt className="font-medium">{record.name}</dt>
              <dd className="text-muted-foreground">{record.hint}</dd>
            </div>
          ))}
        </dl>
        <p className="pb-3 text-muted-foreground">{t('domain.dns.sslNote')}</p>
      </details>
    </div>
  );
}
