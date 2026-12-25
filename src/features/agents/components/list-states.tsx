import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';

export function ListLoading({ testId }: { testId: string }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-3" role="status" data-testid={testId}>
      <Skeleton className="h-11" />
      {[0, 1, 2, 3].map((row) => <Skeleton key={row} className="h-18" />)}
      <span className="sr-only">{t('agents.loading')}</span>
    </div>
  );
}

export function NothingFound({ children, onClear }: { children: ReactNode; onClear: () => void }) {
  const { t } = useTranslation();
  return (
    <div role="status" className="space-y-3 rounded-lg border bg-card px-5 py-8 text-center text-sm">
      <p>{children}</p>
      <Button type="button" variant="outline" className="min-h-11" onClick={onClear}>{t('listView.clear')}</Button>
    </div>
  );
}
