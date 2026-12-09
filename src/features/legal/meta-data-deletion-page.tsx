import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { LegalApi } from '@/api/legal.api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getHttpStatus } from '@/lib/api-errors';
import { useSeoMeta } from '@/lib/seo-meta';
import { useLegalLanguage } from '@/queries/use-legal';
import { formatLegalDate, LEGAL_DOCUMENT_PATHS, LEGAL_INDEX_PATH } from './legal-paths';

const CODE = /^[A-Z0-9]{16}$/;

// Meta shows this address, with the confirmation code, to a person who asked Facebook to delete the data CasaZen received from it.
export function MetaDataDeletionPage() {
  const { t } = useTranslation();
  const language = useLegalLanguage();
  const [params, setParams] = useSearchParams();
  const code = (params.get('code') ?? '').trim().toUpperCase();
  const [draft, setDraft] = useState(code);
  const valid = CODE.test(code);
  const request = useQuery({
    queryKey: ['meta-data-deletion', code],
    queryFn: () => LegalApi.getMetaDataDeletion(code),
    enabled: valid,
    retry: false,
  });

  useSeoMeta({ title: `${t('marketingMeta.deletion.title')} · CasaZen`, description: t('marketingMeta.deletion.intro') });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setParams({ code: draft.trim().toUpperCase() }, { replace: true });
  };
  const notFound = getHttpStatus(request.error) === 404 || (code !== '' && !valid);

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8" data-testid="meta-data-deletion-page">
      <p className="text-sm">
        <Link to={LEGAL_INDEX_PATH} className="underline hover:text-[var(--cz-public-primary-text)]">
          {t('legal.backToIndex')}
        </Link>
      </p>
      <header className="space-y-3">
        <h1 className="text-3xl font-bold">{t('marketingMeta.deletion.title')}</h1>
        <p>{t('marketingMeta.deletion.intro')}</p>
        <p className="text-sm text-muted-foreground">{t('marketingMeta.deletion.what')}</p>
      </header>

      <form className="flex flex-wrap items-end gap-3" onSubmit={submit}>
        <div className="min-w-0 flex-1 space-y-1.5">
          <Label htmlFor="meta-deletion-code">{t('marketingMeta.deletion.codeLabel')}</Label>
          <Input id="meta-deletion-code" value={draft} maxLength={16} autoComplete="off" onChange={(event) => setDraft(event.target.value)} />
        </div>
        <Button type="submit" disabled={draft.trim() === ''}>
          {t('marketingMeta.deletion.check')}
        </Button>
      </form>

      <div role="status" data-testid="meta-data-deletion-status">
        {request.data
          ? request.data.status === 'completed' && request.data.completedAt
            ? t('marketingMeta.deletion.completed', { date: formatLegalDate(request.data.completedAt, language) })
            : t('marketingMeta.deletion.received', { date: formatLegalDate(request.data.requestedAt, language) })
          : notFound
            ? t('marketingMeta.deletion.notFound')
            : request.isError
              ? t('marketingMeta.deletion.error')
              : null}
      </div>

      <p className="text-sm">
        <Link to={LEGAL_DOCUMENT_PATHS.privacy} className="underline hover:text-[var(--cz-public-primary-text)]">
          {t('marketingMeta.deletion.privacy')}
        </Link>
      </p>
    </main>
  );
}
