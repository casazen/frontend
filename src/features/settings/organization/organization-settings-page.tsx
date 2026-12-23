import { getProblemMessage } from '@/lib/api-errors';
import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Info, ShieldAlert } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { FIELD_COLUMNS, FOCUS_COLUMN } from '@/components/layout/page-columns';
import { SettingsCard } from '@/components/shared/settings-card';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { SkeletonLine } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { InstitutionalSenderSettings } from './institutional-sender-settings';
import { useWorkspace } from '@/hooks/use-workspace';
import { needsOrgSetup } from '@/lib/onboarding';
import { translateErrorCode } from '@/lib/api-errors';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { useCurrentUser } from '@/queries/use-users';
import type { OrgLanguage, OrgSettings } from '@/types';
import { ORG_NAME_FIELD_ID } from './org-profile';
import { BiometricSettingsCard } from '../components/biometric-settings-card';
import { ServiceRequestBackupsSetting } from './service-request-backups-setting';
import { Badge } from '@/components/ui/badge';
import {
  SLUG_CHECK_DEBOUNCE_MS,
  useOrgSettings,
  useOrgSlugAvailability,
  useUpdateOrgSettings,
} from './use-org-settings';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { SheetSaveBar } from '@/features/settings-center/property-sheet/sheet-save-bar';

type OrgSettingsForm = Pick<OrgSettings, 'name' | 'slug' | 'contactEmail' | 'contactEmailPublic'> & {
  legalName: string;
  registeredOffice: string;
  contactPhone: string;
  defaultLanguage: OrgLanguage;
};
type FieldErrors = Partial<Record<'name' | 'slug' | 'contactEmail', string>>;

const SITE_APPEARANCE_PATH = '/app/short-rent/settings/site-appearance';

const PUBLIC_PATH_PREFIX = '/book/';

const LEGAL_NAME_MAX_LENGTH = 200;
const REGISTERED_OFFICE_MAX_LENGTH = 300;

const CONTACT_PHONE_MAX_LENGTH = 40;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+$/;

const FIELD_LABELS: Record<keyof OrgSettingsForm, string> = {
  name: 'orgSettings.nameLabel',
  slug: 'orgSettings.slugLabel',
  contactEmail: 'orgSettings.contactEmailLabel',
  contactEmailPublic: 'orgSettings.contactEmailPublicLabel',
  contactPhone: 'orgSettings.contactPhoneLabel',
  legalName: 'orgSettings.legalNameLabel',
  registeredOffice: 'orgSettings.registeredOfficeLabel',
  defaultLanguage: 'orgSettings.languageLabel',
};

function formOf(settings: OrgSettings): OrgSettingsForm {
  const { name, slug, contactEmail, contactEmailPublic, legalName, registeredOffice, contactPhone, defaultLanguage } = settings;
  return {
    name,
    slug,
    contactEmail,
    contactEmailPublic,
    legalName: legalName ?? '',
    registeredOffice: registeredOffice ?? '',
    contactPhone: contactPhone ?? '',
    defaultLanguage: defaultLanguage ?? 'it',
  };
}

function validate(form: OrgSettingsForm): FieldErrors {
  const errors: FieldErrors = {};
  if (!form.name.trim()) errors.name = 'orgSettings.errors.nameRequired';
  if (!form.slug.trim()) errors.slug = 'orgSettings.errors.slugRequired';
  if (!form.contactEmail.trim()) errors.contactEmail = 'orgSettings.errors.contactEmailRequired';
  else if (!EMAIL_PATTERN.test(form.contactEmail.trim())) errors.contactEmail = 'orgSettings.errors.contactEmailInvalid';
  return errors;
}

interface SlugStatusProps {
  slugChanged: boolean;
  typedSlug: string;
  debouncedSlug: string;
  availability: ReturnType<typeof useOrgSlugAvailability>;
}

function SlugStatus({ slugChanged, typedSlug, debouncedSlug, availability }: SlugStatusProps) {
  const { t } = useTranslation();

  if (!slugChanged || !typedSlug) return null;

  if (debouncedSlug !== typedSlug || availability.isPending) {
    return (
      <p className="text-sm text-foreground/70" data-testid="org-slug-checking">
        {t('orgSettings.slugChecking')}
      </p>
    );
  }
  if (availability.isError) {
    return (
      <p className="text-sm text-foreground/70" data-testid="org-slug-check-failed">
        {t('orgSettings.slugCheckFailed')}
      </p>
    );
  }
  const result = availability.data;
  if (!result) return null;
  if (result.available) {
    return (
      <p className="break-words text-sm text-[color:var(--color-success-foreground,#166534)]" data-testid="org-slug-available">
        {t('orgSettings.slugAvailable', { path: `${PUBLIC_PATH_PREFIX}${result.slug}` })}
      </p>
    );
  }
  return (
    <p className="break-words text-sm text-[color:var(--color-danger-foreground,#b4232a)]" role="alert" data-testid="org-slug-unavailable">
      {translateErrorCode(result.code, t) ?? t('orgSettings.slugUnavailable')}
    </p>
  );
}

export function OrganizationSettingsPage() {
  return (
    <AppShell>
      <OrganizationSettingsContent showSiteAppearanceLink />
    </AppShell>
  );
}

export function OrganizationSettingsContent({
  showSiteAppearanceLink = false,
}: {
  showSiteAppearanceLink?: boolean;
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-6" data-testid="organization-settings-page">
      <PageHeader title={t('orgSettings.title')} description={t('orgSettings.description')} crumbs="auto" />
      <div className={FOCUS_COLUMN}>
        <OrganizationSettings showSiteAppearanceLink={showSiteAppearanceLink} />
      </div>
    </div>
  );
}

export function OrganizationSettings({ showSiteAppearanceLink = false, saveBar = false }: { showSiteAppearanceLink?: boolean; saveBar?: boolean }) {
  const { t } = useTranslation();
  const { contexts, activeContext, hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const isAdmin = isOrgBillingAdmin(contexts);
  const { user, org } = useCurrentUser();
  const settingsQuery = useOrgSettings(isAdmin);
  const updateSettings = useUpdateOrgSettings();

  const [form, setForm] = useState<OrgSettingsForm>({
    name: '',
    slug: '',
    contactEmail: '',
    contactEmailPublic: false,
    legalName: '',
    registeredOffice: '',
    contactPhone: '',
    defaultLanguage: 'it',
  });
  const [submitted, setSubmitted] = useState(false);
  const [synced, setSynced] = useState<OrgSettings | undefined>(undefined);
  if (settingsQuery.data !== synced) {
    setSynced(settingsQuery.data);
    if (settingsQuery.data) {
      setForm(formOf(settingsQuery.data));
      setSubmitted(false);
    }
  }

  const savedSlug = settingsQuery.data?.slug;
  const typedSlug = form.slug.trim();
  const slugChanged = savedSlug !== undefined && typedSlug !== savedSlug;
  const debouncedSlug = useDebouncedValue(typedSlug, SLUG_CHECK_DEBOUNCE_MS);
  const availabilityQuery = useOrgSlugAvailability(debouncedSlug, isAdmin && slugChanged && debouncedSlug === typedSlug);
  const slugUnavailable = slugChanged && availabilityQuery.data?.available === false;

  // In Impostazioni the sender and the backups have pages of their own: the data of the agency stays the data of the agency.
  const ownPages = flags.unifiedNavigation;
  const showSenderSettings = !ownPages && flags.institutionalSenderSettings && hasPermission('short-rent', 'property.read');
  const fieldErrors = submitted ? validate(form) : {};

  if (user && needsOrgSetup(user)) {
    return <Navigate to="/onboarding" replace />;
  }

  if (!isAdmin) {
    return (
      <Alert
        variant="info"
        role="alert"
        icon={ShieldAlert}
        title={t('orgSettings.adminRequired.title')}
        data-testid="org-settings-admin-required"
      >
        {t('orgSettings.adminRequired.description')}
      </Alert>
    );
  }

  if (settingsQuery.isPending) {
    return (
      <div data-testid="org-settings-loading">
        <SkeletonLine lines={4} lineClassName="h-10" />
      </div>
    );
  }

  if (settingsQuery.isError) {
    return (
      <Alert
        variant="danger"
        data-testid="org-settings-error"
        action={
          <Button type="button" variant="outline" size="sm" onClick={() => void settingsQuery.refetch()}>
            {t('shared.errorFallback.tryAgain')}
          </Button>
        }
      >
        {t('orgSettings.loadError')}
      </Alert>
    );
  }

  const editForm = (change: (previous: OrgSettingsForm) => OrgSettingsForm) => {
    if (updateSettings.isSuccess || updateSettings.isError) updateSettings.reset();
    setForm(change);
  };

  const saved = formOf(settingsQuery.data);
  const changes = (Object.keys(FIELD_LABELS) as (keyof OrgSettingsForm)[])
    .filter((key) => form[key] !== saved[key])
    .map((key) => t(FIELD_LABELS[key]));

  const resetForm = () => {
    updateSettings.reset();
    setForm(saved);
    setSubmitted(false);
  };

  const submit = () => {
    setSubmitted(true);
    if (Object.keys(validate(form)).length > 0) return;
    updateSettings.mutate({
      name: form.name.trim(),
      slug: typedSlug,
      contactEmail: form.contactEmail.trim(),
      contactEmailPublic: form.contactEmailPublic,
      legalName: form.legalName.trim(),
      registeredOffice: form.registeredOffice.trim(),
      contactPhone: form.contactPhone.trim(),
      defaultLanguage: form.defaultLanguage,
    });
  };

  const handleSave = (event: FormEvent) => {
    event.preventDefault();
    submit();
  };

  return (
    <div className="@container min-w-0">
      <form onSubmit={handleSave} noValidate className="min-w-0 space-y-4" data-testid="org-settings-form">
        <fieldset disabled={updateSettings.isPending} className="min-w-0 space-y-4">
          <SettingsCard
            title={t('orgSettings.identityTitle')}
            action={org?.planTier ? (
              <span className="flex items-center gap-2" data-testid="org-tier-badge">
                <span className="text-sm text-foreground/70">{t('org.tier.badge')}:</span>
                <Badge variant="secondary">{org.planTier}</Badge>
              </span>
            ) : undefined}
          >
            <div className="grid items-start gap-4 sm:grid-cols-2">
            <Field label={t('orgSettings.nameLabel')} error={fieldErrors.name}>
              <Input
                id={ORG_NAME_FIELD_ID}
                data-testid="org-name-input"
                value={form.name}
                maxLength={200}
                autoComplete="organization"
                onChange={(event) => editForm((current) => ({ ...current, name: event.target.value }))}
              />
            </Field>
            <div className="space-y-1.5">
              <Field id="org-slug" label={t('orgSettings.slugLabel')} hint={t('orgSettings.slugHelp')} error={fieldErrors.slug}>
                {(control) => (
                  <div className="flex items-center gap-1">
                    <span className="shrink-0 text-sm text-foreground/70" aria-hidden="true">
                      {PUBLIC_PATH_PREFIX}
                    </span>
                    <Input
                      {...control}
                      data-testid="org-slug-input"
                      value={form.slug}
                      maxLength={100}
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      aria-invalid={control['aria-invalid'] ?? (slugUnavailable ? true : undefined)}
                      className="min-w-0 flex-1"
                      onChange={(event) => editForm((current) => ({ ...current, slug: event.target.value }))}
                    />
                  </div>
                )}
              </Field>
              {fieldErrors.slug ? null : (
                <SlugStatus slugChanged={slugChanged} typedSlug={typedSlug} debouncedSlug={debouncedSlug} availability={availabilityQuery} />
              )}
              {slugChanged && typedSlug ? (
                <p className="flex items-start gap-2 text-sm text-foreground/70" data-testid="org-slug-change-notice">
                  <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  <span className="min-w-0 break-words">{t('orgSettings.slugChangeNotice', { previous: `${PUBLIC_PATH_PREFIX}${savedSlug}` })}</span>
                </p>
              ) : null}
            </div>
            <Field label={t('orgSettings.contactEmailLabel')} hint={t('orgSettings.contactEmailHelp')} error={fieldErrors.contactEmail}>
              <Input
                id="org-contact-email"
                data-testid="org-contact-email-input"
                type="email"
                autoComplete="email"
                value={form.contactEmail}
                maxLength={255}
                onChange={(event) => editForm((current) => ({ ...current, contactEmail: event.target.value }))}
              />
            </Field>
            <Field label={t('orgSettings.contactPhoneLabel')} hint={t('orgSettings.contactPhoneHelp')}>
              <Input
                id="org-contact-phone"
                data-testid="org-contact-phone-input"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={form.contactPhone}
                maxLength={CONTACT_PHONE_MAX_LENGTH}
                onChange={(event) => editForm((current) => ({ ...current, contactPhone: event.target.value }))}
              />
            </Field>
            <div className="flex items-center justify-between gap-4 border-t pt-4 sm:col-span-2">
              <div className="min-w-0 space-y-1">
                <Label htmlFor="org-contact-email-public">{t('orgSettings.contactEmailPublicLabel')}</Label>
                <p id="org-contact-email-public-help" className="break-words text-sm text-foreground/70">
                  {t('orgSettings.contactEmailPublicHelp')}
                </p>
              </div>
              <Switch
                id="org-contact-email-public"
                aria-describedby="org-contact-email-public-help"
                data-testid="org-contact-email-public-switch"
                checked={form.contactEmailPublic}
                onCheckedChange={(checked) => editForm((current) => ({ ...current, contactEmailPublic: checked }))}
              />
            </div>
            </div>
          </SettingsCard>
          <SettingsCard title={t('orgSettings.legalTitle')} testId="org-operator-section">
            {/* Who runs the site: shown in the footer of the booking site with the VAT number of the fiscal profile. */}
            <p id="org-operator-help" className="break-words text-sm text-muted-foreground" data-testid="org-operator-help">
              {t('orgSettings.operatorHelp')}
            </p>
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <Field label={t('orgSettings.legalNameLabel')}>
                <Input
                  id="org-legal-name"
                  data-testid="org-legal-name-input"
                  aria-describedby="org-operator-help"
                  value={form.legalName}
                  maxLength={LEGAL_NAME_MAX_LENGTH}
                  autoComplete="organization"
                  onChange={(event) => editForm((current) => ({ ...current, legalName: event.target.value }))}
                />
              </Field>
              <Field label={t('orgSettings.registeredOfficeLabel')} example={t('orgSettings.registeredOfficeExample')}>
                <Input
                  id="org-registered-office"
                  data-testid="org-registered-office-input"
                  aria-describedby="org-operator-help"
                  value={form.registeredOffice}
                  maxLength={REGISTERED_OFFICE_MAX_LENGTH}
                  autoComplete="street-address"
                  onChange={(event) => editForm((current) => ({ ...current, registeredOffice: event.target.value }))}
                />
              </Field>
            </div>
          </SettingsCard>
          <SettingsCard title={t('orgSettings.formatsTitle')} testId="org-language-section">
            <div className="grid items-start gap-4 sm:grid-cols-3">
              <Field label={t('orgSettings.languageLabel')} hint={t('orgSettings.languageHelp')}>
                <Select
                  value={form.defaultLanguage}
                  onChange={(event) => editForm((current) => ({ ...current, defaultLanguage: event.target.value as OrgLanguage }))}
                  data-testid="org-language"
                >
                  <option value="it">{t('orgSettings.languageIt')}</option>
                  <option value="en">{t('orgSettings.languageEn')}</option>
                </Select>
              </Field>
              <dl className="contents text-sm" data-testid="org-regional-info">
                <div>
                  <dt className="font-medium">{t('orgSettings.currencyLabel')}</dt>
                  <dd className="mt-2 rounded-md border bg-muted px-3 py-2">{t('orgSettings.currencyValue')}</dd>
                </div>
                <div>
                  <dt className="font-medium">{t('orgSettings.timezoneLabel')}</dt>
                  <dd className="mt-2 rounded-md border bg-muted px-3 py-2">{t('orgSettings.timezoneValue')}</dd>
                </div>
              </dl>
            </div>
          </SettingsCard>
        </fieldset>

        {saveBar ? (
          <SheetSaveBar
            changes={changes}
            saving={updateSettings.isPending}
            onCancel={resetForm}
            onSave={submit}
            error={updateSettings.isError ? getProblemMessage(updateSettings.error, t) ?? t('orgSettings.saveFailed') : null}
            lastChange={settingsQuery.data}
            saveBlocked={slugUnavailable}
          />
        ) : (
          <div className="flex flex-wrap items-center gap-3 border-t pt-4">
            {updateSettings.isError && (
              <p role="alert" className="w-full text-sm text-destructive" data-testid="org-save-error">
                {getProblemMessage(updateSettings.error, t) ?? t('orgSettings.saveFailed')}
              </p>
            )}
            <Button type="submit" loading={updateSettings.isPending} disabled={slugUnavailable} className="w-full sm:w-auto" data-testid="save-org-settings">
              {t('orgSettings.save')}
            </Button>
            {updateSettings.isSuccess && <p role="status" className="text-sm" data-testid="org-save-success">{t('orgSettings.saved')}</p>}
          </div>
        )}

        {showSiteAppearanceLink ? (
          <p className="text-sm text-foreground/70" data-testid="org-settings-site-appearance-hint">
            {t('orgSettings.siteAppearanceHint')}{' '}
            <Link to={SITE_APPEARANCE_PATH} className="underline">
              {t('orgSettings.siteAppearanceLink')}
            </Link>
          </p>
        ) : null}
      </form>
      {showSenderSettings && (
        <InstitutionalSenderSettings canWrite={hasPermission('short-rent', 'property.write')} />
      )}
      {!ownPages && <div className={FIELD_COLUMNS}>
        <ServiceRequestBackupsSetting />
      </div>}
      <div className={FIELD_COLUMNS}>
        {activeContext === 'long-rent' && <BiometricSettingsCard />}
      </div>
    </div>
  );
}
