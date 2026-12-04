import { Building2, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Monogram } from '@/components/shared/monogram';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { SupplierClient } from '@/types/supplier-clients';

export function ClientTags({ client, className }: { client: SupplierClient; className?: string }) {
  const { t } = useTranslation();
  return (
    <div className={cn('mt-1 flex flex-wrap items-center gap-1.5 text-sm text-foreground/70', className)}>
      <span>{t(client.kind === 'private' ? 'supplier.clients.kind.private' : 'supplier.clients.kind.host')}</span>
      {client.regular ? <Badge variant="secondary">{t('supplier.clients.regular')}</Badge> : null}
    </div>
  );
}

/** The initials of a client in a colour of its own; an icon for a client whose name was removed or never given. */
export function ClientFace({ client }: { client: SupplierClient }) {
  const name = client.anonymized ? '' : client.label?.trim() ?? '';
  if (name) return <Monogram name={name} className="size-10 rounded-xl" />;
  const Icon = client.kind === 'private' ? UserRound : Building2;
  return (
    <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground/60">
      <Icon className="size-5" />
    </span>
  );
}
