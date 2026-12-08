import { useContext } from 'react';
import { Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { WorkspaceContext } from '@/contexts/workspace-context';
import { isOrgBillingAdmin } from '@/lib/org-billing-admin';
import { useMarketingSender } from '@/queries/marketing-sender';

const ORG_SETTINGS_PATH = '/app/short-rent/settings/organization';

export function SenderNotice() {
  const { t } = useTranslation();
  const workspace = useContext(WorkspaceContext);
  const sender = useMarketingSender();
  if (!sender.data) return null;

  const { replyTo, complete, legalNameSet, registeredOfficeSet, contactSet } = sender.data;
  // Only an owner or an administrator of the organization can open its settings: the others are told whom to ask.
  const canEdit = workspace ? isOrgBillingAdmin(workspace.contexts) : false;
  const missing = [
    legalNameSet ? null : t('marketingHub.sender.missing.legalName'),
    registeredOfficeSet ? null : t('marketingHub.sender.missing.registeredOffice'),
    contactSet ? null : t('marketingHub.sender.missing.contact'),
  ].filter((item): item is string => item !== null);

  return (
    <div className="space-y-2" data-testid="marketing-sender">
      {complete ? null : (
        <Alert
          variant="warning"
          title={t('marketingHub.sender.incompleteTitle')}
          data-testid="marketing-sender-incomplete"
          action={
            canEdit ? (
              <Button asChild size="sm" variant="outline">
                <Link to={ORG_SETTINGS_PATH} data-testid="marketing-sender-settings">
                  <Settings aria-hidden="true" className="size-4" />
                  {t('marketingHub.sender.openSettings')}
                </Link>
              </Button>
            ) : undefined
          }
        >
          <p>{t('marketingHub.sender.incomplete', { name: sender.data.signedBy })}</p>
          {missing.length > 0 ? (
            <ul className="mt-1 list-disc space-y-0.5 pl-5">
              {missing.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
          {canEdit ? null : <p className="mt-1">{t('marketingHub.sender.askAdmin')}</p>}
        </Alert>
      )}
      <p className="break-words text-xs text-foreground/70" data-testid="marketing-sender-reply">
        {replyTo ? t('marketingHub.sender.replyTo', { address: replyTo }) : t('marketingHub.sender.noReply')}
      </p>
    </div>
  );
}
