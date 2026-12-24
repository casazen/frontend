import type { UseQueryResult } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Settings2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { InfoCard } from '@/components/shared/calm';
import { NoticeBar } from '@/components/shared/notice-bar';
import { StatusPill } from '@/components/shared/status/status-pill';
import { Skeleton } from '@/components/ui/skeleton';
import { formatCurrency } from '@/lib/utils';
import type { Extra } from './host-extra-model';

export function HouseExtrasCard({ catalog, currency, manageHref, onEdit }: {
  catalog: UseQueryResult<Extra[]>; currency: string; manageHref: string | null; onEdit: (extra: Extra) => void;
}) {
  const { t } = useTranslation();
  return (
    <InfoCard divided title={t('portalSetupDialog.extraDescription')} data-testid="booking-house-extras">
      {catalog.isPending && <Skeleton className="h-16 w-full" />}
      {catalog.isError && <NoticeBar tone="danger">{t('portalSetupDialog.error')}</NoticeBar>}
      {catalog.data?.length === 0 && <p className="text-sm text-muted-foreground">{t('bookingWorkspace.portal.noExtras')}</p>}
      {!!catalog.data?.length && (
        <ul className="divide-y divide-[var(--stone-100)] text-sm">
          {catalog.data.map((extra) => (
            <li key={extra.id} className="flex items-center gap-3 py-3 first:pt-0">
              <button type="button" onClick={() => onEdit(extra)} className="min-w-0 flex-1 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <span className="block break-words font-semibold hover:underline">{extra.name}</span>
                <span className="text-[0.8125rem] text-muted-foreground">
                  {[
                    formatCurrency(extra.price, currency),
                    extra.requiresApproval ? t('bookingWorkspace.portal.needsApproval') : null,
                    extra.cutoffHours > 0 ? t('bookingWorkspace.portal.hoursBefore', { count: extra.cutoffHours }) : null,
                  ].filter(Boolean).join(' · ')}
                </span>
              </button>
              <StatusPill tone={extra.published ? 'success' : 'neutral'}>{t(extra.published ? 'portalSetupDialog.published' : 'portalSetupDialog.draft')}</StatusPill>
            </li>
          ))}
        </ul>
      )}
      {manageHref && (
        <Link to={manageHref} className="inline-flex w-fit items-center gap-1.5 text-[0.8125rem] font-semibold text-primary-text hover:underline">
          <Settings2 aria-hidden="true" className="size-4" />{t('bookingWorkspace.portal.manageCatalog')}
        </Link>
      )}
    </InfoCard>
  );
}
