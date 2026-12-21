import { useState } from 'react';
import { Plus, Receipt, Settings2 } from 'lucide-react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { Tabs } from '@/components/ui/tabs';
import { ServicePageHeader } from '@/features/supplier/components/service-page-header';
import { useFiscalDelegation } from '@/queries/use-fiscal-delegation';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { SupplierMoneyTabs } from '@/features/supplier/components/supplier-money-tabs';
import { SupplierDeadlines } from './supplier-deadlines';
import { SupplierDocuments, SupplierXmlArchive } from './supplier-documents';
import { SupplierDraftDialog, type SupplierDraftTarget } from './supplier-draft-dialog';
import { useInvoiceAccess } from './use-invoice-access';

const settings = '/app/supplier/settings?tab=fatturazione';

function useInvoicesTitle() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  return flags.supplierPortalLayout ? t('nav.supplierMoney') : t('nav.supplierInvoices');
}

function MoneyTabs() {
  const { flags } = useFeatureFlags();
  return flags.supplierPortalLayout ? <SupplierMoneyTabs /> : null;
}

export function SupplierInvoicesPage() {
  const { t } = useTranslation();
  const title = useInvoicesTitle();
  const delegation = useFiscalDelegation(true);
  if (delegation.isPending || !delegation.isFetchedAfterMount) return <SkeletonLine lines={5} label={t('eInvoice.tab')} />;
  if (delegation.isError || !delegation.data.addonActive) return (
    <div className="space-y-6">
      <ServicePageHeader icon={Receipt} title={title} crumbs="auto" />
      <MoneyTabs />
      {delegation.isError && <Alert variant="warning" action={
        <Button asChild variant="outline"><Link to={settings}>{t('supplierInvoices.settings')}</Link></Button>
      }>{t('eInvoice.loadError')}</Alert>}
      <SupplierXmlArchive />
    </div>
  );
  return <Invoices canSubmit={delegation.data.canSubmit} />;
}

function Invoices({ canSubmit }: { canSubmit: boolean }) {
  const { t } = useTranslation();
  const title = useInvoicesTitle();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const free = params.get('tab') === 'libere';
  const [target, setTarget] = useState<SupplierDraftTarget>();
  const { channel, profile, issuer, regime, enabled } = useInvoiceAccess(canSubmit);
  return (
    <div className="w-full min-w-0 space-y-6">
      <ServicePageHeader icon={Receipt} title={title} description={t('supplierInvoices.description')}
        crumbs="auto" action={
          <div className="flex min-w-0 flex-wrap gap-2 [&_a]:h-auto [&_a]:min-h-11 [&_a]:whitespace-normal">
            <Button asChild variant="outline"><Link to={settings}><Settings2 aria-hidden="true" />{t('supplierInvoices.settings')}</Link></Button>
            {enabled && <Button onClick={() => setTarget({})}><Plus aria-hidden="true" />{t('admin.draft.new')}</Button>}
          </div>
        } />
      <MoneyTabs />
      {channel.isPending || profile.isPending ? <SkeletonLine lines={2} label={t('eInvoice.title')} />
        : !enabled ? <Alert variant="warning">
          {t(channel.isError || profile.isError ? 'eInvoice.loadError'
            : issuer?.active && issuer.remaining < 1 ? 'supplierInvoices.exhausted' : 'supplierInvoices.complete')}
        </Alert> : (
          <Alert variant={channel.data?.sandbox ? 'warning' : 'info'} title={t(channel.data?.sandbox ? 'admin.draft.test' : 'eInvoice.active')}>
            {channel.data?.sandbox && <p>{t('admin.draft.testHint')}</p>}
            {t('supplierInvoices.remaining', { name: issuer.name, remaining: issuer.remaining, total: issuer.included + issuer.extra })}
          </Alert>
        )}
      <Tabs label={t('eInvoice.documents')} value={free ? 'libere' : 'servizi'} items={[
        { value: 'servizi', label: t('supplierInvoices.services') },
        { value: 'libere', label: t('supplierInvoices.free') },
      ]} className="space-y-4">
        <SupplierDocuments key={free ? 'free' : 'services'} free={free} canSubmit={enabled} onEdit={setTarget} />
      </Tabs>
      {!free && <SupplierDeadlines />}
      {enabled && target && <SupplierDraftDialog target={target} issuer={issuer.name} regime={regime}
        onClose={() => setTarget(undefined)} onIssued={() => { setTarget(undefined); navigate('?tab=libere'); }} />}
    </div>
  );
}
