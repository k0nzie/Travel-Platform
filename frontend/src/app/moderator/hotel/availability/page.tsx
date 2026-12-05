import type { Metadata } from 'next';
import Link from 'next/link';
import { addDays, isIsoDay } from '@/components/hotels/format';
import { getAssignedHotelId, NoHotelAssigned } from '@/components/hotels/moderator/assigned-hotel';
import type { RoomDayStatus, RoomStatusPage } from '@/components/hotels/types';
import { Button, CalendarIcon, EmptyState, Field, Input, PageHeader, Pagination, Select } from '@/components/ui';
import { serverApi } from '@/lib/api/server';
import { cn } from '@/lib/cn';
import { formatDate, todayIso } from '@/lib/format';

export const metadata: Metadata = { title: 'Room status calendar' };

const SPANS = [7, 14, 30, 60, 90];
const WEEKDAY = new Intl.DateTimeFormat('en-GB', { weekday: 'narrow', timeZone: 'UTC' });
const DEFAULT_SPAN = 14;

const cell: Record<RoomDayStatus['status'], { className: string; short: string; label: string }> = {
  Available: { className: 'bg-success-soft text-success', short: '', label: 'Available' },
  Booked: { className: 'bg-brand text-ink-inverse', short: 'B', label: 'Booked' },
  Blocked: { className: 'bg-signal-soft text-signal-ink', short: '×', label: 'Blocked' },
};

/** Consecutive nights of the same booking, per room, for screens without hover. */
function bookingsIn(calendar: RoomStatusPage) {
  const out: Array<{ key: string; room: string; reference: string; first: string; last: string }> = [];
  for (const row of calendar.items) {
    for (const day of row.days) {
      if (day.status !== 'Booked') continue;
      const reference = day.bookingReference ?? 'No reference';
      const prev = out.at(-1);
      if (prev && prev.room === row.roomLabel && prev.reference === reference && addDays(prev.last, 1) === day.date) {
        prev.last = day.date;
      } else {
        out.push({ key: `${row.roomId}-${day.date}`, room: row.roomLabel, reference, first: day.date, last: day.date });
      }
    }
  }
  return out;
}

function describe(day: RoomDayStatus) {
  if (day.status === 'Booked') return `Booked${day.bookingReference ? ` · ${day.bookingReference}` : ''}`;
  if (day.status === 'Blocked') return `Blocked · ${day.reason}`;
  return 'Available';
}

/** Person 4, HTL-08: each room's nights as Available, Booked (with reference) or Blocked. */
export default async function HotelAvailabilityPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; days?: string; page?: string }>;
}) {
  const hotelId = await getAssignedHotelId();
  if (!hotelId) return <NoHotelAssigned />;
  const sp = await searchParams;
  const from = isIsoDay(sp.from) ? sp.from : todayIso();
  const span = SPANS.includes(Number(sp.days)) ? Number(sp.days) : DEFAULT_SPAN;
  const page = Math.max(1, Number(sp.page) || 1);
  const to = addDays(from, span);

  const calendar = await serverApi<RoomStatusPage>(`/hotels/${hotelId}/rooms/status`, {
    query: { startDate: from, endDate: to, page, limit: 10 },
  });
  const bookings = bookingsIn(calendar);
  const days = calendar.items[0]?.days.map((d) => d.date) ?? [];
  const href = (q: { from?: string; page?: number }) =>
    `/moderator/hotel/availability?from=${q.from ?? from}&days=${span}${q.page && q.page > 1 ? `&page=${q.page}` : ''}`;

  return (
    <>
      <PageHeader
        title="Room status calendar"
        description={`Nights from ${formatDate(from)} to ${formatDate(addDays(to, -1))}.`}
      />

      <form method="get" className="mb-5 flex flex-wrap items-end gap-3">
        <Field label="From">
          <Input type="date" name="from" defaultValue={from} />
        </Field>
        <Field label="Show">
          <Select name="days" defaultValue={String(span)}>
            {SPANS.map((n) => (
              <option key={n} value={n}>
                {n} nights
              </option>
            ))}
          </Select>
        </Field>
        <Button type="submit" variant="secondary">
          Show dates
        </Button>
        <div className="flex gap-4 sm:ml-auto">
          <Link className="text-sm font-semibold text-brand hover:underline" href={href({ from: addDays(from, -span) })}>
            ← Earlier
          </Link>
          <Link className="text-sm font-semibold text-brand hover:underline" href={href({ from: addDays(from, span) })}>
            Later →
          </Link>
        </div>
      </form>

      <ul className="mb-4 flex flex-wrap gap-4 text-sm text-ink-soft" aria-label="Legend">
        {Object.values(cell).map((c) => (
          <li key={c.label} className="flex items-center gap-2">
            <span className={cn('inline-flex size-5 items-center justify-center rounded text-xs font-bold', c.className)}>
              {c.short}
            </span>
            {c.label}
          </li>
        ))}
      </ul>

      {calendar.items.length ? (
        <div className="flex flex-col gap-4">
          <div className="overflow-x-auto rounded-card border border-line bg-surface">
            <table className="border-separate border-spacing-0 text-sm">
              <caption className="sr-only">Room status by night</caption>
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="sticky left-0 z-10 min-w-36 border-b border-line bg-surface px-3 py-2 text-left font-semibold"
                  >
                    Room
                  </th>
                  {days.map((d) => (
                    <th
                      key={d}
                      scope="col"
                      className="border-b border-line px-1 py-2 text-center text-xs font-medium text-ink-soft"
                    >
                      <span className="block">{WEEKDAY.format(new Date(`${d}T00:00:00Z`))}</span>
                      <span className="block font-semibold text-ink">{d.slice(8)}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {calendar.items.map((row) => (
                  <tr key={row.roomId}>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 border-b border-line bg-surface px-3 py-2 text-left font-normal"
                    >
                      <Link
                        href={`/moderator/hotel/rooms/${row.roomId}`}
                        className="font-semibold text-brand hover:underline"
                      >
                        {row.roomLabel}
                      </Link>
                      <span className="block text-xs text-ink-soft">
                        {row.roomType}
                        {row.roomStatus !== 'active' && ' · deactivated'}
                      </span>
                    </th>
                    {row.days.map((day) => {
                      const c = cell[day.status];
                      const text = `${formatDate(day.date)}: ${describe(day)}`;
                      return (
                        <td key={day.date} className="border-b border-line p-0.5">
                          <span
                            title={text}
                            className={cn(
                              'flex h-8 min-w-7 items-center justify-center rounded text-xs font-bold',
                              c.className,
                            )}
                          >
                            <span aria-hidden>{c.short}</span>
                            <span className="sr-only">{text}</span>
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-ink-soft">Hover over a night to see its booking reference or block reason.</p>
          {bookings.length > 0 && (
            <section aria-labelledby="bookings-heading">
              <h2 id="bookings-heading" className="mb-2 text-sm font-semibold text-ink">
                Bookings on this page
              </h2>
              <ul className="grid gap-1 text-sm text-ink-soft sm:grid-cols-2">
                {bookings.map((b) => (
                  <li key={b.key}>
                    <span className="font-semibold text-ink">{b.reference}</span> · room {b.room} · nights{' '}
                    {formatDate(b.first)}
                    {b.last !== b.first && ` – ${formatDate(b.last)}`}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <Pagination page={calendar.page} totalPages={calendar.totalPages} hrefFor={(p) => href({ page: p })} />
        </div>
      ) : (
        <EmptyState
          icon={<CalendarIcon className="size-6" />}
          title="No rooms yet"
          description="Add rooms to see their nights here."
        />
      )}
    </>
  );
}
