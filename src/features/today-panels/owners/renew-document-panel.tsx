import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SharedOwnerDocument } from '@/api/owner-collaboration.api';
import { Dropzone } from '@/components/ui/dropzone';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { AutomationProposal } from '@/features/automation/automation-proposal';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { useWorkspace } from '@/hooks/use-workspace';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { addDays, formatStayDate } from '@/lib/stay-dates';
import { useRenewOwnerDocument, useSharedOwnerDocuments, useWithdrawOwnerDocument } from '@/queries/use-owner-collaboration';
import { usePanel, usePanelAction } from '../panel-context';
import { PanelFrame } from '../panel-frame';
import { PanelFacts, PanelNote } from '../panel-parts';
import { AskOwner } from './ask-owner';

const FILE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
const MAX_FILE_BYTES = 10 * 1024 * 1024;

export default function RenewDocumentPanel({ item }: { item: WorkItem }) {
  const { t } = useTranslation();
  const { contexts } = useWorkspace();
  const admin = isOrgBillingAdmin(contexts);
  const documents = useSharedOwnerDocuments(undefined, admin);
  if (!admin) return <PanelFrame><PanelNote>{t('panels.owner.adminOnly')}</PanelNote></PanelFrame>;
  if (!documents.data) return <PanelFrame loading={documents.isLoading} failed={documents.isError && { onRetry: () => void documents.refetch() }} />;
  const versionId = item.row.source?.activity?.entityId;
  const shared = documents.data.find(({ document }) => document.versions.some((version) => version.id === versionId));
  return shared?.visible ? <RenewDocument shared={shared} versionId={versionId} /> : <PanelFrame><PanelNote>{t('panels.ownerDocument.gone')}</PanelNote></PanelFrame>;
}

function RenewDocument({ shared, versionId }: { shared: SharedOwnerDocument; versionId: string | undefined }) {
  const { t, i18n } = useTranslation();
  const { today, setDirty, done } = usePanel();
  const action = usePanelAction();
  const renew = useRenewOwnerDocument();
  const withdraw = useWithdrawOwnerDocument();
  const { document, ownerName: name } = shared;
  const expiresOn = document.expiresOn ?? null;
  const [mode, setMode] = useState<'renew' | 'ask' | 'withdraw'>('renew');
  const [file, setFile] = useState<File | null>(null);
  const [from, setFrom] = useState(expiresOn && expiresOn >= today ? addDays(expiresOn, 1) : today);
  const [until, setUntil] = useState('');
  const day = (value: string) => formatStayDate(value, i18n.language, { day: 'numeric', month: 'long', year: 'numeric' });
  const title = t('panels.ownerDocument.title', { document: document.title });

  if (mode === 'ask') {
    return (
      <AskOwner name={name} title={title} onBack={() => setMode('renew')} question={{
        ownerId: document.propertyOwnerId, topic: 'document', documentId: document.id,
        subject: t('panels.ownerDocument.askSubject', { document: document.title }).slice(0, 160),
        body: expiresOn ? t('panels.ownerDocument.askBody', { document: document.title, date: day(expiresOn) }) : t('panels.ownerDocument.askBodyNoDate', { document: document.title }),
      }} />
    );
  }

  if (mode === 'withdraw') {
    const remove = () => void action.run(async () => {
      await withdraw.mutateAsync(document.id);
      return { title: t('panels.ownerDocument.withdrawn'), body: t('panels.ownerDocument.withdrawnBody', { name }) };
    });
    return (
      <PanelFrame action={action} title={title} submitLabel={t('panels.ownerDocument.withdrawSubmit')} submitVariant="destructive" onSubmit={remove}
        others={[{ label: t('panels.owner.back'), onClick: () => setMode('renew') }]}>
        <PanelNote tone="warn">{t('panels.ownerDocument.withdrawWarn', { name })}</PanelNote>
      </PanelFrame>
    );
  }

  const choose = ([chosen]: File[]) => {
    if (!FILE_TYPES.includes(chosen.type) || chosen.size > MAX_FILE_BYTES) {
      action.setError(t('panels.ownerDocument.fileRefused'));
      return;
    }
    action.setError(null);
    setFile(chosen);
    setDirty(true);
  };
  const save = () => void action.run(async () => {
    if (!file) return;
    if (from && until < from) {
      action.setError(t('panels.ownerDocument.wrongDates'));
      return;
    }
    await renew.mutateAsync({ documentId: document.id, file, effectiveFrom: from || undefined, expiresOn: until });
    return {
      title: t('panels.ownerDocument.saved'),
      body: from > today ? t('panels.ownerDocument.savedLater', { name, date: day(from) }) : t('panels.ownerDocument.savedBody', { name }),
    };
  });

  return (
    <PanelFrame
      action={action}
      title={title}
      subtitle={[t('panels.ownerDocument.shared', { name }), document.propertyName].filter(Boolean).join(' · ')}
      submitLabel={t('panels.ownerDocument.submit')}
      onSubmit={save}
      others={[
        { label: t('panels.ownerDocument.ask', { name }), onClick: () => setMode('ask') },
        { label: t('panels.ownerDocument.withdraw'), onClick: () => setMode('withdraw'), variant: 'ghost' },
      ]}
    >
      <AutomationProposal kind="ownerDocuments" subjectId={versionId} onSent={() => done({ title: t('panels.owner.asked', { name }) })} />
      {expiresOn ? <PanelFacts facts={[{ label: document.title, value: t(expiresOn < today ? 'panels.ownerDocument.expired' : 'panels.ownerDocument.validUntil', { date: day(expiresOn) }) }]} /> : null}
      <div data-panel-needed={file ? undefined : ''}>
        <Dropzone multiple={false} accept={FILE_TYPES} onFiles={choose} title={file?.name ?? t('panels.ownerDocument.drop')}
          buttonLabel={t(file ? 'panels.ownerDocument.change' : 'panels.ownerDocument.choose')} hint={t('panels.ownerDocument.types')} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t('panels.ownerDocument.from')}><Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></Field>
        <Field label={t('panels.ownerDocument.until')}>
          <Input type="date" value={until} min={from || today} onChange={(event) => setUntil(event.target.value)} data-panel-needed={until ? undefined : ''} />
        </Field>
      </div>
      <PanelNote>{t('panels.ownerDocument.portal', { name })}</PanelNote>
    </PanelFrame>
  );
}
