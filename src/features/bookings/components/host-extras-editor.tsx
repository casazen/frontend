import { ServiceCatalog } from '@/components/shared/service-catalog/service-catalog';
import { HostExtraDialog } from './host-extra-dialog';
import { emptyHostExtra, HOST_EXTRAS_KEY, type Extra } from './host-extra-model';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ApiClient } from '@/api/client';
import { Button } from '@/components/ui/button';

export function HostExtrasEditor({ propertyId, suggestions }: {
  propertyId: string;
  suggestions?: ReadonlyArray<{ name: string; price: number }>;
}) {
  const { t, i18n } = useTranslation();
  const language = i18n.language?.startsWith('it') ? 'it' : 'en';
  const catalogPath = `/properties/${propertyId}/guest-host-extras`;
  const catalog = useQuery({ queryKey: [HOST_EXTRAS_KEY, propertyId], queryFn: () => ApiClient.get<Extra[]>(catalogPath) });
  const [draft, setDraft] = useState<Extra>();

  return (
    <section className="grid gap-4 rounded-lg border bg-card p-4">
      <h2 className="font-medium">{t('portalSetupDialog.extraDescription')}</h2>
      {catalog.isPending && <p role="status">{t('portalSetupDialog.loading')}</p>}
      {catalog.isError && <p role="alert">{t('portalSetupDialog.error')}</p>}
      {!!catalog.data?.length && <ServiceCatalog items={catalog.data.map(extra => ({
        id: extra.id, name: extra.name, summary: extra.description, category: t('portalSetupDialog.extraDescription'),
        price: extra.price, priceLabel: extra.price.toLocaleString(language), status: extra.published ? t('portalSetupDialog.published') : t('portalSetupDialog.draft'), active: extra.published,
      }))} renderAction={id => <Button variant="ghost" onClick={() => setDraft(catalog.data.find(extra => extra.id === id))}>{t('serviceCatalog.manage')}</Button>} />}
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => setDraft(emptyHostExtra)}>{t('portalSetupDialog.newExtra')}</Button>
        {suggestions?.map((item) => (
          <Button variant="outline" type="button" key={item.name}
            onClick={() => setDraft({ ...emptyHostExtra, name: item.name, price: item.price })}>
            {t('portalSetupDialog.newExtra')} · {item.name}
          </Button>
        ))}
      </div>
      {draft && <HostExtraDialog item={catalog.data?.find(extra => extra.id === draft.id) ?? draft}
        catalogPath={catalogPath} onClose={() => setDraft(undefined)} refresh={catalog.refetch} />}
    </section>
  );
}
