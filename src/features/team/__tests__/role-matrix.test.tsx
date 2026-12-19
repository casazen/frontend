import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import i18n from '@/i18n/config';
import type { OrgRoleInfo } from '@/types/org-team.types';
import { RoleMatrix } from '../role-matrix';

function role(name: OrgRoleInfo['role'], marketing: 'Yes' | 'Read' | 'No'): OrgRoleInfo {
  return {
    role: name,
    assignable: true,
    scopeSupported: false,
    permissionsByContext: {},
    capabilities: [
      { id: 'booking', group: 'short-rent', level: 'Yes' },
      { id: 'marketing', group: 'short-rent', level: marketing },
    ],
  } as OrgRoleInfo;
}

describe('RoleMatrix', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });
  afterEach(() => cleanup());

  it('RoleMatrix_MarketingCapability_IsNamedInWords', () => {
    render(<RoleMatrix roles={[role('Owner', 'Yes'), role('Collaborator', 'No')]} />);

    expect(within(screen.getByTestId('role-matrix-table')).getByText('Marketing')).toBeInTheDocument();
    expect(screen.queryByText('marketing')).not.toBeInTheDocument();
  });

  it('RoleMatrix_OnAPhone_ShowsTheRowsOfTheChosenRole', () => {
    render(<RoleMatrix roles={[role('Owner', 'Yes'), role('Collaborator', 'No')]} />);

    const byRole = within(screen.getByTestId('role-matrix-by-role'));
    expect(byRole.getByTestId('role-matrix-line-marketing')).toHaveTextContent('Sì');
    fireEvent.change(byRole.getByLabelText('Ruolo da confrontare'), { target: { value: 'Collaborator' } });
    expect(byRole.getByTestId('role-matrix-line-marketing')).toHaveTextContent('No');
    expect(byRole.getByTestId('role-matrix-line-booking')).toHaveTextContent('Sì');
  });
});
