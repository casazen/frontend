import { ASSISTANT_SETTINGS_PATH } from '@/features/assistant/lib/assistant-routes';
import { useAssistantRules } from '@/queries/use-assistant-settings';
import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { messageHubApi } from '@/api/message-hub.api';
import { MESSAGE_HUB_QUERY, useMessageHubThreads } from '@/queries/use-message-hub';
import { Link, useSearchParams } from 'react-router-dom';
import { MessagesSquare, Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ORG_BILLING_ADMIN_PERMISSION } from '@/lib/org-billing-admin';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState } from '@/components/shared/empty-state';
import { FROM_DESKTOP_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { StartWhatsAppChat } from './components/start-whatsapp-chat';
import { ChatAvailabilityBanner } from './components/chat-availability-banner';
import { hasInboxFilters, inboxFilters, parseInboxState, viewCountsOf } from './lib/inbox-state';
import { ContactOptionsPanel } from './components/contact-options-panel';
import { InboxPane } from './components/inbox-pane';

/**
 * How many conversations wait for an answer in the whole inbox. Without filters the list of the page asks the same thing and its
 * `counts` already hold the answer, so no second request goes out; an older server without `counts` is asked for it on its own.
 */
function useToRespondCount(enabled: boolean) {
  const { flags } = useFeatureFlags();
  const [params] = useSearchParams();
  const state = parseInboxState(params);
  const fromList = enabled && flags.inboxTwoColumns && !hasInboxFilters(state);
  const list = useMessageHubThreads(inboxFilters(state), fromList);
  const counted = fromList ? viewCountsOf(list.data)?.toRespond : undefined;
  const settled = !fromList || list.isError || (list.isSuccess && counted === undefined);
  const pending = useMessageHubThreads({ needsReply: true, pageSize: 1 }, enabled && settled);
  if (counted !== undefined) return { count: counted, isError: false };
  return { count: pending.data?.totalCount ?? 0, isError: pending.isError };
}

function AssistantSuggestion() {
  const { t } = useTranslation();
  const [dismissed, setDismissed] = useState(false);
  const [params] = useSearchParams();
  const visible = !dismissed && !params.has('booking') && ['all', 'toRespond', null].includes(params.get('view'));
  const rules = useAssistantRules(visible);
  const suggest = visible && rules.isSuccess && !rules.data.enabled;
  const { count, isError } = useToRespondCount(suggest);
  if (!suggest || isError || count < 5) return null;

  return (
    <aside className="flex flex-wrap items-center gap-3 rounded-xl border bg-muted/40 p-3 text-sm">
      <p className="min-w-0 flex-1 basis-64">{t('booking.messages.aiSuggestion', { count })}</p>
      <Button asChild size="sm">
        <Link to={ASSISTANT_SETTINGS_PATH + "?tab=situations"}>{t('booking.messages.configureAssistant')}</Link>
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setDismissed(true)}>{t('booking.messages.dismissSuggestion')}</Button>
    </aside>
  );
}

const WHATSAPP_SETTINGS_PATH = '/app/short-rent/settings/whatsapp';

/** «Gestisci numeri» leaves the page: Messaggi keeps the state of the WhatsApp numbers, and «Configura» for who may change them. */
function WhatsAppNumbersStatus({ canConfigure }: { canConfigure: boolean }) {
  const { t } = useTranslation();
  const senders = useQuery({ queryKey: [MESSAGE_HUB_QUERY, 'whatsapp-senders'], queryFn: messageHubApi.whatsAppSenders });
  if (!senders.data) return null;
  const status = t('messages.whatsAppNumbers.active', { count: senders.data.length });
  const className = 'inline-flex min-h-11 items-center gap-1.5 text-sm font-medium';
  if (!canConfigure) return <span className={`${className} text-muted-foreground`} data-testid="messages-whatsapp-numbers">{status}</span>;
  return (
    <Link to={WHATSAPP_SETTINGS_PATH} className={`${className} text-primary-text hover:underline`} data-testid="messages-whatsapp-numbers">
      <Settings2 aria-hidden="true" className="size-4" />
      {`${status} · ${t('messages.whatsAppNumbers.configure')}`}
    </Link>
  );
}

/**
 * `/app/short-rent/messages`: every conversation with the guests in one list, the ones of the channels and the direct ones (NF-61).
 * It starts on «Tutte»; the filters (all, not read, channel, property, one booking) and the search are in the address, and
 * each row opens the conversation. On desktop the conversation opens with
 * the list beside it (`ThreadPage`); on a phone the list leads to the conversation.
 *
 * The chip «Recensioni» (`?view=reviews`, E05/F06/US02, NF-69) lists the reviews of the guests, of the booking site and of the channels, with their stars and «Senza risposta»;
 * a row opens the review (`ThreadPage`, which tells a review from a conversation by its key). The reviews are in no other view: «Da rispondere» is the conversations.
 *
 * Opened for one booking (`?booking=<id>`, the way a booking leads here) that has no conversation yet, it says how the guest can be
 * reached instead of an empty list: the conversation of the channel or of the site when there is one, an e-mail through CasaZen for a channel
 * with no chat, or why there is no way (`ContactOptionsPanel`, NF-63).
 *
 * When the chat of some listings is not active yet it says so above the list (`ChatAvailabilityBanner`, E23/F01/US02): «Per N annunci la chat dei portali
 * non è ancora attiva», instead of leaving their conversations missing without a word.
 *
 * Reading asks `booking.read`; what the host sees follows its reach on the properties (the server applies it), so a collaborator
 * «Solo alcuni» lists the conversations of its own properties only.
 */
/** From a wide screen the list never takes the whole width: the conversation chosen in it opens beside it, at its own address. */
function TwoColumns({ list }: { list: ReactNode }) {
  const { t } = useTranslation();
  const beside = useMediaQuery(FROM_DESKTOP_QUERY);
  if (!beside) {
    return <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border bg-card" data-testid="messages-workspace">{list}</div>;
  }
  return (
    <div className="grid min-h-[26rem] min-w-0 flex-1 grid-cols-[minmax(16rem,30%)_minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-hidden rounded-2xl border bg-card" data-testid="messages-workspace">
      <aside aria-label={t('messages.inbox.title')} className="flex min-h-0 min-w-0 flex-col">{list}</aside>
      <section className="flex min-h-0 min-w-0 items-center justify-center border-l bg-muted/25 p-6" data-testid="messages-no-selection">
        <EmptyState icon={MessagesSquare} title={t('messages.inbox.noSelection.title')} description={t('messages.inbox.noSelection.description')} />
      </section>
    </div>
  );
}

export function InboxPage() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const canWrite = hasPermission('short-rent', 'booking.write');
  const canConfigureAssistant = canWrite && flags.messageAssistant && hasPermission('short-rent', ORG_BILLING_ADMIN_PERMISSION) && hasPermission('short-rent', 'property.write');

  const twoColumns = flags.inboxTwoColumns;
  const canConfigureNumbers = hasPermission('short-rent', ORG_BILLING_ADMIN_PERMISSION);
  const pane = <InboxPane canWrite={canWrite} noConversation={(state) => (state.bookingId ? <ContactOptionsPanel bookingId={state.bookingId} canWrite={canWrite} /> : null)} />;

  return (
    <AppShell>
      <div className="flex flex-1 flex-col gap-4 lg:min-h-0" data-app-viewport data-testid="messages-inbox-page">
        <PageHeader title={t('messages.inbox.title')} description={t(twoColumns ? 'messages.inbox.descriptionUnified' : 'messages.inbox.description')} action={<div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {flags.whatsAppHub && twoColumns && <WhatsAppNumbersStatus canConfigure={canConfigureNumbers} />}
          {flags.whatsAppHub && !twoColumns && canConfigureNumbers && <Button asChild variant="outline" className="min-h-11">
            <Link to={WHATSAPP_SETTINGS_PATH}><Settings2 aria-hidden="true" className="size-4" />{t('whatsAppSettings.manage')}</Link>
          </Button>}
          {flags.whatsAppHub && canWrite && <StartWhatsAppChat />}
        </div>} />
        <ChatAvailabilityBanner />
        {canConfigureAssistant && <AssistantSuggestion />}
        {twoColumns ? <TwoColumns list={pane} /> : (
          <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border bg-card" data-testid="messages-workspace">
            {pane}
          </div>
        )}
      </div>
    </AppShell>
  );
}
