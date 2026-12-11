import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { BellIcon, CalendarIcon, Card, CardBody, InboxIcon, PageHeader, ShieldIcon, UserIcon } from '@/components/ui';
import { serverApi } from '@/lib/api/server';
import type { Page } from '@/lib/api/types';

export const metadata: Metadata = { title: 'Administration' };

/** Only the total is needed, so each list is asked for a single item. */
const total = (path: string, query: Record<string, string> = {}) =>
  serverApi<Page<unknown>>(path, { query: { ...query, limit: 1 } }).then((page) => page.total);

/**
 * Person 6B — the admin home: what needs attention, with a link to each admin page.
 * Every number comes from the same admin endpoints the other pages use. Dynamic SSR.
 */
export default async function AdminHomePage() {
  const [pendingReports, accounts, suspended, airlines, hotels, bookings, auditEntries] = await Promise.all([
    total('/admin/reports', { status: 'pending' }),
    total('/admin/accounts'),
    total('/admin/accounts', { status: 'suspended' }),
    total('/admin/providers/airline'),
    total('/admin/providers/hotel'),
    total('/admin/bookings'),
    total('/admin/audit-logs'),
  ]);

  return (
    <>
      <PageHeader title="Administration" description="What needs your attention, and where to manage the platform." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          href="/admin/reports"
          icon={<InboxIcon className="size-5" />}
          label="Reports waiting"
          value={pendingReports}
          note={pendingReports ? 'Review them in the reports queue' : 'Nothing to review'}
          highlight={pendingReports > 0}
        />
        <StatCard
          href="/admin/accounts"
          icon={<UserIcon className="size-5" />}
          label="Accounts"
          value={accounts}
          note={`${suspended} suspended`}
        />
        <StatCard
          href="/admin/providers"
          icon={<ShieldIcon className="size-5" />}
          label="Airlines and hotels"
          value={airlines + hotels}
          note={`${airlines} airlines · ${hotels} hotels`}
        />
        <StatCard
          href="/admin/bookings"
          icon={<CalendarIcon className="size-5" />}
          label="Bookings"
          value={bookings}
          note="Flights and hotels, all statuses"
        />
        <StatCard
          href="/admin/audit-log"
          icon={<BellIcon className="size-5" />}
          label="Audit log entries"
          value={auditEntries}
          note="Every administrative action"
        />
      </div>
    </>
  );
}

function StatCard({
  href,
  icon,
  label,
  value,
  note,
  highlight = false,
}: {
  href: string;
  icon: ReactNode;
  label: string;
  value: number;
  note: string;
  highlight?: boolean;
}) {
  return (
    <Link href={href} className="group block rounded-card focus-visible:outline-2 focus-visible:outline-brand">
      <Card className={highlight ? 'border-signal' : 'transition-colors group-hover:border-line-strong'}>
        <CardBody className="flex flex-col gap-2">
          <span className="flex items-center gap-2 text-sm font-semibold text-ink-soft">
            {icon}
            {label}
          </span>
          <span className="font-display text-4xl font-bold text-ink">{value}</span>
          <span className="text-sm text-ink-soft">{note}</span>
        </CardBody>
      </Card>
    </Link>
  );
}
