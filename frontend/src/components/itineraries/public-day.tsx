import Image from 'next/image';
import { formatDate, formatMoney } from '@/lib/format';
import type { ItineraryDay } from './types';

export function PublicDay({ day }: { day: ItineraryDay }) {
  return (
    <section className="py-4">
      <p className="mb-1 text-sm text-ink-soft">
        Day {day.dayNumber} · <time dateTime={day.date}>{formatDate(day.date)}</time>
      </p>
      {day.title && <h4 className="mb-2 font-semibold text-ink">{day.title}</h4>}
      {day.notes && <p className="mb-3 whitespace-pre-wrap wrap-break-word text-sm text-ink-soft">{day.notes}</p>}
      {day.activities.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {day.activities.map((activity) => (
            <li key={activity.id} className="min-w-0 rounded-control bg-sunken p-3">
              <p className="wrap-break-word font-semibold text-ink">{activity.title}</p>
              {(activity.startTime || activity.endTime) && (
                <p className="text-sm text-ink-soft">
                  {activity.startTime && <time dateTime={activity.startTime}>{activity.startTime}</time>}
                  {activity.startTime && activity.endTime && ' – '}
                  {activity.endTime && <time dateTime={activity.endTime}>{activity.endTime}</time>}
                </p>
              )}
              {(activity.location || activity.attraction) && (
                <p className="text-sm text-ink-soft">{activity.location ?? activity.attraction?.name}</p>
              )}
              {activity.description && (
                <p className="mt-2 whitespace-pre-wrap wrap-break-word text-sm text-ink-soft">{activity.description}</p>
              )}
              {activity.costMinor !== null && activity.costCurrency && (
                <p className="mt-2 text-sm font-semibold">{formatMoney(activity.costMinor, activity.costCurrency)}</p>
              )}
              {activity.images.length > 0 && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {activity.images.map((photo) => (
                    <div key={photo.id} className="relative aspect-[4/3] overflow-hidden rounded-control">
                      <Image
                        unoptimized
                        fill
                        sizes="(min-width: 640px) 12rem, 45vw"
                        src={photo.url}
                        alt=""
                        className="object-cover"
                      />
                    </div>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {day.budgets.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm text-ink-soft" aria-label="Budget entries">
          {day.budgets.map((entry) => (
            <li key={entry.id} className="flex flex-wrap justify-between gap-2">
              <span className="capitalize">{entry.description || entry.category.replaceAll('_', ' ')}</span>
              <span className="font-semibold text-ink">{formatMoney(entry.amountMinor, entry.currency)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
