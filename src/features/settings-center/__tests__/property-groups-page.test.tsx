import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { WorkspaceContext, type WorkspaceContextValue } from '@/contexts/workspace-context';
import { PropertyGroupsPage } from '../pages/property-groups-page';

const save = vi.fn();
const remove = vi.fn();
const saveCodes = vi.fn();
vi.mock('@/queries/use-properties', () => ({
  useProperties: () => ({
    isPending: false,
    data: [
      { id: 'p1', name: 'Villa Test', shortCode: 'VUL', groupId: 'g1' },
      { id: 'p2', name: 'Casa Prova', shortCode: null, groupId: null },
    ],
  }),
}));
vi.mock('@/queries/use-property-sheet', () => ({
  usePropertyGroups: () => ({ isPending: false, isError: false, data: [{ id: 'g1', name: 'Lago di prova', color: '#2F6F73', sortOrder: 0, propertyCount: 1 }] }),
  useSavePropertyGroup: () => ({ mutate: save, isPending: false, isError: false }),
  useDeletePropertyGroup: () => ({ mutate: remove, isPending: false, isError: false }),
  useSavePlannerIdentities: () => ({ mutate: saveCodes, isPending: false, isError: false }),
}));

const workspace = (canWrite: boolean): WorkspaceContextValue => ({
  contexts: [{ contextKey: 'short-rent', roleKey: 'property_owner', displayName: 'short-rent', permissions: [], defaultRoute: '/app/short-rent' }],
  activeContext: 'short-rent',
  isReady: true,
  setActiveContext: () => undefined,
  hasPermission: (_context, permission) => canWrite && permission === 'property.write',
  getDefaultRoute: (key) => `/app/${key}`,
});

function renderPage(canWrite = true) {
  return render(
    <MemoryRouter>
      <WorkspaceContext.Provider value={workspace(canWrite)}>
        <PropertyGroupsPage />
      </WorkspaceContext.Provider>
    </MemoryRouter>,
  );
}

describe('PropertyGroupsPage', () => {
  beforeAll(async () => {
    await i18n.changeLanguage('it');
  });
  beforeEach(() => {
    save.mockReset();
    remove.mockReset();
    saveCodes.mockReset();
  });

  it('PropertyGroupsPage_ListsGroupsWithCountAndCodes', () => {
    renderPage();
    expect(screen.getByTestId('property-group-g1')).toHaveTextContent('Lago di prova');
    expect(screen.getByTestId('property-group-g1')).toHaveTextContent('1 immobile · VUL');
    expect(screen.getByTestId('property-code-p1')).toHaveValue('VUL');
    expect(screen.getByTestId('property-group-of-p1')).toHaveValue('g1');
    expect(screen.getByRole('link', { name: 'Casa Prova' })).toHaveAttribute('href', '/app/settings/properties/p2/general');
  });

  it('PropertyGroupsPage_CodesOfManyProperties_AreSavedTogetherAndNeverTwice', () => {
    renderPage();
    const code = screen.getByTestId('property-code-p2');
    fireEvent.change(code, { target: { value: 'vul' } });
    expect(code).toHaveValue('VUL');
    expect(code).toBeInvalid();
    expect(screen.getByTestId('sheet-save')).toBeDisabled();
    fireEvent.change(code, { target: { value: 'cas' } });
    fireEvent.change(screen.getByTestId('property-group-of-p2'), { target: { value: 'g1' } });
    fireEvent.click(screen.getByTestId('sheet-save'));
    expect(saveCodes).toHaveBeenCalledWith([{ id: 'p2', body: { shortCode: 'CAS', plannerName: null, groupId: 'g1' } }]);
  });

  it('PropertyGroupsPage_NewGroup_RequiresNameThenSaves', () => {
    renderPage();
    fireEvent.click(screen.getByTestId('property-groups-new'));
    fireEvent.click(screen.getByRole('button', { name: 'Salva il gruppo' }));
    expect(screen.getByText('Scrivi il nome del gruppo.')).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Nome del gruppo'), { target: { value: ' Montagna ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salva il gruppo' }));
    expect(save).toHaveBeenCalledWith({ id: undefined, body: { name: 'Montagna', color: '#2F6F73' } }, expect.anything());
  });

  it('PropertyGroupsPage_Delete_AsksConfirmation', () => {
    renderPage();
    fireEvent.click(screen.getByTestId('property-group-g1-delete'));
    expect(remove).not.toHaveBeenCalled();
    expect(screen.getByText('Gli immobili del gruppo restano, senza gruppo.')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('property-group-g1-confirm'));
    expect(remove).toHaveBeenCalledWith('g1');
  });

  it('PropertyGroupsPage_ReadOnly_HidesActions', () => {
    renderPage(false);
    expect(screen.queryByTestId('property-groups-new')).toBeNull();
    expect(screen.queryByTestId('property-group-g1-delete')).toBeNull();
    expect(screen.getByTestId('property-code-p1')).toBeDisabled();
    expect(screen.queryByTestId('sheet-save-bar')).toBeNull();
  });
});
