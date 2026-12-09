import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatCurrency, formatDate } from '@/lib/utils';
import { touristTaxAmountLabel } from '@/lib/tourist-tax';
import type { ActivationTouristTax, SwissActivationTouristTax } from '@/types/compliance.types';

interface TouristTaxStepInfoProps {
  touristTax: ActivationTouristTax | null | undefined;
  city: string;
  onCompleteProperty?: () => void;
}

const MISSING_BOX =
  'flex items-start gap-2 rounded-md border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100';

function SwissTouristTaxInfo({ swiss, onCompleteProperty }: { swiss: SwissActivationTouristTax; onCompleteProperty?: () => void }) {
  const { t } = useTranslation();

  if (swiss.gap === 'None' && swiss.canton && swiss.ratePerPersonPerNight != null) {
    return (
      <div className="space-y-3 rounded-md border p-4 text-sm" data-testid="activation-tourist-tax-rate">
        <p className="font-medium">{t('compliance.activation.touristTax.swiss.rateTitle', { canton: swiss.canton })}</p>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
          <dt className="text-muted-foreground">{t('compliance.activation.touristTax.amount')}</dt>
          <dd className="font-medium">{formatCurrency(swiss.ratePerPersonPerNight, swiss.currency)}</dd>
          <dt className="text-muted-foreground">{t('compliance.activation.touristTax.exemption')}</dt>
          <dd>
            {swiss.minimumAge != null
              ? t('compliance.activation.touristTax.exemptUnder', { count: swiss.minimumAge })
              : t('compliance.activation.touristTax.swiss.noAgeRule')}
          </dd>
          {swiss.validFrom && (
            <>
              <dt className="text-muted-foreground">{t('compliance.activation.touristTax.effectiveFrom')}</dt>
              <dd>{formatDate(swiss.validFrom)}</dd>
            </>
          )}
        </dl>
        {swiss.sourceUrl && (
          <a
            href={swiss.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-primary hover:underline"
            data-testid="activation-tourist-tax-source"
          >
            {t('compliance.activation.touristTax.swiss.source')}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
        <p className="text-muted-foreground">{t('compliance.activation.touristTax.swiss.disclaimer')}</p>
      </div>
    );
  }

  const municipalityUnknown = swiss.gap === 'MunicipalityUnknown' || !swiss.canton;
  return (
    <div role="status" className={MISSING_BOX} data-testid="activation-tourist-tax-missing">
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
      <div className="space-y-2">
        <p className="font-medium">
          {municipalityUnknown
            ? t('compliance.activation.touristTax.swiss.municipalityUnknown')
            : t('compliance.activation.touristTax.swiss.noRule', { canton: swiss.canton })}
        </p>
        <p>{t('compliance.activation.touristTax.swiss.missingHint')}</p>
        {municipalityUnknown && onCompleteProperty && (
          <Button type="button" variant="outline" size="sm" onClick={onCompleteProperty} data-testid="activation-tourist-tax-complete-property">
            {t('compliance.activation.touristTax.swiss.completeProperty')}
          </Button>
        )}
      </div>
    </div>
  );
}

/**
 * Tourist tax step of the activation wizard (A5-06, A8-28): the rate of the host's comune when CasaZen knows it,
 * otherwise a non-blocking warning. Links the public page of the comune when it exists; never an admin route.
 */
export function TouristTaxStepInfo({ touristTax, city, onCompleteProperty }: TouristTaxStepInfoProps) {
  const { t } = useTranslation();
  if (touristTax?.switzerland) {
    return (
      <div className="space-y-4" data-testid="activation-tourist-tax">
        <SwissTouristTaxInfo swiss={touristTax.switzerland} onCompleteProperty={onCompleteProperty} />
      </div>
    );
  }
  const comune = touristTax?.city || city;
  const rate = touristTax?.rate ?? null;
  const publicPageSlug = touristTax?.publicPageSlug ?? null;
  const categoryRequired = touristTax?.categoryRequired === true;

  return (
    <div className="space-y-4" data-testid="activation-tourist-tax">
      {rate ? (
        <div className="space-y-3 rounded-md border p-4 text-sm" data-testid="activation-tourist-tax-rate">
          <p className="font-medium">{t('compliance.activation.touristTax.rateTitle', { city: comune })}</p>
          <dl className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
            <dt className="text-muted-foreground">{t('compliance.activation.touristTax.amount')}</dt>
            <dd className="font-medium">{touristTaxAmountLabel(rate, t)}</dd>
            <dt className="text-muted-foreground">{t('compliance.activation.touristTax.maxNights')}</dt>
            <dd>{rate.maxNights ?? t('compliance.activation.touristTax.noMaxNights')}</dd>
            <dt className="text-muted-foreground">{t('compliance.activation.touristTax.exemption')}</dt>
            <dd>
              {rate.minimumAge > 0
                ? t('compliance.activation.touristTax.exemptUnder', { count: rate.minimumAge })
                : t('compliance.activation.touristTax.noAgeExemption')}
            </dd>
            {rate.reducedRateMaxAge != null && rate.reducedRatePerPersonPerNight != null && (
              <>
                <dt className="text-muted-foreground">{t('compliance.activation.touristTax.reducedRate')}</dt>
                <dd>
                  {t('touristTaxRules.reduced', {
                    amount: formatCurrency(rate.reducedRatePerPersonPerNight),
                    from: rate.minimumAge,
                    to: rate.reducedRateMaxAge,
                  })}
                </dd>
              </>
            )}
            <dt className="text-muted-foreground">{t('compliance.activation.touristTax.effectiveFrom')}</dt>
            <dd>{formatDate(rate.effectiveFrom.slice(0, 10))}</dd>
          </dl>
          {rate.sourceUrl && (
            <a
              href={rate.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-primary hover:underline"
              data-testid="activation-tourist-tax-source"
            >
              {t('compliance.activation.touristTax.source')}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          <p className="text-muted-foreground">{t('compliance.activation.touristTax.disclaimer')}</p>
        </div>
      ) : (
        <div role="status" className={MISSING_BOX} data-testid="activation-tourist-tax-missing">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <div className="space-y-1">
            <p className="font-medium">
              {!comune
                ? t('compliance.activation.touristTax.cityMissing')
                : categoryRequired
                  ? t('compliance.activation.touristTax.categoryRequiredTitle', { city: comune })
                  : t('compliance.activation.touristTax.missingTitle', { city: comune })}
            </p>
            <p>{t('compliance.activation.touristTax.missingHint')}</p>
          </div>
        </div>
      )}

      {publicPageSlug && (
        <Link
          to={`/p/tassa-soggiorno/${encodeURIComponent(publicPageSlug)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
          data-testid="activation-tourist-tax-public-page"
        >
          {t('compliance.activation.touristTax.publicPage', { city: comune })}
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      )}
    </div>
  );
}
