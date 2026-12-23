import { useId, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { SettingsCard } from '@/components/shared/settings-card';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useWorkspace } from '@/hooks/use-workspace';
import { getHttpStatus, getProblemCode, getProblemMessage } from '@/lib/api-errors';
import { useProperties } from '@/queries/use-properties';
import { useDeletePropertyGroup, usePropertyGroups, useSavePlannerIdentities, useSavePropertyGroup } from '@/queries/use-property-sheet';
import type { Property } from '@/types';
import type { PropertyGroup } from '@/types/property-sheet.types';
import { SettingsTable } from '../components/settings-table';
import { SHORT_CODE_PATTERN, normalizeShortCode, propertySheetPath } from '../property-sheet/property-sheet-model';
import { SheetSaveBar } from '../property-sheet/sheet-save-bar';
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
    <div className="space-y-4" data-testid="settings-property-groups">
      <SettingsCard title={t('settingsCenter.groups.title')}>
        {groups.isPending ? (
          <p role="status" className="text-sm text-muted-foreground">{t('settingsCenter.groups.loading')}</p>
        ) : groups.isError ? (
          <Alert variant="danger" data-testid="property-groups-error"
            action={<Button variant="outline" size="sm" onClick={() => void groups.refetch()}>{t('settingsCenter.groups.retry')}</Button>}>
            {t('settingsCenter.groups.loadError')}
          </Alert>
        ) : (
          <>
            {sorted.length === 0 && !creating ? (
              <p className="text-sm text-muted-foreground" data-testid="property-groups-empty">{t('settingsCenter.groups.empty')}</p>
            ) : (
              <ul className="divide-y">
                {sorted.map((group) => (
                  <GroupRow key={group.id} group={group} properties={list.filter((property) => property.groupId === group.id)} canWrite={canWrite} />
                ))}
              </ul>
            )}
            {creating && <GroupForm onDone={() => setCreating(false)} />}
          </>
        )}
        {canWrite && !creating && (
          <Button variant="outline" onClick={() => setCreating(true)} data-testid="property-groups-new">
            <Plus aria-hidden="true" className="size-4" />
            {t('settingsCenter.groups.new')}
          </Button>
        )}
      </SettingsCard>

      {properties.isPending ? (
        <p role="status" className="text-sm text-muted-foreground">{t('settingsCenter.groups.loading')}</p>
      ) : properties.isError ? (
        <Alert variant="danger" action={<Button variant="outline" size="sm" onClick={() => void properties.refetch()}>{t('settingsCenter.groups.retry')}</Button>}>
          {t('settingsCenter.cleaning.loadError')}
        </Alert>
      ) : (
        <PropertyCodes properties={list} groups={sorted} canWrite={canWrite} />
      )}
    </div>
  );
}

function PropertyCodes({ properties, groups, canWrite }: { properties: Property[]; groups: PropertyGroup[]; canWrite: boolean }) {
  const { t } = useTranslation();
  const errorText = useGroupError();
  const save = useSavePlannerIdentities();
  const [draft, setDraft] = useState<Record<string, { shortCode?: string; groupId?: string }>>({});
  const codeOf = (property: Property) => draft[property.id]?.shortCode ?? property.shortCode ?? '';
  const groupOf = (property: Property) => draft[property.id]?.groupId ?? property.groupId ?? '';
  const changed = properties.filter((property) => codeOf(property) !== (property.shortCode ?? '') || groupOf(property) !== (property.groupId ?? ''));
  const errorOf = (property: Property) => {
    const code = codeOf(property);
    if (code === '') return undefined;
    if (!SHORT_CODE_PATTERN.test(code)) return t('settingsCenter.groups.errors.code');
    return properties.some((other) => other.id !== property.id && codeOf(other) === code) ? t('settingsCenter.groups.errors.codeTaken', { code }) : undefined;
  };
  const edit = (id: string, patch: { shortCode?: string; groupId?: string }) => setDraft((current) => ({ ...current, [id]: { ...current[id], ...patch } }));
  const submit = () => save.mutate(changed.map((property) => ({
    id: property.id,
    body: { shortCode: codeOf(property) || null, plannerName: property.plannerName ?? null, groupId: groupOf(property) || null },
  })));

  return (
    <>
      <SettingsCard title={t('settingsCenter.groups.codesTitle')} description={t('settingsCenter.groups.codesHint')}>
        {properties.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('settingsCenter.groups.noProperties')}</p>
        ) : (
          <SettingsTable
            label={t('settingsCenter.groups.codesTitle')}
            testId="property-codes"
            rows={properties}
            rowKey={(property) => property.id}
            columns={[
              { id: 'property', label: t('settingsCenter.cleaning.columns.property'), render: (property) => <Link to={propertySheetPath(property.id)} className="hover:underline">{property.name}</Link> },
              {
                id: 'code',
                label: t('settingsCenter.groups.code'),
                render: (property) => {
                  const error = errorOf(property);
                  return (
                    <span className="grid gap-1">
                      <Input value={codeOf(property)} maxLength={4} disabled={!canWrite} className="w-28 font-mono uppercase"
                        aria-label={t('settingsCenter.groups.codeAria', { name: property.name })} aria-invalid={error ? true : undefined}
                        aria-describedby={error ? `code-error-${property.id}` : undefined}
                        onChange={(event) => edit(property.id, { shortCode: normalizeShortCode(event.target.value) })} data-testid={`property-code-${property.id}`} />
                      {error && <span id={`code-error-${property.id}`} className="text-xs text-destructive">{error}</span>}
                    </span>
                  );
                },
              },
              {
                id: 'group',
                label: t('settingsCenter.groups.group'),
                render: (property) => (
                  <Select value={groupOf(property)} disabled={!canWrite} wrapperClassName="max-w-64" aria-label={t('settingsCenter.groups.groupAria', { name: property.name })}
                    onChange={(event) => edit(property.id, { groupId: event.target.value })} data-testid={`property-group-of-${property.id}`}>
                    <option value="">{t('settingsCenter.groups.noGroup')}</option>
                    {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
                  </Select>
                ),
              },
            ]}
          />
        )}
      </SettingsCard>
      {canWrite && properties.length > 0 && (
        <SheetSaveBar
          changes={changed.map((property) => property.name)}
          saving={save.isPending}
          saveBlocked={changed.some((property) => errorOf(property))}
          onCancel={() => setDraft({})}
          onSave={submit}
          error={save.isError ? errorText(save.error) : null}
        />
      )}
    </>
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
