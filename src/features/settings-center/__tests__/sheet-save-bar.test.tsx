import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18n from '@/i18n/config';
import { SheetSaveBar } from '../property-sheet/sheet-save-bar';

const noop = () => undefined;

beforeAll(async () => {
  await i18n.changeLanguage('it');
});
afterEach(async () => {
  cleanup();
  await i18n.changeLanguage('it');
});

describe('SheetSaveBar', () => {
  it('says who made the last change and when, with the date of the page language', async () => {
    render(<SheetSaveBar changes={[]} saving={false} onCancel={noop} onSave={noop} lastChange={{ updatedAt: '2026-12-12T09:00:00Z', updatedBy: { userId: 'u1', displayName: 'Marta R.' } }} />);
    expect(screen.getByTestId('sheet-save-bar')).toHaveTextContent('Tutto salvato');
    expect(screen.getByTestId('sheet-last-change')).toHaveTextContent('Ultima modifica: Marta R., 12/12/2026');
    await i18n.changeLanguage('en');
    expect(await screen.findByText('Last change: Marta R., 12/12/2026')).toBeInTheDocument();
  });

  it('shows only the date when the author has no name', () => {
    render(<SheetSaveBar changes={[]} saving={false} onCancel={noop} onSave={noop} lastChange={{ updatedAt: '2026-12-12T09:00:00Z', updatedBy: { userId: 'u1', displayName: null } }} />);
    expect(screen.getByTestId('sheet-last-change')).toHaveTextContent(/^Ultima modifica: 12\/12\/2026$/);
  });

  it('shows no last change when the settings were never saved', () => {
    render(<SheetSaveBar changes={[]} saving={false} onCancel={noop} onSave={noop} lastChange={{ updatedAt: null, updatedBy: { userId: 'u1', displayName: 'Marta R.' } }} />);
    expect(screen.queryByTestId('sheet-last-change')).not.toBeInTheDocument();
  });

  it('keeps Annulla and Salva disabled while nothing changed', () => {
    render(<SheetSaveBar changes={[]} saving={false} onCancel={noop} onSave={noop} />);
    expect(screen.getByRole('button', { name: 'Annulla' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Salva' })).toBeDisabled();
  });

  it('lists the unsaved changes and blocks Salva while saving or when the save is not allowed', () => {
    const onSave = vi.fn();
    const { rerender } = render(<SheetSaveBar changes={['Soglia']} saving={false} onCancel={noop} onSave={onSave} />);
    expect(screen.getByTestId('sheet-save-bar')).toHaveTextContent('Modifiche non salvateSoglia');
    fireEvent.click(screen.getByRole('button', { name: 'Salva' }));
    expect(onSave).toHaveBeenCalledOnce();
    rerender(<SheetSaveBar changes={['Soglia']} saving onCancel={noop} onSave={onSave} />);
    expect(screen.getByRole('button', { name: 'Salvataggio…' })).toBeDisabled();
    rerender(<SheetSaveBar changes={['Soglia']} saving={false} onCancel={noop} onSave={onSave} saveBlocked />);
    expect(screen.getByRole('button', { name: 'Salva' })).toBeDisabled();
  });

  it('shows the error of the last save', () => {
    render(<SheetSaveBar changes={['Soglia']} saving={false} onCancel={noop} onSave={noop} error="Non siamo riusciti a salvare. Riprova." />);
    expect(screen.getByRole('alert')).toHaveTextContent('Non siamo riusciti a salvare. Riprova.');
  });
});
