import { useRef } from 'react';
import { Upload } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { DeskPhotoTile } from '@/components/shared/desk/desk';
import { DeskPhotos } from '@/features/service-requests/lib/request-photos';
import { deskTime } from '@/lib/desk-when';
import type { ServiceRequestWorkPhoto } from '@/types/service-request';
import { checklistLabel, workProofProgress } from '@/features/service-requests/lib/work-proof';
import type { WorkProofDraft } from './use-work-proof-draft';

export function WorkProofSection({ draft, photos, disabled }: { draft: WorkProofDraft; photos: readonly ServiceRequestWorkPhoto[]; disabled: boolean }) {
  const { t, i18n } = useTranslation();
  const { status } = draft;
  const progress = workProofProgress(status, t);

  return (
    <div className="space-y-4" data-testid="work-proof-section">
      <p role="status" className="sr-only">{progress}</p>

      {status.requiredBefore > 0 && (
        <PhotoField id="work-proof-before" photos={photos.filter((photo) => photo.phase === 'Before')} added={draft.added.Before} label={t('workProof.supplier.beforePhotos')}
          hint={t('workProof.supplier.beforeHint', { required: status.requiredBefore, count: status.countedBefore })}
          addLabel={t('workProof.supplier.addBefore')} canAdd={draft.canAddPhotos} disabled={disabled}
          onAdd={(files) => draft.addPhotos(files, 'Before')} />
      )}

      <fieldset className="space-y-1">
        <legend className="mb-1 text-[13px] font-semibold">{t('workProof.supplier.list')}</legend>
        {status.items.map((item) => (
          <Label key={item.id} htmlFor={`checklist-${item.id}`}
            className="flex min-h-11 cursor-pointer items-center gap-3 py-1 font-normal">
            <Checkbox id={`checklist-${item.id}`} checked={item.done} disabled={disabled}
              onCheckedChange={() => draft.toggle(item)} />
            <span>{checklistLabel(item, t)}</span>
            {item.done && item.doneAt ? <span className="text-xs text-muted-foreground" aria-hidden="true">{deskTime(item.doneAt, i18n.language)}</span> : null}
          </Label>
        ))}
      </fieldset>

      {status.requiredPhotos > 0 && (
        <PhotoField id="work-proof-after" photos={photos.filter((photo) => photo.phase !== 'Before')} added={draft.added.After} label={t(`workProof.supplier.afterPhotosKind.${status.kind}`)}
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
      <div aria-live="polite">
        {status.ready
          ? <p className="text-xs text-muted-foreground">{t('workProof.supplier.ready')}</p>
          : status.openItems.length > 0
            ? <Alert variant="warning">{t('workProof.supplier.openItems', { items: status.openItems.map((item) => checklistLabel(item, t)).join(', ') })}</Alert>
            : null}
      </div>
    </div>
  );
}

interface PhotoFieldProps {
  id: string;
  label: string;
  hint: string;
  photos: readonly ServiceRequestWorkPhoto[];
  added: number;
  addLabel: string;
  canAdd: boolean;
  disabled: boolean;
  onAdd: (files: File[]) => void;
}

function PhotoField({ id, label, hint, addLabel, canAdd, disabled, photos, added, onAdd }: PhotoFieldProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className="text-[13px] font-semibold">{label}</Label>
      {photos.length + added > 0 ? (
        <div className="grid grid-cols-4 gap-2 max-sm:grid-cols-3 [&_ul]:contents">
          {photos.length > 0 ? <DeskPhotos large photos={photos.map((photo) => ({ id: photo.id, url: photo.url }))} title={label} description={label} testId={`${id}-photos`} /> : null}
          {Array.from({ length: added }, (_, index) => <DeskPhotoTile key={index} large label={label} />)}
        </div>
      ) : null}
      {canAdd && (
        <>
          <Button type="button" variant="outline" size="sm" className="w-full pointer-coarse:min-h-11" disabled={disabled} onClick={() => input.current?.click()}>
            <Upload aria-hidden="true" className="size-4" />{addLabel}
          </Button>
          <input ref={input} id={id} type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1}
            capture="environment" disabled={disabled} aria-label={addLabel}
            onChange={(event) => {
              onAdd(Array.from(event.target.files ?? []));
              event.target.value = '';
            }} />
        </>
      )}
      <p className="text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}
