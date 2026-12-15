import { useQuery } from '@tanstack/react-query';
import { fiscalDelegationApi } from '@/api/fiscal-delegation.api';
import { supplierProfileKey } from '@/queries/use-fiscal-delegation';
import { useWorkspaceSdi } from '@/queries/use-workspace-sdi';

export function useInvoiceAccess(canSubmit: boolean, checkIssuer = true) {
  const channel = useWorkspaceSdi(true, checkIssuer);
  const profile = useQuery({ enabled: checkIssuer, queryKey: supplierProfileKey, queryFn: fiscalDelegationApi.profile, refetchOnMount: 'always', retry: false, gcTime: 0 });
  const regime = profile.data?.fatturaPaRegimeCode;
  const issuer = channel.data?.issuers?.find(row => !row.owner && row.vat.replace(/^IT/i, '') === profile.data?.vatNumber?.replace(/^IT/i, ''));
  const enabled = canSubmit && channel.isFetchedAfterMount && channel.isSuccess && channel.data.available && channel.data.addonActive
    && issuer?.active === true && issuer.delegated && issuer.remaining > 0 && profile.isFetchedAfterMount && profile.isSuccess && (regime === 'RF01' || regime === 'RF19');
  if (enabled) return { channel, profile, issuer, regime, enabled: true } as const;
  return { channel, profile, issuer, regime, enabled: false } as const;
}
