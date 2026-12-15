import { parseDomains } from './supplier-site-panel-validation';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { ApiClient } from '@/api/client';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useShowcaseContent } from '@/queries/supplier/use-showcase';
import { OVERVIEW_PATH } from './showcase-model';

interface SiteSettings { enabled: boolean; domains: string[]; smart: boolean }
const endpoint = '/supplier/showcase/site';
const queryKey = ['supplier', 'showcase', 'site'] as const;

function embedCode(base: string, slug: string, label: string) {
  return `<div>
  <iframe src="${base}/embed/fornitori/${slug}/prenota" title="${label}" width="100%" height="520" style="border:0" loading="lazy" referrerpolicy="no-referrer"></iframe>
  <script src="${base}/embed/supplier-widget.js"></script>
  <a href="${base}/fornitori/${slug}" target="_blank" rel="noopener noreferrer">${label}</a>
</div>`;
}

export function SupplierSitePanel() {
  const { t } = useTranslation();
  const client = useQueryClient();
  const content = useShowcaseContent();
  const settings = useQuery({
    queryKey, queryFn: () => ApiClient.get<SiteSettings>(endpoint), retry: false, staleTime: 0,
  });
  const [enabled, setEnabled] = useState<boolean>();
  const [domains, setDomains] = useState<string>();
  const [copyState, setCopyState] = useState<'copied' | 'copyError'>();
  const save = useMutation({
    mutationFn: (body: Pick<SiteSettings, 'enabled' | 'domains'>) => ApiClient.put<SiteSettings>(endpoint, body),
    onSuccess: data => {
      client.setQueryData(queryKey, data);
      setEnabled(undefined);
      setDomains(undefined);
      void client.invalidateQueries({ queryKey: ['supplier-showcase'] });
      void client.invalidateQueries({ queryKey: ['supplier-website'] });
    },
  });
  if (settings.isError || content.isError) return <p role="alert">{t('supplierChannels.loadError')}</p>;
  if (!settings.data || !content.data) return <p role="status">{t('supplierShowcase.loading')}</p>;
  const site = settings.data;
  const text = domains ?? site.domains.join('\n');
  const parsed = parseDomains(text);
  const slug = content.data.publicPath?.match(/^\/fornitori\/([a-z0-9-]+)\/?$/i)?.[1];
  const base = content.data.publicUrl?.startsWith('https://') ? new URL(content.data.publicUrl).origin : window.location.origin;
  const siteUrl = slug ? base + '/fornitori/' + slug + '/sito' : null;
  const snippet = slug && site.smart && site.domains.length ? embedCode(base, slug, t('supplierChannels.open')) : null;
  const published = content.data.state === 'Online' || content.data.state === 'ChangesReady';
  return (
    <section className="grid max-w-2xl gap-5">
      <header className="grid gap-2">
        <h2 className="text-xl font-semibold">{t('supplierChannels.title')}</h2>
        <p>{t('supplierChannels.direct')}</p>
        <Link className="underline" to={OVERVIEW_PATH}>{t('supplierChannels.edit')}</Link>
      </header>
      {!site.smart ? <div className="grid gap-2 rounded-xl border p-4">
        <p>{t('supplierChannels.free')}</p>
        <Link className="underline" to="/app/supplier/settings?tab=piano">{t('supplierChannels.plan')}</Link>
      </div> : <>
        <form className="grid gap-4" onSubmit={event => {
          event.preventDefault();
          if (parsed && !save.isPending) save.mutate({ enabled: enabled ?? site.enabled, domains: parsed });
        }}>
          <fieldset className="grid gap-3" disabled={save.isPending}>
            <label className="flex items-start gap-2 font-semibold">
              <input type="checkbox" className="mt-1" checked={enabled ?? site.enabled} onChange={event => { save.reset(); setEnabled(event.target.checked); }} />
              {t('supplierChannels.enable')}
            </label>
            <p>{t('supplierChannels.site')}</p>
            {published && site.enabled && siteUrl && <a className="break-all underline" href={siteUrl} target="_blank" rel="noreferrer">
              {siteUrl}
            </a>}
            {!published && <p>{t('supplierChannels.publish')}</p>}
            <label className="grid gap-2">
              <strong>{t('supplierChannels.domains')}</strong>
              {t('supplierChannels.hint')}
              <Textarea rows={3} value={text} spellCheck={false} aria-invalid={!parsed}
                onChange={event => { save.reset(); setDomains(event.target.value); setCopyState(undefined); }} />
            </label>
            {!parsed && <p role="alert">{t('supplierChannels.invalid')}</p>}
            <Button className="justify-self-start" type="submit" disabled={!parsed || save.isPending}>{t('supplierChannels.save')}</Button>
          </fieldset>
          {save.isError && <p role="alert">{t('supplierChannels.error')}</p>}
          {save.isSuccess && <p role="status">{t('supplierChannels.saved')}</p>}
        </form>
        {published && snippet && <div className="grid gap-2">
          <h3 className="font-semibold">{t('supplierChannels.code')}</h3>
          <p>{t('supplierChannels.instructions')}</p>
          <Textarea rows={7} readOnly aria-label={t('supplierChannels.code')} className="font-mono text-xs" value={snippet} onFocus={event => event.target.select()} />
          <Button className="justify-self-start" variant="outline" type="button" onClick={async () => {
            try { await navigator.clipboard.writeText(snippet); setCopyState('copied'); }
            catch { setCopyState('copyError'); }
          }}>{t('supplierChannels.copy')}</Button>
          {copyState && <p role="status">{t('supplierChannels.' + copyState)}</p>}
        </div>}
      </>}
    </section>
  );
}
