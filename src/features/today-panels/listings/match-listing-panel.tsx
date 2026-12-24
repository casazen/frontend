import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChoiceCard } from '@/components/ui/choice-card';
import { Field } from '@/components/ui/field';
import { capacityText, channelName, detailsLine, listingAddress, listingName, roomName } from '@/features/integrations/octorate/listing-labels';
import { forShortRent, hasSeveralRooms, propertiesTaken, shortRentIdsOf } from '@/features/integrations/octorate/mapping-model';
import { useConfirmMapping, useFoundListings, useImportListing, useRejectMapping, useShortRentProperties } from '@/queries/use-octorate-mapping';
import type { OctorateListing, Property } from '@/types';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelChoices, PanelNote, PANEL_SELECT } from '../panel-parts';

export default function MatchListingPanel() {
  const { t } = useTranslation();
  const listings = useFoundListings();
  const properties = useShortRentProperties();
  const queries = [listings, properties];
  if (!listings.data || !properties.data) {
    return <PanelFrame loading={queries.some((query) => query.isLoading)} failed={queries.some((query) => query.isError) && { onRetry: () => queries.forEach((query) => void query.refetch()) }} />;
  }
  const all = forShortRent(listings.data, shortRentIdsOf(properties.data));
  // The server asks a person only when more than one home looks right.
  const waiting = all.filter((listing) => listing.status === 'Ambiguous');
  return waiting.length > 0
    ? <MatchListing key={waiting[0].octorateAccommodationId} listing={waiting[0]} left={waiting.length - 1} properties={properties.data} taken={propertiesTaken(all)} />
    : <PanelFrame><PanelNote>{t('panels.mapping.nothing')}</PanelNote></PanelFrame>;
}

interface Props {
  listing: OctorateListing;
  left: number;
  properties: readonly Property[];
  taken: ReadonlySet<string>;
}

const NEW_HOME = 'new';
const NOT_MINE = 'notMine';
const OTHER = 'other';

function MatchListing({ listing, left, properties, taken }: Props) {
  const { t } = useTranslation();
  const { setDirty } = usePanel();
  const action = usePanelAction();
  const confirm = useConfirmMapping();
  const create = useImportListing();
  const reject = useRejectMapping();
  const [choice, setChoice] = useState<string | null>(null);
  const [other, setOther] = useState('');
  const [room, setRoom] = useState('');

  const name = listingName(listing, t);
  const free = listing.candidates.filter((candidate) => !taken.has(candidate.id));
  const others = properties.filter((property) => !taken.has(property.id) && !free.some((candidate) => candidate.id === property.id));
  const linkTo = choice === OTHER ? other : choice === NEW_HOME || choice === NOT_MINE ? '' : choice ?? '';
  const asksRoom = linkTo !== '' && hasSeveralRooms(listing);

  const save = () => void action.run(async () => {
    const listingId = listing.octorateAccommodationId;
    if (choice === NEW_HOME) await create.mutateAsync(listingId);
    else if (choice === NOT_MINE) await reject.mutateAsync(listingId);
    else await confirm.mutateAsync({ listingId, propertyId: linkTo, roomId: asksRoom ? room : undefined });
    if (left > 0) {
      setDirty(false);
      return;
    }
    if (choice === NEW_HOME) return { title: t('panels.mapping.created', { listing: name }), body: t('panels.mapping.createdBody') };
    if (choice === NOT_MINE) return { title: t('panels.mapping.excluded', { listing: name }) };
    return { title: t('panels.mapping.linked', { listing: name, home: properties.find((property) => property.id === linkTo)?.name ?? '' }), body: t('panels.mapping.linkedBody') };
  }, { fallback: t('panels.mapping.failed') });

  const card = (value: string, title: string, description?: string) => (
    <ChoiceCard key={value} name="matching-home" value={value} title={title} description={description} checked={choice === value} onChange={() => setChoice(value)} />
  );

  return (
    <PanelFrame
      action={action}
      title={t('panels.mapping.title')}
      subtitle={detailsLine(`«${name}»`, listing.channels.map((channel) => channelName(channel.channelId, t)).join(', '))}
      submitLabel={t(choice === NEW_HOME ? 'panels.mapping.create' : choice === NOT_MINE ? 'panels.mapping.exclude' : 'panels.mapping.submit')}
      submitVariant={choice === NOT_MINE ? 'destructive' : undefined}
      onSubmit={save}
    >
      <p className="text-sm text-muted-foreground">{detailsLine(listingAddress(listing), capacityText(listing.maxGuests, t))}</p>
      <PanelChoices legend={t('octorate.connect.mapping.pick.label')} legendVisible needed={choice === null}>
        {free.map((candidate) => card(candidate.id, candidate.name, detailsLine(listingAddress(candidate), capacityText(properties.find((property) => property.id === candidate.id)?.maxGuests, t))))}
        {others.length > 0 ? card(OTHER, t('octorate.connect.mapping.choice.other')) : null}
        {card(NEW_HOME, t('panels.mapping.newHome'), t('panels.mapping.newHomeHint'))}
        {card(NOT_MINE, t('panels.mapping.notMine'), t('octorate.connect.mapping.choice.rejectHint'))}
      </PanelChoices>
      {choice === OTHER ? (
        <Field label={t('octorate.connect.mapping.choice.other')}>
          <select className={PANEL_SELECT} value={other} onChange={(event) => setOther(event.target.value)} data-panel-needed={other ? undefined : ''}>
            <option value="">{t('octorate.connect.mapping.pick.placeholder')}</option>
            {others.map((property) => <option key={property.id} value={property.id}>{detailsLine(property.name, listingAddress(property))}</option>)}
          </select>
        </Field>
      ) : null}
      {asksRoom ? (
        <Field label={t('octorate.connect.mapping.room.question')} hint={t('octorate.connect.mapping.room.hint')}>
          <select className={PANEL_SELECT} value={room} onChange={(event) => setRoom(event.target.value)} data-panel-needed={room ? undefined : ''}>
            <option value="">{t('octorate.connect.mapping.room.placeholder')}</option>
            {listing.rooms.map((candidate) => <option key={candidate.id} value={candidate.id}>{roomName(candidate, t)}</option>)}
          </select>
        </Field>
      ) : null}
      {left > 0 ? <PanelNote>{t('panels.mapping.left', { count: left })}</PanelNote> : null}
    </PanelFrame>
  );
}
