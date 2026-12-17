import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { checklistItemKey } from '@/features/service-requests/lib/work-proof';
import type { WorkProofDraft } from './use-work-proof-draft';

export function WorkProofSection({ draft, disabled }: { draft: WorkProofDraft; disabled: boolean }) {
  const { t } = useTranslation();
  const { status } = draft;
  const total = status.items.length + status.requiredPhotos;
  const done = status.done + Math.min(status.countedAfter, status.requiredPhotos);

  return (
    <div className="space-y-4" data-testid="work-proof-section">
      <div className="space-y-1">
        <p className="text-sm font-medium">
          {status.requiredPhotos > 0
            ? t('workProof.progress', { done: status.done, total: status.items.length, photos: Math.min(status.countedAfter, status.requiredPhotos), required: status.requiredPhotos })
            : t('workProof.progressNoPhotos', { done: status.done, total: status.items.length })}
        </p>
        <Progress value={total === 0 ? 100 : (done / total) * 100} aria-hidden />
      </div>

      <fieldset className="space-y-1">
        <legend className="mb-1 text-sm font-medium">{t('workProof.supplier.list')}</legend>
        {status.items.map((item) => (
          <Label key={item.id} htmlFor={`checklist-${item.id}`}
            className="flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 font-normal">
            <Checkbox id={`checklist-${item.id}`} checked={item.done} disabled={disabled}
              onCheckedChange={() => draft.toggle(item)} />
            <span>{t(checklistItemKey(item.id))}</span>
          </Label>
        ))}
      </fieldset>

      {status.requiredPhotos > 0 && (
        <div className="space-y-1">
          <Label htmlFor="work-proof-after">{t('workProof.supplier.afterPhotos')}</Label>
          <p className="text-sm text-muted-foreground">
            {t('workProof.supplier.afterHint', { required: status.requiredPhotos, count: status.countedAfter })}
          </p>
          {draft.canAddPhotos && (
            <input id="work-proof-after" type="file" multiple accept="image/jpeg,image/png,image/webp"
              capture="environment" disabled={disabled} aria-label={t('workProof.supplier.addAfter')}
              onChange={(event) => {
                draft.addAfterPhotos(Array.from(event.target.files ?? []));
                event.target.value = '';
              }} />
          )}
        </div>
      )}

      {draft.error && (
        <p role="alert" className="text-sm text-destructive">
          {t(draft.error === 'toggle' ? 'workProof.supplier.toggleError' : 'supplier.requests.evidence.error')}
        </p>
      )}
      <p className="text-sm text-muted-foreground" aria-live="polite">
        {status.ready
          ? t('workProof.supplier.ready')
          : status.openItems.length > 0
            ? t('workProof.supplier.openItems', { items: status.openItems.map((item) => t(checklistItemKey(item.id))).join(', ') })
            : null}
      </p>
    </div>
  );
}
