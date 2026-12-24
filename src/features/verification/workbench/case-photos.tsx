import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertCircle, ImagePlus, Maximize, ShieldCheck } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Segmented } from '@/components/ui/segmented';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { cn } from '@/lib/utils';
import type { IdentityEvidenceItem, VerificationCase } from '@/types/verification.types';
import { EvidenceImage } from './evidence-image';
import { defaultComparison, evidenceLabelKey, evidenceSourceKey, isDocument, isFace } from './workbench-model';

const VIEWS = ['face', 'document'] as const;
type PhotoView = (typeof VIEWS)[number];

interface Slot {
  side: 'document' | 'face' | 'front' | 'back';
  photo?: IdentityEvidenceItem;
}

function Photo({ bookingId, slot, large }: { bookingId: string; slot: Slot; large?: boolean }) {
  const { t, i18n } = useTranslation();
  const frame = large ? 'h-[min(70dvh,48rem)] w-full' : 'h-[150px] w-full md:h-[243px]';
  return (
    <figure className="min-w-0 space-y-1.5" data-testid={large ? undefined : `workbench-compare-${slot.side}`}>
      {slot.photo ? (
        <EvidenceImage bookingId={bookingId} item={slot.photo} className={frame} />
      ) : (
        <div className={cn('flex items-center justify-center rounded-lg border border-dashed border-border p-4 text-center text-sm text-muted-foreground', frame)}>
          {t('verification.workbench.photos.missing')}
        </div>
      )}
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs">
        <span className="font-semibold">{t(slot.photo ? evidenceLabelKey(slot.photo.kind) : `verification.workbench.photos.side.${slot.side}`)}</span>
        {slot.photo ? (
          <span className="text-muted-foreground">
            {t(evidenceSourceKey(slot.photo.source))} · {formatRomeDateTime(slot.photo.createdAt, i18n.language, { hour: '2-digit', minute: '2-digit' })}
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}

export function CasePhotos({ item, onAdd }: { item: VerificationCase; onAdd: () => void }) {
  const { t, i18n } = useTranslation();
  const phone = useMediaQuery(PHONE_QUERY);
  const initial = useMemo(() => defaultComparison(item.evidence), [item.evidence]);
  const [picked, setPicked] = useState<{ face?: string; document?: string }>({});
  const [chosenView, setView] = useState<PhotoView | null>(null);
  const [large, setLarge] = useState(false);

  const find = (id: string | undefined) => item.evidence.find((photo) => photo.id === id);
  const face = find(picked.face) ?? find(initial.face);
  const document = find(picked.document) ?? find(initial.document);
  const back = item.evidence.find((photo) => photo.kind === 'documentBack');
  const front = item.evidence.find((photo) => photo.kind === 'documentFront') ?? item.evidence.find((photo) => isDocument(photo) && photo !== back);
  const view = chosenView ?? (!face && back ? 'document' : 'face');
  const slots: Slot[] = view === 'face'
    ? [{ side: 'document', photo: document }, { side: 'face', photo: face }]
    : [{ side: 'front', photo: front }, { side: 'back', photo: back }];
  const inTheViews = new Set([face, document, front, back].map((photo) => photo?.id));
  const others = item.evidence.some((photo) => !inTheViews.has(photo.id));

  const add = (
    <Button type="button" variant="outline" size="sm" onClick={onAdd} data-testid="workbench-add-photo">
      <ImagePlus aria-hidden="true" className="size-4" />
      {t('verification.workbench.photos.add')}
    </Button>
  );

  if (item.evidence.length === 0) {
    return (
      <Alert variant="info" icon={AlertCircle} title={t('verification.workbench.photos.none')} action={add}>
        {t('verification.workbench.photos.noneHint')}
      </Alert>
    );
  }

  return (
    <section aria-label={t('verification.workbench.photos.title')} className="space-y-3">
      {phone ? (
        <div role="group" aria-label={t('verification.workbench.photos.title')} className="flex overflow-hidden rounded-lg border border-[var(--stone-400)]">
          {VIEWS.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={view === option}
              onClick={() => setView(option)}
              data-testid={`workbench-photos-${option}`}
              className={cn(
                'min-h-11 flex-1 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring',
                view === option ? 'bg-(--ink-700) text-white' : 'bg-card',
              )}
            >
              {t(`verification.workbench.photos.${option}`)}
            </button>
          ))}
          <button
            type="button"
            aria-label={t('verification.workbench.photos.fullScreen')}
            onClick={() => setLarge(true)}
            data-testid="workbench-photos-large"
            className="grid min-h-11 w-11 shrink-0 place-items-center border-s border-[var(--stone-400)] bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          >
            <Maximize aria-hidden="true" className="size-4" />
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Segmented<PhotoView>
            label={t('verification.workbench.photos.title')}
            value={view}
            onValueChange={setView}
            options={VIEWS.map((option) => ({ value: option, label: t(`verification.workbench.photos.view.${option}`), testId: `workbench-photos-${option}` }))}
          />
          <Button type="button" variant="outline" size="sm" onClick={() => setLarge(true)} data-testid="workbench-photos-large">
            {t('verification.workbench.photos.fullScreen')}
          </Button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 md:gap-3">
        {slots.map((slot) => <Photo key={slot.side} bookingId={item.bookingId} slot={slot} />)}
      </div>

      {others ? (
        <ul className="flex gap-2 overflow-x-auto p-1" aria-label={t('verification.workbench.photos.all')}>
          {item.evidence.map((photo) => {
            const selected = slots.some((slot) => slot.photo?.id === photo.id);
            const label = t(evidenceLabelKey(photo.kind));
            return (
              <li key={photo.id} className="w-24 shrink-0">
                <button
                  type="button"
                  aria-pressed={selected}
                  aria-label={t('verification.workbench.photos.compare', { label })}
                  onClick={() => {
                    setView('face');
                    setPicked((previous) => (isFace(photo) ? { ...previous, face: photo.id } : { ...previous, document: photo.id }));
                  }}
                  className={cn('block w-full rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', selected && 'ring-2 ring-primary')}
                >
                  <EvidenceImage bookingId={item.bookingId} item={photo} className="aspect-square w-full" fit="cover" />
                </button>
                <p className="mt-1 truncate text-xs font-medium">{label}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {t(evidenceSourceKey(photo.source))} · {formatRomeDateTime(photo.createdAt, i18n.language, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                </p>
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex min-w-48 flex-1 items-start gap-2 text-xs text-muted-foreground">
          <ShieldCheck aria-hidden="true" className="mt-px size-4 shrink-0 max-md:hidden" />
          {t('verification.workbench.photos.retention')}
        </p>
        {add}
      </div>

      <Dialog open={large} onOpenChange={setLarge}>
        <DialogContent className="max-w-[min(96vw,80rem)]" data-testid="workbench-photos-dialog">
          <DialogHeader>
            <DialogTitle>{t(`verification.workbench.photos.view.${view}`)}</DialogTitle>
          </DialogHeader>
          {large ? (
            <div className="grid gap-4 md:grid-cols-2">
              {slots.map((slot) => <Photo key={slot.side} bookingId={item.bookingId} slot={slot} large />)}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}
