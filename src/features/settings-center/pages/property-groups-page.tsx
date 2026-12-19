import { useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useWorkspace } from '@/hooks/use-workspace';
import { getHttpStatus, getProblemCode, getProblemMessage } from '@/lib/api-errors';
import { useProperties } from '@/queries/use-properties';
import { useDeletePropertyGroup, usePropertyGroups, useSavePropertyGroup } from '@/queries/use-property-sheet';
import type { Property } from '@/types';
import type { PropertyGroup } from '@/types/property-sheet.types';
import { propertySheetPath } from '../property-sheet/property-sheet-model';
import { isAxiosError } from 'axios';

const DEFAULT_COLOR = '#2F6F73';
const NAME_MAX = 60;

const GROUP_ERRORS: Record<string, string> = {
  property_group_name_taken: 'settingsCenter.groups.errors.nameTaken',
  property_group_invalid: 'settingsCenter.groups.errors.invalid',
  property_group_not_found: 'settingsCenter.groups.errors.notFound',
};

function useGroupError() {
  const { t } = useTranslation();
  return (error: unknown) => {
    const code = isAxiosError(error) ? getProblemCode(error.response?.data) : undefined;
    if (code && GROUP_ERRORS[code]) return t(GROUP_ERRORS[code]);
    if (getHttpStatus(error) === 403) return t('settingsCenter.groups.errors.forbidden');
    return getProblemMessage(error, t) ?? t('settingsCenter.groups.errors.save');
  };
}

export function PropertyGroupsPage() {
  const { t } = useTranslation();
  const { hasPermission } = useWorkspace();
  const canWrite = hasPermission('short-rent', 'property.write');
  const groups = usePropertyGroups();
  const properties = useProperties({ mode: 'short' });
  const [creating, setCreating] = useState(false);
  const list = Array.isArray(properties.data) ? properties.data : [];
  const sorted = [...(groups.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));

  return (
    <div className="space-y-6" data-testid="settings-property-groups">
      <PageHeader title={t('settingsCenter.pages.properties_groups.title')} description={t('settingsCenter.groups.description')} />

      <section aria-labelledby="property-groups-title" className="rounded-xl border bg-card">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
          <div>
            <h2 id="property-groups-title" className="text-base font-semibold">{t('settingsCenter.groups.title')}</h2>
            <p className="text-sm text-muted-foreground">{t('settingsCenter.groups.hint')}</p>
          </div>
          {canWrite && !creating && (
            <Button variant="outline" onClick={() => setCreating(true)} data-testid="property-groups-new">
              <Plus aria-hidden="true" className="size-4" />
              {t('settingsCenter.groups.new')}
            </Button>
          )}
        </header>
        <div className="space-y-3 px-5 py-4">
          {groups.isPending ? (
            <p role="status" className="text-sm text-muted-foreground">{t('settingsCenter.groups.loading')}</p>
          ) : groups.isError ? (
            <Alert variant="danger" data-testid="property-groups-error"
              action={<Button variant="outline" size="sm" onClick={() => void groups.refetch()}>{t('settingsCenter.groups.retry')}</Button>}>
              {t('settingsCenter.groups.loadError')}
            </Alert>
          ) : (
            <>
              {creating && <GroupForm onDone={() => setCreating(false)} />}
              {sorted.length === 0 && !creating ? (
                <p className="text-sm text-muted-foreground" data-testid="property-groups-empty">{t('settingsCenter.groups.empty')}</p>
              ) : (
                <ul className="divide-y">
                  {sorted.map((group) => (
                    <GroupRow key={group.id} group={group} properties={list.filter((property) => property.groupId === group.id)} canWrite={canWrite} />
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </section>

      <section aria-labelledby="property-codes-title" className="rounded-xl border bg-card">
        <header className="border-b px-5 py-4">
          <h2 id="property-codes-title" className="text-base font-semibold">{t('settingsCenter.groups.codesTitle')}</h2>
          <p className="text-sm text-muted-foreground">{t('settingsCenter.groups.codesHint')}</p>
        </header>
        <div className="px-5 py-4">
          {properties.isPending ? (
            <p role="status" className="text-sm text-muted-foreground">{t('settingsCenter.groups.loading')}</p>
          ) : list.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('settingsCenter.groups.noProperties')}</p>
          ) : (
            <ul className="divide-y" data-testid="property-codes">
              {list.map((property) => (
                <li key={property.id} className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0 truncate font-medium">{property.name}</span>
                  <span className="flex shrink-0 items-center gap-3">
                    {property.shortCode
                      ? <span className="rounded-md border px-2 py-0.5 font-mono text-xs font-semibold">{property.shortCode}</span>
                      : <span className="text-muted-foreground">{t('settingsCenter.groups.noCode')}</span>}
                    <Link to={propertySheetPath(property.id)} className="inline-flex min-h-11 items-center font-medium text-primary-text hover:underline"
                      aria-label={t('settingsCenter.groups.configureAria', { name: property.name })}>
                      {t('settingsCenter.configure')}
                    </Link>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

function GroupRow({ group, properties, canWrite }: { group: PropertyGroup; properties: Property[]; canWrite: boolean }) {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const remove = useDeletePropertyGroup();
  const errorText = useGroupError();
  const codes = properties.map((property) => property.shortCode).filter(Boolean).join(', ');

  if (editing) return <li className="py-3"><GroupForm group={group} onDone={() => setEditing(false)} /></li>;
  return (
    <li className="space-y-2 py-3" data-testid={`property-group-${group.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="size-3 shrink-0 rounded-full" style={{ backgroundColor: group.color }} />
          <div className="min-w-0">
            <p className="truncate font-medium">{group.name}</p>
            <p className="text-sm text-muted-foreground">
              {t('settingsCenter.groups.count', { count: group.propertyCount })}{codes ? ` · ${codes}` : ''}
            </p>
          </div>
        </div>
        {canWrite && (
          <div className="flex gap-2">
            {confirming ? (
              <>
                <Button variant="destructive" size="sm" onClick={() => remove.mutate(group.id)} loading={remove.isPending} data-testid={`property-group-${group.id}-confirm`}>
                  {t('settingsCenter.groups.confirmDelete')}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>{t('common.cancel')}</Button>
              </>
            ) : (
              <>
                <Button variant="outline" size="sm" onClick={() => setEditing(true)}>{t('settingsCenter.groups.edit')}</Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirming(true)} data-testid={`property-group-${group.id}-delete`}>
                  {t('settingsCenter.groups.delete')}
                </Button>
              </>
            )}
          </div>
        )}
      </div>
      {confirming && <p className="text-sm text-muted-foreground">{t('settingsCenter.groups.deleteHint')}</p>}
      {remove.isError && <Alert variant="danger">{errorText(remove.error)}</Alert>}
    </li>
  );
}

function GroupForm({ group, onDone }: { group?: PropertyGroup; onDone: () => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState(group?.name ?? '');
  const [color, setColor] = useState(group?.color ?? DEFAULT_COLOR);
  const [submitted, setSubmitted] = useState(false);
  const save = useSavePropertyGroup();
  const errorText = useGroupError();
  const missing = submitted && !name.trim();
  const nameId = useId();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!name.trim()) return;
    save.mutate({ id: group?.id, body: { name: name.trim(), color } }, { onSuccess: onDone });
  };

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-lg border bg-muted/30 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end" data-testid="property-group-form" noValidate>
      <div className="grid gap-1">
        <label htmlFor={nameId} className="text-sm font-medium">{t('settingsCenter.groups.name')}</label>
        <Input id={nameId} value={name} maxLength={NAME_MAX} onChange={(event) => setName(event.target.value)} aria-invalid={missing || undefined}
          aria-describedby={missing ? `${nameId}-error` : undefined} placeholder={t('settingsCenter.groups.namePlaceholder')} autoFocus />
        {missing && <span id={`${nameId}-error`} className="text-sm text-destructive">{t('settingsCenter.groups.errors.nameRequired')}</span>}
      </div>
      <label className="grid gap-1 text-sm font-medium">
        {t('settingsCenter.groups.color')}
        <input type="color" value={color} onChange={(event) => setColor(event.target.value.toUpperCase())}
          className="h-11 w-16 cursor-pointer rounded-md border bg-background p-1" />
      </label>
      {save.isError && <Alert variant="danger" className="sm:col-span-2">{errorText(save.error)}</Alert>}
      <div className="flex gap-2 sm:col-span-2">
        <Button type="submit" loading={save.isPending}>{t('settingsCenter.groups.save')}</Button>
        <Button type="button" variant="ghost" onClick={onDone}>{t('common.cancel')}</Button>
      </div>
    </form>
  );
}
