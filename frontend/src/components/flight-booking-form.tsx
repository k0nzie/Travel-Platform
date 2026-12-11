'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import {
  Alert,
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  Field,
  Input,
  PageHeader,
  PlaneIcon,
  PlusIcon,
  Select,
  Skeleton,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
  TrashIcon,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import { useApiQuery } from '@/lib/hooks/use-api-query';
import { useSubmit } from '@/lib/hooks/use-submit';
import { formatDate, formatDuration, formatMoney, formatTime } from '@/lib/format';

/**
 * Person 3: passenger details and booking summary (FLT-12, FLT-19, FLT-21), then the 10-minute
 * hold (FLT-22) that leads to checkout. The flights and cabins come from the search result link;
 * prices are always calculated by the server.
 */

type PassengerType = 'adult' | 'child' | 'infant';
type Passenger = {
  type: PassengerType;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  nationality: string;
  passportNumber: string;
  extraBags: number;
};
type Leg = { flightId: string; cabinClass: string };
type Quote = {
  currency: string;
  seatCount: number;
  totalMinor: number;
  legs: {
    flightNumber: string;
    origin: { iataCode: string; cityName: string; timezone: string };
    destination: { iataCode: string; cityName: string; timezone: string };
    departureAt: string;
    arrivalAt: string;
    cabinClass: string;
    fareMinor: number;
    baggageMinor: number;
  }[];
};
type FlightInfo = {
  id: string;
  flightNumber: string;
  airline?: { name: string };
  origin: string;
  destination: string;
  departureAt: string;
  arrivalAt: string;
  originTimezone: string;
  destinationTimezone: string;
  durationMinutes: number;
  currency: string;
  cabins: { cabin: string; price: number; available: number }[];
};

const MAX_PASSENGERS = 9;
const TYPE_LABEL: Record<PassengerType, string> = {
  adult: 'Adult (12 or older)',
  child: 'Child (2 to 11)',
  infant: 'Infant (under 2, on a lap)',
};

const blankPassenger = (type: PassengerType = 'adult'): Passenger => ({
  type,
  firstName: '',
  lastName: '',
  dateOfBirth: '',
  nationality: '',
  passportNumber: '',
  extraBags: 0,
});

export function FlightBookingForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [legs, setLegs] = useState<Leg[]>(() => {
    const ids = [
      params.get('outbound') ?? params.get('flightId'),
      params.get('inbound') ?? params.get('returnFlightId'),
    ];
    const cabins = [
      params.get('outboundCabin') ?? params.get('cabinClass'),
      params.get('inboundCabin') ?? params.get('returnCabinClass'),
    ];
    return ids.flatMap((id, i) => (id ? [{ flightId: id, cabinClass: cabins[i] || cabins[0] || 'Economy' }] : []));
  });
  const [passengers, setPassengers] = useState<Passenger[]>(() => {
    const counts: Array<[PassengerType, number]> = [
      ['adult', Number(params.get('adults') ?? 1)],
      ['child', Number(params.get('children') ?? 0)],
      ['infant', Number(params.get('infants') ?? 0)],
    ];
    const initial = counts.flatMap(([type, count]) =>
      Array.from({ length: Math.min(Math.max(count || 0, 0), MAX_PASSENGERS) }, () => blankPassenger(type)),
    );
    return initial.length ? initial.slice(0, MAX_PASSENGERS) : [blankPassenger()];
  });
  const [quote, setQuote] = useState<Quote | null>(null);

  const quoteForm = useSubmit(async () => {
    const adults = passengers.filter((p) => p.type === 'adult').length;
    const infants = passengers.filter((p) => p.type === 'infant').length;
    if (!adults) throw new Error('Add at least one adult passenger.');
    if (infants > adults) throw new Error('Each infant must travel with an adult: add an adult or remove an infant.');
    setQuote(await api.post<Quote>('/flight-bookings', { legs, passengers }));
  });

  const holdForm = useSubmit(async () => {
    const booking = await api.post<{ id: string }>('/flight-bookings/hold', { legs, passengers });
    router.push(`/checkout/flight/${booking.id}`);
  });

  /** Any change makes the quote out of date. */
  function change(update: () => void) {
    update();
    setQuote(null);
  }

  function updatePassenger(index: number, key: keyof Passenger, value: string | number) {
    change(() => setPassengers((all) => all.map((p, i) => (i === index ? { ...p, [key]: value } : p))));
  }

  const fieldError = (index: number, key: keyof Passenger) =>
    quoteForm.fieldErrors[`passengers.${index}.${key}`] ?? holdForm.fieldErrors[`passengers.${index}.${key}`];

  if (!legs.length) {
    return (
      <>
        <PageHeader title="Passenger details" back={{ href: '/flights', label: 'Flight search' }} />
        <EmptyState
          icon={<PlaneIcon className="size-6" />}
          title="No flight selected"
          description="Search for a flight and choose Select to start a booking."
          action={<ButtonLink href="/flights">Search flights</ButtonLink>}
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Passenger details"
        description="Enter each traveller exactly as written in their passport."
        back={{ href: '/flights', label: 'Flight search' }}
      />

      <form
        noValidate
        className="flex flex-col gap-6"
        onSubmit={(e) => {
          e.preventDefault();
          void quoteForm.submit();
        }}
      >
        <Card>
          <CardHeader title={legs.length === 2 ? 'Your flights' : 'Your flight'} />
          <CardBody className="flex flex-col divide-y divide-line py-0">
            {legs.map((leg, i) => (
              <LegRow
                key={`${leg.flightId}-${i}`}
                label={legs.length === 2 ? (i === 0 ? 'Outbound' : 'Return') : 'Flight'}
                leg={leg}
                onCabin={(cabinClass) =>
                  change(() => setLegs((all) => all.map((l, j) => (j === i ? { ...l, cabinClass } : l))))
                }
              />
            ))}
          </CardBody>
        </Card>

        <Card>
          <CardHeader
            title="Passengers"
            description={`Up to ${MAX_PASSENGERS}. Each infant travels on an adult's lap.`}
          />
          <CardBody className="flex flex-col gap-6">
            {passengers.map((p, i) => (
              <fieldset key={i} className="rounded-card border border-line p-4 sm:p-5">
                <legend className="px-1 font-semibold">Passenger {i + 1}</legend>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Passenger type" error={fieldError(i, 'type')}>
                    <Select value={p.type} onChange={(e) => updatePassenger(i, 'type', e.target.value)}>
                      {(Object.keys(TYPE_LABEL) as PassengerType[]).map((t) => (
                        <option key={t} value={t}>
                          {TYPE_LABEL[t]}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Date of birth" error={fieldError(i, 'dateOfBirth')}>
                    <Input
                      type="date"
                      value={p.dateOfBirth}
                      onChange={(e) => updatePassenger(i, 'dateOfBirth', e.target.value)}
                    />
                  </Field>
                  <Field label="First name" hint="Latin letters, as in the passport" error={fieldError(i, 'firstName')}>
                    <Input
                      autoComplete="given-name"
                      maxLength={60}
                      value={p.firstName}
                      onChange={(e) => updatePassenger(i, 'firstName', e.target.value)}
                    />
                  </Field>
                  <Field label="Last name" error={fieldError(i, 'lastName')}>
                    <Input
                      autoComplete="family-name"
                      maxLength={60}
                      value={p.lastName}
                      onChange={(e) => updatePassenger(i, 'lastName', e.target.value)}
                    />
                  </Field>
                  <Field label="Nationality" hint="2-letter country code, e.g. EG" error={fieldError(i, 'nationality')}>
                    <Input
                      maxLength={2}
                      className="uppercase"
                      value={p.nationality}
                      onChange={(e) => updatePassenger(i, 'nationality', e.target.value.toUpperCase())}
                    />
                  </Field>
                  <Field label="Passport number" error={fieldError(i, 'passportNumber')}>
                    <Input
                      maxLength={20}
                      className="uppercase"
                      value={p.passportNumber}
                      onChange={(e) => updatePassenger(i, 'passportNumber', e.target.value.toUpperCase())}
                    />
                  </Field>
                  <Field
                    label="Extra bags"
                    hint="On top of the included allowance. The airline sets the maximum."
                    error={fieldError(i, 'extraBags')}
                  >
                    <Input
                      type="number"
                      min={0}
                      step={1}
                      value={p.extraBags}
                      onChange={(e) => updatePassenger(i, 'extraBags', Math.max(0, Number(e.target.value) || 0))}
                    />
                  </Field>
                </div>
                {passengers.length > 1 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-3 text-danger"
                    icon={<TrashIcon className="size-4" />}
                    onClick={() => change(() => setPassengers((all) => all.filter((_, j) => j !== i)))}
                  >
                    Remove passenger {i + 1}
                  </Button>
                )}
              </fieldset>
            ))}
            {passengers.length < MAX_PASSENGERS && (
              <div>
                <Button
                  variant="secondary"
                  icon={<PlusIcon className="size-4" />}
                  onClick={() => change(() => setPassengers((all) => [...all, blankPassenger()]))}
                >
                  Add a passenger
                </Button>
              </div>
            )}
          </CardBody>
        </Card>

        {quoteForm.formError && <Alert tone="danger">{quoteForm.formError}</Alert>}

        {!quote && (
          <div>
            <Button type="submit" size="lg" loading={quoteForm.pending}>
              See the price
            </Button>
          </div>
        )}
      </form>

      {quote && (
        <Card className="mt-6">
          <CardHeader title="Booking summary" description="Calculated by the server. Seats are not held yet." />
          <CardBody className="flex flex-col gap-5">
            <Table>
              <THead>
                <tr>
                  <TH>Flight</TH>
                  <TH>Departs</TH>
                  <TH className="text-right">Fares</TH>
                  <TH className="text-right">Extra bags</TH>
                </tr>
              </THead>
              <TBody>
                {quote.legs.map((leg, i) => (
                  <TR key={`${leg.flightNumber}-${i}`}>
                    <TD>
                      <span className="font-semibold">
                        {leg.origin.iataCode} → {leg.destination.iataCode}
                      </span>
                      <span className="block text-sm text-ink-soft">
                        {leg.flightNumber}, {leg.cabinClass}
                      </span>
                    </TD>
                    <TD>
                      {formatDate(leg.departureAt, { timeZone: leg.origin.timezone })},{' '}
                      {formatTime(leg.departureAt, leg.origin.timezone)}
                    </TD>
                    <TD className="text-right">{formatMoney(leg.fareMinor, quote.currency)}</TD>
                    <TD className="text-right">{formatMoney(leg.baggageMinor, quote.currency)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            <div className="flex flex-wrap items-baseline justify-between gap-4 border-t border-line pt-4">
              <span className="text-ink-soft">
                Total for {quote.seatCount} {quote.seatCount === 1 ? 'seat' : 'seats'}
              </span>
              <span className="text-3xl font-semibold">{formatMoney(quote.totalMinor, quote.currency)}</span>
            </div>
            {holdForm.formError && <Alert tone="danger">{holdForm.formError}</Alert>}
            <div>
              <Button size="lg" loading={holdForm.pending} onClick={() => void holdForm.submit()}>
                Hold seats and continue
              </Button>
              <p className="mt-2 text-sm text-ink-soft">The seats are held for 10 minutes while you pay.</p>
            </div>
          </CardBody>
        </Card>
      )}
    </>
  );
}

/** One selected flight, loaded from the backend, with a cabin picker limited to that flight's cabins. */
function LegRow({ label, leg, onCabin }: { label: string; leg: Leg; onCabin: (cabin: string) => void }) {
  const { data: flight, error } = useApiQuery<FlightInfo>(`/flights/${leg.flightId}`);

  return (
    <div className="grid gap-4 py-5 sm:grid-cols-[1fr_14rem] sm:items-end">
      <div className="min-w-0">
        <p className="text-sm text-ink-soft">{label}</p>
        {error ? (
          <p className="mt-1 text-danger">
            This flight could not be loaded. Go back to the search and select it again.
          </p>
        ) : !flight ? (
          <Skeleton className="mt-2 h-8 w-64" />
        ) : (
          <>
            <p className="mt-1 font-display text-3xl font-bold">
              {flight.origin} → {flight.destination}
            </p>
            <p className="text-sm text-ink-soft">
              {flight.airline?.name ? `${flight.airline.name} ` : ''}
              {flight.flightNumber}: {formatDate(flight.departureAt, { timeZone: flight.originTimezone })},{' '}
              {formatTime(flight.departureAt, flight.originTimezone)} to{' '}
              {formatTime(flight.arrivalAt, flight.destinationTimezone)} local time,{' '}
              {formatDuration(flight.durationMinutes)}
            </p>
          </>
        )}
      </div>
      <Field label="Cabin">
        <Select value={leg.cabinClass} onChange={(e) => onCabin(e.target.value)}>
          {(flight?.cabins ?? [{ cabin: leg.cabinClass, price: 0, available: 0 }]).map((c) => (
            <option key={c.cabin} value={c.cabin} disabled={!!flight && c.available === 0}>
              {c.cabin}
              {flight ? ` (${c.available ? `${c.available} left` : 'full'})` : ''}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  );
}
