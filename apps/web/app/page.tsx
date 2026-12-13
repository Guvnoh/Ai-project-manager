'use client';

import { AppShell } from '@/components/AppShell';
import { Brand } from '@/components/Brand';
import { LoginScreen } from '@/components/LoginScreen';
import { Spinner } from '@/components/ui';
import { AuthProvider, useAuth } from '@/lib/auth';
import { ToastProvider } from '@/lib/toast';
import { WorkspaceProvider } from '@/lib/workspace';

export default function HomePage() {
  return (
    <ToastProvider>
      <AuthProvider>
        <WorkspaceProvider>
          <Root />
        </WorkspaceProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

function Root() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="grid-paper grid min-h-screen place-items-center bg-paper px-6">
        <div className="flex flex-col items-center gap-5">
          <Brand />
          <Spinner size={20} />
          <p className="label-mono text-muted">Restoring session</p>
        </div>
      </div>
    );
  }

  return user ? <AppShell /> : <LoginScreen />;
}
