import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import i18n from '@/i18n/config';
import type { JobStatus } from '@/types';
import { AdminJobsTable } from '../components/admin-jobs-table';

function job(jobName: string, lastStatus: JobStatus['lastStatus']): JobStatus {
  return { jobName, cronExpression: '0 * * * *', lastRun: null, nextRun: null, lastStatus };
}

const show = (jobs: JobStatus[], url = '/app/admin/jobs') =>
  render(<MemoryRouter initialEntries={[url]}><AdminJobsTable jobs={jobs} isLoading={false} /></MemoryRouter>);
const names = () => screen.getAllByRole('rowheader').map((cell) => cell.textContent);

describe('AdminJobsTable', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  it.each([
    ['Succeeded', 'Completato', 'lucide-check'],
    ['Failed', 'Fallito', 'lucide-triangle-alert'],
    ['Processing', 'In corso', 'lucide-refresh-cw'],
    ['Enqueued', 'In coda', 'lucide-clock'],
  ] as const)('AdminJobsTable_Last%s_IsAnIconAndItsWords', (status, words, iconClass) => {
    show([job('sync-ical', status)]);

    const badge = within(screen.getByRole('table')).getByText(words).parentElement;
    expect(badge?.querySelector('svg')).toHaveClass(iconClass);
    expect(badge?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });

  it('puts failed jobs first without changing the source order and lets the pill be pressed and released', () => {
    const jobs = [job('mail', 'Succeeded'), job('billing', 'Failed')];
    show(jobs);
    expect(names()).toEqual(['billing', 'mail']);
    expect(jobs[0].jobName).toBe('mail');

    const pill = screen.getByRole('button', { name: /Processi non riusciti\s*1/ });
    expect(within(screen.getByTestId('list-chips')).getAllByRole('button')).toEqual([pill]);
    fireEvent.click(pill);
    expect(pill).toHaveAttribute('aria-pressed', 'true');
    expect(names()).toEqual(['billing']);
    fireEvent.click(pill);
    expect(names()).toEqual(['billing', 'mail']);
  });

  it('says what a job does under its code, and finds it by those words', () => {
    show([job('fiscal-sdi-status', 'Succeeded'), job('new-job', 'Succeeded')], '/app/admin/jobs?q=esiti');
    expect(names()).toEqual(['fiscal-sdi-statusEsiti SDI']);
  });

  it('opens on the failed jobs from the link of the dashboard', () => {
    show([job('mail', 'Succeeded'), job('billing', 'Failed')], '/app/admin/jobs?result=failed');
    expect(names()).toEqual(['billing']);
  });
});
