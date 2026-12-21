import { useTranslation } from 'react-i18next';
import type { SiteLegal } from '../site-config';
import { channelFaq } from '../site-faq';
import { sitePageById } from '../site-pages';
import { Faq, PageHeader, PrimaryLink, SecondaryLink, Section } from './site-blocks';
import { InviteCta } from './site-pages-content';

export function ChannelManagerPage({ legal }: { legal: SiteLegal }) {
  const { t, i18n } = useTranslation();
  const rentals = sitePageById('shortRent').path;
  return (
    <>
      <PageHeader title={t('site.channels.title')} intro={t('site.channels.intro')}>
        <PrimaryLink href={`${rentals}#demo`}>{t('site.channels.demo')}</PrimaryLink>
        <SecondaryLink href="/#prezzi">{t('site.channels.plans')}</SecondaryLink>
      </PageHeader>
      <Section title={t('site.channels.example')} intro={t('site.channels.scenario')}>
        <h3 className="mb-5 text-2xl font-semibold text-ink-800">{t('site.channels.compare')}</h3>
        <div className="grid gap-5 lg:grid-cols-2">
          {(['ical', 'manager'] as const).map(method => (
            <div key={method} className="rounded-3xl border border-ink-700/10 bg-cream-50 p-6 sm:p-8">
              <h4 className="text-xl font-semibold text-ink-800">{t(`site.channels.${method}`)}</h4>
              <ol className="mt-4 list-decimal space-y-4 pl-5 leading-relaxed text-ink-600">
                {[1, 2, 3].map(step => (
                  <li key={step}>{t(`site.channels.${method === 'ical' ? 'i' : 'm'}${step}`)}</li>
                ))}
              </ol>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <SecondaryLink href="/guida/canali-channel-manager.html">{t('site.channels.guide')}</SecondaryLink>
          <SecondaryLink href={rentals}>{t('site.channels.pms')}</SecondaryLink>
        </div>
      </Section>
      <Section title={t('site.channels.check')} intro={t('site.channels.lead')} tone="cream">
        <Faq items={channelFaq(t, i18n.language)} />
      </Section>
      <Section title={t('site.home.finalCta.title')} intro={t('site.home.finalCta.text')} tone="terra">
        <InviteCta legal={legal} />
      </Section>
    </>
  );
}
