import type { Metadata } from 'next';
import Link from 'next/link';
import { ReportActions } from '@/components/admin/report-actions';
import type { ReportContentType, ReportRow, ReportStatus } from '@/components/admin/types';
import {
  Badge,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  EmptyState,
  InboxIcon,
  PageHeader,
  Pagination,
  Tabs,
  type Tone,
} from '@/components/ui';
import { serverApi } from '@/lib/api/server';
import type { Page } from '@/lib/api/types';
import { formatDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'Reports' };

type StatusTab = ReportStatus | 'all';
const TABS: Array<{ value: StatusTab; label: string }> = [
  { value: 'pending', label: 'Pending' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'dismissed', label: 'Dismissed' },
  { value: 'all', label: 'All' },
];

const TYPE_LABEL: Record<ReportContentType, string> = {
  post: 'Blog post',
  comment: 'Comment',
  review: 'Hotel review',
  itinerary: 'Itinerary',
};

const STATUS_TONE: Record<ReportStatus, Tone> = { pending: 'signal', resolved: 'success', dismissed: 'neutral' };

/**
 * Person 6B — GEN-09 / GEN-10: the queue of content users reported.
 * For each report the admin can dismiss it, hide the content, or delete it; content that is
 * already hidden can be made visible again. Every action is audited by the backend (GEN-07).
 * Dynamic SSR: private admin data; the status tab lives in the URL (?status=…).
 */
export default async function AdminReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const tab: StatusTab = TABS.find((t) => t.value === sp.status)?.value ?? 'pending';
  const page = Math.max(1, Number(sp.page) || 1);

  const reports = await serverApi<Page<ReportRow>>('/admin/reports', {
    query: { status: tab === 'all' ? undefined : tab, page, limit: 10 },
  });

  const href = (next: { tab?: StatusTab; page?: number }) => {
    const params = new URLSearchParams();
    const t = next.tab ?? tab;
    if (t !== 'pending') params.set('status', t);
    if (!next.tab && next.page && next.page > 1) params.set('page', String(next.page));
    const query = params.toString();
    return `/admin/reports${query ? `?${query}` : ''}`;
  };

  return (
    <>
      <PageHeader
        title="Reports"
        description="Content that users reported. Dismiss the report, hide the content, or delete it."
      />

      <Tabs<StatusTab> label="Report status" value={tab} hrefFor={(t) => href({ tab: t })} items={TABS} />

      {reports.items.length ? (
        <>
          <div className="flex flex-col gap-4">
            {reports.items.map((report) => (
              <Card key={report.id}>
                <CardHeader
                  title={
                    <span className="flex flex-wrap items-center gap-2">
                      {TYPE_LABEL[report.contentType]}
                      <Badge tone={STATUS_TONE[report.status]}>{report.status}</Badge>
                      {report.content?.hidden && <Badge tone="danger">hidden</Badge>}
                      {!report.content && <Badge>deleted</Badge>}
                    </span>
                  }
                  description={`Reported ${formatDateTime(report.createdAt)} by ${report.reporterId?.name ?? 'a deleted account'}`}
                />
                <CardBody className="flex flex-col gap-4">
                  <div>
                    <p className="text-sm text-ink-soft">Reason</p>
                    <p className="mt-0.5 text-ink">{report.reason}</p>
                  </div>
                  <ContentPreview type={report.contentType} content={report.content} />
                  {report.status !== 'pending' && (
                    <p className="text-sm text-ink-soft">
                      {report.status === 'dismissed' ? 'Dismissed' : 'Resolved'}
                      {report.reviewedBy && ` by ${report.reviewedBy.name}`}
                      {report.reviewedAt && ` on ${formatDateTime(report.reviewedAt)}`}
                      {report.resolutionNote && ` — “${report.resolutionNote}”`}
                    </p>
                  )}
                </CardBody>
                <CardFooter>
                  <ReportActions report={report} />
                </CardFooter>
              </Card>
            ))}
          </div>
          <Pagination page={reports.page} totalPages={reports.totalPages} hrefFor={(p) => href({ page: p })} />
        </>
      ) : (
        <EmptyState
          icon={<InboxIcon className="size-6" />}
          title={tab === 'pending' ? 'No reports waiting' : 'No reports here'}
          description={tab === 'pending' ? 'New reports from users will appear here.' : 'Try another tab.'}
        />
      )}
    </>
  );
}

/** A short, read-only look at the reported item, with a link to it where a public page exists. */
function ContentPreview({ type, content }: { type: ReportContentType; content: ReportRow['content'] }) {
  if (!content) {
    return <p className="text-sm text-ink-soft">The reported content no longer exists.</p>;
  }
  const text =
    type === 'review'
      ? `${content.rating ?? '?'}★ — ${content.review ?? ''}`
      : type === 'itinerary'
        ? `${content.title ?? 'Untitled itinerary'} (${content.visibility ?? 'unknown visibility'})`
        : [content.title, content.content].filter(Boolean).join(' — ');
  const link =
    type === 'itinerary'
      ? `/itineraries/explore/${content.id}`
      : type === 'review' && content.hotelId
        ? `/hotels/${content.hotelId}`
        : null;

  return (
    <div className="rounded-control border border-line bg-sunken px-4 py-3">
      <p className="text-sm text-ink-soft">Reported content</p>
      <p className="mt-0.5 line-clamp-4 break-words text-ink">{text || '(empty)'}</p>
      {link && (
        <Link href={link} className="mt-2 inline-block text-sm font-semibold text-brand hover:underline">
          {type === 'review' ? 'Open the hotel' : 'Open the itinerary'}
        </Link>
      )}
    </div>
  );
}
