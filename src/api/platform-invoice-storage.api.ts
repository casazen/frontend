import { z } from 'zod';
import { UnexpectedApiResponseError } from '@/lib/api-errors';
import { ApiClient } from './client';

const storage = z.object({
  state: z.enum(['external', 'setup', 'ready', 'sending', 'uncertain', 'pending', 'stored', 'failed', 'error']),
  error: z.string().nullish(),
  reference: z.string().nullish(),
  storedAt: z.string().nullish(),
  sandbox: z.boolean(),
}).refine(value => value.state !== 'stored' || Boolean(
  value.reference?.trim() && value.storedAt && Number.isFinite(Date.parse(value.storedAt)),
));

export type PlatformInvoiceStorageStatus = z.infer<typeof storage>;

const path = (id: string) => '/admin/platform-issuance/' + encodeURIComponent(id) + '/storage';

async function read(id: string, response: Promise<unknown>) {
  const parsed = storage.safeParse(await response);
  if (!parsed.success) throw new UnexpectedApiResponseError(path(id));
  return parsed.data;
}

export const PlatformInvoiceStorageApi = {
  status: (id: string, signal: AbortSignal) =>
    read(id, ApiClient.get(path(id), undefined, { signal })),
  deposit: (id: string) =>
    read(id, ApiClient.post(path(id), { confirm: true }, { timeout: 60_000 })),
  refresh: (id: string, depositId?: string) =>
    read(id, ApiClient.post(path(id) + '/refresh', depositId ? { id: depositId } : {}, { timeout: 60_000 })),
};
