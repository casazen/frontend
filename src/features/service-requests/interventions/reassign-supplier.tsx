import { DESK_DIALOG } from '@/components/ui/dialog-look';
import { cn } from '@/lib/utils';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { SkeletonLine } from '@/components/ui/skeleton';
import { isFeatureEnabled } from '@/config/feature-flags';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { getProblemMessage } from '@/lib/api-errors';
import { useLongRentSuppliers, useReassignIntervention, useRequestSuppliers } from '@/queries/use-service-requests';
import type { ServiceRequest, SupplierPicker } from '@/types/service-request';
import { mayReassign, reassignProblemOf } from './intervention-payer-model';
import { SupplierChoices } from './request/supplier-choices';

interface ReassignProps {
  request: ServiceRequest;
  longRent?: boolean;
}

function useReassignSuppliers({ request, longRent = false }: ReassignProps) {
  const shortRent = useRequestSuppliers(longRent ? '' : request.propertyId, request.category);
  const longRentList = useLongRentSuppliers(longRent ? (request.propertyId ?? undefined) : undefined, request.category);
  return longRent ? longRentList : shortRent;
}

function ReassignSupplierDialog({ request, longRent = false, onClose }: ReassignProps & { onClose: () => void }) {
  const { t } = useTranslation();
  const suppliers = useReassignSuppliers({ request, longRent });
  const reassign = useReassignIntervention(longRent);
  const [chosen, setChosen] = useState<SupplierPicker | null>(null);
  const [error, setError] = useState<string | null>(null);
  const current = request.supplierName?.trim() || t('longRentRequests.detail.supplierFallback');
  const others = (suppliers.data?.items ?? []).filter((supplier) => supplier.orgId !== request.supplierOrgId);

  const choose = (supplier: SupplierPicker) => {
    setChosen(supplier);
    setError(null);
  };

  const confirm = () => {
    if (!chosen || reassign.isPending) return;
    setError(null);
    reassign.mutate(
      { id: request.id, supplierOrgId: chosen.orgId },
      {
        onSuccess: () => {
          toast.success(t('interventions.reassign.done', { supplier: chosen.legalName }));
          onClose();
        },
        onError: (cause) => {
          const problem = reassignProblemOf(cause);
          setError(problem ? t(`interventions.reassign.errors.${problem}`) : (getProblemMessage(cause, t) ?? t('serviceRequest.actionFailed')));
        },
      },
    );
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !reassign.isPending && onClose()}>
      <DialogContent className={cn(DESK_DIALOG, 'max-h-[90dvh] overflow-y-auto sm:max-w-2xl')} data-testid="intervention-reassign-dialog">
        <DialogHeader>
          <DialogTitle>{t('interventions.reassign.title')}</DialogTitle>
          <DialogDescription>{t('interventions.reassign.description', { supplier: current })}</DialogDescription>
        </DialogHeader>

        {suppliers.isPending ? (
          <SkeletonLine lines={3} label={t('requestWizard.who.loadingSuppliers')} />
        ) : suppliers.isError ? (
          <Alert
            variant="danger"
            action={
              <Button type="button" size="sm" variant="outline" className="min-h-11" onClick={() => void suppliers.refetch()}>
                {t('requestWizard.retry')}
              </Button>
            }
          >
            {t('requestWizard.who.suppliersError')}
          </Alert>
        ) : others.length === 0 ? (
          <Alert variant="info" data-testid="intervention-reassign-empty">
            {t('interventions.reassign.empty')}
          </Alert>
        ) : (
          <SupplierChoices
            items={others}
            chosen={chosen?.orgId ?? ''}
            onChoose={choose}
            name="intervention-reassign-supplier"
            testIdPrefix="intervention-reassign-supplier"
            legend={t('interventions.reassign.legend')}
          />
        )}

        {chosen ? (
          <ul role="list" className="list-disc space-y-1 pl-5 text-sm" data-testid="intervention-reassign-consequences">
            <li>{t('interventions.reassign.consequences.moved', { from: current, to: chosen.legalName })}</li>
            <li>{t('interventions.reassign.consequences.price')}</li>
            <li>{t('interventions.reassign.consequences.clock')}</li>
          </ul>
        ) : null}

        {error ? (
          <Alert variant="danger" data-testid="intervention-reassign-error">
            {error}
          </Alert>
        ) : null}

        <DialogFooter>
          <Button type="button" variant="outline" className="min-h-11" onClick={onClose} disabled={reassign.isPending}>
            {t('interventions.reassign.back')}
          </Button>
          <Button type="button" className="min-h-11" disabled={!chosen} loading={reassign.isPending} onClick={confirm} data-testid="intervention-reassign-confirm">
            {chosen ? t('interventions.reassign.confirm', { supplier: chosen.legalName }) : t('interventions.reassign.confirmEmpty')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ChangeSupplierButton({ request, longRent = false, canEdit }: ReassignProps & { canEdit: boolean }) {
  const { t } = useTranslation();
  const { flags } = useFeatureFlags();
  const [open, setOpen] = useState(false);
  if (!isFeatureEnabled(flags, 'interventionPayer') || !canEdit || !mayReassign(request)) return null;

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="text-[13px]"
        onClick={() => setOpen(true)}
        aria-label={t('interventions.reassign.open', { supplier: request.supplierName?.trim() || t('longRentRequests.detail.supplierFallback') })}
        data-testid="intervention-change-supplier"
      >
        {t('interventions.reassign.button')}
      </Button>
      {open ? <ReassignSupplierDialog request={request} longRent={longRent} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
