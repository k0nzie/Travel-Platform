import {
  Alert,
  Badge,
  Card,
  CardBody,
  CardHeader,
  DetailList,
  EmptyState,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from '@/components/ui';
import { formatDate, formatMoney, pluralize } from '@/lib/format';
import type { BudgetCategory, BudgetSummary } from './types';

const categories: Record<BudgetCategory, string> = {
  food: 'Food',
  accommodation: 'Accommodation',
  local_transport: 'Local transport',
  activities: 'Activities',
};

export function BudgetOverview({ summary }: { summary: BudgetSummary }) {
  const money = (amount: number) => formatMoney(amount, summary.currency);
  const rows = Object.entries(categories) as Array<[BudgetCategory, string]>;

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden border-t-4 border-t-brand">
        <CardBody className="grid gap-5 sm:grid-cols-3">
          <div>
            <p className="text-sm font-semibold text-ink-soft">
              Trip total <Badge>{summary.currency}</Badge>
            </p>
            <p className="mt-1 break-words font-display text-4xl font-bold text-ink">{money(summary.totalMinor)}</p>
          </div>
          <div>
            <p className="text-sm font-semibold text-ink-soft">Daily budget</p>
            <p className="mt-1 break-words font-display text-3xl font-bold text-ink">
              {money(summary.dailyBudgetMinor)}
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold text-ink-soft">Intercity transport</p>
            <p className="mt-1 break-words font-display text-3xl font-bold text-ink">{money(summary.transportMinor)}</p>
          </div>
          <p className="border-t border-line pt-3 text-sm text-ink-soft sm:col-span-3">
            {summary.ratesAt
              ? `Exchange rates dated ${formatDate(summary.ratesAt, { timeZone: 'UTC' })}`
              : 'All costs shown in the same currency.'}
          </p>
        </CardBody>
      </Card>
      {summary.ratesStale && <Alert tone="signal">The budget uses the last available exchange-rate snapshot.</Alert>}
      <div className="grid gap-5 md:grid-cols-2">
        <Card>
          <CardHeader title="By category" />
          <CardBody>
            <DetailList
              items={rows.map(([category, label]) => ({ label, value: money(summary.byCategoryMinor[category]) }))}
            />
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="By city group" />
          <CardBody>
            {summary.cityGroups.length ? (
              <dl className="space-y-3">
                {summary.cityGroups.map((group) => (
                  <div
                    key={`${group.cityId}:${group.startDate}`}
                    className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 border-b border-line pb-2 last:border-none last:pb-0"
                  >
                    <dt className="min-w-0 break-words">
                      <span className="font-semibold">{group.cityName}</span>
                      <span className="block text-sm text-ink-soft">
                        {formatDate(group.startDate)} · {pluralize(group.dayCount, 'day')}
                      </span>
                    </dt>
                    <dd className="font-medium">{money(group.subtotalMinor)}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <EmptyState
                title="No city groups"
                description="Add a day to the itinerary to start building city subtotals."
              />
            )}
          </CardBody>
        </Card>
      </div>
      <section aria-labelledby="daily-budget-title" className="space-y-3">
        <h2 className="font-display text-2xl font-bold" id="daily-budget-title">
          By day
        </h2>
        {summary.days.length ? (
          <Table aria-labelledby="daily-budget-title">
            <THead>
              <TR>
                <TH>Day</TH>
                {rows.map(([category, label]) => (
                  <TH key={category}>{label}</TH>
                ))}
                <TH>Total</TH>
              </TR>
            </THead>
            <TBody>
              {summary.days.map((day) => (
                <TR key={day.dayId}>
                  <TD>
                    <p className="font-semibold">
                      Day {day.dayNumber} · {day.cityName}
                    </p>
                    <p className="text-ink-soft">{formatDate(day.date)}</p>
                  </TD>
                  {rows.map(([category]) => (
                    <TD key={category}>{money(day.byCategoryMinor[category])}</TD>
                  ))}
                  <TD className="font-semibold">{money(day.totalMinor)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState title="No daily totals" />
        )}
      </section>
    </div>
  );
}
