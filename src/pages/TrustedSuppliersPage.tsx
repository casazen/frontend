import { MailPlus } from 'lucide-react';
import { ConfirmationDialog } from '@/components/shared/confirmation-dialog';
import { Monogram } from '@/components/shared/monogram';
import { PropertyThumb } from '@/features/properties/components/property-thumb';
import { useRef, useState } from 'react';
import { SupplierInviteIdentityFields } from '@/features/supplier/supplier-invite-identity-fields';
import { readSupplierInviteIdentity } from '@/features/supplier/read-supplier-invite-identity';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '@/components/layout/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';
import type { TrustedSupplier } from '@/api/trusted-suppliers.api';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/shared/error-state';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import {
  useTrustedSuppliers,
  useInviteSupplier,
  useRemoveSupplier,
  useUpdateSupplierAutoAccept,
} from '@/queries/trustedSuppliers';
import { useProperties } from '@/queries/use-properties';

function SupplierSettingsDialog({ supplier }: { supplier: TrustedSupplier }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [enabled, setEnabled] = useState(supplier.autoAcceptEnabled);
  const update = useUpdateSupplierAutoAccept();
  const fieldId = `auto-accept-${supplier.id}`;

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => {
      if (update.isPending) return;
      if (nextOpen) setEnabled(supplier.autoAcceptEnabled);
      setOpen(nextOpen);
    }}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" data-testid={`edit-supplier-${supplier.id}`}>
          {t('common.edit')}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('supplier.trusted.editSettings')}</DialogTitle>
          <DialogDescription>
            {supplier.supplierName || t('supplier.trusted.supplierLabel', { id: supplier.supplierOrgId })}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(event) => {
          event.preventDefault();
          if (update.isPending || enabled === supplier.autoAcceptEnabled) return;
          update.mutate({ id: supplier.id, enabled }, { onSuccess: () => setOpen(false) });
        }}>
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <Label htmlFor={fieldId}>{t('supplier.trusted.autoAccept')}</Label>
              <p id={`${fieldId}-hint`} className="text-sm text-muted-foreground">
                {t('supplier.trusted.autoAcceptHint')}
              </p>
            </div>
            <Switch
              id={fieldId}
              aria-describedby={`${fieldId}-hint`}
              checked={enabled}
              onCheckedChange={setEnabled}
              disabled={update.isPending}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={update.isPending}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" disabled={update.isPending || enabled === supplier.autoAcceptEnabled}>
              {update.isPending ? t('common.saving') : t('common.save')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TrustedSuppliersPage() {
  const { t } = useTranslation();
  const { data: suppliers, isLoading, isError, error, refetch } = useTrustedSuppliers();
  const inviteSupplier = useInviteSupplier();
  const removeSupplier = useRemoveSupplier();
  const properties = useProperties();
  const propertyList = properties.data ?? [];
  const propertiesById = new Map(propertyList.map((property) => [property.id, property]));

  const [removing, setRemoving] = useState<{ id: string; supplierOrgId: string } | null>(null);
  const inviteButton = useRef<HTMLButtonElement>(null);
  const removalOpener = useRef<HTMLButtonElement>(null);
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [invitePropertyIds, setInvitePropertyIds] = useState<string[]>([]);

  const toggleInviteProperty = (id: string, checked: boolean) =>
    setInvitePropertyIds((current) => (checked ? [...current, id] : current.filter((value) => value !== id)));

  const handleInvite = (form: HTMLFormElement) => {
    const email = inviteEmail.trim();
    if (!email || !properties.isSuccess || inviteSupplier.isPending) return;

    inviteSupplier.mutate(
      { email, propertyIds: invitePropertyIds, ...readSupplierInviteIdentity(form) },
      {
        onSuccess: () => {
          setInviteDialogOpen(false);
          setInviteEmail('');
          setInvitePropertyIds([]);
        },
      }
    );
  };


  if (isLoading) {
    return (
      <div className="space-y-4" role="status" data-testid="trusted-suppliers-loading">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <span className="sr-only">{t('supplier.trusted.loading')}</span>
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState
        testId="trusted-suppliers-error"
        title={t('supplier.trusted.loadError')}
        error={error}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={t('supplier.trusted.title')}
        description={t('supplier.trusted.description')}
        action={
          <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
            <DialogTrigger asChild>
              <Button ref={inviteButton} data-testid="invite-supplier-button"><MailPlus aria-hidden="true" className="size-4" />{t('supplier.trusted.invite')}</Button>
            </DialogTrigger>
            <DialogContent className="max-h-[85dvh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{t('supplier.trusted.inviteTitle')}</DialogTitle>
                <DialogDescription>{t('supplier.trusted.inviteHint')}</DialogDescription>
              </DialogHeader>
              <form className="space-y-4" onSubmit={event => {
                event.preventDefault();
                handleInvite(event.currentTarget);
              }}>
                <div className="space-y-2">
                  <Label htmlFor="invite-email">{t('supplier.trusted.inviteEmail')}</Label>
                  <Input
                    id="invite-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder={t('supplier.trusted.inviteEmailPlaceholder')}
                    data-testid="invite-email-input"
                  />
                </div>
                <SupplierInviteIdentityFields />
                {properties.isPending && <p role="status">{t('supplier.trusted.loadingProperties')}</p>}
                {properties.isError && <div className="space-y-2">
                  <p role="alert">{t('supplier.trusted.propertiesError')}</p>
                  <Button type="button" variant="outline" onClick={() => void properties.refetch()}>{t('shared.errorState.retry')}</Button>
                </div>}
                {properties.isSuccess && propertyList.length === 0 && <p>{t('supplier.trusted.allProperties')}</p>}
                {properties.isSuccess && propertyList.length > 0 && (
                  <fieldset className="space-y-2 rounded-xl border border-border p-3" data-testid="invite-properties">
                    <legend className="text-sm font-medium">{t('supplier.trusted.properties')}</legend>
                    <p className="text-xs text-muted-foreground">{t('supplier.trusted.propertiesHint')}</p>
                    {propertyList.map((property) => (
                      <div key={property.id} className="flex min-h-11 items-center gap-2 rounded-lg px-2 hover:bg-muted">
                        <Checkbox
                          id={`invite-property-${property.id}`}
                          checked={invitePropertyIds.includes(property.id)}
                          onCheckedChange={(checked) => toggleInviteProperty(property.id, checked === true)}
                        />
                        <Label htmlFor={`invite-property-${property.id}`} className="font-normal">
                          {property.name}
                        </Label>
                      </div>
                    ))}
                  </fieldset>
                )}
                <div className="flex justify-end space-x-2">
                  <Button type="button" variant="outline" onClick={() => setInviteDialogOpen(false)}>
                    {t('common.cancel')}
                  </Button>
                  <Button
                    type="submit"
                    disabled={!inviteEmail.trim() || !properties.isSuccess || inviteSupplier.isPending}
                    data-testid="invite-submit-button"
                  >
                    {inviteSupplier.isPending ? t('common.sending') : t('supplier.trusted.inviteSend')}
                  </Button>
                </div>
              </form>
            </DialogContent>
          </Dialog>
        }
      />

      <Button variant="outline" asChild>
        <a href="/app/short-rent/marketplace/search">{t('supplier.trusted.browseMarketplace')}</a>
      </Button>

      {!suppliers || suppliers.length === 0 ? (
        <Card data-testid="trusted-suppliers-empty">
          <CardContent className="pt-6 text-center">
            <p className="text-sm text-muted-foreground">{t('supplier.trusted.empty')}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid items-start gap-4 xl:grid-cols-2">
          {suppliers.map((supplier) => (
            <Card key={supplier.id} data-testid={`supplier-card-${supplier.id}`}>
              <CardHeader>
                <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <Monogram name={supplier.supplierName || supplier.supplierOrgId} className="mb-2 size-9 rounded-xl text-xs" />
                    <CardTitle className="break-words text-lg">
                      {supplier.supplierName || t('supplier.trusted.supplierLabel', { id: supplier.supplierOrgId })}
                    </CardTitle>
                    <CardDescription>
                      {supplier.hostOrigin !== undefined && <>{t(supplier.hostOrigin ? 'supplier.trusted.hostOrigin' : 'supplier.trusted.marketplaceOrigin')} · </>}
                      {supplier.assignedPropertyIds.length === 0 ? t('supplier.trusted.allProperties') : t('supplier.trusted.propertiesCount', { count: supplier.assignedPropertyIds.length })}
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <SupplierSettingsDialog supplier={supplier} />
                    <Button
                      variant="danger-outline"
                      size="sm"
                      onClick={event => {
                        removalOpener.current = event.currentTarget;
                        setRemoving(supplier);
                      }}
                      disabled={removeSupplier.isPending}
                      data-testid={`remove-supplier-${supplier.id}`}
                    >
                      {t('supplier.trusted.remove')}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  {t(supplier.autoAcceptEnabled ? 'supplier.trusted.autoAcceptOn' : 'supplier.trusted.autoAcceptOff')}
                </p>
                {supplier.assignedPropertyIds.length > 0 && (
                  <div className="space-y-2">
                    <Label>{t('supplier.trusted.assignedProperties')}</Label>
                    <div className="flex flex-wrap gap-2">
                      {supplier.assignedPropertyIds.map((propertyId) => (
                        <span
                          key={propertyId}
                          className="inline-flex max-w-full items-center gap-1 break-all rounded-md bg-muted px-2 py-1 text-xs"
                          data-testid={`property-${propertyId}`}
                        >
                          <PropertyThumb photoUrls={propertiesById.get(propertyId)?.photoUrls} className="h-4 w-5 rounded-sm [&_svg]:size-3" />
                          {propertiesById.get(propertyId)?.name ?? propertyId}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      <ConfirmationDialog
        open={removing !== null}
        title={t('supplier.trusted.removeConfirm')}
        description={removing ? t('supplier.trusted.supplierLabel', { id: removing.supplierOrgId }) : ''}
        confirmLabel={t('supplier.trusted.remove')}
        variant="destructive"
        isLoading={removeSupplier.isPending}
        onOpenChange={open => { if (!open && !removeSupplier.isPending) setRemoving(null); }}
        onConfirm={async () => {
          if (!removing) return;
          await removeSupplier.mutateAsync(removing.id);
          removalOpener.current = null;
        }}
        onCloseAutoFocus={event => {
          event.preventDefault();
          (removalOpener.current?.isConnected ? removalOpener.current : inviteButton.current)?.focus();
        }}
      />
    </div>
  );
}
