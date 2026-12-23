import { isAxiosError } from 'axios';
import { ClipboardList, SearchX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { ServicePageHeader } from '@/features/supplier/components/service-page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { DeskHeader } from '@/components/shared/desk/desk-header';
import { ErrorState } from '@/components/shared/error-state';
import { SkeletonLine } from '@/components/ui/skeleton';
import { requestCode } from '@/lib/desk-when';
import { useSupplierInboxItem } from '@/queries/supplier/use-inbox';
import { isInquiry } from './inquiry/inquiry-model';
import { InquiryMessages } from './inquiry/inquiry-messages';
import { RequestInvoice } from './invoicing/request-invoice';
import { INBOX_PATH, phaseOf, requestTitle } from './requests/request-model';
import { RequestDetails } from './requests/request-parts';
import { SupplierStatePill } from './requests/supplier-state-pill';
import { useRequestActions, type RequestActions } from './requests/use-request-actions';
import { useSupplierDesk } from './requests/use-supplier-desk';
import type { SupplierServiceRequestDetail } from '@/types/service-request';
import { supplierPlaceLabel } from '@/features/service-requests/lib/place';

export function SupplierRequestDetailPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const { data: request, isLoading, isError, error, refetch } = useSupplierInboxItem(id);
  const actions = useRequestActions(() => void refetch());

  if (isLoading) {
    return (
      <div className="min-w-0 space-y-6" data-testid="supplier-request-loading" aria-busy="true">
        <ServicePageHeader icon={ClipboardList} title={t('supplier.requests.requestTitle')} crumbs="auto" />
        <SkeletonLine lines={8} label={t('supplier.requests.loading')} />
      </div>
    );
  }

  if (isError || !request) {
    const notFound = isAxiosError(error) && error.response?.status === 404;
    return (
      <div className="min-w-0 space-y-6">
        <ServicePageHeader icon={ClipboardList} title={t('supplier.requests.requestTitle')} crumbs="auto" />
        {notFound ? (
          <div data-testid="supplier-request-not-found">
            <EmptyState
              icon={SearchX}
              title={t('supplier.requests.notFound.title')}
              description={t('supplier.requests.notFound.description')}
              action={{ label: t('supplier.requests.notFound.back'), href: INBOX_PATH }}
            />
          </div>
        ) : (
          <ErrorState testId="supplier-request-error" title={t('supplier.requests.loadError')} error={error} onRetry={() => void refetch()} />
        )}
      </div>
    );
  }

  return <RequestPage request={request} actions={actions} />;
}

function RequestPage({ request, actions }: { request: SupplierServiceRequestDetail; actions: RequestActions }) {
  const { t } = useTranslation();
  const desk = useSupplierDesk(request, actions, { onPage: true });
  const title = requestTitle(request, t);
  return (
    <div className="min-w-0 space-y-5 xl:px-2" data-testid="supplier-request-detail">
      <div className="space-y-2">
        <nav aria-label={t('supplier.requests.title')} className="flex flex-wrap items-center gap-1.5 text-sm text-muted-foreground">
          <Link to={INBOX_PATH} className="hover:underline">{t('supplier.requests.title')}</Link>
          <span aria-hidden="true">›</span>
          <span className="font-medium text-foreground">{title}</span>
        </nav>
        <DeskHeader
          title={title}
          pill={<SupplierStatePill request={request} data-testid="supplier-request-state" />}
          description={[requestCode(request.id), request.clientName, supplierPlaceLabel(request, t)].filter(Boolean).join(' · ')}
        />
      </div>
      <div className="overflow-clip rounded-lg border bg-card">
        <div className="p-4 md:p-5 lg:columns-2 lg:gap-10 [&>*]:mb-4 [&>*]:break-inside-avoid lg:[&>[data-testid=supplier-request-now]]:[column-span:all]">{desk.body}</div>
        {desk.footer ? <div className="flex flex-wrap justify-end gap-2 border-t bg-background px-4 py-3.5 max-md:[&>*]:flex-1 md:px-5">{desk.footer}</div> : null}
      </div>
      {isInquiry(request) ? <InquiryMessages request={request} actions={actions} /> : null}
      {phaseOf(request) === 'paid' ? <RequestInvoice key={request.id} request={request} /> : null}
      <RequestDetails request={request} />
      {actions.dialog}
    </div>
  );
}
