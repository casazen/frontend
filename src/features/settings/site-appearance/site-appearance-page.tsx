import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ExternalLink, Loader2, ShieldAlert } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { BookingSiteNav } from '../components/booking-site-nav';
import { ChoiceCard, ChoiceGroup } from '@/components/ui/choice-card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { Hero } from '@/features/public-site/components/Hero';
import { resolvePublicColorScheme, usePublicSiteTokens } from '@/features/public-site/public-site-tokens';
import { useWorkspace } from '@/hooks/use-workspace';
import { needsOrgSetup } from '@/lib/onboarding';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { analyzePrimaryColor, buttonColorVars, publicSiteColorStyle } from '@/lib/public-site-colors';
import {
  PUBLIC_SITE_FONTS,
  PUBLIC_SITE_THEMES,
  PUBLIC_SITE_THEME_PALETTES,
  THEME_DEFAULT_FONT,
  normalizeHexColor,
  resolvePublicSiteFont,
  resolvePublicSiteTheme,
  type PublicSiteFontId,
  type PublicSiteThemeId,
} from '@/lib/public-site-themes';
import { cn } from '@/lib/utils';
import { useCurrentUser } from '@/queries/use-users';
import type { BrandingImageKind, OrgBranding, PublicColorScheme } from '@/types';
import '@/styles/public-tokens.css';
import { BRANDING_IMAGE_ACCEPT, TAGLINE_MAX_LENGTH, checkBrandingImageFile, imageLimitParams } from './branding-rules';
import { useOrgBranding, useRemoveBrandingImage, useUpdateOrgBranding, useUploadBrandingImage } from './use-org-branding';

const ORG_SETTINGS_PATH = '/app/short-rent/settings/organization';

const PUBLIC_PATH_PREFIX = '/book/';

const FONT_SAMPLE = 'Aa';

const COLOR_SCHEMES: readonly PublicColorScheme[] = ['light', 'dark'];

function formatRatio(ratio: number, language: string): string {
  return (Math.floor(ratio * 10) / 10).toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}

interface BrandingForm {
  themeId: PublicSiteThemeId;
  fontId: PublicSiteFontId | null;
  colorScheme: PublicColorScheme;
  primaryColor: string;
  tagline: string;
}

function toForm(branding: OrgBranding): BrandingForm {
  return {
    themeId: resolvePublicSiteTheme(branding.publicThemeId),
    fontId: resolvePublicSiteFont(branding.publicFontId),
    colorScheme: resolvePublicColorScheme(branding.publicColorScheme),
    primaryColor: branding.primaryColor ?? '',
    tagline: branding.tagline ?? '',
  };
}

function validate(form: BrandingForm): Partial<Record<'primaryColor' | 'tagline', string>> {
  const errors: Partial<Record<'primaryColor' | 'tagline', string>> = {};
  if (form.primaryColor.trim() && !normalizeHexColor(form.primaryColor)) {
    errors.primaryColor = 'siteAppearance.errors.colorInvalid';
  }
  if (form.tagline.trim().replace(/\s+/g, ' ').length > TAGLINE_MAX_LENGTH) {
    errors.tagline = 'siteAppearance.errors.taglineTooLong';
  }
  return errors;
}

export function SiteAppearancePage() {
  return (
    <AppShell>
      <SiteAppearanceContent />
    </AppShell>
  );
}

export function SiteAppearanceContent() {
  const { t, i18n } = useTranslation();
  const { contexts } = useWorkspace();
  const isAdmin = isOrgBillingAdmin(contexts);
  const { user } = useCurrentUser();
  const brandingQuery = useOrgBranding(isAdmin);
  const updateBranding = useUpdateOrgBranding();
  const casazenTokens = usePublicSiteTokens();

  const logo = useImageDraft('logo');
  const hero = useImageDraft('hero');
  const [draft, setDraft] = useState<BrandingForm>();
  const [submitted, setSubmitted] = useState(false);
  const [saveError, setSaveError] = useState<string>();
  const [saving, setSaving] = useState(false);

  if (user && needsOrgSetup(user)) return <Navigate to="/onboarding" replace />;

  const saved = brandingQuery.data && toForm(brandingQuery.data);
  const form = draft ?? saved;
  const styleDirty = draft && JSON.stringify(draft) !== JSON.stringify(saved);
  const dirty = styleDirty || logo.changed || hero.changed;
  const fieldErrors = submitted && form ? validate(form) : {};

  const handleSave = async () => {
    if (!form || !dirty || saving) return;
    setSubmitted(true);
    setSaveError(undefined);
    if (Object.keys(validate(form)).length > 0) return;
    setSaving(true);
    let applied = false;
    try {
      // Separate endpoints: only clear drafts acknowledged by the server.
      for (const image of [logo, hero]) {
        if (!image.changed) continue;
        await image.save();
        applied = true;
      }
      if (styleDirty) {
        await updateBranding.mutateAsync({
          primaryColor: normalizeHexColor(form.primaryColor),
          publicThemeId: form.themeId,
          publicFontId: form.fontId,
          ...(casazenTokens ? { publicColorScheme: form.colorScheme } : {}),
          tagline: form.tagline.trim().replace(/\s+/g, ' ') || null,
        });
      }
      setDraft(undefined);
      setSubmitted(false);
    } catch {
      setSaveError(applied ? 'siteAppearance.partial' : 'siteAppearance.saveFailed');
    } finally {
      setSaving(false);
    }
  };

  const renderContent = () => {
    if (!isAdmin) {
      return (
        <div
          role="alert"
          data-testid="site-appearance-admin-required"
          className="flex items-start gap-3 rounded-lg border bg-muted/40 p-6 text-sm"
        >
          <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
          <div className="space-y-1">
            <p className="font-medium">{t('orgSettings.adminRequired.title')}</p>
            <p className="text-muted-foreground">{t('siteAppearance.adminRequired')}</p>
          </div>
        </div>
      );
    }

    if (brandingQuery.isPending) {
      return (
        <div className="grid gap-6 lg:grid-cols-2" data-testid="site-appearance-loading">
          <Skeleton className="h-96 w-full" />
          <Skeleton className="h-96 w-full" />
        </div>
      );
    }

    if (brandingQuery.isError) {
      return (
        <div
          role="alert"
          data-testid="site-appearance-error"
          className="space-y-3 rounded-md border border-destructive/40 p-4 text-sm"
        >
          <p className="text-destructive">{t('siteAppearance.loadError')}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void brandingQuery.refetch()}>
            {t('shared.errorFallback.tryAgain')}
          </Button>
        </div>
      );
    }

    if (!form) return null;
    const setForm = (update: (previous: BrandingForm) => BrandingForm) => {
      setSaveError(undefined);
      setDraft(update(form));
    };
    const current = brandingQuery.data;
    const branding = { ...current, logoUrl: logo.preview(current.logoUrl), heroImageUrl: hero.preview(current.heroImageUrl) };
    const previewColor = normalizeHexColor(form.primaryColor);
    const colorPickerValue = previewColor ?? PUBLIC_SITE_THEME_PALETTES[form.themeId].primary;
    const colorStyle = publicSiteColorStyle(previewColor, form.themeId);
    const colorAnalysis = previewColor ? analyzePrimaryColor(previewColor, form.themeId) : null;
    const activeFontId = form.fontId ?? THEME_DEFAULT_FONT[form.themeId];

    return (
      <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <fieldset disabled={saving} className="min-w-0 space-y-5">
          <section id="appearance-images" className="space-y-2" data-testid="site-appearance-images">
            <h2 className="font-semibold">{t('siteAppearance.images.title')}</h2>
            <div className="divide-y rounded-md border bg-card px-3">
              <BrandingImageField image={logo} url={branding.logoUrl} resetError={() => setSaveError(undefined)} />
              <BrandingImageField image={hero} url={branding.heroImageUrl} resetError={() => setSaveError(undefined)} />
            </div>
          </section>
          <details className="text-xs text-muted-foreground">
            <summary className="cursor-pointer">{t('siteAppearance.uploadHint')}</summary>
            <p>{t('siteAppearance.images.logo.hint', imageLimitParams('logo'))}</p>
            <p>{t('siteAppearance.images.hero.hint', imageLimitParams('hero'))}</p>
          </details>
          <section id="appearance-style" data-testid="site-appearance-form" className="min-w-0 space-y-3">
            <h2 className="font-semibold">{t('siteAppearance.style.title')}</h2>
            <div className="space-y-2">
              <Label htmlFor="site-primary-color">{t('siteAppearance.color.label')}</Label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="color"
                  aria-label={t('siteAppearance.color.picker')}
                  className="h-9 w-12 cursor-pointer rounded border bg-transparent p-0.5"
                  value={colorPickerValue}
                  onChange={(e) => setForm((f) => ({ ...f, primaryColor: e.target.value }))}
                  data-testid="site-primary-color-picker"
                />
                <Input
                  id="site-primary-color"
                  className="w-36 font-mono"
                  value={form.primaryColor}
                  placeholder={t('siteAppearance.color.placeholder')}
                  maxLength={7}
                  aria-invalid={fieldErrors.primaryColor ? true : undefined}
                  onChange={(e) => setForm((f) => ({ ...f, primaryColor: e.target.value }))}
                  data-testid="site-primary-color-input"
                />
                {form.primaryColor ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setForm((f) => ({ ...f, primaryColor: '' }))}
                    data-testid="site-primary-color-reset"
                  >
                    {t('siteAppearance.color.useTheme')}
                  </Button>
                ) : null}
              </div>
              <p className="text-sm text-muted-foreground">
                {form.primaryColor ? t('siteAppearance.color.help') : t('siteAppearance.color.usingTheme')}
              </p>
              {fieldErrors.primaryColor ? (
                <p className="text-sm text-destructive" data-testid="site-primary-color-error">
                  {t(fieldErrors.primaryColor)}
                </p>
              ) : null}
              {colorAnalysis ? (
                <details data-testid="site-color-contrast" className="space-y-1 text-sm">
                  <summary className="cursor-pointer">{t('siteAppearance.contrastDetails')}</summary>
                  <p className="flex items-center gap-2 font-medium">
                    <span
                      className="inline-flex h-6 min-w-12 items-center justify-center rounded px-2 text-xs font-semibold"
                      style={{ background: colorAnalysis.primary, color: colorAnalysis.onPrimary }}
                      aria-hidden
                    >
                      {FONT_SAMPLE}
                    </span>
                    {t('siteAppearance.color.contrast.title')}
                  </p>
                  <p data-testid="site-color-contrast-button">
                    {t(
                      colorAnalysis.onPrimary === '#ffffff'
                        ? 'siteAppearance.color.contrast.buttonLight'
                        : 'siteAppearance.color.contrast.buttonDark',
                      { ratio: formatRatio(colorAnalysis.onPrimaryRatio, i18n.language) },
                    )}
                  </p>
                  {colorAnalysis.primaryTextAdjusted ? (
                    <p className="text-muted-foreground" data-testid="site-color-contrast-adjusted">
                      {t('siteAppearance.color.contrast.textAdjusted', { color: colorAnalysis.primaryText })}
                    </p>
                  ) : null}
                </details>
              ) : null}
            </div>

            {casazenTokens ? (
              <div className="space-y-2" data-testid="site-color-scheme-section">
                <Label htmlFor="site-color-scheme">{t('siteAppearance.colorScheme.label')}</Label>
                <Select
                  id="site-color-scheme"
                  wrapperClassName="w-48"
                  value={form.colorScheme}
                  onChange={(e) => setForm((f) => ({ ...f, colorScheme: resolvePublicColorScheme(e.target.value) }))}
                  data-testid="site-color-scheme"
                >
                  {COLOR_SCHEMES.map((scheme) => (
                    <option key={scheme} value={scheme}>
                      {t(`siteAppearance.colorScheme.options.${scheme}`)}
                    </option>
                  ))}
                </Select>
              </div>
            ) : null}

            <details className="group min-w-0 rounded-md border bg-card px-3">
              <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 py-2 text-sm">
                <span>
                  <strong className="block font-semibold">{t('siteAppearance.styleEdit')}</strong>
                  {t(`siteAppearance.theme.options.${form.themeId}.name`)} ·{' '}
                  {t(`siteAppearance.font.options.${activeFontId}.name`)}
                </span>
                <ChevronDown size={16} aria-hidden className="group-open:rotate-180" />
              </summary>
              <div className="min-w-0 space-y-4 border-t py-3">
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">{t('siteAppearance.theme.label')}</legend>
                  <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-1 2xl:grid-cols-3">
                    {PUBLIC_SITE_THEMES.map((themeId) => (
                      <label
                        key={themeId}
                        className={cn(
                          'flex min-w-0 cursor-pointer flex-col gap-1 rounded-md border p-3 text-sm',
                          form.themeId === themeId && 'border-primary ring-1 ring-primary',
                        )}
                      >
                        <span className="flex items-center gap-2 font-medium">
                          <input
                            type="radio"
                            name="public-theme"
                            value={themeId}
                            checked={form.themeId === themeId}
                            onChange={() => setForm((f) => ({ ...f, themeId }))}
                            data-testid={`site-theme-${themeId}`}
                          />
                          {t(`siteAppearance.theme.options.${themeId}.name`)}
                        </span>
                        <ThemeSample themeId={themeId} fontId={form.fontId} style={colorStyle} />
                        <span className="text-muted-foreground">{t(`siteAppearance.theme.options.${themeId}.description`)}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>

                <div className="space-y-2" data-testid="site-font-section">
                  <ChoiceGroup legend={t('siteAppearance.font.label')} legendVisible minCardWidth={12}>
                    {PUBLIC_SITE_FONTS.map((fontId) => (
                      <ChoiceCard
                        key={fontId}
                        name="public-font"
                        value={fontId}
                        checked={activeFontId === fontId}
                        onChange={() => setForm((f) => ({ ...f, fontId }))}
                        data-testid={`site-font-${fontId}`}
                        title={
                          <span className="flex items-center gap-3">
                            <FontSample themeId={form.themeId} fontId={fontId} style={colorStyle} />
                            {t(`siteAppearance.font.options.${fontId}.name`)}
                          </span>
                        }
                        description={t(`siteAppearance.font.options.${fontId}.description`)}
                      />
                    ))}
                  </ChoiceGroup>
                  {form.fontId ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setForm((f) => ({ ...f, fontId: null }))}
                      data-testid="site-font-reset"
                    >
                      {t('siteAppearance.font.useTheme')}
                    </Button>
                  ) : (
                    <p className="text-sm text-muted-foreground">{t('siteAppearance.font.usingTheme')}</p>
                  )}
                </div>
              </div>
            </details>
            <div className="space-y-2">
              <Label htmlFor="site-tagline">{t('siteAppearance.tagline.label')}</Label>
              <Textarea
                id="site-tagline"
                rows={2}
                value={form.tagline}
                placeholder={t('siteAppearance.tagline.placeholder')}
                aria-invalid={fieldErrors.tagline ? true : undefined}
                onChange={(e) => setForm((f) => ({ ...f, tagline: e.target.value }))}
                data-testid="site-tagline-input"
              />
              <p className="text-sm text-muted-foreground">
                {t('siteAppearance.tagline.counter', {
                  length: form.tagline.trim().replace(/\s+/g, ' ').length,
                  max: TAGLINE_MAX_LENGTH,
                })}
              </p>
              {fieldErrors.tagline ? (
                <p className="text-sm text-destructive" data-testid="site-tagline-error">
                  {t(fieldErrors.tagline, { maxLength: TAGLINE_MAX_LENGTH })}
                </p>
              ) : null}
            </div>
          </section>
        </fieldset>
        <SitePreview
          branding={branding}
          themeId={form.themeId}
          fontId={form.fontId}
          colorScheme={casazenTokens ? form.colorScheme : 'light'}
          colorStyle={colorStyle}
          tagline={form.tagline.trim() || null}
        />
      </div>
    );
  };

  return (
    <div className="space-y-6" data-testid="site-appearance-page">
      <div>
        <PageHeader
          title={t('siteAppearance.title')}
          description={brandingQuery.data?.displayName}
          action={
            isAdmin && brandingQuery.isSuccess ? (
              <div className="flex items-center gap-3">
                <span role="status" className="text-sm text-muted-foreground">
                  {t(dirty ? 'siteAppearance.pending' : 'siteAppearance.clean')}
                </span>
                <Button type="button" onClick={handleSave} disabled={saving || !dirty} data-testid="save-site-appearance">
                  {saving && <Loader2 size={16} className="animate-spin" aria-hidden />}
                  {t('siteAppearance.saveChanges')}
                </Button>
              </div>
            ) : undefined
          }
        />
        <BookingSiteNav />
        {saveError && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {t(saveError)}
          </p>
        )}
      </div>
      {renderContent()}
    </div>
  );
}

function useImageDraft(kind: BrandingImageKind) {
  const upload = useUploadBrandingImage(kind);
  const remove = useRemoveBrandingImage(kind);
  const [draft, setDraft] = useState<{ file: File; url: string } | null>();
  useEffect(
    () => () => {
      if (draft) URL.revokeObjectURL(draft.url);
    },
    [draft],
  );
  return {
    kind,
    draft,
    changed: draft !== undefined,
    preview: (saved: string | null) => (draft === undefined ? saved : (draft?.url ?? null)),
    select: (file: File | null | undefined) => setDraft(file ? { file, url: URL.createObjectURL(file) } : file),
    save: async () => {
      if (draft) await upload.mutateAsync(draft.file);
      else if (draft === null) await remove.mutateAsync();
      setDraft(undefined);
    },
  };
}

function BrandingImageField({
  image,
  url,
  resetError,
}: {
  image: ReturnType<typeof useImageDraft>;
  url: string | null;
  resetError: () => void;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const { kind, changed, draft } = image;
  const limits = imageLimitParams(kind);

  const change = (file: File | null | undefined) => {
    if (inputRef.current) inputRef.current.value = '';
    resetError();
    const error = file ? checkBrandingImageFile(kind, file) : null;
    setFileError(error);
    if (!error) image.select(file);
  };

  return (
    <div className="flex flex-wrap items-center gap-x-2 py-2 text-sm" data-testid={`branding-image-${kind}`}>
      {url && (
        <img
          src={url}
          alt={t(`siteAppearance.images.${kind}.currentAlt`)}
          className={cn('size-11 rounded', kind === 'logo' ? 'object-contain' : 'object-cover')}
          data-testid={`branding-image-${kind}-current`}
        />
      )}
      <div className="min-w-28 flex-1 wrap-anywhere">
        <Label htmlFor={`branding-${kind}-file`}>{t(`siteAppearance.images.${kind}.label`)}</Label>
        <p className="text-xs text-muted-foreground">
          {draft === null
            ? t('siteAppearance.stagedRemoval')
            : (draft?.file.name ?? (!url && t(`siteAppearance.images.${kind}.empty`)))}
        </p>
      </div>
      <input
        ref={inputRef}
        id={`branding-${kind}-file`}
        type="file"
        accept={BRANDING_IMAGE_ACCEPT}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) change(file);
        }}
        data-testid={`branding-image-${kind}-input`}
      />
      <Button
        type="button"
        variant="link"
        size="sm"
        className="min-h-11 px-1"
        onClick={() => inputRef.current?.click()}
        data-testid={`branding-image-${kind}-upload`}
      >
        {url ? t('siteAppearance.images.replace') : t('siteAppearance.images.upload')}
        <span className="sr-only"> {t(`siteAppearance.images.${kind}.label`)}</span>
      </Button>
      {(url || changed) && (
        <Button
          type="button"
          variant="link"
          size="sm"
          className="min-h-11 px-1"
          onClick={() => change(changed ? undefined : null)}
          data-testid={`branding-image-${kind}-${changed ? 'undo' : 'remove'}`}
        >
          {changed ? t('siteAppearance.resetDraft') : t('siteAppearance.images.remove')}
          <span className="sr-only"> {t(`siteAppearance.images.${kind}.label`)}</span>
        </Button>
      )}
      {fileError && (
        <p className="w-full text-destructive" role="alert" data-testid={`branding-image-${kind}-error`}>
          {t(fileError, limits)}
        </p>
      )}
    </div>
  );
}

/**
 * Miniature of a theme: its page background, display font, text color and primary color (the host's own color when one
 * is being edited, since that is what the site will look like with this theme). Decorative: the theme name and
 * description next to it carry the meaning.
 */
function ThemeSample({
  themeId,
  fontId,
  style,
}: {
  themeId: PublicSiteThemeId;
  fontId: PublicSiteFontId | null;
  style: CSSProperties | undefined;
}) {
  return (
    <span
      className="public-site-root pointer-events-none flex items-center justify-between gap-2 rounded border px-3 py-2"
      data-theme={themeId}
      data-font={fontId ?? undefined}
      style={style}
      aria-hidden
      data-testid={`site-theme-sample-${themeId}`}
    >
      <span className="public-display text-xl leading-none">{FONT_SAMPLE}</span>
      <span className="public-site-cta h-5 w-10" />
    </span>
  );
}

function FontSample({
  themeId,
  fontId,
  style,
}: {
  themeId: PublicSiteThemeId;
  fontId: PublicSiteFontId;
  style: CSSProperties | undefined;
}) {
  return (
    <span
      className="public-site-root pointer-events-none grid h-10 w-12 shrink-0 place-items-center rounded border"
      data-theme={themeId}
      data-font={fontId}
      style={style}
      aria-hidden
      data-testid={`site-font-sample-${fontId}`}
    >
      <span className="public-display text-xl leading-none">{FONT_SAMPLE}</span>
    </span>
  );
}

interface SitePreviewProps {
  branding: OrgBranding;
  themeId: PublicSiteThemeId;
  fontId: PublicSiteFontId | null;
  colorScheme: PublicColorScheme;
  colorStyle: CSSProperties | undefined;
  tagline: string | null;
}

function SitePreview({ branding, themeId, fontId, colorScheme, colorStyle, tagline }: SitePreviewProps) {
  const { t } = useTranslation();
  const publicPath = `${PUBLIC_PATH_PREFIX}${encodeURIComponent(branding.slug)}`;
  // On the dark scheme the public site keeps only the fill of the host's color (see PublicSiteShell); the preview shows the same.
  const previewStyle =
    colorScheme === 'dark' ? ((buttonColorVars((colorStyle as Record<string, string> | undefined) ?? null) as CSSProperties | null) ?? undefined) : colorStyle;

  return (
    <section
      id="appearance-preview"
      className="order-first min-w-0 lg:order-last lg:sticky lg:top-[calc(var(--header-height)+1rem)]"
      data-testid="site-appearance-preview"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{t('siteAppearance.preview.title')}</h2>
        <a
          href={publicPath}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-primary-text hover:underline"
          data-testid="site-appearance-open-site"
        >
          {t('siteAppearance.preview.openSite')}
          <ExternalLink className="h-4 w-4" aria-hidden />
        </a>
      </div>
      <div className="space-y-3">
        <div
          className="public-site-root min-h-0 overflow-hidden rounded-md border wrap-anywhere"
          inert
          data-theme={themeId}
          data-font={fontId ?? undefined}
          data-public-scheme={colorScheme === 'dark' ? 'dark' : undefined}
          style={previewStyle}
          data-testid="site-preview-root"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--cz-public-border)] bg-[var(--cz-public-surface)] px-4 py-3">
            {branding.logoUrl ? (
              <img
                src={branding.logoUrl}
                alt={branding.displayName}
                className="h-9 w-auto max-w-[160px] object-contain"
                data-testid="site-preview-logo"
              />
            ) : (
              <span className="public-display truncate text-base font-semibold">{branding.displayName}</span>
            )}
            <span className="public-site-cta px-3 py-1.5 text-xs">{t('publicSite.mobileBookingCta')}</span>
          </div>
          <div className="[&_section]:mx-0 [&_section]:mb-0 [&_section]:rounded-none [&_.public-hero-frame]:min-h-60 [&_.public-hero-frame]:h-auto [&_.public-hero-frame]:aspect-auto [&_.public-hero-frame]:max-h-none [&_.public-hero-frame]:flex [&_.public-hero-frame]:items-end [&_.public-hero-frame]:lg:min-h-80 [&_.public-hero-frame>img]:absolute [&_.public-hero-frame>img]:inset-0 [&_.public-hero-frame>div]:relative [&_.public-hero-frame>div]:w-full">
            <Hero
              imageUrl={branding.heroImageUrl}
              title={branding.displayName}
              tagline={tagline}
              ctaLabel={t('publicSite.viewProperties')}
              onCta={() => undefined}
            />
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          {t('siteAppearance.review')} {t('siteAppearance.preview.identityHint')}{' '}
          <Link to={ORG_SETTINGS_PATH} className="underline" data-testid="site-appearance-org-settings-link">
            {t('siteAppearance.preview.identityLink')}
          </Link>
        </p>
      </div>
    </section>
  );
}
