import { GuideReader, GuideQuestions, RelatedArticles } from './components/guide-reader';
import { useParams } from 'react-router-dom';
import { SeoProductLink } from './components/seo-product-link';
import { useTranslation } from 'react-i18next';
import { Loader2, MapPin } from 'lucide-react';
import { useTouristTaxPage } from '@/queries/use-public-seo';
import { useSeoMeta } from '@/lib/seo-meta';
import { BrandEyebrow, BrandHero } from '@/features/public-site/components/brand-hero';
import { SeoDisclaimerFooter } from './components/seo-disclaimer-footer';
import { SeoContentLanguageNote } from './components/seo-content-language-note';
import { SeoCtaBlock } from './components/seo-cta-block';
import { FeaturedProperties } from './components/featured-properties';
import { TouristTaxCalculatorWidget } from './components/tourist-tax-calculator-widget';
import { sanitizeHtml } from '@/lib/sanitize-html';

export function TouristTaxCalculatorPage() {
  const { t } = useTranslation();
  const { comune = '' } = useParams<{ comune: string }>();
  const { data: page, isLoading, isError } = useTouristTaxPage(comune);

  useSeoMeta(
    page
      ? {
          title: page.title,
          description: page.metaDescription,
          canonicalUrl: page.canonicalUrl,
          ogType: 'article',
        }
      :
        isError
        ? { title: t('publicSeo.notFound'), noindex: true }
        : null,
  );

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center" data-testid="tourist-tax-page-loading">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (isError || !page) {
    return (
      <div className="mx-auto max-w-3xl py-8" data-testid="tourist-tax-page-not-found">
        <h1 className="text-2xl font-bold">{t('publicSeo.notFound')}</h1>
        <p className="mt-2 text-muted-foreground">
          {t('publicSeo.calculatorNotAvailable')}
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl" data-testid="tourist-tax-calculator-page">
      <div className="mb-6">
        <BrandHero
          eyebrow={<BrandEyebrow icon={<MapPin className="h-4 w-4" aria-hidden="true" />}>{page.comuneName}</BrandEyebrow>}
          title={page.title}
        />
      </div>
      <GuideReader page={page} />

      {page.bodyHtml && (
        <>
          <SeoContentLanguageNote contentLanguage={page.contentLanguage} />
          <article
            lang={page.contentLanguage}
            className="cz-guide-body"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(page.bodyHtml) }}
            data-testid="tourist-tax-page-body"
          />
        </>
      )}

      <div id="calcolo" className="scroll-mt-24">
      <TouristTaxCalculatorWidget
        comuneSlug={page.comuneSlug}
        comuneName={page.comuneName}
        rates={page.touristTaxRates ?? []}
      />

      </div>
      <GuideQuestions />
      <RelatedArticles page={page} />
      <SeoProductLink />
      {page.cta && <SeoCtaBlock cta={page.cta} comuneName={page.comuneName} comuneSlug={page.comuneSlug} />}
      <SeoDisclaimerFooter lastRefreshedAt={page.lastRefreshedAt} aiGenerated={page.aiGenerated} />

      <FeaturedProperties comuneSlug={page.comuneSlug} comuneName={page.comuneName} />
    </div>
  );
}
