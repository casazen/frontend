import { useState, type ReactNode } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { REGISTER_LINK, RegisterEmpty, RegisterList, RegisterListRow, RegisterPill, RegisterRowActions, RegisterTable, type RegisterTone } from './components/register-table';
import { RegisterSearch } from './components/register-search';
import { matchesSearch } from '@/components/shared/list-view/list-data';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { ErrorState } from '@/components/shared/error-state';
import { PanelSection } from '@/components/shared/panel-section';
import { SkeletonLine } from '@/components/ui/skeleton';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { TaxRateForm } from './components/tax-rate-form';
import { touristTaxApi } from '@/api/tourist-tax.api';
import { cn, formatDate } from '@/lib/utils';
import { touristTaxAmountShort } from '@/lib/tourist-tax';
import { getProblemMessage } from '@/lib/api-errors';
import { Coins, Pencil, Plus, Search, X } from 'lucide-react';
import type {
  TouristTaxRate,
  CreateTouristTaxRateDto,
  UpdateTouristTaxRateDto,
  TouristTaxRateVerification,
} from '@/types';

const VERIFICATION_TONE: Record<TouristTaxRateVerification, RegisterTone> = {
  Official: 'success',
  Deduced: 'warning',
  ThirdParty: 'neutral',
};

const season = (rate: TouristTaxRate) => rate.seasonStart && rate.seasonEnd ? `${rate.seasonStart} → ${rate.seasonEnd}` : null;

function sourceLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export function AdminTaxRatesPage() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const isPhone = useMediaQuery(PHONE_QUERY);

  const [formOpen, setFormOpen] = useState(false);
  const [editingRate, setEditingRate] = useState<TouristTaxRate | null>(null);
  const [deletingRate, setDeletingRate] = useState<TouristTaxRate | null>(null);

  const {
    data: rates,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['tourist-tax-rates'],
    queryFn: () => touristTaxApi.getAll(),
  });

  const createMutation = useMutation({
    mutationFn: (data: CreateTouristTaxRateDto) => touristTaxApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tourist-tax-rates'] });
      toast.success(t('taxRates.toast.created'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, t) ?? t('taxRates.toast.createFailed'));
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateTouristTaxRateDto }) =>
      touristTaxApi.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tourist-tax-rates'] });
      toast.success(t('taxRates.toast.updated'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, t) ?? t('taxRates.toast.updateFailed'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => touristTaxApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tourist-tax-rates'] });
      toast.success(t('taxRates.toast.deleted'));
    },
    onError: (error) => {
      toast.error(getProblemMessage(error, t) ?? t('taxRates.toast.deleteFailed'));
    },
  });

  const handleSubmit = async (data: CreateTouristTaxRateDto) => {
    if (editingRate) {
      await updateMutation.mutateAsync({ id: editingRate.id, data });
    } else {
      await createMutation.mutateAsync(data);
    }
  };

  const [query, setQuery] = useState('');
  const items = rates ?? [];
  const visible = items.filter(rate => matchesSearch([rate.city, rate.regionCode, rate.accommodationCategory].filter(Boolean).join(' '), query));
  const isFormLoading = createMutation.isPending || updateMutation.isPending;

  const openForm = (rate: TouristTaxRate | null) => {
    setEditingRate(rate);
    setFormOpen(true);
  };
  const createButton = (
    <Button className={isPhone ? 'min-h-12 w-full' : 'min-h-11'} onClick={() => openForm(null)}>
      <Plus className="size-4" aria-hidden="true" />{t('taxRates.create')}
    </Button>
  );
  const verification = (rate: TouristTaxRate) => rate.verificationLevel ? t(`taxRates.verificationLevels.${rate.verificationLevel}`) : null;

  let list: ReactNode;
  if (isLoading) {
    list = <SkeletonLine lines={6} label={t('shared.loading.defaultMessage')} />;
  } else if (isError) {
    list = <ErrorState title={t('taxRates.loadError')} onRetry={() => void refetch()} />;
  } else if (items.length === 0) {
    list = <RegisterEmpty icon={Coins} title={t('taxRates.empty')} action={isPhone ? undefined : <Button size="sm" variant="outline" className="pointer-coarse:min-h-11" onClick={() => openForm(null)}>{t('taxRates.create')}</Button>} />;
  } else if (visible.length === 0) {
    list = <RegisterEmpty icon={Search} title={t('listView.noResults.title')} />;
  } else if (isPhone) {
    list = (
      <RegisterList label={t('taxRates.listTitle')}>
        {visible.map(rate => (
          <RegisterListRow key={rate.id} name={`${rate.city} · ${rate.regionCode}`} onOpen={() => openForm(rate)}
            facts={[
              rate.accommodationCategory,
              touristTaxAmountShort(rate, t),
              rate.maxNights != null && t('touristTaxRules.maxNights', { count: rate.maxNights }),
              t('taxRates.from', { date: formatDate(String(rate.effectiveFrom).slice(0, 10)) }),
              season(rate),
              verification(rate),
            ]}
            action={<RegisterRowActions name={rate.city} actions={[
              { label: t('taxRates.editAction'), icon: Pencil, onSelect: () => openForm(rate) },
              { label: t('taxRates.deleteReversible'), icon: X, danger: true, onSelect: () => setDeletingRate(rate) },
            ]} />} />
        ))}
      </RegisterList>
    );
  } else {
    list = (
      <RegisterTable caption={t('taxRates.listTitle')} columns={[
        { label: t('taxRates.cityRegion') },
        { label: t('taxRates.ratePerNight'), end: true },
        { label: t('taxRates.maxNights'), end: true },
        { label: t('taxRates.effectiveFrom') },
        { label: t('taxRates.source') },
        { label: t('taxRates.verification') },
        { label: t('taxRates.season') },
        { label: t('taxRates.actions'), end: true },
      ]}>
        {visible.map(rate => (
          <tr key={rate.id} className={cn('hover:bg-surface-2', formOpen && editingRate?.id === rate.id && 'bg-primary-soft shadow-[inset_3px_0_0_var(--color-primary)] hover:bg-primary-soft')}>
            <td>
              <span className="font-semibold">{rate.city}</span>
              <span className="block text-xs text-muted-foreground">
                {[rate.regionCode, rate.istatCode && `ISTAT ${rate.istatCode}`, rate.accommodationCategory].filter(Boolean).join(' · ')}
              </span>
            </td>
            <td className="whitespace-nowrap text-end">{touristTaxAmountShort(rate, t)}</td>
            <td className="text-end">{rate.maxNights ?? '—'}</td>
            <td>{formatDate(String(rate.effectiveFrom).slice(0, 10))}</td>
            <td data-testid={`tax-rate-source-${rate.id}`}>
              {rate.sourceUrl ? (
                <a href={rate.sourceUrl} target="_blank" rel="noopener noreferrer" title={rate.sourceUrl} className={cn(REGISTER_LINK, 'whitespace-nowrap')}>
                  {t('taxRates.source')} ›<span className="sr-only">{sourceLabel(rate.sourceUrl)}</span>
                </a>
              ) : <span className="text-muted-foreground">{t('taxRates.noSource')}</span>}
            </td>
            <td data-testid={`tax-rate-verification-${rate.id}`}>
              {rate.verificationLevel ? (
                <RegisterPill tone={VERIFICATION_TONE[rate.verificationLevel]} title={t(`taxRates.verificationHints.${rate.verificationLevel}`)}>{verification(rate)}</RegisterPill>
              ) : <span className="text-muted-foreground">{t('taxRates.verificationLevels.none')}</span>}
            </td>
            <td>{season(rate) ?? '—'}</td>
            <td>
              <div className="flex justify-end">
                <Button variant="ghost" size="icon" className="size-9 pointer-coarse:size-11" title={t('taxRates.editAction')} aria-label={`${t('taxRates.editAction')} ${rate.city}`} onClick={() => openForm(rate)}>
                  <Pencil className="size-4" aria-hidden="true" />
                </Button>
                <Button variant="ghost" size="icon" className="size-9 pointer-coarse:size-11" title={t('taxRates.deleteAction')} aria-label={`${t('taxRates.deleteAction')} ${rate.city}`} onClick={() => setDeletingRate(rate)}>
                  <X className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </td>
          </tr>
        ))}
      </RegisterTable>
    );
  }

  return (
    <>
      <div className="space-y-5 max-md:space-y-3">
        <PageHeader title={t('taxRates.title')} description={t('taxRates.pageDescription')} action={isPhone ? undefined : createButton} />
        {isPhone && createButton}
        {items.length > 0 && <RegisterSearch value={query} onChange={setQuery} label={`${t('taxRates.city')} / ${t('taxRates.region')}`} />}
        {isPhone || isError ? list : <PanelSection level={2} title={t('taxRates.listTitle')} className={isLoading ? undefined : 'p-0'}>{list}</PanelSection>}
      </div>

      <TaxRateForm
        open={formOpen}
        onOpenChange={setFormOpen}
        onSubmit={handleSubmit}
        isLoading={isFormLoading}
        existing={editingRate}
        onDelete={editingRate ? () => { setFormOpen(false); setDeletingRate(editingRate); } : undefined}
      />

      <ConfirmationDialog
        open={deletingRate !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingRate(null);
        }}
        title={t('taxRates.delete')}
        description={t('taxRates.deleteDescription', { city: deletingRate?.city ?? '' })}
        confirmLabel={t('taxRates.deleteAction')}
        variant="destructive"
        onConfirm={async () => {
          if (!deletingRate) return;
          try {
            await deleteMutation.mutateAsync(deletingRate.id);
          } catch {
            // Already shown by onError (getProblemMessage); the dialog closes either way.
          }
          setDeletingRate(null);
        }}
        isLoading={deleteMutation.isPending}
      />
    </>
  );
}
