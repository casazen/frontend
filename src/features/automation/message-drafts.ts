import { messageHubApi } from '@/api/message-hub.api';
import { getHttpStatus } from '@/lib/api-errors';

export interface DraftMessage {
  name: string;
  language: string;
  body: string;
}

const NAME_LENGTH = 100;
const MAX_SAME_NAME = 9;

async function create(message: DraftMessage): Promise<string> {
  for (let copy = 1; ; copy += 1) {
    const suffix = copy === 1 ? '' : ` (${copy})`;
    try {
      return (await messageHubApi.createTemplate({ ...message, name: message.name.slice(0, NAME_LENGTH - suffix.length) + suffix })).id;
    } catch (error) {
      // The host may already have a message with this name: theirs is never written over.
      if (getHttpStatus(error) !== 409 || copy >= MAX_SAME_NAME) throw error;
    }
  }
}

/** `ids` holds the saved messages as they are made, so that a failure halfway leaves none behind unknown. */
export async function saveDraftMessages(messages: readonly DraftMessage[], ids: string[]): Promise<void> {
  for (const message of messages) ids.push(await create(message));
}

export async function deleteDraftMessages(ids: readonly string[]): Promise<void> {
  await Promise.all(ids.map((id) => messageHubApi.deleteTemplate(id).catch(() => undefined)));
}
