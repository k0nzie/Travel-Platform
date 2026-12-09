'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Button, Field, FieldRow, Input, Select } from '@/components/ui';
import type { components } from '@/lib/api/schema';
import type { Currency, Page } from '@/lib/api/types';
import { useApiQuery } from '@/lib/hooks/use-api-query';
import type { BudgetCategory, BudgetEntry, City, ItineraryDay, TransportCost, TransportMode } from './types';
import { amountPrecision, decimalFromMinor, parseMinorAmount } from './amount-input';

export const budgetLabels: Record<BudgetCategory, string> = {
  food: 'Food',
  accommodation: 'Accommodation',
  local_transport: 'Local transport',
  activities: 'Activities',
};

export const modeLabels: Record<TransportMode, string> = {
  flight: 'Flight',
  train: 'Train',
  bus: 'Bus',
  car: 'Car',
  ferry: 'Ferry',
  other: 'Other',
};

export type BudgetBody = components['schemas']['CreateBudgetEntryDto'];
export type TransportBody = components['schemas']['CreateTransportCostDto'];

export type LedgerEdit =
  { kind: 'budget'; day: ItineraryDay; entry?: BudgetEntry } | { kind: 'transport'; entry?: TransportCost };

type CitySelection = { id: string; name: string };

function CostCity({
  label,
  value,
  onChange,
  error,
}: {
  label: string;
  value: CitySelection | null;
  onChange: (city: CitySelection) => void;
  error?: string;
}) {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 200);
    return () => clearTimeout(timer);
  }, [text]);
  const cities = useApiQuery<Page<City>>(query.length >= 2 ? '/reference/cities' : null, { q: query, limit: 10 });

  return (
    <div className="space-y-2">
      <Field label={label} error={error} hint={value?.name ?? 'Search the official cities.'}>
        <Input type="search" value={text} onChange={(event) => setText(event.currentTarget.value)} maxLength={100} />
      </Field>
      {text.trim().length >= 2 &&
        (cities.loading || query !== text.trim() ? (
          <p role="status" className="text-sm text-ink-soft">
            Finding cities…
          </p>
        ) : cities.error ? (
          <p role="alert" className="text-sm text-danger">
            {cities.error.message}
          </p>
        ) : (
          <Field label={`${label} matches`}>
            <Select
              value={cities.data?.items.some((city) => city.id === value?.id) ? value?.id : ''}
              onChange={(event) => {
                const city = cities.data?.items.find(({ id }) => id === event.target.value);
                if (city) onChange(city);
              }}
            >
              <option value="" disabled>
                {cities.data?.items.length ? 'Choose a city' : 'No matching cities'}
              </option>
              {cities.data?.items.map((city) => (
                <option key={city.id} value={city.id}>
                  {city.name}, {city.countryCode}
                </option>
              ))}
            </Select>
          </Field>
        ))}
    </div>
  );
}

interface LedgerFormProps {
  edit: LedgerEdit;
  days: ItineraryDay[];
  currencies: Currency[];
  preferredCurrency: string;
  pending: boolean;
  errors: Record<string, string>;
  formError: string | null;
  onSaveBudget: (body: BudgetBody) => void;
  onSaveTransport: (body: TransportBody) => void;
  onCancel: () => void;
}

export function CostLedgerForm({
  edit,
  days,
  currencies,
  preferredCurrency,
  pending,
  errors,
  formError,
  onSaveBudget,
  onSaveTransport,
  onCancel,
}: LedgerFormProps) {
  const transport = edit.kind === 'transport' ? edit.entry : undefined;
  const budget = edit.kind === 'budget' ? edit.entry : undefined;
  const current = edit.entry;
  const [currency, setCurrency] = useState(current?.currency ?? preferredCurrency);
  const [amountError, setAmountError] = useState<string | null>(null);
  const [from, setFrom] = useState<CitySelection | null>(
    transport ? { id: transport.from.cityId, name: transport.from.cityName } : null,
  );
  const [to, setTo] = useState<CitySelection | null>(
    transport ? { id: transport.to.cityId, name: transport.to.cityName } : null,
  );

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const amountMinor = parseMinorAmount(String(form.get('amount') ?? ''), currency);
    const description = String(form.get('description') ?? '').trim();
    if (amountMinor === null) {
      setAmountError(
        `Enter an amount with up to ${amountPrecision(currency)} decimal places, within the allowed range.`,
      );
      return;
    }
    setAmountError(null);

    if (edit.kind === 'budget') {
      const category = Object.keys(budgetLabels).find((key): key is BudgetCategory => key === form.get('category'));
      if (category) onSaveBudget({ category, amountMinor, currency, description });
      return;
    }

    const mode = Object.keys(modeLabels).find((key): key is TransportMode => key === form.get('mode'));
    if (!mode || !from || !to || from.id === to.id) return;
    const dayId = String(form.get('dayId') ?? '');
    const travelDate = String(form.get('travelDate') ?? '');
    onSaveTransport({
      mode,
      fromCityId: from.id,
      toCityId: to.id,
      amountMinor,
      currency,
      description,
      ...(dayId && dayId !== transport?.dayId ? { dayId } : {}),
      ...(travelDate && travelDate !== transport?.travelDate ? { travelDate } : {}),
    });
  }

  const validRoute = edit.kind === 'budget' || (from && to && from.id !== to.id);

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={pending} className="space-y-4">
        {edit.kind === 'budget' ? (
          <Field label="Category" error={errors.category}>
            <Select name="category" defaultValue={budget?.category ?? 'food'}>
              {Object.entries(budgetLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <>
            <FieldRow>
              <CostCity label="From city" value={from} onChange={setFrom} error={errors.fromCityId} />
              <CostCity
                label="To city"
                value={to}
                onChange={setTo}
                error={from && to && from.id === to.id ? 'Choose a different city.' : errors.toCityId}
              />
            </FieldRow>
            <Field label="Mode" error={errors.mode}>
              <Select name="mode" defaultValue={transport?.mode ?? 'train'}>
                {Object.entries(modeLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            <FieldRow>
              <Field label="Itinerary day" error={errors.dayId}>
                <Select name="dayId" defaultValue={transport?.dayId ?? ''}>
                  {!transport?.dayId && <option value="">No linked day</option>}
                  {transport?.dayId && !days.some((day) => day.id === transport.dayId) && (
                    <option value={transport.dayId}>Previously linked day</option>
                  )}
                  {days.map((day) => (
                    <option key={day.id} value={day.id}>
                      Day {day.dayNumber} · {day.cityName}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Travel date" error={errors.travelDate}>
                <Input
                  name="travelDate"
                  type="date"
                  defaultValue={transport?.travelDate ?? ''}
                  required={Boolean(transport?.travelDate)}
                />
              </Field>
            </FieldRow>
          </>
        )}
        <FieldRow>
          <Field label="Amount" required error={amountError ?? errors.amountMinor}>
            <Input
              name="amount"
              inputMode="decimal"
              required
              maxLength={24}
              placeholder="0"
              defaultValue={current ? decimalFromMinor(current.amountMinor, current.currency) : ''}
            />
          </Field>
          <Field label="Currency" error={errors.currency} required>
            <Select name="currency" value={currency} onChange={(event) => setCurrency(event.target.value)} required>
              {!currencies.some(({ code }) => code === currency) && <option value={currency}>{currency}</option>}
              {currencies.map(({ code, name }) => (
                <option key={code} value={code}>
                  {code} · {name}
                </option>
              ))}
            </Select>
          </Field>
        </FieldRow>
        <Field label="Description" error={errors.description}>
          <Input name="description" defaultValue={current?.description ?? ''} maxLength={200} />
        </Field>
      </fieldset>
      {formError && <Alert tone="danger">{formError}</Alert>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={pending} disabled={!validRoute}>
          {current ? 'Save changes' : 'Add cost'}
        </Button>
      </div>
    </form>
  );
}
