import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { rememberOpener } from '@/components/shared/detail-drawer/detail-opener';
import { Button } from '@/components/ui/button';
import { PHONE_QUERY, useMediaQuery } from '@/hooks/use-media-query';
import { translateErrorCode } from '@/lib/api-errors';
import { useDeactivateActivation, useRequestFunctionChange, useUpdateActivationSettings } from '@/queries/use-marketplace';
import { connectionIsGone, formatDeclaredDay, formatInstantDay, formatWhen, type ActiveRow } from '../lib/active-model';
import { BUILT_IN_KIND, builtInKey, builtInStatusOf } from '../lib/built-in';
import { useOpenEntryDetails } from '../lib/use-entry-details';
import type { Integration } from '../lib/use-integrations';
import { ActiveTableRow, ManageMenu, ROW_BUTTON, type ManageAction } from './active-integrations-table';
import { DeactivateIntegrationDialog } from './deactivate-integration-dialog';
import { EntryPanel, EntrySheet } from './entry-panel';
import { EntryChip } from './entry-tile';
import { IntegrationSettingsDialog } from './integration-settings-dialog';
import { LicensedFunctionChangePanel } from './licensed-function-change-panel';
import { MarketplaceList, MarketplaceRow } from './marketplace-list';
import { MarketplaceStatusBadge } from './marketplace-status-badge';

type RowAction = 'settings' | 'deactivate' | 'change';

interface ActiveIntegrationRowProps {
  row: ActiveRow;
  fixTo: string | null;
  mayManage: boolean;
}

function actionsOf(row: ActiveRow, mayManage: boolean): RowAction[] {
  if (!mayManage || !row.activationId) return [];
  switch (row.kind) {
    case 'Channel':
    case 'Tool':
      return connectionIsGone(row) ? ['deactivate'] : ['settings', 'deactivate'];
    case 'Partner':
      return ['deactivate'];
    case 'LicensedFunction':
      return row.status === 'Active' || row.status === 'ToFix' ? ['change'] : [];
    default:
      return [];
  }
}

const ACTION_TEST_ID: Record<RowAction, string> = { settings: 'settings', change: 'change-request', deactivate: 'deactivate' };

function useActivationLines(row: ActiveRow, testId: string) {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const verified = formatInstantDay(row.verifiedAt, language);
  const declared = formatDeclaredDay(row.declaredAt, language, row.kind);
  const lastSync = formatWhen(row.lastSyncedAt, language, t);
  const changeRequested = formatInstantDay(row.health?.changeRequestedAt, language);
  const error = row.health?.error ?? null;
  const trust = row.verifiedAt
    ? verified ? t('marketplace.mine.card.verified', { date: verified }) : t('marketplace.mine.card.verifiedNoDate')
    : row.isDeclared
      ? declared ? t('marketplace.mine.card.declared', { date: declared }) : t('marketplace.mine.card.declaredNoDate')
      : null;
  const sync = lastSync ? t('marketplace.mine.card.lastSync', { when: lastSync }) : row.kind === 'Partner' ? null : t('marketplace.mine.card.neverSynced');

  return (
    <>
      {changeRequested ? <p data-testid={`${testId}-change`}>{t('marketplace.mine.card.changeRequested', { date: changeRequested })}</p> : null}
      {trust ? <p data-testid={`${testId}-trust`}>{trust}</p> : null}
      {sync ? <p className="text-xs text-muted-foreground" data-testid={`${testId}-sync`}>{sync}</p> : null}
      {error ? (
        <p className="text-xs font-medium text-danger-foreground wrap-break-word" data-testid={`${testId}-error`}>
          {error.message || translateErrorCode(error.code, t) || t('marketplace.mine.card.errorGeneric')}
        </p>
      ) : null}
      {row.health?.quota?.warn ? (
        <p className="text-xs font-medium text-warning-foreground" data-testid={`${testId}-quota`}>{t('marketplace.mine.card.quotaWarn')}</p>
      ) : null}
    </>
  );
}

/**
 * One activation of the Active tab (E09/F03/US02/T01 and T02, MKT-04, MKT-05, NF-57, NF-58): the name, where it is on, where it stands, and what is known about it and only that:
 * «declared by you on …» while only the host's word backs it («verified» only when the server says so), the last check (Europe/Rome), the problem in the words the server sent, the quota
 * warning and the date of a change that was asked for. A state that is not finished is never shown as «attiva». The menu changes the settings,
 * turns it off, or asks for a change of the license, each in a dialog that says its effect; every button of the row is shut while any request of the row is on its way.
 */
export function ActiveIntegrationRow({ row, fixTo, mayManage }: ActiveIntegrationRowProps) {
  const { t } = useTranslation();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const openDetails = useOpenEntryDetails();
  const [open, setOpen] = useState<RowAction | null>(null);
  const [managing, setManaging] = useState(false);
  const settings = useUpdateActivationSettings();
  const deactivate = useDeactivateActivation();
  const change = useRequestFunctionChange();
  const busy = settings.isPending || deactivate.isPending || change.isPending;
  const testId = `marketplace-active-${row.kind}-${row.code}-${row.property?.id ?? 'org'}`;
  const activationId = row.activationId;
  const lines = useActivationLines(row, testId);
  const where = row.property ? t('marketplace.mine.card.property', { name: row.property.name }) : t('marketplace.mine.card.wholeOrganization');
  const status = <MarketplaceStatusBadge of="activation" status={row.status} data-testid={`${testId}-status`} />;

  const start = (action: RowAction) => {
    setManaging(false);
    setOpen(action);
  };
  const actions = actionsOf(row, mayManage).map((action): ManageAction => ({
    id: action,
    label: t(`marketplace.change.menu.${action}`),
    onSelect: () => start(action),
    disabled: action === 'change' && !!row.health?.changeRequestedAt,
    danger: action === 'deactivate',
    testId: `${testId}-${ACTION_TEST_ID[action]}`,
  }));

  const dialogs = (
    <>
      {open === 'settings' && activationId && (row.kind === 'Channel' || row.kind === 'Tool') ? (
        <IntegrationSettingsDialog
          target={{ activationId, kind: row.kind, code: row.code, name: row.name, property: row.property }}
          update={settings}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open === 'deactivate' && activationId ? (
        <DeactivateIntegrationDialog
          target={{ activationId, kind: row.kind, code: row.code, name: row.name, property: row.property }}
          deactivate={deactivate}
          onClose={() => setOpen(null)}
        />
      ) : null}
      {open === 'change' && activationId ? (
        <LicensedFunctionChangePanel target={{ activationId, name: row.name, property: row.property }} request={change} onClose={() => setOpen(null)} />
      ) : null}
    </>
  );

  if (isPhone) {
    return (
      <>
        <MarketplaceRow
          testId={testId}
          openTestId={`${testId}-open`}
          name={row.name}
          detail={<span data-testid={`${testId}-property`}>{where}</span>}
          leading={<EntryChip name={row.name} />}
          trailing={status}
          onOpen={(event) => {
            rememberOpener(event.currentTarget);
            setManaging(true);
          }}
        />
        <EntrySheet open={managing} onClose={() => setManaging(false)} testId={`${testId}-sheet`}>
          <EntryPanel title={row.name} footer={false}>
            <div className="flex"><MarketplaceStatusBadge of="activation" status={row.status} /></div>
            <div className="space-y-1 text-[13px]">{lines}</div>
            <MarketplaceList>
              {fixTo ? <MarketplaceRow name={t('marketplace.mine.card.fix')} to={fixTo} openTestId={`${testId}-fix`} /> : null}
              <MarketplaceRow
                name={t('marketplace.mine.card.details')}
                openTestId={`${testId}-details`}
                onOpen={(event) => {
                  setManaging(false);
                  openDetails(row, row.property?.id ?? null, event.currentTarget);
                }}
              />
              {actions.map((action) => (
                <MarketplaceRow
                  key={action.id}
                  name={action.label}
                  detail={action.disabled ? t('marketplace.mine.card.changeAlreadyAsked') : action.danger ? t('marketplace.mine.card.deactivateHint') : undefined}
                  onOpen={action.disabled ? undefined : action.onSelect}
                  openTestId={action.testId}
                />
              ))}
            </MarketplaceList>
          </EntryPanel>
        </EntrySheet>
        {dialogs}
      </>
    );
  }

  return (
    <ActiveTableRow
      testId={testId}
      name={row.name}
      where={where}
      whereTestId={`${testId}-property`}
      status={status}
      activation={lines}
      actions={
        <>
          {fixTo ? (
            busy ? (
              <Button type="button" size="sm" className={ROW_BUTTON} disabled data-testid={`${testId}-fix`}>
                {t('marketplace.mine.card.fix')}
              </Button>
            ) : (
              <Button asChild size="sm" className={ROW_BUTTON}>
                <Link to={fixTo} aria-label={t('marketplace.mine.card.fixAria', { name: row.name })} data-testid={`${testId}-fix`}>
                  {t('marketplace.mine.card.fix')}
                </Link>
              </Button>
            )
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={ROW_BUTTON}
            disabled={busy}
            onClick={(event) => openDetails(row, row.property?.id ?? null, event.currentTarget)}
            aria-label={t('marketplace.mine.card.detailsAria', { name: row.name })}
            data-testid={`${testId}-details`}
          >
            {t('marketplace.mine.card.details')}
          </Button>
          <ManageMenu name={row.name} actions={actions} disabled={busy} testId={`${testId}-actions`} />
          {dialogs}
        </>
      }
    />
  );
}

export function BuiltInIntegrationRow({ integration }: { integration: Integration }) {
  const { t, i18n } = useTranslation();
  const checked = formatWhen(integration.checkedAt ?? null, i18n.language, t);
  const navigate = useNavigate();
  const isPhone = useMediaQuery(PHONE_QUERY);
  const openDetails = useOpenEntryDetails();
  const key = builtInKey(integration.id);
  const testId = `marketplace-integration-${integration.id}`;
  const name = t(`${key}.title`);
  const chip = t(`${key}.initials`);
  const entry = { kind: BUILT_IN_KIND, code: integration.id };
  const status = builtInStatusOf(integration.status);
  const pill = status ? <MarketplaceStatusBadge of="activation" status={status} data-testid={`${testId}-status`} /> : null;
  const where = t('marketplace.mine.card.included');

  if (isPhone) {
    return (
      <MarketplaceRow
        testId={testId}
        openTestId={`${testId}-details`}
        name={name}
        detail={where}
        leading={<EntryChip name={chip} />}
        trailing={pill}
        onOpen={(event) => openDetails(entry, null, event.currentTarget)}
      />
    );
  }

  return (
    <ActiveTableRow
      testId={testId}
      name={name}
      chip={chip}
      where={where}
      status={pill}
      activation={
        <>
          <p>{t(`${key}.detail`, { count: integration.count ?? 0 })}</p>
          {checked ? <p className="text-xs text-muted-foreground" data-testid={`${testId}-sync`}>{t('marketplace.mine.card.lastSync', { when: checked })}</p> : null}
        </>
      }
      actions={
        <>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={ROW_BUTTON}
            onClick={(event) => openDetails(entry, null, event.currentTarget)}
            aria-label={t('marketplace.mine.card.detailsAria', { name })}
            data-testid={`${testId}-details`}
          >
            {t('marketplace.mine.card.details')}
          </Button>
          <ManageMenu
            name={name}
            testId={`${testId}-actions`}
            actions={[{ id: 'settings', label: t('marketplace.change.menu.settings'), onSelect: () => void navigate(integration.href), testId: `${testId}-settings` }]}
          />
        </>
      }
    />
  );
}
