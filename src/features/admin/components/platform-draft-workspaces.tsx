import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Building2, ChevronRight } from 'lucide-react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { useDebouncedValue } from '@/hooks/use-debounced-value';
import { useAdminWorkspaces } from '@/queries/use-admin-orgs';

export function DraftWorkspaces({ onSelect }: { onSelect: (id: string) => void }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const search = useDebouncedValue(query.trim(), 250);
  const results = useAdminWorkspaces({ search: search || undefined, page: 1, pageSize: 8 });

  return (
    <div className="space-y-4">
      <Field label={t('admin.draft.chooseWorkspace')}>
        <Input type="search" autoComplete="off" maxLength={255} placeholder={t('admin.workspaces.search')}
          value={query} onChange={(event) => setQuery(event.target.value)} />
      </Field>
      {results.isLoading || search !== query.trim() ? <Spinner /> : results.isError ? (
        <Alert variant="danger" action={<Button variant="outline" onClick={() => void results.refetch()}>{t('admin.draft.retry')}</Button>}>
          {t('admin.workspaces.loadError')}
        </Alert>
      ) : results.data?.items.length ? (
        <>
          <ul className="divide-y rounded-xl border bg-card">
            {results.data.items.map((row) => (
              <li key={row.id}>
                <button type="button" className="flex min-h-11 w-full items-center gap-3 rounded-xl px-4 py-3 text-left hover:bg-muted focus-visible:outline-ring"
                  onClick={() => onSelect(row.id)}>
                  <Building2 aria-hidden="true" className="size-5 shrink-0 text-foreground/70" />
                  <span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">
                    <span className="block font-semibold">{row.name}</span>
                    <span className="text-foreground/70">{row.slug}{row.contactEmail && ` · ${row.contactEmail}`}</span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0" />
                </button>
              </li>
            ))}
          </ul>
          {results.data.totalCount > results.data.items.length && <p role="status" className="text-sm text-foreground/70">{t('admin.draft.refine')}</p>}
        </>
      ) : <p role="status">{t('admin.workspaces.empty')}</p>}
    </div>
  );
}
