import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PlatformIssuanceApi } from '@/api/platform-issuance.api';
import { PageHeader } from '@/components/layout/page-header';
import { useStaffPhoneBar } from '@/components/layout/use-staff-phone-bar';
import { Button } from '@/components/ui/button';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { PlatformDraftDialog } from './platform-draft-dialog';
import { PlatformEnvironmentPill } from './platform-environment-pill';

interface Props {
  refreshing: boolean;
  onRefresh: () => void;
  orgId?: string;
  /** The boards of the other tabs keep only the title in the bar of a phone. */
  phoneActions?: boolean;
}

/** The head shared by the tabs of «Fatturazione e SDI»: the environment is always in sight, before any fiscal action. */
export function PlatformBillingHeader({ refreshing, onRefresh, orgId, phoneActions = false }: Props) {
  const { t } = useTranslation();
  const issuing = useFeatureFlags().flags.platformFiscalAutomation;
  const onPhone = useStaffPhoneBar() !== null;
  const [creating, setCreating] = useState(false);
  const channel = useQuery({
    queryKey: ['platform-issuance', 'settings'],
    queryFn: PlatformIssuanceApi.setup,
    enabled: issuing,
    gcTime: 0,
  });
  const environment = issuing && channel.data ? <PlatformEnvironmentPill sandbox={channel.data.sandbox} className={onPhone ? 'w-full' : undefined} /> : null;
  const loading = refreshing || channel.isRefetching;
  const refresh = () => {
    onRefresh();
    if (issuing) void channel.refetch();
  };

  return (
    <>
      <PageHeader
        title={t('admin.billing.title')}
        description={t('admin.billing.description')}
        crumbs={[]}
        status={onPhone ? environment : undefined}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {environment}
            <Button variant="outline" loading={loading} onClick={refresh}>
              {loading ? null : <RefreshCw className="size-4" aria-hidden="true" />}
              {t('admin.billing.refresh')}
            </Button>
            {issuing && (
              <Button onClick={() => setCreating(true)}>
                <Plus className="size-4" aria-hidden="true" />{t('admin.billing.newInvoice')}
              </Button>
            )}
          </div>
        }
        phoneActions={phoneActions ? (
          <>
            <Button variant="ghost" size="icon" className="size-11" disabled={loading} aria-label={t('admin.billing.refresh')} onClick={refresh}>
              <RefreshCw className={loading ? 'size-5 animate-spin motion-reduce:animate-none' : 'size-5'} aria-hidden="true" />
            </Button>
            {issuing && (
              <Button variant="ghost" size="icon" className="size-11" aria-label={t('admin.billing.newInvoice')} onClick={() => setCreating(true)}>
                <Plus className="size-5" aria-hidden="true" />
              </Button>
            )}
          </>
        ) : <></>}
      />
      {creating && <PlatformDraftDialog orgId={orgId} onClose={() => setCreating(false)} />}
    </>
  );
}
