import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { SettingsCard } from '@/components/shared/settings-card';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { BulkCleaningDialog } from '@/features/properties/components/bulk-cleaning-dialog';
import { PropertyCleaningCard } from '@/features/properties/components/property-cleaning-card';
import { cleaningPropertiesOf, formatCleaningPrice, toClock } from '@/features/properties/lib/property-cleaning-model';
import { useWorkspace } from '@/hooks/use-workspace';
import { usePropertyCleaningSetups } from '@/queries/property-cleaning';
import { useProperties } from '@/queries/use-properties';
import type { Property, PropertyCleaningSetup } from '@/types';
import { PropertyLabel } from '../components/property-label';
import { SettingsTable } from '../components/settings-table';

type SetupRead = { data?: PropertyCleaningSetup; isError: boolean };
interface CleaningRow {
  property: Property;
  setup: SetupRead;
}

export function CleaningSettingsPage() {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canWrite = hasPermission('short-rent', 'property.write');
  const properties = useProperties({ mode: 'short' });
  const list = cleaningPropertiesOf(properties.data);
  const setups = usePropertyCleaningSetups(list.map((property) => property.id));
  const [editing, setEditing] = useState<Property | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);

  if (properties.isLoading) return <Skeleton className="h-48 w-full" />;
  if (properties.isError) {
    return <ErrorState title={t('settingsCenter.cleaning.loadError')} error={properties.error} onRetry={() => void properties.refetch()} />;
  }

  const rows: CleaningRow[] = list.map((property, index) => ({ property, setup: setups[index] ?? { isError: false } }));
  const configured = ({ setup }: CleaningRow) => (setup.data?.configured && setup.data.cleanerKind === 'Supplier' ? setup.data : null);
  const cleaner = (row: CleaningRow) => {
    if (row.setup.isError) return <span className="text-muted-foreground">{t('settingsCenter.cleaning.unread')}</span>;
    if (!row.setup.data) return <Skeleton className="h-4 w-28" />;
    const setup = configured(row);
    if (!setup) return <span className="font-semibold text-warning-foreground">{t('settingsCenter.cleaning.toSet')}</span>;
    return (
      <span>
        {setup.supplierName ?? t('propertyCleaning.summary.supplierUnknown')}
        {!setup.active && <span className="text-muted-foreground"> · {t('propertyCleaning.state.off')}</span>}
      </span>
    );
  };

  return (
    <div className="space-y-4" data-testid="settings-cleaning">
      <SettingsCard
        title={t('settingsCenter.cleaning.title')}
        action={canWrite && list.length > 1
          ? <Button variant="outline" size="sm" onClick={() => setBulkOpen(true)} data-testid="settings-cleaning-bulk">{t('settingsCenter.cleaning.bulk')}</Button>
          : undefined}
      >
        {list.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('settingsCenter.groups.noProperties')}</p>
        ) : (
          <SettingsTable
            label={t('settingsCenter.cleaning.title')}
            rows={rows}
            rowKey={(row) => row.property.id}
            columns={[
              { id: 'property', label: t('settingsCenter.cleaning.columns.property'), render: (row) => <PropertyLabel property={row.property} /> },
              { id: 'cleaner', label: t('settingsCenter.cleaning.columns.cleaner'), render: cleaner },
              {
                id: 'time',
                label: t('settingsCenter.cleaning.columns.time'),
                render: (row) => {
                  const setup = configured(row);
                  return setup ? `${toClock(setup.effectiveStartTime)} · ${t('propertyCleaning.summary.minutes', { count: setup.effectiveDurationMinutes })}` : '—';
                },
              },
              {
                id: 'price',
                label: t('settingsCenter.cleaning.columns.price'),
                render: (row) => {
                  const setup = configured(row);
                  return setup && setup.priceCents !== null ? formatCleaningPrice(setup.priceCents, setup.currency, i18n.language).text : '—';
                },
              },
              ...(canWrite
                ? [{
                  id: 'action',
                  label: <span className="sr-only">{t('settingsCenter.groups.edit')}</span>,
                  bare: true,
                  className: 'md:text-end',
                  render: (row: CleaningRow) => (
                    <Button variant="outline" size="sm" onClick={() => setEditing(row.property)} aria-label={t('settingsCenter.cleaning.editAria', { name: row.property.name })} data-testid={`settings-cleaning-edit-${row.property.id}`}>
                      {configured(row) ? t('settingsCenter.groups.edit') : t('propertyCleaning.set')}
                    </Button>
                  ),
                }]
                : []),
            ]}
          />
        )}
      </SettingsCard>
      <Dialog open={editing !== null} onOpenChange={(open) => { if (!open) setEditing(null); }}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>{editing?.name}</DialogTitle>
            <DialogDescription>{t('settingsCenter.cleaning.dialogHint')}</DialogDescription>
          </DialogHeader>
          {editing && <PropertyCleaningCard propertyId={editing.id} />}
        </DialogContent>
      </Dialog>
      <BulkCleaningDialog open={bulkOpen} onOpenChange={setBulkOpen} />
    </div>
  );
}
