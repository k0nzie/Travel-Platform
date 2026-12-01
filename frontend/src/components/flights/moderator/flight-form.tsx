'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  Alert,
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardHeader,
  Field,
  FieldRow,
  IconButton,
  Input,
  PlusIcon,
  Select,
  TrashIcon,
  useToast,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { useSubmit } from '@/lib/hooks/use-submit';
import { AirportInput } from '../airport-input';
import { toLocalInput } from '../format';
import { CABIN_TYPES, type CabinType, type Flight, type FlightCabin } from '../types';

interface CabinRow {
  key: number;
  cabin: CabinType;
  capacity: string;
  price: string;
  freeBags: string;
  maxWeightKg: string;
  /** Set for cabins already on the flight: class fixed, seats in use shown. */
  existing?: FlightCabin;
}

const FLIGHT_NUMBER = /^[A-Z0-9]{2,3}\d{1,4}$/;
const MAX_CABINS = CABIN_TYPES.length;
let nextKey = 1;

function fromCabin(c: FlightCabin): CabinRow {
  return {
    key: nextKey++,
    cabin: c.cabin,
    capacity: String(c.capacity),
    price: String(c.price),
    freeBags: c.freeBags === undefined || c.freeBags === null ? '' : String(c.freeBags),
    maxWeightKg: c.maxWeightKg === undefined || c.maxWeightKg === null ? '' : String(c.maxWeightKg),
    existing: c,
  };
}

function blankCabin(taken: CabinType[]): CabinRow {
  return {
    key: nextKey++,
    cabin: CABIN_TYPES.find((c) => !taken.includes(c)) ?? 'Economy',
    capacity: '',
    price: '',
    freeBags: '',
    maxWeightKg: '',
  };
}

/** The body for one cabin; empty optional fields fall back to the airline's baggage policy. */
function cabinBody(r: CabinRow) {
  return {
    cabin: r.cabin,
    capacity: Number(r.capacity),
    price: Number(r.price),
    ...(r.freeBags.trim() !== '' ? { freeBags: Number(r.freeBags) } : {}),
    ...(r.maxWeightKg.trim() !== '' ? { maxWeightKg: Number(r.maxWeightKg) } : {}),
  };
}

/**
 * Create (FLT-03, FLT-04) or edit (FLT-05) a flight. Times are the wall-clock time at each airport;
 * the backend converts them to UTC and rejects times that do not exist or repeat around DST changes.
 * When editing: the flight number cannot change, airports are locked once anyone has booked,
 * and a cabin's seats cannot drop below the seats already booked or held.
 */
export function FlightForm({
  airlineId,
  airlineCode,
  currency,
  flight,
}: {
  airlineId: string;
  airlineCode: string;
  currency: string;
  /** Present when editing. */
  flight?: Flight;
}) {
  const router = useRouter();
  const toast = useToast();
  const editing = !!flight;
  const [form, setForm] = useState({
    flightNumber: flight?.flightNumber ?? airlineCode,
    origin: flight?.origin ?? '',
    destination: flight?.destination ?? '',
    departureLocal: toLocalInput(flight?.departureLocal),
    arrivalLocal: toLocalInput(flight?.arrivalLocal),
  });
  const [cabins, setCabins] = useState<CabinRow[]>(() => (flight ? flight.cabins.map(fromCabin) : [blankCabin([])]));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const set = (key: keyof typeof form, value: string) => setForm((f) => ({ ...f, [key]: value }));
  const updateCabin = (key: number, change: Partial<CabinRow>) =>
    setCabins((all) => all.map((r) => (r.key === key ? { ...r, ...change } : r)));
  const taken = cabins.map((r) => r.cabin);

  function validate() {
    const found: Record<string, string> = {};
    if (!editing && !FLIGHT_NUMBER.test(form.flightNumber))
      found.flightNumber = 'Airline code then 1 to 4 digits, e.g. NP101.';
    if (!/^[A-Z]{3}$/.test(form.origin)) found.origin = 'Choose an airport from the list.';
    if (!/^[A-Z]{3}$/.test(form.destination)) found.destination = 'Choose an airport from the list.';
    else if (form.origin === form.destination) found.destination = 'Choose a different airport from the origin.';
    if (!form.departureLocal) found.departureLocal = 'Choose the departure time.';
    if (!form.arrivalLocal) found.arrivalLocal = 'Choose the arrival time.';
    if (!cabins.length) found.cabins = 'Add at least one cabin.';
    if (new Set(taken).size !== taken.length) found.cabins = 'Each cabin class can be added once.';
    for (const r of cabins) {
      const capacity = Number(r.capacity);
      if (!/^\d+$/.test(r.capacity.trim()) || capacity < 1 || capacity > 1000)
        found[`${r.key}.capacity`] = 'Whole seats, 1 to 1000.';
      else if (r.existing && capacity < r.existing.booked + r.existing.held)
        found[`${r.key}.capacity`] = `At least ${r.existing.booked + r.existing.held} (seats booked or held).`;
      if (!(Number(r.price) > 0)) found[`${r.key}.price`] = 'Above 0.';
      if (r.freeBags.trim() !== '' && (!/^\d+$/.test(r.freeBags.trim()) || Number(r.freeBags) > 10))
        found[`${r.key}.freeBags`] = '0 to 10, or empty.';
      if (r.maxWeightKg.trim() !== '' && !(Number(r.maxWeightKg) > 0 && Number(r.maxWeightKg) <= 100))
        found[`${r.key}.maxWeightKg`] = 'Up to 100 kg, or empty.';
    }
    setErrors(found);
    return !Object.keys(found).length;
  }

  const { submit, pending, fieldErrors, formError } = useSubmit(async () => {
    if (!flight) {
      const created = await api.post<{ id: string }>('/flights', {
        airlineId,
        flightNumber: form.flightNumber,
        origin: form.origin,
        destination: form.destination,
        departureLocal: form.departureLocal,
        arrivalLocal: form.arrivalLocal,
        currency,
        cabins: cabins.map(cabinBody),
      });
      toast.success(`Flight ${form.flightNumber} created`);
      router.push(`/moderator/airline/flights/${created.id}`);
      return;
    }

    const existing = cabins.filter((r) => r.existing);
    const added = cabins.filter((r) => !r.existing);
    await api.patch(`/flights/${flight.id}`, {
      origin: form.origin,
      destination: form.destination,
      departureLocal: form.departureLocal,
      arrivalLocal: form.arrivalLocal,
      ...(existing.length ? { cabins: existing.map(cabinBody) } : {}),
    });
    for (const r of added) {
      try {
        await api.post(`/flights/${flight.id}/cabins`, cabinBody(r));
      } catch (error) {
        router.refresh();
        // Name the cabin, since the backend's field names refer to the single cabin it received.
        throw error instanceof ApiError
          ? new ApiError(error.status, { message: `${r.cabin} cabin was not added: ${error.message}` })
          : error;
      }
    }
    toast.success(`Flight ${flight.flightNumber} saved`);
    router.refresh();
  });

  // Backend cabin errors use the position in the array it received ("cabins.1.price").
  const cabinError = (r: CabinRow, key: 'capacity' | 'price' | 'freeBags' | 'maxWeightKg') => {
    if (errors[`${r.key}.${key}`]) return errors[`${r.key}.${key}`];
    const list = editing ? cabins.filter((c) => c.existing) : cabins;
    const index = list.indexOf(r);
    return index >= 0 ? fieldErrors[`cabins.${index}.${key}`] : undefined;
  };
  const error = (key: string) => errors[key] ?? fieldErrors[key];
  const airportsLocked = editing && flight.cabins.some((c) => c.booked + c.held > 0);

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (validate()) void submit();
      }}
      className="flex flex-col gap-6"
    >
      {formError && <Alert tone="danger">{formError}</Alert>}

      <Card>
        <CardHeader
          title="Route and schedule"
          description="Enter local times at each airport; travellers see them the same way."
        />
        <CardBody className="flex flex-col gap-5">
          <FieldRow>
            <Field
              label="Flight number"
              hint={
                editing
                  ? 'The flight number cannot be changed.'
                  : `Starts with your airline code, e.g. ${airlineCode}101.`
              }
              error={error('flightNumber')}
              required={!editing}
            >
              <Input
                value={form.flightNumber}
                disabled={editing}
                maxLength={7}
                className="uppercase"
                onChange={(e) => set('flightNumber', e.target.value.toUpperCase().replace(/\s/g, ''))}
              />
            </Field>
            <Field label="Currency" hint="All fares use the platform currency.">
              <Input value={currency} disabled readOnly />
            </Field>
          </FieldRow>
          {airportsLocked && (
            <Alert tone="info">
              Airports cannot change because this flight already has bookings. Times and cabins can still change.
            </Alert>
          )}
          <FieldRow>
            <Field label="From" hint="Airport code, name or city" error={error('origin')} required>
              {airportsLocked ? (
                <Input value={form.origin} disabled readOnly />
              ) : (
                <AirportInput value={form.origin} onChange={(v) => set('origin', v)} placeholder="e.g. CAI" />
              )}
            </Field>
            <Field label="To" hint="Airport code, name or city" error={error('destination')} required>
              {airportsLocked ? (
                <Input value={form.destination} disabled readOnly />
              ) : (
                <AirportInput value={form.destination} onChange={(v) => set('destination', v)} placeholder="e.g. LHR" />
              )}
            </Field>
          </FieldRow>
          <FieldRow>
            <Field
              label="Departure (local time at origin)"
              error={error('departureLocal')}
              hint={editing ? 'Confirmed passengers are notified when times change.' : undefined}
              required
            >
              <Input
                type="datetime-local"
                value={form.departureLocal}
                onChange={(e) => set('departureLocal', e.target.value)}
              />
            </Field>
            <Field label="Arrival (local time at destination)" error={error('arrivalLocal')} required>
              <Input
                type="datetime-local"
                value={form.arrivalLocal}
                onChange={(e) => set('arrivalLocal', e.target.value)}
              />
            </Field>
          </FieldRow>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          title="Cabins"
          description={`Seats and fare per seated passenger (${currency}). Leave baggage empty to use your airline's policy.`}
        />
        <CardBody className="flex flex-col gap-4">
          {error('cabins') && <Alert tone="danger">{error('cabins')}</Alert>}
          <ul className="flex flex-col gap-4">
            {cabins.map((r) => (
              <li key={r.key} className="rounded-control border border-line p-4">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr_1fr_auto] lg:items-start">
                  <Field label="Cabin class">
                    {r.existing ? (
                      <Input value={r.cabin} disabled readOnly />
                    ) : (
                      <Select
                        value={r.cabin}
                        onChange={(e) => updateCabin(r.key, { cabin: e.target.value as CabinType })}
                      >
                        {CABIN_TYPES.map((c) => (
                          <option key={c} value={c} disabled={c !== r.cabin && taken.includes(c)}>
                            {c}
                          </option>
                        ))}
                      </Select>
                    )}
                  </Field>
                  <Field label="Seats" error={cabinError(r, 'capacity')}>
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={1000}
                      value={r.capacity}
                      onChange={(e) => updateCabin(r.key, { capacity: e.target.value })}
                    />
                  </Field>
                  <Field label={`Fare (${currency})`} error={cabinError(r, 'price')}>
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="0.01"
                      value={r.price}
                      onChange={(e) => updateCabin(r.key, { price: e.target.value })}
                    />
                  </Field>
                  <Field label="Free bags" error={cabinError(r, 'freeBags')}>
                    <Input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={10}
                      placeholder="Policy"
                      value={r.freeBags}
                      onChange={(e) => updateCabin(r.key, { freeBags: e.target.value })}
                    />
                  </Field>
                  <Field label="Max kg / bag" error={cabinError(r, 'maxWeightKg')}>
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      max={100}
                      step="0.5"
                      placeholder="Policy"
                      value={r.maxWeightKg}
                      onChange={(e) => updateCabin(r.key, { maxWeightKg: e.target.value })}
                    />
                  </Field>
                  <div className="flex items-end lg:mt-[1.625rem]">
                    {!r.existing && cabins.length > 1 && (
                      <IconButton
                        aria-label={`Remove ${r.cabin} cabin`}
                        onClick={() => setCabins((all) => all.filter((x) => x.key !== r.key))}
                      >
                        <TrashIcon className="size-4" />
                      </IconButton>
                    )}
                  </div>
                </div>
                {r.existing && (
                  <p className="mt-3 text-sm text-ink-soft">
                    {r.existing.booked} booked · {r.existing.held} on hold · {r.existing.available} left. Existing
                    bookings keep the fare they paid.
                  </p>
                )}
              </li>
            ))}
          </ul>
          <div>
            <Button
              variant="secondary"
              size="sm"
              icon={<PlusIcon className="size-4" />}
              disabled={cabins.length >= MAX_CABINS}
              onClick={() => setCabins((all) => [...all, blankCabin(all.map((r) => r.cabin))])}
            >
              Add cabin
            </Button>
          </div>
        </CardBody>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={pending}>
          {editing ? 'Save changes' : 'Create flight'}
        </Button>
        <ButtonLink href="/moderator/airline/flights" variant="ghost">
          Back to flights
        </ButtonLink>
      </div>
    </form>
  );
}
