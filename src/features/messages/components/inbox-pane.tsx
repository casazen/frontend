import { useCallback, useMemo, type ReactNode } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useListReturn } from '@/hooks/use-list-return';
import { MESSAGES_PATH } from '@/lib/message-hub-routes';
import { useMessageHubThreads } from '@/queries/use-message-hub';
import { useProperties } from '@/queries/use-properties';
import { inboxFilters, parseInboxState, withInboxState, type InboxState } from '../lib/inbox-state';
import { InboxFilters, type InboxPropertyOption } from './inbox-filters';
import { ThreadList } from './thread-list';

interface InboxPaneProps {
  selectedKey?: string;
  compact?: boolean;
  noConversation?: (state: InboxState) => ReactNode;
  canWrite?: boolean;
}

export function InboxPane({ selectedKey, compact = false, noConversation, canWrite = false }: InboxPaneProps) {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const { search } = useLocation();
  useListReturn(MESSAGES_PATH);

  const state = useMemo(() => parseInboxState(params), [params]);
  const update = useCallback(
    (changes: Partial<InboxState>) => setParams((previous) => withInboxState(previous, changes), { replace: true }),
    [setParams],
  );
  const filters = useMemo(() => inboxFilters(state), [state]);

  const threads = useMessageHubThreads(filters);
  const properties = useProperties({ mode: 'short' });
  const propertyOptions = useMemo<InboxPropertyOption[]>(
    () => (Array.isArray(properties.data) ? properties.data.map((property) => ({ id: property.id, name: property.name })) : []),
    [properties.data],
  );
  const propertyPhotos = useMemo(
    () => new Map(Array.isArray(properties.data) ? properties.data.map((property) => [property.id, property.photoUrls] as const) : []),
    [properties.data],
  );

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col" data-testid="messages-inbox">
      <div className="shrink-0 space-y-3 border-b p-3 sm:p-4">
        <div className="flex items-baseline gap-2">
          <h2 className="font-semibold tracking-tight">{t('messages.inbox.listLabel')}</h2>
          {threads.data && <span className="text-sm tabular-nums text-muted-foreground">({threads.data.totalCount})</span>}
        </div>
        <InboxFilters compact={compact} state={state} onChange={update} properties={propertyOptions} />
      </div>
      <div className="min-h-0 min-w-0 flex-1 p-2 lg:overflow-y-auto lg:overscroll-contain">
        <ThreadList
          page={threads.data}
          loading={threads.isPending}
          error={threads.error}
          onRetry={() => void threads.refetch()}
          state={state}
          search={search}
          selectedKey={selectedKey}
          compact={compact}
          onChange={update}
          noConversation={noConversation ? noConversation(state) : undefined}
          canWrite={canWrite}
          propertyPhotos={propertyPhotos}
        />
      </div>
    </div>
  );
}
