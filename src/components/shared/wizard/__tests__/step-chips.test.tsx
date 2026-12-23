import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import '@/i18n/config';
import { StepChips } from '../step-chips';

const STEPS = [{ id: 'who', label: 'Chi' }, { id: 'role', label: 'Ruolo' }, { id: 'review', label: 'Riepilogo' }];

describe('StepChips', () => {
  it('leads back to the steps done, never ahead', () => {
    const onStepSelect = vi.fn();
    render(<StepChips steps={STEPS} current={1} onStepSelect={onStepSelect} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: /1 · Chi/ }));
    expect(onStepSelect).toHaveBeenCalledWith(0);
    expect(screen.getByText(/2 · Ruolo/)).toHaveAttribute('aria-current', 'step');
  });

  it('has no buttons while the flow cannot move', () => {
    render(<StepChips steps={STEPS} current={2} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
