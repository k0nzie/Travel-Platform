'use client';

import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  Alert,
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardHeader,
  Dialog,
  EmptyState,
  useConfirm,
  useToast,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import { ApiError, errorMessage } from '@/lib/api/errors';
import type { Currency } from '@/lib/api/types';
import { formatDate, formatMoney } from '@/lib/format';
import {
  CostLedgerForm,
  budgetLabels,
  modeLabels,
  type BudgetBody,
  type LedgerEdit,
  type TransportBody,
} from './cost-ledger-form';
import type { ItineraryDetail } from './types';

export function CostLedger({
  itinerary,
  currencies,
  preferredCurrency,
}: {
  itinerary: ItineraryDetail;
  currencies: Currency[];
  preferredCurrency: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const locked = useRef(false);
  const [edit, setEdit] = useState<LedgerEdit | null>(null);
  const [saving, setSaving] = useState(false);
  const [refreshing, refresh] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const pending = saving || refreshing;
  const itineraryPath = `/itineraries/${itinerary.id}`;

  function open(next: LedgerEdit | null) {
    if (locked.current || refreshing) return;
    setFormError(null);
    setErrors({});
    setEdit(next);
  }

  async function change(action: () => Promise<boolean>, success: string) {
    if (locked.current || refreshing) return;
    locked.current = true;
    setSaving(true);
    setFormError(null);
    setErrors({});
    try {
      if (!(await action())) return;
      setEdit(null);
      toast.success(success);
      refresh(() => router.refresh());
    } catch (error) {
      const message = errorMessage(error);
      setFormError(message);
      if (error instanceof ApiError) setErrors(error.fieldErrors);
      toast.error(message);
    } finally {
      locked.current = false;
      setSaving(false);
    }
  }

  function saveBudget(body: BudgetBody) {
    if (edit?.kind !== 'budget') return;
    const { entry, day } = edit;
    void change(
      async () => {
        if (entry) await api.patch(`/budgets/${entry.id}`, body);
        else await api.post(`${itineraryPath}/days/${day.id}/budgets`, body);
        return true;
      },
      entry ? 'Budget entry updated' : 'Budget entry added',
    );
  }

  function saveTransport(body: TransportBody) {
    if (edit?.kind !== 'transport') return;
    const { entry } = edit;
    void change(
      async () => {
        if (entry) await api.patch(`/transport-costs/${entry.id}`, body);
        else await api.post(`${itineraryPath}/transport-costs`, body);
        return true;
      },
      entry ? 'Transport cost updated' : 'Transport cost added',
    );
  }

  function remove(path: string, label: string) {
    void change(async () => {
      const confirmed = await confirm({
        title: `Delete ${label}?`,
        description: 'This cost will be removed from the itinerary budget.',
        confirmLabel: `Delete ${label}`,
        tone: 'danger',
      });
      if (confirmed) await api.delete(path);
      return confirmed;
    }, 'Cost deleted');
  }

  return (
    <section className="space-y-5" aria-labelledby="costs-heading">
      <h2 id="costs-heading" className="font-display text-2xl font-bold">
        Manage costs
      </h2>
      {!edit && formError && <Alert tone="danger">{formError}</Alert>}
      <Card>
        <CardHeader title="Daily budget entries" />
        {itinerary.days.length ? (
          <ul className="divide-y divide-line">
            {itinerary.days.map((day) => (
              <li key={day.id}>
                <CardBody>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-semibold">
                        Day {day.dayNumber} · {day.cityName}
                      </h3>
                      <p className="text-sm text-ink-soft">{formatDate(day.date)}</p>
                    </div>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={pending}
                      onClick={() => open({ kind: 'budget', day })}
                    >
                      Add budget entry
                    </Button>
                  </div>
                  {day.budgets.length > 0 ? (
                    <ul className="mt-2 divide-y divide-line">
                      {day.budgets.map((entry) => (
                        <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                          <div className="min-w-0 break-words text-sm">
                            <p className="font-semibold">
                              {budgetLabels[entry.category]} · {formatMoney(entry.amountMinor, entry.currency)}
                            </p>
                            {entry.description && <p className="text-ink-soft">{entry.description}</p>}
                          </div>
                          <div className="flex flex-wrap gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={pending}
                              onClick={() => open({ kind: 'budget', day, entry })}
                            >
                              Edit entry
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-danger"
                              disabled={pending}
                              onClick={() => remove(`/budgets/${entry.id}`, 'budget entry')}
                            >
                              Delete entry
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-sm text-ink-soft">No entries for this day.</p>
                  )}
                </CardBody>
              </li>
            ))}
          </ul>
        ) : (
          <CardBody>
            <EmptyState
              title="No itinerary days"
              description="Add a day before assigning budget entries."
              action={
                <ButtonLink href={`${itineraryPath}/edit`} variant="secondary">
                  Plan itinerary
                </ButtonLink>
              }
            />
          </CardBody>
        )}
      </Card>
      <Card>
        <CardHeader
          title="Intercity transport"
          actions={
            <Button size="sm" variant="secondary" disabled={pending} onClick={() => open({ kind: 'transport' })}>
              Add transport cost
            </Button>
          }
        />
        {itinerary.transportCosts.length ? (
          <ul className="divide-y divide-line">
            {itinerary.transportCosts.map((entry) => (
              <li key={entry.id}>
                <CardBody className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 break-words">
                    <h3 className="font-semibold">
                      {entry.from.cityName} → {entry.to.cityName}
                    </h3>
                    <p className="text-sm text-ink-soft">
                      {modeLabels[entry.mode]} · {formatMoney(entry.amountMinor, entry.currency)}
                      {entry.travelDate && ` · ${formatDate(entry.travelDate)}`}
                    </p>
                    {entry.description && <p className="text-sm text-ink-soft">{entry.description}</p>}
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={pending}
                      onClick={() => open({ kind: 'transport', entry })}
                    >
                      Edit cost
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-danger"
                      disabled={pending}
                      onClick={() => remove(`/transport-costs/${entry.id}`, 'transport cost')}
                    >
                      Delete cost
                    </Button>
                  </div>
                </CardBody>
              </li>
            ))}
          </ul>
        ) : (
          <CardBody>
            <EmptyState title="No transport costs" />
          </CardBody>
        )}
      </Card>
      <Dialog
        open={edit !== null}
        onClose={() => open(null)}
        size="lg"
        title={
          edit?.kind === 'transport'
            ? edit.entry
              ? 'Edit transport cost'
              : 'Add transport cost'
            : edit?.entry
              ? 'Edit budget entry'
              : 'Add budget entry'
        }
      >
        {edit && (
          <CostLedgerForm
            edit={edit}
            days={itinerary.days}
            currencies={currencies}
            preferredCurrency={preferredCurrency}
            pending={pending}
            formError={formError}
            errors={errors}
            onSaveBudget={saveBudget}
            onSaveTransport={saveTransport}
            onCancel={() => open(null)}
          />
        )}
      </Dialog>
    </section>
  );
}
