import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Copy, Loader2, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { MarketplaceProblem } from '../../components/marketplace-notice';
import { WIZARD_LINK_CLASS } from '../../components/wizard-frame';
import { MARKETPLACE_PATH } from '../../lib/marketplace-paths';
import { briefRows, partnerProblemOf, type BriefField, type PartnerContext } from '../partner-wizard-model';

/** The words of each field of the brief; the keys are written out so that the test of the locale files finds a missing translation. */
const FIELD_TEXT: Readonly<Record<BriefField, string>> = {
  name: 'marketplace.partnerFlow.prepare.fields.name',
  address: 'marketplace.partnerFlow.prepare.fields.address',
  city: 'marketplace.partnerFlow.prepare.fields.city',
  postalCode: 'marketplace.partnerFlow.prepare.fields.postalCode',
  bedrooms: 'marketplace.partnerFlow.prepare.fields.bedrooms',
  bathrooms: 'marketplace.partnerFlow.prepare.fields.bathrooms',
  maxGuests: 'marketplace.partnerFlow.prepare.fields.maxGuests',
  cinCode: 'marketplace.partnerFlow.prepare.fields.cinCode',
};

export function BriefProblem({ context }: { context: PartnerContext }) {
  const { t } = useTranslation();
  const problem = partnerProblemOf(context.briefError);

  if (problem === 'notFound' || problem === 'propertyNotFound') {
    return (
      <Alert variant="warning" title={t('marketplace.partnerFlow.problem.notAvailable.title')} data-testid="partner-not-available">
        <p>{t(problem === 'notFound' ? 'marketplace.partnerFlow.problem.notAvailable.text' : 'marketplace.partnerFlow.problem.propertyNotFound')}</p>
        <Link to={MARKETPLACE_PATH} className={WIZARD_LINK_CLASS} data-testid="partner-back-to-marketplace">
          {t('marketplace.partnerFlow.backToMarketplace')}
        </Link>
      </Alert>
    );
  }

  return (
    <MarketplaceProblem
      testId="partner-brief-error"
      title={t('marketplace.partnerFlow.problem.generic')}
      action={
        <Button type="button" size="sm" variant="outline" className="max-md:min-h-11" onClick={context.onRetry}>
          <RefreshCw aria-hidden="true" className="size-4" />
          {t('marketplace.partnerFlow.problem.retry')}
        </Button>
      }
    />
  );
}

interface PrepareStepProps {
  context: PartnerContext;
}

export function PrepareStep({ context }: PrepareStepProps) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const { brief } = context;

  if (context.briefStatus === 'pending') {
    return (
      <div className="flex items-center gap-3 rounded-lg bg-muted p-4 text-sm" role="status" data-testid="partner-brief-loading">
        <Loader2 aria-hidden="true" className="size-4 animate-spin motion-reduce:animate-none" />
        {t('marketplace.partnerFlow.prepare.loading')}
      </div>
    );
  }
  if (context.briefStatus === 'error' || !brief) return <BriefProblem context={context} />;

  const rows = briefRows(brief.propertyData);
  const copy = async (field: BriefField, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(t('marketplace.partnerFlow.prepare.copied', { field: t(FIELD_TEXT[field]) }));
    } catch {
      toast.error(t('marketplace.partnerFlow.prepare.copyFailed'));
    }
  };

  return (
    <div className="flex flex-col gap-6" data-testid="partner-prepare-step">
      <section className="min-w-0 space-y-3" aria-labelledby="partner-data-title">
        <h3 id="partner-data-title" className="text-sm font-semibold">
          {t('marketplace.partnerFlow.prepare.dataTitle')}
        </h3>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground" data-testid="partner-no-property-data">
            {t('marketplace.partnerFlow.prepare.noProperty', { name: brief.name })}
          </p>
        ) : (
          <>
            <p className="text-xs text-muted-foreground">{t('marketplace.partnerFlow.prepare.dataHint', { name: brief.name })}</p>
            <dl className={isPhone ? 'divide-y divide-muted overflow-hidden rounded-[10px] border bg-card' : 'grid gap-2'} data-testid="partner-property-data">
              {rows.map(({ field, value }) => (
                <div key={field} className={isPhone ? 'relative min-w-0 px-3 py-2.5 pe-20' : 'flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-[13px]'} data-testid={`partner-field-${field}`}>
                  <dt className={isPhone ? 'text-sm font-semibold' : 'w-32 shrink-0 text-muted-foreground wrap-break-word'}>{t(FIELD_TEXT[field])}</dt>
                  <dd className={isPhone ? 'text-xs text-foreground/75 wrap-break-word' : 'min-w-0 wrap-break-word'} data-testid={`partner-field-${field}-value`}>
                    {value ?? t('marketplace.partnerFlow.prepare.noValue')}
                  </dd>
                  {value ? (
                    <Button
                      type="button"
                      variant={isPhone ? 'ghost' : 'outline'}
                      size="sm"
                      className={isPhone ? 'absolute end-1 top-1/2 h-11 -translate-y-1/2 px-3 text-xs' : 'h-9 px-3 text-[13px] pointer-coarse:h-11'}
                      onClick={() => void copy(field, value)}
                      aria-label={t('marketplace.partnerFlow.prepare.copyField', { field: t(FIELD_TEXT[field]) })}
                      data-testid={`partner-copy-${field}`}
                    >
                      {isPhone ? null : <Copy aria-hidden="true" className="size-4" />}
                      {t('marketplace.partnerFlow.prepare.copy')}
                    </Button>
                  ) : null}
                </div>
              ))}
            </dl>
          </>
        )}
      </section>

      <section className="min-w-0 space-y-3" aria-labelledby="partner-checklist-title">
        <h3 id="partner-checklist-title" className="text-sm font-semibold">
          {t('marketplace.partnerFlow.prepare.checklistTitle', { name: brief.name })}
        </h3>
        {brief.checklist.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('marketplace.partnerFlow.prepare.noChecklist', { name: brief.name })}</p>
        ) : (
          <ol className="list-decimal space-y-2 pl-5 text-sm" data-testid="partner-checklist">
            {brief.checklist.map((line, index) => (
              <li key={`${index}-${line}`} className="break-words">
                {line}
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
