import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { listWorkspaces } from '@/api/workspaces.api';
import { currentDemoWorkspace, selectWorkspace } from '@/lib/demo-workspace';
import { WorkspaceChoice } from '../workspace-choice';

vi.mock('@/hooks/use-feature-flags', () => ({ useFeatureFlags: () => ({ flags: { demoWorkspaces: true } }) }));
vi.mock('@/hooks/use-auth', () => ({ useAuth: () => ({ kind: 'auth0', isAuthenticated: true, user: { sub: 'test' } }) }));
vi.mock('@/api/workspaces.api', () => ({ listWorkspaces: vi.fn() }));

afterEach(() => { cleanup(); selectWorkspace(); });

function openPicker() {
  render(<QueryClientProvider client={new QueryClient()}>
    <WorkspaceChoice>Dashboard</WorkspaceChoice>
  </QueryClientProvider>);
}

const primary = { id: 'one', name: 'Primary', primary: true };
const demo = { id: 'two', name: 'Demo', primary: false };

it('waits for a selection before mounting the dashboard', async () => {
  vi.mocked(listWorkspaces).mockResolvedValue([primary, demo]);
  openPicker();
  const button = await screen.findByRole('button', { name: 'Demo' });
  expect(screen.queryByText('Dashboard')).toBeNull();
  fireEvent.click(button);
  expect(currentDemoWorkspace()).toBe('two');
  expect(await screen.findByText('Dashboard')).toBeTruthy();
});

it('discards a revoked selection and opens the only remaining workspace', async () => {
  selectWorkspace(demo);
  vi.mocked(listWorkspaces).mockResolvedValue([primary]);
  openPicker();
  expect(await screen.findByText('Dashboard')).toBeTruthy();
  expect(currentDemoWorkspace()).toBeUndefined();
});
