import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Ban, Pencil, X } from 'lucide-react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import { PageHeaderSheet } from '../page-header-actions';

beforeAll(async () => {
  await i18n.changeLanguage('it');
});

describe('PageHeaderSheet', () => {
  it('opens every action of the page in a sheet and closes with the one that is chosen', async () => {
    const pause = vi.fn();
    const remove = vi.fn();
    render(
      <MemoryRouter>
        <PageHeaderSheet
          items={[
            { label: 'Modifica', icon: Pencil, to: '/edit' },
            { label: 'Metti in pausa', icon: Ban, onClick: pause },
            { separator: true },
            { label: 'Elimina immobile', icon: X, danger: true, disabled: true, onClick: remove },
          ]}
        />
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Altre azioni' }));
    const sheet = screen.getByRole('dialog', { name: 'Altre azioni' });
    expect(within(sheet).getAllByRole('listitem').map((row) => row.textContent)).toEqual(['Modifica', 'Metti in pausa', 'Elimina immobile']);
    expect(within(sheet).getByRole('link', { name: 'Modifica' })).toHaveAttribute('href', '/edit');
    expect(within(sheet).getByRole('button', { name: 'Elimina immobile' })).toBeDisabled();

    fireEvent.click(within(sheet).getByRole('button', { name: 'Metti in pausa' }));
    expect(pause).toHaveBeenCalledTimes(1);
    expect(remove).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
