import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Download, Lock } from 'lucide-react';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Button } from '@/components/ui/button';
import { useSeePlanPath } from '@/features/settings-center/use-see-plan-path';
import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useBookingFiscalDocuments, useDownloadFiscalDocument } from '@/queries/use-fiscal-documents';
import { useFiscalDocumentsOn } from '../../lib/fiscal-documents-on';
import { PaymentPanel } from './payment-panel';

const WITH_XML = new Set(['Invoice', 'CreditNote']);

export function SdiPanel({ bookingId }: { bookingId: string }) {
  const { t } = useTranslation();
  const included = useCommercialModule('sdi');
  const documentsOn = useFiscalDocumentsOn();
  const shown = documentsOn && !included;
  const documents = useBookingFiscalDocuments(bookingId, { enabled: shown });
  const download = useDownloadFiscalDocument();
  const seePlan = useSeePlanPath();
  if (!shown) return null;
  const withXml = (documents.data ?? []).filter((document) => document.status === 'Issued' && WITH_XML.has(document.kind));
  return (
    <PaymentPanel id="booking-sdi" dashed icon={Lock} title={t('bookingWorkspace.sdi.title')}
      action={<StatusPill tone="neutral" icon={Lock}>{t('settingsCenter.notIncluded.state')}</StatusPill>}>
      <p className="text-sm">{t('bookingWorkspace.sdi.text')}</p>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {withXml.map((document) => (
          <Button key={document.id} type="button" size="sm" variant="outline" className="pointer-coarse:min-h-11" disabled={download.isPending}
            onClick={() => download.mutate({ document: { id: document.id, source: 'CasaZen', number: document.number }, format: 'xml' })}>
            <Download aria-hidden="true" className="size-4" />{withXml.length > 1 && document.number ? t('bookingWorkspace.sdi.downloadOf', { number: document.number }) : t('bookingWorkspace.sdi.download')}
          </Button>
        ))}
        {withXml.length === 0 && <span className="text-xs text-muted-foreground">{t('bookingWorkspace.sdi.noXml')}</span>}
        <Link to={seePlan} className="text-[0.8125rem] font-semibold hover:underline">{t('bookingWorkspace.sdi.seePlan')}</Link>
      </div>
    </PaymentPanel>
  );
}
