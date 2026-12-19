import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { useTranslation } from 'react-i18next';
import { useUpdateUserRoles, useUserRoles } from '@/queries/use-users';
import { formatUserDisplayName } from '@/lib/user-display';
import { getProblemMessage } from '@/lib/api-errors';
import { ADMIN_MANAGEABLE_ROLES } from '@/types';
import type { UserSummary, UserRole } from '@/types';
import { getRoleLabel } from '@/lib/i18n-labels';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { ListPanel } from '@/components/shared/list-view/list-panels';
import { formatRomeDateTime } from '@/lib/stay-dates';

export interface RolePanelOptions {
  workspaceHref?: string;
  onDeactivate?: () => void;
  onRemove?: () => void;
}

interface ChangeRoleDialogProps {
  user: UserSummary | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  panel?: RolePanelOptions;
}

/**
 * Multi-role editor (A1-17): grants/revokes any of ADMIN_MANAGEABLE_ROLES independently, instead of the previous
 * single dropdown that silently dropped every other role (host+supplier, "Both" landlords) the user held.
 */
export function ChangeRoleDialog({ user, open, onOpenChange, panel }: ChangeRoleDialogProps) {
  const { t, i18n } = useTranslation();
  const [selected, setSelected] = useState<Set<UserRole>>(new Set());
  const [initializedFor, setInitializedFor] = useState<string | null>(null);

  const { data, isLoading, isFetching, isError, error, refetch } = useUserRoles(user?.id ?? '', open && !!user);
  const { mutate: updateRoles, isPending } = useUpdateUserRoles();

  if (!open) {
    if (initializedFor !== null) setInitializedFor(null);
  } else if (data && !isFetching && initializedFor !== user?.id) {
    setSelected(new Set(data.roles));
    setInitializedFor(user?.id ?? null);
  }

  const displayName = user ? formatUserDisplayName(user) : '';

  function toggleRole(role: UserRole) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(role)) {
        next.delete(role);
      } else {
        next.add(role);
      }
      return next;
    });
  }

  function handleConfirm() {
    if (!user) return;
    updateRoles(
      { id: user.id, roles: Array.from(selected) },
      { onSuccess: () => onOpenChange(false) },
    );
  }

  const seeding = !isError && initializedFor !== user?.id;
  const ready = !isLoading && !isError && !seeding;
  const adminSelected = selected.has('Admin');

  const content = isLoading || seeding ? (
    <p className="py-4 text-sm text-muted-foreground">{t('admin.users.roleDialog.loading')}</p>
  ) : isError ? (
    <div className="space-y-3 py-2">
      <p className="text-sm text-destructive">
        {getProblemMessage(error, t) ?? t('admin.users.roleDialog.loadError')}
      </p>
      <Button variant="outline" size="sm" onClick={() => refetch()}>
        {t('admin.users.roleDialog.retry')}
      </Button>
    </div>
  ) : (
    <div className="space-y-3">
      <Label>{t('admin.users.roleDialog.label')}</Label>
      <div className="space-y-2">
        {ADMIN_MANAGEABLE_ROLES.map((role) => (
          <div key={role} className="flex items-center gap-2">
            <Checkbox
              id={`role-${role}`}
              disabled={isPending}
              checked={selected.has(role)}
              onCheckedChange={() => toggleRole(role)}
            />
            <Label htmlFor={`role-${role}`} className="flex min-h-11 flex-1 items-center font-normal">
              {role === 'Admin' ? t('admin.users.directory.SuperAdmin') : getRoleLabel(role, t)}
              {panel && role === 'LongTermLandlord' && <Badge variant="outline" className="ms-2 font-normal">{t('ltrReferenceData.internalOnly')}</Badge>}
            </Label>
          </div>
        ))}
      </div>
      {data && adminSelected !== data.roles.includes('Admin') && (
        <Alert variant="warning">
          {adminSelected ? t('admin.users.grantAdmin') : t('admin.users.revokeAdmin')}
        </Alert>
      )}
      {selected.size === 0 && (
        <Alert variant="warning">{t('admin.users.roleDialog.noRolesWarning')}</Alert>
      )}
    </div>
  );
  const buttons = (
    <>
      <Button variant="outline" disabled={isPending} onClick={() => onOpenChange(false)}>
        {t('admin.users.roleDialog.cancel')}
      </Button>
      <Button onClick={handleConfirm} disabled={!ready || isPending}>
        {isPending ? t('admin.users.roleDialog.saving') : t('admin.users.roleDialog.save')}
      </Button>
    </>
  );

  if (panel && user) {
    const kind = (user.directoryRoles ?? []).map((role) => t(`admin.users.directory.${role}`)).join(', ');
    const registered = formatRomeDateTime(user.createdAt, i18n.language, { dateStyle: 'short' });
    return (
      <ListPanel
        open={open}
        onOpenChange={(next) => { if (!isPending) onOpenChange(next); }}
        title={displayName}
        description={[user.email, user.orgName, t('admin.users.rolePanel.registered', { date: registered })].filter(Boolean).join(' · ')}
        testId="admin-role-panel"
        footer={<>
          {panel.onDeactivate && <Button variant="outline" disabled={isPending} onClick={panel.onDeactivate}>{t('admin.users.rolePanel.deactivate')}</Button>}
          {panel.onRemove && <Button variant="danger-outline" disabled={isPending} onClick={panel.onRemove}>{t('admin.users.rolePanel.remove')}</Button>}
          {buttons}
        </>}
      >
        <div className="space-y-6">
          <section className="space-y-3" aria-label={t('admin.users.rolePanel.roles')}>
            <p className="text-sm text-muted-foreground">{t('admin.users.roleDialog.description', { name: displayName })}</p>
            {content}
          </section>
          <section className="space-y-2">
            <h3 className="font-semibold">{t('admin.users.rolePanel.workspace')}</h3>
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted-foreground">{t('admin.users.rolePanel.kind')}</dt>
              <dd>{kind || '—'}</dd>
              <dt className="text-muted-foreground">{t('admin.users.primaryWorkspace')}</dt>
              <dd className="[overflow-wrap:anywhere]">{user.orgId
                ? panel.workspaceHref ? <Link className="text-primary underline-offset-4 hover:underline" to={panel.workspaceHref}>{user.orgName || user.orgId}</Link> : user.orgName || user.orgId
                : t('admin.users.noWorkspace')}</dd>
              <dt className="text-muted-foreground">{t('admin.users.table.createdAt')}</dt>
              <dd>{registered}</dd>
            </dl>
          </section>
        </div>
      </ListPanel>
    );
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!isPending) onOpenChange(next); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto [overflow-wrap:anywhere]">
        <DialogHeader>
          <DialogTitle>{t('admin.users.roleDialog.title')}</DialogTitle>
          <DialogDescription>
            {t('admin.users.roleDialog.description', { name: displayName })}
          </DialogDescription>
        </DialogHeader>
        {content}
        <DialogFooter className="gap-2">
          {buttons}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
