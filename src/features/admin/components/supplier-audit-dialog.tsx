import { AlertTriangle, Ban, RotateCcw, Send, XCircle, type LucideIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Monogram } from '@/components/shared/monogram';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { getProblemMessage } from '@/lib/api-errors';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useSupplierAudit } from '@/queries/supplier/use-admin';
import type { AdminSupplier, AdminSupplierAuditEntry } from '@/types/admin-suppliers';

const AUDIT_DATE_TIME: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
};

const ACTION_ICONS: Record<AdminSupplierAuditEntry['action'], LucideIcon> = {
  Suspended: Ban,
  Reactivated: RotateCcw,
  InviteResent: Send,
  InviteRevoked: XCircle,
};

export function SupplierAuditHistory({ orgId }: { orgId: string }) {
  const { t, i18n } = useTranslation();
  const { data, isLoading, isError, error, refetch } = useSupplierAudit(orgId);

  let body;
  if (isLoading) {
    body = (
      <div className="space-y-2" data-testid="supplier-audit-loading" aria-busy="true" aria-label={t('admin.suppliers.loading')}>
        <Skeleton className="h-12 w-full" />
        <Skeleton className="h-12 w-full" />
      </div>
    );
  } else if (isError || !data) {
    body = (
      <div className="flex flex-wrap items-center gap-3" role="alert" data-testid="supplier-audit-error">
        <AlertTriangle className="h-5 w-5 shrink-0 text-destructive" />
        <p className="flex-1 text-sm text-destructive">{getProblemMessage(error, t) ?? t('admin.suppliers.audit.loadError')}</p>
        <Button size="sm" variant="outline" onClick={() => void refetch()}>
          {t('admin.suppliers.retry')}
        </Button>
      </div>
    );
  } else if (data.length === 0) {
    body = (
      <p className="text-sm text-muted-foreground" data-testid="supplier-audit-empty">
        {t('admin.suppliers.audit.empty')}
      </p>
    );
  } else {
    body = (
      <ol className="space-y-3 border-l pl-4" data-testid="supplier-audit-list">
        {data.map((entry) => {
          const ActionIcon = ACTION_ICONS[entry.action] ?? AlertTriangle;
          return (
            <li key={entry.id} className="space-y-1" data-testid={`supplier-audit-${entry.id}`}>
              <p className="flex items-center gap-2 font-medium">
                <ActionIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" data-audit-action={entry.action} />
                {t(`admin.suppliers.audit.action.${entry.action}`)}
              </p>
              <p className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                {formatRomeDateTime(entry.occurredAt, i18n.language, AUDIT_DATE_TIME)} ·
                {entry.actorName ? <Monogram name={entry.actorName} className="size-6 rounded-full text-[0.6rem]" /> : null}
                <span className="min-w-0 break-words">{t('admin.suppliers.audit.by', { actor: entry.actorName ?? entry.actorUserId })}</span>
              </p>
              {entry.previousStatus && entry.newStatus && (
                <p className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                  <StatusBadge kind="supplier" status={entry.previousStatus} /> → <StatusBadge kind="supplier" status={entry.newStatus} />
                </p>
              )}
              {entry.reason && <p className="text-sm">{t('admin.suppliers.audit.reason', { reason: entry.reason })}</p>}
            </li>
          );
        })}
      </ol>
    );
  }

  return body;
}

export function SupplierAuditDialog({ supplier, onClose }: { supplier: AdminSupplier; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent data-testid="supplier-audit-dialog">
        <DialogHeader>
          <DialogTitle>{t('admin.suppliers.audit.title', { name: supplier.legalName })}</DialogTitle>
          <DialogDescription>{t('admin.suppliers.audit.description')}</DialogDescription>
        </DialogHeader>
        <div className="max-h-[60vh] overflow-y-auto"><SupplierAuditHistory orgId={supplier.orgId} /></div>
      </DialogContent>
    </Dialog>
  );
}
