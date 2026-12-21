import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { deployEnv } from '@/config/deploy-env';
import { pluginDownloadUrl, type EmbedBase } from './embed-snippet';

const STEPS = ['install', 'connect', 'dns', 'pages'] as const;

/**
 * The plugin for WordPress, in four steps (E41/F03/US01, NF-147, NF-148, PLG-FE-CONSOLE, NF-200, NF-201): download and activate it, press «Connetti a CasaZen» in the plugin and confirm
 * (the console page `/app/connect/wordpress` links the site to the agency account, so the address and the slug fill in by themselves), write the domain in the plugin and create the two DNS records it
 * shows, create the pages with the guided setup. The download is always there: the ZIP of the channel of this build, whatever is set (`pluginDownloadUrl`). The manual set-up, for whoever does not
 * connect the plugin, is a collapsed note under the steps, with the address and the slug of the org.
 */
export function EmbedPluginSteps({ origin }: { origin: EmbedBase }) {
  const { t } = useTranslation();
  const titleId = useId();
  const downloadUrl = pluginDownloadUrl(import.meta.env.VITE_WORDPRESS_PLUGIN_URL, deployEnv);

  return (
    <section className="min-w-0 space-y-3 sm:rounded-md sm:border sm:bg-card sm:p-6" aria-labelledby={titleId} data-testid="embed-plugin">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div>
          <h2 id={titleId} className="text-xl font-semibold">{t('embed.settings.plugin.title')}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t('embed.settings.plugin.requirements')}</p>
        </div>
        <Button asChild className="min-h-11">
          <a href={downloadUrl} rel="noopener noreferrer" data-testid="embed-plugin-download">
            <Download aria-hidden="true" className="size-4" />
            {t('embed.settings.plugin.download')}
          </a>
        </Button>
      </div>
      <ol className="divide-y border-y text-sm" data-testid="embed-plugin-steps">
        {STEPS.map((key, i) => (
          <li key={key} className="flex items-start gap-3 py-3 sm:py-4">
            <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded bg-muted font-semibold">{i + 1}</span>
            <div>
              <h3 className="font-semibold">{t(`embed.settings.plugin.headings.${key}`)}</h3>
              <p className="mt-1 text-muted-foreground">{t(`embed.settings.plugin.step${i + 1}`)}</p>
            </div>
          </li>
        ))}
      </ol>
      <details className="text-sm" data-testid="embed-plugin-manual">
        <summary className="cursor-pointer rounded-sm py-1 font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:min-h-11">
          {t('embed.settings.plugin.manual.title')}
        </summary>
        <div className="mt-2 space-y-1 text-muted-foreground">
          <p>{t('embed.settings.plugin.manual.description')}</p>
          <p className="break-words" data-testid="embed-plugin-address">
            {t('embed.settings.plugin.manual.address', { address: origin.base })}
          </p>
          <p className="break-words" data-testid="embed-plugin-slug">
            {origin.org ? t('embed.settings.plugin.manual.slug', { slug: origin.org }) : t('embed.settings.plugin.manual.slugNotNeeded')}
          </p>
        </div>
      </details>
    </section>
  );
}
