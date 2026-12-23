import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { isAxiosError } from 'axios';
import { Archive, ArchiveRestore, Copy, MoreHorizontal } from 'lucide-react';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useSeePlanPath } from '@/features/settings-center/use-see-plan-path';
import { getProblemCode, getProblemMessage } from '@/lib/api-errors';
import { isPlanLimitError } from '@/lib/entitlement-error';
import { useArchiveProperty, useDuplicateProperty } from '@/queries/use-properties';
import type { Property } from '@/types';
import { propertySheetPath } from './property-sheet-model';

const NAME_MAX = 100;
const UNIT_MAX = 30;
const DUPLICATE_ADDRESS = 'duplicate_property_address';
const ARCHIVE_REFUSALS: Record<string, string> = {
  property_archive_has_upcoming_bookings: 'propertySheet.archive.errors.upcomingBookings',
  property_archive_has_active_leases: 'propertySheet.archive.errors.activeLeases',
};

type Dialogs = 'duplicate' | 'archive' | null;

/** The «…» of the sheet: Duplica, and Archivia or Ripristina. Esporta and the preview of the listing wait for their API. */
export function PropertySheetActions({ property }: { property: Property }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState<Dialogs>(null);
  const archived = Boolean(property.archivedAt);
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="outline" size="sm" className="min-h-11 min-w-11" aria-label={t('propertySheet.actions.more')} data-testid="property-sheet-more">
            <MoreHorizontal aria-hidden="true" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setOpen('duplicate')} data-testid="property-sheet-duplicate">
            <Copy aria-hidden="true" />{t('propertySheet.actions.duplicate')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setOpen('archive')} data-testid={archived ? 'property-sheet-unarchive' : 'property-sheet-archive'}>
            {archived ? <ArchiveRestore aria-hidden="true" /> : <Archive aria-hidden="true" />}
            {t(archived ? 'propertySheet.actions.unarchive' : 'propertySheet.actions.archive')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {open === 'duplicate' && <DuplicatePropertyDialog property={property} onClose={() => setOpen(null)} />}
      <ArchivePropertyDialog property={property} open={open === 'archive'} onClose={() => setOpen(null)} />
    </>
  );
}

export function DuplicatePropertyDialog({ property, onClose }: { property: Property; onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const planPath = useSeePlanPath();
  const duplicate = useDuplicateProperty();
  const [name, setName] = useState(() => t('propertySheet.duplicate.defaultName', { name: property.name.trim() }).slice(0, NAME_MAX));
  const [unit, setUnit] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [unitRefused, setUnitRefused] = useState(false);
  const [planLimit, setPlanLimit] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const sameUnit = unit.trim().toLowerCase() === (property.unit ?? '').trim().toLowerCase();
  const sameName = name.trim().toLowerCase() === property.name.trim().toLowerCase();
  const nameError = !submitted
    ? undefined
    : !name.trim()
      ? t('propertySheet.duplicate.errors.nameRequired')
      : sameName
        ? t('propertySheet.duplicate.errors.sameName', { name: property.name })
        : undefined;
  const unitError = unitRefused || (submitted && sameUnit) ? t('propertySheet.duplicate.errors.sameAddress') : undefined;

  const confirm = async () => {
    setSubmitted(true);
    setUnitRefused(false);
    setPlanLimit(false);
    setFailure(null);
    if (!name.trim() || sameName || sameUnit) return;
    try {
      const created = await duplicate.mutateAsync({ id: property.id, data: { name: name.trim(), unit: unit.trim() || null } });
      onClose();
      navigate(propertySheetPath(created.id));
    } catch (error) {
      if (isPlanLimitError(error)) {
        setPlanLimit(true);
        return;
      }
      if (isAxiosError(error) && getProblemCode(error.response?.data) === DUPLICATE_ADDRESS) {
        setUnitRefused(true);
        return;
      }
      setFailure(getProblemMessage(error, t) ?? t('propertySheet.duplicate.errors.failed'));
    }
  };

  return (
    <Dialog open onOpenChange={(next) => { if (!next) onClose(); }}>
      <DialogContent data-testid="property-duplicate-dialog">
        <form noValidate className="grid gap-4" onSubmit={(event) => { event.preventDefault(); void confirm(); }}>
          <DialogHeader>
            <DialogTitle>{t('propertySheet.duplicate.title', { name: property.name })}</DialogTitle>
            <DialogDescription>{t('propertySheet.duplicate.description', { name: property.name })}</DialogDescription>
          </DialogHeader>
          <Field label={t('propertySheet.duplicate.name')} error={nameError}>
            <Input value={name} maxLength={NAME_MAX} onChange={(event) => setName(event.target.value)} data-testid="property-duplicate-name" />
          </Field>
          <Field label={t('propertySheet.duplicate.unit')} hint={t('propertySheet.duplicate.unitHint', { address: property.address })} error={unitError}>
            <Input value={unit} maxLength={UNIT_MAX} onChange={(event) => { setUnit(event.target.value); setUnitRefused(false); }} data-testid="property-duplicate-unit" />
          </Field>
          {planLimit && (
            <Alert variant="danger" data-testid="property-duplicate-plan-limit">
              <p role="alert">
                {t('propertySheet.duplicate.errors.planLimit')}{' '}
                <Link to={planPath} className="font-medium underline underline-offset-4">{t('propertySheet.duplicate.seePlan')}</Link>
              </p>
            </Alert>
          )}
          {failure && <Alert variant="danger"><p role="alert">{failure}</p></Alert>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={duplicate.isPending}>{t('common.cancel')}</Button>
            <Button type="submit" disabled={duplicate.isPending} data-testid="property-duplicate-confirm">{t('propertySheet.duplicate.confirm')}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ArchivePropertyDialog({ property, open, onClose }: { property: Property; open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  const change = useArchiveProperty();
  const [refusal, setRefusal] = useState<string | null>(null);
  const archiving = !property.archivedAt;
  const prefix = archiving ? 'propertySheet.archive' : 'propertySheet.unarchive';

  const confirm = async () => {
    setRefusal(null);
    try {
      await change.mutateAsync({ id: property.id, archived: archiving });
    } catch (error) {
      const code = isAxiosError(error) ? getProblemCode(error.response?.data) : undefined;
      setRefusal(code && ARCHIVE_REFUSALS[code] ? t(ARCHIVE_REFUSALS[code]) : getProblemMessage(error, t) ?? t(`${prefix}.failed`));
      throw error;
    }
  };

  return (
    <ConfirmationDialog
      open={open}
      onOpenChange={(next) => { if (!next) { setRefusal(null); onClose(); } }}
      title={t(`${prefix}.title`, { name: property.name })}
      consequences={archiving ? [t('propertySheet.archive.consequenceHistory'), t('propertySheet.archive.consequenceRestore')] : undefined}
      variant={archiving ? 'ink' : 'default'}
      description={t(`${prefix}.description`, { name: property.name })}
      confirmLabel={t(`${prefix}.confirm`)}
      onConfirm={confirm}
      isLoading={change.isPending}
    >
      {refusal ? <Alert variant="danger" data-testid="property-archive-refusal"><p role="alert">{refusal}</p></Alert> : null}
    </ConfirmationDialog>
  );
}
