import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Check, Pencil, RefreshCw, Search } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ErrorState } from '@/components/shared/error-state';
import { PanelSection } from '@/components/shared/panel-section';
import { Button } from '@/components/ui/button';
import { SkeletonLine } from '@/components/ui/skeleton';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import {
  ltrReferenceDataApi,
  type AdminAgreementDetail,
  type AdminAgreementSummary,
  type AdminImuChannel,
  type MarkVerifiedInput,
} from '@/api/ltr-reference-data.api';
import { getProblemMessage } from '@/lib/api-errors';
import { formatDate } from '@/lib/utils';
import type { DataCompleteness } from '@/types';
import { LtrAgreementDialog } from './components/ltr-agreement-dialog';
import { LtrImuChannelDialog } from './components/ltr-imu-channel-dialog';
import { LtrVerifyDialog } from './components/ltr-verify-dialog';
import { REGISTER_LINK, RegisterEmpty, RegisterList, RegisterListRow, RegisterPill, RegisterRowActions, RegisterTable, type RegisterTone } from './components/register-table';
import { LTR_AGREEMENTS_KEY, LTR_IMU_CHANNELS_KEY, ltrAuditKey } from './lib/ltr-query-keys';

const COMPLETENESS_TONE: Record<DataCompleteness, RegisterTone> = {
  Complete: 'success',
  Partial: 'warning',
  Missing: 'neutral',
};

type VerifyTarget =
  | { kind: 'agreement'; id: string; comune: string }
  | { kind: 'imu'; id: string; comune: string };

export function AdminLtrReferenceDataPage() {
  const { t, i18n } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const queryClient = useQueryClient();
  const [onlyWithData, setOnlyWithData] = useState(true);
  const [openAgreement, setOpenAgreement] = useState<AdminAgreementSummary | null>(null);
  const [editingChannel, setEditingChannel] = useState<AdminImuChannel | null>(null);
  const [verifyTarget, setVerifyTarget] = useState<VerifyTarget | null>(null);

  const agreements = useQuery({ queryKey: LTR_AGREEMENTS_KEY, queryFn: () => ltrReferenceDataApi.getAgreements() });
  const channels = useQuery({ queryKey: LTR_IMU_CHANNELS_KEY, queryFn: () => ltrReferenceDataApi.getImuChannels() });

  // Explicit union: the two branches resolve to different DTOs (agreement vs channel), never read here (onSuccess
  // only invalidates queries), so the mutation's own data type is left as the union rather than narrowed to one.
  const verify = useMutation<
    AdminAgreementDetail | AdminImuChannel,
    unknown,
    { target: VerifyTarget; input: MarkVerifiedInput }
  >({
    mutationFn: ({ target, input }) =>
      target.kind === 'agreement'
        ? ltrReferenceDataApi.markAgreementVerified(target.id, input)
        : ltrReferenceDataApi.markImuChannelVerified(target.id, input),
    onSuccess: (_data, { target }) => {
      void queryClient.invalidateQueries({ queryKey: target.kind === 'agreement' ? LTR_AGREEMENTS_KEY : LTR_IMU_CHANNELS_KEY });
      void queryClient.invalidateQueries({ queryKey: ltrAuditKey(target.id) });
      toast.success(t('ltrReferenceData.toast.verified'));
    },
    onError: (error) => toast.error(getProblemMessage(error, t) ?? t('ltrReferenceData.toast.verifyFailed')),
  });

  const agreementRows = (agreements.data ?? []).filter(
    (a) => !onlyWithData || a.dataCompleteness !== 'Missing' || a.bandCount > 0,
  );
  const channelRows = channels.data ?? [];
  const refreshing = agreements.isFetching || channels.isFetching;
  const refreshButton = (
    <Button type="button" variant="outline" className={isPhone ? 'min-h-12 w-full' : 'min-h-11'} disabled={refreshing}
      onClick={() => { void agreements.refetch(); void channels.refetch(); }}>
      <RefreshCw className="size-4" aria-hidden="true" />{t('admin.dashboard.refresh')}
    </Button>
  );
  const internalOnly = (
    <span className="inline-flex items-center rounded-sm border border-info-border bg-info-soft px-2 py-0.5 text-xs font-semibold text-info-foreground max-md:flex">{t('ltrReferenceData.internalOnly')}</span>
  );
  const actionsOf = (onEdit: () => void, onVerify: () => void) => [
    { label: t('ltrReferenceData.edit'), icon: Pencil, onSelect: onEdit },
    { label: t('ltrReferenceData.markVerified'), icon: Check, onSelect: onVerify },
  ];
  const verifiedText = (row: { lastVerifiedAt: string | null; verificationSource: string | null }) =>
    row.lastVerifiedAt
      ? t('ltrReferenceData.lastVerified', { date: formatDate(row.lastVerifiedAt), source: row.verificationSource ?? '—' })
      : t('ltrReferenceData.neverVerified');
  const expiryText = (row: AdminAgreementSummary) =>
    row.expiresAt
      ? t(row.remainsInForceUntilReplaced ? 'ltrReferenceData.expiryUntilReplaced' : 'ltrReferenceData.expiry', { date: formatDate(row.expiresAt) })
      : t('ltrReferenceData.expiryUnknown');
  const rateText = (channel: AdminImuChannel) =>
    channel.ratePercent != null && channel.rateYear != null
      ? t(`ltrReferenceData.imu.rate.${channel.rateKind ?? 'Official'}`, { rate: channel.ratePercent.toLocaleString(i18n.language), year: channel.rateYear })
      : t('ltrReferenceData.imu.rateUnknown');
  const addresses = (channel: AdminImuChannel) => [channel.email, channel.pec, channel.recipientOffice].filter(Boolean) as string[];

  const agreementsBody = (
    <QueryState query={agreements} testId="ltr-agreements">
      {agreementRows.length === 0 ? (
        <RegisterEmpty icon={Search} title={t('ltrReferenceData.agreementsEmpty')} testId="ltr-agreements-empty" />
      ) : isPhone ? (
        <RegisterList label={t('ltrReferenceData.agreementsTitle')}>
          {agreementRows.map((row) => {
            const onVerify = () => setVerifyTarget({ kind: 'agreement', id: row.id, comune: row.comune });
            const onEdit = () => setOpenAgreement(row);
            return (
              <RegisterListRow key={row.id} testId="ltr-agreement-row" name={row.comune} onOpen={onEdit}
                facts={[t(`ltrReferenceData.completeness.${row.dataCompleteness}`), t('ltrReferenceData.zoneCount', { count: row.zoneNames.length }), expiryText(row)]}
                action={<RegisterRowActions name={row.comune} actions={actionsOf(onEdit, onVerify)} />} />
            );
          })}
        </RegisterList>
      ) : (
        <RegisterTable caption={t('ltrReferenceData.agreementsTitle')} columns={[
          { label: t('ltrReferenceData.columns.comune') }, { label: t('ltrReferenceData.columns.status') },
          { label: t('ltrReferenceData.columns.zones'), end: true }, { label: t('ltrReferenceData.columns.expiry') },
          { label: t('ltrReferenceData.columns.verification') }, { label: t('ltrReferenceData.columns.actions'), end: true },
        ]}>
          {agreementRows.map((row) => (
            <tr key={row.id} data-testid="ltr-agreement-row">
              <td>{row.comune}<span className="block text-xs text-muted-foreground">{row.agreementName}</span></td>
              <td><CompletenessPill value={row.dataCompleteness} /></td>
              <td className="text-end" title={row.zoneNames.join(', ')}>{row.zoneNames.length}</td>
              <td>{expiryText(row)}</td>
              <td className={row.lastVerifiedAt ? undefined : 'text-muted-foreground'}>{verifiedText(row)}</td>
              <td>
                <RowActions name={row.comune} onEdit={() => setOpenAgreement(row)} onVerify={() => setVerifyTarget({ kind: 'agreement', id: row.id, comune: row.comune })} />
              </td>
            </tr>
          ))}
        </RegisterTable>
      )}
    </QueryState>
  );

  const channelsBody = (
    <QueryState query={channels} testId="ltr-imu-channels">
      {channelRows.length === 0 ? (
        <RegisterEmpty icon={Search} title={t('ltrReferenceData.imuEmpty')} testId="ltr-imu-empty" />
      ) : isPhone ? (
        <RegisterList label={t('ltrReferenceData.imuTitle')}>
          {channelRows.map((channel) => {
            const onVerify = () => setVerifyTarget({ kind: 'imu', id: channel.id, comune: channel.comune });
            const onEdit = () => setEditingChannel(channel);
            return (
              <RegisterListRow key={channel.id} testId="ltr-imu-row" name={channel.comune} onOpen={onEdit}
                facts={[addresses(channel)[0], rateText(channel), t(`ltrReferenceData.completeness.${channel.dataCompleteness}`), verifiedText(channel)]}
                action={<RegisterRowActions name={channel.comune} actions={actionsOf(onEdit, onVerify)} />} />
            );
          })}
        </RegisterList>
      ) : (
        <RegisterTable caption={t('ltrReferenceData.imuTitle')} columns={[
          { label: t('ltrReferenceData.columns.comune') }, { label: t('ltrReferenceData.columns.recipient') },
          { label: t('ltrReferenceData.columns.rate') }, { label: t('ltrReferenceData.columns.status') },
          { label: t('ltrReferenceData.columns.verification') }, { label: t('ltrReferenceData.columns.actions'), end: true },
        ]}>
          {channelRows.map((channel) => (
            <tr key={channel.id} data-testid="ltr-imu-row">
              <td>{channel.comune}</td>
              <td>
                {addresses(channel).map((address, index) => <span key={address} className={index ? 'block text-xs text-muted-foreground' : 'block'}>{address}</span>)}
              </td>
              <td>{rateText(channel)}</td>
              <td><CompletenessPill value={channel.dataCompleteness} /></td>
              <td className={channel.lastVerifiedAt ? undefined : 'text-muted-foreground'}>{verifiedText(channel)}</td>
              <td>
                <RowActions name={channel.comune} onEdit={() => setEditingChannel(channel)} onVerify={() => setVerifyTarget({ kind: 'imu', id: channel.id, comune: channel.comune })} />
              </td>
            </tr>
          ))}
        </RegisterTable>
      )}
    </QueryState>
  );

  return (
    <div className="space-y-5 max-md:space-y-3">
      <PageHeader title={t('ltrReferenceData.title')} description={t('ltrReferenceData.description')} action={isPhone ? undefined : <>{internalOnly}{refreshButton}</>} />
      {isPhone && <>{internalOnly}{refreshButton}</>}
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <label className="flex min-h-9 cursor-pointer items-center gap-3 text-sm pointer-coarse:min-h-11">
          <input type="checkbox" className="size-4.5 shrink-0 accent-(--ink-700)" checked={onlyWithData} onChange={(event) => setOnlyWithData(event.target.checked)} />
          {t('ltrReferenceData.onlyWithData')}
        </label>
        <a href="#ltr-imu-register" className={REGISTER_LINK}>{t('ltrReferenceData.imuTitle')} ›</a>
      </div>

      {isPhone ? <>
        <h2 className="font-sans text-[13px] font-semibold tracking-normal text-muted-foreground">{t('ltrReferenceData.agreementsTitle')}</h2>
        {agreementsBody}
        <h2 id="ltr-imu-register" tabIndex={-1} className="scroll-mt-20 font-sans text-[13px] font-semibold tracking-normal text-muted-foreground">{t('ltrReferenceData.imuTitle')}</h2>
        {channelsBody}
      </> : <>
        <PanelSection level={2} title={t('ltrReferenceData.agreementsTitle')}>{agreementsBody}</PanelSection>
        <PanelSection level={2} id="ltr-imu-register" title={t('ltrReferenceData.imuTitle')}>{channelsBody}</PanelSection>
      </>}

      {openAgreement && <LtrAgreementDialog key={openAgreement.id} agreementId={openAgreement.id} comune={openAgreement.comune} onClose={() => setOpenAgreement(null)} />}
      {editingChannel && (
        <LtrImuChannelDialog key={editingChannel.id} channel={editingChannel} onClose={() => setEditingChannel(null)} />
      )}
      {verifyTarget && (
        <LtrVerifyDialog
          key={`${verifyTarget.kind}-${verifyTarget.id}`}
          open
          comune={verifyTarget.comune}
          subject={t(`ltrReferenceData.verify.subject.${verifyTarget.kind}`)}
          isSubmitting={verify.isPending}
          onOpenChange={(open) => !open && setVerifyTarget(null)}
          onConfirm={(input) => verify.mutateAsync({ target: verifyTarget, input })}
        />
      )}
    </div>
  );
}

function RowActions({ name, onEdit, onVerify }: { name: string; onEdit: () => void; onVerify: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="-me-2 flex justify-end">
      <Button type="button" variant="ghost" size="sm" className="px-2 pointer-coarse:min-h-11" onClick={onEdit}>{t('ltrReferenceData.edit')}<span className="sr-only"> {name}</span></Button>
      <Button type="button" variant="ghost" size="sm" className="px-2 pointer-coarse:min-h-11" onClick={onVerify}>{t('ltrReferenceData.markVerified')}<span className="sr-only"> {name}</span></Button>
    </div>
  );
}

function CompletenessPill({ value }: { value: DataCompleteness }) {
  const { t } = useTranslation();
  return <RegisterPill tone={COMPLETENESS_TONE[value]}>{t(`ltrReferenceData.completeness.${value}`)}</RegisterPill>;
}

function QueryState({ query, testId, children }: {
  query: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown };
  testId: string;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  if (query.isLoading) return <div data-testid={`${testId}-loading`}><SkeletonLine lines={4} label={t('shared.loading.defaultMessage')} /></div>;
  if (query.isError) return <ErrorState testId={`${testId}-error`} title={t('ltrReferenceData.loadError')} error={query.error} onRetry={() => void query.refetch()} />;
  return <>{children}</>;
}
