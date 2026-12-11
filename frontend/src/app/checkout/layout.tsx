import type { ReactNode } from 'react';
import { RequireAuth } from '@/lib/auth/require-auth';

/** Bookings are for traveller accounts only (ACC-11). */
export default function Layout({ children }: { children: ReactNode }) {
  return <RequireAuth roles={['user']}>{children}</RequireAuth>;
}
