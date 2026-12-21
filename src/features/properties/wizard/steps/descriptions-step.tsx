import { useCommercialModule } from '@/hooks/use-commercial-profile';
import { useId, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { AlertCircle, ChevronDown, Languages, Pencil, PenLine, type LucideIcon } from 'lucide-react';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { tabLinkClass } from '@/components/ui/tab-styles';
import { Textarea } from '@/components/ui/textarea';
import { LISTING_DESCRIPTION_MAX, LISTING_TITLE_MAX, LISTING_EXTRA_FIELDS, OPTIONAL_LANGUAGES, shownOrigin } from '@/lib/listing-texts';
import { usePropertyPhotos } from '@/queries/use-property-photos';
import { useSiteProfile } from '@/queries/use-site-profile';
import type { ListingLanguage, TextOrigin } from '@/types';
import type { PropertyWizardValues } from '../property-wizard-model';
import { ListingTextCard } from './listing-text-card';

const REQUIRED_TABS = ['it', 'en'] as const;
type RequiredTab = (typeof REQUIRED_TABS)[number];

const ORIGIN_ICONS: Record<TextOrigin, LucideIcon> = {
  UserWritten: PenLine,
  AutoTranslated: Languages,
  ModifiedAfterTranslation: Pencil,
};

function OriginNote({ origin, testId }: { origin: TextOrigin | null; testId: string }) {
  const { t } = useTranslation();
  if (!origin) return null;
  const Icon = ORIGIN_ICONS[origin];

  return (
    <p className="flex items-center gap-1.5 text-xs text-foreground/70" data-testid={testId} data-origin={origin}>
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {t(`propertyWizard.descriptions.origin.${origin}`)}
    </p>
  );
}

interface LanguageFieldsProps {
  form: UseFormReturn<PropertyWizardValues>;
  language: ListingLanguage;
  profile: Parameters<typeof shownOrigin>[0];
  optional?: boolean;
}

function LanguageFields({ form, language, profile, optional = false }: LanguageFieldsProps) {
  const { t } = useTranslation();
  const { register, watch, formState } = form;
  const typed = watch('texts')[language] ?? { title: '', description: '' };
  const languageName = t(`propertyWizard.descriptions.languages.${language}`);
  const problems = formState.errors.texts?.[language];

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <Field
          label={t('propertyWizard.descriptions.title.label', { language: languageName })}
          counter={`${typed.title.length}/${LISTING_TITLE_MAX}`}
          error={problems?.title}
          optional={optional}
        >
          <Input autoComplete="off" lang={language} maxLength={LISTING_TITLE_MAX} {...register(`texts.${language}.title`)} />
        </Field>
        <OriginNote origin={shownOrigin(profile, language, 'title', typed.title)} testId={`property-wizard-origin-${language}-title`} />
      </div>
      <div className="space-y-1">
        <Field
          label={t('propertyWizard.descriptions.description.label', { language: languageName })}
          counter={`${typed.description.length}/${LISTING_DESCRIPTION_MAX}`}
          error={problems?.description}
          optional={optional}
        >
          <Textarea rows={7} lang={language} {...register(`texts.${language}.description`)} />
        </Field>
        <OriginNote origin={shownOrigin(profile, language, 'description', typed.description)} testId={`property-wizard-origin-${language}-description`} />
      </div>
      <ExtraFields form={form} language={language} />
    </div>
  );
}

function ExtraFields({ form, language }: { form: UseFormReturn<PropertyWizardValues>; language: ListingLanguage }) {
  const { t } = useTranslation();
  const texts = form.watch('texts')[language];
  return <details className="rounded-lg border border-border p-4">
    <summary className="cursor-pointer text-sm font-medium">{t('listingAi.details')}</summary>
    <div className="mt-4 space-y-4">{LISTING_EXTRA_FIELDS.map((field) => <Field key={field} label={t(`listingAi.fields.${field}`)} optional>
      <Textarea rows={3} lang={language} value={texts?.[field] ?? ''} maxLength={language !== 'it' ? 1000 : field === 'spaces' || field === 'neighborhood' ? 120 : field === 'access' ? 200 : 1000} onChange={(event) => {
        form.setValue(`texts.${language}.${field}`, event.target.value, { shouldDirty: true, shouldValidate: true });
        if (language === 'it' && field === 'rules') form.setValue('houseRules', event.target.value, { shouldDirty: true });
      }} />
    </Field>)}</div>
  </details>;
}

interface DescriptionsStepProps {
  form: UseFormReturn<PropertyWizardValues>;
  propertyId: string;
  /**
   * The Italian and the English texts are required (where the channel manager is connected, the channels take no listing without them).
   * Otherwise they may be left empty and the fields say so. Default: required.
   */
  required?: boolean;
}

export function DescriptionsStep({ form, propertyId, required = true }: DescriptionsStepProps) {
  const { t } = useTranslation();
  const baseId = useId();
  const gallery = usePropertyPhotos(propertyId);
  const photos = gallery.data && Array.isArray(gallery.data.photoUrls) ? gallery.data.photoUrls : [];
  const translatedListing = useCommercialModule('channels', 'direct-booking');
  const profile = useSiteProfile(translatedListing ? propertyId : undefined);
  const { errors } = form.formState;
  const typedTexts = form.watch('texts');
  const typedItalian = form.watch('listingTitle').trim() !== '' && form.watch('description').trim() !== '';
  const [selected, setSelected] = useState<RequiredTab>('it');

  const problemIn: Record<RequiredTab, boolean> = {
    it: Boolean(errors.listingTitle || errors.description),
    en: Boolean(errors.texts?.en),
  };
  const firstProblem: RequiredTab | null = problemIn.it ? 'it' : problemIn.en ? 'en' : null;
  const [seenProblem, setSeenProblem] = useState<RequiredTab | null>(null);
  if (firstProblem !== seenProblem) {
    setSeenProblem(firstProblem);
    if (firstProblem) setSelected(firstProblem);
  }

  if (!translatedListing) {
    return <ListingTextCard form={form} propertyId={propertyId} photos={photos} optional />;
  }

  const moveSelection = (key: string) => {
    if (key === 'ArrowRight' || key === 'ArrowLeft') setSelected((current) => (current === 'it' ? 'en' : 'it'));
  };

  const tabId = (tab: RequiredTab) => `${baseId}-tab-${tab}`;
  const panelId = (tab: RequiredTab) => `${baseId}-panel-${tab}`;

  return (
    <>
      <p className="text-sm text-foreground/70" data-testid="property-wizard-descriptions-intro">
        {t('propertyWizard.descriptions.intro')}
      </p>

      <div className="min-w-0">
        <div
          role="tablist"
          aria-label={t('propertyWizard.descriptions.tabs.label')}
          className="mb-4 flex gap-1 border-b"
          onKeyDown={(event) => {
            if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
              event.preventDefault();
              moveSelection(event.key);
              document.getElementById(tabId(selected === 'it' ? 'en' : 'it'))?.focus();
            }
          }}
        >
          {REQUIRED_TABS.map((tab) => (
            <button
              key={tab}
              id={tabId(tab)}
              type="button"
              role="tab"
              aria-selected={selected === tab}
              aria-controls={panelId(tab)}
              tabIndex={selected === tab ? 0 : -1}
              className={tabLinkClass(selected === tab)}
              data-testid={`property-wizard-descriptions-tab-${tab}`}
              onClick={() => setSelected(tab)}
            >
              {t(`propertyWizard.descriptions.languages.${tab}`)}
              {problemIn[tab] ? (
                <>
                  <AlertCircle aria-hidden="true" className="size-4 shrink-0 text-danger-foreground" />
                  <span className="sr-only">{t('propertyWizard.descriptions.tabs.problem')}</span>
                </>
              ) : null}
            </button>
          ))}
        </div>

        <div id={panelId('it')} role="tabpanel" aria-labelledby={tabId('it')} hidden={selected !== 'it'} className="min-w-0 space-y-2">
          <ListingTextCard form={form} propertyId={propertyId} photos={photos} optional={!required} />
          <ExtraFields form={form} language="it" />
          <OriginNote origin={typedItalian ? 'UserWritten' : null} testId="property-wizard-origin-it" />
        </div>

        <div id={panelId('en')} role="tabpanel" aria-labelledby={tabId('en')} hidden={selected !== 'en'} className="min-w-0 space-y-4">
          <p className="text-sm text-foreground/70">{t('propertyWizard.descriptions.en.hint')}</p>
          <LanguageFields form={form} language="en" profile={profile.data} optional={!required} />
        </div>
      </div>

      <section aria-labelledby={`${baseId}-others`} className="min-w-0 space-y-2" data-testid="property-wizard-descriptions-others">
        <div className="space-y-1">
          <h3 id={`${baseId}-others`} className="text-base font-semibold">
            {t('propertyWizard.descriptions.others.title')}
          </h3>
          <p className="text-sm text-foreground/70">{t('propertyWizard.descriptions.others.hint')}</p>
        </div>
        <div className="divide-y rounded-lg ring-1 ring-inset ring-border">
          {OPTIONAL_LANGUAGES.map((language) => {
            const typed = typedTexts[language];
            const filled = Boolean(typed && (typed.title.trim() !== '' || typed.description.trim() !== ''));
            return (
              <details key={language} className="group min-w-0 px-4" data-testid={`property-wizard-descriptions-language-${language}`}>
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-2 [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 font-medium">{t(`propertyWizard.descriptions.languages.${language}`)}</span>
                  <span className="flex shrink-0 items-center gap-2 text-sm text-foreground/70">
                    {filled ? t('propertyWizard.descriptions.others.filled') : t('propertyWizard.descriptions.others.empty')}
                    <ChevronDown aria-hidden="true" className="size-5 transition-transform group-open:rotate-180" />
                  </span>
                </summary>
                <div className="pb-4 pt-1">
                  <LanguageFields form={form} language={language} profile={profile.data} />
                </div>
              </details>
            );
          })}
        </div>
      </section>
    </>
  );
}
