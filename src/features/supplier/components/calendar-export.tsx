import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { PlainSection } from '@/components/shared/calm';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { revokeSupplierCalendarExport, rotateSupplierCalendarExport } from '@/services/supplier-api';
import type { CalendarSyncStatus } from '@/types/supplier';

export function CalendarExportStatus({ status }: { status: CalendarSyncStatus }) {
  const { t, i18n } = useTranslation();
  const read = status.exportReadAt;
  if (!status.exportEnabled) return <span>{t('supplier.exportOff')}</span>;
  if (!read || !Number.isFinite(Date.parse(read))) return <span>{t('supplier.exportWaiting')}</span>;
  return (
    <span>
      {t('supplier.exportRead')}{' '}
      <time dateTime={read}>
        {new Intl.DateTimeFormat(i18n.language, {
          timeZone: 'Europe/Rome', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
        }).format(new Date(read))}
      </time>
    </span>
  );
}

export function CalendarExport({ status, refresh }: { status: CalendarSyncStatus; refresh: () => void }) {
  const enabled = !!status.exportEnabled;
  const { t } = useTranslation();
  const client = useQueryClient();
  const [url, setUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<'rotate' | 'revoke' | null>(null);

  const update = async (revoke: boolean) => {
    setSaving(true);
    try {
      if (revoke) {
        await revokeSupplierCalendarExport();
        setUrl('');
        toast.success(t('supplier.exportRevoked'));
      } else {
        setUrl(await rotateSupplierCalendarExport());
      }
      await client.cancelQueries({ queryKey: ['supplier', 'calendar-sync'] });
      client.setQueryData<CalendarSyncStatus>(['supplier', 'calendar-sync'], (status) =>
        status ? { ...status, exportEnabled: !revoke, exportReadAt: null } : status,
      );
    } catch {
      toast.error(t('supplier.exportError'));
    } finally {
      setSaving(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success(t('supplier.exportCopied'));
    } catch {
      toast.error(t('supplier.exportCopyManually'));
    }
  };

  const action = confirm === 'revoke' ? t('supplier.exportRevoke') : t('supplier.exportRotate');
  return (
    <PlainSection title={t('supplier.exportCalendar')}>
      <p className="font-medium" role="status"><CalendarExportStatus status={status} /></p>
      <p className="text-foreground/70">{t('supplier.exportInstructions')}</p>
      {enabled && url && (
        <div className="mt-3 space-y-2">
          <p role="status">{t('supplier.exportOnce')}</p>
          <div className="flex flex-wrap gap-2">
            <Input className="min-w-0 flex-1" aria-label={t('supplier.exportCalendar')} value={url} readOnly onFocus={(event) => event.target.select()} />
            <Button onClick={() => void copy()}>{t('supplier.exportCopy')}</Button>
          </div>
        </div>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {enabled ? (
          <>
            <Button variant="outline" disabled={saving} onClick={refresh}>{t('supplier.exportCheck')}</Button>
            <Button variant="outline" disabled={saving} onClick={() => setConfirm('rotate')}>{t('supplier.exportRotate')}</Button>
            <Button variant="outline" disabled={saving} onClick={() => setConfirm('revoke')}>{t('supplier.exportRevoke')}</Button>
          </>
        ) : (
          <Button disabled={saving} onClick={() => void update(false)}>{t('supplier.exportCreate')}</Button>
        )}
      </div>
      <ConfirmationDialog
        open={confirm !== null}
        onOpenChange={(open) => { if (!open) setConfirm(null); }}
        title={action}
        description={t('supplier.exportConfirm')}
        confirmLabel={action}
        isLoading={saving}
        onConfirm={() => update(confirm === 'revoke')}
      />
    </PlainSection>
  );
}
