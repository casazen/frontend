import { useState } from 'react';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { fetchInterventions } from '@/api/service-requests.api';
import { csvFileName, csvSeparatorFor, downloadCsv, listToCsv } from '@/components/shared/list-view/list-csv';
import type { ListState } from '@/components/shared/list-view/list-state';
import type { ListDefinition } from '@/components/shared/list-view/list-types';
import { Button } from '@/components/ui/button';
import { getProblemMessage } from '@/lib/api-errors';
import type { ServiceRequest } from '@/types/service-request';
import { interventionListParams } from './intervention-model';

const PAGE_SIZE = 100;
const MAX_PAGES = 20;

/** «Esporta»: every intervention the filters of the moment leave, not only the page on the screen. */
export function ExportInterventions({ list, state, bookingId }: { list: ListDefinition<ServiceRequest>; state: ListState; bookingId?: string }) {
  const { t, i18n } = useTranslation();
  const [busy, setBusy] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      const params = interventionListParams(state, { bookingId });
      const rows: ServiceRequest[] = [];
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        const answer = await fetchInterventions({ ...params, page, pageSize: PAGE_SIZE });
        rows.push(...answer.items);
        if (answer.items.length < PAGE_SIZE || rows.length >= answer.total) break;
      }
      downloadCsv(csvFileName(list), listToCsv(list.columns, rows, csvSeparatorFor(list, i18n.language)));
      toast.success(t('listView.export.done', { count: rows.length }));
    } catch (error) {
      toast.error(getProblemMessage(error, t) ?? t('interventions.list.loadError'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button type="button" variant="outline" size="sm" className="bg-card max-md:hidden" loading={busy} onClick={() => void run()} data-testid="interventions-export">
      <Download aria-hidden="true" className="size-4" />
      {t('desk.export')}
    </Button>
  );
}
