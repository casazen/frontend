import { useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { AlertTriangle, Copy, KeyRound, Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { ErrorState } from '@/components/shared/error-state';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { SETTINGS_ROOT } from '@/config/unified-navigation';
import { AGENTS_SETTINGS_PATH } from '@/features/agents/agents-paths';
import { useAgentsOn } from '@/features/agents/use-agents-on';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { useWorkspace } from '@/hooks/use-workspace';
import { getProblemCode } from '@/lib/api-errors';
import { formatDate } from '@/lib/utils';
import { useAccessPlaceholders, useDeleteAccessField, usePropertyAccessFields, useSaveAccessField } from '@/queries/use-property-sheet';
import type { Property } from '@/types';
import type { AccessFieldType, AccessFieldVisibility, PropertyAccessField, PropertyAccessFieldInput } from '@/types/property-sheet.types';
import { findCodeCandidate, keyFromLabel } from './access-fields-model';
import { SheetEditorSection } from './sheet-editor-section';

const TYPES: AccessFieldType[] = ['Secret', 'Text', 'Link', 'Number'];
const VISIBILITIES: AccessFieldVisibility[] = ['Internal', 'VerifiedGuest', 'Public'];
const KEY_PATTERN = /^[a-z0-9_]{2,40}$/;
const DOOR_CODE_KEY = 'codice_portone';

export function SheetAccessSection({ property }: { property: Property }) {
  const { flags } = useFeatureFlags();
  if (!flags.propertyAccessFields) {
    return <SheetEditorSection property={property} section="access" state={{ status: null, count: null, missing: [] }} />;
  }
  return <AccessFields property={property} />;
}

type Editing = { field?: PropertyAccessField; preset?: Partial<PropertyAccessFieldInput> } | null;

function AccessFields({ property }: { property: Property }) {
  const { t } = useTranslation();
  const fields = usePropertyAccessFields(property.id);
  const { hasPermission } = useWorkspace();
  const canWrite = hasPermission('short-rent', 'property.write');
  const [editing, setEditing] = useState<Editing>(null);
  const [moving, setMoving] = useState<PropertyAccessField | null>(null);
  const [deleting, setDeleting] = useState<PropertyAccessField | null>(null);
  const remove = useDeleteAccessField(property.id);

  if (fields.isLoading) return <Skeleton className="h-64 w-full" />;
  if (fields.isError || !fields.data) return <ErrorState title={t('propertySheet.loadError')} error={fields.error} onRetry={() => void fields.refetch()} />;
  const list = fields.data;

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem] xl:items-start" data-testid="sheet-access">
      <section className="min-w-0 rounded-xl border bg-card">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b p-4">
          <div>
            <h2 className="text-base font-semibold">{t('propertySheet.access.title')}</h2>
            <p className="text-sm text-muted-foreground">{t('propertySheet.access.subtitle')}</p>
          </div>
          {canWrite && (
            <Button type="button" variant="outline" onClick={() => setEditing({})} data-testid="access-add">
              <Plus aria-hidden="true" className="size-4" />
              {t('propertySheet.access.add')}
            </Button>
          )}
        </header>
        {list.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">{t('propertySheet.access.empty')}</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="sr-only md:not-sr-only">
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th scope="col" className="px-4 py-2 font-medium">{t('propertySheet.access.columns.field')}</th>
                <th scope="col" className="px-2 py-2 font-medium">{t('propertySheet.access.columns.type')}</th>
                <th scope="col" className="px-2 py-2 font-medium">{t('propertySheet.access.columns.value')}</th>
                <th scope="col" className="px-2 py-2 font-medium">{t('propertySheet.access.columns.visibility')}</th>
                <th scope="col" className="px-2 py-2 font-medium">{t('propertySheet.access.columns.languages')}</th>
                <th scope="col" className="px-4 py-2 text-right font-medium">{t('propertySheet.access.columns.actions')}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((field) => (
                <AccessRow
                  key={field.id}
                  field={field}
                  canWrite={canWrite}
                  onEdit={() => setEditing({ field })}
                  onDelete={() => setDeleting(field)}
                  onMove={() => setMoving(field)}
                />
              ))}
            </tbody>
          </table>
        )}
      </section>

      <aside className="space-y-4">
        <WhoSeesWhat />
        <Placeholders propertyId={property.id} />
        <GuestPreview fields={list} />
      </aside>

      {editing && <AccessFieldDialog propertyId={property.id} editing={editing} fields={list} onClose={() => setEditing(null)} />}
      {moving && <MoveCodeDialog propertyId={property.id} field={moving} fields={list} onClose={() => setMoving(null)} />}
      <ConfirmationDialog
        open={deleting !== null}
        onOpenChange={(open) => { if (!open) setDeleting(null); }}
        title={t('propertySheet.access.deleteTitle', { label: deleting?.label ?? '' })}
        description={t('propertySheet.access.deleteDescription')}
        confirmLabel={t('propertySheet.access.delete')}
        variant="destructive"
        isLoading={remove.isPending}
        onConfirm={async () => {
          if (deleting) await remove.mutateAsync(deleting.id);
        }}
      />
    </div>
  );
}

function AccessRow({ field, canWrite, onEdit, onDelete, onMove }: {
  field: PropertyAccessField;
  canWrite: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onMove: () => void;
}) {
  const { t } = useTranslation();
  const looksLikeCode = field.warnings.includes('public_looks_like_code');
  return (
    <tr className="border-b align-top last:border-b-0 max-md:grid max-md:grid-cols-2 max-md:gap-x-3 max-md:gap-y-1 max-md:p-4" data-testid={`access-row-${field.key}`}>
      <th scope="row" className="px-4 py-3 text-left font-medium max-md:col-span-2 max-md:p-0">{field.label}</th>
      <td className="px-2 py-3 text-muted-foreground max-md:p-0">{t(`propertySheet.access.types.${field.type}`)}</td>
      <td className="min-w-0 px-2 py-3 max-md:col-span-2 max-md:p-0">
        {field.type === 'Secret' ? (
          <span className="inline-flex flex-wrap items-center gap-1 text-muted-foreground">
            <Lock aria-hidden="true" className="size-3.5" />
            {field.secretSet && field.secretSetAt
              ? t('propertySheet.access.secretSetAt', { date: formatDate(field.secretSetAt) })
              : t('propertySheet.access.secretNotSet')}
            {canWrite && (
              <Button type="button" variant="link" className="h-auto p-0" onClick={onEdit}>
                {field.secretSet ? t('propertySheet.access.replace') : t('propertySheet.access.set')}
              </Button>
            )}
          </span>
        ) : (
          <span className="break-words">{field.value}</span>
        )}
        {looksLikeCode && (
          <div className="mt-2 rounded-md border border-warning-border bg-warning-soft p-2 text-xs text-warning-foreground" role="note">
            <p className="flex items-start gap-1">
              <AlertTriangle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
              {t('propertySheet.access.looksLikeCode')}
            </p>
            {canWrite && (
              <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={onMove} data-testid={`access-move-${field.key}`}>
                {t('propertySheet.access.moveToDoorCode')}
              </Button>
            )}
          </div>
        )}
      </td>
      <td className="px-2 py-3 max-md:p-0">{t(`propertySheet.access.visibility.${field.visibility}`)}</td>
      <td className="px-2 py-3 text-muted-foreground max-md:p-0">
        {field.translations.length === 0
          ? <span aria-label={t('propertySheet.access.noTranslations')}>—</span>
          : field.translations.map((item) => (
              <span key={item.language} className="mr-1 inline-block">
                {item.language.toUpperCase()}
                {item.status === 'ToReview' || item.status === 'Missing' ? ` ${t(`propertySheet.access.translation.${item.status}`)}` : ''}
              </span>
            ))}
      </td>
      <td className="px-4 py-3 text-right max-md:col-span-2 max-md:p-0 max-md:text-left">
        {canWrite && (
          <span className="inline-flex gap-1">
            {field.type !== 'Secret' && (
              <Button type="button" size="icon" variant="ghost" onClick={onEdit} aria-label={t('propertySheet.access.editLabel', { label: field.label })}>
                <Pencil aria-hidden="true" className="size-4" />
              </Button>
            )}
            <Button type="button" size="icon" variant="ghost" onClick={onDelete} aria-label={t('propertySheet.access.deleteLabel', { label: field.label })}>
              <Trash2 aria-hidden="true" className="size-4" />
            </Button>
          </span>
        )}
      </td>
    </tr>
  );
}

function errorMessageKey(error: unknown): string {
  const code = isAxiosError(error) ? getProblemCode(error.response?.data) : undefined;
  if (code === 'access_field_key_taken') return 'propertySheet.access.errors.keyTaken';
  if (code === 'access_field_secret_not_private') return 'propertySheet.access.errors.secretNotPrivate';
  if (code === 'access_field_invalid') return 'propertySheet.access.errors.invalid';
  return 'propertySheet.access.errors.generic';
}

function AccessFieldDialog({ propertyId, editing, fields, onClose }: {
  propertyId: string;
  editing: NonNullable<Editing>;
  fields: PropertyAccessField[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const save = useSaveAccessField(propertyId);
  const existing = editing.field;
  const [label, setLabel] = useState(existing?.label ?? editing.preset?.label ?? '');
  const [key, setKey] = useState(existing?.key ?? editing.preset?.key ?? '');
  const [type, setType] = useState<AccessFieldType>(existing?.type ?? editing.preset?.type ?? 'Text');
  const [visibility, setVisibility] = useState<AccessFieldVisibility>(existing?.visibility ?? editing.preset?.visibility ?? 'VerifiedGuest');
  const [value, setValue] = useState(existing?.type === 'Secret' ? '' : (existing?.value ?? ''));
  const [error, setError] = useState<string | null>(null);
  const secret = type === 'Secret';
  const effectiveKey = key || keyFromLabel(label);
  const keyInvalid = effectiveKey !== '' && !KEY_PATTERN.test(effectiveKey);
  const keyTaken = fields.some((field) => field.key === effectiveKey && field.id !== existing?.id);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!label.trim() || keyInvalid || keyTaken) return;
    if (secret && visibility === 'Public') {
      setError(t('propertySheet.access.errors.secretNotPrivate'));
      return;
    }
    try {
      await save.mutateAsync({
        id: existing?.id,
        // A secret left empty while editing keeps the saved one: the API never sends it back, so it cannot be re-sent.
        body: { key: effectiveKey, label: label.trim(), type, visibility, value: secret && value === '' ? null : value, sortOrder: existing?.sortOrder },
      });
      toast.success(t('propertySheet.access.saved'));
      onClose();
    } catch (failure) {
      setError(t(errorMessageKey(failure)));
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{existing ? (secret ? t('propertySheet.access.replaceTitle', { label: existing.label }) : t('propertySheet.access.editTitle')) : t('propertySheet.access.addTitle')}</DialogTitle>
            <DialogDescription>{secret ? t('propertySheet.access.secretHelp') : t('propertySheet.access.fieldHelp')}</DialogDescription>
          </DialogHeader>
          {!(existing && secret) && (
            <>
              <Field label={t('propertySheet.access.columns.field')}>
                <Input value={label} onChange={(event) => setLabel(event.target.value)} required maxLength={80} />
              </Field>
              <Field
                label={t('propertySheet.access.key')}
                hint={t('propertySheet.access.keyHint', { placeholder: `{{${effectiveKey || 'chiave'}}}` })}
                error={keyInvalid ? t('propertySheet.access.errors.keyFormat') : keyTaken ? t('propertySheet.access.errors.keyTaken') : undefined}
                optional
              >
                <Input value={key} onChange={(event) => setKey(event.target.value)} placeholder={keyFromLabel(label)} disabled={Boolean(existing)} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t('propertySheet.access.columns.type')}>
                  <Select value={type} onChange={(event) => setType(event.target.value as AccessFieldType)} disabled={Boolean(existing)}>
                    {TYPES.map((item) => <option key={item} value={item}>{t(`propertySheet.access.types.${item}`)}</option>)}
                  </Select>
                </Field>
                <Field label={t('propertySheet.access.columns.visibility')}>
                  <Select value={visibility} onChange={(event) => setVisibility(event.target.value as AccessFieldVisibility)}>
                    {VISIBILITIES.map((item) => (
                      <option key={item} value={item} disabled={secret && item === 'Public'}>{t(`propertySheet.access.visibility.${item}`)}</option>
                    ))}
                  </Select>
                </Field>
              </div>
            </>
          )}
          <Field label={secret ? t('propertySheet.access.newSecret') : t('propertySheet.access.columns.value')}>
            <Input
              value={value}
              onChange={(event) => setValue(event.target.value)}
              type={secret ? 'password' : type === 'Link' ? 'url' : 'text'}
              inputMode={type === 'Number' ? 'numeric' : undefined}
              autoComplete={secret ? 'new-password' : 'off'}
              required={Boolean(existing && secret)}
            />
          </Field>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>{t('shared.cancel')}</Button>
            <Button type="submit" disabled={save.isPending || !label.trim() || keyInvalid || keyTaken}>{t('propertySheet.access.save')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Moves what looks like a code out of a public text: the code becomes the secret door code, the text keeps its placeholder. */
function MoveCodeDialog({ propertyId, field, fields, onClose }: { propertyId: string; field: PropertyAccessField; fields: PropertyAccessField[]; onClose: () => void }) {
  const { t } = useTranslation();
  const save = useSaveAccessField(propertyId);
  const candidate = findCodeCandidate(field.value);
  const target = fields.find((item) => item.key === DOOR_CODE_KEY && item.type === 'Secret');
  const [error, setError] = useState<string | null>(null);

  const confirm = async () => {
    if (!candidate || !field.value) return;
    try {
      await save.mutateAsync({
        id: target?.id,
        body: { key: DOOR_CODE_KEY, label: target?.label ?? t('propertySheet.access.doorCode'), type: 'Secret', visibility: 'VerifiedGuest', value: candidate, sortOrder: target?.sortOrder },
      });
      await save.mutateAsync({
        id: field.id,
        body: { key: field.key, label: field.label, type: field.type, visibility: field.visibility, value: field.value.replace(candidate, `{{${DOOR_CODE_KEY}}}`), sortOrder: field.sortOrder },
      });
      toast.success(t('propertySheet.access.moved'));
      onClose();
    } catch (failure) {
      setError(t(errorMessageKey(failure)));
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('propertySheet.access.moveTitle')}</DialogTitle>
          <DialogDescription>
            {candidate ? t('propertySheet.access.moveDescription', { field: field.label }) : t('propertySheet.access.moveNoCandidate')}
          </DialogDescription>
        </DialogHeader>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose}>{t('shared.cancel')}</Button>
          <Button type="button" onClick={() => void confirm()} disabled={!candidate || save.isPending}>{t('propertySheet.access.moveConfirm')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function WhoSeesWhat() {
  const { t } = useTranslation();
  return (
    <section className="rounded-xl border bg-card p-4 text-sm">
      <h3 className="font-semibold">{t('propertySheet.access.who.title')}</h3>
      <dl className="mt-2 space-y-2">
        {VISIBILITIES.map((item) => (
          <div key={item}>
            <dt className="font-medium">{t(`propertySheet.access.visibility.${item}`)}</dt>
            <dd className="text-muted-foreground">{t(`propertySheet.access.who.${item}`)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 flex gap-1 text-muted-foreground">
        <KeyRound aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
        {t('propertySheet.access.who.secrets')}
      </p>
    </section>
  );
}

function Placeholders({ propertyId }: { propertyId: string }) {
  const { t } = useTranslation();
  const placeholders = useAccessPlaceholders(propertyId);
  const agents = useAgentsOn().on;
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('propertySheet.access.copied', { placeholder: text }));
    } catch {
      toast.error(t('propertySheet.access.copyFailed'));
    }
  };
  return (
    <section className="rounded-xl border bg-card p-4 text-sm">
      <h3 className="font-semibold">{t('propertySheet.access.placeholders.title')}</h3>
      {placeholders.data && placeholders.data.length > 0 ? (
        <ul className="mt-2 space-y-1">
          {placeholders.data.map((item) => (
            <li key={item.placeholder} className="flex items-start justify-between gap-2">
              <span className="min-w-0">
                <code className="rounded bg-muted px-1 text-xs">{item.placeholder}</code> {item.label}
                {item.secret && <span className="block text-xs text-muted-foreground">{t('propertySheet.access.placeholders.secret')}</span>}
              </span>
              <Button type="button" size="icon" variant="ghost" className="size-8 shrink-0" onClick={() => void copy(item.placeholder)} aria-label={t('propertySheet.access.placeholders.copy', { placeholder: item.placeholder })}>
                <Copy aria-hidden="true" className="size-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-muted-foreground">{t('propertySheet.access.placeholders.empty')}</p>
      )}
      <Link className="mt-3 inline-block font-medium text-primary-text underline-offset-4 hover:underline" to={agents ? AGENTS_SETTINGS_PATH : `${SETTINGS_ROOT}/operations/routines`}>
        {t(agents ? 'agents.places.editInAgents' : 'propertySheet.access.placeholders.configure')}
      </Link>
    </section>
  );
}

function GuestPreview({ fields }: { fields: PropertyAccessField[] }) {
  const { t } = useTranslation();
  const guarded = fields.filter((field) => field.visibility === 'VerifiedGuest');
  const open = fields.filter((field) => field.visibility === 'Public');
  return (
    <section className="rounded-xl border bg-card p-4 text-sm" aria-labelledby="access-preview-title">
      <h3 id="access-preview-title" className="font-semibold">{t('propertySheet.access.preview.title')}</h3>
      <PreviewMoment title={t('propertySheet.access.preview.before')}>
        {guarded.map((field) => (
          <li key={field.id}><span className="font-medium">{field.label}</span> <span className="text-muted-foreground">{t('propertySheet.access.preview.afterVerification')}</span></li>
        ))}
      </PreviewMoment>
      <PreviewMoment title={t('propertySheet.access.preview.during')}>
        {guarded.map((field) => (
          <li key={field.id}>
            <span className="font-medium">{field.label}</span>{' '}
            <span className="text-muted-foreground">{field.type === 'Secret' ? t('propertySheet.access.preview.showCode') : field.value}</span>
          </li>
        ))}
      </PreviewMoment>
      <PreviewMoment title={t('propertySheet.access.preview.always')}>
        {open.map((field) => (
          <li key={field.id}><span className="font-medium">{field.label}</span> <span className="text-muted-foreground">{field.value}</span></li>
        ))}
      </PreviewMoment>
    </section>
  );
}

function PreviewMoment({ title, children }: { title: string; children: ReactNode[] }) {
  const { t } = useTranslation();
  return (
    <div className="mt-3">
      <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h4>
      {children.length > 0 ? <ul className="mt-1 space-y-1">{children}</ul> : <p className="mt-1 text-muted-foreground">{t('propertySheet.access.preview.nothing')}</p>}
    </div>
  );
}
