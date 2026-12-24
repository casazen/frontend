import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import type { WorkItem } from '@/features/dashboard/lib/work-model';
import { PanelFrame } from '../panel-frame';
import { usePanelAction } from '../panel-context';
import { nextAfter, useTodayPanel } from '../use-today-panel';

const save = vi.hoisted(() => vi.fn());
vi.mock('@/hooks/use-workspace', () => ({ useWorkspace: () => ({ hasPermission: () => true }) }));
vi.mock('../guests/registry', () => ({
  guestPanels: [{ kind: 'test', matches: (item: WorkItem) => item.row.taskType === 'Test', Panel: TestPanel }],
}));

function TestPanel() {
  const action = usePanelAction();
  const [name, setName] = useState('');
  return (
    <PanelFrame action={action} submitLabel="Salva" onSubmit={() => void action.run(async () => { await save(name); return { title: 'Salvato' }; })}>
      <label htmlFor="name">Nome</label>
      <input id="name" value={name} onChange={(event) => setName(event.target.value)} data-panel-needed={name ? undefined : ''} />
    </PanelFrame>
  );
}

function work(id: string, taskType = 'Test'): WorkItem {
  return { row: { id, title: `Lavoro ${id}`, taskType, to: `/app/${id}` }, group: 'today', index: 0, propertyId: null, bookingId: null };
}

const onDetails = vi.fn();
function Harness({ items }: { items: WorkItem[] }) {
  const panel = useTodayPanel({ items, today: '2026-12-18', phone: false, onDetails });
  return <>{items.map((item) => <button key={item.row.id} type="button" onClick={() => panel.open(item)}>{item.row.id}</button>)}{panel.element}</>;
}

function show(items = [work('a'), work('b'), work('c', 'Other')]) {
  render(<QueryClientProvider client={new QueryClient()}><MemoryRouter><Harness items={items} /></MemoryRouter></QueryClientProvider>);
  fireEvent.click(screen.getByRole('button', { name: 'a' }));
}

describe('the panel of an activity', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
    save.mockReset().mockResolvedValue(undefined);
    onDetails.mockReset();
  });

  it('opens with the cursor on what is missing, and does not save without it', async () => {
    show();
    await waitFor(() => expect(screen.getByLabelText('Nome')).toHaveFocus());
    fireEvent.click(screen.getByTestId('panel-submit'));
    expect(save).not.toHaveBeenCalled();
    expect(screen.getByTestId('panel-error')).toHaveTextContent('Completa prima la parte evidenziata.');
  });

  it('keeps what was typed and says why when the save fails, and is never done without the answer', async () => {
    save.mockRejectedValue(new Error('down'));
    show();
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Leo' } });
    fireEvent.click(screen.getByTestId('panel-submit'));
    expect(await screen.findByTestId('panel-error')).toHaveTextContent('Non è stato salvato');
    expect(screen.getByLabelText('Nome')).toHaveValue('Leo');
    expect(screen.queryByTestId('panel-done')).not.toBeInTheDocument();
  });

  it('saves once for two quick taps', async () => {
    let finish = () => {};
    save.mockReturnValue(new Promise<void>((resolve) => { finish = resolve; }));
    show();
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Leo' } });
    fireEvent.submit(screen.getByTestId('panel-form'));
    fireEvent.submit(screen.getByTestId('panel-form'));
    expect(save).toHaveBeenCalledTimes(1);
    finish();
    expect(await screen.findByTestId('panel-done')).toBeInTheDocument();
  });

  it('goes to the next activity, and gives one without a panel to the details', async () => {
    show();
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Leo' } });
    fireEvent.click(screen.getByTestId('panel-submit'));
    fireEvent.click(await screen.findByTestId('panel-next'));
    expect(screen.getByRole('heading', { name: 'Lavoro b' })).toBeInTheDocument();
    expect(screen.getByLabelText('Nome')).toHaveValue('');
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Mia' } });
    fireEvent.click(screen.getByTestId('panel-submit'));
    fireEvent.click(await screen.findByTestId('panel-next'));
    expect(onDetails).toHaveBeenCalledWith(expect.objectContaining({ row: expect.objectContaining({ id: 'c' }) }));
    expect(screen.queryByTestId('today-panel')).not.toBeInTheDocument();
  });

  it('asks before throwing away what was typed', async () => {
    show();
    fireEvent.change(screen.getByLabelText('Nome'), { target: { value: 'Leo' } });
    fireEvent.keyDown(screen.getByLabelText('Nome'), { key: 'Escape' });
    fireEvent.click(await screen.findByRole('button', { name: 'Continua a scrivere' }));
    expect(screen.getByLabelText('Nome')).toHaveValue('Leo');
    fireEvent.keyDown(screen.getByLabelText('Nome'), { key: 'Escape' });
    fireEvent.click(await screen.findByRole('button', { name: 'Chiudi senza salvare' }));
    await waitFor(() => expect(screen.queryByTestId('today-panel')).not.toBeInTheDocument());
  });

  it('follows the order of the cards even after the list has changed', () => {
    const order = ['a', 'b', 'c'];
    expect(nextAfter([work('a'), work('c')], order, 'b', new Set())?.row.id).toBe('c');
    expect(nextAfter([work('a')], order, 'c', new Set())?.row.id).toBe('a');
    expect(nextAfter([work('a'), work('b')], order, 'b', new Set(['a']))).toBeUndefined();
  });
});
