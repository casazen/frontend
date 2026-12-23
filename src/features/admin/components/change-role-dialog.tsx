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
import { Ban, X } from 'lucide-react';
import { PanelFacts, PanelSection } from '@/components/shared/panel-section';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { Badge } from '@/components/ui/badge';
import { ListPanel } from '@/components/shared/list-view/list-panels';
import { formatRomeDateTime } from '@/lib/stay-dates';

export interface RolePanelOptions {
  workspaceHref?: string;
  onDeactivate?: () => void;
  onRemove?: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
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
      {!panel && <Label>{t('admin.users.roleDialog.label')}</Label>}
      <div className={panel ? 'space-y-0' : 'space-y-2'} role="group" aria-label={t('admin.users.roleDialog.label')}>
        {ADMIN_MANAGEABLE_ROLES.map((role) => (
          <div key={role} className="flex items-center gap-2">
            <Checkbox
              id={`role-${role}`}
              disabled={isPending}
              checked={selected.has(role)}
              onCheckedChange={() => toggleRole(role)}
            />
            <Label htmlFor={`role-${role}`} className={panel ? 'flex min-h-9 flex-1 items-center font-semibold pointer-coarse:min-h-11' : 'flex min-h-11 flex-1 items-center font-normal'}>
              {role === 'Admin' ? t('admin.users.directory.SuperAdmin') : getRoleLabel(role, t)}
              {panel && role === 'LongTermLandlord' && <Badge variant="outline" className="ms-2 border-info-border bg-info-soft font-semibold text-info-foreground">{t('ltrReferenceData.internalOnly')}</Badge>}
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
        <Alert variant={panel ? 'danger' : 'warning'}>{t('admin.users.roleDialog.noRolesWarning')}</Alert>
      )}
    </div>
  );
  const buttons = (
    <>
      <Button variant="outline" disabled={isPending} onClick={() => onOpenChange(false)}>
        {t('admin.users.roleDialog.cancel')}
      </Button>
      <Button variant={panel ? 'ink' : 'default'} onClick={handleConfirm} disabled={!ready || isPending}>
        {isPending ? t('admin.users.roleDialog.saving') : t('admin.users.roleDialog.save')}
      </Button>
    </>
  );

  if (panel && user) {
    const kind = (user.directoryRoles ?? []).map((role) => t(`admin.users.directory.${role}`)).join(', ');
    const registered = formatRomeDateTime(user.createdAt, i18n.language, { day: '2-digit', month: '2-digit', year: 'numeric' });
    const changed = Boolean(ready && data && (selected.size !== data.roles.length || data.roles.some((role) => !selected.has(role))));
    return (
      <ListPanel
        open={open}
        onOpenChange={(next) => { if (!isPending) onOpenChange(next); }}
        eyebrow={`${t('admin.users.title')} · ${t('admin.users.roleDialog.title')}`}
        title={displayName}
        status={<StatusBadge kind="member" status={user.isActive ? 'Active' : 'Deactivated'} />}
        description={[user.email, user.orgName, t('admin.users.rolePanel.registered', { date: registered })].filter(Boolean).join(' · ')}
        testId="admin-role-panel"
        nav
        onPrevious={changed || isPending ? undefined : panel.onPrevious}
        onNext={changed || isPending ? undefined : panel.onNext}
        footer={<>
          {panel.onDeactivate && <Button variant="danger-outline" size="sm" disabled={isPending} onClick={panel.onDeactivate}><Ban className="size-4" aria-hidden="true" />{t('admin.users.rolePanel.deactivate')}</Button>}
          {panel.onRemove && <Button variant="danger-outline" size="sm" disabled={isPending} onClick={panel.onRemove}><X className="size-4" aria-hidden="true" />{t('admin.users.rolePanel.remove')}</Button>}
          <span className="flex-1 max-md:hidden" />
          {buttons}
        </>}
      >
        <div className="space-y-4">
          <PanelSection title={t('admin.users.rolePanel.roles')}>
            <p className="text-sm text-muted-foreground">{t('admin.users.roleDialog.description', { name: displayName })}</p>
            {content}
          </PanelSection>
          <PanelSection title={t('admin.users.rolePanel.workspace')}>
            <PanelFacts items={[
              [t('admin.users.rolePanel.kind'), kind || '—'],
              [t('admin.users.primaryWorkspace'), user.orgId
                ? panel.workspaceHref ? <Link key="workspace" className="text-primary-text underline underline-offset-4" to={panel.workspaceHref}>{user.orgName || user.orgId}</Link> : user.orgName || user.orgId
                : t('admin.users.noWorkspace')],
              [t('admin.users.table.createdAt'), registered],
            ]} />
          </PanelSection>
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
