import type { Metadata } from 'next';
import { AccountActions } from '@/components/admin/account-actions';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  PageHeader,
  Pagination,
  Select,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
  UserIcon,
  type Tone,
} from '@/components/ui';
import { serverApi } from '@/lib/api/server';
import type { AccountStatus, Page, Role, User } from '@/lib/api/types';
import { ROLE_LABEL } from '@/lib/auth/roles';
import { formatDate, formatRelative } from '@/lib/format';

export const metadata: Metadata = { title: 'Accounts' };

const ROLES: Role[] = ['user', 'airline_moderator', 'hotel_moderator', 'admin'];
const STATUSES: AccountStatus[] = ['active', 'suspended', 'deactivated'];

const STATUS_TONE: Record<AccountStatus, Tone> = {
  active: 'success',
  suspended: 'danger',
  deactivated: 'neutral',
};

/**
 * Person 6B — ACC-14: every account, searchable by name or email and filterable by role and status.
 * Row actions (suspend / reactivate / reset password) are in <AccountActions>, a Client Component.
 * Rendered on the server (dynamic SSR): the list is private admin data and must always be fresh.
 */
export default async function AdminAccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; role?: string; status?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const q = sp.q?.trim() ?? '';
  const role = ROLES.find((r) => r === sp.role) ?? '';
  const status = STATUSES.find((s) => s === sp.status) ?? '';
  const page = Math.max(1, Number(sp.page) || 1);

  const accounts = await serverApi<Page<User>>('/admin/accounts', {
    query: { q, role, status, page, limit: 10 },
  });

  const href = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (role) params.set('role', role);
    if (status) params.set('status', status);
    if (p > 1) params.set('page', String(p));
    const query = params.toString();
    return `/admin/accounts${query ? `?${query}` : ''}`;
  };
  const filtered = Boolean(q || role || status);

  return (
    <>
      <PageHeader
        title="Accounts"
        description="Search travellers, moderators and administrators, and manage their access."
      />

      {/* A plain GET form: submitting it updates the URL, and the page re-renders on the server. */}
      <form method="get" className="mb-6 grid gap-3 sm:grid-cols-[1fr_auto_auto_auto]">
        <Input name="q" defaultValue={q} placeholder="Search by name or email" aria-label="Search by name or email" />
        <Select name="role" defaultValue={role} aria-label="Role">
          <option value="">All roles</option>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </Select>
        <Select name="status" defaultValue={status} aria-label="Status">
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s[0].toUpperCase() + s.slice(1)}
            </option>
          ))}
        </Select>
        <Button type="submit">Search</Button>
      </form>

      {accounts.items.length ? (
        <>
          <Table>
            <THead>
              <tr>
                <TH>Name</TH>
                <TH>Role</TH>
                <TH>Status</TH>
                <TH>Joined</TH>
                <TH>Last login</TH>
                <TH className="text-right">Actions</TH>
              </tr>
            </THead>
            <TBody>
              {accounts.items.map((account) => (
                <TR key={account.id}>
                  <TD>
                    <span className="font-semibold text-ink">{account.name}</span>
                    <span className="block text-xs text-ink-soft">{account.email}</span>
                  </TD>
                  <TD>
                    {ROLE_LABEL[account.role]}
                    {account.mustChangePassword && (
                      <span className="block text-xs text-ink-soft">Must change password</span>
                    )}
                  </TD>
                  <TD>
                    <Badge tone={STATUS_TONE[account.status]}>{account.status}</Badge>
                  </TD>
                  <TD className="whitespace-nowrap">{formatDate(account.createdAt)}</TD>
                  <TD className="whitespace-nowrap">
                    {account.lastLoginAt ? formatRelative(account.lastLoginAt) : 'Never'}
                  </TD>
                  <TD className="text-right">
                    <AccountActions
                      account={{ id: account.id, name: account.name, role: account.role, status: account.status }}
                    />
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
          <Pagination page={accounts.page} totalPages={accounts.totalPages} hrefFor={href} />
        </>
      ) : (
        <EmptyState
          icon={<UserIcon className="size-6" />}
          title={filtered ? 'No accounts match' : 'No accounts yet'}
          description={filtered ? 'Try a different search, role or status.' : 'New accounts will appear here.'}
        />
      )}
    </>
  );
}
