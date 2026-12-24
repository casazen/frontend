import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { alloggiatiApi } from '@/api/alloggiati.api';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { getProblemMessage } from '@/lib/api-errors';
import { saveBlobAs } from '@/lib/file-download';
import { todayInRome } from '@/lib/stay-dates';

/** Opens on the period of the filters; without one, on the current month. */
export function RegisterExport({ from, to, propertyId }: { from: string; to: string; propertyId?: string }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState({ from: '', to: '' });
  const download = useMutation({
    mutationFn: () => alloggiatiApi.exportRegister({ ...period, propertyId }),
    onSuccess: (file) => saveBlobAs(file, `registro-alloggiati-${period.from}-${period.to}.csv`),
    onError: (error) => toast.error(getProblemMessage(error, t) ?? t('alloggiatiPage.register.failed')),
  });
  const show = () => {
    const today = todayInRome();
    const end = to || (from && from > today ? from : today);
    setPeriod({ from: from || `${end.slice(0, 7)}-01`, to: end });
    setOpen(true);
  };
  const valid = period.from !== '' && period.to !== '' && period.from <= period.to;

  return (
    <>
      <Button type="button" variant="outline" size="sm" className="pointer-coarse:min-h-11" onClick={show} data-testid="alloggiati-register-export">
        <Download aria-hidden="true" className="size-4" />
        {t('alloggiatiPage.register.button')}
      </Button>
      <ConfirmationDialog
        open={open}
        onOpenChange={setOpen}
        title={t('alloggiatiPage.register.title')}
        description={t('alloggiatiPage.register.description')}
        confirmLabel={t('alloggiatiPage.register.confirm')}
        isLoading={download.isPending}
        confirmDisabled={!valid}
        onConfirm={async () => {
          await download.mutateAsync();
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('alloggiatiPage.register.from')}>
            <Input type="date" required value={period.from} max={period.to || undefined} onChange={(event) => setPeriod({ ...period, from: event.target.value })} data-testid="alloggiati-register-from" />
          </Field>
          <Field label={t('alloggiatiPage.register.to')}>
            <Input type="date" required value={period.to} min={period.from || undefined} onChange={(event) => setPeriod({ ...period, to: event.target.value })} data-testid="alloggiati-register-to" />
          </Field>
        </div>
      </ConfirmationDialog>
    </>
  );
}
