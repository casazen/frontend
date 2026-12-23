import { DESK_DIALOG } from '@/components/ui/dialog-look';
import { cn } from '@/lib/utils';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { DeskSection } from '@/components/shared/desk/desk';
import { isFeatureEnabled } from '@/config/feature-flags';
import { REQUEST_PHOTO_MAX, sendRequestPhotos, type PendingPhoto } from '@/features/service-requests/lib/pending-photos';
import { DeskPhotos } from '@/features/service-requests/lib/request-photos';
import { RequestPhotosField } from '@/features/service-requests/lib/request-photos-field';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { todayInRome } from '@/lib/stay-dates';
import type { SendServiceRequestQuoteDto, SupplierServiceRequest } from '@/types/service-request';
import { emptyQuoteForm, payloadOf, problemsOf, quoteFormOf, type QuoteForm } from './quote-form';
import { QuoteLinesFields } from './quote-lines-fields';
import { requestWhen, workMinutes } from './request-model';

const T = 'supplier.requests.quote';

export function QuoteSheet({
  request,
  isPending,
  onCancel,
  onSubmit,
}: {
  request: SupplierServiceRequest;
  isPending: boolean;
  onCancel: () => void;
  onSubmit: (quote: SendServiceRequestQuoteDto) => void;
}) {
  const { t, i18n } = useTranslation();
  const decimal = i18n.language.startsWith('it') ? ',' : '.';
  const editing = Boolean(request.quote);
  const showcase = request.source === 'showcase';
  const [form, setForm] = useState<QuoteForm>(() => (request.quote ? quoteFormOf(request.quote, decimal) : emptyQuoteForm()));
  const [tried, setTried] = useState(false);

  const { flags } = useFeatureFlags();
  const withPhotos = isFeatureEnabled(flags, 'serviceRequestPhotos');
  const queryClient = useQueryClient();
  const mine = request.photos?.filter((photo) => photo.uploadedBy === 'Supplier') ?? [];
  const clients = request.photos?.filter((photo) => photo.uploadedBy === 'Host') ?? [];
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const [sending, setSending] = useState(false);

  const problems = problemsOf(form);
  const when = requestWhen(request, i18n.language, true);
  const whenText = [when.day, when.time].filter(Boolean).join(', ');

  const change = (patch: Partial<QuoteForm>) => setForm((current) => ({ ...current, ...patch }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (isPending || sending) return;
    setTried(true);
    if (!problems.valid) return;
    if (photos.length > 0) {
      setSending(true);
      const left = await sendRequestPhotos(request.id, 'supplier', photos);
      setSending(false);
      setPhotos(left);
      if (left.length < photos.length) void queryClient.invalidateQueries({ queryKey: ['supplier', 'inbox'] });
      if (left.length > 0) {
        toast.error(t('requestPhotos.quoteNotSent', { count: left.length }));
        return;
      }
    }
    onSubmit(payloadOf(form, workMinutes(request.scheduledStart, request.scheduledEnd)));
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className={cn(DESK_DIALOG, 'sm:max-w-xl')} data-testid="quote-sheet">
        <DialogHeader>
          <DialogTitle>{t(editing ? `${T}.titleEdit` : `${T}.title`)}</DialogTitle>
          <DialogDescription>{t(editing ? `${T}.introEdit` : `${T}.intro`)}</DialogDescription>
        </DialogHeader>

        <form onSubmit={(event) => void submit(event)} className="grid gap-5" noValidate>
          {clients.length > 0 ? (
            <DeskSection title={t('requestPhotos.fromCustomer', { count: clients.length })} testId="quote-customer-photos">
              <DeskPhotos large photos={clients.map((photo) => ({ id: photo.id, url: photo.url, caption: photo.caption }))} title={t('requestPhotos.title')} description={t(`${T}.title`)} testId="quote-customer-photos-list" />
            </DeskSection>
          ) : null}
          <QuoteLinesFields requestCurrency={request.price?.currency} direct={showcase} form={form} setForm={setForm} problems={problems} tried={tried} />

          {withPhotos && mine.length < REQUEST_PHOTO_MAX ? <RequestPhotosField photos={photos} onChange={setPhotos} room={REQUEST_PHOTO_MAX - mine.length} hint={t('requestPhotos.hint.supplier')} disabled={isPending || sending} /> : null}

          <section className="space-y-2" aria-labelledby="quote-when-title" data-testid="quote-when">
            <h3 id="quote-when-title" className="text-sm font-semibold">
              {t(`${T}.when.title`)}
            </h3>
            {form.otherTime ? (
              <>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label={t(`${T}.when.day`)} error={tried && problems.time ? `${T}.errors.${problems.time}` : undefined}>
                    <Input
                      type="date"
                      value={form.day}
                      min={todayInRome()}
                      onChange={(event) => change({ day: event.target.value })}
                      data-testid="quote-other-day"
                    />
                  </Field>
                  <Field label={t(`${T}.when.start`)}>
                    <Input type="time" value={form.time} onChange={(event) => change({ time: event.target.value })} data-testid="quote-other-time" />
                  </Field>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-auto min-h-11 px-2 text-primary-text hover:text-primary-text"
                  onClick={() => change({ otherTime: false, day: '', time: '' })}
                  data-testid="quote-keep-time"
                >
                  {t(`${T}.when.keep`)}
                </Button>
              </>
            ) : (
              <>
                <p className="break-words text-sm text-foreground/80" data-testid="quote-same-time">
                  {whenText ? t(`${T}.when.same`, { when: whenText }) : t(`${T}.when.none`)}
                </p>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-auto min-h-11 px-2 text-primary-text hover:text-primary-text"
                  onClick={() => change({ otherTime: true })}
                  data-testid="quote-propose-time"
                >
                  {t(`${T}.when.propose`)}
                </Button>
              </>
            )}
            <p className="text-xs text-muted-foreground">{t(`${T}.when.hint`)}</p>
          </section>

          <ul role="list" className="list-disc space-y-1 pl-5 text-sm text-foreground/70" data-testid="quote-terms">
            <li>{t(`${T}.terms.limit`)}</li>
            <li>{t(showcase ? `${T}.terms.deadlineShowcase` : `${T}.terms.deadlineHost`)}</li>
          </ul>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={onCancel} disabled={isPending}>
              {t(`${T}.cancel`)}
            </Button>
            <Button type="submit" loading={isPending || sending} data-testid="quote-submit">
              {t(editing ? `${T}.update` : `${T}.send`)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
