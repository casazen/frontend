import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Send } from 'lucide-react';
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
import { FROM_TABLET_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { getProblemMessage } from '@/lib/api-errors';
import { getServiceCategoryLabel } from '@/lib/i18n-labels';
import { useProperties } from '@/queries/use-properties';
import { useCreateIntervention } from '@/queries/use-service-requests';
import type { ServiceRequest, SupplierPicker } from '@/types/service-request';
import { interventionPath } from '../paths';
import { REQUEST_NOTES_MAX, requestProblemOf } from './request-model';

interface QuoteRequestPanelProps {
  supplier: Pick<SupplierPicker, 'orgId' | 'legalName' | 'categories'> | null;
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
      <SheetContent side={fromTablet ? 'right' : 'bottom'} className="overflow-y-auto sm:max-w-lg" data-testid="quote-request-panel">
        {supplier ? <QuoteRequestForm key={supplier.orgId} supplier={supplier} propertyId={propertyId} onClose={onClose} /> : null}
      </SheetContent>
    </Sheet>
  );
}

function QuoteRequestForm({ supplier, propertyId, onClose }: Required<Pick<QuoteRequestPanelProps, 'onClose'>> & {
  supplier: NonNullable<QuoteRequestPanelProps['supplier']>;
  propertyId?: string;
}) {
  const { t } = useTranslation();
  const properties = useProperties({ mode: 'short' });
  const create = useCreateIntervention();
  const [property, setProperty] = useState(propertyId ?? '');
  const [category, setCategory] = useState(supplier.categories.length === 1 ? supplier.categories[0] : '');
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const { flags } = useFeatureFlags();
  const withPhotos = isFeatureEnabled(flags, 'serviceRequestPhotos');
  const [submitted, setSubmitted] = useState(false);
  const [refusal, setRefusal] = useState<string | null>(null);
  const [sent, setSent] = useState<ServiceRequest | null>(null);

  const propertyError = submitted && !property ? t('quoteRequest.errors.property') : undefined;
  const categoryError = submitted && !category ? t('quoteRequest.errors.category') : undefined;
  const notesError = submitted && !notes.trim() ? t('quoteRequest.errors.notes') : undefined;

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
        notes: notes.trim(),
        kind: 'Quote',
      });
      const left = await sendRequestPhotos(request.id, 'host', photos);
      if (left.length > 0) toast.error(t('requestPhotos.notSent', { count: left.length }));
      setSent(request);
    } catch (error) {
      const problem = requestProblemOf(error);
      setRefusal(problem ? t(`requestWizard.errors.${problem.kind}`) : getProblemMessage(error, t) ?? t('requestWizard.errors.sendFailed'));
    }
  };

  if (sent) {
    return (
      <div className="space-y-5 pb-4" data-testid="quote-request-sent">
        <SheetHeader>
          <SheetTitle>{t('quoteRequest.sent.title')}</SheetTitle>
          <SheetDescription>{t('quoteRequest.sent.description', { supplier: supplier.legalName })}</SheetDescription>
        </SheetHeader>
        <CheckCircle2 aria-hidden="true" className="size-10 text-success-foreground" />
        <div className="flex flex-wrap gap-2">
          <Button asChild><Link to={interventionPath(sent.id)}>{t('quoteRequest.sent.open')}</Link></Button>
          <Button type="button" variant="outline" onClick={onClose}>{t('quoteRequest.sent.close')}</Button>
        </div>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={(event) => void submit(event)} className="space-y-5 pb-4" data-testid="quote-request-form">
      <SheetHeader>
        <SheetTitle>{t('quoteRequest.title')}</SheetTitle>
        <SheetDescription>{t('quoteRequest.description')}</SheetDescription>
      </SheetHeader>
      <dl className="rounded-lg border bg-muted/40 p-3 text-sm">
        <div className="flex flex-wrap gap-x-2"><dt className="text-foreground/70">{t('quoteRequest.supplier')}</dt><dd className="font-semibold" data-testid="quote-request-supplier">{supplier.legalName}</dd></div>
        <div className="flex flex-wrap gap-x-2"><dt className="text-foreground/70">{t('quoteRequest.kind')}</dt><dd className="font-semibold">{t('quoteRequest.kindQuote')}</dd></div>
      </dl>
      <Field label={t('quoteRequest.property')} error={propertyError}>
        <Select value={property} onChange={(event) => setProperty(event.target.value)} data-testid="quote-request-property">
          <option value="">{t('quoteRequest.chooseProperty')}</option>
          {(properties.data ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </Select>
      </Field>
      <Field label={t('quoteRequest.category')} error={categoryError}>
        <Select value={category} onChange={(event) => setCategory(event.target.value)} data-testid="quote-request-category">
          <option value="">{t('quoteRequest.chooseCategory')}</option>
          {supplier.categories.map((code) => <option key={code} value={code}>{getServiceCategoryLabel(code, t)}</option>)}
        </Select>
      </Field>
      <Field label={t('quoteRequest.notes')} hint={t('quoteRequest.notesHint')} error={notesError} counter={`${notes.length}/${REQUEST_NOTES_MAX}`}>
        <Textarea value={notes} maxLength={REQUEST_NOTES_MAX} rows={5} onChange={(event) => setNotes(event.target.value)} data-testid="quote-request-notes" />
      </Field>
      {withPhotos ? <RequestPhotosField photos={photos} onChange={setPhotos} hint={t('requestPhotos.hint.host')} disabled={create.isPending} /> : null}
      {refusal ? <Alert variant="danger"><p role="alert">{refusal}</p></Alert> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={create.isPending} data-testid="quote-request-send"><Send aria-hidden="true" />{t('quoteRequest.send')}</Button>
        <Button type="button" variant="outline" onClick={onClose} disabled={create.isPending}>{t('common.cancel')}</Button>
      </div>
    </form>
  );
}
