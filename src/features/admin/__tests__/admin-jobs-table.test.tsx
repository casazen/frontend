import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createElement } from 'react';
import i18n from '@/i18n/config';
import type { JobStatus } from '@/types';
import { AdminJobsTable } from '../components/admin-jobs-table';

function job(jobName: string, lastStatus: JobStatus['lastStatus']): JobStatus {
  return { jobName, cronExpression: '0 * * * *', lastRun: null, nextRun: null, lastStatus };
}

describe('AdminJobsTable', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('it');
  });

  it.each([
    ['Succeeded', 'Completato', 'lucide-circle-check'],
    ['Failed', 'Fallito', 'lucide-circle-alert'],
    ['Processing', 'In corso', 'lucide-hourglass'],
    ['Enqueued', 'In coda', 'lucide-clock'],
  ] as const)('AdminJobsTable_Last%s_IsAnIconAndItsWords', (status, words, iconClass) => {
    render(createElement(AdminJobsTable, { jobs: [job('sync-ical', status)], isLoading: false }));

    const badge = screen.getByText(words).parentElement;
    expect(badge?.querySelector('svg')).toHaveClass(iconClass);
    expect(badge?.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
  });
});
