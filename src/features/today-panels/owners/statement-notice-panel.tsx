import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ownerAccountingApi } from '@/api/owner-accounting.api';
import { Field } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { useWorkspace } from '@/hooks/use-workspace';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { formatStayDate } from '@/lib/stay-dates';
import { formatCurrency } from '@/lib/utils';
import { saveDownload } from '@/queries/save-download';
import { useOwnerNames, useResendStatementNotice, useStatementNotice, useVersionDetail } from '@/queries/use-owner-accounting';
import type { OwnerStatementNotice, OwnerStatementVersion } from '@/types';
import { usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelAmount, PanelFacts, PanelNote } from '../panel-parts';
import { OWNER_MESSAGE_MAX } from './ask-owner';

export default function StatementNoticePanel({ item }: { item: WorkItem }) {
  const { t } = useTranslation();
  const { contexts } = useWorkspace();
  const admin = isOrgBillingAdmin(contexts);
  const versionId = admin ? item.row.source?.activity?.entityId ?? undefined : undefined;
  const version = useVersionDetail(versionId);
  const notice = useStatementNotice(versionId);
  const owners = useOwnerNames(admin);
  if (!admin) return <PanelFrame><PanelNote>{t('panels.owner.adminOnly')}</PanelNote></PanelFrame>;
  const queries = [version, notice, owners];
  if (!version.data || !notice.data || !owners.data) {
    return <PanelFrame loading={queries.some((query) => query.isLoading)} failed={queries.some((query) => query.isError) && { onRetry: () => queries.forEach((query) => void query.refetch()) }} />;
  }
  const statement = version.data.version;
  const owner = owners.data.find((candidate) => candidate.id === statement.ownerId);
  return <SendStatement version={statement} notice={notice.data} name={owner?.firstName.trim() || t('panels.owner.unnamed')} fullName={owner ? `${owner.firstName} ${owner.lastName}`.trim() : ''} />;
}

interface SendStatementProps {
  version: OwnerStatementVersion;
  notice: OwnerStatementNotice;
  name: string;
  fullName: string;
}

function SendStatement({ version, notice, name, fullName }: SendStatementProps) {
  const { t, i18n } = useTranslation();
  const action = usePanelAction();
  const resend = useResendStatementNotice(version.id);
  const period = `${version.year}-${String(version.month).padStart(2, '0')}`;
  const [message, setMessage] = useState(() => t('panels.statement.words', { name, month: formatStayDate(`${period}-01`, i18n.language, { month: 'long' }) }));
  const canSend = notice.pending && notice.recipients.length > 0;

  const send = () => void action.run(async () => {
    const { outcome } = await resend.mutateAsync(message.trim() || undefined);
    if (outcome === 'sent') return { title: t('panels.statement.sent', { name }), body: t('panels.statement.sentBody') };
    if (outcome === 'alreadySent') return { title: t('panels.statement.alreadySent', { name }) };
    action.setError(t(outcome === 'noRecipients' ? 'panels.statement.noAddress' : 'panels.statement.failed', { name }));
  }, { fallback: t('panels.statement.failed') });

  const download = () => void action.run(
    () => saveDownload(ownerAccountingApi.downloadVersionPdf(version.id, i18n.language), `${t('panels.statement.file')}-${period}.pdf`),
    { key: 'pdf', fallback: t('panels.statement.pdfFailed') },
  );

  return (
    <PanelFrame
      action={action}
      title={t('panels.statement.title', { name })}
      subtitle={[fullName, formatStayDate(`${period}-01`, i18n.language, { month: 'long', year: 'numeric' })].filter(Boolean).join(' · ')}
      submitLabel={t('panels.statement.submit')}
      onSubmit={canSend ? send : undefined}
      others={[{ key: 'pdf', label: t('panels.statement.pdf'), onClick: download }]}
    >
      <PanelAmount hint={t(version.closingBalance < 0 ? 'panels.statement.against' : 'panels.statement.inFavour')}>
        {formatCurrency(Math.abs(version.closingBalance), version.currency, i18n.language)}
      </PanelAmount>
      {!notice.pending ? <PanelNote>{t('panels.statement.alreadySent', { name })}</PanelNote>
        : notice.recipients.length === 0 ? <PanelNote tone="warn">{t('panels.statement.noAddress', { name })}</PanelNote> : (
          <>
            <PanelFacts facts={[{ label: t('panels.statement.email'), value: notice.recipients.join(', ') }]} />
            <Field label={t('panels.statement.message')}>
              <Textarea rows={4} maxLength={OWNER_MESSAGE_MAX} value={message} onChange={(event) => setMessage(event.target.value)} />
            </Field>
          </>
        )}
    </PanelFrame>
  );
}
