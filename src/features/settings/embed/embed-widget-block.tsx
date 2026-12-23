import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useWorkspace } from '@/hooks/use-workspace';
import { isPropertyPublishable } from '@/lib/booking-url';
import { useProperties } from '@/queries/use-properties';
import { useOrgDestinations } from '@/queries/use-public-stays';
import { EmbedSnippetPanel, type SnippetPlan } from './embed-snippet-panel';
import { EMBED_WIDGETS, publicDestinations, readSearchTarget, type EmbedBase, type EmbedWidget } from './embed-snippet';

const WIDGET_TEXT_KEY: Record<EmbedWidget, string> = {
  booking: 'booking',
  property: 'property',
  'guest-access': 'guestAccess',
  search: 'search',
};

interface ChoiceProps {
  origin: EmbedBase;
  picker: ReactNode;
}

function PropertyChoice({ origin, picker, propertyId, onPropertyChange }: ChoiceProps & { propertyId: string; onPropertyChange: (id: string) => void }) {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const homes = useProperties({ mode: 'short' }, { fresh: true, enabled: hasPermission('short-rent', 'property.read') });
  const publishable = useMemo(
    () =>
      (homes.data ?? []).filter(
        (home) =>
          home.publishedOnSite !== false &&
          isPropertyPublishable({ isActive: home.isActive, isPaused: home.isPaused, complianceStatus: home.complianceStatus ?? undefined }),
      ),
    [homes.data],
  );
  // A read that failed leaves the homes of the last one that worked in the query: the code is not built on them, since the page says they could not be read (the places of the search bar
  // are held to the same rule).
  const chosen = homes.isError ? undefined : (publishable.find((home) => home.id === propertyId) ?? publishable[0]);

  let plan: SnippetPlan;
  if (chosen) {
    plan = { state: 'ready', input: { ...origin, widget: 'property', property: chosen.slug?.trim() || chosen.id } };
  } else if (homes.isError) {
    plan = { state: 'waiting', message: t('embed.settings.snippet.waiting.homesFailed') };
  } else {
    plan = { state: 'waiting', message: homes.isLoading ? t('embed.settings.property.loading') : t('embed.settings.snippet.waiting.property') };
  }

  return (
    <EmbedSnippetPanel plan={plan}>
      {picker}
      {homes.isError ? (
        <Alert
          variant="danger"
          data-testid="embed-property-error"
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => void homes.refetch()}>
              {t('embed.settings.retry')}
            </Button>
          }
        >
          {t('embed.settings.property.loadError')}
        </Alert>
      ) : homes.isLoading ? null : publishable.length === 0 ? (
        <p className="text-sm text-muted-foreground" data-testid="embed-property-empty">
          {t('embed.settings.property.empty')}
        </p>
      ) : (
        <Field label={t('embed.settings.property.label')} className="max-w-md">
          <Select value={chosen?.id ?? ''} onChange={(event) => onPropertyChange(event.target.value)} data-testid="embed-property-select">
            {publishable.map((home) => (
              <option key={home.id} value={home.id}>
                {home.city ? `${home.name} (${home.city})` : home.name}
              </option>
            ))}
          </Select>
        </Field>
      )}
    </EmbedSnippetPanel>
  );
}

/**
 * The search bar: it asks for the page of the agency's site that holds the booking engine (an address of the web, `http` or `https`: the bar leads there with the stay in its
 * address), and offers the places of the site, which are read from the public list of the org. The code waits for a valid address and for the places: a code that leaves them
 * out because they were late would be a code that differs from the one the host sees the next time.
 */
function SearchChoice({
  origin,
  picker,
  orgSlug,
  target,
  onTargetChange,
}: ChoiceProps & { orgSlug: string; target: string; onTargetChange: (target: string) => void }) {
  const { t } = useTranslation();
  const destinations = useOrgDestinations(orgSlug, { fresh: true });
  const read = readSearchTarget(target);
  const places = useMemo(() => publicDestinations((destinations.data ?? []).map(({ id, label }) => ({ id, label }))), [destinations.data]);

  let plan: SnippetPlan;
  if (read.state !== 'valid') plan = { state: 'waiting', message: t('embed.settings.snippet.waiting.target') };
  else if (destinations.isError) plan = { state: 'waiting', message: t('embed.settings.snippet.waiting.destinationsFailed') };
  else if (destinations.isPending) plan = { state: 'waiting', message: t('embed.settings.snippet.waiting.destinations') };
  else plan = { state: 'ready', input: { ...origin, widget: 'search', target: read.url, destinations: places } };

  return (
    <EmbedSnippetPanel plan={plan}>
      {picker}
      <Field
        label={t('embed.settings.search.targetLabel')}
        hint={t('embed.settings.search.targetHint')}
        error={read.state === 'invalid' ? t('embed.settings.search.targetInvalid') : undefined}
        className="max-w-xl"
      >
        <Input
          type="url"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          value={target}
          placeholder={t('embed.settings.search.targetPlaceholder')}
          onChange={(event) => onTargetChange(event.target.value)}
          data-testid="embed-search-target"
        />
      </Field>
      {destinations.isError ? (
        <Alert
          variant="danger"
          data-testid="embed-destinations-error"
          action={
            <Button type="button" variant="outline" size="sm" onClick={() => void destinations.refetch()}>
              {t('embed.settings.retry')}
            </Button>
          }
        >
          {t('embed.settings.search.destinationsFailed')}
        </Alert>
      ) : destinations.data ? (
        <p className="text-sm text-muted-foreground" data-testid="embed-destinations-note">
          {places.length > 0 ? t('embed.settings.search.destinationsIncluded', { count: places.length }) : t('embed.settings.search.destinationsNone')}
        </p>
      ) : null}
    </EmbedSnippetPanel>
  );
}

interface EmbedWidgetBlockProps {
  origin: EmbedBase;
  orgSlug: string;
}

export function EmbedWidgetBlock({ origin, orgSlug }: EmbedWidgetBlockProps) {
  const { t } = useTranslation();
  const [widget, setWidget] = useState<EmbedWidget>('booking');
  const [propertyId, setPropertyId] = useState('');
  const [target, setTarget] = useState('');

  const picker = (
    <Field label={t('embed.settings.picker.label')} hint={t(`embed.settings.widgets.${WIDGET_TEXT_KEY[widget]}.help`)}>
      <Select value={widget} onChange={(event) => setWidget(event.target.value as EmbedWidget)} data-testid="embed-widget-select">
        {EMBED_WIDGETS.map((value) => (
          <option key={value} value={value}>
            {t(`embed.settings.widgets.${WIDGET_TEXT_KEY[value]}.label`)}
          </option>
        ))}
      </Select>
    </Field>
  );

  return (
    <div data-testid="embed-widget-block">
      {widget === 'property' ? (
        <PropertyChoice origin={origin} picker={picker} propertyId={propertyId} onPropertyChange={setPropertyId} />
      ) : widget === 'search' ? (
        <SearchChoice origin={origin} picker={picker} orgSlug={orgSlug} target={target} onTargetChange={setTarget} />
      ) : (
        <EmbedSnippetPanel plan={{ state: 'ready', input: { ...origin, widget } }}>{picker}</EmbedSnippetPanel>
      )}
    </div>
  );
}
