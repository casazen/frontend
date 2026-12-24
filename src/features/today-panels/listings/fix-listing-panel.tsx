import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { useChannelName } from '@/features/properties/components/channel-name';
import { propertyWizardPath } from '@/features/properties/properties-paths';
import { missingStepsOf, publishProblemOf } from '@/features/properties/wizard/channels-model';
import { getProblemMessage } from '@/lib/api-errors';
import { LISTING_DESCRIPTION_MAX, textDraftsFromProfile } from '@/lib/listing-texts';
import { useListingStatus, usePublishListing } from '@/queries/use-listing-status';
import { useProperty, useUpdateProperty } from '@/queries/use-properties';
import { useSaveListingTexts, useSiteProfile } from '@/queries/use-site-profile';
import type { ListingChannelStatus, Property, SiteProfile } from '@/types';
import { usePanelAction } from '../panel-context';
import { PanelFrame, type PanelButton } from '../panel-frame';
import { PanelNote } from '../panel-parts';
import { hasContact, withoutContacts } from './contact-text';

const PAGE_LINK = 'inline-flex min-h-11 items-center text-sm font-semibold text-primary-text underline underline-offset-3';

export default function FixListingPanel({ item }: { item: WorkItem }) {
  const { t } = useTranslation();
  const propertyId = item.propertyId ?? '';
  const status = useListingStatus(propertyId);
  const property = useProperty(propertyId, { fresh: true });
  const profile = useSiteProfile(propertyId, { fresh: true });
  const queries = [status, property, profile];
  if (!status.data || !property.data || !profile.data) {
    return <PanelFrame loading={queries.some((query) => query.isLoading)} failed={queries.some((query) => query.isError) && { onRetry: () => queries.forEach((query) => void query.refetch()) }} />;
  }
  const refused = status.data.channels.filter((channel) => channel.status === 'ToFix');
  return refused.length > 0
    ? <FixListing property={property.data} profile={profile.data} channels={refused} />
    : <PanelFrame><PanelNote>{t('panels.listing.nothing')}</PanelNote></PanelFrame>;
}

type Language = 'it' | 'en';

function FixListing({ property, profile, channels }: { property: Property; profile: SiteProfile; channels: readonly ListingChannelStatus[] }) {
  const { t } = useTranslation();
  const action = usePanelAction();
  const channelName = useChannelName();
  const update = useUpdateProperty({ quiet: true });
  const saveTexts = useSaveListingTexts();
  const publish = usePublishListing(property.id);
  const [stored] = useState<Record<Language, string>>({ it: property.description ?? '', en: profile.translations?.en?.description ?? '' });
  const [texts, setTexts] = useState(stored);
  const [saved, setSaved] = useState(stored);

  const lacks = new Set(channels.flatMap((channel) => channel.missing));
  const suspects = (['it', 'en'] as const).filter((language) => hasContact(stored[language]) || lacks.has(`${language}.description`));
  const shown = suspects.length > 0 ? suspects : (['it', 'en'] as const);
  const otherSteps = [...new Set(channels.flatMap((channel) => missingStepsOf(channel)))].filter((step) => step !== 'descriptions');
  const names = channels.map((channel) => channelName(channel.channel)).join(', ');
  const cleanable = shown.some((language) => hasContact(texts[language]) && withoutContacts(texts[language]) !== '');

  const send = () => void action.run(async () => {
    if (texts.it.trim() !== saved.it.trim()) {
      await update.mutateAsync({ id: property.id, data: { description: texts.it.trim() } });
      setSaved((current) => ({ ...current, it: texts.it }));
    }
    if (texts.en.trim() !== saved.en.trim()) {
      const drafts = textDraftsFromProfile(profile);
      await saveTexts.mutateAsync({ propertyId: property.id, drafts: { ...drafts, en: { ...drafts.en, description: texts.en.trim() } } });
      setSaved((current) => ({ ...current, en: texts.en }));
    }
    await publish.mutateAsync({ channels: channels.map((channel) => channel.channel), overwrite: false });
    return { title: t('panels.listing.sending', { channels: names }), body: t('panels.listing.sendingBody') };
  }, {
    fallback: t('propertyWizard.channels.publishFailed'),
    message: (error) => {
      const problem = publishProblemOf(error);
      if (problem.kind === 'modified-outside') return t('listingStatus.outside.notice');
      if (problem.kind === 'mapping-unconfirmed') return t('propertyWizard.channels.mapping.unconfirmed');
      if (problem.kind === 'must-import') return t('propertyWizard.channels.mapping.mustImport');
      if (problem.kind === 'content-incomplete') return t('propertyWizard.channels.incomplete.title');
      return getProblemMessage(error, t) ?? undefined;
    },
  });

  const others: PanelButton[] = cleanable
    ? [{ label: t('panels.listing.clean'), onClick: () => setTexts((current) => ({ ...current, ...Object.fromEntries(shown.map((language) => [language, withoutContacts(current[language]) || current[language]])) })) }]
    : [];

  return (
    <PanelFrame
      action={action}
      title={t('panels.listing.title', { home: property.name })}
      subtitle={names}
      submitLabel={t('panels.listing.submit')}
      onSubmit={send}
      others={others}
    >
      {channels.map((channel) => (
        <PanelNote key={channel.channel} tone="warn">
          <p>{channel.reason ?? t('panels.listing.refused', { channel: channelName(channel.channel) })}</p>
          {channel.reasonDetail ? <p>{channel.reasonDetail}</p> : null}
        </PanelNote>
      ))}
      {shown.map((language) => {
        const text = texts[language];
        const needed = text.trim() === '' || (hasContact(text) && text === stored[language]);
        return (
          <Field key={language} label={t(`panels.listing.description.${language}`)} hint={hasContact(text) ? t('panels.listing.contact') : text !== stored[language] ? t('panels.listing.changed') : undefined}>
            <Textarea rows={7} maxLength={LISTING_DESCRIPTION_MAX} value={text} data-panel-needed={needed ? '' : undefined}
              onChange={(event) => setTexts((current) => ({ ...current, [language]: event.target.value }))} />
          </Field>
        );
      })}
      {otherSteps.map((step) => (
        <Link key={step} to={propertyWizardPath(property.id, step)} className={PAGE_LINK}>
          {step === 'finish' ? t('propertyWizard.channels.fixCin') : t('propertyWizard.channels.fix', { step: t(`propertyWizard.steps.${step}.label`) })}
        </Link>
      ))}
    </PanelFrame>
  );
}
