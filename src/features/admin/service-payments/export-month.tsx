import { DESK_DIALOG } from '@/components/ui/dialog-look';
import { cn } from '@/lib/utils';
import { useId, useState } from 'react';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { AdminServicePaymentsApi } from '@/api/admin-service-payments.api';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { getProblemMessage } from '@/lib/api-errors';
import { saveBlobAs, withJsonErrorBody } from '@/lib/file-download';
import { todayInRome } from '@/lib/stay-dates';

/** «Esporta il mese»: the commissions of one month, as the file the accountant works on. */
export function ExportMonth() {
  const { t } = useTranslation();
  const id = useId();
  const current = todayInRome().slice(0, 7);
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(current);
  const [busy, setBusy] = useState(false);
  const key = 'admin.servicePayments.export';

  const run = async () => {
    setBusy(true);
    try {
      saveBlobAs(await AdminServicePaymentsApi.exportMonth(month), `casazen-fornitori-${month}.csv`);
      setOpen(false);
    } catch (error) {
      toast.error(getProblemMessage(await withJsonErrorBody(error), t) ?? t(`${key}.error`));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button type="button" variant="outline" size="sm" className="bg-card" onClick={() => setOpen(true)} data-testid="service-payments-export">
        <Download aria-hidden="true" className="size-4" />
        {t(`${key}.open`)}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className={cn(DESK_DIALOG, 'sm:max-w-md')}>
          <DialogHeader>
            <DialogTitle>{t(`${key}.open`)}</DialogTitle>
            <DialogDescription>{t(`${key}.text`)}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <label htmlFor={id} className="text-sm font-semibold">{t(`${key}.month`)}</label>
            <Input id={id} type="month" max={current} value={month} onChange={(event) => setMonth(event.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" loading={busy} disabled={busy || !/^\d{4}-\d{2}$/.test(month)} onClick={() => void run()} data-testid="service-payments-export-run">
              {t(`${key}.run`)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
