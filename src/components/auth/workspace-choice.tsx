import { useState, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { listWorkspaces, type WorkspaceOption } from '@/api/workspaces.api';
import { useAuth } from '@/hooks/use-auth';
import { useFeatureFlags } from '@/hooks/use-feature-flags';
import { savedWorkspace, selectWorkspace } from '@/lib/demo-workspace';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { CasaZenLogo } from '@/components/brand/casazen-mark';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export function WorkspaceChoice({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const { flags, isLoading } = useFeatureFlags();
  if (auth.kind !== 'auth0') return children;
  if (isLoading || auth.isLoading) return <LoadingScreen />;
  if (!auth.isAuthenticated || !flags.demoWorkspaces) return children;
  return <Picker key={auth.user && 'sub' in auth.user ? auth.user.sub : undefined}>{children}</Picker>;
}

function Picker({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const [ready, setReady] = useState(false);
  const query = useQuery({
    queryKey: ['login-workspaces', user && 'sub' in user ? user.sub : null],
    queryFn: async ({ signal }) => {
      // The parent Auth0 bridge registers the token provider after child effects.
      await Promise.resolve();
      const options = await listWorkspaces();
      const saved = options.find(item => item.id === savedWorkspace());
      if (!signal.aborted) selectWorkspace(saved);
      return { options, automatic: !!saved || options.length < 2 };
    },
    staleTime: Infinity,
    gcTime: 0,
    enabled: !ready,
  });

  function choose(item: WorkspaceOption) {
    selectWorkspace(item);
    setReady(true);
  }

  if (ready || query.data?.automatic) return children;
  if (query.isPending) return <LoadingScreen />;
  return (
    <div className="workspace-entry flex min-h-dvh flex-col items-center justify-center gap-6 px-4 py-10">
      <CasaZenLogo size={44} tone="dark" />
      <Card className="w-full max-w-3xl">
        <CardHeader>
          <CardTitle>{t('shared.workspaceChoice.title')}</CardTitle>
          <CardDescription>{t('shared.workspaceChoice.description')}</CardDescription>
        </CardHeader>
        <CardContent className="grid divide-y">
          {query.isError && <div role="alert">
            <p>{t('shared.workspaceChoice.error')}</p>
            <Button onClick={() => void query.refetch()}>{t('shared.workspaceChoice.retry')}</Button>
          </div>}
          {query.data?.options.map(item => (
            <Button key={item.id} variant="ghost" onClick={() => choose(item)}
              className="h-auto w-full justify-between gap-4 whitespace-normal py-4 text-left">
              <span className="min-w-0 break-words font-semibold">{item.name}</span>
              <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
            </Button>
          ))}
          <Button variant="ghost" onClick={logout}>{t('shared.workspaceChoice.logout')}</Button>
        </CardContent>
      </Card>
    </div>
  );
}
