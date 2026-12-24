import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { getHttpStatus } from '@/lib/api-errors';
import { useMarketplaceEntry } from '@/queries/use-marketplace';
import type { MarketplaceEntryDetail } from '@/types';
import { BUILT_IN_KIND, builtInKey, builtInStatusOf } from '../lib/built-in';
import { httpsUrlOrNull, marketplaceAction, marketplaceActionLabel, marketplaceReturnTarget, parseMarketplaceEntry } from '../lib/marketplace-entry';
import { MARKETPLACE_ENTRY_PARAM, MARKETPLACE_MINE_PATH, MARKETPLACE_PROPERTY_PARAM } from '../lib/marketplace-paths';
import { useIntegrations } from '../lib/use-integrations';
import { EntryPanel, EntrySheet } from './entry-panel';
import { MarketplaceProblem } from './marketplace-notice';
import { MarketplaceStatusBadge } from './marketplace-status-badge';

function DetailSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`marketplace-detail-${id}`} className="space-y-2" data-testid={`marketplace-detail-${id}`}>
      <h3 id={`marketplace-detail-${id}`} className="text-[13px] font-semibold">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Prose({ children }: { children: ReactNode }) {
  return <p className="whitespace-pre-line text-[13px] wrap-break-word">{children}</p>;
}

function Lines({ lines }: { lines: readonly string[] }) {
  if (lines.length === 1) return <Prose>{lines[0]}</Prose>;
  return (
    <ul role="list" className="list-disc space-y-1 pl-5 text-[13px]">
      {lines.map((line, index) => (
        <li key={`${index}-${line}`} className="wrap-break-word">
          {line}
        </li>
      ))}
    </ul>
  );
}

const withoutStop = (text: string) => text.replace(/\.\s*$/, '');

interface DetailText {
  what: string;
  audience?: string | null;
  requirements: readonly string[];
  panelStep?: boolean;
  cost: string;
  data: readonly string[];
  deactivation: readonly string[];
  faq?: MarketplaceEntryDetail['faq'];
}

function DetailBody({ text, status }: { text: DetailText; status?: ReactNode }) {
  const { t } = useTranslation();
  const notSpecified = t('marketplace.detail.notSpecified');

  return (
    <div className="space-y-3.5" data-testid="marketplace-entry-detail">
      {status ? <div className="flex md:hidden">{status}</div> : null}
      <DetailSection id="what" title={t('marketplace.detail.whatItDoes')}>
        <Prose>{text.what || notSpecified}</Prose>
      </DetailSection>
      <DetailSection id="audience" title={t('marketplace.detail.audience')}>
        <Prose>{text.audience || notSpecified}</Prose>
      </DetailSection>
      <DetailSection id="requirements" title={t('marketplace.detail.requirements')}>
        {text.requirements.length > 0 ? <Lines lines={text.requirements} /> : text.panelStep ? null : <Prose>{t('marketplace.detail.noRequirements')}</Prose>}
        {text.panelStep ? (
          <p className="text-[13px]" data-testid="marketplace-detail-panel-step">
            {t('marketplace.detail.needsPanel')}
          </p>
        ) : null}
      </DetailSection>
      <DetailSection id="cost" title={t('marketplace.detail.cost')}>
        <Prose>{text.cost}</Prose>
      </DetailSection>
      <DetailSection id="data" title={t('marketplace.detail.dataShared')}>
        {text.data.length > 0 ? <Lines lines={text.data} /> : <Prose>{notSpecified}</Prose>}
      </DetailSection>
      <DetailSection id="deactivation" title={t('marketplace.detail.deactivation')}>
        {text.deactivation.length > 0 ? text.deactivation.map((line) => <Prose key={line}>{line}</Prose>) : <Prose>{notSpecified}</Prose>}
      </DetailSection>
      {text.faq && text.faq.length > 0 ? (
        <DetailSection id="faq" title={t('marketplace.detail.faq')}>
          <ul role="list" className="list-none space-y-2">
            {text.faq.map((item, index) => (
              <li key={`${index}-${item.q}`} className="rounded-[10px] border bg-card">
                <details className="group">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 wrap-break-word">{item.q}</span>
                    <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-foreground/70 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                  </summary>
                  <div className="px-3 pb-3">
                    <Prose>{item.a}</Prose>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </DetailSection>
      ) : null}
    </div>
  );
}

function useDetailText(detail: MarketplaceEntryDetail): DetailText {
  const { t, i18n } = useTranslation();
  const invoicerKey = `marketplace.card.invoicedBy.${detail.cost.invoicedBy}`;
  const invoicer = t(i18n.exists(invoicerKey) ? invoicerKey : 'marketplace.card.invoicedBy.Unknown');
  const cost = detail.cost.text || t(detail.kind === 'LicensedFunction' ? 'marketplace.detail.costLicensed' : 'marketplace.detail.costUnknown');
  return {
    what:
      detail.kind === 'Tool'
        ? `${t('marketplace.integrations.externalStatus', { name: detail.name })} ${t('marketplace.integrations.externalActions', { name: detail.name })}`
        : detail.whatItDoes,
    audience: detail.audience,
    requirements: detail.activation.requirements.map((requirement) => requirement.text),
    panelStep: detail.activation.needsOctoratePanel,
    cost: detail.cost.invoicedBy === 'Unknown' ? cost : `${withoutStop(cost)} · ${invoicer}.`,
    data: detail.dataShared,
    deactivation: [detail.deactivation.text, detail.deactivation.guided ? t('marketplace.detail.deactivationGuided') : null].filter((line): line is string => !!line),
    faq: detail.faq,
  };
}

function CatalogEntry({ detail, propertyId }: { detail: MarketplaceEntryDetail; propertyId?: string }) {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const text = useDetailText(detail);
  const action = marketplaceAction(
    { kind: detail.kind, code: detail.code, status: detail.status, canActivate: detail.actions.canActivate },
    propertyId,
    marketplaceReturnTarget(location),
    detail.activation.type,
  );
  const alreadyThere = action?.kind === 'manage' && location.pathname === MARKETPLACE_MINE_PATH;
  const reasonKey = `marketplace.detail.reason.${detail.actions.reason}`;
  const website = detail.kind === 'Partner' ? httpsUrlOrNull(detail.websiteUrl) : null;

  return (
    <EntryPanel
      title={detail.name}
     
      status={<MarketplaceStatusBadge status={detail.status} data-testid="marketplace-entry-detail-status" />}
      action={
        <>
          {website ? (
            <Button asChild variant="outline">
              <a href={website} target="_blank" rel="noopener noreferrer" data-testid="marketplace-entry-site">
                {t(`marketplace.card.${action ? 'openSite' : 'discoverSite'}`)}
              </a>
            </Button>
          ) : null}
          {action && !alreadyThere ? (
            <Button asChild variant={action.kind === 'manage' ? 'outline' : 'default'}>
              <Link to={action.to} data-testid="marketplace-entry-action">
                {t(`marketplace.card.${marketplaceActionLabel(action, detail.kind, detail.activation.type)}`)}
              </Link>
            </Button>
          ) : null}
        </>
      }
    >
      <DetailBody text={text} status={<MarketplaceStatusBadge status={detail.status} />} />
      {action ? null : (
        <p className="text-[13px] text-muted-foreground" data-testid="marketplace-entry-reason">
          {t(detail.actions.reason && i18n.exists(reasonKey) ? reasonKey : 'marketplace.detail.reason.unknown')}
        </p>
      )}
    </EntryPanel>
  );
}

function NotAvailable() {
  const { t } = useTranslation();
  return (
    <div role="status" className="space-y-1" data-testid="marketplace-entry-not-found">
      <p className="font-semibold">{t('marketplace.detail.notFound')}</p>
      <p className="text-[13px] text-foreground/75">{t('marketplace.detail.notFoundDescription')}</p>
    </div>
  );
}

function CatalogPanel({ kind, code, propertyId }: { kind: string; code: string; propertyId?: string }) {
  const { t } = useTranslation();
  const entry = useMarketplaceEntry(kind, code, propertyId);
  if (entry.data) return <CatalogEntry detail={entry.data} propertyId={propertyId} />;

  return (
    <EntryPanel title={t('marketplace.detail.fallbackTitle')}>
      {entry.isError && getHttpStatus(entry.error) === 404 ? (
        <NotAvailable />
      ) : entry.isError ? (
        <MarketplaceProblem
          testId="marketplace-entry-error"
          title={t('marketplace.detail.loadError')}
          action={<Button type="button" size="sm" variant="outline" onClick={() => void entry.refetch()}>{t('shared.errorState.retry')}</Button>}
        />
      ) : (
        <SkeletonLine lines={5} label={t('marketplace.detail.loading')} />
      )}
    </EntryPanel>
  );
}

function BuiltInPanel({ code }: { code: string }) {
  const { t } = useTranslation();
  const integration = useIntegrations().find(({ id }) => id === code);
  if (!integration) {
    return (
      <EntryPanel title={t('marketplace.detail.fallbackTitle')}>
        <NotAvailable />
      </EntryPanel>
    );
  }
  const key = builtInKey(integration.id);
  const status = builtInStatusOf(integration.status);
  const start = status === 'NotActive';

  return (
    <EntryPanel
      title={t(`${key}.title`)}
     
      status={status ? <MarketplaceStatusBadge status={status} data-testid="marketplace-entry-detail-status" /> : null}
      action={
        <Button asChild variant={start ? 'default' : 'outline'}>
          <Link to={integration.href} data-testid="marketplace-entry-action">
            {t(start ? 'marketplace.card.activate' : 'marketplace.card.manage')}
          </Link>
        </Button>
      }
    >
      <DetailBody
        status={status ? <MarketplaceStatusBadge status={status} /> : null}
        text={{
          what: t(`${key}.what`),
          audience: t(`${key}.audience`),
          requirements: [t(`${key}.requirements`)],
          cost: t(`${key}.costDetail`),
          data: [t(`${key}.data`)],
          deactivation: [t(`${key}.deactivation`)],
        }}
      />
    </EntryPanel>
  );
}

/**
 * The detail card of an integration (MKT-02): a drawer that is open while the address has `?entry=<kind>:<code>`, so that it can be
 * shared. The Discover drawer reads account-level status; a row in Active may open its own property’s integration details.
 */
export function MarketplaceEntryDrawer() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { pathname } = useLocation();
  const isActiveTab = pathname === MARKETPLACE_MINE_PATH;
  const entry = parseMarketplaceEntry(searchParams.get(MARKETPLACE_ENTRY_PARAM));
  const propertyId = isActiveTab ? searchParams.get(MARKETPLACE_PROPERTY_PARAM) || undefined : undefined;
  const requested = entry && { ...entry, propertyId };

  const [last, setLast] = useState(requested);
  if (requested && (last?.kind !== requested.kind || last.code !== requested.code || last.propertyId !== requested.propertyId)) {
    setLast(requested);
  }
  const shown = requested ?? last;

  const close = () =>
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        next.delete(MARKETPLACE_ENTRY_PARAM);
        if (isActiveTab) next.delete(MARKETPLACE_PROPERTY_PARAM);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );

  return (
    <EntrySheet open={requested !== null} onClose={close} testId="marketplace-entry-drawer">
      {shown?.kind === BUILT_IN_KIND ? (
        <BuiltInPanel key={shown.code} code={shown.code} />
      ) : shown ? (
        <CatalogPanel key={`${shown.kind}:${shown.code}`} {...shown} />
      ) : null}
    </EntrySheet>
  );
}
