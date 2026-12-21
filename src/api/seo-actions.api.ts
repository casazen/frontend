let client: Promise<typeof import('./client')> | undefined;

export type SiteAction = 'guide_to_pms' | 'demo_start' | 'invite_click';

export function recordAction(event: SiteAction, path: string, source: string) {
  const base = import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '');
  const endpoint = '/public/seo/actions';
  const payload = { event, path, source, actionId: crypto.randomUUID() };
  if (base && navigator.sendBeacon) {
    try {
      if (navigator.sendBeacon(base + endpoint, new Blob([JSON.stringify(payload)], { type: 'application/json' }))) return;
    } catch { /* Retry through the public API with the same idempotency key. */ }
  }
  client ??= import('./client').catch(error => { client = undefined; throw error; });
  void client.then(({ ApiClient }) => ApiClient.post<void>(endpoint, payload, { public: true })).catch(() => undefined);
}
