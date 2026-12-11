import type { Metadata } from 'next';
import { AddProviderButton } from '@/components/admin/add-provider-button';
import { ProviderActions } from '@/components/admin/provider-actions';
import type { ProviderRow, ProviderType } from '@/components/admin/types';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  PageHeader,
  Pagination,
  Select,
  ShieldIcon,
  Table,
  Tabs,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from '@/components/ui';
import { serverApi } from '@/lib/api/server';
import type { Page } from '@/lib/api/types';
import { formatDate } from '@/lib/format';

export const metadata: Metadata = { title: 'Airlines and hotels' };

const STATUSES = ['active', 'inactive'] as const;

/**
 * Person 6B — every airline and hotel, active and inactive.
 *  - FLT-01 / HTL-01: create airline and hotel profiles (<AddProviderButton>)
 *  - ACC-13: create a moderator linked to exactly one provider (row action)
 *  - ACC-15: deactivate / reactivate a provider (row action)
 * Dynamic SSR: private admin data, always fresh. The tab, search and filter live in the URL.
 */
export default async function AdminProvidersPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; q?: string; status?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const type: ProviderType = sp.type === 'hotel' ? 'hotel' : 'airline';
  const q = sp.q?.trim() ?? '';
  const status = STATUSES.find((s) => s === sp.status) ?? '';
  const page = Math.max(1, Number(sp.page) || 1);

  const providers = await serverApi<Page<ProviderRow>>(`/admin/providers/${type}`, {
    query: { q, status, page, limit: 10 },
  });

  const href = (next: { type?: ProviderType; page?: number }) => {
    const params = new URLSearchParams();
    const t = next.type ?? type;
    if (t !== 'airline') params.set('type', t);
    // Switching tabs starts a fresh search.
    if (!next.type) {
      if (q) params.set('q', q);
      if (status) params.set('status', status);
      if (next.page && next.page > 1) params.set('page', String(next.page));
    }
    const query = params.toString();
    return `/admin/providers${query ? `?${query}` : ''}`;
  };
  const noun = type === 'airline' ? 'airline' : 'hotel';
  const filtered = Boolean(q || status);

  return (
    <>
      <PageHeader
        title="Airlines and hotels"
        description="Create providers, give each one a moderator, and deactivate providers that should not be bookable."
        actions={<AddProviderButton type={type} />}
      />

      <Tabs<ProviderType>
        label="Provider type"
        value={type}
        hrefFor={(t) => href({ type: t })}
        items={[
          { value: 'airline', label: 'Airlines' },
          { value: 'hotel', label: 'Hotels' },
        ]}
      />

      <form method="get" className="mb-6 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        {type === 'hotel' && <input type="hidden" name="type" value="hotel" />}
        <Input
          name="q"
          defaultValue={q}
          placeholder={type === 'airline' ? 'Search by name or code' : 'Search by name or city'}
          aria-label="Search"
        />
        <Select name="status" defaultValue={status} aria-label="Status">
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </Select>
        <Button type="submit">Search</Button>
      </form>

      {providers.items.length ? (
        <>
          <Table>
            <THead>
              <tr>
                <TH>Name</TH>
                <TH>{type === 'airline' ? 'Country' : 'Location'}</TH>
                <TH>Moderators</TH>
                <TH>Status</TH>
                <TH>Created</TH>
                <TH className="text-right">Actions</TH>
              </tr>
            </THead>
            <TBody>
              {providers.items.map((p) => (
                <TR key={p.id}>
                  <TD>
                    <span className="font-semibold text-ink">{p.name}</span>
                    {p.code && <span className="block text-xs text-ink-soft">Code {p.code}</span>}
                  </TD>
                  <TD>{p.location}</TD>
                  <TD>
                    {p.moderators.length ? (
                      <ul className="flex flex-col gap-1">
                        {p.moderators.map((m) => (
                          <li key={m.id}>
                            {m.name}
                            {m.status !== 'active' && <span className="text-xs text-ink-soft"> ({m.status})</span>}
                            <span className="block text-xs text-ink-soft">{m.email}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-sm text-ink-faint">None yet</span>
                    )}
                  </TD>
                  <TD>
                    <Badge tone={p.status === 'active' ? 'success' : 'neutral'}>{p.status}</Badge>
                  </TD>
                  <TD className="whitespace-nowrap">{formatDate(p.createdAt)}</TD>
                  <TD className="text-right">
                    <ProviderActions provider={p} />
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
          <Pagination page={providers.page} totalPages={providers.totalPages} hrefFor={(p) => href({ page: p })} />
        </>
      ) : (
        <EmptyState
          icon={<ShieldIcon className="size-6" />}
          title={filtered ? `No ${noun}s match` : `No ${noun}s yet`}
          description={filtered ? 'Try a different search or status.' : `Use “Add ${noun}” to create the first one.`}
        />
      )}
    </>
  );
}
