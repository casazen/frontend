import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { LoadingScreen } from '@/components/shared/loading-screen';
import { shortRentPathOf } from '@/config/unified-navigation';
import { useMovedPagePath } from '@/hooks/use-moved-page-path';

/**
 * The old addresses in Amministrazione of the pages that moved to Affitti brevi (Proprietari, Chiusura mensile, Fatture emesse) lead to
 * the new ones, query and hash kept, so the links of the e-mails and of the notifications keep working. Before the administration
 * draws its shell, so the sidebar does not flash. A user who does not work in Affitti brevi keeps the page where it was.
 */
export function MovedPagesRedirect({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { pathname, search, hash } = useLocation();
  const { ready, moved } = useMovedPagePath();
  if (!shortRentPathOf(pathname)) return <>{children}</>;
  if (!ready) return <LoadingScreen message={t('shared.auth.loadingWorkspace')} />;
  if (!moved) return <>{children}</>;
  return <Navigate to={`${shortRentPathOf(pathname)}${search}${hash}`} replace />;
}
