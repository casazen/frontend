import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { checklistItemKey, workProofPercent, workProofProgress } from '@/features/service-requests/lib/work-proof';
import type { WorkProofDraft } from './use-work-proof-draft';

export function WorkProofSection({ draft, disabled }: { draft: WorkProofDraft; disabled: boolean }) {
  const { t } = useTranslation();
  const { status } = draft;
  const progress = workProofProgress(status, t);

  return (
    <div className="space-y-4" data-testid="work-proof-section">
      <div className="space-y-1">
        <p className="text-sm font-medium">{progress}</p>
        <Progress value={workProofPercent(status)} aria-hidden />
      </div>

      {status.requiredBefore > 0 && (
        <PhotoField id="work-proof-before" label={t('workProof.supplier.beforePhotos')}
          hint={t('workProof.supplier.beforeHint', { required: status.requiredBefore, count: status.countedBefore })}
          addLabel={t('workProof.supplier.addBefore')} canAdd={draft.canAddPhotos} disabled={disabled}
          onAdd={(files) => draft.addPhotos(files, 'Before')} />
      )}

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
        <PhotoField id="work-proof-after" label={t(`workProof.supplier.afterPhotosKind.${status.kind}`)}
          hint={t('workProof.supplier.afterHint', { required: status.requiredPhotos, count: status.countedAfter })}
          addLabel={t('workProof.supplier.addAfter')} canAdd={draft.canAddPhotos} disabled={disabled}
          onAdd={(files) => draft.addPhotos(files, 'After')} />
      )}

      {status.kind === 'GuestService' && <p className="text-sm text-muted-foreground">{t('workProof.guestNote')}</p>}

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

interface PhotoFieldProps {
  id: string;
  label: string;
  hint: string;
  addLabel: string;
  canAdd: boolean;
  disabled: boolean;
  onAdd: (files: File[]) => void;
}

function PhotoField({ id, label, hint, addLabel, canAdd, disabled, onAdd }: PhotoFieldProps) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <p className="text-sm text-muted-foreground">{hint}</p>
      {canAdd && (
        <input id={id} type="file" multiple accept="image/jpeg,image/png,image/webp"
          capture="environment" disabled={disabled} aria-label={addLabel}
          onChange={(event) => {
            onAdd(Array.from(event.target.files ?? []));
            event.target.value = '';
          }} />
      )}
    </div>
  );
}
