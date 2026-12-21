import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Circle, FileUp, ListChecks } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useWorkspace } from '@/hooks/use-workspace';
import { useLeases } from '@/queries/use-leases';
import { useProperties } from '@/queries/use-properties';

const PROPERTY_PATH = '/app/long-rent/properties/new?first=1';
const LEASE_PATH = '/app/long-rent/leases/new';
const UPLOAD_PATH = '/app/long-rent/documents/upload';

type StepKey = 'property' | 'lease' | 'register';

/**
 * Guide of a new long-term landlord (the short-rent area has the server checklist of its dashboard): the first property, the first
 * lease, then its registration. Derived from what is stored, never from a click, and gone once a lease is registered. While the data
 * loads or fails it shows nothing: a guide that says "todo" for a state it does not know is worse than no guide.
 */
export function LongRentGuide() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canRead = hasPermission('long-rent', 'property.read') && hasPermission('long-rent', 'lease.read');
  const properties = useProperties({ mode: 'long' }, { enabled: canRead });
  const leases = useLeases(undefined, { enabled: canRead });

  if (!canRead || !properties.data || !leases.data) return null;

  const canCreateLease = hasPermission('long-rent', 'lease.create');
  const hasProperty = properties.data.length > 0;
  const firstLease = leases.data[0];
  const steps: ReadonlyArray<{ key: StepKey; done: boolean; to: string | null }> = [
    { key: 'property', done: hasProperty, to: hasPermission('long-rent', 'property.write') ? PROPERTY_PATH : null },
    { key: 'lease', done: !!firstLease, to: hasProperty && canCreateLease ? LEASE_PATH : null },
    {
      key: 'register',
      done: leases.data.some((lease) => lease.status === 'Registered'),
      to: firstLease ? `/app/long-rent/leases/${firstLease.id}` : null,
    },
  ];
  if (steps.every((step) => step.done)) return null;

  const done = steps.filter((step) => step.done).length;
  return (
    <Card data-testid="long-rent-guide">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ListChecks className="h-5 w-5" aria-hidden />
          {t('longRentGuide.title')}
        </CardTitle>
        <CardDescription>
          {t('longRentGuide.description')} {t('longRentGuide.progress', { count: done, total: steps.length })}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <ol className="space-y-2">
          {steps.map((step) => (
            <li
              key={step.key}
              className="flex flex-wrap items-center justify-between gap-3 rounded-md border px-3 py-3"
              data-testid={`long-rent-guide-${step.key}`}
              data-state={step.done ? 'done' : 'todo'}
            >
              <div className="flex min-w-0 flex-1 items-start gap-3">
                {step.done ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-green-600" aria-hidden />
                ) : (
                  <Circle className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                )}
                <div className="space-y-1">
                  <p className="text-sm font-medium">{t(`longRentGuide.steps.${step.key}.title`)}</p>
                  <p className="text-xs text-muted-foreground">{t(`longRentGuide.steps.${step.key}.hint`)}</p>
                </div>
              </div>
              {!step.done && step.to && (
                <Button asChild size="sm" variant="outline">
                  <Link to={step.to}>{t(`longRentGuide.steps.${step.key}.cta`)}</Link>
                </Button>
              )}
            </li>
          ))}
        </ol>
        {!firstLease && canCreateLease && (
          <Button asChild variant="ghost" size="sm" data-testid="long-rent-guide-upload">
            <Link to={UPLOAD_PATH}>
              <FileUp aria-hidden />
              {t('longRentGuide.upload')}
            </Link>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
