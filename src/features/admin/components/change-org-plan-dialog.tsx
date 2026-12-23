import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Users } from 'lucide-react';
import { PanelFacts, PanelSection } from '@/components/shared/panel-section';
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
import { useAdminSetLongRentInternal, useAdminUpdateOrgPlan } from '@/queries/use-admin-orgs';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { Switch } from '@/components/ui/switch';
import { ConfirmAdminActionDialog } from './confirm-admin-action-dialog';
import { ListPanel } from '@/components/shared/list-view/list-panels';

interface ChangeOrgPlanDialogProps {
  workspace: AdminWorkspace;
  onClose: () => void;
  asPanel?: boolean;
  onPrevious?: () => void;
  onNext?: () => void;
}

export function ChangeOrgPlanDialog({ workspace, onClose, asPanel = false, onPrevious, onNext }: ChangeOrgPlanDialogProps) {
  const { t, i18n } = useTranslation();
  const update = useAdminUpdateOrgPlan();
  const [selection, setSelection] = useState('');
  // Only the server knows which changes are allowed. A temporary grant of access is not a paid plan.
  const available = workspace.managedByStripe ? [] : workspace.availablePlanTiers;
  const target = available.find((tier) => tier === selection);
  const date = (instant: string) => formatRomeDateTime(instant, i18n.language, { dateStyle: 'medium' });
  const { flags } = useFeatureFlags();
  const currentPlan = (flags.planCatalogV38 && workspace.planName) || getPlanTierLabel(workspace.planTier, t);
  const canOpenUsers = useStaffAccess()('/app/admin/users');
  const details = [
    [t('admin.workspaces.id'), workspace.id],
    [t('admin.workspaces.created'), date(workspace.createdAt)],
    [t('admin.workspaces.contact'), workspace.contactEmail || '—'],
    [t('admin.workspaces.billingCountry'), workspace.billingCountry || '—'],
    [t('admin.workspaces.subscription'), <StatusBadge key="status" kind="subscription" status={SUBSCRIPTION_CODES[workspace.subscriptionStatus]} />],
    [t('admin.workspaces.periodEnd'), workspace.currentPeriodEnd ? date(workspace.currentPeriodEnd) : '—'],
    [t('admin.workspaces.plan'), currentPlan],
    [t('admin.workspaces.paid'), getPlanTierLabel(workspace.paidTier, t)],
    [t('admin.workspaces.access'), getPlanTierLabel(workspace.effectiveTier, t)],
    [t('admin.workspaces.members'), workspace.activeMembers],
  ] as const;

  const workspaceDetails = details.filter((_, index) => [0, 1, 2, 3, 9].includes(index));
  const planDetails = details.filter((_, index) => [4, 5, 6, 7, 8].includes(index));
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
        eyebrow={`${t('admin.workspaces.title')} · ${t('admin.workspaces.manage')}`}
        status={<StatusBadge kind="member" status={workspace.isActive ? 'Active' : 'Deactivated'} />}
        description={`${t(`admin.users.directory.${workspace.orgType === 'Supplier' ? 'Supplier' : workspace.isAgency ? 'Agency' : 'Host'}`)} · ${workspace.slug}`}
        testId="admin-workspace-panel"
        nav
        onPrevious={target || update.isPending ? undefined : onPrevious}
        onNext={target || update.isPending ? undefined : onNext}
        footer={<>
          {canOpenUsers && !update.isPending && (
            <Button asChild variant="outline" className="sm:mr-auto">
              <Link to={`/app/admin/users?orgId=${encodeURIComponent(workspace.id)}`}><Users className="size-4" aria-hidden="true" />{t('admin.workspaces.users')}</Link>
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
        <div className="space-y-4 [overflow-wrap:anywhere]">
          <PanelSection title={t('admin.workspaces.panel.data')}>
            <PanelFacts items={workspaceDetails} />
          </PanelSection>
          <PanelSection title={t('admin.workspaces.panel.plan')}>
            <PanelFacts items={planDetails} />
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
                {t('admin.staff.change', { name: workspace.name, from: currentPlan, to: getPlanTierLabel(target, t) })}
              </p>
            )}
            {update.isError && <Alert variant="danger">{getProblemMessage(update.error, t) ?? t('toast.orgPlanUpdateFailed')}</Alert>}
          </PanelSection>
          {flags.longRentInternal && workspace.longRentInternal !== undefined && workspace.orgType === 'Host' ? (
            <LongRentInternalSection workspace={workspace} />
          ) : null}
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
            {t('admin.staff.change', { name: workspace.name, from: currentPlan, to: getPlanTierLabel(target, t) })}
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

/** Long-term rentals are for internal use only: with `LongRentInternal` on, only an internal organization sees that area, so the change is confirmed. */
function LongRentInternalSection({ workspace }: { workspace: AdminWorkspace }) {
  const { t } = useTranslation();
  const change = useAdminSetLongRentInternal();
  const [asked, setAsked] = useState<boolean | null>(null);
  const enabled = workspace.longRentInternal === true;
  const switchId = `long-rent-internal-${workspace.id}`;
  return (
    <PanelSection title={t('admin.workspaces.longRent.title')} testId="admin-workspace-long-rent">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <label htmlFor={switchId} className="block font-medium">{t('admin.workspaces.longRent.label')}</label>
          <p id={`${switchId}-hint`} className="text-sm text-foreground/70">{t('admin.workspaces.longRent.hint')}</p>
        </div>
        <Switch
          id={switchId}
          checked={enabled}
          disabled={change.isPending}
          aria-describedby={`${switchId}-hint`}
          onCheckedChange={(next) => setAsked(next)}
          data-testid="admin-workspace-long-rent-switch"
        />
      </div>
      {asked !== null ? (
        <ConfirmAdminActionDialog
          title={t(asked ? 'admin.workspaces.longRent.confirmOnTitle' : 'admin.workspaces.longRent.confirmOffTitle', { name: workspace.name })}
          description={t(asked ? 'admin.workspaces.longRent.confirmOnBody' : 'admin.workspaces.longRent.confirmOffBody')}
          confirmLabel={t(asked ? 'admin.workspaces.longRent.confirmOn' : 'admin.workspaces.longRent.confirmOff')}
          destructive={!asked}
          isPending={change.isPending}
          onCancel={() => setAsked(null)}
          onConfirm={() => change.mutate({ orgId: workspace.id, enabled: asked }, { onSettled: () => setAsked(null) })}
        />
      ) : null}
    </PanelSection>
  );
}
