import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { SkeletonLine } from '@/components/ui/skeleton';
import { FEATURE_FLAGS_QUERY_KEY } from '@/contexts/feature-flags-context';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { cn } from '@/lib/utils';

export function FlagsCard() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { flags, isLoading, isError } = useFeatureFlags();

  if (isError) {
    return (
      <ErrorState
        title={t('admin.integrations.flags.loadError')}
        onRetry={() => void queryClient.refetchQueries({ queryKey: FEATURE_FLAGS_QUERY_KEY })}
        testId="admin-integrations-flags-error"
      />
    );
  }

  const entries = Object.entries(flags).sort(([a], [b]) => a.localeCompare(b));
  const enabled = entries.filter(([, on]) => on).length;

  return (
    <Card data-testid="admin-integrations-flags">
      <CardHeader className="space-y-1">
        <CardTitle aria-level={2}>{t('admin.integrations.flags.title')}</CardTitle>
        <p className="text-sm text-muted-foreground">{t('admin.integrations.flags.description')}</p>
      </CardHeader>
      <CardContent className="space-y-3">
        {isLoading ? (
          <SkeletonLine lines={4} label={t('admin.integrations.flags.loading')} />
        ) : (
          <>
            <p className="text-sm">{t('admin.integrations.flags.summary', { enabled, total: entries.length })}</p>
            <Accordion type="multiple" className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,21rem),1fr))] items-start gap-2">
              {entries.map(([name, on]) => {
                const status = on ? t('admin.integrations.flags.on') : t('admin.integrations.flags.off');
                return (
                  <AccordionItem key={name} value={name} className="rounded-lg border data-[state=open]:border-primary/50">
                    <AccordionTrigger
                      aria-label={`${name} ${status}`}
                      className="min-h-11 min-w-0 cursor-pointer gap-2 px-3 py-2 text-sm font-normal hover:bg-muted/50"
                    >
                      <code className="min-w-0 flex-1 [overflow-wrap:anywhere]">{name}</code>
                      <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-xs font-medium', on ? 'bg-success-soft text-success-foreground' : 'bg-muted text-muted-foreground')}>
                        {status}
                      </span>
                    </AccordionTrigger>
                    <AccordionContent className="px-3 pb-3 text-sm leading-relaxed text-muted-foreground">
                      <p>{t([`admin.integrations.flags.details.${name}`, 'admin.integrations.flags.unavailable'])}</p>
                    </AccordionContent>
                  </AccordionItem>
                );
              })}
            </Accordion>
          </>
        )}
      </CardContent>
    </Card>
  );
}
