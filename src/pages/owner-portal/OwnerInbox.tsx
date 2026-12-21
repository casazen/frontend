import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Mail, MessageSquarePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { NewConversationForm } from '@/features/owner-portal/new-conversation-form';
import { initialFromSearch } from '@/features/owner-portal/owner-portal-model';
import { PortalPageHeading, TOUCH } from '@/features/owner-portal/portal-parts';
import { ConversationList } from '@/features/owner-portal/conversation-list';
import { useOwnerPortalLayout } from '@/features/owner-portal/owner-portal-layout-model';
import { InboxPreferences } from '@/features/owner-portal/inbox-preferences';

/**
 * The inbox of the owner (E07/F07/US01/T03, AC-NF111-5): the conversations with the agency, the latest first, a new one about a property, a stay, a document or a published
 * statement of the person's own, and the choice of an e-mail when the agency writes. A link of the portal can open the form already pointed at its item
 * (`?topic=document&documentId=...`: ids only); what was typed is never in the address. A part that is not open or not permitted says so instead of an empty list.
 */
export function OwnerInbox() {
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  const layout = useOwnerPortalLayout();
  const [formOpen, setFormOpen] = useState(() => searchParams.has('topic'));

  return (
    <div className="space-y-6">
      <PortalPageHeading icon={Mail}
        title={t('ownerPortal.inbox.title')}
        description={t('ownerPortal.inbox.description')}
        actions={
          formOpen ? null : (
            <Button type="button" className={TOUCH} onClick={() => setFormOpen(true)} data-testid="owner-new-conversation-open">
              <MessageSquarePlus aria-hidden="true" className="h-4 w-4" />
              {t('ownerPortal.inbox.new.open')}
            </Button>
          )
        }
      />

      {formOpen ? <NewConversationForm initial={initialFromSearch(searchParams)} onCancel={() => setFormOpen(false)} /> : null}

      <InboxPreferences />

      <div className={layout ? 'grid gap-6 lg:grid-cols-[minmax(16rem,22rem)_minmax(0,1fr)]' : undefined}>
        <section aria-labelledby="owner-conversations-title" className="space-y-3">
          <h2 id="owner-conversations-title" className="text-xl font-semibold">
            {t('ownerPortal.inbox.listTitle')}
          </h2>
          <ConversationList compact={layout} />
        </section>
        {layout ? (
          <p className="hidden min-h-48 items-center justify-center rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground lg:flex" data-testid="owner-conversation-placeholder">
            {t('ownerPortal.layout.messages.choose')}
          </p>
        ) : null}
      </div>
    </div>
  );
}
