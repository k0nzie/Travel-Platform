import type { Metadata } from 'next';
import {
  Alert,
  Badge,
  BellIcon,
  Button,
  EmptyState,
  Field,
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
  type Tone,
} from '@/components/ui';
import { serverApi } from '@/lib/api/server';
import type { Page } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'Audit log' };

/** Every action the backend records (AuditAction in the audit module), with a readable label. */
const ACTIONS: Array<{ value: string; label: string; tone: Tone }> = [
  { value: 'user.suspended', label: 'User suspended', tone: 'danger' },
  { value: 'user.reactivated', label: 'User reactivated', tone: 'success' },
  { value: 'user.password_reset', label: 'Password reset', tone: 'info' },
  { value: 'moderator.created', label: 'Moderator created', tone: 'brand' },
  { value: 'moderator.suspended', label: 'Moderator suspended', tone: 'danger' },
  { value: 'moderator.reactivated', label: 'Moderator reactivated', tone: 'success' },
  { value: 'provider.created', label: 'Provider created', tone: 'brand' },
  { value: 'provider.deactivated', label: 'Provider deactivated', tone: 'danger' },
  { value: 'provider.reactivated', label: 'Provider reactivated', tone: 'success' },
  { value: 'content.hidden', label: 'Content hidden', tone: 'signal' },
  { value: 'content.unhidden', label: 'Content unhidden', tone: 'success' },
  { value: 'content.deleted', label: 'Content deleted', tone: 'danger' },
  { value: 'report.dismissed', label: 'Report dismissed', tone: 'neutral' },
  { value: 'report.resolved', label: 'Report resolved', tone: 'success' },
];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

interface AuditEntry {
  id: string;
  actorId: { id: string; name: string; email: string; role: string } | null;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  reason?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

/**
 * Person 6B — GEN-07: every important administrative action (suspensions, password resets,
 * moderator and provider changes, content moderation), newest first. Read-only.
 * Dynamic SSR: private admin data, always fresh; filters live in the URL.
 */
export default async function AdminAuditLogPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; from?: string; to?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const action = ACTIONS.find((a) => a.value === sp.action)?.value ?? '';
  const from = sp.from && ISO_DATE.test(sp.from) ? sp.from : '';
  const to = sp.to && ISO_DATE.test(sp.to) ? sp.to : '';
  const page = Math.max(1, Number(sp.page) || 1);
  const rangeError = from && to && from > to ? '“From” must be on or before “To”.' : null;

  const entries = rangeError
    ? null
    : await serverApi<Page<AuditEntry>>('/admin/audit-logs', {
        // "To" includes that whole day.
        query: { action, from, to: to ? `${to}T23:59:59.999Z` : '', page, limit: 10 },
      });

  const href = (p: number) => {
    const params = new URLSearchParams();
    if (action) params.set('action', action);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (p > 1) params.set('page', String(p));
    const query = params.toString();
    return `/admin/audit-log${query ? `?${query}` : ''}`;
  };
  const filtered = Boolean(action || from || to);

  return (
    <>
      <PageHeader title="Audit log" description="A record of every important administrative action, newest first." />

      <form method="get" className="mb-6 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]">
        <Field label="Action">
          <Select name="action" defaultValue={action}>
            <option value="">All actions</option>
            {ACTIONS.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="From">
          <Input type="date" name="from" defaultValue={from} />
        </Field>
        <Field label="To">
          <Input type="date" name="to" defaultValue={to} />
        </Field>
        <Button type="submit">Filter</Button>
      </form>

      {rangeError && <Alert tone="danger">{rangeError}</Alert>}

      {entries &&
        (entries.items.length ? (
          <>
            <Table>
              <THead>
                <tr>
                  <TH>When</TH>
                  <TH>Who</TH>
                  <TH>Action</TH>
                  <TH>Target</TH>
                  <TH>Reason</TH>
                </tr>
              </THead>
              <TBody>
                {entries.items.map((entry) => {
                  const meta = ACTIONS.find((a) => a.value === entry.action);
                  return (
                    <TR key={entry.id}>
                      <TD className="whitespace-nowrap">{formatDateTime(entry.createdAt)}</TD>
                      <TD>
                        {entry.actorId?.name ?? 'Deleted account'}
                        <span className="block text-xs text-ink-soft">{entry.actorId?.email ?? entry.actorRole}</span>
                      </TD>
                      <TD>
                        <Badge tone={meta?.tone ?? 'neutral'}>{meta?.label ?? entry.action}</Badge>
                      </TD>
                      <TD>
                        <span className="capitalize">{entry.targetType}</span>
                        {describeMetadata(entry.metadata) && (
                          <span className="block text-xs text-ink-soft">{describeMetadata(entry.metadata)}</span>
                        )}
                      </TD>
                      <TD className="max-w-xs break-words">
                        {entry.reason || <span className="text-ink-faint">—</span>}
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
            <Pagination page={entries.page} totalPages={entries.totalPages} hrefFor={href} />
          </>
        ) : (
          <EmptyState
            icon={<BellIcon className="size-6" />}
            title={filtered ? 'No entries match' : 'No actions recorded yet'}
            description={filtered ? 'Try different filters.' : 'Administrative actions will be listed here.'}
          />
        ))}
    </>
  );
}

/** A short, human-readable summary of the snapshot the backend stored (name, email, …). */
function describeMetadata(metadata?: Record<string, unknown>): string {
  if (!metadata) return '';
  const parts = ['name', 'email', 'title'].map((key) => metadata[key]).filter((v) => typeof v === 'string' && v);
  return parts.join(' · ');
}
