import { Globe } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PanelSection } from '@/components/shared/panel-section';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { getProblemMessage } from '@/lib/api-errors';
import { cn } from '@/lib/utils';
import { useSeoTopComuni } from '@/queries/use-admin-seo';
import { SectionTitle } from './section-title';

const TOP_COMUNI_DAYS = 30;
const METRICS = ['ctaClicks', 'signupStarts', 'signups'] as const;

/**
 * Which comuni bring signups (SE-04, #300 AC9, A8-11): the SEO pages' CTA clicks by comune in the last 30 days, with the
 * signups that started from them and the host signups attributed to the comune. The events carry no personal data and
 * are deleted after the retention period, which the widget says. Loading, error (with retry) and empty states: an
 * error is never shown as "no data". `scroll` keeps the card as tall as the ones next to it.
 */
export function SeoTopComuniWidget({ scroll = false }: { scroll?: boolean }) {
  const { t, i18n } = useTranslation();
  const { data, isLoading, isError, error, refetch, isFetching } = useSeoTopComuni(TOP_COMUNI_DAYS);
  const number = new Intl.NumberFormat(i18n.language);
  const isPhone = useMediaQuery(PHONE_QUERY);
  const cell = 'py-1.5 pe-3 text-end tabular-nums last:pe-0';

  return (
    <PanelSection testId="seo-top-comuni-widget" title={<SectionTitle icon={Globe}>{t('admin.seo.topComuni.title')}</SectionTitle>}>
      <p className="text-xs text-muted-foreground">{t('admin.seo.topComuni.description', { days: TOP_COMUNI_DAYS })}</p>
      {isLoading ? (
        <div className="space-y-2" data-testid="seo-top-comuni-loading" aria-busy="true">
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-full" />
          <Skeleton className="h-6 w-full" />
        </div>
      ) : isError || !data ? (
        <div className="space-y-2" role="alert" data-testid="seo-top-comuni-error">
          <p className="text-sm text-destructive">{getProblemMessage(error, t) ?? t('admin.seo.topComuni.loadError')}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void refetch()} loading={isFetching}>{t('admin.seo.topComuni.retry')}</Button>
        </div>
      ) : data.items.length === 0 ? (
        <p className="py-2 text-sm text-muted-foreground" data-testid="seo-top-comuni-empty">{t('admin.seo.topComuni.empty', { days: data.days })}</p>
      ) : isPhone ? (
        <dl className="space-y-1.5 text-sm" data-testid="seo-top-comuni-table">
          {data.items.map((item) => (
            <div key={item.comuneCode} className="flex flex-wrap items-baseline justify-between gap-x-3" data-testid={`seo-top-comune-${item.comuneCode}`}>
              <dt className="text-muted-foreground [overflow-wrap:anywhere]">{item.comuneName}</dt>
              <dd className="ms-auto text-end tabular-nums">
                {METRICS.map((metric) => `${number.format(item[metric])} ${t(`admin.seo.topComuni.columns.${metric}`).toLocaleLowerCase(i18n.language)}`).join(' · ')}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <div className={scroll ? 'max-h-40 overflow-auto rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring' : 'overflow-x-auto'}
          {...(scroll ? { tabIndex: 0, role: 'region', 'aria-label': t('admin.seo.topComuni.title') } : {})}>
          <table className="w-full text-sm" data-testid="seo-top-comuni-table">
            <thead>
              <tr className="border-b text-xs text-muted-foreground">
                <th scope="col" className="py-1.5 pe-3 text-start font-semibold">{t('admin.seo.topComuni.columns.comune')}</th>
                {METRICS.map((metric) => <th key={metric} scope="col" className={cn(cell, 'font-semibold')}>{t(`admin.seo.topComuni.columns.${metric}`)}</th>)}
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <tr key={item.comuneCode} className="border-b last:border-0" data-testid={`seo-top-comune-${item.comuneCode}`}>
                  <td className="py-1.5 pe-3 [overflow-wrap:anywhere]">{item.comuneName}</td>
                  {METRICS.map((metric) => <td key={metric} className={cell}>{number.format(item[metric])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && <p className="text-xs text-muted-foreground" data-testid="seo-top-comuni-retention">{t('admin.seo.topComuni.retention', { days: data.retentionDays })}</p>}
    </PanelSection>
  );
}
