import { PlaneIcon } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatDate, formatDuration, formatTime } from '@/lib/format';
import type { Flight } from './types';

/**
 * One flight as a timeline: departure and arrival in each airport's own time zone (GEN-06),
 * with the flying time between them. Used in search results and on the details page.
 */
export function FlightLeg({ flight, label, className }: { flight: Flight; label?: string; className?: string }) {
  const arrivesNextDay =
    formatDate(flight.arrivalAt, { timeZone: flight.destinationTimezone }) !==
    formatDate(flight.departureAt, { timeZone: flight.originTimezone });

  return (
    <div className={cn('min-w-0', className)}>
      <p className="mb-2 text-xs font-semibold tracking-wide text-ink-soft uppercase">
        {label && <span className="text-brand-ink">{label} · </span>}
        {flight.airline?.name ?? 'Airline'} · {flight.flightNumber}
      </p>
      <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3 sm:gap-5">
        <div>
          <p className="font-display text-2xl font-bold text-ink">
            {formatTime(flight.departureAt, flight.originTimezone)}
          </p>
          <p className="text-sm font-semibold text-ink">{flight.origin}</p>
          <p className="text-xs text-ink-soft">{formatDate(flight.departureAt, { timeZone: flight.originTimezone })}</p>
        </div>
        <div className="flex min-w-0 flex-col items-center gap-1 text-ink-soft">
          <span className="text-xs">{formatDuration(flight.durationMinutes)}</span>
          <span className="flex w-full items-center gap-1" aria-hidden="true">
            <span className="h-px flex-1 bg-line-strong" />
            <PlaneIcon className="size-4 text-brand" />
            <span className="h-px flex-1 bg-line-strong" />
          </span>
          <span className="text-xs">Direct</span>
        </div>
        <div className="text-right">
          <p className="font-display text-2xl font-bold text-ink">
            {formatTime(flight.arrivalAt, flight.destinationTimezone)}
            {arrivesNextDay && (
              <sup className="ml-0.5 text-xs font-semibold text-signal-ink" title="Arrives on a later day">
                +1
              </sup>
            )}
          </p>
          <p className="text-sm font-semibold text-ink">{flight.destination}</p>
          <p className="text-xs text-ink-soft">
            {formatDate(flight.arrivalAt, { timeZone: flight.destinationTimezone })}
          </p>
        </div>
      </div>
      <p className="sr-only">
        Times are local to each airport: {flight.originTimezone} and {flight.destinationTimezone}.
      </p>
    </div>
  );
}
