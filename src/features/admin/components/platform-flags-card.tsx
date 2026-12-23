import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { PanelSection } from '@/components/shared/panel-section';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { FEATURE_FLAGS_QUERY_KEY } from '@/contexts/feature-flags-context';
import { useFeatureFlags } from '@/hooks/use-feature-flags';

const FIRST_ROWS = 8;

export function FlagsCard() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { flags, isLoading, isError } = useFeatureFlags();
  const [all, setAll] = useState(false);

  if (isError) {
    return (
      <ErrorState
        title={t('admin.integrations.flags.loadError')}
        onRetry={() => void queryClient.refetchQueries({ queryKey: FEATURE_FLAGS_QUERY_KEY })}
        testId="admin-integrations-flags-error"
      />
    );
  }

  const entries = Object.entries(flags).sort(([a, aOn], [b, bOn]) => Number(bOn) - Number(aOn) || a.localeCompare(b));
  const enabled = entries.filter(([, on]) => on).length;
  const shown = all ? entries : entries.slice(0, FIRST_ROWS);

  return (
    <PanelSection level={2} title={t('admin.integrations.flags.title')} testId="admin-integrations-flags">
      {isLoading ? (
        <SkeletonLine lines={4} label={t('admin.integrations.flags.loading')} />
      ) : (
        <>
          <p className="text-[13px]">{t('admin.integrations.flags.summary', { enabled, total: entries.length })}</p>
          <ul className="divide-y border-t max-md:rounded-lg max-md:border">
            {shown.map(([name, on]) => {
              const key = name.charAt(0).toUpperCase() + name.slice(1);
              return (
                <li key={name} className="flex items-center gap-3 py-2.5 max-md:px-3">
                  <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <p className="text-[13px] font-semibold max-md:text-sm">{key}</p>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {t([`admin.integrations.flags.details.${name}`, 'admin.integrations.flags.unavailable'])} <code className="font-mono max-md:hidden">Features__{key}</code>
                    </p>
                  </div>
                  {on ? (
                    <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-success-border bg-success-soft px-2 py-0.5 text-xs font-semibold text-success-foreground">
                      <Check className="size-3" aria-hidden="true" />{t('admin.integrations.flags.on')}
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 rounded-full border bg-muted px-2 py-0.5 text-xs font-semibold">{t('admin.integrations.flags.off')}</span>
                  )}
                </li>
              );
            })}
          </ul>
          {entries.length > FIRST_ROWS && (
            <Button type="button" variant="outline" size="sm" className="max-md:min-h-12 max-md:w-full pointer-coarse:min-h-11" aria-expanded={all} onClick={() => setAll(value => !value)}>
              {t(all ? 'admin.integrations.flags.showLess' : 'admin.integrations.flags.showAll', { total: entries.length })}
            </Button>
          )}
        </>
      )}
    </PanelSection>
  );
}
