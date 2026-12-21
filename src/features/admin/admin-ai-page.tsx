import { AgentPlaygroundCard, AgentPlaygroundLink } from './agent-playground';
import { SecretSetAt } from './components/secret-set-at';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { BrandLogo } from '@/components/shared/brand-logo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAiSettings, useUpdateAiSettings } from '@/queries/use-admin-seo';
import type { AiAdminSettings, AiProviderName } from '@/types/seo.types';

const PROVIDERS: AiProviderName[] = ['Stub', 'DeepSeek', 'OpenAI', 'Anthropic', 'OpenAiCompatible'];

const PRESETS: Record<AiProviderName, { model: string; baseUrl: string }> = {
  Stub: { model: '', baseUrl: '' },
  DeepSeek: { model: 'deepseek-v4-flash', baseUrl: 'https://api.deepseek.com' },
  OpenAI: { model: 'gpt-4o-mini', baseUrl: 'https://api.openai.com/v1' },
  Anthropic: { model: 'claude-3-5-haiku-latest', baseUrl: 'https://api.anthropic.com' },
  OpenAiCompatible: { model: '', baseUrl: '' },
};

function knownProvider(value: string): AiProviderName {
  return PROVIDERS.includes(value as AiProviderName) ? (value as AiProviderName) : 'Stub';
}

function AiProviderForm({ settings }: { settings: AiAdminSettings }) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const [replacing, setReplacing] = useState(false);
  const keySetAt = flags.staffConsole && settings.hasStoredKey ? settings.apiKeySetAt ?? null : null;
  const update = useUpdateAiSettings();
  const [provider, setProvider] = useState<AiProviderName>(() => knownProvider(settings.provider));
  const [model, setModel] = useState(settings.model ?? '');
  const [baseUrl, setBaseUrl] = useState(settings.baseUrl ?? '');
  const [apiKey, setApiKey] = useState('');
  const [clearApiKey, setClearApiKey] = useState(false);

  function handleProvider(next: AiProviderName) {
    setProvider(next);
    const preset = PRESETS[next];
    setModel(preset.model);
    setBaseUrl(preset.baseUrl);
  }

  function handleSave() {
    const trimmedKey = apiKey.trim();
    update.mutate(
      {
        provider,
        model: model.trim(),
        baseUrl: baseUrl.trim(),
        clearApiKey,
        ...(trimmedKey ? { apiKey: trimmedKey } : {}),
      },
      { onSuccess: () => { setApiKey(''); setReplacing(false); } },
    );
  }

  const external = provider !== 'Stub';

  return (
    <>
      <p role="status" className="flex items-center gap-3 rounded-xl bg-primary-soft px-4 py-3 text-sm font-medium text-primary-text" data-testid="admin-ai-status">
        {settings.externalActive && settings.provider === 'OpenAI' ? <BrandLogo brand="OpenAI" variant="chip" /> : null}
        <span className="min-w-0 break-words">
          {settings.externalActive
            ? t('admin.ai.statusActive', { provider: settings.provider })
            : t('admin.ai.statusInactive')}
          {settings.apiKeyHint && !keySetAt ? ` · ${t('admin.ai.keyHint', { hint: settings.apiKeyHint })}` : ''}
          {` · ${t(settings.source === 'admin' ? 'admin.ai.sourceAdmin' : 'admin.ai.sourceEnvironment')}`}
        </span>
      </p>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="admin-ai-provider">{t('admin.ai.providerLabel')}</Label>
                  <select
                    id="admin-ai-provider"
                    className="min-h-11 w-full rounded-md border bg-card px-3 py-2 text-base md:text-sm"
                    value={provider}
                    onChange={(event) => handleProvider(event.target.value as AiProviderName)}
                    data-testid="admin-ai-provider"
                  >
                    {PROVIDERS.map((item) => (
                      <option key={item} value={item}>
                        {t(`admin.ai.providers.${item}`)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="admin-ai-model">{t('admin.ai.modelLabel')}</Label>
                  <Input
                    id="admin-ai-model"
                    value={model}
                    maxLength={100}
                    disabled={!external}
                    placeholder={t('admin.ai.modelPlaceholder')}
                    onChange={(event) => setModel(event.target.value)}
                    data-testid="admin-ai-model"
                  />
                </div>
                {external && (
                  <div className="space-y-1 md:col-span-2">
                    <Label htmlFor="admin-ai-base-url">{t('admin.ai.baseUrlLabel')}</Label>
                    <Input
                      id="admin-ai-base-url"
                      value={baseUrl}
                      maxLength={300}
                      placeholder={
                        provider === 'OpenAiCompatible'
                          ? t('admin.ai.baseUrlRequired')
                          : t('admin.ai.baseUrlPlaceholder')
                      }
                      onChange={(event) => setBaseUrl(event.target.value)}
                      data-testid="admin-ai-base-url"
                    />
                  </div>
                )}
                {external && (
                  <div className="space-y-1 md:col-span-2">
                    <Label htmlFor="admin-ai-key">{t('admin.ai.keyLabel')}</Label>
                    {keySetAt && !replacing ? (
                      <SecretSetAt label="key" setAt={keySetAt} onReplace={() => setReplacing(true)} testId="admin-ai-key-set" />
                    ) : (
                    <Input
                      id="admin-ai-key"
                      type="password"
                      autoComplete="off"
                      value={apiKey}
                      maxLength={500}
                      placeholder={
                        settings.apiKeyConfigured
                          ? t('admin.ai.keyKeepPlaceholder')
                          : t('admin.ai.keyPlaceholder')
                      }
                      onChange={(event) => setApiKey(event.target.value)}
                      autoFocus={replacing}
                      data-testid="admin-ai-key"
                    />
                    )}
                    <p className="text-xs text-muted-foreground">{t('admin.ai.keyHelp')}</p>
                  </div>
                )}
              </div>

              {external && (
                <p className="rounded-lg bg-warning-soft p-3 text-sm text-warning-foreground" data-testid="admin-ai-transfer-warning">
                  {provider === 'DeepSeek' ? t('admin.ai.deepSeekWarning') : t('admin.ai.transferWarning')}
                </p>
              )}

              {settings.hasStoredKey && (
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={clearApiKey}
                    onChange={(event) => setClearApiKey(event.target.checked)}
                    data-testid="admin-ai-clear-key"
                  />
                  {t('admin.ai.clearKey')}
                </label>
              )}

      <Button onClick={handleSave} disabled={update.isPending} data-testid="admin-ai-save">
        {t('admin.ai.save')}
      </Button>
    </>
  );
}

export function AdminAiPage() {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const settings = useAiSettings();
  const data = settings.data;
  const formKey = data
    ? `${data.provider}|${data.model}|${data.baseUrl}|${data.source}|${data.hasStoredKey}|${data.apiKeyHint ?? ''}`
    : 'empty';

  return (
    <div className="space-y-6" data-testid="admin-ai-page">
      <PageHeader title={t('admin.ai.title')} description={t('admin.ai.description')} action={flags.staffConsole ? undefined : <AgentPlaygroundLink />} />
      <Card>
        <CardHeader>
          <CardTitle>{t('admin.ai.formTitle')}</CardTitle>
          <CardDescription>{t('admin.ai.formDescription')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {settings.isLoading ? (
            <p className="text-sm text-muted-foreground">{t('admin.ai.loading')}</p>
          ) : settings.isError || !data ? (
            <p className="text-sm text-destructive" data-testid="admin-ai-error">
              {t('admin.ai.loadError')}
            </p>
          ) : (
            <AiProviderForm key={formKey} settings={data} />
          )}
        </CardContent>
      </Card>
      {flags.staffConsole && <AgentPlaygroundCard />}
    </div>
  );
}
