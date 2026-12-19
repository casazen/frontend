import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { SUBSCRIPTION_CODES, type AdminWorkspace } from '@/types/admin.types';
import { StatusBadge } from '@/components/shared/status/status-badge';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { getProblemMessage } from '@/lib/api-errors';
import { getPlanTierLabel } from '@/lib/i18n-labels';
import { formatRomeDateTime } from '@/lib/stay-dates';
import { useStaffAccess } from '../use-staff-access';
import { useAdminUpdateOrgPlan } from '@/queries/use-admin-orgs';
import { ListPanel } from '@/components/shared/list-view/list-panels';

interface ChangeOrgPlanDialogProps {
  workspace: AdminWorkspace;
  onClose: () => void;
  asPanel?: boolean;
}

export function ChangeOrgPlanDialog({ workspace, onClose, asPanel = false }: ChangeOrgPlanDialogProps) {
  const { t, i18n } = useTranslation();
  const update = useAdminUpdateOrgPlan();
  const [selection, setSelection] = useState('');
  // Only the server knows which changes are allowed. A temporary grant of access is not a paid plan.
  const available = workspace.managedByStripe ? [] : workspace.availablePlanTiers;
  const target = available.find((tier) => tier === selection);
  const date = (instant: string) => formatRomeDateTime(instant, i18n.language, { dateStyle: 'medium' });
  const canOpenUsers = useStaffAccess()('/app/admin/users');
  const details = [
    [t('admin.workspaces.id'), workspace.id],
    [t('admin.workspaces.created'), date(workspace.createdAt)],
    [t('admin.workspaces.contact'), workspace.contactEmail || '—'],
    [t('admin.workspaces.billingCountry'), workspace.billingCountry || '—'],
    [t('admin.workspaces.subscription'), <StatusBadge key="status" kind="subscription" status={SUBSCRIPTION_CODES[workspace.subscriptionStatus]} />],
    [t('admin.workspaces.periodEnd'), workspace.currentPeriodEnd ? date(workspace.currentPeriodEnd) : '—'],
    [t('admin.workspaces.plan'), getPlanTierLabel(workspace.planTier, t)],
    [t('admin.workspaces.paid'), getPlanTierLabel(workspace.paidTier, t)],
    [t('admin.workspaces.access'), getPlanTierLabel(workspace.effectiveTier, t)],
    [t('admin.workspaces.members'), workspace.activeMembers],
  ] as const;

  const workspaceDetails = details.filter((_, index) => [0, 1, 2, 3, 9].includes(index));
  const planDetails = details.filter((_, index) => [4, 5, 6, 7, 8].includes(index));
  const list = (items: readonly (readonly [string, React.ReactNode])[]) => (
    <dl className="grid grid-cols-2 gap-3 text-sm">
      {items.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-foreground/70">{label}</dt>
          <dd className="mt-1 font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );

  const save = () => {
    if (!target || update.isPending) return;
    update.mutate({ orgId: workspace.id, planTier: target }, { onSuccess: onClose });
  };

  if (asPanel) {
    return (
      <ListPanel
        open
        onOpenChange={(open) => { if (!open && !update.isPending) onClose(); }}
        title={workspace.name}
        description={`${t(`admin.workspaces.type.${workspace.orgType}`)} · ${workspace.slug} · ${workspace.isActive ? t('admin.workspaces.active') : t('admin.workspaces.inactive')}`}
        testId="admin-workspace-panel"
        wide
        footer={<>
          {canOpenUsers && !update.isPending && (
            <Button asChild variant="soft" className="sm:mr-auto">
              <Link to={`/app/admin/users?orgId=${encodeURIComponent(workspace.id)}`}>{t('admin.workspaces.users')}</Link>
            </Button>
          )}
          <Button variant="outline" onClick={onClose} disabled={update.isPending}>{t('admin.workspaces.close')}</Button>
          {available.length > 0 && (
            <Button onClick={save} disabled={!target || update.isPending} loading={update.isPending}>
              {t('admin.workspaces.save')}
            </Button>
          )}
        </>}
      >
        <div className="space-y-6 [overflow-wrap:anywhere]">
          <section className="space-y-3">
            <h3 className="font-semibold">{t('admin.workspaces.panel.data')}</h3>
            {list(workspaceDetails)}
          </section>
          <section className="space-y-3">
            <h3 className="font-semibold">{t('admin.workspaces.panel.plan')}</h3>
            {list(planDetails)}
            {workspace.effectiveTier !== workspace.paidTier && (
              <p className="text-sm text-foreground/70">{t('admin.workspaces.openAccess')}</p>
            )}
            {available.length ? (
              <Field label={t('admin.workspaces.changePlan')} hint={t('admin.workspaces.changeHint')}>
                <Select value={target ?? ''} disabled={update.isPending} onChange={(event) => setSelection(event.target.value)}>
                  <option value="">{t('admin.workspaces.choosePlan')}</option>
                  {available.map((tier) => <option key={tier} value={tier}>{getPlanTierLabel(tier, t)}</option>)}
                </Select>
              </Field>
            ) : (
              <Alert>{workspace.managedByStripe ? t('admin.workspaces.managed') : t('admin.workspaces.subscriptionRequired')}</Alert>
            )}
            {target && (
              <p role="status" className="border-l-2 border-primary pl-3 text-sm font-medium">
                {t('admin.staff.change', { name: workspace.name, from: getPlanTierLabel(workspace.planTier, t), to: getPlanTierLabel(target, t) })}
              </p>
            )}
            {update.isError && <Alert variant="danger">{getProblemMessage(update.error, t) ?? t('toast.orgPlanUpdateFailed')}</Alert>}
          </section>
        </div>
      </ListPanel>
    );
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !update.isPending) onClose(); }}>
      <DialogContent className="max-h-[90dvh] max-w-xl overflow-y-auto [overflow-wrap:anywhere]">
        <DialogHeader className="pr-6">
          <DialogTitle>{workspace.name}</DialogTitle>
          <DialogDescription>
            {t(`admin.workspaces.type.${workspace.orgType}`)} · {workspace.slug} · {workspace.isActive ? t('admin.workspaces.active') : t('admin.workspaces.inactive')}
          </DialogDescription>
        </DialogHeader>
        <dl className="grid grid-cols-2 gap-3 border-y py-3 text-sm">
          {details.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-xs text-foreground/70">{label}</dt>
              <dd className="mt-1 font-medium">{value}</dd>
            </div>
          ))}
        </dl>
        {workspace.effectiveTier !== workspace.paidTier && (
          <p className="text-sm text-foreground/70">{t('admin.workspaces.openAccess')}</p>
        )}
        {available.length ? (
          <Field label={t('admin.workspaces.changePlan')} hint={t('admin.workspaces.changeHint')}>
            <Select value={target ?? ''} disabled={update.isPending} onChange={(event) => setSelection(event.target.value)}>
              <option value="">{t('admin.workspaces.choosePlan')}</option>
              {available.map((tier) => <option key={tier} value={tier}>{getPlanTierLabel(tier, t)}</option>)}
            </Select>
          </Field>
        ) : (
          <Alert>{workspace.managedByStripe ? t('admin.workspaces.managed') : t('admin.workspaces.subscriptionRequired')}</Alert>
        )}
        {target && (
          <p role="status" className="border-l-2 border-primary pl-3 text-sm font-medium">
            {t('admin.staff.change', { name: workspace.name, from: getPlanTierLabel(workspace.planTier, t), to: getPlanTierLabel(target, t) })}
          </p>
        )}
        {update.isError && <Alert variant="danger">{getProblemMessage(update.error, t) ?? t('toast.orgPlanUpdateFailed')}</Alert>}
        <DialogFooter className="gap-2">
          {canOpenUsers && !update.isPending && (
            <Button asChild variant="soft" className="sm:mr-auto">
              <Link to={`/app/admin/users?orgId=${encodeURIComponent(workspace.id)}`}>{t('admin.workspaces.users')}</Link>
            </Button>
          )}
          <Button variant="outline" onClick={onClose} disabled={update.isPending}>{t('admin.workspaces.close')}</Button>
          {available.length > 0 && (
            <Button onClick={save} disabled={!target || update.isPending} loading={update.isPending}>
              {t('admin.workspaces.save')}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
