'use client';

import { useState, type FormEvent } from 'react';
import { Alert, Button, Field, FieldRow, Input, Select, Textarea } from '@/components/ui';
import type { components } from '@/lib/api/schema';
import type { Currency, Page } from '@/lib/api/types';
import { useApiQuery } from '@/lib/hooks/use-api-query';
import { amountPrecision, decimalFromMinor, parseMinorAmount } from './amount-input';
import type { Activity, ItineraryDay } from './types';

export type ActivityCreate = components['schemas']['CreateActivityDto'];
export type ActivityUpdate = Omit<components['schemas']['UpdateActivityDto'], 'startTime' | 'endTime'> & {
  startTime?: string | null;
  endTime?: string | null;
};

interface ActivityDetailsFormProps {
  activity?: Activity;
  day: ItineraryDay;
  currencies: Currency[];
  preferredCurrency: string;
  pending: boolean;
  errors: Record<string, string>;
  error: string | null;
  onCreate: (body: ActivityCreate) => void;
  onUpdate: (body: ActivityUpdate) => void;
  onCancel: () => void;
}

export function ActivityDetailsForm({
  activity,
  day,
  currencies,
  preferredCurrency,
  pending,
  errors,
  error,
  onCreate,
  onUpdate,
  onCancel,
}: ActivityDetailsFormProps) {
  const [currency, setCurrency] = useState(activity?.costCurrency ?? preferredCurrency);
  const [attraction, setAttraction] = useState(activity?.attraction?.id ?? '');
  const [query, setQuery] = useState('');
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const attractions = useApiQuery<Page<{ id: string; name: string }>>('/reference/attractions', {
    cityId: day.cityId,
    q: query,
    limit: 20,
  });
  const choices = attractions.data?.items ?? [];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const values = new FormData(event.currentTarget);
    const title = String(values.get('title') ?? '').trim();
    const description = String(values.get('description') ?? '').trim();
    const location = String(values.get('location') ?? '').trim();
    const startTime = String(values.get('startTime') ?? '');
    const endTime = String(values.get('endTime') ?? '');
    const amount = String(values.get('cost') ?? '').trim();
    const costMinor = amount ? parseMinorAmount(amount, currency) : null;
    const nextErrors: Record<string, string> = {};
    if (!title) nextErrors.title = 'Enter an activity title.';
    if (startTime && endTime && endTime <= startTime) nextErrors.endTime = 'End time must be after start time.';
    if (amount && costMinor === null)
      nextErrors.costMinor = `Enter a valid amount with up to ${amountPrecision(currency)} decimal places.`;
    setLocalErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    if (activity) {
      const patch: ActivityUpdate = {};
      if (title !== activity.title) patch.title = title;
      if (description !== (activity.description ?? '')) patch.description = description;
      if (location !== (activity.location ?? '')) patch.location = location;
      if (startTime !== (activity.startTime ?? '')) patch.startTime = startTime || null;
      if (endTime !== (activity.endTime ?? '')) patch.endTime = endTime || null;
      if (attraction !== (activity.attraction?.id ?? '')) patch.attractionId = attraction;
      if (costMinor !== null && (costMinor !== activity.costMinor || currency !== activity.costCurrency)) {
        patch.costMinor = costMinor;
        patch.costCurrency = currency;
      }
      onUpdate(patch);
    } else {
      onCreate({
        title,
        description,
        location,
        startTime: startTime || undefined,
        endTime: endTime || undefined,
        attractionId: attraction || undefined,
        ...(costMinor === null ? {} : { costMinor, costCurrency: currency }),
      });
    }
  }

  const fieldError = (key: string) => localErrors[key] ?? errors[key];
  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={pending} className="space-y-4">
        <Field label="Activity title" required error={fieldError('title')}>
          <Input name="title" defaultValue={activity?.title ?? ''} required maxLength={120} />
        </Field>
        <Field label="Description" error={fieldError('description')}>
          <Textarea name="description" defaultValue={activity?.description ?? ''} maxLength={2000} />
        </Field>
        <FieldRow>
          <Field label="Start time" error={fieldError('startTime')}>
            <Input name="startTime" type="time" defaultValue={activity?.startTime ?? ''} />
          </Field>
          <Field label="End time" error={fieldError('endTime')}>
            <Input name="endTime" type="time" defaultValue={activity?.endTime ?? ''} />
          </Field>
        </FieldRow>
        <Field label="Location" error={fieldError('location')}>
          <Input name="location" defaultValue={activity?.location ?? ''} maxLength={200} />
        </Field>
        <FieldRow>
          <Field label="Find an attraction">
            <Input type="search" value={query} onChange={(event) => setQuery(event.target.value)} maxLength={100} />
          </Field>
          <Field label="Attraction" error={fieldError('attractionId')}>
            <Select value={attraction} onChange={(event) => setAttraction(event.target.value)}>
              <option value="">No attraction</option>
              {attraction && !choices.some(({ id }) => id === attraction) && (
                <option value={attraction}>{activity?.attraction?.name ?? 'Selected attraction'}</option>
              )}
              {choices.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </Select>
          </Field>
        </FieldRow>
        {attractions.error && <Alert tone="signal">{attractions.error.message}</Alert>}
        <FieldRow>
          <Field
            label="Cost"
            error={fieldError('costMinor')}
            hint={activity?.costMinor != null ? 'Enter 0 for a free activity.' : 'Optional, in the selected currency.'}
          >
            <Input
              name="cost"
              inputMode="decimal"
              required={activity?.costMinor != null}
              maxLength={24}
              defaultValue={activity?.costMinor != null ? decimalFromMinor(activity.costMinor, currency) : ''}
            />
          </Field>
          <Field label="Currency" error={fieldError('costCurrency')}>
            <Select value={currency} onChange={(event) => setCurrency(event.target.value)}>
              {!currencies.some(({ code }) => code === currency) && <option value={currency}>{currency}</option>}
              {currencies.map(({ code, name }) => (
                <option key={code} value={code}>
                  {code} · {name}
                </option>
              ))}
            </Select>
          </Field>
        </FieldRow>
      </fieldset>
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          {activity ? 'Save activity' : 'Add activity'}
        </Button>
      </div>
    </form>
  );
}
