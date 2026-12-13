import { Link } from 'react-router-dom';
import { useContext } from 'react';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { ACCOUNT_INVOICES_PATH } from '@/features/fiscal/documents/document-paths';
import { billingPagePath } from '@/lib/billing-routes';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { CheckCircle2, Hourglass, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { ErrorState } from '@/components/shared/error-state';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { ChoiceCard, ChoiceGroup } from '@/components/ui/choice-card';
import { SkeletonCard } from '@/components/ui/skeleton';
import { shortId } from '@/features/owner-accounting/owner-accounting-model';
import { getProblemMessage } from '@/lib/api-errors';
import { useOwnerNames } from '@/queries/use-owner-accounting';
import { useSaveSdiChannel, useSdiChannel, useSdiIssuers } from '@/queries/use-fiscal-documents';
import { useCurrentUser } from '@/queries/use-users';
import type { PropertyOwnerSummary, SdiChannel, SdiChannelSetting, SdiIssuerRegistration } from '@/types';
import { sdiConnectionOf } from '../billing-wizard-model';

interface SdiStepProps {
  agency: boolean;
  /** `sdiChannelChoice`: the organization chooses whether CasaZen sends its invoices or it uses its own service. */
  channelChoice?: boolean;
}

function RegistrationBadge({ state }: { state: string }) {
  const { t, i18n } = useTranslation();
  const known = i18n.exists(`billingWizard.sdi.registration.${state}.label`);
  return (
    <Badge variant={state === 'registered' ? 'success' : state === 'pending' ? 'warning' : 'outline'} data-testid="billing-sdi-registration" data-state={state}>
      {known ? t(`billingWizard.sdi.registration.${state}.label`) : t('billingWizard.sdi.registration.other', { state })}
    </Badge>
  );
}

/**
 * Step «Invio allo SDI» (E17/F03/US01/T02, NF-116, D13, only for an Italian issuer while the sending to the SDI is on): how the electronic invoices reach the SDI. It reads and sets nothing: the state of the
 * connection is the server's, in one of three ways: CONNECTED (a channel is connected: the invoices go by themselves and the answers come back), WAITING FOR THE CREDENTIALS (the sending is on and the channel
 * has no credentials yet: the invoices wait «da inviare», and the issuer uploads the XML by hand to the portal of the tax agency and declares it), and, for each issuer with a VAT number (the organization, and every
 * owner who issues), where its registration at the channel stands (registered, waiting for the channel to enable its VAT number, or not asked yet): a registration that waits is nothing the person has to do. A read
 * that failed is told as such, with a retry, and never as «connected». The texts never name the channel. With `sdiChannelChoice` on the organization also chooses the channel (decision of 2026-12-04): CasaZen's,
 * whose cost is in the subscription, or its own service; with its own, CasaZen sends nothing, so the step says how to upload and declare and shows no registration.
 */
export function SdiStep({ agency, channelChoice = false }: SdiStepProps) {
  const { t } = useTranslation();
  const workspace = useContext(WorkspaceContext);
  const managementPath = workspace?.hasPermission('account', 'org.billing.manage')
    ? ACCOUNT_INVOICES_PATH : billingPagePath('short-rent');
  const issuers = useSdiIssuers(true);
  const channel = useSdiChannel(channelChoice);
  const owners = useOwnerNames(agency);
  const { org } = useCurrentUser();

  if (issuers.isPending || (channelChoice && channel.isPending)) return <SkeletonCard lines={3} label={t('billingWizard.sdi.loading')} />;
  if (issuers.isError || !issuers.data) return <ErrorState title={t('billingWizard.sdi.loadError')} error={issuers.error} onRetry={() => void issuers.refetch()} testId="billing-sdi-error" />;
  if (channelChoice && (channel.isError || !channel.data)) {
    return <ErrorState title={t('billingWizard.sdi.channel.loadError')} error={channel.error} onRetry={() => void channel.refetch()} testId="billing-sdi-channel-error" />;
  }

  const { providerConfigured, issuers: list } = issuers.data;
  const own = channelChoice && channel.data?.channel === 'Own';
  const connection = own ? 'ownChannel' : sdiConnectionOf({ providerConfigured, sendingOn: true });
  const nameOf = (issuer: SdiIssuerRegistration): string => {
    if (issuer.propertyOwnerId === null) return org?.name?.trim() || t('billingWizard.sdi.issuers.organization');
    const owner: PropertyOwnerSummary | undefined = owners.data?.find((candidate) => candidate.id === issuer.propertyOwnerId);
    return (owner ? `${owner.firstName} ${owner.lastName}`.trim() : '') || t('ownerAccounting.owner.unnamed', { id: shortId(issuer.propertyOwnerId) });
  };

  return (
    <>
      <Link to={managementPath} className="text-sm font-medium underline underline-offset-4">
        {t('eInvoice.manage')}
      </Link>
      <p className="text-sm text-foreground/80">{t(channelChoice ? 'billingWizard.sdi.introChoice' : 'billingWizard.sdi.intro')}</p>

      {channelChoice && channel.data ? <ChannelChoice setting={channel.data} /> : null}

      {connection === 'ownChannel' ? (
        <Alert variant="info" icon={Upload} title={t('billingWizard.sdi.state.ownChannel.title')} data-testid="billing-sdi-connection" data-connection={connection}>
          {t('billingWizard.sdi.state.ownChannel.body')}
        </Alert>
      ) : connection === 'connected' ? (
        <Alert variant="success" icon={CheckCircle2} title={t('billingWizard.sdi.state.connected.title')} data-testid="billing-sdi-connection" data-connection={connection}>
          {t('billingWizard.sdi.state.connected.body')}
        </Alert>
      ) : (
        <Alert variant="info" icon={Hourglass} title={t('billingWizard.sdi.state.waitingCredentials.title')} data-testid="billing-sdi-connection" data-connection={connection}>
          {t('billingWizard.sdi.state.waitingCredentials.body')}
        </Alert>
      )}

      {own ? null : (
      <section className="space-y-2" aria-labelledby="billing-sdi-issuers-title">
        <h3 id="billing-sdi-issuers-title" className="text-sm font-semibold">
          {t('billingWizard.sdi.issuers.title')}
        </h3>
        {list.length === 0 ? (
          <p className="break-words text-sm text-foreground/70" data-testid="billing-sdi-issuers-empty">
            {t('billingWizard.sdi.issuers.empty')}
          </p>
        ) : (
          <ul role="list" className="divide-y divide-border" data-testid="billing-sdi-issuers">
            {list.map((issuer) => (
              <li key={issuer.issuerProfileId} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-start sm:justify-between" data-testid="billing-sdi-issuer" data-state={issuer.state}>
                <div className="min-w-0 space-y-1">
                  <p className="break-words font-medium" data-testid="billing-sdi-issuer-name">
                    {nameOf(issuer)}
                  </p>
                  <p className="break-words text-sm text-foreground/70">{registrationText(t, issuer.state)}</p>
                </div>
                <RegistrationBadge state={issuer.state} />
              </li>
            ))}
          </ul>
        )}
      </section>
      )}

      {own ? null : <p className="text-sm text-foreground/70">{t('billingWizard.sdi.note')}</p>}
    </>
  );
}

const CHANNELS: readonly SdiChannel[] = ['CasaZen', 'Own'];

/** The choice of the channel, saved as soon as it changes; the card checked is the one the server says, so a refused save leaves the choice as it was. */
function ChannelChoice({ setting }: { setting: SdiChannelSetting }) {
  const { t } = useTranslation();
  const save = useSaveSdiChannel();
  const choose = (channel: SdiChannel) => {
    if (channel === setting.channel || save.isPending) return;
    save.mutate(channel, {
      onSuccess: (saved) => toast.success(t(`billingWizard.sdi.channel.saved.${saved.channel}`)),
      onError: (error) => toast.error(getProblemMessage(error, t) ?? t('billingWizard.sdi.channel.saveError')),
    });
  };
  return (
    <ChoiceGroup legend={t('billingWizard.sdi.channel.legend')} legendVisible minCardWidth={14}>
      {CHANNELS.map((channel) => (
        <ChoiceCard
          key={channel}
          name="billing-sdi-channel"
          value={channel}
          checked={setting.channel === channel}
          disabled={save.isPending}
          onChange={() => choose(channel)}
          title={t(`billingWizard.sdi.channel.${channel}.title`)}
          description={t(`billingWizard.sdi.channel.${channel}.description`)}
          data-testid={`billing-sdi-channel-${channel}`}
        />
      ))}
    </ChoiceGroup>
  );
}

function registrationText(t: TFunction, state: string): string {
  return state === 'registered' || state === 'pending' || state === 'unknown' ? t(`billingWizard.sdi.registration.${state}.text`) : t('billingWizard.sdi.registration.otherText');
}
