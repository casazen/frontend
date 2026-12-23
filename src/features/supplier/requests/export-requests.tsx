import { useState } from 'react';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { fetchSupplierInbox } from '@/services/supplier-api';
import { csvFileName, csvSeparatorFor, downloadCsv, listToCsv } from '@/components/shared/list-view/list-csv';
import type { ListState } from '@/components/shared/list-view/list-state';
import type { ListDefinition } from '@/components/shared/list-view/list-types';
import { Button } from '@/components/ui/button';
import { getProblemMessage } from '@/lib/api-errors';
import type { SupplierServiceRequest } from '@/types/service-request';
import { inboxParamsOf } from './supplier-requests-list';

const PAGE_SIZE = 50;
const MAX_PAGES = 40;

/** «Esporta CSV»: every request the filters of the moment leave, not only the page on the screen. */
export function ExportRequests({ list, state, clientId }: { list: ListDefinition<SupplierServiceRequest>; state: ListState; clientId?: string }) {
  const { t, i18n } = useTranslation();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const params = inboxParamsOf(state, PAGE_SIZE, clientId);
      const rows: SupplierServiceRequest[] = [];
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        const answer = await fetchSupplierInbox({ ...params, page });
        rows.push(...answer.items);
        if (answer.items.length === 0 || rows.length >= answer.total) break;
      }
      downloadCsv(csvFileName(list), listToCsv(list.columns, rows, csvSeparatorFor(list, i18n.language)));
      toast.success(t('listView.export.done', { count: rows.length }));
    } catch (error) {
      toast.error(getProblemMessage(error, t) ?? t('supplier.requests.list.loadError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button type="button" variant="outline" size="sm" className="bg-card max-md:hidden" loading={busy} onClick={() => void run()} data-testid="supplier-inbox-export">
      <Download aria-hidden="true" className="size-4" />
      {t('supplier.requests.list.export')}
    </Button>
  );
}
