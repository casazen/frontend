import { useTranslation } from 'react-i18next';
import { Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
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

function DnsField({ name, content, label, testId }: { name: string; content: string; label: string; testId?: string }) {
  return (
    <div>
      <dt className="mb-1 text-xs font-medium">{name}</dt>
      <dd className="flex items-center justify-between gap-1 rounded-md border bg-background pl-3">
        <code className="select-all break-all text-[13px]">{content}</code>
        <CopyDomainValue value={content} label={label} testId={testId} />
      </dd>
    </div>
  );
}

interface DnsInstructionsPanelProps {
  instructions: DnsInstructions;
  detail?: string | null;
  verified?: boolean;
}

export function DnsInstructionsPanel({ instructions, detail, verified }: DnsInstructionsPanelProps) {
  const { t } = useTranslation();
  const records = [
    { id: 'txt', name: t('domain.dns.txt'), hint: t('domain.dns.txtHint'), host: instructions.txtHost,
      values: [instructions.txtValue], copy: t('domain.dns.copyTxt'), testId: 'copy-txt-value' },
    { id: 'cname', name: t('domain.dns.cname'), hint: t('domain.dns.cnameHint'), host: instructions.cnameHost,
      values: [instructions.cnameTarget], copy: t('domain.dns.copyCname'), testId: 'copy-cname-value' },
    ...(instructions.aRecordValues?.length ? [
      { id: 'a', name: t('domain.dns.aRecord'), hint: t('domain.dns.aRecordHint'), host: instructions.cnameHost,
        values: instructions.aRecordValues, copy: t('domain.dns.copyA'), testId: 'copy-a-value' },
    ] : []),
    ...(instructions.vercelTxtHost && instructions.vercelTxtValue ? [
      { id: 'provider-txt', name: t('domain.dns.providerTxt'), hint: t('domain.dns.providerTxtHint'), host: instructions.vercelTxtHost,
        values: [instructions.vercelTxtValue], copy: t('domain.dns.copyProviderTxt'), testId: 'copy-provider-txt-value' },
    ] : []),
  ];
  const first = detail === 'dns_not_pointing' ? 'cname'
    : detail === 'vercel_verification_pending' && instructions.vercelTxtValue ? 'provider-txt' : 'txt';
  records.sort((a, b) => Number(b.id === first) - Number(a.id === first));

  return (
    <div className="divide-y border-y text-sm" data-testid="dns-instructions-panel">
      {records.map((record, i) => (
        <details key={record.id} data-testid={`dns-record-${record.id}`} open={!verified && i === 0}>
          <summary className="min-h-11 cursor-pointer py-3 font-medium">{record.name}</summary>
          {!(record.id === 'txt' && detail === 'ownership_txt_missing') && (
            <p className="mb-3 text-xs text-muted-foreground">{record.hint}</p>
          )}
          <dl className="space-y-3 pb-4">
            <DnsField name={t('domain.dns.host')} content={record.host} label={t('domain.dns.copyHost', { record: record.name })} />
            {record.values.map((value, index) => (
              <DnsField key={value} name={t('domain.dns.value')} content={value}
                label={record.values.length > 1 ? `${record.copy} ${index + 1}` : record.copy}
                testId={index ? `${record.testId}-${index}` : record.testId} />
            ))}
          </dl>
        </details>
      ))}
      <details>
        <summary className="min-h-11 cursor-pointer py-3 font-medium">{t('domain.dns.help')}</summary>
        <p>{t('domain.dns.description')}</p>
        <p className="py-2 text-muted-foreground">{t('domain.dns.sslNote')}</p>
      </details>
    </div>
  );
}
