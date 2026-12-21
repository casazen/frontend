import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErrorState } from '@/components/shared/error-state';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { getProblemMessage } from '@/lib/api-errors';
import { useOrgSettings, useUpdateOrgSettings } from '@/features/settings/organization/use-org-settings';
import type { OrgSettings } from '@/types';
import { SheetSaveBar } from '../property-sheet/sheet-save-bar';

const minutesOf = (time: string | null | undefined) => (time ? time.slice(0, 5) : '');

export function PropertyDefaultsPage() {
  const { t } = useTranslation();
  const settings = useOrgSettings();
  if (settings.isLoading) return <Skeleton className="h-48 w-full" />;
  if (settings.isError || !settings.data) {
    return <ErrorState title={t('settingsCenter.propertyDefaults.loadError')} error={settings.error} onRetry={() => void settings.refetch()} />;
  }
  return <PropertyDefaultsForm key={settings.data.updatedAt ?? 'new'} settings={settings.data} />;
}

function PropertyDefaultsForm({ settings }: { settings: OrgSettings }) {
  const { t } = useTranslation();
  const update = useUpdateOrgSettings();
  const saved = minutesOf(settings.propertyDefaults?.lateArrivalUntil);
  const [lateArrival, setLateArrival] = useState(saved);
  const changes = lateArrival !== saved ? [t('settingsCenter.propertyDefaults.lateArrival')] : [];

  const save = () =>
    update.mutate({
      name: settings.name,
      slug: settings.slug,
      contactEmail: settings.contactEmail,
      contactEmailPublic: settings.contactEmailPublic,
      defaultLateArrivalUntil: lateArrival || null,
    });

  return (
    <form onSubmit={(event) => { event.preventDefault(); save(); }} className="space-y-6" data-testid="settings-property-defaults">
      <div>
        <h1 className="font-display text-xl font-semibold">{t('settingsCenter.pages.properties_defaults.title')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{t('settingsCenter.propertyDefaults.description')}</p>
      </div>

      <section aria-labelledby="property-defaults-times" className="space-y-3 rounded-xl border bg-card p-4 sm:p-5">
        <h2 id="property-defaults-times" className="text-base font-semibold">{t('settingsCenter.propertyDefaults.timesTitle')}</h2>
        <Field label={t('settingsCenter.propertyDefaults.lateArrival')} hint={t('settingsCenter.propertyDefaults.lateArrivalHint')}>
          <Input
            type="time"
            value={lateArrival}
            onChange={(event) => setLateArrival(event.target.value)}
            className="max-w-40"
            data-testid="property-defaults-late-arrival"
          />
        </Field>
      </section>

      <SheetSaveBar
        changes={changes}
        saving={update.isPending}
        onCancel={() => setLateArrival(saved)}
        onSave={save}
        error={update.isError ? getProblemMessage(update.error, t) ?? t('orgSettings.saveFailed') : null}
        lastChange={settings}
      />
    </form>
  );
}
