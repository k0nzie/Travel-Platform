import { Badge } from '@/components/ui';
import { cn } from '@/lib/cn';
import { pluralize } from '@/lib/format';
import { describeTiers, formatRating } from './format';
import type { CancellationTier } from './types';

/** Small display pieces shared by the hotel pages. Server-safe (no state). */

/** "★★★★☆" with a readable label for screen readers. */
export function StarClass({ stars, className }: { stars: number; className?: string }) {
  return (
    <span className={cn('text-sm tracking-wide text-signal-ink', className)} aria-label={`${stars}-star hotel`}>
      <span aria-hidden="true">
        {'★'.repeat(stars)}
        <span className="text-line-strong">{'★'.repeat(Math.max(0, 5 - stars))}</span>
      </span>
    </span>
  );
}

/** Average guest rating out of 5 with the number of ratings (HTL-24). */
export function RatingBadge({ average, count, className }: { average: number; count: number; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-sm', className)}>
      <Badge tone={count ? 'brand' : 'neutral'}>
        <span className="font-semibold">{formatRating(average, count)}</span>
        {count > 0 && <span className="sr-only"> out of 5</span>}
      </Badge>
      <span className="text-ink-soft">{count ? pluralize(count, 'rating') : 'No ratings yet'}</span>
    </span>
  );
}

/** HTL-10 policy as a readable list; shown on the hotel page and before booking (PAY-02). */
export function CancellationPolicy({ tiers, className }: { tiers: CancellationTier[]; className?: string }) {
  const lines = describeTiers(tiers);
  if (!lines.length) {
    return <p className={cn('text-sm text-ink-soft', className)}>No refund if you cancel a confirmed reservation.</p>;
  }
  return (
    <ul className={cn('list-disc space-y-1 pl-5 text-sm text-ink-soft', className)}>
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
      <li>Closer to check-in than that: no refund. Cancelling on or after the check-in day is not possible.</li>
    </ul>
  );
}

/** "14:00" or a dash when the hotel has not set it yet (HTL-09). */
export const timeOrDash = (time: string | null | undefined) => time || '—';
