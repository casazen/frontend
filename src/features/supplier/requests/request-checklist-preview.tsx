import { useTranslation } from 'react-i18next';
import { Square } from 'lucide-react';
import { PlainSection } from '@/components/shared/calm';
import { checklistLabel } from '@/features/service-requests/lib/work-proof';
import type { SupplierServiceRequest } from '@/types/service-request';

// Before the take the supplier reads what the job asks, the host's own points included, and what it will have to send to close it.
export function RequestChecklistPreview({ request }: { request: SupplierServiceRequest }) {
  const { t } = useTranslation();
  const items = request.checklist ?? [];
  if (request.status !== 'Richiesto' || items.length === 0) return null;
  const kind = request.proofKind ?? 'OnSite';
  const before = request.requiredBeforePhotos ?? 0;
  const after = request.requiredAfterPhotos ?? 0;
  const photos = [
    before > 0 ? t('supplier.requests.preview.before', { count: before }) : null,
    after > 0 ? t(`supplier.requests.preview.after.${kind}`, { count: after }) : null,
  ].filter(Boolean) as string[];
  const closing = photos.length > 0 ? t('supplier.requests.preview.closeWithPhotos', { photos: photos.join(t('supplier.requests.preview.and')) }) : t('supplier.requests.preview.close');

  return (
    <PlainSection title={t('supplier.requests.preview.title')} className="rounded-xl bg-card p-4 ring-1 ring-inset ring-border" data-testid="supplier-request-checklist-preview">
      <p className="rounded-lg bg-muted/60 p-3 text-sm" data-testid="supplier-request-checklist-preview-close">
        {closing}
      </p>
      <ul role="list" className="space-y-1.5" aria-label={t('supplier.requests.preview.listLabel')}>
        {items.map((item) => {
          const fromClient = Boolean(item.label?.trim());
          return (
            <li key={item.id} className="flex min-h-11 items-start gap-3 rounded-lg px-3 py-2 ring-1 ring-inset ring-border" data-from-client={fromClient}>
              <Square aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-foreground/50" />
              <span className="min-w-0 flex-1 break-words">{checklistLabel(item, t)}</span>
              {fromClient ? <span className="shrink-0 text-xs text-foreground/70">{t('supplier.requests.preview.fromClient')}</span> : null}
            </li>
          );
        })}
      </ul>
    </PlainSection>
  );
}
