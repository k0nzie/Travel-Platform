import type { ReactNode } from 'react';
import { RequireAuth } from '@/lib/auth/require-auth';

export default function ConfirmationLayout({ children }: { children: ReactNode }) {
  return (
    <RequireAuth roles={['user']}>
      <div className="person3">{children}</div>
    </RequireAuth>
  );
}
