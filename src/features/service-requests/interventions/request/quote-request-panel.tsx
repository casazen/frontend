import { Input } from '@/components/ui/input';
import { formatStayDate, todayInRome } from '@/lib/stay-dates';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, Send, Wrench } from 'lucide-react';
import { toast } from 'sonner';
import { isFeatureEnabled } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { sendRequestPhotos, type PendingPhoto } from '../../lib/pending-photos';
import { RequestPhotosField } from '../../lib/request-photos-field';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { FROM_TABLET_QUERY, PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { getProblemMessage } from '@/lib/api-errors';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { useProperties } from '@/queries/use-properties';
import { useCreateIntervention } from '@/queries/use-service-requests';
import type { ServiceRequest, SupplierPicker } from '@/types/service-request';
import { interventionPath } from '../paths';
import { REQUEST_NOTES_MAX, requestProblemOf } from './request-model';

// The preferred dates travel with the description, so they keep their own room in it.
const NOTES_MAX = REQUEST_NOTES_MAX - 100;

interface QuoteRequestPanelProps {
  supplier: Pick<SupplierPicker, 'orgId' | 'legalName' | 'categories'> & { comuni?: string[] } | null;
  propertyId?: string;
  onClose: () => void;
}

/**
 * «Richiedi un preventivo» of the Marketplace: the form of «Richiedi un intervento» with the supplier already chosen and no service, so
 * the supplier answers with a price. Only that supplier is asked, never the backups, and it is never accepted automatically.
 */
export function QuoteRequestPanel({ supplier, propertyId, onClose }: QuoteRequestPanelProps) {
  const fromTablet = useMediaQuery(FROM_TABLET_QUERY);
  return (
    <Sheet open={supplier !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SheetContent side={fromTablet ? 'right' : 'bottom'} className="flex flex-col gap-0 overflow-hidden bg-card p-0 max-md:h-[calc(100dvh-1.5rem)] max-md:max-h-none sm:max-w-155" data-testid="quote-request-panel">
        {supplier ? <QuoteRequestForm key={supplier.orgId} supplier={supplier} propertyId={propertyId} onClose={onClose} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function QuoteRequestForm({ supplier, propertyId, onClose }: Required<Pick<QuoteRequestPanelProps, 'onClose'>> & {
  supplier: NonNullable<QuoteRequestPanelProps['supplier']>;
  propertyId?: string;
}) {
  const { t, i18n } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const properties = useProperties({ mode: 'short' });
  const create = useCreateIntervention();
  const [property, setProperty] = useState(propertyId ?? '');
  const [category, setCategory] = useState(supplier.categories.length === 1 ? supplier.categories[0] : '');
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const { flags } = useFeatureFlags();
  const withPhotos = isFeatureEnabled(flags, 'serviceRequestPhotos');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const today = todayInRome();
  const [submitted, setSubmitted] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [sent, setSent] = useState<ServiceRequest | null>(null);

  const propertyError = submitted && !property ? t('quoteRequest.errors.property') : undefined;
  const categoryError = submitted && !category ? t('quoteRequest.errors.category') : undefined;
  const notesError = submitted && !notes.trim() ? t('quoteRequest.errors.notes') : undefined;

  const last = to || from;
  const first = from || to;
  const day = (value: string) => formatStayDate(value, i18n.language, { weekday: 'short', day: 'numeric', month: 'short' });
  const preferred = !first ? '' : first === last ? t('quoteRequest.preferredDay', { day: day(first) }) : t('quoteRequest.preferred', { from: day(first), to: day(last) });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    setRefusal(null);
    if (!property || !category || !notes.trim()) return;
    try {
      const request = await create.mutateAsync({
        propertyId: property,
        supplierOrgId: supplier.orgId,
        category,
        notes: [notes.trim(), preferred].filter(Boolean).join('\n\n'),
        kind: 'Quote',
      });
      const left = await sendRequestPhotos(request.id, 'host', photos);
      if (left.length > 0) toast.error(t('requestPhotos.notSent', { count: left.length }));
      setSent(request);
    } catch (error) {
      const problem = requestProblemOf(error);
      setRefusal(problem ? t(`requestWizard.errors.${problem.kind}`) : getProblemMessage(error, t) ?? t('quoteRequest.errors.kept'));
    }
  };

  const name = (
    <>
      <SheetTitle className="wrap-break-word text-[22px] font-bold leading-snug tracking-tight max-md:text-xl" data-testid="quote-request-supplier">{supplier.legalName}</SheetTitle>
      <SheetDescription className="pt-1.5 text-[13px] max-md:text-xs">
        {[supplier.categories.map((code) => getServiceCategoryLabel(code, t)).join(', '), (supplier.comuni ?? []).slice(0, 3).join(', ')].filter(Boolean).join(' · ')}
      </SheetDescription>
    </>
  );
  const head = (
    <SheetHeader className="space-y-0 border-b border-muted px-5.5 pb-4 pt-5 text-left max-md:px-4 max-md:pb-0">
      <p className="pb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t('quoteRequest.title')}</p>
      {isPhone ? null : name}
    </SheetHeader>
  );
  const BODY = 'min-h-0 flex-1 space-y-4 overflow-y-auto px-5.5 py-4.5 max-md:px-4';
  const FOOT = 'flex shrink-0 items-center justify-between gap-2 border-t bg-background px-5.5 py-3.5 max-md:bg-card max-md:px-4 max-md:py-2 max-md:[&>*]:min-h-12 max-md:[&>*]:flex-1';

  if (sent) {
    return (
      <div className="flex min-h-0 flex-1 flex-col" data-testid="quote-request-sent">
        {head}
        <div className={BODY}>
          {isPhone ? (
            <>
              <div>{name}</div>
              <div role="status" className="flex flex-col items-center gap-3 px-4 pt-6 text-center">
                <span aria-hidden="true" className="grid size-12 place-items-center rounded-[10px] bg-success-soft text-success-foreground"><Check className="size-6" /></span>
                <p className="text-xl font-bold">{t('quoteRequest.sent.short')}</p>
                <p className="text-sm text-muted-foreground">{t('quoteRequest.sent.whenAnswered', { supplier: supplier.legalName })}</p>
              </div>
            </>
          ) : (
            <Alert variant="success" title={t('quoteRequest.sent.title', { supplier: supplier.legalName })}>{t('quoteRequest.sent.description', { supplier: supplier.legalName })}</Alert>
          )}
        </div>
        <div className={FOOT}>
          <Button type="button" variant="outline" onClick={onClose}>{t('quoteRequest.sent.close')}</Button>
          <Button asChild><Link to={interventionPath(sent.id)}><Wrench aria-hidden="true" className="size-4" />{t('quoteRequest.sent.open')}</Link></Button>
        </div>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="flex min-h-0 flex-1 flex-col" data-testid="quote-request-form">
      {head}
      <div className={BODY}>
        {isPhone ? <div>{name}</div> : null}
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground max-md:sr-only">{t('quoteRequest.section')}</h3>
      <Field label={t('quoteRequest.property')} error={propertyError}>
        <Select value={property} onChange={(event) => setProperty(event.target.value)} data-testid="quote-request-property">
          <option value="">{t('quoteRequest.chooseProperty')}</option>
          {(properties.data ?? []).map((item) => <option key={item.id} value={item.id}>{[item.name, item.city].filter(Boolean).join(' · ')}</option>)}
        </Select>
      </Field>
      {supplier.categories.length === 1 ? null : (
      <Field label={t('quoteRequest.category')} error={categoryError}>
        <Select value={category} onChange={(event) => setCategory(event.target.value)} data-testid="quote-request-category">
          <option value="">{t('quoteRequest.chooseCategory')}</option>
          {supplier.categories.map((code) => <option key={code} value={code}>{getServiceCategoryLabel(code, t)}</option>)}
        </Select>
      </Field>
      )}
      <Field label={t('quoteRequest.notes')} error={notesError} counter={`${notes.length}/${NOTES_MAX}`}>
        <Textarea value={notes} maxLength={NOTES_MAX} rows={5} onChange={(event) => setNotes(event.target.value)} data-testid="quote-request-notes" />
      </Field>
      <div className="space-y-1.5">
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('quoteRequest.from')}>
            <Input type="date" min={today} value={from} onChange={(event) => { setFrom(event.target.value); if (to && event.target.value > to) setTo(event.target.value); }} data-testid="quote-request-from" />
          </Field>
          <Field label={t('quoteRequest.to')}>
            <Input type="date" min={from || today} value={to} onChange={(event) => setTo(event.target.value)} data-testid="quote-request-to" />
          </Field>
        </div>
        <p className="text-xs text-muted-foreground">{t('quoteRequest.datesHint')}</p>
      </div>
      {withPhotos ? <RequestPhotosField photos={photos} onChange={setPhotos} hint={t('requestPhotos.hint.host')} disabled={create.isPending} drop /> : null}
      {refusal ? (
        <Alert variant="danger" action={<Button type="submit" variant="outline" size="sm" className="max-md:min-h-11" disabled={create.isPending} data-testid="quote-request-retry">{t('shared.errorState.retry')}</Button>}>
          <p><b>{t('quoteRequest.errors.send')}</b> {refusal}</p>
        </Alert>
      ) : null}
      </div>
      <div className={FOOT}>
        <Button type="button" variant="outline" className="max-md:hidden" onClick={onClose} disabled={create.isPending}>{t('common.cancel')}</Button>
        <Button type="submit" disabled={create.isPending} data-testid="quote-request-send"><Send aria-hidden="true" className="size-4" />{t('quoteRequest.send')}</Button>
      </div>
    </form>
  );
}
