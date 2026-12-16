import { ASSISTANT_SETTINGS_PATH } from '@/features/assistant/lib/assistant-routes';
import { useAssistantRules } from '@/queries/use-assistant-settings';
import { useState } from 'react';
import { useMessageHubThreads } from '@/queries/use-message-hub';
import { Link, useSearchParams } from 'react-router-dom';
import { Settings2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ORG_BILLING_ADMIN_PERMISSION } from '@/lib/org-billing-admin';
import { useTranslation } from 'react-i18next';
import { AppShell } from '@/components/layout/app-shell';
import { PageHeader } from '@/components/layout/page-header';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { StartWhatsAppChat } from './components/start-whatsapp-chat';
import { ChatAvailabilityBanner } from './components/chat-availability-banner';
import { ContactOptionsPanel } from './components/contact-options-panel';
import { InboxPane } from './components/inbox-pane';

function AssistantSuggestion() {
  const { t } = useTranslation();
  const [dismissed, setDismissed] = useState(false);
  const [params] = useSearchParams();
  const visible = !dismissed && !params.has('booking') && ['all', 'toRespond', null].includes(params.get('view'));
  const rules = useAssistantRules(visible);
  const suggest = visible && rules.isSuccess && !rules.data.enabled;
  const pending = useMessageHubThreads({ needsReply: true, pageSize: 1 }, suggest);
  const count = pending.data?.totalCount ?? 0;
  if (!suggest || pending.isError || count < 5) return null;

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
export function InboxPage() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const { flags } = useFeatureFlags();
  const canWrite = hasPermission('short-rent', 'booking.write');
  const canConfigureAssistant = canWrite && flags.messageAssistant && hasPermission('short-rent', ORG_BILLING_ADMIN_PERMISSION) && hasPermission('short-rent', 'property.write');

  return (
    <AppShell>
      <div className="flex flex-1 flex-col gap-4 lg:min-h-0" data-app-viewport data-testid="messages-inbox-page">
        <PageHeader title={t('messages.inbox.title')} description={t('messages.inbox.description')} action={<div className="flex flex-wrap gap-2">
          {flags.whatsAppHub && hasPermission('short-rent', ORG_BILLING_ADMIN_PERMISSION) && <Button asChild variant="outline" className="min-h-11">
            <Link to="/app/short-rent/settings/whatsapp"><Settings2 aria-hidden="true" className="size-4" />{t('whatsAppSettings.manage')}</Link>
          </Button>}
          {flags.whatsAppHub && canWrite && <StartWhatsAppChat />}
        </div>} />
        <ChatAvailabilityBanner />
        {canConfigureAssistant && <AssistantSuggestion />}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border bg-card" data-testid="messages-workspace">
          <InboxPane canWrite={canWrite} noConversation={(state) => (state.bookingId ? <ContactOptionsPanel bookingId={state.bookingId} canWrite={canWrite} /> : null)} />
        </div>
      </div>
    </AppShell>
  );
}
