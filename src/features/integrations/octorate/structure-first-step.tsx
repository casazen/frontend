import { useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { withReturnTo } from '@/features/marketplace/lib/return-to';
import { inventoryPlanPart, withPlanPart } from '@/features/onboarding/plan-return';
import { PROPERTY_CREATE_PATH, propertyConnectionJourneyPath } from '@/features/properties/properties-paths';
import { useWorkspace } from '@/hooks/use-workspace';
import { usePropertyConnections } from '@/queries/use-property-connections';
import { SHORT_PROPERTIES_OVERVIEW, useProperties } from '@/queries/use-properties';
import { StepProblem } from './listing-parts';

interface StructureFirstStepProps {
  propertyIds?: readonly string[];
  allowCreate: boolean;
}

const LINK_TARGET = 'h-auto min-h-11 whitespace-normal py-2 text-left';

export function StructureFirstStep({ propertyIds, allowCreate }: StructureFirstStepProps) {
  const { t, i18n } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { pathname, search } = useLocation();
  const [params] = useSearchParams();
  const [filter, setFilter] = useState('');
  const properties = useProperties(SHORT_PROPERTIES_OVERVIEW, { fresh: true });
  const connections = usePropertyConnections();
  const byProperty = new Map((connections.isError ? [] : connections.data ?? []).map((connection) => [connection.propertyId, connection]));
  const targetId = params.get('propertyId');
  const scope = propertyIds ? new Set(propertyIds) : null;
  const scoped = (properties.data ?? []).filter((property) => !scope || scope.has(property.id));
  const selected = targetId ? scoped.find((property) => property.id === targetId) : undefined;
  const term = filter.trim().toLocaleLowerCase(i18n.language);
  const visible = (selected ? [selected] : scoped).filter((property) =>
    `${property.name} ${property.city}`.toLocaleLowerCase(i18n.language).includes(term),
  );
  const returnTo = pathname + search;
  const create = withReturnTo(withPlanPart(`${PROPERTY_CREATE_PATH}?prepareStructure=1`, inventoryPlanPart(params)), returnTo);
  const showCreate = allowCreate && !targetId && hasPermission('short-rent', 'property.write');

  if (properties.isPending) return <p role="status" className="text-sm text-muted-foreground">{t('octorate.connect.structure.loading')}</p>;
  if (properties.isError) {
    return <StepProblem title={t('octorate.connect.structure.loadFailed')} error={properties.error} onRetry={() => void properties.refetch()} testId="octorate-structure-load-error" />;
  }

  return (
    <section aria-label={t('octorate.connect.structure.title')} className="space-y-4" data-testid="octorate-structure-step">
      {targetId && !selected ? <Alert variant="warning">{t('octorate.connect.structure.selectedUnavailable')}</Alert> : null}
      {!selected && scoped.length > 6 ? (
        <label className="block space-y-1 text-sm font-medium">
          <span>{t('octorate.connect.structure.search')}</span>
          <Input type="search" value={filter} onChange={(event) => setFilter(event.target.value)} className="min-h-11" />
        </label>
      ) : null}
      {visible.length > 0 ? (
        <ul className="divide-y rounded-lg border" role="list">
          {visible.map((property) => {
            const connection = byProperty.get(property.id);
            const ready = connection?.associationStatus === 'Linked';
            const unknown = connections.isPending || connections.isError;
            const status = ready ? t('octorate.connect.structure.associated')
              : unknown ? t('octorate.connect.structure.statusUnknown')
              : connection?.associationStatus === 'NeedsRoom' ? t('octorate.connect.structure.needsRoom')
              : connection?.preparationStatus ? t(`activationJourney.preparation.${connection.preparationStatus}`)
              : t('octorate.connect.structure.notAssociated');
            return (
              <li key={property.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-3 sm:p-4">
                <div className="min-w-0">
                  <p className="break-words font-medium">{property.name}</p>
                  {property.city ? <p className="text-sm text-muted-foreground">{property.city}</p> : null}
                  <p className="mt-1 text-sm text-muted-foreground">{status}</p>
                </div>
                <Button asChild size="sm" variant={ready ? 'default' : 'outline'} className={LINK_TARGET}>
                  <Link to={withReturnTo(propertyConnectionJourneyPath(property.id), returnTo)} data-testid={`octorate-structure-${property.id}`}>
                    {t(`octorate.connect.structure.${ready ? 'openPortals' : 'openPreparation'}`)}
                    <span className="sr-only">{` · ${property.name}`}</span>
                  </Link>
                </Button>
              </li>
            );
          })}
        </ul>
      ) : <p className="text-sm text-muted-foreground">{t(term ? 'octorate.connect.structure.noMatches' : 'octorate.connect.structure.empty')}</p>}
      {showCreate ? (
        <div className="space-y-2">
          <p className="text-sm text-muted-foreground">{t('octorate.connect.structure.createHint')}</p>
          <Button asChild variant="outline" className={LINK_TARGET}>
            <Link to={create} data-testid="octorate-structure-create">{t('octorate.connect.structure.createLocal')}</Link>
          </Button>
        </div>
      ) : null}
    </section>
  );
}
