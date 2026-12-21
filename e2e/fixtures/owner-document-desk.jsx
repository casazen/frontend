import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '../../src/i18n/config';
import '../../src/styles/globals.css';
import { AuthAppProviders } from '../../src/contexts/auth-bridge';
import { WorkspaceContext } from '../../src/contexts/workspace-context';
import { FeatureFlagsProvider } from '../../src/contexts/feature-flags-provider';
import { OwnerInvoicesPage } from '../../src/features/owner-invoices/owner-invoices-page';

const account = { contextKey: 'account', roleKey: 'org_owner', permissions: ['org.billing.manage'], defaultRoute: '/app/account' };
const workspace = {
  contexts: [account], activeContext: 'account', isReady: true, setActiveContext: () => {},
  hasPermission: (key) => account.permissions.includes(key), getDefaultRoute: () => '/app/account',
};
createRoot(document.getElementById('root')).render(
  <AuthAppProviders>
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <WorkspaceContext.Provider value={workspace}>
        <FeatureFlagsProvider>
          <MemoryRouter initialEntries={['/app/account/owner-invoices' + location.search]}>
            <main className="mx-auto max-w-5xl p-4 sm:p-6">
              <Routes><Route path="/app/account/owner-invoices" element={<OwnerInvoicesPage />} /></Routes>
            </main>
          </MemoryRouter>
        </FeatureFlagsProvider>
      </WorkspaceContext.Provider>
    </QueryClientProvider>
  </AuthAppProviders>,
);
