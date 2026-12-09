import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { useExistingInventoryBatch } from '@/queries/use-existing-inventory-import';
import { usePropertyConnections } from '@/queries/use-property-connections';
import type { ExistingInventoryBatch } from '@/types';
import { ExistingImportResult } from './existing-import-result';
import { hasConfirmedBatchScope } from './existing-inventory';
import { StepProblem } from './listing-parts';
import { StructureFirstStep } from './structure-first-step';

interface LegacyInventoryGateProps {
  batchId: string;
  connected: boolean;
  renderReady: (batch: ExistingInventoryBatch) => ReactNode;
}

export function LegacyInventoryGate({ batchId, connected, renderReady }: LegacyInventoryGateProps) {
  const { t } = useTranslation();
  const batch = useExistingInventoryBatch(batchId);
  const connections = usePropertyConnections({ enabled: connected });

  if (batch.isPending || (connected && connections.isPending)) {
    return <p role="status" className="text-sm text-muted-foreground">{t('octorate.connect.existing.progress.loading')}</p>;
  }
  if (batch.isError || (connected && connections.isError)) {
    return (
      <StepProblem
        title={t('octorate.connect.structure.legacyLoadFailed')}
        error={batch.error ?? connections.error}
        onRetry={() => { void batch.refetch(); if (connected) void connections.refetch(); }}
        testId="octorate-legacy-scope-load-error"
      />
    );
  }
  if (batch.data && connected && hasConfirmedBatchScope(batch.data, connections.data)) return renderReady(batch.data);

  return (
    <div className="space-y-4" data-testid="octorate-legacy-scope-blocked">
      <Alert variant="warning">{t('octorate.connect.structure.legacyScopeRequired')}</Alert>
      <StructureFirstStep
        propertyIds={batch.data?.propertyIds.length ? batch.data.propertyIds : undefined}
        allowCreate={false}
      />
      <ExistingImportResult batchId={batchId} readOnly />
    </div>
  );
}
